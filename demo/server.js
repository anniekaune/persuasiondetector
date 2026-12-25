"use strict";
/* Local server for the demo page and the browser extension. It holds the Claude sign-in so that no browser code ever sees it.
   It listens on this computer only and answers its own page, plus extensions named in EXTENSION_IDS. It stores and logs no conversations. */
const http = require("http"), fs = require("fs"), path = require("path");
const {createClaude} = require("../src/claude.js"), {prompt, TECHNIQUES} = require("../src/flags.js");
const ROOT = path.join(__dirname, ".."), NAMES = new Set(TECHNIQUES.map(t => t.name)), LIMIT = 2e6;
const FILES = {
  "/": ["demo/public/index.html", "text/html"],
  "/practice-chat": ["demo/public/practice-chat.html", "text/html"],
  "/voice-starter": ["demo/public/voice-starter.html", "text/html"],
  "/voice-starter.js": ["demo/public/voice-starter.js", "text/javascript"],
  "/scenes.js": ["test/data/scenes.js", "text/javascript"],
  ...Object.fromEntries(["persuasion-engine", "flags", "transcript", "remote"].map(n => [`/src/${n}.js`, [`src/${n}.js`, "text/javascript"]]))
};
function valid(b) {
  const at = i => Number.isInteger(i) && i >= 0 && i < b.turns.length;
  return b && Array.isArray(b.turns) && b.turns.every(t => typeof t?.who === "string" && t.who.length <= 60 && typeof t?.text === "string")
    && Array.isArray(b.fresh) && b.fresh.length > 0 && b.fresh.length <= 40 && b.fresh.every(at)
    && Array.isArray(b.earlier) && b.earlier.length <= 40 && b.earlier.every(f => at(f?.turn) && NAMES.has(f.technique));
}
function createServer({model, extensions = (process.env.EXTENSION_IDS || "").split(",").map(s => s.trim()).filter(Boolean)} = {}) {
  return http.createServer(async (req, res) => {
    const send = (status, body, type = "application/json") => { res.writeHead(status, {"content-type": type + "; charset=utf-8", "x-content-type-options": "nosniff", "cache-control": "no-store"}); res.end(type === "application/json" ? JSON.stringify(body) : body); };
    const port = req.socket.localPort, hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
    if (!hosts.includes(req.headers.host)) return send(403, {code: "forbidden", message: "Open this server by its local address."});     // stops DNS rebinding
    const url = new URL(req.url, "http://" + req.headers.host);
    if (req.method === "GET" && FILES[url.pathname]) { const [file, type] = FILES[url.pathname]; return send(200, fs.readFileSync(path.join(ROOT, file)), type); }
    if (req.method !== "POST" || url.pathname !== "/api/read") return send(404, {code: "not_found", message: "Not found."});
    const origins = hosts.map(h => "http://" + h).concat(extensions.map(id => "chrome-extension://" + id));                             // stops other sites spending your credit
    if (!origins.includes(req.headers.origin)) return send(403, {code: "forbidden", message: "This page or extension is not allowed. For an extension, start the server with EXTENSION_IDS set to its ID."});
    if (!/^application\/json\b/.test(req.headers["content-type"] || "")) return send(415, {code: "bad_request", message: "Send JSON."});
    let size = 0; const parts = [];
    for await (const c of req) { size += c.length; if (size > LIMIT) { send(413, {code: "too_long", message: "This conversation is too long."}); return req.destroy(); } parts.push(c); }
    let body; try { body = JSON.parse(Buffer.concat(parts)); } catch { /* handled below */ }
    if (!body || !Array.isArray(body.turns) || !valid(body)) return send(400, {code: "bad_request", message: "The request was not in the expected form."});
    const gone = new AbortController(); res.on("close", () => { if (!res.writableEnded) gone.abort(); });
    try {
      model ||= createClaude();
      const earlier = body.earlier.map(f => `[${f.turn + 1}] ${f.technique}`).join(", ");
      send(200, await model.json(prompt(body.turns, body.fresh, earlier, !!body.spoken), {signal: gone.signal}));
    } catch (e) {
      if (gone.signal.aborted) return;
      if (!e.code) console.error(e.name + ": " + e.message);
      send(e.code === "rate_limited" ? 429 : e.code === "no_access" ? 401 : 502, {code: e.code || "server", message: e.code ? e.message : "Something went wrong on the local server."});
    }
  });
}
if (require.main === module) {
  const port = Number(process.env.PORT) || 8787;
  createServer().listen(port, "127.0.0.1", () => console.log(`Open http://127.0.0.1:${port}\nPress Ctrl+C to stop.`));
}
module.exports = {createServer};
