// Sign-Speak API client (server-side only — the key never reaches the browser).
// Verified against the public docs on 2026-12-16:
//   POST https://api.sign-speak.com/recognize-sign  (X-api-key, base64 payload,
//        request_class BLOCKING|BATCH, model iris.5.glimpse|glance|view|gaze, hint)
//   POST https://api.sign-speak.com/produce-sign    (X-api-key, english,
//        request_class, model v2_subj1|v2_subj2|v2_subj3|MALE|FEMALE) -> mp4 bytes
//   GET  https://api.sign-speak.com/produce-sign/{id}  (batch result)
//   GET  https://api.sign-speak.com/recognize-sign/{id} (batch result; same
//        pattern as produce-sign — re-verify with a live key, see docs/RESEARCH.md)
// BLOCKING requests may be downgraded to BATCH after ~30s (HTTP 202 + batch_id),
// so both calls poll the batch endpoint when that happens.
import { buildHint, chooseModel, normalizeRecognition, mockRecognition, sanitizeText, stripDataUrl } from "./core.mjs";

const BASE = process.env.SIGN_SPEAK_API_BASE || "https://api.sign-speak.com";

export class SignSpeakError extends Error {
  constructor(message, status = 502, code = "upstream") {
    super(message); this.status = status; this.code = code;
  }
}

export function createClient({ apiKey = process.env.SIGN_SPEAK_API_KEY || "", fetchImpl = fetch, pollMs = 3000, maxPolls = 40 } = {}) {
  const live = Boolean(apiKey && apiKey.trim());
  let mockTurn = 0;

  async function call(path, options = {}) {
    let res;
    try {
      res = await fetchImpl(`${BASE}${path}`, {
        ...options,
        headers: { "X-api-key": apiKey, ...(options.headers || {}) },
      });
    } catch (e) {
      throw new SignSpeakError(`Could not reach Sign-Speak API: ${e.message}`, 502, "network");
    }
    if (res.status === 401) throw new SignSpeakError("Sign-Speak rejected the API key (401). Check SIGN_SPEAK_API_KEY.", 401, "unauthorized");
    if (res.status === 429) throw new SignSpeakError("Sign-Speak quota or rate limit reached (429). Free minutes may be used up.", 429, "quota");
    if (res.status >= 400) {
      const body = await res.text().catch(() => "");
      throw new SignSpeakError(`Sign-Speak error ${res.status}: ${body.slice(0, 300)}`, res.status, "upstream");
    }
    return res;
  }

  async function pollBatch(kind, id) {
    for (let i = 0; i < maxPolls; i++) {
      await new Promise((r) => setTimeout(r, pollMs));
      const res = await call(`/${kind}/${encodeURIComponent(id)}`, { method: "GET" });
      if (res.status === 200) return res;
      // 202 = still processing; keep polling.
    }
    throw new SignSpeakError("Sign-Speak batch request timed out while polling.", 504, "timeout");
  }

  function batchIdOf(data) {
    return data?.batch_id || data?.request_id || data?.id || null;
  }

  return {
    live,
    mode: live ? "live" : "mock",

    async recognize({ payload, context = "general", urgency, minutesLeft = 100, durationSec = 10, hintExtra = "" } = {}) {
      const effectiveUrgency = urgency || (context === "emergency" ? "emergency" : "normal");
      const model = chooseModel({ urgency: effectiveUrgency, minutesLeft, durationSec });
      if (!live) {
        const result = mockRecognition(context, mockTurn++);
        return { ...result, model, mode: "mock" };
      }
      const res = await call("/recognize-sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payload: stripDataUrl(payload),
          request_class: "BLOCKING",
          single_recognition_mode: true,
          model,
          hint: buildHint(context, hintExtra),
        }),
      });
      let data = await res.json().catch(() => null);
      if (res.status === 202) {
        const id = batchIdOf(data);
        if (!id) throw new SignSpeakError("Batch downgrade without a batch_id.", 502, "upstream");
        const done = await pollBatch("recognize-sign", id);
        data = await done.json().catch(() => null);
      }
      const result = normalizeRecognition(data);
      if (!result.text) throw new SignSpeakError("Sign-Speak returned no readable text. Try signing again, face and hands in frame.", 422, "empty");
      return { ...result, model, mode: "live" };
    },

    // Returns { kind: "video", buffer, contentType } in live mode, or
    // { kind: "mock", text } so the UI can show the labelled avatar placeholder.
    async produce({ english, avatar = "v2_subj1" } = {}) {
      const text = sanitizeText(english, 500);
      if (!text) throw new SignSpeakError("Type a message for the avatar to sign first.", 400, "empty");
      if (!live) return { kind: "mock", text, avatar, mode: "mock" };
      const res = await call("/produce-sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ english: text, request_class: "BLOCKING", model: avatar, background: "original" }),
      });
      const type = res.headers.get("content-type") || "";
      if (res.status === 202 || type.includes("application/json")) {
        const data = await res.json().catch(() => null);
        const id = batchIdOf(data);
        if (!id) throw new SignSpeakError("Batch downgrade without a batch_id.", 502, "upstream");
        const done = await pollBatch("produce-sign", id);
        return { kind: "video", buffer: Buffer.from(await done.arrayBuffer()), contentType: done.headers.get("content-type") || "video/mp4", text, avatar, mode: "live" };
      }
      return { kind: "video", buffer: Buffer.from(await res.arrayBuffer()), contentType: type || "video/mp4", text, avatar, mode: "live" };
    },
  };
}
