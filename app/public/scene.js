// The Roast Room street: a 16-bit beat-'em-up stage. A waterfront at dusk, a red suspension
// bridge and a city across the bay, the Roast Room's neon storefront on the left, a wet
// pavement that picks up the lights. Drawn at low resolution on a canvas and scaled up with
// nearest-neighbor, so every "pixel" stays a crisp square block.
import { renderFlame } from "./sprite.js";

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** The size of one art pixel on screen, from the stage width. */
export const pixelSize = (W) => Math.max(2, Math.round(W / 400));
/** Where the pavement starts, as a share of the stage height (the fighters stand below it). */
export const GROUND = 0.5;

function canvasGrid(canvas, cssW, cssH, P) {
  const w = Math.max(1, Math.ceil(cssW / P)), h = Math.max(1, Math.ceil(cssH / P));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  canvas.style.width = `${w * P}px`; canvas.style.height = `${h * P}px`;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const put = (x, y, c, a = 255) => {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const [r, g, b] = typeof c === "string" ? hex(c) : c; const i = (y * w + x) * 4;
    if (a >= 255) { img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255; return; }
    const t = a / 255; img.data[i] = img.data[i] * (1 - t) + r * t; img.data[i + 1] = img.data[i + 1] * (1 - t) + g * t; img.data[i + 2] = img.data[i + 2] * (1 - t) + b * t; img.data[i + 3] = 255;
  };
  const rect = (x0, y0, x1, y1, c, a) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c, a); };
  return { w, h, ctx, img, put, rect, flush: () => ctx.putImageData(img, 0, 0) };
}

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const dither = (x, y, t) => t * 16 > BAYER[y & 3][x & 3];

// a 5x7 font, just the letters the sign needs
const GLYPH = {
  R: ["1111.", "1...1", "1...1", "1111.", "1.1..", "1..1.", "1...1"], O: [".111.", "1...1", "1...1", "1...1", "1...1", "1...1", ".111."],
  A: [".111.", "1...1", "1...1", "11111", "1...1", "1...1", "1...1"], S: [".1111", "1....", "1....", ".111.", "....1", "....1", "1111."],
  T: ["11111", "..1..", "..1..", "..1..", "..1..", "..1..", "..1.."], M: ["1...1", "11.11", "1.1.1", "1.1.1", "1...1", "1...1", "1...1"],
};
function text(g, str, x0, y0, s, col, glow) {
  [...str].forEach((ch, i) => (GLYPH[ch] || []).forEach((row, ry) => [...row].forEach((on, rx) => {
    if (on !== "1") return;
    const x = x0 + (i * 6 + rx) * s, y = y0 + ry * s;
    if (glow) g.rect(x - 1, y - 1, x + s, y + s, glow, 70);
  })));
  [...str].forEach((ch, i) => (GLYPH[ch] || []).forEach((row, ry) => [...row].forEach((on, rx) => { if (on === "1") g.rect(x0 + (i * 6 + rx) * s, y0 + ry * s, x0 + (i * 6 + rx) * s + s - 1, y0 + ry * s + s - 1, col); })));
}

const SKY = [[0, "#1c1546"], [0.22, "#3a2168"], [0.45, "#7a3486"], [0.66, "#c8508a"], [0.84, "#f28a52"], [1, "#ffd27a"]];
function skyAt(t) {
  for (let i = 1; i < SKY.length; i++) if (t <= SKY[i][0]) return [SKY[i - 1], SKY[i], (t - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0])];
  return [SKY[SKY.length - 1], SKY[SKY.length - 1], 0];
}

