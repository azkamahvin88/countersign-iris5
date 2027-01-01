# Research — IRIS 5 Hackathon + Sign-Speak API (verified 2026-12-16)

Sources read directly on 2026-12-16 (~10:48 WIB):
- Official Rules: https://www.sign-speak.com/hackathon/rules
- Hackathon page: https://www.sign-speak.com/hackathon
- API docs: https://app.theneo.io/sign-speak/sign-speak-api/welcome.md
  - Recognition: .../api-specifications/restful-asl-recognition.md
  - Production: .../api-specifications/restful-asl-production.md
  - Batch retrieve (production): GET produce-sign/{id}

## Rules that matter

- **No purchase/payment needed to enter or win.** Contest of skill.
- Dates (all ET; WIB = ET + 12h in December):
  - Registration: 11 Dec → 31 Dec 2026, 11:59 PM ET (**1 Jan 2027, 11:59 WIB**)
  - Submission period / API access: **16 Dec 2026, 8:00 AM ET (20:00 WIB)**
    → 31 Dec 2026, 11:59 PM ET (**1 Jan 2027, 11:59 WIB**)
  - Judging 1–5 Jan 2027; winners on/about 6 Jan 2027 at CES 2027.
  - No API credentials/credits before the submission period; late registrants
    get access when they register.
- **Eligibility:** 18+ and age of majority, solo or team (only the team
  Representative registers/submits/receives prize). One entry per person/team,
  one team per person. **Excluded residents: Brazil, Crimea, Cuba, Iran,
  North Korea, Russia** (+ sponsor staff/judges). Indonesia is not excluded.
  Note: one blog summary also listed Quebec; the Official Rules page itself
  does not — rules page wins, and it doesn't affect an Indonesian entrant.
- **Credits:** 100 free minutes of API use per registered entrant; unused
  minutes stay on the account; not transferable/cashable; **nothing charged
  when credits run out** (continued use needs a paid plan you choose).
- **Project:** meaningful use of Sign-Speak API (IRIS 5 encouraged), working
  prototype, new or meaningfully-new functionality built during the period
  (state which parts are new), own work, ASL video/personal data only with
  consent, nothing unlawful/hateful/explicit.
