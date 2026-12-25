"use strict";
/* Puts the starter extension and its copy of the detector in dist/extension, ready for "Load unpacked". */
const fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), out = path.join(root, "dist", "extension");
fs.rmSync(out, {recursive: true, force: true}); fs.cpSync(path.join(root, "extension"), out, {recursive: true});
for (const f of ["persuasion-engine.js", "flags.js", "remote.js"]) fs.copyFileSync(path.join(root, "src", f), path.join(out, f));
console.log("Built " + path.relative(process.cwd(), out));
