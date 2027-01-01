import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient, SignSpeakError } from "../lib/signspeak.mjs";

function fakeRes({ status = 200, json = null, body = "", type = "application/json" } = {}) {
  return {
    status,
    headers: { get: (h) => (h.toLowerCase() === "content-type" ? type : null) },
    json: async () => json,
    text: async () => body || JSON.stringify(json ?? ""),
    arrayBuffer: async () => new TextEncoder().encode(body).buffer,
  };
}

test("no key = mock mode, clearly labelled, no network", async () => {
  let called = false;
  const client = createClient({ apiKey: "", fetchImpl: async () => { called = true; } });
  assert.equal(client.mode, "mock");
  const r = await client.recognize({ payload: "", context: "clinic" });
  assert.equal(r.mock, true);
  assert.ok(r.text.length > 0);
  const p = await client.produce({ english: "Please wait here." });
  assert.equal(p.kind, "mock");
  assert.equal(called, false);
});

test("live recognize posts IRIS 5 model + hint with X-api-key", async () => {
  let seen;
  const client = createClient({
    apiKey: "test-key",
    fetchImpl: async (url, opts) => {
      seen = { url, opts, body: JSON.parse(opts.body) };
      return fakeRes({ json: { feedback_id: "f1", prediction: [[{ prediction: "I need help.", confidence: Math.log(0.95) }]] } });
    },
  });
  const r = await client.recognize({ payload: "data:video/webm;base64,QUJD", context: "emergency" });
  assert.match(seen.url, /\/recognize-sign$/);
  assert.equal(seen.opts.headers["X-api-key"], "test-key");
  assert.equal(seen.body.model, "iris.5.gaze"); // emergency = most accurate
  assert.match(seen.body.hint, /[Ee]mergency/);
  assert.equal(seen.body.payload, "QUJD"); // data-url stripped
  assert.equal(r.text, "I need help.");
  assert.equal(r.mode, "live");
});

test("BLOCKING downgrade to BATCH (202) is polled to completion", async () => {
  const urls = [];
  const client = createClient({
    apiKey: "k", pollMs: 1,
    fetchImpl: async (url, opts) => {
      urls.push(`${opts.method} ${url}`);
      if (opts.method === "POST") return fakeRes({ status: 202, json: { batch_id: "b123" } });
      return fakeRes({ json: { prediction: [[{ prediction: "Thank you.", confidence: 0.9 }]] } });
    },
  });
  const r = await client.recognize({ payload: "QUJD", context: "general" });
  assert.equal(r.text, "Thank you.");
  assert.match(urls[1], /GET .*\/recognize-sign\/b123$/);
});

test("live produce returns mp4 bytes; batch avatar is polled too", async () => {
  const direct = createClient({
    apiKey: "k",
    fetchImpl: async () => fakeRes({ body: "FAKE-MP4", type: "video/mp4" }),
  });
  const v = await direct.produce({ english: "Hello, welcome." });
  assert.equal(v.kind, "video");
  assert.equal(v.buffer.toString(), "FAKE-MP4");

  const batched = createClient({
    apiKey: "k", pollMs: 1,
    fetchImpl: async (url, opts) => opts.method === "POST"
      ? fakeRes({ status: 202, json: { batch_id: "p9" } })
      : fakeRes({ body: "BATCH-MP4", type: "video/mp4" }),
  });
  const v2 = await batched.produce({ english: "Please sign here." });
  assert.equal(v2.buffer.toString(), "BATCH-MP4");
});

test("401 / 429 become plain-language errors, empty text is rejected", async () => {
  const bad = createClient({ apiKey: "k", fetchImpl: async () => fakeRes({ status: 401 }) });
  await assert.rejects(() => bad.recognize({ payload: "QUJD" }), (e) => e instanceof SignSpeakError && e.status === 401);
  const quota = createClient({ apiKey: "k", fetchImpl: async () => fakeRes({ status: 429 }) });
  await assert.rejects(() => quota.produce({ english: "Hi" }), (e) => e.code === "quota");
  const mock = createClient({ apiKey: "" });
  await assert.rejects(() => mock.produce({ english: "   " }), (e) => e.status === 400);
});
