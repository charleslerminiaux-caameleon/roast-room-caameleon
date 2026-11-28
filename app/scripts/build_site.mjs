#!/usr/bin/env node
// Builds the public demo site into site/: the room as plain files, with no server behind it.
// The page works the same, except that it only replays the saved councils in sessions/
// (nobody can start a council from a public page: that takes Claude Code on your machine).
//
//   node app/scripts/build_site.mjs [--domain roastroom.example.com]
//
// It starts the real server for a moment, saves what its API answers as JSON files, and
// copies app/public next to them. Zero dependencies.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = path.join(ROOT, "site");
const args = process.argv.slice(2);
const domain = args.includes("--domain") ? args[args.indexOf("--domain") + 1] : "";
const PORT = 4799;

const server = spawn(process.execPath, [path.join(ROOT, "app", "server.mjs")], { env: { ...process.env, PORT: String(PORT), COUNCIL_RUNNER: "" }, stdio: "ignore" });
const get = async (p) => { const r = await fetch(`http://127.0.0.1:${PORT}${p}`); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };
const up = async () => { for (let i = 0; i < 50; i++) { try { return await get("/api/seats"); } catch { await new Promise((r) => setTimeout(r, 100)); } } throw new Error("the server did not start"); };

try {
  const seats = await up();
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, "app", "public"), OUT, { recursive: true });
  const write = (rel, data) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof data === "string" ? data : JSON.stringify(data)); };

  write("api/seats.json", { seats: seats.seats, board: seats.board, runner: "viewer", hasKey: false });
  // only finished councils, and nothing about the machine that built the site (no file paths)
  const all = (await get("/api/sessions")).sessions.filter((s) => s.status === "done");
  write("api/sessions.json", { sessions: all.map(({ id, title, mode, status }) => ({ id, title, mode, status })), running: null, live: null });
  for (const s of all) {
    const j = await get(`/api/sessions/${encodeURIComponent(s.id)}`);
    write(`api/sessions/${s.id}.json`, { id: j.id, title: j.title, mode: j.mode, status: j.status, events: j.events.filter((e) => !["delta", "usage"].includes(e.type)) });
  }

  // the page learns it is the demo from one flag, set before the app loads
  const html = fs.readFileSync(path.join(OUT, "index.html"), "utf8").replace('<script src="/app.js" type="module"></script>', '<script>window.RR_STATIC = true;</script>\n  <script src="/app.js" type="module"></script>');
  if (!html.includes("RR_STATIC")) throw new Error("index.html: could not find the app script tag");
  write("index.html", html);
  write(".nojekyll", "");
  write("404.html", '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=/"><title>Roast Room</title><a href="/">Roast Room</a>');
  if (domain) write("CNAME", domain + "\n");
  console.log(`site: ${all.length} councils, written to site/${domain ? ` for ${domain}` : ""}`);
} finally {
  server.kill();
}
