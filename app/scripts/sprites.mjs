#!/usr/bin/env node
// Draws every seat's pixel portrait (four frames: base, open, mid, blink) from the "sprite"
// traits in roster.json and writes them to app/public/portraits/<key>-<shape>.png.
//
//   node app/scripts/sprites.mjs              every seat
//   node app/scripts/sprites.mjs naval musk   only these seats
//   node app/scripts/sprites.mjs --sheet out.png   also a contact sheet of every seat, 4x
//
// Zero dependencies: the PNGs are encoded with node:zlib.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { renderSprite, renderFlame, SHAPES, SIZE } from "../public/sprite.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const ROSTER = path.join(ROOT, ".claude", "skills", "roast-room", "roster.json");
const OUT = path.join(ROOT, "app", "public", "portraits");

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (buf) => { let c = -1; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
export function encodePng(rgba, w, h) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const args = process.argv.slice(2);
const sheetAt = args.indexOf("--sheet");
const sheet = sheetAt >= 0 ? args.splice(sheetAt, 2)[1] : null;
const roster = JSON.parse(fs.readFileSync(ROSTER, "utf8"));
const seats = roster.seats.filter((s) => !args.length || args.includes(s.key));
if (!seats.length) { console.error(`sprites: no seat matches ${args.join(", ")}`); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const frames = [];
for (const s of seats) {
  const row = [];
  for (const sh of SHAPES) {
    const px = renderSprite(s.sprite || {}, sh, s);
    fs.writeFileSync(path.join(OUT, `${s.key}-${sh}.png`), encodePng(px, SIZE, SIZE));
    row.push(px);
  }
  frames.push(row);
  console.log(`sprites: ${s.key} (${SHAPES.join(", ")})`);
}
// the flame emblem: logo, the Chair's avatar, and the favicon (scaled up, nearest neighbor)
const BRAND = path.join(ROOT, "app", "public", "brand");
fs.mkdirSync(BRAND, { recursive: true });
const flame = renderFlame();
for (const [name, k] of [["flame.png", 1], ["flame-128.png", 8], ["favicon.png", 4]]) {
  const n = 16 * k, big = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = ((y / k | 0) * 16 + (x / k | 0)) * 4; big.set(flame.subarray(i, i + 4), (y * n + x) * 4); }
  fs.writeFileSync(path.join(BRAND, name), encodePng(big, n, n));
}
if (sheet) {
  const k = 4, pad = 4, cols = SHAPES.length, w = (SIZE * k + pad) * cols + pad, h = (SIZE * k + pad) * frames.length + pad;
  const img = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) img.set([40, 30, 56, 255], i * 4);
  frames.forEach((row, r) => row.forEach((px, c) => {
    for (let y = 0; y < SIZE * k; y++) for (let x = 0; x < SIZE * k; x++) {
      const si = ((y / k | 0) * SIZE + (x / k | 0)) * 4; if (!px[si + 3]) continue;
      const di = ((pad + r * (SIZE * k + pad) + y) * w + pad + c * (SIZE * k + pad) + x) * 4;
      img.set(px.subarray(si, si + 4), di);
    }
  }));
  fs.writeFileSync(sheet, encodePng(img, w, h));
  console.log(`sprites: sheet at ${sheet}`);
}
