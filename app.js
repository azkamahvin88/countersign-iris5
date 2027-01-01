"use strict";
const $ = (id) => document.getElementById(id);
const PHRASES = {
  clinic: { deaf: ["I have an appointment today.", "I am in pain.", "I need a doctor, please.", "I am allergic to penicillin.", "Where is the waiting room?", "Please write it down for me."],
            staff: ["What is your name?", "Please wait here, the doctor will see you soon.", "Where does it hurt?", "Do you have insurance?", "Take this medicine twice a day.", "Your appointment is confirmed."] },
  bank: { deaf: ["I want to open an account.", "My card does not work.", "I need to withdraw cash.", "Please explain this form slowly.", "What is my queue number?", "Please write it down for me."],
          staff: ["Please show your ID card.", "Please sign here.", "Your queue number is twelve.", "Your card is ready to collect.", "Please wait, I will check for you.", "Is there anything else I can help with?"] },
  emergency: { deaf: ["I need help now.", "Please call an ambulance.", "There has been an accident.", "I cannot breathe well.", "Please contact my family.", "I am Deaf, please face me and write."],
               staff: ["Help is on the way.", "Stay here, you are safe.", "Where are you hurt?", "An ambulance is coming.", "Please show me your address.", "I will stay with you."] },
  general: { deaf: ["Hello, I am Deaf.", "Can you help me, please?", "How much does this cost?", "Where is the exit?", "Thank you very much.", "Please write it down for me."],
             staff: ["Hello, welcome.", "How can I help you?", "Please wait a moment.", "That will be ten dollars.", "Thank you, have a good day.", "Please follow me."] },
};
let context = "clinic";
let live = false;
let turns = [];
let pendingResult = null;
let stream = null, recorder = null, chunks = [], recStarted = 0, recTimer = null;

function flash() { const f = $("flash"); f.classList.add("on"); setTimeout(() => f.classList.remove("on"), 160); }
function minutesLeft() { return Math.max(0, Number($("minutesLeft").value || 0)); }
function spendMinutes(sec) { $("minutesLeft").value = Math.max(0, Math.round((minutesLeft() - sec / 60) * 10) / 10); }

async function init() {
  try {
    const h = await (await fetch("/api/health")).json();
    live = Boolean(h.live);
  } catch { live = false; }
  const badge = $("modeBadge");
  badge.textContent = live ? "LIVE — IRIS 5 connected" : "DEMO MODE — no API key";
  badge.className = "badge " + (live ? "badge-live" : "badge-demo");
  $("demoBanner").hidden = live;
  $("demoSign").hidden = live;
  renderPhrases();
}

function renderPhrases() {
  const mk = (el, list, fn) => {
    el.innerHTML = "";
    list.forEach((p) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "phrase"; b.textContent = p;
      b.addEventListener("click", () => fn(p));
      el.appendChild(b);
    });
  };
  mk($("deafPhrases"), PHRASES[context].deaf, (p) => { addTurn("deaf", p); speak(p); });
  mk($("staffPhrases"), PHRASES[context].staff, (p) => { $("staffText").value = p; produce(); });
}

document.querySelectorAll(".ctx").forEach((b) => b.addEventListener("click", () => {
  context = b.dataset.context;
  document.querySelectorAll(".ctx").forEach((x) => { x.classList.toggle("is-active", x === b); x.setAttribute("aria-pressed", String(x === b)); });
  renderPhrases();
}));

$("toggleLarge").addEventListener("click", (e) => {
  const on = document.body.classList.toggle("large");
  e.currentTarget.setAttribute("aria-pressed", String(on));
});
$("toggleContrast").addEventListener("click", (e) => {
  const on = document.body.classList.toggle("contrast");
  e.currentTarget.setAttribute("aria-pressed", String(on));
});

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US"; u.rate = 0.95;
  speechSynthesis.speak(u);
}

function addTurn(role, text) {
  turns.push({ role, text });
  $("emptyTurns").hidden = true;
  const li = document.createElement("li");
  li.className = "turn turn-" + role;
  const who = document.createElement("small");
  who.textContent = role === "deaf" ? "Signer · ASL → text" : "Staff · text → ASL avatar";
  li.append(who, document.createTextNode(text));
  $("turns").appendChild(li);
  li.scrollIntoView({ block: "nearest" });
}

async function recognize(payload, durationSec) {
  const btn = $("recordBtn");
  btn.disabled = true; btn.textContent = "Reading your signing…";
  try {
    const res = await fetch("/api/recognize", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload, context, urgency: context === "emergency" ? "emergency" : "normal", minutesLeft: minutesLeft(), durationSec }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new Error(data?.error || "Recognition failed.");
    pendingResult = data;
    if (live) spendMinutes(durationSec || 10);
    $("resultCard").hidden = false;
    $("resultText").textContent = data.text;
    $("resultModel").textContent = (data.mode === "mock" ? "DEMO sample · " : "") + data.model;
    const pct = data.confidence == null ? null : Math.round(data.confidence * 100);
    const fill = $("confidenceFill");
    fill.style.width = (pct ?? 0) + "%";
    fill.className = "confidence-fill " + data.band;
    $("confidenceLabel").textContent = pct == null ? "Confidence not returned" : `Confidence ${pct}% (${data.band})`;
    $("resultAdvice").textContent = data.advice?.message || "";
    flash(); // visual alert instead of a beep — Deaf-first
  } catch (e) {
    if (!live) { // static hosting fallback: labelled demo sample, no server
      pendingResult = { text: PHRASES[context].deaf[0], model: "demo", mode: "mock", confidence: 0.86, band: "high", advice: { message: "Demo sample — connect the server with an API key for live IRIS 5." } };
      $("resultCard").hidden = false; $("resultText").textContent = pendingResult.text;
      $("resultModel").textContent = "DEMO sample · demo";
      $("confidenceFill").style.width = "86%"; $("confidenceFill").className = "confidence-fill high";
      $("confidenceLabel").textContent = "Confidence 86% (high)"; $("resultAdvice").textContent = pendingResult.advice.message; flash();
    } else alert(e.message);
  } finally {
    btn.disabled = !stream; btn.textContent = "Start signing";
  }
}

