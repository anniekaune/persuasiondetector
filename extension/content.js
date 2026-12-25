/* Runs in the chat page after someone presses "Watch this tab". Sends the messages to the side panel once they stop changing. */
(() => {
  globalThis.stopPersuasionFlags?.();                      // pressed twice: replace the earlier watcher
  const adapter = globalThis.CHAT_ADAPTERS.find(a => a.matches(location));
  if (!adapter) { chrome.runtime.sendMessage({type: "unsupported"}).catch(() => {}); return; }
  const SETTLE = 1200, LONGEST = 5000;                     // wait for a streamed reply to pause, but not for ever
  let timer = 0, waiting = 0, last = "";
  const send = () => {
    waiting = 0; let turns;
    try { turns = adapter.read(document).filter(t => t.text); } catch { chrome.runtime.sendMessage({type: "unreadable", site: adapter.name}).catch(() => {}); return; }
    const now = JSON.stringify(turns); if (now === last) return; last = now;
    chrome.runtime.sendMessage({type: "turns", site: adapter.name, turns}).catch(() => {});       // rejects when the panel is closed
  };
  const observer = new MutationObserver(() => {
    waiting ||= Date.now(); clearTimeout(timer);
    timer = setTimeout(send, Math.max(0, Math.min(SETTLE, waiting + LONGEST - Date.now())));
  });
  observer.observe(document.body, {childList: true, subtree: true, characterData: true});
  const heard = m => { if (m?.type === "stop") stop(); };
  const stop = globalThis.stopPersuasionFlags = () => { observer.disconnect(); clearTimeout(timer); chrome.runtime.onMessage.removeListener(heard); };
  chrome.runtime.onMessage.addListener(heard);
  send();
})();
