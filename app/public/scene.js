// The Roast Room scene in 16-bit pixel art: the back wall (bricks, night windows, pennants,
// torches) and the round table. Both are drawn at low resolution on a canvas and scaled up
// with nearest-neighbor, so every "pixel" stays a crisp square block.
import { renderFlame } from "./sprite.js";

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** The size of one art pixel on screen, from the stage width. */
export const pixelSize = (W) => Math.max(3, Math.round(W / 260));

function canvasGrid(canvas, cssW, cssH, P) {
  const w = Math.max(1, Math.ceil(cssW / P)), h = Math.max(1, Math.ceil(cssH / P));
  canvas.width = w; canvas.height = h;
  canvas.style.width = `${w * P}px`; canvas.style.height = `${h * P}px`;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const put = (x, y, c, a = 255) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const [r, g, b] = typeof c === "string" ? hex(c) : c; const i = (y * w + x) * 4;
    if (a === 255) { img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255; return; }
    const t = a / 255; img.data[i] = img.data[i] * (1 - t) + r * t; img.data[i + 1] = img.data[i + 1] * (1 - t) + g * t; img.data[i + 2] = img.data[i + 2] * (1 - t) + b * t; img.data[i + 3] = Math.max(img.data[i + 3], a);
  };
  return { w, h, ctx, img, put, flush: () => ctx.putImageData(img, 0, 0) };
}

// a tiny seeded random, so the bricks and stars stay put between redraws
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const dither = (x, y, t) => t * 16 > BAYER[y & 3][x & 3];

let wallState = null;
/** Draw (or redraw) the back wall. `colors` are the seated advisors' colors, used for the pennants. */
export function drawWall(canvas, W, H, colors = [], frame = 0) {
  const P = pixelSize(W);
  const g = canvasGrid(canvas, W, H, P);
  const { w, h, put } = g;
  const rand = rng(7);
  const horizon = Math.round(h * 0.47);
  // bricks
  for (let y = 0; y < horizon; y++) for (let x = 0; x < w; x++) {
    const row = Math.floor(y / 5), off = row % 2 ? 6 : 0;
    const mortar = y % 5 === 4 || (x + off) % 12 === 11;
    put(x, y, mortar ? "#150d22" : "#2a1c3e");
  }
  for (let row = 0; row * 5 < horizon; row++) for (let bx = -1; bx * 12 < w; bx++) {
    const off = row % 2 ? 6 : 0, x0 = bx * 12 + off, tone = rand();
    for (let y = row * 5; y < row * 5 + 4 && y < horizon; y++) for (let x = x0; x < x0 + 11; x++) {
      if (tone > 0.82) put(x, y, "#33244a"); else if (tone < 0.12) put(x, y, "#221733");
      if (y === row * 5 && tone > 0.4) put(x, y, "#3a2a52");
    }
  }
  // darker toward the top corners, like the torches only light the middle
  for (let y = 0; y < horizon; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot((x - w / 2) / (w / 2), (y - horizon) / horizon);
    if (dither(x, y, Math.min(1, Math.max(0, (d - 0.7) * 1.4)))) put(x, y, "#0f0918");
  }
  // two arched windows with a night city behind them
  const winW = Math.round(w * 0.11), winH = Math.round(horizon * 0.5), winY = Math.round(horizon * 0.16);
  for (const cx of [Math.round(w * 0.13), Math.round(w * 0.87)]) {
    const x0 = cx - Math.floor(winW / 2);
    const inWin = (x, y) => { const lx = x - x0, ly = y - winY; if (lx < 0 || lx >= winW || ly < 0 || ly >= winH) return false; const r = winW / 2; if (ly < r) return Math.hypot(lx + 0.5 - r, ly + 0.5 - r) <= r; return true; };
    const sky = rng(cx);
    for (let y = winY - 2; y < winY + winH + 3; y++) for (let x = x0 - 2; x < x0 + winW + 2; x++) {
      if (inWin(x, y)) {
        const t = (y - winY) / winH;
        put(x, y, t < 0.35 ? "#1a2350" : t < 0.7 ? "#25306a" : "#3a3a7a");
        if (sky() < 0.03 && t < 0.6) put(x, y, "#f4eecf");
      } else if (inWin(x + 1, y) || inWin(x - 1, y) || inWin(x, y + 1) || inWin(x, y - 1) || inWin(x + 2, y) || inWin(x - 2, y) || inWin(x, y - 2)) put(x, y, "#5a3a2a");
    }
    // skyline
    for (let x = x0; x < x0 + winW; x++) {
      const bh = Math.round(winH * (0.18 + 0.25 * Math.abs(Math.sin(x * 1.7 + cx))));
      for (let y = winY + winH - bh; y < winY + winH; y++) if (inWin(x, y)) put(x, y, (x + y) % 5 === 0 && sky() < 0.5 ? "#f2c75c" : "#120c22");
    }
    // the cross bars
    for (let y = winY + Math.round(winW / 2) - 1; y < winY + winH; y++) put(cx, y, "#5a3a2a");
    for (let x = x0; x < x0 + winW; x++) put(x, winY + Math.round(winH * 0.62), "#5a3a2a");
    // sill
    for (let x = x0 - 3; x < x0 + winW + 3; x++) { put(x, winY + winH + 2, "#7a5236"); put(x, winY + winH + 3, "#3a2418"); }
  }
  // the moon in the right window
  { const mx = Math.round(w * 0.87) + Math.round(winW * 0.18), my = winY + Math.round(winW * 0.45);
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 9) put(mx + x, my + y, (x + 1) * (x + 1) + (y + 1) * (y + 1) <= 3 ? "#fff8dc" : "#e8dca8"); }
  // pennants across the top, in the advisors' colors
  const pal = colors.length ? colors : ["#e8a33d", "#f06b3f", "#d94a6a", "#9b5de5", "#3d8bfd", "#1fa67a"];
  const sag = (x) => Math.round(4 + Math.sin((x / w) * Math.PI) * horizon * 0.1);
  for (let x = 0; x < w; x++) put(x, sag(x), "#c9b08a");
  for (let i = 0, x = 6; x < w - 6; x += 12, i++) {
    const y0 = sag(x) + 1, c = pal[i % pal.length];
    for (let r = 0; r < 7; r++) for (let dx = 0; dx < 8 - r; dx++) put(x + Math.floor(r / 2) + dx, y0 + r, r === 0 ? "#fff0d0" : dx === 0 ? "#160d1f" : c);
  }
  // torches either side of the middle
  for (const tx of [Math.round(w * 0.3), Math.round(w * 0.7)]) {
    const ty = Math.round(horizon * 0.36);
    for (let y = ty; y < ty + 9; y++) { put(tx, y, "#5a3a2a"); put(tx + 1, y, "#3a2418"); }
    for (let x = tx - 2; x <= tx + 3; x++) { put(x, ty, "#8a6a4a"); put(x, ty + 1, "#3a2418"); }
    const flick = (frame + tx) % 3;
    const flame = [[0, -1, "#c0262b"], [1, -1, "#c0262b"], [0, -2, "#f2602b"], [1, -2, "#f2602b"], [-1, -2, "#c0262b"], [2, -2, "#c0262b"], [0, -3, "#ffd34d"], [1, -3, "#f2602b"], [0, -4, "#ffd34d"], [flick - 1 > 0 ? 1 : 0, -5, "#ffd34d"], [flick === 2 ? 1 : 0, -6, "#fff1b8"]];
    for (const [dx, dy, c] of flame) put(tx + dx, ty + dy, c);
    // warm glow
    for (let y = ty - 16; y < ty + 14; y++) for (let x = tx - 18; x < tx + 20; x++) {
      const d = Math.hypot(x - tx, (y - ty + 3) * 1.2) / 18;
      if (d < 1 && dither(x, y, (1 - d) * (0.45 + flick * 0.05))) put(x, y, "#ff9a3c", 46);
    }
  }
  // wainscot: a wooden rail and paneling
  for (let y = horizon; y < h; y++) for (let x = 0; x < w; x++) {
    const ly = y - horizon;
    let c = "#3a2418";
    if (ly === 0) c = "#9a6a42"; else if (ly === 1) c = "#7a5236"; else if (ly === 2) c = "#2a170f";
    else { const px = x % 22; c = px === 0 ? "#24140c" : px === 1 ? "#4e3020" : (ly % 9 === 0 ? "#33200f" : "#3a2418"); }
    put(x, y, c);
  }
  // the floor shadow under the table
  for (let y = Math.round(h * 0.75); y < h; y++) for (let x = 0; x < w; x++) if (dither(x, y, (y - h * 0.75) / (h * 0.25) * 0.8)) put(x, y, "#120a0e");
  g.flush();
  wallState = { canvas, W, H, colors };
}

