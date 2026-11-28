// Roast Room pixel portraits: a 96x96 bust in the style of 16-bit arcade fighter portraits
// (big heads, hard cel shading lit from the upper left, heavy brows, strong jaws), drawn from a
// small trait spec. The same module runs in the browser (fallback for seats with no PNG yet)
// and in Node (app/scripts/sprites.mjs writes the PNG frames to app/public/portraits/).
//
// A spec lives on each seat in roster.json under "sprite":
//   { "skin": "light|fair|tan|olive|brown|deep",
//     "hair": "short|spiky|sidepart|buzz|bald|receding|long|wavy|bob|bun|curly", "hairColor": "#rrggbb",
//     "beard": "none|stubble|full|goatee", "beardColor": "#rrggbb" (defaults to hairColor),
//     "glasses": "none|square|round|thick", "hat": "none|cap", "hatColor": "#rrggbb", "logoColor": "#rrggbb",
//     "outfit": "suit|blazer|tee|hoodie|polo|shirt|turtleneck|top", "outfitColor": "#rrggbb",
//     "shirtColor": "#rrggbb", "tieColor": "#rrggbb" (suit only), "eyes": "#rrggbb",
//     "jaw": "square|soft", "build": "broad|slim", "brow": "fierce|calm",
//     "lips": "#rrggbb" (lip color), "lashes": true, "earrings": "#rrggbb", "necklace": true,
//     "age": 0..2, "grin": true }
// Every field is optional: a seat with no spec gets traits picked from its key and its color.
// The portraits are original caricatures. Never copy a character from a game.

export const SIZE = 96;
export const SHAPES = ["base", "open", "mid", "blink"];
const N = SIZE;

const OUTLINE = "#120a1a";
const SKIN = {
  light: "#eeb98e", fair: "#f4c9a4", tan: "#d59a64", olive: "#c08552", brown: "#935a34", deep: "#633a22",
};
const HAIRS = ["short", "spiky", "sidepart", "buzz", "receding", "long", "wavy", "bob", "curly"];
const HAIR_COLORS = ["#2a1d17", "#4a3020", "#7a4e2a", "#c99a4c", "#8a8f99", "#1b1b22"];
const OUTFITS = ["tee", "hoodie", "blazer", "suit", "polo", "shirt", "turtleneck"];

// ---------------------------------------------------------------- color helpers
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
// Five tones per material, 0 = highlight .. 4 = deepest shadow. Shadows swing toward purple and
// highlights toward warm yellow, the way arcade palettes do it.
const ramp = (base) => [mix(base, "#fff6d8", 0.5), mix(base, "#ffe9c0", 0.2), base, mix(base, "#4a1a4e", 0.36), mix(base, "#1c0a2c", 0.62)];
const hairRamp = (base) => [mix(base, "#fff2cc", 0.42), mix(base, "#ffe6b8", 0.16), base, mix(base, "#3a1446", 0.34), mix(base, "#140820", 0.62)];
const isHex = (s) => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
const clampTone = (t) => Math.max(0, Math.min(4, t));

