# Bol ke Likho · voice-first dental case sheets

**Speak. The case sheet writes itself.**

Bol ke Likho ("speak and write") is a voice-first prototype for small dental clinics in India, built by [Dentyaan](https://dentyaan.com) for **India Runs on Voice** (Scaler x Wispr Flow), theme: Healthcare access.

In a 1 to 5 chair clinic in a tier 2 or 3 town, the dentist explains the diagnosis to the patient in Telugu, Hindi or a mix, then has to write it all again in English. Notes end up short or missing, follow-ups are forgotten and the patient leaves with nothing they can read. In the chair the dentist's hands are gloved and busy, so speaking is the only practical input.

**Live demo:** https://tanilkumar0001.github.io/bol-ke-likho/ · **Demo video:** https://youtu.be/wZbgDm4hLUU

## The one core flow (works end to end)

1. **Voice check-in.** The assistant taps the mic and hands the phone to the patient. The app asks, in Telugu, Hindi or English, for name, age, phone number and problem. The patient speaks; the form fills itself; the app reads it back ("Ramesh, 42 years, … Correct?") and the patient says *avunu* / *haan* / *yes*. Missing or invalid fields are asked again (max two retries, then the assistant types).
2. **In the chair.** The dentist taps *Start visit* and talks normally. Code-mixed speech ("lower right six lo deep cavity undi, RCT cheyyali") is captured with a live waveform and timer.
3. **Gloved-hand voice commands** after the wake word *Dentyaan*:
   - "Dentyaan, photo lower right six" grabs the camera frame and files it to tooth 46
   - "Dentyaan, next visit one week" books the follow-up
   - "Dentyaan, stop visit" ends recording
4. **Case sheet in seconds.** Chief complaint, history, medical history, findings per tooth on an FDI tooth chart, diagnosis, treatment plan with sittings, prescription (drug, dose, frequency, days), advice, next visit. Every item links back to the transcript line it came from.
5. **Review and approve.** Low-confidence words are yellow and the app asks one short question ("Did you say tooth 27 or 17?"). The dentist edits by speaking ("add tablet Ketorol DT SOS") or tapping, then approves. Nothing is final without approval.
6. **Patient message.** A plain-language summary (under 80 words) in the patient's language, played as a voice note and sent on WhatsApp, plus the reminder for the day before the next visit.

## Try it

- Open the live link in **Chrome** (Android phone or desktop) and allow the microphone.
- No microphone? Tap one of the **demo visits** (Telugu, Hindi, English). They run the same pipeline with recorded-style transcripts.
- Add `?demo=te&auto` to the URL to play a full visit hands-free (`hi` and `en` also work; `&speed=2` to go faster).

## Run it (no keys needed)

With Docker:

```bash
git clone https://github.com/tanilkumar0001/bol-ke-likho.git
cd bol-ke-likho
docker compose up --build
# open http://localhost:8080 in Chrome
```

No `.env` file and no API keys are needed: the app starts on its main screen and everything runs on the built-in rules engine. `.env.example` lists the one optional variable (a Gemini key for the optional AI mode, which is entered in the app's Settings and stays in the browser).

Without Docker, any static server works, for example `python3 -m http.server 8000`. The microphone needs `localhost` or HTTPS.

Run the tests (Node 18+):

```bash
node --test tests/parser.test.mjs
```

## How voice is handled

| Problem | What the prototype does |
| --- | --- |
| Telugu, Hindi and English in one sentence | Chrome speech recognition (te-IN, hi-IN, en-IN). The parser understands native script and romanised words: *kinda kudi aaru*, *नीचे बाएं छह*, *lower right six* all become tooth 46 |
| Dental terms and drug brands | Built-in dental vocabulary and an Indian medicine list (Augmentin, Zerodol P, Metrogyl, Pan 40, Dolo 650 and more). Unknown names get the 3 closest options |
| Clinic noise (drill, suction) | Browser noise suppression on the mic; when the meter detects drill-like high-frequency noise, voice commands are paused so the drill never triggers one |
| Who said what | Speaker chip (Auto, Dentist, Patient). Only the dentist's speech fills findings, diagnosis and prescription; patient speech fills history |
| Misheard words | Lines below 60% confidence turn yellow; tooth numbers from them become a one-tap question |
| Never invent | Anything not said shows as "Not mentioned". Messages are built from templates over the approved sheet, not free text |
| No internet | The app shell works offline (service worker). Audio of a visit started offline is kept on the device and the visit is marked "Saved, will process when online" |

## Under the hood

Plain HTML, CSS and JavaScript modules. No framework, no server, no secrets.

```
Dockerfile          nginx image that serves the app (docker compose up)
index.html          app shell
css/style.css       mobile-first UI
js/app.js           screens and flow (check-in, visit, review, message, demo)
js/parser.js        speech -> structured case sheet (rules engine, pure functions)
js/drugs.js         medicine list + fuzzy matching
js/message.js       Telugu / Hindi / English patient messages and read-back
js/speech.js        Web Speech recognition, text-to-speech, mic meter, recorder
js/i18n.js          interface text in three languages
js/store.js         visits in localStorage, audio in IndexedDB (on device only)
js/ai.js            optional: one Gemini structured-output call for the case sheet
js/demo.js          sample visits for the demo mode
tests/              Node tests for the parser
```

**Optional AI mode.** In Settings you can paste a Gemini API key. The transcript then goes through one structured-output call that returns the case sheet JSON (schema in `js/ai.js`). The key is stored only in your browser. Without a key everything runs on the rules engine.

**Privacy.** Visits, photos and audio stay on the device. Nothing is uploaded. Consent for recording is taken at check-in.

## What it depends on

- Chrome's speech recognition (uses Google's servers; needs network) and the device's text-to-speech voices (Android Chrome includes Telugu and Hindi)
- WhatsApp click-to-chat for sending; automated voice notes and reminders need the WhatsApp Business API in production
- For production: a code-switching speech model with custom vocabulary (Google Chirp or Sarvam), speaker diarisation, and the Dentyaan record system that already runs in our clinics

## Built by

Dentyaan, a dental record platform for small and rural clinics, already live in five clinics. Bol ke Likho is the voice layer we are building into it.

## License

MIT
