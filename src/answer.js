"use strict";
/* What every model has to return, and the errors a model connector may raise. */
const {TECHNIQUES} = require("./flags.js");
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
module.exports = {SCHEMA, ReadError};
