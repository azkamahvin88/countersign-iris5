# Submission draft — CounterSign (copy-paste into the hackathon form)

> Form: https://www.sign-speak.com/hackathon (bottom of page).
> **An entry is final once submitted — it cannot be edited.** Fill the
> bracketed links only after the live demo + video exist, then submit once,
> well before **31 Dec 2026, 11:59 PM ET = 1 Jan 2027, 11:59 WIB**.

**Your name:** Helmi Syaftika
**Email:** helmi.syaftika@gmail.com
**Team name:** (leave blank — solo)
**Collaborators:** (leave blank)

**Project name:** CounterSign

**Short description (one-line pitch):**
CounterSign is a two-way ASL interpreter for clinic, bank and emergency
counters: a Deaf signer signs to the camera and staff read/hear clear
English, then staff reply and an ASL avatar signs back — with captions,
confidence checks and a downloadable visit summary.

**What problem does it solve, and who is it for?** (≤1000 chars)
Deaf and hard-of-hearing people still get stuck at the counters that matter
most — clinic reception, banks, service desks, emergencies — passing notes
back and forth or waiting for an interpreter who may never come. CounterSign
puts a two-way interpreter on one screen. The signer signs in ASL at their
normal speed; IRIS 5 turns it into large English text with a confidence
score, spoken aloud for staff. Staff type or dictate a reply and the
Sign-Speak avatar signs it back, always captioned. Context buttons (Clinic /
Bank / Emergency / Everyday) steer recognition, phrase cards work with no
camera and spend no API minutes, and the whole conversation can be
downloaded as a visit summary. It is built Deaf-first: signing is the
primary input, alerts flash instead of beeping, and a low-confidence reading
triggers a respectful retry — never blame.

**Which parts are new?** (≤1000 chars)
Everything is new, built during the Submission Period for this hackathon:
the CounterSign web app, the context-hint system, IRIS 5 model routing by
urgency and remaining free minutes, the confidence-aware repair loop, phrase
cards, the two-way transcript with visit-summary export, the server-side
Sign-Speak proxy with BLOCKING-to-BATCH polling, and the labelled demo mode
that lets anyone try the full flow without a key. No pre-existing project
was reused; the only third-party technology is the Sign-Speak API itself.

**Working prototype:**
https://azkamahvin88.github.io/countersign-iris5/ (free, no login; labelled DEMO MODE on static hosting — install steps: git clone repo, npm test, npm start, set SIGN_SPEAK_API_KEY on server for live IRIS 5)
Try it: pick Clinic → "Try a sample sign" (demo) or turn the camera on and
sign → check the confidence card → type a staff reply → "Sign this reply" →
download the visit summary. With a server API key configured the same flow
runs live on IRIS 5; without one it is clearly labelled DEMO MODE.

**Demo video:** [INSERT YouTube/Vimeo link, ≤3 minutes, public or unlisted]

**How is Sign-Speak's technology integrated?** (≤1000 chars)
Both directions of the API, server-side so the key never reaches the
browser. Recognition: POST /recognize-sign with X-api-key, base64 clip,
request_class BLOCKING, single_recognition_mode, a context hint (clinic /
bank / emergency / everyday), and an IRIS 5 model chosen by urgency and
remaining minutes — iris.5.gaze for emergencies, iris.5.view for important
turns, iris.5.glance everyday, iris.5.glimpse for long clips or a low
minutes balance, stretching the 100 free minutes. BLOCKING requests that
downgrade to BATCH (202) are polled to completion. Log-confidence is
converted with EXP() and drives an accept / confirm / retry repair loop.
Replies: POST /produce-sign (avatar v2_subj1, selectable) returns an MP4
that plays captioned beside the transcript; batch replies are polled via
GET /produce-sign/{id}.

**Technical verification:** https://github.com/azkamahvin88/countersign-iris5
Public repository with full source, 18 automated tests (npm test), README
with run instructions, and docs/RESEARCH.md recording the API integration.
API usage on the entrant account matches the demo flow.

**Code repository link:** https://github.com/azkamahvin88/countersign-iris5

**Product feedback — how easy was the API to use?**
Straightforward: one REST call each direction, clear model names, and the hint parameter is genuinely useful for counter contexts.

**What worked well?**
Clear model tiering (glimpse/glance/view/gaze) made minutes-budget routing easy to design; BLOCKING with BATCH downgrade polling is a sensible pattern.

**What should we improve?**
Sample ASL clips for developers who do not sign, and clearer docs for batch-result polling and the log-confidence field, would speed up integration.

---
### Pre-submit checklist (do not paste)
- [ ] Registered at sign-speak.com/hackathon (name/email/country=Indonesia, rules accepted)
- [ ] API access activated at client.sign-speak.com, key tested live (smoke test in NEXT_STEPS_USER.md)
- [ ] Live demo link works in a private/incognito window, free, no login for judges
- [ ] Demo video ≤3:00, unlisted/public, shows real signing → IRIS 5 text → avatar reply
- [ ] Repo public, README accurate, no API key anywhere in history
- [ ] Every bracket above replaced; character counts ≤1000 where required
- [ ] Submit once, screenshot the confirmation, note the exact time (WIB + ET)
