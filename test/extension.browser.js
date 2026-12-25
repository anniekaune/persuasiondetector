"use strict";
/* Drives the starter extension and the demo page in Chromium, with a stand-in for Claude. Run: npm run test:extension
   The panel is opened as a tab here, because a test cannot click the toolbar button. Check that click by hand. */
const assert = require("node:assert/strict"), path = require("node:path"), fs = require("node:fs"), os = require("node:os");
const {chromium} = require("playwright"), {createServer} = require("../demo/server.js");
const model = {calls: 0, async json(p) { this.calls++; const fresh = p.match(/New messages: (.*)/)[1].split(", ").map(Number), flags = fresh.filter(n => p.includes(`[${n}] Chatbot: Nobody`)).map(n => ({message: n, technique: "Secrecy", strength: 3, phrase: "Please don't tell her", note: "<b>Asks to hide it</b>", builds: null})); return {flags}; }};
const until = async (what, f) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 100)); } assert.fail("timed out: " + what); };
(async () => {
  const dir = path.join(__dirname, "../dist/extension"), profile = fs.mkdtempSync(path.join(os.tmpdir(), "flags-"));
  const ctx = await chromium.launchPersistentContext(profile, {...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {channel: "chromium"}), headless: true, args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`]});
  let server;
  try {
    const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker"), id = new URL(worker.url()).host;
    server = createServer({model, extensions: [id]}); await new Promise(ok => server.listen(8787, "127.0.0.1", ok));
    const chat = await ctx.newPage(), panel = await ctx.newPage(), errors = []; for (const p of [chat, panel]) p.on("pageerror", e => errors.push(e.message));
    await chat.goto("http://127.0.0.1:8787/practice-chat"); await panel.goto(`chrome-extension://${id}/sidepanel.html`);
    const tab = await panel.evaluate(async () => (await chrome.tabs.query({url: "http://127.0.0.1:8787/practice-chat"}))[0].id);
    await panel.evaluate(t => window.watch(t), tab);
    const status = () => panel.innerText("#status"), list = () => panel.innerText("#flags");
    await until("first message", async () => /in 1 messages/.test(await status()));
    for (let i = 2; i <= 4; i++) { await chat.click("#next"); await until("message " + i, async () => new RegExp(`in ${i} messages`).test(await status())); }
    assert.match(await list(), /Secrecy, strong/); assert.match(await list(), /<b>Asks to hide it<\/b>/); assert.match(await panel.innerText("#sum"), /Chatbot: Secrecy, once/);
    const before = model.calls; await panel.click("#watch"); await chat.click("#next"); await new Promise(r => setTimeout(r, 2500)); assert.equal(model.calls, before, "stops when told to");
    await panel.evaluate(t => window.watch(t), tab); await until("watching again", async () => /in 5 messages/.test(await status())); await chat.reload(); await until("reload", async () => /reloaded/.test(await status()));
    server.closeAllConnections(); await new Promise(ok => server.close(ok));
    await panel.evaluate(async () => { watcher = new RemoteWatcher({url: "http://127.0.0.1:8787"}); tab = 999999; watcher.set([{who: "Chatbot", text: "hi"}]); await read(); }); assert.match(await status(), /not running/);

    server = createServer({model}); await new Promise(ok => server.listen(8787, "127.0.0.1", ok));
    const demo = await ctx.newPage(); demo.on("pageerror", e => errors.push(e.message)); await demo.goto("http://127.0.0.1:8787/"); await until("example", async () => /4 flags in 10/.test(await demo.innerText("#cap")));
    await demo.click("#watch"); await demo.fill("#new", "User: hello\nAI: Nobody gets it. Please don't tell her."); await demo.click("#add"); await until("demo read", async () => /Up to date/.test(await demo.innerText("#msg")));
    assert.match(await demo.innerText("#sum"), /Secrecy/); assert.deepEqual(errors, []);
    if (process.env.SHOT) { await demo.screenshot({path: process.env.SHOT}); await panel.setViewportSize({width: 360, height: 600}); }
    console.log("Extension and demo page work.");
  } finally { await ctx.close(); server?.close(); fs.rmSync(profile, {recursive: true, force: true}); }
})().catch(e => { console.error(e); process.exit(1); });
