# Til

A free browser extension (Chrome, Edge, Brave, Opera, Firefox) to learn a language with the YouTube videos you already like. [Lire en français](README.fr.md)

![Dictionary on a YouTube subtitle](docs/youtube.en.png)

- **Clickable subtitles.** Hover over a word to see what it means in that sentence, then save it.
- **Translation when you need it.** It stays hidden until you hover or pause, so you try to understand first.
- **Spaced repetition.** Saved words come back just before you forget them (FSRS algorithm), and you write them yourself. There is also a matching game.
- **A tour and advice.** An interactive copy of the player explains each button, and a page gives study tips with links to the research.
- **A quokka keeps you company.** It plays, laughs, yawns, sleeps when you leave, and reacts to your answers. You can tickle it, move it, rename it or hide it.
- **30 languages**, in any pair: Arabic, Bengali, Brazilian Portuguese, Catalan, Chinese, Czech, Danish, Dutch, English, Finnish, French, German, Greek, Hebrew, Hindi, Hungarian, Indonesian, Italian, Japanese, Korean, Norwegian, Polish, Romanian, Russian, Spanish, Swedish, Thai, Turkish, Ukrainian, Vietnamese.

## Why

Most extensions that show two subtitles at once are paid, and they stop at translating: nothing helps you remember the words. Til is free, and adds a notebook that brings each word back at the right time, based on research about memory.

## Install

Til is a browser extension for computers. It is not in the browser stores yet, so you add it by hand. It takes about two minutes.

| Browser | Works? | Page to open |
|---|---|---|
| Chrome | Yes, tested | `chrome://extensions` |
| Microsoft Edge | Same engine as Chrome, not tested yet | `edge://extensions` |
| Brave | Same engine as Chrome, not tested yet | `brave://extensions` |
| Opera | Same engine as Chrome, not tested yet | `opera://extensions` |
| Vivaldi | Same engine as Chrome, not tested yet | `vivaldi://extensions` |
| Firefox 128 or later | Yes, tested, but only until Firefox is closed (see below) | `about:debugging#/runtime/this-firefox` |
| Safari, phones, tablets | No | |

### Chrome, Edge, Brave, Opera, Vivaldi

1. Click the green **Code** button at the top of this page, then **Download ZIP**.
2. Unzip the file and put the folder somewhere you will keep it. If you delete or move it, Til stops working.
3. In a new tab, open the page of your browser from the table.
4. Turn on **Developer mode**.
5. Click **Load unpacked** and choose the folder that contains the file `manifest.json`.
6. Choose your two languages in the page that opens.

To keep Til in sight, click the puzzle icon next to the address bar, then the pin next to Til.

### Firefox

1. Download the ZIP and unzip it, as above.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on** and choose the file `manifest.json` in the folder.

Firefox removes extensions that Mozilla has not signed when you close it, and your saved words can go with it. Make a backup in the settings of Til before closing. This limit will go away once Til is on the Firefox add-ons site.

### First video

Open a YouTube video that has subtitles in the language you are learning and click **Learn**, at the top left of the player.

## Choose your AI (optional)

| | Without AI | With AI |
|---|---|---|
| Words | Simple translation | Meaning in that exact sentence, grammar, pronunciation, synonyms, examples |
| Subtitles | Simple translation | Translated with their context |
| Reviews | The sentence from the video | A new sentence each time |
| Price | Free | Free with Google Gemini or Groq, within their limits |

Without AI, Chrome translates subtitles and words for free (computer, Chrome 138 or later, most languages). Firefox has no free translation built in, and other browsers may not either: there, add an AI key, some are free. With an AI, you also get the full dictionary (meaning in context, grammar, pronunciation, synonyms) and a new sentence at each review.

Til has a guide that takes you to the right page and checks the key for real as soon as you paste it.

