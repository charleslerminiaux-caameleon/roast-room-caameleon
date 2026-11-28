#!/usr/bin/env node
// Writes the flame emblem PNGs (logo, Chair avatar, favicon) to app/public/brand/.
// The fighters themselves are cut from sprite sheets by tools/cut_sprites.py.
//
//   node app/scripts/sprites.mjs
//
// Zero dependencies: the PNGs are encoded with node:zlib.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { renderFlame } from "../public/sprite.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");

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

// the flame emblem: logo, the Chair's avatar, and the favicon (scaled up, nearest neighbor)
const BRAND = path.join(ROOT, "app", "public", "brand");
fs.mkdirSync(BRAND, { recursive: true });
const flame = renderFlame();
for (const [name, k] of [["flame.png", 1], ["flame-128.png", 8], ["favicon.png", 4]]) {
  const n = 16 * k, big = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = ((y / k | 0) * 16 + (x / k | 0)) * 4; big.set(flame.subarray(i, i + 4), (y * n + x) * 4); }
  fs.writeFileSync(path.join(BRAND, name), encodePng(big, n, n));
}
console.log("sprites: flame emblem written to app/public/brand/");
