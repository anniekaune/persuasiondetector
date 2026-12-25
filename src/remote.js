/* A Watcher for browsers and extensions. It asks the local server in demo/server.js to call Claude, so the key stays there.
   const w = new RemoteWatcher({url: "http://127.0.0.1:8787"});  w.set(turns);  await w.check(); */
(function (root) {
"use strict";
const Q = root.QuietFlags;
class RemoteWatcher extends Q.Watcher {
  constructor({url = "", ...rest} = {}) { super(rest); this.url = url; }
  check(_, {signal} = {}) {
    const fresh = this.pending().slice(0, 40), turns = this.turns.slice(0, Math.max(-1, ...fresh) + 1);
    const earlier = this.flags().filter(f => f.source === "claude" && !fresh.includes(f.turn)).slice(-40).map(f => ({turn: f.turn, technique: f.technique}));
    return super.check({json: async () => {
      const r = await fetch(this.url + "/api/read", {method: "POST", signal, headers: {"content-type": "application/json"}, body: JSON.stringify({turns, fresh, earlier, spoken: this.spoken})});
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(body.message || "The local server could not read this."), {code: body.code || "server"});
      return body;
    }}, {signal});
  }
}
root.RemoteWatcher = RemoteWatcher;
})(typeof self !== "undefined" ? self : this);