| AI | Offer (December 2026) | Get a key |
|---|---|---|
| Google Gemini | Free offer | [aistudio.google.com](https://aistudio.google.com/apikey) |
| Groq | Free offer | [console.groq.com](https://console.groq.com/keys) |
| OpenRouter | A few free requests a day | [openrouter.ai](https://openrouter.ai/keys) |
| OpenAI | Paid by use | [platform.openai.com](https://platform.openai.com/api-keys) |
| Claude | Paid by use | [platform.claude.com](https://platform.claude.com/settings/keys) |
| Mistral | Paid by use | [console.mistral.ai](https://console.mistral.ai/api-keys) |
| DeepSeek | Paid by use | [platform.deepseek.com](https://platform.deepseek.com/api_keys) |
| Grok (xAI) | Paid by use | [console.x.ai](https://console.x.ai) |

Keys are stored in your browser and sent only to the AI they belong to, with the words and subtitles to translate. There is no server and no tracking. On free offers, your texts may be used to improve the AI.

![The guide to get a key](docs/guide.en.png)

![The tour of the buttons](docs/tour.en.png)

## When something changes

| What happens | What Til does |
|---|---|
| A model is retired | Picks another cheap model that exists, and tells you. Never an expensive one without asking |
| A model refuses an option | Tries again with simpler options, and remembers what works |
| No credit left, AI down | Uses your other keys if you agreed to it, then Chrome's translation |
| YouTube changes its subtitles | Tries three ways to read them. You can also load an `.srt` or `.vtt` file |
| No connection | Reviews still work, with the sentences of the videos |
| A new version of Til | Shows a message, if the GitHub address is in the manifest (see below) |

In the settings, **Check that everything works** tests each part for real.

**Update Til:** download the new ZIP, replace the files in your folder, then click the reload arrow in the extensions page of your browser. Your words are kept. Make a backup from time to time anyway.

**If you publish your own copy:** add `"homepage_url": "https://github.com/you/your-repo"` to `manifest.json`, and increase `version` at each release. Til will then tell its users when a new version is out.

![The notebook](docs/notebook.en.png)

![Some moods of the quokka](docs/quokka.png)

## How it is made

Plain JavaScript, with no dependency and nothing to build.

| File | Role |
|---|---|
| `src/languages.js` | The list of languages. One line per language |
| `src/core.js` | Shared helpers: cutting text into words, checking answers, spaced repetition |
| `src/youtube-page.js` | Gets the subtitles from the YouTube player |
| `src/youtube.js` | Subtitles, translation and dictionary on the video |
| `src/notebook.js` | The notebook: words, reviews, settings |
| `src/providers.js` | The AIs: addresses, choice of the model, errors, replacements |
| `src/ai.js` | What is asked to the AI, and how the answers are checked |
| `src/ai-guide.js` | The guide to get a key |
| `src/background.js` | Service worker: calls the AI and saves the words |
| `src/help.js` | The tour of the buttons and the advice |
| `src/quokka.js`, `src/quokka.css` | The quokka: drawing, moods, movements |
| `src/verb-course.js`, `src/conjugation-pt.js` | Conjugation course |
| `locales/` | Interface texts, in 10 languages |

**Add a language:** add a line to `src/languages.js`. **Add an AI:** add an entry to `src/providers.js` and its address to `host_permissions` in `manifest.json`. **Translate the interface:** copy `locales/en.json`, translate it, and add `ui: true` to the language.

**Tests:** `npm test`. The browser tests also need `npm install playwright` and `npx playwright install chromium`.

## Limits

- The video must have subtitles, even automatic ones, in the language you are learning.
- YouTube can change its player at any time, which can break the subtitles.
- The conjugation course only exists for Brazilian Portuguese explained in Spanish. In other languages, verbs are learned like other words.
- The AI can be wrong, especially for rare words and less common languages.

Personal and educational project, not affiliated with YouTube or any AI company. The idea, the choices and the testing on real videos are mine; I worked on part of the code, and AI (Claude, by Anthropic) wrote most of it. [MIT licence](LICENSE); the fonts are under the SIL Open Font License (see `fonts/`).