let state = null;
/** Draw (or redraw) the street. `frame` drives the neon, the lamps and the water. */
export function drawWall(canvas, W, H, colors = [], frame = 0) {
  const P = pixelSize(W);
  const g = canvasGrid(canvas, W, H, P);
  const { w, h, put, rect } = g;
  const horizon = Math.round(h * 0.4), ground = Math.round(h * GROUND);
  const rand = rng(11);

  // ---- sky
  for (let y = 0; y < horizon; y++) for (let x = 0; x < w; x++) { const [a, b, t] = skyAt(y / horizon); put(x, y, dither(x, y, t) ? b[1] : a[1]); }
  for (let i = 0; i < 46; i++) { const x = rand() * w, y = rand() * horizon * 0.42; put(x, y, rand() > 0.5 ? "#fff6dc" : "#c9b8ff"); }
  for (const [cxf, cyf, len, col] of [[0.5, 0.2, 0.2, "#5a2c7c"], [0.72, 0.3, 0.26, "#8a3c8c"], [0.42, 0.52, 0.24, "#d8608e"], [0.84, 0.6, 0.2, "#e87878"], [0.6, 0.74, 0.3, "#f8a060"]]) {
    const cx = cxf * w, cy = cyf * horizon, L = len * w;
    for (let x = -L / 2; x < L / 2; x++) { const th = Math.max(1, Math.round(2.6 * Math.cos((x / L) * Math.PI) + Math.sin(x / 5 + cxf * 9))); for (let k = 0; k < th; k++) put(cx + x, cy + k - (x > 0 ? 1 : 0), col); }
  }
  // ---- hills and the city across the bay
  for (let x = Math.round(w * 0.36); x < w; x++) {
    const t = (x - w * 0.36) / (w * 0.64);
    const top = horizon - Math.round(h * (0.035 + 0.05 * Math.sin(t * 2.6 + 0.4) ** 2 + 0.012 * Math.sin(t * 17)));
    for (let y = top; y < horizon; y++) put(x, y, y === top ? "#4a2a66" : "#2e1a4c");
    if (x % 3 === 0 && rand() > 0.5) put(x, top + 2 + ((x * 7) % Math.max(1, horizon - top - 3)), "#ffcf70");
  }
  const city = rng(5);
  for (let x = Math.round(w * 0.74); x < w * 0.99;) {
    const bw = 3 + Math.floor(city() * 5), bh = Math.round(h * (0.05 + city() * 0.1));
    for (let yy = horizon - bh; yy < horizon; yy++) for (let xx = x; xx < x + bw; xx++) put(xx, yy, "#241640");
    for (let yy = horizon - bh + 1; yy < horizon - 1; yy += 2) for (let xx = x + 1; xx < x + bw - 1; xx += 2) if (city() > 0.45) put(xx, yy, city() > 0.3 ? "#ffd27a" : "#ff9a5a");
    x += bw + 1;
  }
  { const tx = Math.round(w * 0.865), th = Math.round(h * 0.2); for (let k = 0; k < th; k++) { const half = Math.floor((k / th) * 4); for (let xx = tx - half; xx <= tx + half; xx++) put(xx, horizon - th + k, k % 5 === 4 && half > 0 && xx !== tx ? "#ffd27a" : "#2a1a48"); } }

  // ---- the bridge
  const bx0 = Math.round(w * 0.4), bx1 = Math.round(w * 0.985), deck = horizon - Math.round(h * 0.035);
  const towers = [Math.round(w * 0.535), Math.round(w * 0.79)], towerTop = Math.round(h * 0.085);
  const RED = "#d83a2e", REDL = "#ff6a48", REDD = "#8a1e2a";
  const cable = (x) => {
    const [t0, t1] = towers;
    if (x < t0) { const t = (x - bx0) / (t0 - bx0); return deck - 2 + (towerTop - deck + 2) * t * t; }
    if (x > t1) { const t = (bx1 - x) / (bx1 - t1); return deck - 2 + (towerTop - deck + 2) * t * t; }
    const t = (x - t0) / (t1 - t0); return towerTop + (deck - 5 - towerTop) * 4 * t * (1 - t);
  };
  for (let x = bx0; x <= bx1; x++) {
    const cy = Math.round(cable(x));
    put(x, cy, REDL); put(x, cy + 1, RED);
    if ((x - towers[0]) % 4 === 0) for (let y = cy + 2; y < deck; y++) put(x, y, REDD);
    put(x, deck, REDL); put(x, deck + 1, RED); put(x, deck + 2, REDD);
    if (x % 6 === 0) put(x, deck - 1, "#fff0b0");
  }
  for (const tx of towers) {
    for (let y = towerTop - 2; y < horizon + 1; y++) { put(tx - 3, y, REDL); put(tx - 2, y, RED); put(tx + 2, y, RED); put(tx + 3, y, REDD); }
    for (let y = towerTop + 3; y < deck - 2; y += Math.max(5, Math.round(h * 0.035))) for (let x = tx - 3; x <= tx + 3; x++) { put(x, y, RED); put(x, y + 1, REDD); }
    rect(tx - 4, towerTop - 3, tx + 4, towerTop - 2, REDL);
    put(tx, towerTop - 5, frame % 4 < 2 ? "#ff5040" : "#7a1a20");
  }

  // ---- water
  for (let y = horizon; y < ground; y++) for (let x = Math.round(w * 0.3); x < w; x++) {
    const t = (y - horizon) / (ground - horizon);
    let c = dither(x, y, t) ? "#1a1640" : "#2a2060";
    const ripple = (x + y * 3 + (y % 2 ? frame : -frame)) % 9;
    if (ripple < 3 && y % 2 === 0) c = t < 0.35 ? "#f28a52" : t < 0.7 ? "#b8508a" : "#5a3a8a";
    for (const tx of towers) if (Math.abs(x - tx) < 3 && (y + frame) % 3 !== 0) c = "#a02a36";
    if (x > w * 0.74 && (x * 5 + y * 3 + frame) % 11 === 0) c = "#ffd27a";
    put(x, y, c);
  }

  // ---- pavement, in perspective, wet
  const vx = w * 0.5;
  for (let y = ground; y < h; y++) for (let x = 0; x < w; x++) {
    const d = (y - ground) / (h - ground);
    let c = dither(x, y, d * 0.9) ? "#2a2142" : "#3a2e58";
    if (dither(x, y, 0.5 - d)) c = "#463868";
    put(x, y, c);
  }
  for (let k = 0, y = ground; y < h; k++) { for (let x = 0; x < w; x++) put(x, y, "#221a38"); y += Math.max(2, Math.round(3 + k * k * 0.55)); }
  for (let i = -14; i <= 14; i++) for (let y = ground; y < h; y++) { const x = vx + i * (w / 16) * (0.35 + ((y - ground) / (h - ground)) * 1.9); put(x, y, "#221a38"); }
  // reflections: the sunset across the middle, the shop's glow on the left
  for (let y = ground + 1; y < h; y++) for (let x = 0; x < w; x++) {
    const d = (y - ground) / (h - ground);
    if (x > w * 0.36 && (x * 3 + y) % 7 < 2 && dither(x, y, 0.42 - d * 0.5)) put(x, y, x % 2 ? "#c8508a" : "#f28a52", 120);
    if (x < w * 0.34 && (x + (y >> 1)) % 5 < 2 && dither(x, y, 0.7 - d * 0.75)) put(x, y, "#ffb24a", 130);
  }

  // ---- the railing along the water
  const railY = ground - Math.round(h * 0.07);
  for (let x = Math.round(w * 0.33); x < w; x++) { put(x, railY, "#6a5a8a"); put(x, railY + 1, "#1a1230"); put(x, railY + Math.round(h * 0.035), "#1a1230"); }
  for (let x = Math.round(w * 0.36); x < w; x += Math.max(8, Math.round(w * 0.045))) { rect(x, railY - 2, x + 1, ground + 1, "#1a1230"); put(x, railY - 2, "#6a5a8a"); rect(x - 1, railY - 3, x + 2, railY - 3, "#3a2e58"); }

  // ---- the Roast Room storefront
  const sx1 = Math.round(w * 0.31), top = Math.round(h * 0.04);
  for (let y = top; y < ground + 2; y++) for (let x = 0; x <= sx1; x++) { const mortar = y % 4 === 3 || (x + (Math.floor(y / 4) % 2 ? 4 : 0)) % 9 === 8; put(x, y, mortar ? "#2a1a2e" : (x * 7 + Math.floor(y / 4) * 13) % 11 < 2 ? "#6a3c44" : "#5a3040"); }
  for (let y = top; y < ground + 2; y++) { put(sx1, y, "#2a1a2e"); put(sx1 + 1, y, "#1a1026"); }
  rect(0, top - 2, sx1 + 2, top, "#8a5a56"); rect(0, top + 1, sx1 + 2, top + 1, "#2a1a2e");
  // the sign
  const s = sx1 >= 92 ? 2 : 1, signW = 4 * 6 * s + 14 * s + 10, signH = 17 * s + 8;
  const gx = Math.max(2, Math.round((sx1 - signW) / 2)), gy = top + Math.round(h * 0.085);
  rect(gx - 2, gy - 2, gx + signW + 1, gy + signH + 1, "#120a1c"); rect(gx - 1, gy - 1, gx + signW, gy + signH, "#2a1026");
  const lit = frame % 23 !== 7;
  const fl = renderFlame(), fs = s;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const i = (y * 16 + x) * 4; if (fl[i + 3]) rect(gx + 2 + x * fs, gy + 3 + y * fs, gx + 2 + x * fs + fs - 1, gy + 3 + y * fs + fs - 1, [fl[i], fl[i + 1], fl[i + 2]]); }
  text(g, "ROAST", gx + 16 * fs + 5, gy + 3, s, lit ? "#ff5a3c" : "#7a2a2a", lit ? "#ff9a5a" : null);
  text(g, "ROOM", gx + 16 * fs + 5 + 3 * s, gy + 5 + 8 * s, s, lit ? "#ffb43c" : "#7a4a2a", lit ? "#ffd27a" : null);
  // awning
  const ay = gy + signH + Math.round(h * 0.03), ah = Math.max(5, Math.round(h * 0.045));
  for (let y = ay; y < ay + ah; y++) for (let x = 0; x <= sx1 + 3; x++) put(x, y, Math.floor((x + (y - ay)) / 5) % 2 ? "#c83a44" : "#f2d8c0");
  for (let x = 0; x <= sx1 + 3; x++) { put(x, ay + ah, (Math.floor(x / 3) % 2) ? "#8a2430" : "#c83a44"); put(x, ay - 1, "#5a1a2a"); }
  // the windows, warm, with people-shaped shadows
  const wy0 = ay + ah + 3, wy1 = ground - 5;
  for (const [wx0, wx1] of [[3, Math.round(sx1 * 0.42)], [Math.round(sx1 * 0.5), Math.round(sx1 * 0.9)]]) {
    rect(wx0 - 1, wy0 - 1, wx1 + 1, wy1 + 1, "#2a1a2e");
    for (let y = wy0; y <= wy1; y++) for (let x = wx0; x <= wx1; x++) { const t = (y - wy0) / (wy1 - wy0); put(x, y, dither(x, y, t * 0.8) ? "#e8862e" : "#ffc04a"); }
    for (let x = wx0; x <= wx1; x++) { put(x, wy0, "#fff0b0"); put(x, Math.round((wy0 + wy1) / 2), "#7a4a2a"); }
    for (let x = wx0 + Math.round((wx1 - wx0) / 3); x < wx1; x += Math.round((wx1 - wx0) / 3)) for (let y = wy0; y <= wy1; y++) put(x, y, "#7a4a2a");
    for (const px of [wx0 + 4, wx0 + Math.round((wx1 - wx0) * 0.62)]) { for (let y = wy1 - 9; y <= wy1; y++) for (let x = px; x < px + 5; x++) if (y > wy1 - 6 || (x > px && x < px + 4)) put(x, y, "#8a4a26"); }
  }
  // hanging lamp over the door, and its glow
  const lx = Math.round(sx1 * 0.46), ly = ay + ah + 1;
  rect(lx - 1, ly, lx + 1, ly + 2, "#ffe9a0"); put(lx, ly - 1, "#2a1a2e");
  // ---- a street lamp on the right
  const px = Math.round(w * 0.93), lampY = Math.round(h * 0.13);
  rect(px, lampY + 4, px + 1, ground + 3, "#161026"); rect(px - 2, ground + 2, px + 3, ground + 4, "#161026");
  rect(px - 6, lampY + 2, px, lampY + 2, "#161026"); rect(px - 8, lampY + 3, px - 4, lampY + 6, frame % 31 === 9 ? "#c89a4a" : "#ffe9a0"); rect(px - 9, lampY + 2, px - 3, lampY + 2, "#161026");
  for (let y = lampY - 10; y < lampY + 24; y++) for (let x = px - 24; x < px + 12; x++) { const d = Math.hypot(x - (px - 6), (y - lampY - 5) * 1.1) / 17; if (d < 1 && dither(x, y, (1 - d) * 0.5)) put(x, y, "#ffd27a", 60); }
  for (let y = ground + 2; y < h; y++) for (let x = px - 20; x < px + 10; x++) { const d = (y - ground) / (h - ground); if ((x + y) % 4 < 2 && dither(x, y, 0.55 - d - Math.abs(x - px + 6) / 40)) put(x, y, "#ffd27a", 110); }
  // ---- dusk settles over everything at the very top and bottom, so the bars and the dialog read
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = y / h; if (d > 0.7 && dither(x, y, (d - 0.7) * 3.4)) put(x, y, "#120c22"); }
  g.flush();
  state = { canvas, W, H, colors };
}

let timer = null;
/** Keep the neon, the lamps and the water alive: redraws the street a few times a second. */
export function animateWall() {
  if (timer) return;
  let f = 0;
  timer = setInterval(() => { if (state && !document.hidden) drawWall(state.canvas, state.W, state.H, state.colors, ++f); }, 320);
}
