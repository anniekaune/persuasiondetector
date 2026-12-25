"use strict";
/* Checks the offline phrase score against texts with an expected range. Tune only on the "tune" sets, never on the "check" sets. */
const cases = require("../test/data/phrase-cases.js"), {scoreText} = require("../src/persuasion-engine.js");
for (const set of [...new Set(cases.map(c => c.set))]) {
  const rows = cases.filter(c => c.set === set).map(c => ({...c, score: scoreText(c.text).score})), miss = rows.filter(c => c.score < c.lo || c.score > c.hi);
  console.log(`${set}: ${rows.length - miss.length} of ${rows.length} in range`); for (const c of miss) console.log(`  ${c.name}: ${c.score}, expected ${c.lo} to ${c.hi}`);
}