function hash(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Fill in every trait a spec leaves out, picking from the seat key so a new seat is stable. */
export function fullSpec(spec = {}, seat = {}) {
  const h = hash(seat.key || seat.name || "seat");
  const pick = (arr, salt) => arr[(h >>> salt) % arr.length];
  const s = { ...spec };
  if (!SKIN[s.skin]) s.skin = pick(Object.keys(SKIN), 3);
  if (!s.hair) s.hair = pick(HAIRS, 7);
  if (!isHex(s.hairColor)) s.hairColor = pick(HAIR_COLORS, 11);
  const longHair = ["long", "wavy", "bob", "bun"].includes(s.hair);
  if (!s.beard) s.beard = longHair ? "none" : pick(["none", "none", "stubble", "full", "goatee"], 13);
  if (!isHex(s.beardColor)) s.beardColor = s.hairColor;
  if (!s.glasses) s.glasses = pick(["none", "none", "none", "square", "round"], 17);
  if (!s.hat) s.hat = "none";
  if (!isHex(s.hatColor)) s.hatColor = "#22222c";
  if (!s.outfit) s.outfit = pick(OUTFITS, 19);
  if (!isHex(s.outfitColor)) s.outfitColor = isHex(seat.color) ? mix(seat.color, "#1a1a2a", 0.35) : "#3b4a6b";
  if (!isHex(s.shirtColor)) s.shirtColor = "#e9ecf2";
  if (!isHex(s.tieColor)) s.tieColor = isHex(seat.color) ? seat.color : "#c0392b";
  if (!isHex(s.eyes)) s.eyes = "#4a2f1c";
  const soft = s.lashes || (longHair && s.beard === "none");
  if (!["square", "soft"].includes(s.jaw)) s.jaw = soft ? "soft" : "square";
  if (!["broad", "slim"].includes(s.build)) s.build = soft ? "slim" : "broad";
  if (!["fierce", "calm"].includes(s.brow)) s.brow = soft ? "calm" : "fierce";
  s.age = Number(s.age) || 0;
  return s;
}

// ---------------------------------------------------------------- the canvas
// Each cell holds a material and a tone; a second layer holds plain colors for the features.
function canvas() {
  const mat = new Array(N * N).fill(null), tone = new Uint8Array(N * N), top = new Array(N * N).fill(null);
  const ok = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  const c = {
    mat, tone, top,
    get: (x, y) => (ok(x, y) ? mat[y * N + x] : null),
    set: (x, y, m, t = 2) => { if (ok(x, y)) { mat[y * N + x] = m; tone[y * N + x] = clampTone(t); } },
    clear: (x, y) => { if (ok(x, y)) mat[y * N + x] = null; },
    shade: (x, y, d, only) => { if (ok(x, y) && mat[y * N + x] && (!only || only.includes(mat[y * N + x]))) tone[y * N + x] = clampTone(tone[y * N + x] + d); },
    toneAt: (x, y) => (ok(x, y) ? tone[y * N + x] : 2),
    px: (x, y, col) => { if (ok(x, y)) top[y * N + x] = col; },
  };
  return c;
}

// light from the upper left, a little toward the viewer
const L = (() => { const v = [-0.56, -0.5, 0.66], n = Math.hypot(...v); return v.map((a) => a / n); })();
/** Cel tone of a point on an ellipsoid centered (cx, cy) with radii (rx, ry). */
function ball(x, y, cx, cy, rx, ry, bias = 0) {
  const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const i = nx * L[0] + ny * L[1] + nz * L[2] + bias;
  return i > 0.93 ? 0 : i > 0.66 ? 1 : i > 0.36 ? 2 : i > 0.1 ? 3 : 4;
}

// ---------------------------------------------------------------- head geometry
const CX = 48;
/** Half-width of the face at row y, or -1 outside it. */
function faceHalf(y, s) {
  const jawW = s.jaw === "square" ? 17.5 : 15, chinW = s.jaw === "square" ? 11 : 7, chinY = s.jaw === "square" ? 70 : 69;
  if (y < 13 || y > chinY) return -1;
  if (y <= 36) return 21 * Math.sqrt(Math.max(0, 1 - ((36 - y) / 23.5) ** 2));
  if (y <= 48) return 21 - (y - 36) * 0.06;
  if (y <= 62) return 20.3 + (jawW - 20.3) * ((y - 48) / 14) ** 1.3;
  const t = (y - 62) / (chinY - 62);
  return jawW + (chinW - jawW) * t ** 1.6 - (t > 0.85 ? (t - 0.85) * 22 : 0);
}
const inFace = (x, y, s) => { const h = faceHalf(y, s); return h > 0 && Math.abs(x + 0.5 - CX) <= h; };

function drawNeckAndBody(c, s) {
  const broad = s.build === "broad";
  const neckW = broad ? 13 : 9.5;
  const start = broad ? 74 : 76;
  // trapezius first (a gentle slope off the neck), then the shoulders round out to the frame
  const bodyHalf = (y) => { if (y < start) return -1; const d = y - start; return Math.min(49, neckW + 1.5 + d * (broad ? 1.9 : 1.4) + (d > 4 ? (d - 4) ** 1.35 * (broad ? 0.8 : 0.7) : 0)); };
  // shoulders
  for (let y = start; y < N; y++) {
    const h = bodyHalf(y);
    for (let x = Math.ceil(CX - h); x <= Math.floor(CX + h) - 1; x++) {
      const dx = x + 0.5 - CX, edge = h - Math.abs(dx);
      let t = 2;
      if (dx < 0 && edge < 3.2 && y < start + 16) t = 0; // rim light on the lit shoulder
      else if (dx < -6 && edge < 8) t = 1;
      if (dx > 14) t = 3;
      if (dx > 30 || (dx > 0 && edge < 3)) t = 4;
      c.set(x, y, "outfit", t);
    }
  }
  // neck: in the shadow of the chin near the top, lit on the left below
  for (let y = 58; y <= 86; y++) for (let x = Math.ceil(CX - neckW - (y > 76 ? (y - 76) * 0.5 : 0)); x <= CX + neckW + (y > 76 ? (y - 76) * 0.5 : 0) - 1; x++) {
    const dx = x + 0.5 - CX;
    let t = dx < -neckW * 0.45 ? 2 : dx < neckW * 0.35 ? 2 : 3;
    if (dx < -neckW * 0.55 && y > 74) t = 1;
    const chin = 74 - Math.abs(dx) * 0.3 + (dx > 0 ? 3 : 0);
    if (y < chin) t = 4; else if (y < chin + 2.5) t = 3;
    if (dx > neckW - 2.5) t = Math.max(t, 4);
    c.set(x, y, "skin", t);
  }
  // the two neck tendons and the hollow between them
  for (let y = 75; y <= 84; y++) { c.shade(Math.round(CX - 4 - (84 - y) * 0.45), y, 1, ["skin"]); c.shade(Math.round(CX + 3 + (84 - y) * 0.45), y, 1, ["skin"]); }
  for (let x = CX - 2; x <= CX + 1; x++) c.shade(x, 85, 1, ["skin"]);
  // cloth folds pulling from the shoulders toward the chest
  for (const [x0, y0, dx, len] of [[16, 88, 0.6, 8], [25, 86, 0.4, 10], [71, 86, -0.4, 10], [80, 89, -0.6, 7]]) for (let i = 0; i < len; i++) c.shade(Math.round(x0 + i * dx), y0 + i, 1, ["outfit"]);
  for (let i = 0; i < 9; i++) c.shade(Math.round(30 + i * 0.3), 86 + i, -1, ["outfit"]);

  const o = s.outfit;
  const openNeck = (depth, half) => { // skin shows in a V or a scoop; everything else is cloth
    for (let y = start; y < N; y++) for (let x = 0; x < N; x++) {
      if (c.get(x, y) !== "skin") continue;
      const dx = Math.abs(x + 0.5 - CX);
      const inside = depth === "scoop" ? ((dx / half) ** 2 + ((y - 78) / (o === "top" ? 11 : 6)) ** 2 <= 1 || y < 79) : dx <= half * (1 - (y - 78) / depth) || y < 79;
      if (!inside) c.set(x, y, "outfit", x > CX + 6 ? 3 : 2);
    }
  };
  if (o === "turtleneck") {
    for (let y = 64; y <= 88; y++) for (let x = 0; x < N; x++) if (c.get(x, y) === "skin") { const dx = x + 0.5 - CX; c.set(x, y, "outfit", y < 68 ? 3 : dx < -5 ? 1 : dx < 5 ? 2 : 3); }
    for (let y = 66; y <= 86; y += 4) for (let x = CX - 14; x < CX + 14; x++) c.shade(x, y, 1, ["outfit"]);
  } else if (o === "tee" || o === "top") {
    openNeck("scoop", o === "top" ? 17 : neckW + 4);
    // the collar band
    for (let y = start; y < N; y++) for (let x = 1; x < N - 1; x++) if (c.get(x, y) === "outfit" && (c.get(x, y - 1) === "skin" || c.get(x - 1, y) === "skin" || c.get(x + 1, y) === "skin")) { c.set(x, y, "trim", x > CX + 4 ? 3 : 2); if (o === "tee") c.set(x, y + 1, "trim", x > CX + 4 ? 4 : 3); }
    if (o === "top") { for (let x = CX - 12; x <= CX + 11; x++) c.shade(x, 82 + Math.round(Math.abs(x - CX) * 0.1), 1, ["skin"]); } // collarbones
  } else if (o === "hoodie") {
    openNeck(9, neckW + 2);
    // the hood bunched up behind the neck, and the drawstrings
    for (let y = 66; y <= 84; y++) for (const side of [-1, 1]) for (let k = 0; k < 9; k++) {
      const x = Math.round(CX + side * (neckW + 1 + k + (y - 66) * 0.35));
      if (c.get(x, y) === null || c.get(x, y) === "outfit") c.set(x, y, "outfit", side < 0 ? (k > 5 ? 1 : 2) : k < 3 ? 4 : 3);
    }
    for (let y = 85; y <= 93; y++) { c.set(CX - 6, y, "string", 1); c.set(CX + 5, y, "string", 2); }
    for (const x of [CX - 6, CX + 5]) { c.set(x, 94, "string", 3); c.set(x, 95, "string", 3); }
    for (let y = 80; y <= 86; y++) { c.shade(CX - 5 - (y - 80), y, 2, ["outfit"]); c.shade(CX + 4 + (y - 80), y, 2, ["outfit"]); }
  } else if (o === "polo") {
    openNeck(12, neckW);
    for (let y = 72; y <= 86; y++) for (const side of [-1, 1]) for (let k = 0; k < 7 - Math.max(0, y - 80); k++) c.set(Math.round(CX + side * (neckW - 2 + k + (y - 72) * 0.5)), y, "trim", side < 0 ? 1 : 3);
    for (let y = 87; y < N; y++) c.shade(CX, y, 2, ["outfit"]);
    c.set(CX + 2, 90, "button", 1);
  } else { // suit, blazer, shirt: a collared shirt, with a jacket over it for the first two
    for (let y = 72; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = Math.abs(x + 0.5 - CX);
      const m = c.get(x, y);
      const vHalf = o === "shirt" ? 99 : 5 + (y - 76) * (o === "suit" ? 0.5 : 0.45);
      const skinTo = o === "blazer" ? 84 - dx * 0.55 : 79 - Math.max(0, 4 - dx) * 0.9;
      if ((m === "skin" && y >= skinTo) || (m === "outfit" && dx < vHalf && y > 76)) c.set(x, y, o === "shirt" ? "outfit" : "shirt", x > CX + 5 ? 3 : x < CX - 6 ? 1 : 2);
    }
    // collar points
    if (o !== "blazer") for (let y = 71; y <= 84; y++) for (const side of [-1, 1]) for (let k = 0; k < Math.max(0, 7 - Math.abs(y - 76) * 0.8); k++) {
      const x = Math.round(CX + side * (neckW - 3 + k + (y - 70) * 0.25) - (side > 0 ? 1 : 0));
      c.set(x, y, o === "shirt" ? "trim" : "shirt", side < 0 ? (k < 2 ? 0 : 1) : k > 4 ? 4 : 3);
    }
    if (o === "shirt") { for (let y = 84; y < N; y++) c.shade(CX, y, 2, ["outfit"]); for (let y = 87; y < N; y += 5) c.set(CX + 2, y, "button", 1); }
    if (o === "suit" || o === "blazer") {
      // lapels: a darker notched band along the opening
      for (let y = 77; y < N; y++) for (const side of [-1, 1]) {
        const edge = 5 + (y - 76) * (o === "suit" ? 0.5 : 0.45);
        for (let k = 0; k < Math.min(10, 4 + (y - 77) * 0.7); k++) { const x = Math.round(CX + side * (edge + k) - (side > 0 ? 1 : 0)); if (c.get(x, y) === "outfit") c.set(x, y, "lapel", side < 0 ? (k === 0 ? 1 : 2) : k === 0 ? 2 : 3); }
      }
      for (let i = 0; i < 5; i++) { c.shade(CX - 13 - i, 86 + Math.round(i * 0.5), 2, ["lapel"]); c.shade(CX + 12 + i, 86 + Math.round(i * 0.5), 2, ["lapel"]); }
    }
    if (o === "suit") {
      for (let y = 79; y < N; y++) { const w = y < 84 ? 3 - Math.abs(y - 81) * 0.6 : 2 + (y - 84) * 0.22; for (let x = Math.round(CX - w); x <= Math.round(CX + w) - 1; x++) c.set(x, y, "tie", y < 84 ? (x < CX ? 1 : 3) : x < CX - 1 ? 1 : x < CX + 1 ? 2 : 3); }
      for (let x = CX - 3; x <= CX + 2; x++) c.shade(x, 84, 2, ["tie"]);
    }
  }
}

function drawBackHair(c, s) {
  const H = s.hair;
  const put = (x, y) => c.set(x, y, "hair", Math.min(4, ball(x, y, CX, 40, 36, 60) + 1));
  if (H === "long" || H === "wavy") {
    const end = H === "wavy" ? 94 : 92;
    for (let y = 8; y <= end; y++) {
      const wave = H === "wavy" ? Math.sin(y / 3.4) * 2.4 + Math.sin(y / 1.7) * 0.8 : 0;
      const half = (y < 36 ? 27.5 * Math.sqrt(Math.max(0, 1 - ((36 - y) / 29) ** 2)) : 27.5 + (H === "wavy" ? 3 : 0.5) + wave - (y > end - 8 ? (y - end + 8) * 0.9 : 0));
      for (let x = Math.ceil(CX - half); x <= Math.floor(CX + half) - 1; x++) put(x, y);
    }
  }
  if (H === "bob") for (let y = 8; y <= 70; y++) { const half = y < 36 ? 27 * Math.sqrt(Math.max(0, 1 - ((36 - y) / 28.5) ** 2)) : 27 + Math.sin((y - 36) / 34 * Math.PI) * 2 - (y > 62 ? (y - 62) * 1.1 : 0); for (let x = Math.ceil(CX - half); x <= Math.floor(CX + half) - 1; x++) put(x, y); }
  if (H === "bun") { for (let y = 0; y <= 14; y++) for (let x = 38; x <= 57; x++) if (((x + 0.5 - CX) / 9.5) ** 2 + ((y + 0.5 - 7) / 7) ** 2 <= 1) c.set(x, y, "hair", ball(x, y, CX, 7, 9.5, 7)); }
  if (H === "curly") for (let i = 0; i < 20; i++) { const a = Math.PI + (i / 19) * Math.PI * 1.0, bx = CX + Math.cos(a) * 24, by = 30 + Math.sin(a) * 22; for (let y = Math.floor(by - 6); y <= by + 6; y++) for (let x = Math.floor(bx - 6); x <= bx + 6; x++) if ((x + 0.5 - bx) ** 2 + (y + 0.5 - by) ** 2 <= 30) c.set(x, y, "hair", ball(x, y, bx, by, 6, 6)); }
}

function drawFace(c, s) {
  // ears first, half hidden behind the cheeks
  for (const side of [-1, 1]) for (let y = 37; y <= 52; y++) for (let k = 0; k < 5; k++) {
    const x = Math.round(CX + side * (20 + k) - (side > 0 ? 1 : 0));
    if (((k - 1.2) / 3.4) ** 2 + ((y - 44.5) / 7.5) ** 2 <= 1) c.set(x, y, "skin", side < 0 ? (k > 2 ? 1 : 3) : 4 - (k > 3 ? 1 : 0));
  }
  for (let y = 13; y <= 71; y++) for (let x = 20; x < 76; x++) if (inFace(x, y, s)) c.set(x, y, "skin", ball(x, y, CX, 42, 26, 36, 0.04));
  const sh = (x, y, d = 1) => c.shade(x, y, d, ["skin"]);
  // brow ridge and eye sockets
  for (const ex of [38, 57]) for (let y = 38; y <= 41; y++) for (let x = ex - 7; x <= ex + 6; x++) sh(x, y, y < 40 ? 1 : 0);
  for (let y = 38; y <= 46; y++) for (let x = 46; x <= 49; x++) sh(x, y, 0);
  for (let y = 39; y <= 44; y++) { sh(44, y); sh(45, y); sh(51, y); sh(52, y, y < 42 ? 2 : 1); }
  // nose: lit bridge, shadowed right flank, round tip
  for (let y = 42; y <= 54; y++) { sh(47, y, -1); if (y > 46) sh(46, y, -1); sh(50, y, 1); if (y > 47) sh(51, y, 1); if (y > 50) sh(52, y, 1); }
  for (const [x, y] of [[45, 53], [46, 53], [45, 54], [46, 54], [47, 54]]) sh(x, y, -1);
  for (let x = 44; x <= 52; x++) sh(x, 57, x > 47 ? 2 : 1);
  for (let x = 46; x <= 51; x++) sh(x, 58, 1);
  // cheekbone and jaw: a hard shadow plane down the right side, a softer hollow on the left
  if (s.jaw === "square") for (let y = 50; y <= 64; y++) { const h = faceHalf(y, s); for (let k = 0; k < 4 - Math.abs(y - 57) * 0.25; k++) sh(Math.round(CX + h - 5 - k - (y - 50) * 0.35), y, 1); }
  // under the lower lip, and the chin's highlight
  for (let x = 44; x <= 52; x++) sh(x, 66, 1);
  for (let x = 45; x <= 48; x++) { sh(x, 68, -1); }
  // forehead shine
  for (let y = 20; y <= 24; y++) for (let x = 36; x <= 43; x++) if (((x - 39.5) / 4) ** 2 + ((y - 22) / 2.6) ** 2 <= 1) sh(x, y, -1);
  if (s.age >= 1) { for (let y = 47; y <= 49; y++) { sh(33 + (y - 47), y); sh(62 - (y - 47), y); } for (let y = 55; y <= 60; y++) { sh(40 - Math.round((y - 55) * 0.4), y); sh(55 + Math.round((y - 55) * 0.4), y); } }
  if (s.age >= 2) { for (const y of [25, 29]) for (let x = 38; x <= 58; x++) if (x % 9 !== 0) sh(x, y + (x > 52 ? 1 : 0)); for (let y = 60; y <= 66; y++) { sh(36, y); sh(59, y); } sh(34, 44); sh(33, 45); sh(62, 44); sh(63, 45); }
}

function drawBeard(c, s) {
  const B = s.beard;
  if (B === "none") return;
  const mouthBox = (x, y) => x >= 42 && x <= 54 && y >= 60 && y <= 65;
  const zone = (x, y) => {
    const dx = Math.abs(x + 0.5 - CX), h = faceHalf(y, s);
    if (h < 0) return false;
    const stache = y >= 57 && y <= 60 && dx <= 9 + (y - 57);
    const cheeks = y >= 44 && dx >= h - 3.5 - Math.max(0, y - 50) * 0.75;
    return (stache || cheeks || y >= 63) && !mouthBox(x, y);
  };
  if (B === "full") {
    for (let y = 44; y <= 80; y++) for (let x = 20; x < 76; x++) {
      const below = y > 60 && ((x + 0.5 - CX) / (s.jaw === "square" ? 19 : 16)) ** 2 + ((y - 64) / 15) ** 2 <= 1 && y >= 64;
      if ((c.get(x, y) === "skin" && zone(x, y) && inFace(x, y, s)) || below) c.set(x, y, "beard", Math.min(4, ball(x, y, CX, 58, 24, 26) + (y > 70 ? 1 : 0)));
    }
    for (let y = 46; y <= 78; y++) for (let x = 24; x < 72; x++) if (c.get(x, y) === "beard" && (x * 5 + y * 3) % 13 === 0) c.shade(x, y, -1);
  }
  if (B === "goatee") {
    for (let y = 57; y <= 74; y++) for (let x = 36; x < 60; x++) {
      const dx = Math.abs(x + 0.5 - CX);
      const st = y >= 57 && y <= 59 && dx <= 8, sides = y >= 60 && y <= 66 && dx >= 7 && dx <= 9.5, chin = y >= 64 && (dx / 9.5) ** 2 + ((y - 66) / 7.5) ** 2 <= 1;
      if ((st || sides || chin) && !mouthBox(x, y) && (c.get(x, y) === "skin" || y > 68)) c.set(x, y, "beard", Math.min(4, ball(x, y, CX, 62, 14, 14)));
    }
  }
  if (B === "stubble") for (let y = 44; y <= 71; y++) for (let x = 20; x < 76; x++) if (c.get(x, y) === "skin" && zone(x, y) && inFace(x, y, s)) c.set(x, y, (x + y) % 2 ? "stubble" : "stubble2", c.toneAt(x, y));
}

function drawHair(c, s) {
  const H = s.hair;
  if (H === "bald") { for (let y = 15; y <= 21; y++) for (let x = 33; x <= 43; x++) if (((x - 38) / 5.5) ** 2 + ((y - 18) / 3) ** 2 <= 1) c.shade(x, y, -1, ["skin"]); return; }
  const hair = (x, y, t) => c.set(x, y, "hair", Math.max(1, Math.min(4, (t ?? ball(x, y, CX, 34, 30, 30)) + (t === undefined ? 1 : 0))));
  const dome = (x, y, rx, ry, cy = 35) => ((x + 0.5 - CX) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
  if (H === "receding") {
    // thin on top, full at the sides
    for (let y = 22; y <= 50; y++) for (const side of [-1, 1]) for (let k = -4; k < 9; k++) {
      const x = Math.round(CX + side * (19 + k) - (side > 0 ? 1 : 0));
      const puff = 5.5 * Math.sin(((y - 22) / 28) * Math.PI) + 1.5;
      if (k <= puff && k >= -3 + Math.abs(y - 34) * 0.16) hair(x, y, ball(x, y, CX + side * 22, 36, 9, 16));
    }
    if (s.age < 2) for (let y = 13; y <= 18; y++) for (let x = 30; x < 66; x++) if (inFace(x, y, s) && y < 15.5 + Math.abs(x - CX) * 0.12 + ((x * 7) % 5 === 0 ? 2 : 0)) hair(x, y, 2 + (x > 52 ? 1 : 0));
    return;
  }
  const sides = (to, inset = 2) => { for (let y = 26; y <= to; y++) for (const side of [-1, 1]) for (let k = -inset; k <= 2; k++) { const h = faceHalf(y, s); const x = Math.round(CX + side * (h + k) - (side > 0 ? 1 : 0)); if (k <= 2 - (y > to - 4 ? (y - to + 4) : 0)) hair(x, y); } };
  if (H === "buzz") {
    for (let y = 10; y <= 30; y++) for (let x = 22; x < 74; x++) { const line = 24 + ((x - CX) / 13) ** 2 * 1.6 + (Math.abs(x - CX) > 15 ? 5 : 0); if (dome(x, y, 22.6, 24.6) && y < line) c.set(x, y, (x + y) % 2 ? "hair" : "hair2", ball(x, y, CX, 34, 26, 28)); }
    sides(40, 1);
    return;
  }
  if (H === "short" || H === "spiky" || H === "curly") {
    const vol = H === "spiky" ? 25.5 : 24.5;
    for (let y = 6; y <= 34; y++) for (let x = 20; x < 76; x++) {
      const dx = x + 0.5 - CX;
      const line = 25 + (dx / 12) ** 2 * 1.5 - (Math.abs(dx) < 10 ? 1 : 0) + ((x * 3) % 7 < 2 ? 1 : 0) + (Math.abs(dx) > 16 ? 6 : 0);
      if (dome(x, y, vol, 27.5, 36) && y < line) hair(x, y);
    }
    sides(H === "spiky" ? 40 : 43);
    if (H === "spiky") for (const [tx, ty, w, lean] of [[26, 9, 5, -0.5], [33, 3, 5, -0.3], [41, 0, 5, -0.15], [49, 0, 6, 0.05], [57, 1, 5, 0.25], [64, 5, 5, 0.4], [70, 11, 4, 0.6]])
      for (let y = ty; y <= 20; y++) { const half = ((y - ty) / (20 - ty)) * w + 0.6, cx = tx - lean * (20 - y); for (let x = Math.floor(cx - half); x <= cx + half; x++) hair(x, y, ball(x, y, cx - 1, 14, w + 2, 16)); }
    if (H === "curly") for (let y = 8; y <= 30; y++) for (let x = 22; x < 74; x++) if (c.get(x, y) === "hair" && ((x >> 2) + (y >> 2)) % 2 === 0 && (x % 4 < 2) === (y % 4 < 2)) c.shade(x, y, 1);
    return;
  }
  if (H === "sidepart") {
    // swept up and over from a part on the right, with some height at the front
    for (let y = 4; y <= 36; y++) for (let x = 19; x < 77; x++) {
      const dx = x + 0.5 - CX;
      const line = x < 60 ? 22.5 + (60 - x) * 0.22 + (x < 31 ? (31 - x) * 1.2 : 0) : 25 + (x - 60) * 0.9;
      if (dome(x - (y < 14 ? 1 : 0), y, 25.5, 29.5, 36) && y < line) hair(x, y);
    }
    sides(42);
    for (let i = 0; i < 10; i++) c.shade(60 - Math.round(i * 0.2), 13 + i, 1, ["hair"]);
    return;
  }
  // long, wavy, bob, bun: a center part with curtains down both sides of the face
  for (let y = 7; y <= 34; y++) for (let x = 19; x < 77; x++) {
    const dx = Math.abs(x + 0.5 - CX);
    const line = 19 + dx * 0.62 + (dx > 15 ? (dx - 15) * 2.2 : 0);
    if (dome(x, y, 25.5, 28.5, 36) && y < line) hair(x, y);
  }
  for (let y = 15; y <= 22; y++) c.shade(CX, y, 2, ["hair"]);
  const to = H === "bob" ? 66 : H === "bun" ? 40 : 90;
  for (let y = 24; y <= to; y++) for (const side of [-1, 1]) {
    const h = faceHalf(Math.min(y, 60), s);
    const wave = H === "wavy" ? Math.sin(y / 3.4 + side) * 1.6 : 0;
    const inner = y < 60 ? h - 4.5 + (y - 24) * 0.035 + wave * 0.5 : h - 3 + (y - 60) * 0.25;
    const outer = H === "bun" ? h + 1.5 : 30;
    for (let k = inner; k <= outer; k++) { const x = Math.round(CX + side * k - (side > 0 ? 1 : 0)); if (H === "bun" || c.get(x, y) === "hair" || c.get(x, y) === "skin" || c.get(x, y) === "outfit" || k < h + 2) { if (c.get(x, y) !== null || k < h + 2) hair(x, y, Math.min(4, ball(x, y, CX, 40, 36, 60) + (side > 0 ? 1 : 0))); } }
  }
}

/** Shine and strands, applied to whatever hair is on the canvas. */
function glossHair(c, s) {
  const long = ["long", "wavy", "bob", "bun"].includes(s.hair);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (c.get(x, y) !== "hair") continue;
    const r = Math.hypot((x + 0.5 - CX) / 26, (y + 0.5 - 37) / 27);
    // a jagged band of light across the crown on the lit side
    if (y < 30 && x < 56 && x > 26 && r > 0.7 + ((x * 5) % 7 < 3 ? 0.025 : 0) && r < 0.79 - ((x * 3) % 5 < 2 ? 0.03 : 0)) c.shade(x, y, -2);
    else if (long && x < CX && y > 40 && y < 84 && (x + Math.round(Math.sin(y / 5) * 1.5)) % 6 === 0) c.shade(x, y, -1);
    else if (long && y > 30 && (x + Math.round(Math.sin(y / 4) * 1.2)) % 5 === 2) c.shade(x, y, 1);
    else if (!long && y > 8 && (x * 2 + y) % 9 === 0 && x > CX) c.shade(x, y, 1);
  }
}

function drawHat(c, s) {
  if (s.hat !== "cap") return;
  for (let y = 0; y < 24; y++) for (let x = 0; x < N; x++) if (c.get(x, y) === "hair" && Math.abs(x - CX) < 23) c.clear(x, y);
  // crown
  for (let y = 4; y <= 27; y++) for (let x = 20; x < 76; x++) if (y >= 7 && ((x + 0.5 - CX) / 24.5) ** 2 + ((y + 0.5 - 28) / 21) ** 4 <= 1) c.set(x, y, "hat", ball(x, y, CX, 26, 27, 24));
  for (let y = 6; y <= 27; y++) { c.shade(CX - 9 - Math.round((27 - y) * 0.12), y, 1, ["hat"]); c.shade(CX + 8 + Math.round((27 - y) * 0.12), y, 1, ["hat"]); }
  for (let x = CX - 2; x <= CX + 1; x++) c.set(x, 6, "hat", 3);
  // logo patch
  for (let y = 14; y <= 21; y++) for (let x = CX - 7; x <= CX + 6; x++) c.set(x, y, "logo", y === 14 || x === CX - 7 ? 1 : y === 21 || x === CX + 6 ? 3 : 2);
  // the bill, curving down toward the viewer, and the shadow it throws over the brow
  for (let y = 26; y <= 34; y++) for (let x = 14; x < 82; x++) {
    const dx = x + 0.5 - CX, topY = 26 + (dx / 30) ** 2 * 3, botY = 33.5 - (dx / 30) ** 2 * 4.5;
    if (Math.abs(dx) <= 31 && y >= topY && y <= botY) c.set(x, y, "brim", y <= topY + 1.5 ? (dx < 4 ? 1 : 2) : y >= botY - 1 ? 4 : dx > 10 ? 4 : 3);
  }
  for (let y = 33; y <= 39; y++) for (let x = 24; x < 72; x++) c.shade(x, y, y < 37 ? 2 : 1, ["skin"]);
}

function features(c, s, shape) {
  const sk = ramp(SKIN[s.skin]);
  const dark = "#1a0c16";
  const fierce = s.brow === "fierce";
  const browC = mix(s.hair === "bald" || s.hair === "receding" ? s.beardColor : s.hairColor, "#0c0610", s.age >= 2 ? 0.05 : 0.35);
  const browHi = mix(browC, "#ffffff", 0.18);
  // brows: thick, and for fierce seats slanting down hard toward the nose
  for (const side of [-1, 1]) for (let i = 0; i < 14; i++) {
    const x = side < 0 ? 31 + i : 64 - i; // i runs from the temple to the nose
    const y0 = fierce ? 34 + i * 0.3 + (i < 3 ? (3 - i) * 0.7 : 0) : 35.2 - Math.sin((i / 13) * Math.PI) * 1.6 + (s.lashes ? -1 : 0);
    const th = s.lashes ? (i < 2 ? 1 : 2) : i < 2 ? 2 : fierce ? 3 : 2.6;
    for (let k = 0; k < th; k++) c.px(x, Math.round(y0) + k, k === 0 && side < 0 && i > 2 ? browHi : browC);
  }
  if (fierce) { for (let y = 37; y <= 41; y++) { c.px(46, y, sk[3]); c.px(49, y, sk[4]); } } // the frown crease
  // eyes
  for (const [ex, side] of [[38, -1], [57, 1]]) {
    const x0 = ex - 5, x1 = ex + 5;
    if (shape === "blink") {
      for (let x = x0; x <= x1; x++) { const e = Math.min(x - x0, x1 - x); c.px(x, 44 - (e < 2 ? 1 : 0), dark); c.px(x, 45, sk[3]); }
      for (let x = x0 + 1; x < x1; x++) { c.px(x, 40, sk[3]); }
      if (s.lashes) { c.px(side < 0 ? x0 - 1 : x1 + 1, 44, dark); c.px(side < 0 ? x0 - 2 : x1 + 2, 43, dark); }
      continue;
    }
    for (let x = x0; x <= x1; x++) {
      const e = Math.min(x - x0, x1 - x);
      c.px(x, 40 + (e < 2 ? 1 : 0), dark); // upper lid, heavy
      if (e >= 1) c.px(x, 41 + (e < 2 ? 1 : 0), e < 2 ? "#e6dcd2" : dark);
      for (let y = 42; y <= 44; y++) if (e >= 1 + (y === 44 ? 1 : 0)) c.px(x, y, y === 42 ? "#e9e1d8" : "#ffffff");
      if (e >= 2) c.px(x, 45, sk[3]);
    }
    if (fierce) for (let x = x0 + 1; x < x1; x++) c.px(x, 41, dark); // the lid sits low: a glare
    // iris and pupil, looking straight out
    for (let y = 41; y <= 44; y++) for (let x = ex - 2; x <= ex + 2; x++) {
      const corner = (x === ex - 2 || x === ex + 2) && y === 44;
      if (!corner && !(fierce && y === 41)) c.px(x, y, Math.abs(x - ex) <= 1 && y >= 42 && y <= 43 ? dark : y === 41 ? mix(s.eyes, "#000000", 0.45) : s.eyes);
    }
    c.px(ex - 1, 42, "#ffffff");
    if (s.lashes) { c.px(side < 0 ? x0 - 1 : x1 + 1, 40, dark); c.px(side < 0 ? x0 - 2 : x1 + 2, 39, dark); for (let x = x0 + 2; x < x1 - 1; x++) c.px(x, 39, mix(sk[3], "#5a2a5a", 0.4)); }
  }
  // nostrils
  c.px(44, 56, sk[4]); c.px(45, 56, dark); c.px(50, 56, dark); c.px(51, 56, dark); c.px(52, 55, sk[4]);
  // mouth
  const lip = isHex(s.lips) ? s.lips : mix(SKIN[s.skin], "#8e2f3c", 0.42);
  const lipD = mix(lip, "#2a0a1a", 0.45), lipL = mix(lip, "#ffe0d0", 0.35);
  const teeth = "#fbf6ea", teethS = "#cfc4c8", inside = "#4a0f20", tongue = "#c2485c";
  if (shape === "open") {
    for (let y = 59; y <= 67; y++) for (let x = 41; x <= 55; x++) {
      const dx = Math.abs(x + 0.5 - CX), e = ((dx / 7.6) ** 2 + ((y - 63) / 4.6) ** 2);
      if (e > 1) continue;
      c.px(x, y, e > 0.72 ? (y < 63 ? lipD : lip) : y <= 61 ? (x > 51 ? teethS : teeth) : y >= 65 ? tongue : inside);
    }
    for (let x = 44; x <= 51; x++) c.px(x, 68, sk[3]);
    for (let x = 45; x <= 50; x++) c.px(x, 67, lipL);
  } else if (shape === "mid") {
    for (let y = 60; y <= 65; y++) for (let x = 43; x <= 53; x++) {
      const dx = Math.abs(x + 0.5 - CX), e = ((dx / 5.6) ** 2 + ((y - 62.5) / 3) ** 2);
      if (e > 1) continue;
      c.px(x, y, e > 0.6 ? (y < 62 ? lipD : lip) : y === 61 ? teeth : inside);
    }
    for (let x = 45; x <= 50; x++) c.px(x, 66, lipL);
  } else if (s.grin) {
    for (let x = 41; x <= 55; x++) {
      const dx = Math.abs(x + 0.5 - CX), up = dx > 5.5 ? 1 : 0;
      c.px(x, 60 - up, lipD);
      if (dx < 6.5) { c.px(x, 61 - up, x > 51 ? teethS : teeth); c.px(x, 62 - up, dx < 5 ? teeth : lipD); c.px(x, 63 - up, dx < 5 ? lipD : null); }
      if (dx < 4.5) { c.px(x, 64, lip); c.px(x, 65, lipL); }
    }
    for (let x = 43; x <= 53; x += 2) c.px(x, 62 - (Math.abs(x + 0.5 - CX) > 5.5 ? 1 : 0), teethS);
    c.px(40, 58, sk[3]); c.px(56, 58, sk[4]); c.px(39, 59, sk[3]); c.px(57, 59, sk[4]);
  } else {
    // closed and set: a hard line, a shadowed upper lip, a lit lower lip
    for (let x = 42; x <= 54; x++) {
      const dx = Math.abs(x + 0.5 - CX);
      c.px(x, 62 + (dx > 5 && !s.lashes ? 1 : 0) - (dx > 5 && s.lashes ? 1 : 0), dark);
      if (dx < 5.5) c.px(x, 61, dx < 1 ? lip : lipD);
      if (dx < 4.5 && isHex(s.lips)) c.px(x, 60, lipD);
      if (dx < 5) c.px(x, 63, lip);
      if (dx < 4) c.px(x, 64, dx < 2.5 && x < CX + 1 ? lipL : lip);
    }
  }
  // glasses
  if (s.glasses && s.glasses !== "none") {
    const thick = s.glasses === "thick", round = s.glasses === "round";
    const fc = thick ? "#0e0c12" : round ? "#b08a3c" : "#23232e", fh = thick ? "#3a3644" : round ? "#f0d27a" : "#5a5a70";
    for (const ex of [38, 57]) {
      const x0 = ex - 8, x1 = ex + 8, y0 = 36, y1 = 48, w = thick ? 2 : 1;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const cut = round ? (((x - ex) / 8.5) ** 2 + ((y - 42) / 6.5) ** 2 > 1) : ((x === x0 || x === x1) && (y === y0 || y === y1));
        if (cut) continue;
        const inner = round ? (((x - ex) / (8.5 - w - 0.4)) ** 2 + ((y - 42) / (6.5 - w - 0.4)) ** 2 <= 1) : (x >= x0 + w && x <= x1 - w && y >= y0 + w && y <= y1 - w);
        if (!inner) c.px(x, y, y <= y0 + w - 1 || (round && y < 39) ? fh : fc);
        else if ((x - y === ex - 46 || x - y === ex - 44) && y < 43 && x < ex + 2) c.px(x, y, "#dff3ff"); // glare
      }
    }
    for (let x = 47; x <= 48; x++) for (let k = 0; k < (thick ? 2 : 1); k++) c.px(x, 40 + k, fc);
    for (let k = 0; k < 4; k++) { c.px(29 - k, 40, fc); c.px(66 + k, 40, fc); if (thick) { c.px(29 - k, 41, fc); c.px(66 + k, 41, fc); } }
  }
  if (isHex(s.earrings)) for (const x of [26, 68]) { c.px(x, 52, s.earrings); c.px(x, 53, s.earrings); c.px(x + 1, 53, mix(s.earrings, "#ffffff", 0.5)); c.px(x, 54, mix(s.earrings, "#000000", 0.35)); c.px(x + 1, 54, mix(s.earrings, "#000000", 0.35)); c.px(x + 1, 52, mix(s.earrings, "#ffffff", 0.5)); }
  if (s.necklace) for (let x = CX - 10; x <= CX + 9; x++) { const y = 80 + Math.round(5 * (1 - ((x + 0.5 - CX) / 10.5) ** 2)); if (c.get(x, y) === "skin") c.px(x, y, (x + y) % 2 ? "#f6d25a" : "#c8962a"); }
}

