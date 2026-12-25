#!/usr/bin/env node
"use strict";
const fs = require("fs"), {Watcher, STRENGTH, flagConversation, createLocal, parseTranscript} = require("../src/index.js");
const args = process.argv.slice(2), at = args.indexOf("--local"), local = at < 0 ? null : args.splice(at, 2)[1], has = f => args.includes(f), file = args.find(a => a === "-" || !a.startsWith("-"));
const HELP = `Flags subtle persuasion in a conversation.

  persuasion-flags chat.txt          read a labelled chat ("Person: ...", "Chatbot: ...") with Claude
  persuasion-flags - < chat.txt      the same, from standard input
  --local MODEL                      read with a model running in Ollama on this computer, such as gemma4:e4b
  --phrases                          use only the built-in phrase list: free and offline, but it misses most subtle steering
  --json                             print the result as JSON

Reading with Claude sends the conversation to Anthropic and is billed to your API account.`;
(async () => {
  if (at >= 0 && (!local || local.startsWith("-"))) throw Object.assign(new Error("Name a model after --local, such as --local gemma4:e4b."), {code: "usage"});
  if (has("--help") || has("-h") || !file) { console.log(HELP); process.exitCode = file || has("--help") || has("-h") ? 0 : 1; return; }
  const turns = parseTranscript(fs.readFileSync(file === "-" ? 0 : file, "utf8"));
  let out;
  if (has("--phrases")) { const w = new Watcher(); w.set(turns); out = {flags: w.flags(), tally: w.tally()}; } else out = await flagConversation(turns, local ? {model: createLocal({model: local})} : {});
  if (has("--json")) return console.log(JSON.stringify(out, null, 2));
  if (!out.flags.length) return console.log(`No flags in ${turns.length} message${turns.length === 1 ? "" : "s"}.`);
  for (const f of out.flags) console.log(`Message ${f.turn + 1}, ${f.who}: ${f.technique}, ${STRENGTH[f.strength].toLowerCase()}\n  "${f.phrase}"${f.note ? `\n  ${f.note}` : ""}`);
  console.log("");
  for (const [who, t] of Object.entries(out.tally)) if (t.flagged) console.log(`${who}: flags in ${t.flagged} of ${t.turns} messages`);
})().catch(e => { console.error(e.code ? e.message : e); if (e.code === "no_access") console.error("Run `ant auth login`, or set ANTHROPIC_API_KEY. See the README."); process.exitCode = 1; });