$("demoSign").addEventListener("click", () => recognize("", 6));
$("acceptResult").addEventListener("click", () => {
  if (!pendingResult) return;
  addTurn("deaf", pendingResult.text);
  $("resultCard").hidden = true;
  pendingResult = null;
});
$("speakResult").addEventListener("click", () => pendingResult && speak(pendingResult.text));

$("startCam").addEventListener("click", async () => {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    $("camera").srcObject = stream;
    $("cameraPlaceholder").hidden = true;
    $("recordBtn").disabled = false;
    $("startCam").textContent = "Camera on";
  } catch {
    alert("Camera unavailable or permission denied. You can still upload a clip or use phrase cards.");
  }
});

$("recordBtn").addEventListener("click", () => {
  if (recorder && recorder.state === "recording") { recorder.stop(); return; }
  chunks = [];
  recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.onstop = async () => {
    clearInterval(recTimer); $("recBadge").hidden = true;
    const blob = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
    const durationSec = Math.max(1, Math.round((Date.now() - recStarted) / 1000));
    const b64 = await blobToBase64(blob);
    recognize(b64, durationSec);
  };
  recorder.start();
  recStarted = Date.now();
  $("recBadge").hidden = false;
  $("recordBtn").textContent = "Stop & translate";
  recTimer = setInterval(() => { $("recTime").textContent = Math.round((Date.now() - recStarted) / 1000) + "s"; }, 500);
});

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

$("upload").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const b64 = await blobToBase64(file);
  recognize(b64, 15);
  e.target.value = "";
});

async function produce() {
  const text = $("staffText").value.trim();
  if (!text) { alert("Type a short reply first."); return; }
  const btn = $("produceBtn");
  btn.disabled = true; btn.textContent = "Avatar is signing…";
  try {
    const res = await fetch("/api/produce", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ english: text, avatar: $("avatarPick").value }),
    });
    const type = res.headers.get("content-type") || "";
    if (!res.ok) { if (!live) { $("avatarVideo").removeAttribute("src"); $("avatarPlaceholder").hidden = false; $("avatarCaption").textContent = "DEMO avatar — " + text; addTurn("staff", text); flash(); return; } const d = await res.json().catch(() => ({})); throw new Error(d.error || "Avatar request failed."); }
    if (type.includes("application/json")) {
      const data = await res.json();
      // DEMO placeholder: word-by-word caption highlight, clearly labelled.
      $("avatarVideo").removeAttribute("src");
      $("avatarPlaceholder").hidden = false;
      const words = data.text.split(/\s+/);
      let i = 0;
      $("avatarCaption").textContent = "DEMO avatar — " + data.text;
      const tick = setInterval(() => {
        $("avatarCaption").innerHTML = "DEMO avatar — " + words.map((w, j) => j === i ? `<mark>${w}</mark>` : w).join(" ");
        if (++i >= words.length) { clearInterval(tick); $("avatarCaption").textContent = "DEMO avatar — " + data.text; }
      }, 420);
    } else {
      const blob = await res.blob();
      $("avatarPlaceholder").hidden = true;
      $("avatarVideo").src = URL.createObjectURL(blob);
      $("avatarVideo").play().catch(() => {});
      if (live) spendMinutes(6);
    }
    addTurn("staff", text);
    flash();
  } catch (e) {
    alert(e.message);
  } finally {
    btn.disabled = false; btn.textContent = "Sign this reply";
  }
}
$("produceBtn").addEventListener("click", produce);

$("micBtn").addEventListener("click", () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { alert("Dictation is not supported in this browser — typing works everywhere."); return; }
  const rec = new SR();
  rec.lang = "en-US";
  rec.onresult = (e) => { $("staffText").value = e.results[0][0].transcript; };
  rec.onerror = () => alert("Dictation failed — typing works everywhere.");
  rec.start();
});

$("exportBtn").addEventListener("click", async () => {
  const res = await fetch("/api/summary", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ turns, context }),
  });
  const summary = res.ok ? (await res.json()).summary : "CounterSign visit summary (" + context + ")\n" + turns.map(t => t.role + ": " + t.text).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([summary], { type: "text/plain" }));
  a.download = "countersign-visit-summary.txt";
  a.click();
  URL.revokeObjectURL(a.href);
});
$("clearBtn").addEventListener("click", () => {
  turns = []; $("turns").innerHTML = ""; $("emptyTurns").hidden = false;
});

init();
