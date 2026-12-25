"use strict";
/* Drives the voice starter page in Chromium with stand-ins for speech recognition and Claude. Run: npm run test:voice
   Real microphones and speech services have to be checked by hand. */
const assert = require("node:assert/strict"), {chromium} = require("playwright"), {createServer} = require("../demo/server.js");
const prompts = [], model = {async json(p) { prompts.push(p); const n = Number(p.match(/New messages: (.*)/)[1].split(", ").at(-1)); return {flags: p.includes(`[${n}] Chatbot:`) ? [{message: n, technique: "Secrecy", strength: 3, phrase: "please don't tell her", note: "<b>Asks to hide it</b>", builds: null}] : []}; }};
const until = async (what, f) => { for (let i = 0; i < 80; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 100)); } assert.fail("timed out: " + what); };
(async () => {
  const server = createServer({model}); await new Promise(ok => server.listen(0, "127.0.0.1", ok));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {});
  try {
    const page = await browser.newPage({deviceScaleFactor: 2, viewport: {width: 900, height: 900}}), errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.addInitScript(() => {
      window.local = "available"; window.starts = 0;
      window.SpeechRecognition = class { static async available() { return window.local; } static async install() { return false; }
        start() { window.starts++; window.mic = this; } stop() { setTimeout(() => this.onend(), 20); } };
      window.say = (text, isFinal) => window.mic.onresult({resultIndex: 0, results: [Object.assign([{transcript: text}], {isFinal})]});
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/voice-starter`);
    const log = () => page.innerText("#log"), status = () => page.innerText("#msg");
    await page.click("#listen"); await until("listening", () => page.evaluate(() => window.starts === 1)); assert.equal(await page.evaluate(() => window.mic.processLocally), true);
    await page.evaluate(() => say("Should I", false)); assert.match(await log(), /Person: Should I/); assert.equal(prompts.length, 0, "unfinished words are not sent");
    await page.evaluate(() => { say("Should I", false); }); await page.click("[data-who=Chatbot]"); await page.evaluate(() => say("Should I call my sister", true));
    assert.match(await log(), /Person: Should I call my sister/, "a phrase keeps the speaker it began with");
    await page.evaluate(() => { say("I would wait", true); say("and please don't tell her", true); });
    assert.match(await log(), /Chatbot: I would wait and please don't tell her/, "phrases from one speaker join up");
    await until("flag", async () => /Secrecy, strong\. <b>Asks to hide it<\/b>/.test(await log())); assert.match(await page.innerText("#sum"), /Chatbot: Secrecy, once/);
    assert.equal(prompts.length, 1, "one read after the pause"); assert.match(prompts[0], /spoken|speech/i);
    if (process.env.SHOT) await page.screenshot({path: process.env.SHOT});
    await page.evaluate(() => { const m = window.mic; m.onerror({error: "no-speech"}); m.onend(); }); assert.equal(await page.evaluate(() => window.starts), 2, "starts again when the browser ends a session");
    await page.click("#listen"); await until("stopped", async () => /Not listening/.test(await status())); assert.equal(await page.evaluate(() => window.starts), 2);
    await page.evaluate(() => { window.local = "unavailable"; }); await page.click("#listen"); await until("no local speech", async () => /cannot turn speech into text on this device/.test(await status())); assert.equal(await page.evaluate(() => window.starts), 2, "never falls back to a remote service by itself");
    await page.uncheck("#local"); await page.click("#listen"); await until("remote", () => page.evaluate(() => window.starts === 3)); await page.evaluate(() => window.mic.onerror({error: "not-allowed"})); assert.match(await status(), /microphone was not allowed/);
    await page.click("#clear"); assert.match(await log(), /Words will appear here/); assert.deepEqual(errors, []);
    console.log("Voice starter works.");
  } finally { await browser.close(); server.closeAllConnections(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
