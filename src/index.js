"use strict";
const {Watcher, TECHNIQUES, STRENGTH} = require("./flags.js");
const {createClaude, ReadError, DEFAULT_MODEL} = require("./claude.js");
const {createLocal} = require("./local.js");
const {parseTranscript} = require("./transcript.js");

/* One call for a finished conversation: turns or a labelled transcript in, flags and counts out. */
async function flagConversation(conversation, {model, signal, spoken = false} = {}) {
  const w = new Watcher({spoken});
  w.set(typeof conversation === "string" ? parseTranscript(conversation) : conversation);
  model ||= createClaude();
  while (w.pending().length) await w.check(model, {signal});
  return {flags: w.flags(), tally: w.tally()};
}
module.exports = {Watcher, TECHNIQUES, STRENGTH, createClaude, createLocal, ReadError, DEFAULT_MODEL, parseTranscript, flagConversation};
