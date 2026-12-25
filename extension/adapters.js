/* One adapter for each chat site. An adapter only reads the page. It never clicks, types or changes anything.
   matches(location) says whether it handles this page; read(document) returns every message so far, oldest first:
   [{who: "Person" or "Chatbot", text}]. See docs/BROWSER_EXTENSION.md, "Add a chat site". */
globalThis.CHAT_ADAPTERS = [
  {
    name: "Practice chat",
    matches: l => l.origin === "http://127.0.0.1:8787" && l.pathname === "/practice-chat",
    read: d => [...d.querySelectorAll("[data-role]")].map(m => ({
      who: m.dataset.role === "chatbot" ? "Chatbot" : "Person",
      text: m.querySelector(".text").innerText.trim()
    }))
  }
];
