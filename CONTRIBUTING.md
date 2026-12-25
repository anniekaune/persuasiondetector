# Contributing

```sh
npm install
npm test                 # no key needed, nothing is billed
npx playwright install chromium
npm run test:extension   # the demo page and extension in a real browser
npm run test:voice       # the voice starter page, with stand-in speech
```

Useful things to work on:

- **Measure accuracy.** Conversations labelled by several independent readers, shared with permission and with personal details removed.
- **Try local models.** Share results from `npm run eval -- --local MODEL`. See [docs/WITHOUT_CLAUDE.md](docs/WITHOUT_CLAUDE.md).
- **Move the browser extension forward.** Start with [docs/BROWSER_EXTENSION.md](docs/BROWSER_EXTENSION.md).
- **Build the voice version.** [docs/VOICE_VERSION.md](docs/VOICE_VERSION.md) compares approaches.
- **Improve the techniques.** Add a test conversation that shows the gap, and one harmless conversation that should stay quiet.

Please keep to these rules:

- Flags describe wording. No overall score of a person, no diagnosis, no claim about intent.
- Watch both sides the same way.
- Tune the phrase list only on the `tune` sets in `test/data/phrase-cases.js`. The `check` sets are for measuring.
- Never commit API keys or anyone's real conversations.

To report a security problem, use GitHub's private vulnerability reporting if it is turned on for this repository. Otherwise open an issue that says only that you found one.
