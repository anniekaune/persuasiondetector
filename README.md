# persuasiondetector

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![Status: Experimental](https://img.shields.io/badge/Status-Experimental-orange.svg)
![Node.js >= 20](https://img.shields.io/badge/Node.js-%3E%3D20-339933.svg)
![Claude API](https://img.shields.io/badge/Claude-API-D97757.svg)
![Local AI: Ollama](https://img.shields.io/badge/Local_AI-Ollama-black.svg)
[![GitHub Stars](https://img.shields.io/github/stars/anniekaune/persuasiondetector?style=social)](https://github.com/anniekaune/persuasiondetector)

Follows a conversation as it happens and quietly flags wording that may be steering one side. It is made for chats between people and AI chatbots, and works on any written conversation in English.

## Why this exists

The goal is awareness and AI safety. As AI chatbots grow more persuasive, it will get harder for people to notice when they are being steered. We need more tools that help everyone stay alert and protected. This is one of them, and it is open so that others can build on it.

## What it shows

Each flag names the technique, shows the words, and says how strong it is (faint, clear or strong) and how often it has come up. Both sides are watched the same way. There is no overall score, no diagnosis and no claim about anyone's intent. A flag means a line is worth a second look.

> **Experimental.** The accuracy of Claude's flags has not been measured yet. Do not use them as evidence about a person.

## Try it on your computer

You need [Node.js](https://nodejs.org) 20 or later and a Claude API account.

```sh
git clone https://github.com/anniekaune/persuasiondetector.git
cd persuasiondetector
npm install
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm run demo
```

Open http://127.0.0.1:8787, press **Start watching with Claude**, and pick a test conversation or paste your own. Each read is billed to your API account.

## Pick the way that suits you

| You are | Use |
|---|---|
| Curious, and fine with a terminal | The demo page above |
| Checking saved chats | The command line tool |
| Building an app or a chatbot | The JavaScript library |
| Without a Claude account | [docs/WITHOUT_CLAUDE.md](docs/WITHOUT_CLAUDE.md): a white paper and how-to, with a local model example that needs no key |
| Working in another language | The command line tool with `--json` |
| Building the browser extension | [docs/BROWSER_EXTENSION.md](docs/BROWSER_EXTENSION.md) and the starter in `extension/` |
| Building a voice version | [docs/VOICE_VERSION.md](docs/VOICE_VERSION.md) and the starter page at `/voice-starter` in the demo |

### Command line

```sh
node bin/cli.js chat.txt             # labelled lines: "Person: ..." and "Chatbot: ..."
node bin/cli.js chat.txt --json
node bin/cli.js chat.txt --local gemma4:e4b   # a model running in Ollama on your computer, no key needed
node bin/cli.js chat.txt --phrases   # free and offline, but misses most subtle steering
```

### Library

The package is not on npm yet. Install it from GitHub with `npm install github:anniekaune/persuasiondetector`.

```js
const {Watcher, createClaude, flagConversation} = require("persuasiondetector");

// A finished conversation
const {flags, tally} = await flagConversation("Person: ...\nChatbot: ...");

// A live one
const watcher = new Watcher(), model = createClaude();
watcher.set([{who: "Person", text: "..."}, {who: "Chatbot", text: "..."}]);   // the whole conversation so far, on every change
while (watcher.pending().length) await watcher.check(model);                  // asks only about new messages
watcher.flags();   // [{turn, who, technique, strength, phrase, note, builds, start, end, source}]
watcher.tally();   // how often each side used each technique
```

Run one `check` at a time. Keep it on a server or your own computer, because a key in a web page can be copied by anyone who opens it.

The default model is `claude-opus-5-6`. Set `PERSUASION_MODEL` to use another Claude model, and `PERSUASION_EFFORT` (`low`, `medium` or `high`) to trade care for speed and cost. If Claude declines a text for safety reasons, the API may retry it on another Claude model. To try a different provider, pass any object with an async `json(prompt, {signal})` method in place of `createClaude()`. For a model on your own computer, use `createLocal({model: "gemma4:e4b"})`.

## How well it works

`npm run eval` runs Claude on eight test conversations and compares its flags with the expected ones. It makes about eight billed calls. No result has been recorded yet.

The offline phrase list is a rough fallback. On texts that were not used to tune it, its score landed in the expected range for 15 of 22 general texts and 6 of 18 chatbot messages (`npm run eval:phrases`). The expected ranges were chosen by the AI that wrote the code, not by independent readers.

More detail is in [docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md).

## Privacy and fair use

- Reading with Claude sends the conversation to Anthropic. The default model requires Anthropic to keep the data for 30 days. See [Anthropic's privacy information](https://privacy.claude.com).
- With `--local`, the conversation goes only to the model server on your computer.
- The demo server runs only on your computer. It does not store or log conversations.
- Other people's words are in these conversations too. Get their agreement where you can, and check the law where you live before recording speech.
- Do not use this to secretly monitor someone, or to judge, score or diagnose a person.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Licensed under [MIT](LICENSE).
