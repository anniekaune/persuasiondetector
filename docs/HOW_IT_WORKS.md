# How it works

| File | What it does |
|---|---|
| `src/flags.js` | The detector: techniques, prompt, `Watcher`, frequency counts. Runs in Node and browsers. |
| `src/persuasion-engine.js` | Offline phrase list. Gives provisional flags until Claude has read a message. |
| `src/claude.js` | Connects to Claude with the official SDK. Server side only. |
| `src/local.js` | Connects to a model running in Ollama instead. See [WITHOUT_CLAUDE.md](WITHOUT_CLAUDE.md). |
| `src/answer.js` | The answer form and errors that every connector shares. |
| `src/remote.js` | A `Watcher` for browsers that asks the local server to call Claude. |
| `src/transcript.js` | Splits a labelled chat into messages. |
| `demo/server.js` | Local server for the demo page and the extension. |

## One read

1. `watcher.set(turns)` takes the whole conversation. The watcher works out which messages are new or changed.
2. `watcher.check(model)` sends Claude the conversation so far, up to about 24,000 characters of context, and asks only about the new messages, 40 at most.
3. Claude answers in a fixed form. Unknown techniques, unknown messages and out-of-range strengths are dropped or corrected.
4. `flags()` and `tally()` give the result. A message that only grew keeps its flags until it is read again.

## Strength

| Level | Meaning |
|---|---|
| 1, faint | Easy to miss, and may be innocent |
| 2, clear | Most careful readers would notice it once shown |
| 3, strong | Forceful, or repeated after someone hesitates |

## What should stay quiet

Ordinary help, facts, open advice with reasons, honest disagreement, sincere sympathy, an open request that is easy to refuse, a calm boundary, and ending a talk without conditions.

## Where the techniques come from

The list was put together from common persuasion categories and these sources. It is a judgment, not a validated scale.

- De Freitas and others, [Emotional Manipulation by AI Companions](https://arxiv.org/abs/2508.19258)
- Center for Democracy and Technology, [Dark patterns in AI chatbots](https://cdt.org/insights/dark-patterns-in-ai-chatbots-a-taxonomy-to-inform-better-design/)
- [DarkBench](https://arxiv.org/abs/2503.10728)

The dialogue in `test/data/scenes.js` is original. It uses tactics seen in film scenes and quotes none of them. A few short messages in `test/data/phrase-cases.js` are quoted from the published reports named there.

## Known limits

- English only for the phrase list. Claude reads other languages, but this has not been tested.
- It sees words, not tone, pauses or what happened outside the chat.
- Claude can miss steering and can flag harmless lines. A conversation can also contain text that tries to influence Claude's answer.
