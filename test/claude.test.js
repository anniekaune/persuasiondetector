"use strict";
/* Runs the real SDK against a stand-in API on this computer, so no key is needed and nothing is billed. */
const test = require("node:test"), assert = require("node:assert/strict"), http = require("node:http"), Anthropic = require("@anthropic-ai/sdk");
const {createClaude} = require("../src/claude.js");
async function api(t, status, body) {
  const seen = [], s = http.createServer(async (q, r) => { let b = ""; for await (const c of q) b += c; seen.push({url: q.url, headers: q.headers, body: JSON.parse(b)}); r.writeHead(status, {"content-type": "application/json"}); r.end(JSON.stringify(body)); });
  await new Promise(ok => s.listen(0, "127.0.0.1", ok)); t.after(() => { s.closeAllConnections(); s.close(); });
  return {seen, client: new Anthropic({apiKey: "test", baseURL: `http://127.0.0.1:${s.address().port}`, maxRetries: 0})};
}
const message = (stop_reason, text) => ({id: "m", type: "message", role: "assistant", model: "x", content: [{type: "thinking", thinking: "", signature: "s"}, {type: "text", text}], stop_reason, usage: {input_tokens: 1, output_tokens: 1}});
test("asks for flags in a fixed form and reads them", async t => {
  const {seen, client} = await api(t, 200, message("end_turn", '{"flags":[]}'));
  assert.deepEqual(await createClaude({client}).json("hello"), {flags: []});
  const {body, headers} = seen[0]; assert.equal(body.model, "claude-opus-5-6"); assert.equal(body.output_config.format.type, "json_schema"); assert.equal(body.output_config.effort, "medium");
  assert.equal(body.fallbacks, "default"); assert.match(headers["anthropic-beta"], /server-side-fallback-2026-07-01/); assert.equal(body.messages[0].content, "hello");
});
test("leaves fallbacks out for models without them", async t => {
  const {seen, client} = await api(t, 200, message("end_turn", '{"flags":[]}')); await createClaude({client, model: "claude-haiku-5-5"}).json("x"); assert.equal(seen[0].body.fallbacks, undefined);
});
for (const [name, status, body, code] of [["a refusal", 200, message("refusal", ""), "declined"], ["a cut-off answer", 200, message("max_tokens", '{"fl'), "incomplete"], ["unreadable text", 200, message("end_turn", "sorry"), "incomplete"],
  ["a rate limit", 429, {type: "error", error: {type: "rate_limit_error", message: "x"}}, "rate_limited"], ["a bad key", 401, {type: "error", error: {type: "authentication_error", message: "x"}}, "no_access"], ["a server error", 500, {type: "error", error: {type: "api_error", message: "x"}}, "api_error"]])
  test(`reports ${name}`, async t => { const {client} = await api(t, status, body); await assert.rejects(createClaude({client}).json("x"), e => e.code === code); });