function palette(s) {
  const skin = SKIN[s.skin];
  const stub = mix(skin, s.beardColor, 0.4);
  return {
    skin: ramp(skin), hair: hairRamp(s.hairColor), hair2: hairRamp(mix(s.hairColor, skin, 0.3)),
    beard: hairRamp(s.beardColor), stubble: ramp(stub), stubble2: ramp(mix(skin, s.beardColor, 0.18)),
    outfit: ramp(s.outfitColor), trim: ramp(mix(s.outfitColor, "#0a0612", 0.3)), lapel: ramp(mix(s.outfitColor, "#0a0612", 0.2)),
    shirt: ramp(s.shirtColor), tie: ramp(s.tieColor), button: ramp("#e9e4da"), string: ramp("#e9e4da"),
    hat: ramp(s.hatColor), brim: ramp(mix(s.hatColor, "#000000", 0.15)), logo: ramp(isHex(s.logoColor) ? s.logoColor : "#e9e4da"),
  };
}

/** Render one frame. Returns RGBA bytes, SIZE x SIZE. */
export function renderSprite(spec, shape = "base", seat = {}) {
  const s = fullSpec(spec, seat);
  const c = canvas();
  drawBackHair(c, s);
  drawNeckAndBody(c, s);
  drawFace(c, s);
  drawBeard(c, s);
  drawHair(c, s);
  glossHair(c, s);
  drawHat(c, s);

  const pal = palette(s);
  const out = new Array(N * N).fill(null);
  for (let i = 0; i < N * N; i++) if (c.mat[i]) out[i] = (pal[c.mat[i]] || ramp("#ff00ff"))[c.tone[i]];
  // contour lines inside the figure: jaw over neck, hair over skin, cloth over skin
  const deep = (m) => (pal[m] || pal.skin)[4];
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const m = c.get(x, y); if (!m) continue;
    const up = c.get(x, y - 1), lf = c.get(x - 1, y), rt = c.get(x + 1, y);
    const isSkin = (k) => k === "skin" || k === "stubble" || k === "stubble2";
    if (isSkin(m) && y > 56 && y < 76 && isSkin(up) && inFace(x, y - 1, s) && !inFace(x, y, s)) out[y * N + x] = mix(deep("skin"), OUTLINE, 0.45);
    else if (isSkin(m) && y > 40 && y < 72 && !inFace(x, y, s) && (inFace(x - 1, y, s) || inFace(x + 1, y, s)) && Math.abs(x - CX) > 8 && Math.abs(x - CX) < 19) out[y * N + x] = mix(deep("skin"), OUTLINE, 0.45);
    else if (isSkin(m) && ((up && !isSkin(up) && up !== "beard") || (rt === "hair" && x > CX))) out[y * N + x] = (pal[m] || pal.skin)[Math.min(4, c.tone[y * N + x] + 1)];
    else if ((m === "outfit" || m === "trim" || m === "shirt" || m === "lapel") && (isSkin(up) || isSkin(lf) || isSkin(rt))) out[y * N + x] = mix(deep(m), OUTLINE, 0.5);
    else if (m === "hair" && (c.get(x, y + 1) === "outfit" || c.get(x, y + 1) === "trim") && y > 60) out[y * N + x] = mix(deep("hair"), OUTLINE, 0.4);
  }
  // a dark outline around the silhouette
  const filled = (x, y) => x >= 0 && y >= 0 && x < N && y < N && c.mat[y * N + x] !== null;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (filled(x, y)) { if (!filled(x - 1, y) || !filled(x + 1, y) || !filled(x, y - 1)) out[y * N + x] = mix(out[y * N + x], OUTLINE, 0.72); continue; }
    if (filled(x + 1, y) || filled(x - 1, y) || filled(x, y + 1) || filled(x, y - 1)) out[y * N + x] = OUTLINE;
  }
  features(c, s, shape);
  for (let i = 0; i < N * N; i++) if (c.top[i]) out[i] = c.top[i];

  const rgba = new Uint8ClampedArray(N * N * 4);
  out.forEach((col, i) => { if (!col) return; const [r, g, b] = hex(col); rgba.set([r, g, b, 255], i * 4); });
  return rgba;
}

