import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { APP_ROOT, env } from "./lib/env.mjs";
import { loadRoster, BOARD } from "./lib/seats.mjs";
import { startCouncil, getSession, subscribe, listSaved, loadSaved, MODELS } from "./lib/council.mjs";
import { usage, hasKey } from "./lib/anthropic.mjs";
import * as watch from "./lib/watch.mjs";

const PORT = Number(process.env.PORT) || 4730;
const PUBLIC = path.join(APP_ROOT, "public");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".json": "application/json", ".ttf": "font/ttf", ".txt": "text/plain; charset=utf-8" };

let running = null; // one council at a time (API runner)

// "viewer" (default): the room plays councils that /roast-room runs in Claude Code.
// "api": the room can also run councils itself on ANTHROPIC_API_KEY or ZAI_API_KEY (COUNCIL_RUNNER=api in .env).
// A room with a password and an API key is a hosted room: it runs councils itself unless told otherwise.
const RUNNER = (process.env.COUNCIL_RUNNER || env("COUNCIL_RUNNER") || (env("ROOM_PASSWORD") && hasKey() ? "api" : "viewer")).toLowerCase() === "api" ? "api" : "viewer";
watch.startWatching();

// Hosting the room on the internet (see README, "Put the room online"):
//   HOST=0.0.0.0             listen on every interface (default: this machine only)
//   ROOM_PASSWORD=...        only someone with the password can start a council or see the
//                            councils that were run here; everyone else gets the examples
//   ROOM_PRIVATE=0           by default a room with a password is private: without it a visitor
//                            sees no council at all. Set 0 to let visitors watch the examples
//   MAX_COUNCILS_PER_DAY=20  a ceiling on what the API key can spend in a day (20 with a password)
const HOST = process.env.HOST || "127.0.0.1";
const PASSWORD = env("ROOM_PASSWORD");
const DAILY_MAX = Number(env("MAX_COUNCILS_PER_DAY")) || (PASSWORD ? 20 : 0);
const TOKEN = PASSWORD ? crypto.createHmac("sha256", PASSWORD).update("roast-room-session").digest("hex") : "";
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const unlocked = (req) => !PASSWORD || (req.headers.cookie || "").split(/;\s*/).some((c) => c.startsWith("rr=") && same(c.slice(3), TOKEN));
// the example councils ship with the project and are fine for anyone to watch
const PRIVATE = Boolean(PASSWORD) && !/^(0|false|no)$/i.test(env("ROOM_PRIVATE"));
const isExample = (s) => !PRIVATE && (/example/.test(s.id) || /example/.test(path.basename(path.dirname(s.file || ""))));
const daily = { day: "", n: 0 };
const fails = new Map(); // wrong passwords per address, to slow down guessing

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