let torchTimer = null;
/** Flicker the torches: redraws the wall a few times a second. */
export function animateWall() {
  if (torchTimer) return;
  let f = 0;
  torchTimer = setInterval(() => { if (wallState && !document.hidden) drawWall(wallState.canvas, wallState.W, wallState.H, wallState.colors, ++f); }, 260);
}

/** The table: an ellipse with a wooden rim and dark felt, and the flame burned into the middle. */
export function drawTable(canvas, cssW, cssH, P) {
  const g = canvasGrid(canvas, cssW, cssH, P);
  const { w, h, put } = g;
  const cx = w / 2, cy = h / 2, rx = w / 2 - 0.5, ry = h / 2 - 0.5;
  const at = (x, y, sx = rx, sy = ry) => ((x + 0.5 - cx) / sx) ** 2 + ((y + 0.5 - cy) / sy) ** 2;
  const rim = Math.max(3, Math.round(h * 0.035));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = at(x, y);
    if (d > 1) continue;
    const inner = at(x, y, rx - rim * 1.6, ry - rim);
    if (inner > 1) {
      // the wooden rim: light on the far edge, dark toward the viewer
      const top = y < cy;
      const edge = at(x, y, rx - 1, ry - 1) > 1;
      let c = top ? "#8a5a36" : "#5a3420";
      if (edge) c = "#160d1f";
      else if (top && at(x, y, rx - 2, ry - 2) > 1) c = "#c08a58";
      else if (at(x, y, rx - rim * 1.6 + 1, ry - rim + 1) <= 1) c = "#2a170f";
      else if ((x * 3 + y * 7) % 23 === 0) c = top ? "#7a4e2e" : "#4a2a18";
      put(x, y, c);
    } else {
      // felt: deep plum, darker toward the rim, a soft lamp highlight in the middle
      const t = Math.min(1, inner);
      let c = "#2a1f45";
      if (dither(x, y, Math.max(0, (t - 0.55) * 2.2))) c = "#1e1633";
      if (inner < 0.22 && dither(x, y, (0.22 - inner) * 2.5)) c = "#33285a";
      put(x, y, c);
    }
  }
  // the flame emblem, faint, near the middle
  const fl = renderFlame(), s = Math.max(1, Math.round(h / 60));
  const fx = Math.round(cx - 8 * s), fy = Math.round(h * 0.3 - 8 * s);
  for (let y = 0; y < 16 * s; y++) for (let x = 0; x < 16 * s; x++) {
    const i = ((y / s | 0) * 16 + (x / s | 0)) * 4;
    if (fl[i + 3]) put(fx + x, fy + y, [fl[i], fl[i + 1], fl[i + 2]], 30);
  }
  g.flush();
}
