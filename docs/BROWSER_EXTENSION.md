# Browser extension: plan and starter

**Goal.** Someone chatting with an AI chatbot in their browser sees quiet flags beside the chat, as it happens.

**Where it stands.** `extension/` is a working starter for Chrome. It reads a practice chat page and shows flags in the side panel. It does not support any real chatbot site yet, and it needs the local server from this repository. It is not ready for a store.

## Run the starter

1. Run `npm install`, then `npm run build:extension`.
2. In Chrome, open `chrome://extensions`, turn on **Developer mode**, press **Load unpacked** and choose `dist/extension`.
3. Copy the extension's ID from that page, sign in to Claude as the README describes, and start the server with the ID:
   ```sh
   EXTENSION_IDS=your-extension-id npm run demo
   ```
   In Windows PowerShell: `$env:EXTENSION_IDS="your-extension-id"; npm run demo`
4. Open http://127.0.0.1:8787/practice-chat, click the extension's toolbar button, and press **Watch this tab**.
5. Press **Next message** on the page. A flag should appear after the fourth message.

`npm run test:extension` does the same with a stand-in for Claude.

## How the parts fit

```
chat page          side panel              local server           Claude
content.js   ──►   sidepanel.js     ──►    demo/server.js   ──►   API
adapters.js        RemoteWatcher           holds the key
reads messages     keeps flags in memory   checks who is asking
```

- `adapters.js` is the only code that knows a site's layout.
- `content.js` waits until a streamed reply has paused for 1.2 seconds, then sends every message so far.
- `sidepanel.js` uses the same `Watcher` as the demo, so each message is read once.
- Network calls come from the side panel, because content scripts follow the web page's own [cross-origin rules](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests).

## Rules to keep

1. Watch only after the person presses the button, and show clearly when watching is on.
2. Ask for access to one tab at a time (`activeTab`). Do not ask for all sites.
3. Never put an API key in the extension.
4. Keep conversations in memory only. Store and log nothing.
5. Treat page text as text, never as HTML.
6. Read the page only. Never click, type or change it.
7. No sounds, badges that nag, or pop-ups. No score or judgment of a person.

## Steps to a first release

Each step can be its own pull request.

| Step | Work | Done when |
|---|---|---|
| 1. First real site | Write an adapter for one chatbot site. Check that the site's terms allow it. | A 20-message chat is read in the right order with the right speakers, including while a reply streams |
| 2. Adapter tests | Save a small page with invented messages that copies the site's structure, and test the adapter against it | `npm test` fails if the adapter stops finding messages |
| 3. Long and changing chats | Handle edited messages, regenerated replies, switching chats and pages that load old messages as you scroll | Old flags never show on a different chat, and nothing is read twice without a change |
| 4. Setup without a terminal | Choose how ordinary people connect to Claude (see below) | Someone with no developer tools can go from install to first flag |
| 5. Accuracy | Run `npm run eval`, then test on conversations labelled by independent readers | Results, including false alarms, are published in the README |
| 6. Accessibility and languages | Keyboard use, screen readers, zoom, and testing outside English | Each has been checked, and gaps are listed |
| 7. Firefox and others | Firefox uses a sidebar instead of Chrome's side panel | The same tests pass there |
| 8. Store release | Privacy policy, permission reasons, icons, screenshots, store review | Listed as a beta |

### Choosing how people connect (step 4)

| Option | Good | Hard |
|---|---|---|
| Local app that holds the person's key | Conversations go only to Anthropic, and the project pays nothing | Something extra to install, and a key to create |
| Hosted service | Simplest for the person | Someone must pay, prevent abuse, and look after private conversations |
| Model that runs in the browser | Nothing leaves the computer | Quality is unknown, and needs step 5 first |

The starter uses the first option with a terminal. Decide this before step 8, because it shapes the privacy policy.

## Add a chat site

1. Open the chat in Chrome and use the inspector to find an element that wraps each message and something that marks the speaker. Prefer `data-` attributes and roles to generated class names.
2. Add an adapter to `extension/adapters.js`:
   ```js
   {
     name: "Example chat",
     matches: l => l.hostname === "chat.example.com",
     read: d => [...d.querySelectorAll("[data-message]")].map(m => ({
       who: m.dataset.author === "assistant" ? "Chatbot" : "Person",
       text: m.innerText.trim()
     }))
   }
   ```
3. Return every message on the page, oldest first, with exactly the names `Person` and `Chatbot`. Leave out buttons, menus and "thinking" notes.
4. Rebuild, reload the extension, and check it on a long chat while a reply streams.

No extra permission is needed. Clicking the toolbar button gives access to that tab.

## Known gaps in the starter

- The toolbar click has to be checked by hand, because the automated test opens the panel as a tab.
- Chrome 142 and 143 had a bug that could block extensions from local servers. [Chrome 144 or later](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/pUDh8RiTjJk) is reported to fix it.
- A chat inside a frame from another site is not read.
- The server address is fixed at `127.0.0.1:8787` in `manifest.json` and `sidepanel.js`.