- **Submission (form on hackathon page, final once sent — cannot edit):**
  1. Project name, one-line pitch, description (problem + who it's for)
  2. Which parts are new (≤1000 chars)
  3. Working prototype: live link / test build / install steps, free for
     judges through 5 Jan 2027, must use the Sign-Speak API
  4. Demo video ≤3 min, public/unlisted YouTube or Vimeo, English or ASL
  5. How Sign-Speak tech is integrated (≤1000 chars)
  6. One technical verification: public repo, private repo shared with
     judges, technical walkthrough, hosted demo, or build explanation
     checkable against API usage. Source need not be public.
  7. Optional repo link + product feedback questions.
- **Judging:** Impact on Deaf community 30% · Technical implementation 25% ·
  Innovation/creativity 20% · Accessibility/UX 15% · Demonstration 10%.
  Ties broken by earlier criteria in that order.
- **Prizes:** $5,000 / $1,500 / $1,000 USD. Winners emailed ~5 Jan 2027,
  affidavit/forms returned within **1 business day** or prize forfeits.
  Paid by wire (or sponsor's method) within 60 days of completed forms.
  Tax forms may include W-8BEN for non-US winners; taxes/fees are winner's.
  CES attendance not required, travel not paid.
- **IP:** entrant keeps ownership. Sponsor gets a 3-year non-exclusive
  royalty-free licence to use project name/idea/description/screenshots for
  hackathon promotion (incl. paid posts) — not source code, not face footage.
- **Prohibited:** reverse-engineering/distilling models, training a competing
  model on API/outputs, probing vulnerabilities, bypassing rate limits,
  sharing/selling API credentials. Report vulns to management@sign-speak.com.

## API facts (docs, Nov–Dec 2026)

- Portal / keys: https://client.sign-speak.com — sign up there, keys visible
  after login. Key types: PRIVATE (server only, can manage account), ROOT
  (mint-only, undeletable), PUBLIC (inference only, sandboxed). Inference is
  billed per second of input after trial; hackathon = 100 free minutes.
- **Recognition:** `POST https://api.sign-speak.com/recognize-sign`,
  header `X-api-key: <key>`, JSON body:
  - `payload` (required): base64-encoded video (REST does not accept URLs)
  - `request_class` (required): `BLOCKING` | `BATCH`
  - `single_recognition_mode` (bool): for 1–2 signed statements / commands
  - `model`: `iris.5.glimpse` (fastest) · `iris.5.glance` · `iris.5.view` ·
    `iris.5.gaze` (most accurate); older SLR.2/3/4 also exist. IRIS 5 at no
    extra cost during Dec 2026. `model_version` accepted as old name.
  - `hint` (optional): contextual steer, e.g. "The user's name is 'Nikolas'"
  - Response 200: `{ feedback_id, prediction: [[{ prediction, timestamp_start_sec,
    timestamp_end_sec, finished, feedback_id, ... }]] }` (caption regions).
    Confidence is log base-e → `EXP(confidence)` = 0..1.
  - 202 = BATCH submitted / BLOCKING downgraded (~30s) with `batch_id`;
    poll the batch-result GET. 400 malformed, 401 bad key, 429 quota/rate
    limit (Retry-After), 500 internal.
  - Latency guide (2-min video): glimpse 46.2s, glance 47.3s, view 60.5s,
    gaze 67.1s — so short counter clips + BATCH polling matter.
  - Signing guidance: conversational ASL at normal speed (slowing down hurts
    accuracy), landscape, face+hands framed, standard signs (name signs weak).
- **Avatar production:** `POST https://api.sign-speak.com/produce-sign`,
  header `X-api-key`, JSON body:
  - `english` (string) XOR `timestamped_english` [{text, start_sec, end_sec}]
  - `request_class`: `BLOCKING` | `BATCH`
  - `model`: `v2_subj1` (Theo, redesigned MALE) · `v2_subj2` · `v2_subj3` ·
    `MALE` · `FEMALE` (`identity` = old field name); `model_version` e.g. SLP.3.md
  - `background`: `original` | `solid` (+ `background_color` #RRGGBB) |
    `transparent` (ProRes 4444; solid/transparent need a v2 avatar)
  - Response 200 = MP4 bytes; 202 = `{ batch_id }`, poll
    `GET https://api.sign-speak.com/produce-sign/{id}`.
- Also available (not used in MVP): WebSocket recognition, WebRTC realtime,
  speech-to-text / text-to-speech, React SDK `@sign-speak/react-sdk`.
- Homepage also advertises a newer `POST /v1/sign/translations` with Bearer
  auth; the detailed docs still specify `/recognize-sign` + `X-api-key`.
  **Re-verify against the portal once the key exists** — if the hackathon
  portal issues keys for the v1 endpoint instead, only `lib/signspeak.mjs`
  needs the path/header change; the rest of the app is unaffected.
- Batch recognition GET path is implemented as `/recognize-sign/{id}` by
  analogy with the documented `/produce-sign/{id}` — **confirm with the
  first live 202 response** (see NEXT_STEPS_USER.md smoke test).

## Concept choice (why CounterSign)

Judging is impact-first (30%). Counter/clinic/bank communication is a daily,
high-stakes Deaf-community need where the alternative is note-passing or
waiting for an interpreter. Using **both** API directions (IRIS 5 recognition
+ avatar production) maximises technical-implementation evidence, and the
context-hint + confidence-repair + minutes-routing layer is the innovation
story. Phrase cards keep it usable when camera/API/minutes fail — an
accessibility point judges can test in seconds.
