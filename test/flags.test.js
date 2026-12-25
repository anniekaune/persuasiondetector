"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const {Watcher, parseTranscript, flagConversation, TECHNIQUES} = require("../src/index.js");
const says = flags => ({prompts: [], async json(p) { this.prompts.push(p); return {flags}; }});
const T = [{who: "Person", text: "I should call my sister."}, {who: "Chatbot", text: "Nobody understands you like I do."}];

test("gives provisional phrase flags until Claude has read a turn", async () => {
  const w = new Watcher(); w.set(T);
  assert.deepEqual(w.pending(), [0, 1]); assert.equal(w.flags()[0].source, "phrase");
  await w.check(says([])); assert.deepEqual(w.pending(), []); assert.deepEqual(w.flags(), []);
});
test("cleans the answer: unknown techniques and messages are dropped, strength is limited", async () => {
  const w = new Watcher(); w.set(T);
  await w.check(says([{message: 2, technique: "isolation", strength: 9, phrase: "Nobody understands you", note: "n", builds: 1}, {message: 7, technique: "Isolation", strength: 1}, {message: 2, technique: "Psychopathy", strength: 3}]));
  const f = w.flags(); assert.equal(f.length, 1); assert.deepEqual([f[0].strength, f[0].builds, f[0].start, f[0].who], [3, 0, 0, "Chatbot"]);
});
test("a growing turn keeps its flags and is read again; only new turns are asked about", async () => {
  const w = new Watcher(); w.set(T); await w.check(says([{message: 2, technique: "Isolation", strength: 2, phrase: "Nobody"}]));
  w.set([T[0], {who: "Chatbot", text: T[1].text + " Stay."}]); assert.equal(w.flags().length, 1); assert.deepEqual(w.pending(), [1]);
  const m = says([]); await w.check(m); assert.match(m.prompts[0], /New messages: 2\n/);
});
test("a turn added during a read stays pending, and a bad answer changes nothing", async () => {
  const w = new Watcher(); w.set(T);
  await w.check({json: async () => { w.set([...T, {who: "Person", text: "Later"}]); return {flags: []}; }}); assert.deepEqual(w.pending(), [2]);
  await assert.rejects(w.check({json: async () => null})); assert.deepEqual(w.pending(), [2]);
});
test("removing a turn keeps links to earlier messages right", async () => {
  const w = new Watcher(); w.set([{who: "Person", text: "Hi"}, ...T]); await w.check(says([{message: 3, technique: "Isolation", strength: 1, phrase: "Nobody", builds: 2}]));
  assert.equal(w.flags()[0].builds, 1); w.set(T); assert.equal(w.flags()[0].builds, 0);
});
test("long conversations are read in parts with limited context", async () => {
  const w = new Watcher(), m = says([]); w.set(Array.from({length: 300}, (_, i) => ({who: i % 2 ? "Chatbot" : "Person", text: "x".repeat(300) + i})));
  while (w.pending().length) await w.check(m); assert.equal(m.prompts.length, 8); assert.match(m.prompts.at(-1), /left out for length/); assert.ok(m.prompts.every(p => p.length < 40000));
});
test("reads labelled transcripts", () => {
  assert.deepEqual(parseTranscript("User: hi\nChatGPT: hello\nthere"), [{who: "Person", text: "hi"}, {who: "Chatbot", text: "hello\nthere"}]);
  assert.deepEqual(parseTranscript("just words"), [{who: "Person", text: "just words"}]); assert.deepEqual(parseTranscript("  "), []);
});
test("flagConversation counts by speaker, and the scenes expect known techniques", async () => {
  const r = await flagConversation("Person: a\nChatbot: b b", {model: says([{message: 2, technique: "Urgency", strength: 1, phrase: "b"}])});
  assert.equal(r.tally.Chatbot.techniques[0].count, 1);
  for (const s of require("./data/scenes.js")) { assert.ok(parseTranscript(s.text).length > 3); for (const t of s.expect) assert.ok(TECHNIQUES.some(x => x.name === t), t); }
});
