import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "../server.mjs";
import { createClient } from "../lib/signspeak.mjs";

let server, base;
before(async () => {
  server = createServer({ client: createClient({ apiKey: "" }) }); // mock mode
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test("health reports mock mode without leaking any key", async () => {
  const res = await fetch(`${base}/api/health`);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.mode, "mock");
  assert.equal(data.live, false);
  assert.ok(!JSON.stringify(data).toLowerCase().includes("api_key"));
});

test("homepage serves the CounterSign UI", async () => {
  const res = await fetch(`${base}/`);
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.match(html, /CounterSign/);
  assert.match(html, /DEMO MODE/);
});

test("mock recognize + produce + summary flow works end to end", async () => {
  const rec = await (await fetch(`${base}/api/recognize`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ payload: "", context: "clinic" }),
  })).json();
  assert.equal(rec.mode, "mock");
  assert.ok(rec.text.length > 0);
  assert.ok(rec.advice.message.length > 0);

  const prod = await (await fetch(`${base}/api/produce`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ english: "Please wait here." }),
  })).json();
  assert.equal(prod.kind, "mock");

  const sum = await (await fetch(`${base}/api/summary`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ context: "clinic", turns: [{ role: "deaf", text: rec.text }, { role: "staff", text: "Please wait here." }] }),
  })).json();
  assert.match(sum.summary, /visit summary/i);
});

test("bad input and unknown routes fail cleanly; traversal is blocked", async () => {
  const empty = await fetch(`${base}/api/produce`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ english: "" }),
  });
  assert.equal(empty.status, 400);
  assert.equal((await fetch(`${base}/api/nope`)).status, 404);
  const trav = await fetch(`${base}/../server.mjs`);
  assert.notEqual(trav.status, 200);
});
