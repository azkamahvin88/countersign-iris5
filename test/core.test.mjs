import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildHint, chooseModel, confidenceBand, estimateMinutes, isValidBase64Video,
  mockRecognition, normalizeConfidence, normalizeRecognition, repairAdvice,
  sanitizeText, summarizeConversation,
} from "../lib/core.mjs";

test("hint carries the counter context for IRIS 5", () => {
  assert.match(buildHint("clinic"), /clinic/i);
  assert.match(buildHint("bank", "User name is Ana."), /Ana/);
  assert.match(buildHint("nope"), /counter/i); // falls back to general
});

test("model routing protects minutes and prioritises emergencies", () => {
  assert.equal(chooseModel({ urgency: "emergency", minutesLeft: 100 }), "iris.5.gaze");
  assert.equal(chooseModel({ urgency: "emergency", minutesLeft: 3 }), "iris.5.glimpse");
  assert.equal(chooseModel({ durationSec: 180, minutesLeft: 100 }), "iris.5.glance");
  assert.equal(chooseModel({ urgency: "important", minutesLeft: 100 }), "iris.5.view");
  assert.equal(chooseModel({}), "iris.5.glance");
});

test("log-confidence is converted with EXP, plain 0..1 passes through", () => {
  assert.ok(Math.abs(normalizeConfidence(Math.log(0.9)) - 0.9) < 1e-9);
  assert.equal(normalizeConfidence(0.75), 0.75);
  assert.equal(normalizeConfidence(null), null);
  assert.equal(confidenceBand(0.9), "high");
  assert.equal(confidenceBand(0.6), "medium");
  assert.equal(confidenceBand(0.2), "low");
  assert.equal(confidenceBand(null), "unknown");
});

test("repair advice never blames the signer and always gives a next step", () => {
  assert.equal(repairAdvice("high").action, "accept");
  assert.equal(repairAdvice("medium").action, "confirm");
  assert.equal(repairAdvice("low").action, "retry");
  assert.match(repairAdvice("low").message, /phrase card/i);
});

test("normalizeRecognition handles the documented nested prediction shape", () => {
  const data = {
    feedback_id: "fb-1",
    prediction: [[
      { prediction: "Hello, I have an appointment.", timestamp_start_sec: 0, timestamp_end_sec: 2.5, confidence: Math.log(0.92) },
      { prediction: "My shoulder hurts.", timestamp_start_sec: 2.6, timestamp_end_sec: 4.1, confidence: Math.log(0.68) },
    ]],
  };
  const r = normalizeRecognition(data);
  assert.equal(r.text, "Hello, I have an appointment. My shoulder hurts.");
  assert.equal(r.regions.length, 2);
  assert.ok(Math.abs(r.confidence - 0.8) < 0.01);
  assert.equal(r.band, "high");
  assert.equal(r.feedbackId, "fb-1");
});

test("normalizeRecognition survives flat / empty / odd shapes", () => {
  assert.equal(normalizeRecognition({ prediction: "Thank you." }).text, "Thank you.");
  assert.equal(normalizeRecognition({}).text, "");
  assert.equal(normalizeRecognition(null).confidence, null);
  assert.equal(normalizeRecognition({ regions: [{ text: "Help please", confidence: 0.4 }] }).band, "low");
});

test("mock recognition is labelled and rotates per context", () => {
  const a = mockRecognition("clinic", 0);
  const b = mockRecognition("clinic", 1);
  assert.equal(a.mock, true);
  assert.notEqual(a.text, b.text);
  assert.match(mockRecognition("emergency", 0).text, /ambulance/i);
});

test("validation and sanitising", () => {
  assert.equal(isValidBase64Video("A".repeat(400)), true);
  assert.equal(isValidBase64Video("short"), false);
  assert.equal(isValidBase64Video("!!!not-base64!!!".repeat(20)), false);
  assert.equal(sanitizeText("  hello\u0007   world  "), "hello world");
  assert.equal(estimateMinutes(90), 1.5);
});

test("visit summary lists both sides and the safety note", () => {
  const s = summarizeConversation(
    [{ role: "deaf", text: "I am in pain." }, { role: "staff", text: "Where does it hurt?" }],
    "clinic",
  );
  assert.match(s, /Clinic/);
  assert.match(s, /Signer \(ASL → text\): I am in pain\./);
  assert.match(s, /Staff \(text → ASL avatar\): Where does it hurt\?/);
  assert.match(s, /confirm important details/i);
});
