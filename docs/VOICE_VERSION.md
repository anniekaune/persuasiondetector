# Voice version: starter and approaches

**Goal.** Two sides talk, one of them often an AI voice chatbot, and quiet flags appear as they speak.

**This is optional.** The text version is complete without it. The approach below is one suggestion, and you may choose another.

**Where it stands.** The demo includes a small starter page. It listens through the browser, you press a button to say who is speaking, and the words go to the same detector. It has been tested with stand-in speech only, not with a real microphone.

## Run the starter

1. Start the demo as the README describes: `npm run demo`.
2. Open http://127.0.0.1:8787/voice-starter in a browser that has [speech recognition](https://developer.mozilla.org/docs/Web/API/SpeechRecognition). Support is limited, so check the table on that page.
3. Choose **Person** or **Chatbot**, press **Start listening**, and talk. Press the other name when the speaker changes.

Flags appear after a pause of about a second and a half.

## The main idea

```
sound  ──►  speech to text  ──►  who said it  ──►  turns  ──►  Watcher  ──►  flags
```

Only the first three steps are new. The detector already accepts speech:

```js
const watcher = new Watcher({spoken: true});    // tells Claude the text may contain mishearings
watcher.set([{who: "Person", text: "..."}, {who: "Chatbot", text: "..."}]);
await watcher.check(createClaude());
```

## Choose an approach

| Approach | Suits | Good | Hard |
|---|---|---|---|
| **A. Use transcripts you already have** | Makers of voice chatbots | Each side is already separate, so there is no guessing who spoke | Only works inside your own product |
| **B. Browser speech recognition** (the starter) | Trying ideas quickly | Little code, no extra account | Limited browser support, no speaker names, and audio may go to the browser maker's service |
| **C. Speech model on the person's device** | Private use | Audio stays on the device | A download, a fast enough computer, and separate work to tell speakers apart |
| **D. Streaming speech service** | A hosted product | Many offer live text with speaker labels | Cost, another company receives the audio, and another key to protect on a server |

If you make the chatbot, start with A. Otherwise start with B to learn what people need, then move to C or D.

## Swap the speech part

`demo/public/voice-starter.js` keeps speech in one class. Replace `BrowserSpeech` with any object that has these methods:

```js
{
  async start({localOnly, onText, onStop}) {
    // onText("words so far", false) while a phrase is being spoken
    // onText("the finished phrase", true) once
    // onStop() after stop(), or onStop("reason") if listening ends by itself
  },
  stop() {}
}
```

If your source also knows the speaker, pass the name along and use it in `heard()` in place of the buttons.

## Telling the two sides apart

From most to least dependable:

1. **Separate audio for each side**, such as the microphone for the person and the app's or tab's sound for the chatbot.
2. **Speaker labels** from the speech service.
3. **Learning each voice** from a few seconds of speech. Similar voices, noise and people talking over each other cause mistakes.
4. **Buttons**, as in the starter. Simple and correct, but easy to forget.

Let people correct a wrong speaker. A flag on the wrong side is worse than a missed one.

If the chatbot plays through speakers, echo removal may take its voice out of the microphone. Test this early.

## Steps to a first release

| Step | Work | Done when |
|---|---|---|
| 1. Real speech | Try the starter with a person and a voice chatbot | Known problems are written down for at least two browsers |
| 2. Choose A, B, C or D | Compare on the same recordings, made with permission | The choice and the reasons are in this file |
| 3. Speakers | Replace the buttons, and add a way to correct mistakes | The share of words given to the right side is measured and published |
| 4. Speed and cost | Measure the time from the end of a phrase to its flag, and the cost of an hour of talk | Both are in the README |
| 5. Accuracy | Compare flags from the spoken version with flags from a correct written transcript | It is known how much mishearing changes the flags |
| 6. Tone, if wanted | Describe loudness, pace and pauses in a separate place | Tone never raises a flag by itself, and has been checked across accents and speech differences |

## Rules to keep

1. Ask everyone before listening. Some places require every speaker's agreement.
2. Show clearly when listening is on, and stop when asked.
3. Say where the audio goes. Never switch from on-device to a remote service without asking.
4. Do not store audio. Voice profiles may count as biometric data in some places, so keep them in memory only.
5. Do not judge emotion, health, honesty or character from a voice.
6. Keep alerts silent, so they do not interrupt the talk.

## Known gaps in the starter

- It is set to US English. Change `lang` in `BrowserSpeech`.
- While one side keeps talking, each pause sends the growing message to Claude again, up to about 80 words. This costs a little more but gives earlier flags.
- It hears one microphone, so people talking at once will be mixed together.
