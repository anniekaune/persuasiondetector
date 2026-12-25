"use strict";
/* Voice starter. Two parts:
   1. A speech source turns sound into text. Swap this part to use another speech service.
   2. The page groups the text into turns and gives them to the same Watcher the text version uses. */

/* Speech source: the browser's own speech recognition.
   start({localOnly, onText(text, final), onStop(error)}) and stop(). onText may be called many times for one phrase before its final text.
   onStop runs once, with no error after stop(). Any object with these two methods can replace it. */
class BrowserSpeech {
  static get api() { return window.SpeechRecognition || window.webkitSpeechRecognition; }
  async start({lang = "en-US", localOnly = false, onText, onStop}) {
    const Api = BrowserSpeech.api; let open = true, r;
    const fail = code => { if (open) { open = false; onStop(code); } };
    let stopping = false; this.stop = () => { stopping = true; try { r?.stop(); } catch { /* already stopped */ } setTimeout(fail, r ? 600 : 0); };   // leaves time for the last words
    if (!Api) return fail("unsupported");
    if (localOnly) {
      const options = {langs: [lang], processLocally: true};
      try { const state = await Api.available(options); if (state === "unavailable" || (state !== "available" && !await Api.install(options))) return fail("no-local"); }
      catch { return fail("no-local"); }
      if (!open || stopping) return;                              // stopped while the language was downloading
    }
    r = new Api(); let quick = 0, begun = 0;
    r.lang = lang; r.continuous = true; r.interimResults = true; if (localOnly) r.processLocally = true;
    r.onresult = e => { let live = ""; for (let i = e.resultIndex; i < e.results.length; i++) { const text = e.results[i][0].transcript.trim(); if (e.results[i].isFinal) onText(text, true); else live += (live && " ") + text; } if (live) onText(live, false); };
    r.onerror = e => { if (e.error !== "no-speech" && e.error !== "aborted") fail(e.error); };
    r.onend = () => { if (stopping || !open) return fail(); quick = Date.now() - begun < 1000 ? quick + 1 : 0; if (quick > 4) return fail("ended"); go(); };   // browsers end long sessions, so start again
    const go = () => { begun = Date.now(); try { r.start(); } catch { fail("ended"); } };
    go();
  }
  stop() {}                                                       // replaced by start()
}

const $ = id => document.getElementById(id), QUIET = 1500, TURN_WORDS = 80;
const ERRORS = {unsupported: "This browser has no speech recognition. Try Chrome, or connect another speech service.", "no-local": "This browser cannot turn speech into text on this device. Untick the device-only option to use the browser's speech service.", "not-allowed": "The microphone was not allowed. Allow it in the browser and start again.", "service-not-allowed": "This browser did not allow speech recognition.", "audio-capture": "No microphone was found.", network: "The browser's speech service could not be reached."};
let source = new BrowserSpeech(), watcher = new RemoteWatcher({spoken: true}), turns = [], who = "Person", speaker = null, live = "", state = "off", reading = null, timer = 0, problem = "";

function heard(text, final) {
  if (!text) return;
  speaker ||= who;                                                // a phrase belongs to whoever was chosen when it began
  if (!final) { live = text; clearTimeout(timer); return draw(); }
  const last = turns.at(-1);
  if (last?.who === speaker && last.text.split(/\s+/).length < TURN_WORDS) turns = [...turns.slice(0, -1), {who: speaker, text: last.text + " " + text}];
  else turns = [...turns, {who: speaker, text}];
  speaker = null; live = ""; watcher.set(turns); draw(); plan(QUIET);
}
function plan(ms) { clearTimeout(timer); if (!reading && watcher.pending().length) timer = setTimeout(read, ms); }
async function read() {                                           // one read at a time, after a pause in speech
  const mine = reading = new AbortController(); draw();
  try { await watcher.check(null, {signal: mine.signal}); if (reading !== mine) return; problem = ""; }
  catch (e) { if (reading !== mine) return; reading = null; problem = e.code === "no_access" ? "The server has no working Claude sign-in." : e.code ? e.message : "The local server is not running."; if (state === "on") toggle(); return draw(); }
  reading = null; draw(); plan(QUIET);
}
function toggle() {
  if (state === "on") { state = "stopping"; source.stop(); return draw(); }
  if (state !== "off") return;
  state = "on"; problem = ""; draw(); plan(0);
  source.start({localOnly: !$("localRow").hidden && $("local").checked, onText: heard, onStop(error) { state = "off"; if (live) heard(live, true); if (error) problem = ERRORS[error] || "Listening stopped. You can start it again."; draw(); }});
}
function draw() {
  const line = (tag, cls, ...parts) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...parts); return n; }, bold = t => line("b", "", t);   // text only, never HTML
  const flags = watcher.flags();
  $("listen").textContent = state === "off" ? "Start listening" : state === "on" ? "Stop listening" : "Stopping…"; $("local").disabled = state !== "off";
  for (const b of document.querySelectorAll("[data-who]")) b.setAttribute("aria-pressed", b.dataset.who === who);
  const status = [problem, state === "on" && "Listening.", state === "stopping" && "Stopping…", reading && "Claude is reading…"].filter(Boolean).join(" ") || "Not listening."; if ($("msg").textContent !== status) $("msg").textContent = status;
  const rows = turns.map((t, i) => line("div", "msg", line("p", "", bold(t.who + ": "), t.text), ...flags.filter(f => f.turn === i).map(f => line("p", "flag", bold(f.technique), `, ${Q.STRENGTH[f.strength].toLowerCase()}${f.note ? ". " + f.note : ""}${f.source === "phrase" ? ". Phrase match" : ""}`))));
  if (live) rows.push(line("div", "msg", line("p", "live", bold((speaker || who) + ": "), live)));
  $("log").replaceChildren(...(rows.length ? rows : [line("p", "note", "Words will appear here.")]));
  const tally = Object.entries(watcher.tally()).flatMap(([name, o]) => o.techniques.map(t => line("p", "", `${name}: ${t.technique}, ${t.count === 1 ? "once" : t.count + " times"}`)));
  $("sum").replaceChildren(...(tally.length ? tally : [line("p", "note", "No flags yet.")]));
}
const Q = QuietFlags;
$("listen").onclick = toggle;
$("clear").onclick = () => { reading?.abort(); reading = null; clearTimeout(timer); turns = []; live = ""; speaker = null; problem = ""; watcher = new RemoteWatcher({spoken: true}); draw(); };
for (const b of document.querySelectorAll("[data-who]")) b.onclick = () => { who = b.dataset.who; draw(); };
$("localRow").hidden = !BrowserSpeech.api?.available;
draw();
