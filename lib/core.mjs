// CounterSign core logic — pure, testable, no I/O.

export const CONTEXTS = {
  clinic: {
    id: "clinic", label: "Clinic / Hospital",
    hint: "Conversation at a clinic reception desk. Likely topics: appointment, pain, symptoms, medicine, insurance, doctor, waiting room, prescription, allergy, emergency.",
    phrasesDeaf: ["I have an appointment today.", "I am in pain.", "I need a doctor, please.", "I am allergic to penicillin.", "Where is the waiting room?", "Please write it down for me."],
    phrasesStaff: ["What is your name?", "Please wait here, the doctor will see you soon.", "Where does it hurt?", "Do you have insurance?", "Take this medicine twice a day.", "Your appointment is confirmed."],
  },
  bank: {
    id: "bank", label: "Bank / Service desk",
    hint: "Conversation at a bank or public service counter. Likely topics: account, card, cash, transfer, ID card, form, queue number, signature, problem with a payment.",
    phrasesDeaf: ["I want to open an account.", "My card does not work.", "I need to withdraw cash.", "Please explain this form slowly.", "What is my queue number?", "Please write it down for me."],
    phrasesStaff: ["Please show your ID card.", "Please sign here.", "Your queue number is twelve.", "Your card is ready to collect.", "Please wait, I will check for you.", "Is there anything else I can help with?"],
  },
  emergency: {
    id: "emergency", label: "Emergency",
    hint: "Emergency conversation. Likely topics: help, ambulance, fire, police, pain, accident, address, danger, urgent medical help.",
    phrasesDeaf: ["I need help now.", "Please call an ambulance.", "There has been an accident.", "I cannot breathe well.", "Please contact my family.", "I am Deaf, please face me and write."],
    phrasesStaff: ["Help is on the way.", "Stay here, you are safe.", "Where are you hurt?", "An ambulance is coming.", "Please show me your address.", "I will stay with you."],
  },
  general: {
    id: "general", label: "Everyday counter",
    hint: "Everyday conversation at a shop or service counter. Likely topics: price, help, directions, opening hours, payment, thank you.",
    phrasesDeaf: ["Hello, I am Deaf.", "Can you help me, please?", "How much does this cost?", "Where is the exit?", "Thank you very much.", "Please write it down for me."],
    phrasesStaff: ["Hello, welcome.", "How can I help you?", "Please wait a moment.", "That will be ten dollars.", "Thank you, have a good day.", "Please follow me."],
  },
};

export function getContext(id) {
  return CONTEXTS[id] || CONTEXTS.general;
}

export function buildHint(contextId, extra = "") {
  const base = getContext(contextId).hint;
  const clean = String(extra || "").trim().slice(0, 200);
  return clean ? `${base} ${clean}` : base;
}

// IRIS 5 model routing: spend the 100 free minutes where accuracy matters.
// glimpse = fastest, gaze = most accurate (per Sign-Speak docs, Dec 2026).
export function chooseModel({ urgency = "normal", minutesLeft = 100, durationSec = 10 } = {}) {
  if (minutesLeft <= 5) return "iris.5.glimpse";           // protect the budget
  if (urgency === "emergency") return "iris.5.gaze";       // accuracy first
  if (durationSec > 90) return "iris.5.glance";            // long clip: speed
  if (urgency === "important") return "iris.5.view";
  return "iris.5.glance";
}

export function estimateMinutes(durationSec) {
  const s = Math.max(0, Number(durationSec) || 0);
  return Math.round((s / 60) * 100) / 100;
}

// Docs: confidence is log base-e; EXP(confidence) recovers 0..1.
// Accept either log-confidence (<=0) or an already-normalised 0..1 value.
export function normalizeConfidence(raw) {
  if (raw === null || raw === undefined || Number.isNaN(Number(raw))) return null;
  const n = Number(raw);
  const p = n <= 0 ? Math.exp(n) : n;
  return Math.min(1, Math.max(0, p));
}

export function confidenceBand(p) {
  if (p === null || p === undefined) return "unknown";
  if (p >= 0.8) return "high";
  if (p >= 0.55) return "medium";
  return "low";
}

// Confidence-aware repair loop: never blame the signer, always offer a next step.
export function repairAdvice(band) {
  switch (band) {
    case "high": return { action: "accept", message: "Clear reading. You can send this to the counter." };
    case "medium": return { action: "confirm", message: "Probably right — please check the text together before acting on it." };
    case "low": return { action: "retry", message: "Hard to read. Try again facing the camera with your hands and face in frame, sign at your normal speed, or tap a phrase card below." };
    default: return { action: "confirm", message: "No confidence score returned — please check the text together." };
  }
}

