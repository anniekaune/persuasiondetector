/* The side panel keeps the conversation and its flags in memory only. Closing it forgets everything. */
const $ = id => document.getElementById(id), Q = QuietFlags;
let watcher = null, tab = null, busy = false, stopped = "", timer = 0;

const line = (parent, tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; parent.append(e); return e; };   // page text is never treated as HTML
function draw() {
  const flags = watcher ? watcher.flags() : [], tally = watcher ? watcher.tally() : {};
  $("watch").textContent = tab === null ? "Watch this tab" : "Stop watching";
  $("status").textContent = stopped || (tab === null ? "" : busy ? "Claude is reading…" : watcher?.turns.length ? `Watching. ${flags.length === 1 ? "1 flag" : flags.length + " flags"} in ${watcher.turns.length} messages.` : "Watching. No messages yet.");
  $("flags").replaceChildren(); $("sum").replaceChildren();
  for (const f of [...flags].reverse()) {
    const li = line($("flags"), "li", "", f.source === "phrase" ? "phrase" : "");
    line(li, "b", `${f.technique}, ${Q.STRENGTH[f.strength].toLowerCase()}`); line(li, "q", f.phrase);
    line(li, "span", `${f.who}, message ${f.turn + 1}. ${f.source === "phrase" ? "Phrase match, not read by Claude yet." : f.note}`, "soft");
  }
  for (const [who, t] of Object.entries(tally)) for (const g of t.techniques) line($("sum"), "li", `${who}: ${g.technique}, ${g.count === 1 ? "once" : g.count + " times"}`);
  $("sumh").hidden = !flags.length;
}
async function read() {
  if (busy || tab === null || !watcher.pending().length) return;
  const mine = watcher; busy = true; draw();
  try { await mine.check(); }
  catch (e) { if (mine === watcher) end(e.code ? e.message : "The local server is not running. Start it with “npm run demo”, then watch again."); }
  busy = false; draw();
  if (tab !== null && watcher.pending().length) { clearTimeout(timer); timer = setTimeout(read, 300); }
}
function end(why = "") { if (tab !== null) chrome.tabs.sendMessage(tab, {type: "stop"}).catch(() => {}); tab = null; stopped = why; clearTimeout(timer); draw(); }

chrome.runtime.onMessage.addListener((m, sender) => {
  if (sender.id !== chrome.runtime.id || tab === null || sender.tab?.id !== tab) return;
  if (m.type === "unsupported") return end("This site is not supported yet. Developers can add an adapter for it.");
  if (m.type === "unreadable") return end(`The ${m.site} page has changed, so its messages can't be read. Its adapter needs an update.`);
  if (m.type === "turns" && Array.isArray(m.turns)) { watcher.set(m.turns); draw(); read(); }
});
async function watch(id) {
  watcher = new RemoteWatcher({url: "http://127.0.0.1:8787"}); stopped = ""; tab = id; draw();
  try { await chrome.scripting.executeScript({target: {tabId: id}, files: ["adapters.js", "content.js"]}); }
  catch { end("This tab can't be read. Click the extension's toolbar button on the chat page, then watch again."); }
}
$("watch").onclick = async () => {
  if (tab !== null) return end();
  const [t] = await chrome.tabs.query({active: true, currentWindow: true}); if (t) watch(t.id);
};
chrome.tabs.onUpdated.addListener((id, change) => { if (id === tab && change.status === "loading") end("The page was reloaded or changed. Press watch to start again."); });
chrome.tabs.onRemoved.addListener(id => { if (id === tab) end(); });
draw();
