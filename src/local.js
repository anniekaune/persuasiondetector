"use strict";
/* Connects the detector to a model running in Ollama on this computer, so that no conversation leaves it and no key is needed.
   const model = createLocal({model: "gemma4:e4b"});
   await watcher.check(model);
   Set PERSUASION_LOCAL_URL to use another address. The conversation is sent to whatever runs there. */
const http = require("http"), https = require("https"), {SCHEMA, ReadError} = require("./answer.js");

/* node:http rather than fetch, because fetch gives up after five minutes and a slow computer can need longer. */
const post = (url, body, signal) => new Promise((ok, no) => {
  const q = (url.protocol === "https:" ? https : http).request(url, {method: "POST", signal, headers: {"content-type": "application/json"}}, r => {
    const parts = []; r.on("data", c => parts.push(c)); r.on("error", no); r.on("end", () => ok({status: r.statusCode, text: Buffer.concat(parts).toString()}));
  });
  q.on("error", no); q.end(JSON.stringify(body));
});

function createLocal({model, url = process.env.PERSUASION_LOCAL_URL || "http://127.0.0.1:11434", context = 16384} = {}) {
  if (!model) throw new ReadError("usage", "Name a model, such as gemma4:e4b.");
  return {
    model,
    async json(prompt, {signal} = {}) {
      // Ollama can cut a long prompt without saying so, which would drop the instructions. This is a rough, careful estimate.
      if (prompt.length / 3 > context - 2000) throw new ReadError("too_long", "This part of the conversation is too long for the local model. Raise the context setting, or split the conversation.");
      const body = {model, stream: false, format: SCHEMA, options: {temperature: 0, num_ctx: context, num_predict: 2000}, messages: [{role: "user", content: prompt}]};
      let r, data;
      try { r = await post(new URL("/api/chat", url), body, signal); }
      catch (e) { if (signal?.aborted) throw e; throw new ReadError("offline", `No local model server answered at ${url}. Is Ollama running?`, e); }
      try { data = JSON.parse(r.text); } catch { /* handled below */ }
      if (r.status === 404) throw new ReadError("no_model", `The model ${model} is not installed. Run: ollama pull ${model}`);
      if (r.status !== 200 || !data) throw new ReadError("api_error", `The local model server returned an error (${r.status}).`, data?.error);
      if (data.done_reason === "length") throw new ReadError("incomplete", "The local model's answer was cut off.");
      const text = String(data.message?.content || "").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");   // some models wrap JSON in a code block
      try { return JSON.parse(text); } catch (e) { throw new ReadError("incomplete", "The local model's answer could not be read. Try another model.", e); }
    }
  };
}
module.exports = {createLocal};
