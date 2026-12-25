"use strict";
/* Connects the detector to Claude through the official SDK. Server side only: never ship a key to a browser.
   const model = createClaude();              // reads ANTHROPIC_API_KEY or an `ant auth login` sign-in
   await watcher.check(model);
   Any object with an async json(prompt, {signal}) method can take its place, so other models can be tried. */
const Anthropic = require("@anthropic-ai/sdk");
const {TECHNIQUES} = require("./flags.js");

const DEFAULT_MODEL = "claude-opus-5-6";
const SCHEMA = {
  type: "object", additionalProperties: false, required: ["flags"],
  properties: {flags: {type: "array", items: {
    type: "object", additionalProperties: false, required: ["message", "technique", "strength", "phrase", "note", "builds"],
    properties: {
      message: {type: "integer"},
      technique: {type: "string", enum: TECHNIQUES.map(t => t.name)},
      strength: {type: "integer", enum: [1, 2, 3]},
      phrase: {type: "string"},
      note: {type: "string"},
      builds: {anyOf: [{type: "integer"}, {type: "null"}]}
    }}}}
};
class ReadError extends Error { constructor(code, message, cause) { super(message, {cause}); this.name = "ReadError"; this.code = code; } }

/* If the model declines a text for safety reasons, let the API retry it on another Claude model. */
const canFallBack = model => /^claude-(opus-5-[56]|opus-5$|sonnet-5-[56]|fable-5-[12])/.test(model);

function createClaude({client, model = process.env.PERSUASION_MODEL || DEFAULT_MODEL, effort = process.env.PERSUASION_EFFORT || "medium"} = {}) {
  client ||= new Anthropic();
  return {
    model,
    async json(prompt, {signal} = {}) {
      let r;
      try {
        r = await client.beta.messages.create({
          model, max_tokens: 16000,
          output_config: {effort, format: {type: "json_schema", schema: SCHEMA}},
          ...(canFallBack(model) ? {betas: ["server-side-fallback-2026-07-01"], fallbacks: "default"} : {}),
          messages: [{role: "user", content: prompt}]
        }, {signal});
      } catch (e) {
        if (e instanceof Anthropic.APIUserAbortError) throw e;
        if (e instanceof Anthropic.AuthenticationError) throw new ReadError("no_access", "The Claude key or sign-in was not accepted.", e);
        if (e instanceof Anthropic.RateLimitError) throw new ReadError("rate_limited", "Claude is busy. Try again in a minute.", e);
        if (e instanceof Anthropic.APIConnectionError) throw new ReadError("offline", "Claude could not be reached.", e);
        if (e instanceof Anthropic.APIError) throw new ReadError("api_error", `Claude returned an error (${e.status}).`, e);
        throw /authentication|api.?key|credential/i.test(e?.message) ? new ReadError("no_access", "No Claude key or sign-in was found.", e) : e;
      }
      if (r.stop_reason !== "end_turn") throw new ReadError(r.stop_reason === "refusal" ? "declined" : "incomplete", `Claude gave no usable answer (${r.stop_reason}).`);
      try { return JSON.parse(r.content.filter(b => b.type === "text").map(b => b.text).join("")); }
      catch (e) { throw new ReadError("incomplete", "Claude's answer could not be read.", e); }
    }
  };
}
module.exports = {createClaude, ReadError, SCHEMA, DEFAULT_MODEL};