function flattenRegions(node, out) {
  if (!node) return;
  if (typeof node === "string") { out.push({ text: node }); return; }
  if (Array.isArray(node)) { node.forEach((n) => flattenRegions(n, out)); return; }
  if (typeof node === "object") {
    const text = node.prediction ?? node.text ?? node.transcript ?? "";
    if (typeof text === "string" && text.trim()) {
      out.push({
        text: text.trim(),
        startSec: node.timestamp_start_sec ?? node.start_sec ?? null,
        endSec: node.timestamp_end_sec ?? node.end_sec ?? null,
        confidence: normalizeConfidence(node.confidence ?? node.log_confidence ?? node.score),
        feedbackId: node.feedback_id ?? null,
      });
    }
    if (Array.isArray(node.prediction)) flattenRegions(node.prediction, out);
    if (Array.isArray(node.regions)) flattenRegions(node.regions, out);
    if (Array.isArray(node.captions)) flattenRegions(node.captions, out);
  }
}

// Defensive normaliser for /recognize-sign responses (shape per docs:
// { feedback_id, prediction: [[{prediction, timestamp_start_sec, ...}]] }).
export function normalizeRecognition(data) {
  const regions = [];
  if (data && typeof data === "object") {
    flattenRegions(data.prediction ?? data.regions ?? data.captions ?? data.result ?? data.text ?? null, regions);
  }
  const seen = new Set();
  const clean = regions.filter((r) => {
    const key = `${r.text}|${r.startSec}|${r.endSec}`;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
  const text = clean.map((r) => r.text).join(" ").replace(/\s+/g, " ").trim();
  const confs = clean.map((r) => r.confidence).filter((c) => c !== null && c !== undefined);
  const confidence = confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : null;
  return {
    text,
    regions: clean,
    confidence,
    band: confidenceBand(confidence),
    feedbackId: data?.feedback_id ?? clean.find((r) => r.feedbackId)?.feedbackId ?? null,
  };
}

export function sanitizeText(s, max = 500) {
  return String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

export function isValidBase64Video(payload, maxBytes = 40 * 1024 * 1024) {
  if (typeof payload !== "string" || payload.length < 100) return false;
  const b64 = payload.replace(/^data:[^;]+;base64,/, "");
  if (!/^[A-Za-z0-9+/=\s]+$/.test(b64)) return false;
  return Math.floor((b64.length * 3) / 4) <= maxBytes;
}

export function stripDataUrl(payload) {
  return String(payload || "").replace(/^data:[^;]+;base64,/, "");
}

export function summarizeConversation(turns, contextId) {
  const lines = [
    `CounterSign visit summary — ${getContext(contextId).label}`,
    `Generated ${new Date().toISOString()}`,
    "",
  ];
  for (const t of turns || []) {
    const who = t.role === "deaf" ? "Signer (ASL → text)" : "Staff (text → ASL avatar)";
    lines.push(`${who}: ${sanitizeText(t.text, 1000)}`);
  }
  if (!turns?.length) lines.push("(no turns yet)");
  lines.push("", "Note: machine translation — confirm important details (medicine, money, dates) in writing.");
  return lines.join("\n");
}

// Deterministic mock samples (clearly labelled DEMO in the UI; never passed
// off as a real recognition). Rotates by context so judges can try the flow
// with no API key.
const MOCK = {
  clinic: [
    { text: "Hello, I have an appointment with the doctor today.", confidence: 0.93 },
    { text: "My shoulder hurts since yesterday.", confidence: 0.71 },
    { text: "Please write the medicine instructions for me.", confidence: 0.42 },
  ],
  bank: [
    { text: "Hello, my card does not work at the machine.", confidence: 0.91 },
    { text: "I want to open a new account, please.", confidence: 0.68 },
  ],
  emergency: [
    { text: "I need help, please call an ambulance.", confidence: 0.95 },
    { text: "There was an accident near my house.", confidence: 0.63 },
  ],
  general: [
    { text: "Hello, I am Deaf. Can you help me, please?", confidence: 0.94 },
    { text: "How much does this cost?", confidence: 0.77 },
    { text: "Thank you very much for your patience.", confidence: 0.38 },
  ],
};

export function mockRecognition(contextId, turnIndex = 0) {
  const pool = MOCK[contextId] || MOCK.general;
  const item = pool[Math.abs(turnIndex) % pool.length];
  return {
    text: item.text,
    regions: [{ text: item.text, startSec: 0, endSec: 3.2, confidence: item.confidence, feedbackId: null }],
    confidence: item.confidence,
    band: confidenceBand(item.confidence),
    feedbackId: null,
    mock: true,
  };
}