async function readJson(req) {
  let raw = "";
  for await (const c of req) { raw += c; if (raw.length > 1e5) throw new Error("body too large"); }
  return raw ? JSON.parse(raw) : {};
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;
  try {
    if (p === "/api/seats") {
      // portraits: which of the four mouth shapes exist for each seat (a seat with none gets a drawn bust)
      const frame = (key, sh) => ["webp", "png", "jpg"].map((x) => `${key}-${sh}.${x}`).find((f) => fs.existsSync(path.join(PUBLIC, "portraits", f)));
      const seats = loadRoster().map((s) => ({ ...s, portraits: Object.fromEntries(["base", "open", "mid", "blink", "face"].map((sh) => [sh, frame(s.key, sh)]).filter(([, f]) => f).map(([sh, f]) => [sh, `/portraits/${f}`])) }));
      return send(res, 200, { seats, board: BOARD, models: MODELS, runner: RUNNER, hasKey: hasKey(), locked: Boolean(PASSWORD), unlocked: unlocked(req), private: PRIVATE });
    }
    if (p === "/api/unlock" && req.method === "POST") {
      const who = req.headers["x-forwarded-for"]?.split(",")[0].trim() || req.socket.remoteAddress || "?";
      const f = fails.get(who) || { n: 0, at: 0 };
      if (f.n >= 8 && Date.now() - f.at < 15 * 60 * 1000) return send(res, 429, { error: "Too many tries. Wait fifteen minutes." });
      const { password } = await readJson(req);
      if (!PASSWORD || !same(password || "", PASSWORD)) {
        fails.set(who, { n: f.n + 1, at: Date.now() });
        await new Promise((r) => setTimeout(r, 800));
        return send(res, 403, { error: "Wrong password." });
      }
      fails.delete(who);
      const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
      res.setHeader("set-cookie", `rr=${TOKEN}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}`);
      return send(res, 200, { ok: true });
    }
    if (p === "/api/usage") return send(res, 200, unlocked(req) ? usage : { calls: 0 });
    if (p === "/api/council" && req.method === "POST") {
      if (RUNNER !== "api") return send(res, 403, { error: "This room is a viewer. Run /roast-room in Claude Code, or set COUNCIL_RUNNER=api in .env." });
      if (!unlocked(req)) return send(res, 401, { error: "Enter the room's password first." });
      if (running && getSession(running)?.status === "running") return send(res, 409, { error: "A council is already in session. Wait for its verdict." });
      const { prompt, mode, lang } = await readJson(req);
      if (!prompt || prompt.trim().length < 10) return send(res, 400, { error: "Give the council a real decision (at least a sentence)." });
      const today = new Date().toISOString().slice(0, 10);
      if (daily.day !== today) { daily.day = today; daily.n = 0; }
      if (DAILY_MAX && daily.n >= DAILY_MAX) return send(res, 429, { error: `The room has run its ${DAILY_MAX} councils for today. Come back tomorrow.` });
      daily.n++;
      const s = startCouncil(prompt.trim().slice(0, 4000), mode === "quick" ? "quick" : "full", lang === "fr" ? "fr" : "en");
      running = s.id;
      return send(res, 200, { id: s.id });
    }
    if (p.startsWith("/api/stream/")) {
      const id = decodeURIComponent(p.split("/").pop());
      const s = getSession(id) || watch.getLive(id);
      if (!s || !(unlocked(req) || isExample({ id }))) return send(res, 404, { error: "no such session" });
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
      res.write(": connected\n\n");
      const ping = setInterval(() => res.write(": ping\n\n"), 15000);
      res.on("close", () => clearInterval(ping));
      return subscribe(s, res);
    }
    if (p === "/api/sessions") {
      const open = unlocked(req);
      const all = [...listSaved(), ...watch.listLive()].filter((s) => open || isExample(s)).sort((a, b) => (a.id < b.id ? 1 : -1))
        .map(({ file, ...s }) => s); // never tell a browser where things live on this machine
      const apiRunning = running && getSession(running)?.status === "running" ? running : null;
      return send(res, 200, { sessions: all, running: open ? apiRunning : null, live: open ? watch.runningId() : null });
    }
    if (p.startsWith("/api/sessions/")) {
      const id = decodeURIComponent(p.split("/").pop());
      const x = watch.getLive(id);
      if (!unlocked(req) && !isExample(listSaved().find((s) => s.id === id) || { id })) return send(res, 404, { error: "not found" });
      const j = loadSaved(id) || (x && { id, title: x.title, mode: x.mode, status: x.status, events: x.events });
      return j ? send(res, 200, j) : send(res, 404, { error: "not found" });
    }
    // static
    const file = path.normalize(path.join(PUBLIC, p === "/" ? "index.html" : p));
    if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, "Not found", "text/plain");
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    send(res, 500, { error: String(e.message || e) });
  }
});

server.listen(PORT, HOST, () => console.log(`Roast Room on http://localhost:${PORT} (${RUNNER === "api" ? "viewer + API runner" : "viewer: run /roast-room in Claude Code"})`));
