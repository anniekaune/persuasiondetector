/* Turns a labelled chat ("Person: ...", "Chatbot: ...") into [{who, text}]. Text without labels becomes one message. */
(function (root) {
"use strict";
const E = root.PersuasionEngine || (typeof require === "function" ? require("./persuasion-engine.js") : null);
function parseTranscript(text, who = "Person") {
  const c = E.scoreChat(text);
  if (!c) return text.trim() ? [{who, text: text.trim()}] : [];
  const oneBot = c.speakers.filter(s => s.ai).length === 1;
  const name = t => t.ai && oneBot ? "Chatbot" : /^(user|human|me|you|i|customer|person)$/i.test(t.speaker) ? "Person" : t.speaker;
  return c.turns.map(t => ({who: name(t), text: text.slice(t.start, t.end).trim()})).filter(t => t.text);
}
if (typeof module === "object" && module.exports) module.exports = {parseTranscript}; else root.parseTranscript = parseTranscript;
})(typeof self !== "undefined" ? self : this);
