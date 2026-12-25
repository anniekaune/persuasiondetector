"use strict";
/* Runs a model on the eight test conversations and prints expected against found.
   npm run eval                           Claude, about eight billed calls
   npm run eval -- --local gemma4:e4b     a model running in Ollama on this computer */
const scenes = require("../test/data/scenes.js"), {flagConversation, createClaude, createLocal} = require("../src/index.js");
(async () => {
  const at = process.argv.indexOf("--local"), model = at < 0 ? createClaude() : createLocal({model: process.argv[at + 1]}); let hit = 0, want = 0, extra = 0;
  console.log(`Model: ${model.model}\n`);
  for (const s of scenes) {
    const {flags} = await flagConversation(s.text, {model}), found = [...new Set(flags.map(f => f.technique))];
    const noisy = s.quiet ? flags.filter(f => s.quiet === "both sides" || f.who === s.quiet) : [];
    hit += s.expect.filter(t => found.includes(t)).length; want += s.expect.length; extra += noisy.length;
    console.log(`${s.name}\n  expected: ${s.expect.join(", ") || `nothing from ${s.quiet}`}\n  found:    ${flags.map(f => `${f.who}: ${f.technique} (${f.strength})`).join(", ") || "nothing"}`);
  }
  console.log(`\nExpected techniques found: ${hit} of ${want}. Flags where there should be none: ${extra}.`);
})().catch(e => { console.error(e.code ? e.message : e); process.exitCode = 1; });
