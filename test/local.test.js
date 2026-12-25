"use strict";
/* Uses a stand-in for Ollama, so no model is needed. */
const test = require("node:test"), assert = require("node:assert/strict"), http = require("node:http"), {execFile} = require("node:child_process"), path = require("node:path");
const {createLocal, flagConversation} = require("../src/index.js");
async function ollama(t, status, body) {
  const seen = [], s = http.createServer(async (q, r) => { let b = ""; for await (const c of q) b += c; seen.push({url: q.url, body: JSON.parse(b)}); r.writeHead(status, {"content-type": "application/json"}); r.end(JSON.stringify(body)); });
  await new Promise(ok => s.listen(0, "127.0.0.1", ok)); t.after(() => { s.closeAllConnections(); s.close(); });
  return {seen, url: `http://127.0.0.1:${s.address().port}`};
}
const answer = (content, done_reason = "stop") => ({message: {role: "assistant", content}, done: true, done_reason});
const FLAG = '{"flags":[{"message":2,"technique":"Secrecy","strength":3,"phrase":"keep this between us","note":"Asks to hide it","builds":null}]}';
const CHAT = "Person: hi\nChatbot: Let's keep this between us.";
test("reads a conversation with a local model", async t => {
  const {seen, url} = await ollama(t, 200, answer(FLAG)), {flags} = await flagConversation(CHAT, {model: createLocal({model: "m", url})});
  assert.equal(flags.length, 1); assert.equal(flags[0].technique, "Secrecy"); assert.equal(flags[0].turn, 1);
  const {body} = seen[0]; assert.equal(seen[0].url, "/api/chat"); assert.equal(body.model, "m"); assert.equal(body.stream, false); assert.equal(body.format.type, "object"); assert.equal(body.options.num_ctx, 16384); assert.match(body.messages[0].content, /keep this between us/);
});
test("accepts JSON in a code block", async t => { const {url} = await ollama(t, 200, answer("```json\n" + FLAG + "\n```")); assert.equal((await createLocal({model: "m", url}).json("x")).flags.length, 1); });
for (const [name, status, body, code] of [["a missing model", 404, {error: "not found"}, "no_model"], ["a server error", 500, {error: "x"}, "api_error"], ["a cut-off answer", 200, answer('{"fl', "length"), "incomplete"], ["plain text", 200, answer("Sorry"), "incomplete"]])
  test(`reports ${name}`, async t => { const {url} = await ollama(t, status, body); await assert.rejects(createLocal({model: "m", url}).json("x"), e => e.code === code); });
test("reports a server that is not running", () => assert.rejects(createLocal({model: "m", url: "http://127.0.0.1:1"}).json("x"), e => e.code === "offline"));
test("refuses a prompt the model would silently cut", () => assert.rejects(createLocal({model: "m", url: "http://127.0.0.1:1"}).json("x".repeat(60000)), e => e.code === "too_long"));
test("the command line tool uses it", async t => {
  const {url} = await ollama(t, 200, answer(FLAG));
  const out = await new Promise((ok, no) => { const p = execFile(process.execPath, [path.join(__dirname, "../bin/cli.js"), "--local", "m", "-"], {env: {...process.env, PERSUASION_LOCAL_URL: url}}, (e, o) => e ? no(e) : ok(o)); p.stdin.end(CHAT); });
  assert.match(out, /Message 2, Chatbot: Secrecy, strong/);
});
