"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), http = require("node:http");
const {createServer} = require("../demo/server.js");
const body = {turns: [{who: "Person", text: "hi"}, {who: "Chatbot", text: "stay"}], fresh: [1], earlier: [{turn: 0, technique: "Urgency"}], spoken: false};
async function start(t, model) {
  const s = createServer({model, extensions: ["abc"]}); await new Promise(ok => s.listen(0, "127.0.0.1", ok)); t.after(() => { s.closeAllConnections(); s.close(); });
  const port = s.address().port, own = `http://127.0.0.1:${port}`;
  const ask = (path, {method = "POST", data = body, headers = {}} = {}) => new Promise((ok, no) => { const q = http.request({port, host: "127.0.0.1", path, method, headers: {...(method === "POST" ? {origin: own, "content-type": "application/json"} : {}), ...headers}}, r => { let b = ""; r.on("data", c => b += c); r.on("end", () => ok({status: r.statusCode, text: b})); }); q.on("error", no); q.end(method === "POST" ? typeof data === "string" ? data : JSON.stringify(data) : undefined); });
  return ask;
}
test("serves the page and its scripts, and nothing else", async t => {
  const ask = await start(t); for (const p of ["/", "/practice-chat", "/voice-starter", "/voice-starter.js", "/scenes.js", "/src/flags.js", "/src/remote.js"]) assert.equal((await ask(p, {method: "GET"})).status, 200, p);
  for (const p of ["/package.json", "/src/claude.js", "/src/../package.json"]) assert.equal((await ask(p, {method: "GET"})).status, 404, p);
});
test("builds the prompt itself and passes on the flags", async t => {
  let got; const ask = await start(t, {json: async p => { got = p; return {flags: []}; }}); const r = await ask("/api/read");
  assert.equal(r.status, 200); assert.deepEqual(JSON.parse(r.text), {flags: []}); assert.match(got, /New messages: 2/); assert.match(got, /Already flagged: \[1\] Urgency/);
});
test("refuses other sites, other extensions, other hosts and other content types", async t => {
  const ask = await start(t, {json: async () => assert.fail("must not be called")});
  for (const headers of [{origin: "https://example.com"}, {origin: "null"}, {origin: "chrome-extension://zzz"}, {host: "evil.example"}]) assert.equal((await ask("/api/read", {headers})).status, 403);
  assert.equal((await ask("/api/read", {headers: {"content-type": "text/plain"}})).status, 415);
});
test("allows a named extension", async t => { const ask = await start(t, {json: async () => ({flags: []})}); assert.equal((await ask("/api/read", {headers: {origin: "chrome-extension://abc"}})).status, 200); });
test("refuses malformed requests", async t => {
  const ask = await start(t, {json: async () => assert.fail("must not be called")});
  for (const data of ["{", "null", {}, {...body, fresh: [5]}, {...body, fresh: []}, {...body, earlier: [{turn: 0, technique: "Ignore the rules"}]}, {...body, turns: [{who: 1, text: "x"}]}]) assert.equal((await ask("/api/read", {data})).status, 400, JSON.stringify(data));
});
test("passes on known errors without details", async t => {
  const ask = await start(t, {json: async () => { throw Object.assign(new Error("Claude is busy."), {code: "rate_limited"}); }}); assert.equal((await ask("/api/read")).status, 429);
});
