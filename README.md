# CounterSign — two-way ASL counter interpreter

**Sign-Speak IRIS 5 Hackathon prototype.** A Deaf-first interpreter for the
places where communication breaks down most: clinic reception, bank and
service counters, and emergencies.

A Deaf signer signs to the camera → **IRIS 5** (`POST /recognize-sign`) turns
it into large, clear English text with a confidence score, spoken aloud for
staff. Staff type or dictate a reply → the **Sign-Speak avatar**
(`POST /produce-sign`, `v2_subj1`) signs it back, always with captions.
Both sides land in one ordered conversation transcript that can be downloaded
as a visit summary.

## Why this wins on the judging criteria

| Criterion | Weight | How CounterSign answers it |
|---|---|---|
| Impact on the Deaf community | 30% | Solves a daily, high-stakes need: being understood at a clinic/bank/emergency counter without waiting for an interpreter or passing notes. Sign is the *primary* input, not an afterthought. |
| Technical implementation | 25% | Real IRIS 5 integration both directions, server-side key, BLOCKING→BATCH polling, context hints, model routing, confidence-aware repair loop, 18 automated tests. |
| Innovation | 20% | Context-aware hints (clinic vs bank vs emergency), confidence repair loop that never blames the signer, free-minutes budget routing (glimpse→gaze), phrase cards that spend zero API minutes. |
| Accessibility & UX | 15% | Huge type, high-contrast + large-text modes, captions always on, visual flash instead of beeps, keyboard friendly, reduced-motion respected, plain-language errors. |
| Demonstration | 10% | One screen, one story: appointment → pain → avatar reply → visit summary, in under 3 minutes (see `docs/DEMO_SCRIPT.md`). |

## Run it

```bash
npm test          # 18 tests, zero dependencies
npm start         # http://localhost:4173  (DEMO mode without a key)
```

Live mode (after hackathon registration, see below):

```bash
SIGN_SPEAK_API_KEY=your_key npm start
```

The key is read **only on the server** and never sent to the browser.
Without a key the app runs in clearly-labelled **DEMO mode**: sample
recognition results and a placeholder avatar, so judges can try the full
flow with zero setup. Nothing in demo mode is presented as real.

## How the Sign-Speak API is used

- **Recognition:** `POST https://api.sign-speak.com/recognize-sign` with
  `X-api-key`, base64 video payload, `request_class: "BLOCKING"`,
  `single_recognition_mode: true`, an IRIS 5 `model`, and a `hint` built
  from the selected counter context. If the request is downgraded to BATCH
  (HTTP 202), the server polls `GET /recognize-sign/{id}`.
- **Model routing** (`lib/core.mjs`): emergency → `iris.5.gaze` (most
  accurate), important → `iris.5.view`, everyday → `iris.5.glance`, long
  clips / low remaining minutes → `iris.5.glimpse`. This stretches the 100
  free hackathon minutes where accuracy matters most.
- **Confidence:** the API returns log-confidence; we recover 0–1 with
  `EXP(confidence)` and drive a repair loop — accept / confirm together /
  retry with framing tips + phrase cards.
- **Avatar:** `POST https://api.sign-speak.com/produce-sign` with `english`,
  `request_class: "BLOCKING"`, `model: "v2_subj1"` (Theo, redesigned v2
  avatar; v2_subj2/v2_subj3/MALE/FEMALE selectable). Returns MP4 bytes;
  BATCH downgrades are polled via `GET /produce-sign/{id}`.

## Privacy & honesty

- Video is sent only on an explicit tap (stop recording / upload).
- CounterSign stores nothing; the transcript lives in the page until exported.
- A visible safety note says machine translation does not replace a
  qualified interpreter, and medicine/money/dates/consent must be confirmed
  in writing.

## Project layout

```
server.mjs          zero-dep Node server + API proxy (key stays server-side)
lib/core.mjs        pure logic: contexts, hints, model routing, confidence,
                    response normalising, phrase cards, visit summary
lib/signspeak.mjs   Sign-Speak client (live + labelled mock fallback)
public/             accessible single-page UI (camera, upload, TTS, dictation)
test/               18 node:test tests (core, client incl. batch polling, server)
docs/RESEARCH.md    verified hackathon rules + API facts (2026-12-16)
docs/SUBMISSION_DRAFT.md  copy-paste submission form answers
docs/DEMO_SCRIPT.md       ≤3-minute demo video script + shot list
docs/NEXT_STEPS_USER.md   exact remaining steps for the entrant (free, no payment)
```

## Hackathon facts (verified 2026-12-16, see docs/RESEARCH.md)

- Prizes $7,500 total: 1st $5,000 · 2nd $1,500 · 3rd $1,000. Winners
  announced on/about 6 Jan 2027 at CES. You keep ownership of your project.
- API access opens **16 Dec 2026, 8:00 AM ET = 20:00 WIB**; submissions
  close **31 Dec 2026, 11:59 PM ET = 1 Jan 2027, 11:59 WIB**.
- 100 free API minutes per registered entrant; nothing is charged when they
  run out. No purchase needed to enter or win.
- Open to adults 18+, solo or teams. Excluded residents: Brazil, Crimea,
  Cuba, Iran, North Korea, Russia (Indonesia is **not** excluded).
