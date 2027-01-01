// CounterSign server — zero dependencies, Node >= 18.
// Serves the static app and proxies Sign-Speak so the API key stays server-side.
// Without SIGN_SPEAK_API_KEY it runs in clearly-labelled DEMO (mock) mode.
import { createServer as httpCreateServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient, SignSpeakError } from "./lib/signspeak.mjs";
import { CONTEXTS, isValidBase64Video, repairAdvice, sanitizeText, summarizeConversation } from "./lib/core.mjs";

const ROOT = fileURLToPath(new URL("./public/", import.meta.url));
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };
const MAX_BODY = 48 * 1024 * 1024;

function json(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(body) });
  res.end(body);
}

async function readJson(req) {
  const chunks = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw new SignSpeakError("Video too large — keep clips under about 2 minutes.", 413, "too_large");
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); }
  catch { throw new SignSpeakError("Invalid JSON body.", 400, "bad_json"); }
}

export function createServer({ client = createClient() } = {}) {
  return httpCreateServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    try {
      if (url.pathname === "/api/health") {
        return json(res, 200, { ok: true, app: "CounterSign", mode: client.mode, live: client.live, contexts: Object.keys(CONTEXTS) });
      }
      if (url.pathname === "/api/recognize" && req.method === "POST") {
        const body = await readJson(req);
        if (client.live && !isValidBase64Video(body.payload)) {
          return json(res, 400, { error: "Record or upload a short signing video first." });
        }
        const result = await client.recognize({
          payload: body.payload || "",
          context: CONTEXTS[body.context] ? body.context : "general",
          urgency: ["normal", "important", "emergency"].includes(body.urgency) ? body.urgency : "normal",
          minutesLeft: Number(body.minutesLeft ?? 100),
          durationSec: Number(body.durationSec ?? 10),
          hintExtra: sanitizeText(body.hintExtra, 200),
        });
        return json(res, 200, { ...result, advice: repairAdvice(result.band) });
      }
      if (url.pathname === "/api/produce" && req.method === "POST") {
        const body = await readJson(req);
        const avatar = ["v2_subj1", "v2_subj2", "v2_subj3", "MALE", "FEMALE"].includes(body.avatar) ? body.avatar : "v2_subj1";
        const result = await client.produce({ english: body.english, avatar });
        if (result.kind === "mock") return json(res, 200, result);
        res.writeHead(200, { "Content-Type": result.contentType, "Content-Length": result.buffer.length, "X-CounterSign-Mode": "live" });
        return res.end(result.buffer);
      }
      if (url.pathname === "/api/summary" && req.method === "POST") {
        const body = await readJson(req);
        const turns = Array.isArray(body.turns) ? body.turns.slice(0, 200) : [];
        return json(res, 200, { summary: summarizeConversation(turns, body.context) });
      }
      if (url.pathname.startsWith("/api/")) return json(res, 404, { error: "Unknown API route." });

      // Static files (path-traversal safe).
      const rel = normalize(url.pathname === "/" ? "/index.html" : url.pathname).replace(/^(\.\.[/\\])+/, "");
      const file = join(ROOT, rel);
      if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end("Forbidden"); }
      const data = await readFile(file).catch(() => null);
      if (!data) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("Not found"); }
      res.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
      return res.end(data);
    } catch (e) {
      if (e instanceof SignSpeakError) return json(res, e.status, { error: e.message, code: e.code });
      console.error(e);
      return json(res, 500, { error: "Unexpected server error." });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 4173);
  const client = createClient();
  createServer({ client }).listen(port, () => {
    console.log(`CounterSign listening on http://localhost:${port}  (mode: ${client.mode}${client.live ? "" : " — set SIGN_SPEAK_API_KEY for live IRIS 5"})`);
  });
}