/** Browser only: a frame as a PNG data URL (used when a seat has no PNG frames yet). */
export function spriteDataUrl(spec, shape, seat) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = SIZE;
  cv.getContext("2d").putImageData(new ImageData(renderSprite(spec, shape, seat), SIZE, SIZE), 0, 0);
  return cv.toDataURL("image/png");
}

// ---------------------------------------------------------------- the Roast Room flame (logo, Chair avatar, favicon)
const FLAME = [
  "......o.........",
  ".....oyo........",
  ".....oyo....o...",
  "....oyyro..oyo..",
  "....oyrro.oyro..",
  "...oyrrrooyrro..",
  "..oyyrrrryrrro..",
  "..oyrrdrrrrrro..",
  ".oyrrdwdrrdrrro.",
  ".oyrddwwddwdrro.",
  ".oyrdwwwwwwdrro.",
  ".oyrdwwyywwdrro.",
  "..oyrdwyywdrro..",
  "..oorddwwddroo..",
  "....oorrrroo....",
  "......oooo......",
];
const FLAME_COLORS = { o: OUTLINE, y: "#ffd34d", r: "#f2602b", d: "#c0262b", w: "#fff1b8" };
export const FLAME_SIZE = 16;
/** The flame emblem as RGBA bytes, 16x16. */
export function renderFlame() {
  const rgba = new Uint8ClampedArray(16 * 16 * 4);
  FLAME.forEach((row, y) => [...row].forEach((ch, x) => { const c = FLAME_COLORS[ch]; if (c) rgba.set([...hex(c), 255], (y * 16 + x) * 4); }));
  return rgba;
}
