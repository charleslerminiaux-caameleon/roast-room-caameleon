// Roast Room pixel portraits: a 64x64, 16-bit style bust drawn from a small trait spec.
// The same module runs in the browser (fallback for seats with no PNG yet) and in Node
// (app/scripts/sprites.mjs writes the PNG frames to app/public/portraits/).
//
// A spec lives on each seat in roster.json under "sprite":
//   { "skin": "light|fair|tan|olive|brown|deep",
//     "hair": "short|spiky|sidepart|buzz|bald|receding|long|wavy|bob|bun|curly", "hairColor": "#rrggbb",
//     "beard": "none|stubble|full|goatee", "beardColor": "#rrggbb" (defaults to hairColor),
//     "glasses": "none|square|round|thick", "hat": "none|cap", "hatColor": "#rrggbb",
//     "outfit": "suit|blazer|tee|hoodie|polo|shirt|turtleneck|top", "outfitColor": "#rrggbb",
//     "shirtColor": "#rrggbb", "tieColor": "#rrggbb" (suit only), "eyes": "#rrggbb",
//     "lips": "#rrggbb" (optional lip color), "lashes": true, "earrings": "#rrggbb", "age": 0..2, "grin": true }
// Every field is optional: a seat with no spec gets traits picked from its key and its color.

const GRID = 64; // drawing grid
export const SIZE = 48; // the frame is a 48x48 crop of it, head and shoulders
const CROP = { x: 8, y: 6 };
export const SHAPES = ["base", "open", "mid", "blink"];

const OUTLINE = "#160d1f";
const SKIN = {
  light: "#f2c9a5", fair: "#f6d7bf", tan: "#d9a273", olive: "#c48e62", brown: "#9a6440", deep: "#6b412a",
};
const HAIRS = ["short", "spiky", "sidepart", "buzz", "receding", "long", "wavy", "bob", "curly"];
const HAIR_COLORS = ["#2a1d17", "#4a3020", "#7a4e2a", "#c99a4c", "#8a8f99", "#1b1b22"];
const OUTFITS = ["tee", "hoodie", "blazer", "suit", "polo", "shirt", "turtleneck"];

// ---------------------------------------------------------------- color helpers
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
// A shade ramp: highlight, base, shadow. Shadows lean purple, highlights lean warm, like SNES palettes.
const ramp = (base) => [mix(base, "#fff4d6", 0.28), base, mix(base, "#2a1440", 0.38)];
const isHex = (s) => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);

function hash(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Fill in every trait a spec leaves out, picking from the seat key so a new seat is stable. */
export function fullSpec(spec = {}, seat = {}) {
  const h = hash(seat.key || seat.name || "seat");
  const pick = (arr, salt) => arr[(h >>> salt) % arr.length];
  const s = { ...spec };
  if (!SKIN[s.skin]) s.skin = pick(Object.keys(SKIN), 3);
  if (!s.hair) s.hair = pick(HAIRS, 7);
  if (!isHex(s.hairColor)) s.hairColor = pick(HAIR_COLORS, 11);
  if (!s.beard) s.beard = ["long", "wavy", "bob", "bun"].includes(s.hair) ? "none" : pick(["none", "none", "stubble", "full", "goatee"], 13);
  if (!isHex(s.beardColor)) s.beardColor = s.hairColor;
  if (!s.glasses) s.glasses = pick(["none", "none", "none", "square", "round"], 17);
  if (!s.hat) s.hat = "none";
  if (!isHex(s.hatColor)) s.hatColor = "#22222c";
  if (!s.outfit) s.outfit = pick(OUTFITS, 19);
  if (!isHex(s.outfitColor)) s.outfitColor = isHex(seat.color) ? mix(seat.color, "#1a1a2a", 0.35) : "#3b4a6b";
  if (!isHex(s.shirtColor)) s.shirtColor = "#e9ecf2";
  if (!isHex(s.tieColor)) s.tieColor = isHex(seat.color) ? seat.color : "#c0392b";
  if (!isHex(s.eyes)) s.eyes = "#3a2a22";
  s.age = Number(s.age) || 0;
  return s;
}

// ---------------------------------------------------------------- the drawing grid
// Each cell holds a material name; materials get a three-tone ramp. Features (eyes, mouth,
// glasses) go on a second layer of plain colors drawn after shading.
function grid() {
  const mat = new Array(GRID * GRID).fill(null);
  const top = new Array(GRID * GRID).fill(null);
  const ok = (x, y) => x >= 0 && y >= 0 && x < GRID && y < GRID;
  const g = {
    mat, top,
    get: (x, y) => (ok(x, y) ? mat[y * GRID + x] : null),
    set: (x, y, m) => { if (ok(x, y)) mat[y * GRID + x] = m; },
    px: (x, y, c) => { if (ok(x, y)) top[y * GRID + x] = c; },
    rect: (x0, y0, x1, y1, m, keep = () => true) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (keep(x, y)) g.set(x, y, m); },
    ell: (cx, cy, rx, ry, m, keep = () => true) => {
      for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
        for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1 && keep(x, y)) g.set(x, y, m);
        }
    },
    // only paint where something already is (keeps hair and beards inside the head)
    over: (x, y, m, on) => { if (on.includes(g.get(x, y))) g.set(x, y, m); },
  };
  return g;
}

const HEAD = { cx: 32, cy: 27.5, rx: 11.6, ry: 13.6 }; // the face spans x 21..42, y 14..40
const inHead = (x, y) => { const dx = (x + 0.5 - HEAD.cx) / HEAD.rx, dy = (y + 0.5 - HEAD.cy) / HEAD.ry; return dx * dx + dy * dy <= 1; };

// ---------------------------------------------------------------- layers
function drawBackHair(g, s) {
  if (["long", "wavy"].includes(s.hair)) {
    g.ell(32, 27, 15, 16, "hair");
    g.rect(17, 27, 46, 50, "hair");
    if (s.hair === "wavy") for (let y = 30; y <= 52; y++) { const w = Math.round(Math.sin(y / 2.2)); g.set(16 + w, y, "hair"); g.set(47 - w, y, "hair"); }
    for (let x = 17; x <= 46; x++) if ((x + (s.hair === "wavy" ? 1 : 0)) % 3 === 0) g.set(x, 51, "hair");
  }
  if (s.hair === "bob") { g.ell(32, 26, 15, 15, "hair"); g.rect(18, 26, 45, 39, "hair"); }
  if (s.hair === "curly") { g.ell(32, 23, 16, 13, "hair"); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; g.ell(32 + Math.cos(a) * 14, 23 + Math.sin(a) * 11, 3, 3, "hair", (x, y) => y < 32); } }
  if (s.hair === "bun") g.ell(32, 11, 5, 4, "hair");
}

function drawBody(g, s) {
  const o = s.outfit;
  // shoulders: a wide dome that runs off the bottom of the frame
  g.ell(32, 66, 30, 22, "outfit");
  // neck
  g.rect(27, 37, 36, 47, "neck");
  if (o === "turtleneck") g.rect(26, 42, 37, 49, "outfit");
  if (o === "hoodie") {
    g.ell(32, 47, 15, 5, "outfit2"); // hood rolled around the neck
    g.rect(27, 44, 36, 47, "neck");
    g.set(28, 52, "string"); g.set(28, 53, "string"); g.set(28, 54, "string"); g.set(35, 52, "string"); g.set(35, 53, "string"); g.set(35, 54, "string");
    g.ell(32, 64, 9, 4, "outfit2");
  }
  if (o === "tee" || o === "top") {
    // round collar
    for (let x = 26; x <= 37; x++) { const d = Math.abs(x - 31.5); g.set(x, 47 + Math.round(2 - d / 3), "outfit2"); }
  }
  if (o === "polo") { g.rect(28, 46, 35, 52, "outfit2"); g.rect(29, 46, 34, 49, "neck"); g.set(27, 46, "outfit2"); g.set(36, 46, "outfit2"); }
  if (["suit", "blazer", "shirt"].includes(o)) {
    // shirt V and collar points
    for (let y = 45; y <= 63; y++) { const w = Math.max(0, Math.round((y - 44) * 0.55)); for (let x = 32 - 1 - w; x <= 32 + w; x++) if (y < 56 || o === "shirt") g.set(x, y, "shirt"); }
    g.rect(27, 44, 36, 46, "shirt");
    g.rect(29, 37, 34, 45, "neck");
    for (let y = 44; y <= 47; y++) { g.set(26 + (y - 44), y, "shirt"); g.set(37 - (y - 44), y, "shirt"); }
    if (o === "shirt") { for (let y = 49; y <= 63; y += 4) g.set(32, y, "button"); g.set(27, 47, "outfit2"); g.set(36, 47, "outfit2"); }
  }
  if (o === "suit" || o === "blazer") {
    // lapels, open down the middle
    for (let y = 47; y <= 63; y++) {
      const w = Math.round((y - 46) * 0.6);
      for (let x = 32 - 4 - w; x <= 32 - 2 - w + 2; x++) if (y > 49 || x < 30) g.over(x, y, "outfit2", ["outfit"]);
      for (let x = 32 + 2 + w - 2; x <= 32 + 3 + w; x++) if (y > 49 || x > 33) g.over(x, y, "outfit2", ["outfit"]);
    }
    if (o === "suit") {
      g.rect(31, 46, 32, 47, "tie");
      for (let y = 48; y <= 60; y++) { const w = y < 58 ? Math.min(2, Math.floor((y - 46) / 3)) : 60 - y; g.rect(32 - w, y, 31 + w, y, "tie"); }
    }
  }
  if (o === "top") { g.rect(26, 45, 37, 47, "neck"); }
}

function drawHead(g, s) {
  g.ell(HEAD.cx, HEAD.cy, HEAD.rx, HEAD.ry, "skin");
  // a slightly squarer jaw
  g.rect(24, 34, 39, 37, "skin", inHead);
  for (let x = 23; x <= 40; x++) if (!inHead(x, 38) && x > 25 && x < 38) g.set(x, 38, "skin");
  // ears
  g.ell(20.2, 28.5, 2.2, 3.4, "skin");
  g.ell(43.8, 28.5, 2.2, 3.4, "skin");
}

function drawHair(g, s) {
  const H = s.hair;
  const cap = (yCut, sideTo = 24, drop = 0) => {
    g.ell(32, 24.5, 13.2, 12.2, "hair", (x, y) => y <= yCut || ((x <= 22 || x >= 41) && y <= sideTo));
    if (drop) for (let x = 22; x <= 41; x++) g.set(x, yCut + 1 + ((x * 7) % 3 === 0 ? 1 : 0) * drop, "hair");
  };
  if (H === "bald") return;
  if (H === "receding") {
    g.ell(32, 25, 13.2, 12, "hair", (x, y) => (x <= 22 || x >= 41) && y >= 17 && y <= 29);
    g.ell(32, 16, 4, 2, "hair", (x, y) => s.age < 2);
    return;
  }
  if (H === "buzz") { cap(18, 23); return; }
  if (H === "short") { cap(18, 25, 1); return; }
  if (H === "spiky") {
    cap(18, 24, 1);
    const tips = [[22, 12], [25, 9], [28, 8], [31, 7], [34, 8], [37, 9], [40, 12]];
    for (const [tx, ty] of tips) for (let y = ty; y <= 15; y++) { const w = Math.floor((y - ty) / 2); g.rect(tx - w, y, tx + w, y, "hair"); }
    return;
  }
  if (H === "sidepart") {
    cap(17, 25);
    for (let x = 21; x <= 36; x++) { const y = 18 + Math.max(0, Math.round((30 - x) / 4)); for (let yy = 17; yy <= y; yy++) g.set(x, yy, "hair"); }
    g.set(36, 16, "hairLine"); g.set(35, 15, "hairLine"); g.set(34, 14, "hairLine");
    return;
  }
  if (H === "curly") { cap(18, 26, 1); return; }
  if (["long", "wavy", "bob", "bun"].includes(H)) {
    // a middle part with curtains framing the face
    g.ell(32, 25, 13.2, 12.4, "hair", (x, y) => y <= 17 || x <= 23 - Math.max(0, y - 26) * 0.2 || x >= 40 + Math.max(0, y - 26) * 0.2);
    for (let y = 15; y <= 18; y++) g.set(32, y, "hairLine");
    if (H !== "bun") { g.rect(19, 24, 22, H === "bob" ? 38 : 46, "hair"); g.rect(41, 24, 44, H === "bob" ? 38 : 46, "hair"); }
  }
}

function drawBeard(g, s) {
  const B = s.beard;
  if (B === "none") return;
  const face = ["skin"];
  if (B === "full") {
    for (let y = 26; y <= 42; y++) for (let x = 19; x <= 45; x++) {
      const side = x <= 23 || x >= 40;
      if ((side && y >= 27) || y >= 33) g.over(x, y, "beard", face);
    }
    // chin fullness below the jaw
    g.ell(32, 39, 9, 4.6, "beard");
    g.ell(32, 33.5, 4.5, 1.4, "beard"); // mustache
  }
  if (B === "goatee") { g.ell(32, 38.5, 4, 3, "beard"); g.rect(29, 33, 35, 33, "beard"); }
  if (B === "stubble") {
    for (let y = 31; y <= 41; y++) for (let x = 21; x <= 43; x++) if ((x + y) % 2 === 0 && (y >= 34 || x <= 24 || x >= 39)) g.over(x, y, "stubble", face);
  }
}

function drawHat(g, s) {
  if (s.hat !== "cap") return;
  g.ell(32, 21, 13.5, 9.5, "hat", (x, y) => y <= 20);
  g.rect(19, 19, 45, 20, "hat2"); // band
  g.rect(22, 21, 42, 22, "brim"); // bill seen from the front
  g.ell(32, 12.3, 1.4, 1, "hat2");
  g.rect(29, 15, 35, 17, "logo");
}

function features(g, s, shape) {
  const dark = "#2a1620";
  const lip = isHex(s.lips) ? s.lips : mix(SKIN[s.skin], "#8a2a3a", 0.55);
  const browC = mix(s.beardColor || s.hairColor, "#120a10", 0.2);
  // brows
  const browY = 24;
  for (const [x0, x1] of [[24, 28], [35, 39]]) for (let x = x0; x <= x1; x++) g.px(x, browY + ((x === x0 && x0 < 30) || (x === x1 && x1 > 34) ? 1 : 0), browC);
  // eyes
  const eyeY = 27;
  if (shape === "blink") {
    for (const x0 of [25, 35]) { for (let x = x0; x <= x0 + 3; x++) g.px(x, eyeY + 1, dark); g.px(x0 - 1, eyeY, dark); g.px(x0 + 4, eyeY, dark); }
  } else {
    for (const x0 of [25, 35]) {
      for (let x = x0; x <= x0 + 3; x++) { g.px(x, eyeY, "#fdfbf7"); g.px(x, eyeY + 1, "#fdfbf7"); g.px(x, eyeY - 1, dark); }
      g.px(x0 + 1, eyeY, "#ffffff"); g.px(x0 + 2, eyeY, dark); g.px(x0 + 1, eyeY + 1, s.eyes); g.px(x0 + 2, eyeY + 1, dark);
      if (s.lashes) { g.px(x0 - 1, eyeY - 2, dark); g.px(x0 + 4, eyeY - 2, dark); }
    }
  }
  // nose
  const sk = ramp(SKIN[s.skin]);
  g.px(32, 29, sk[2]); g.px(32, 30, sk[2]); g.px(31, 31, sk[2]); g.px(30, 31, sk[0]); g.px(33, 31, sk[2]);
  // cheeks
  if (s.blush !== false) { g.px(24, 31, mix(sk[1], "#e0607a", 0.35)); g.px(39, 31, mix(sk[1], "#e0607a", 0.35)); }
  // wrinkles for older seats
  if (s.age >= 1) { g.px(22, 26, sk[2]); g.px(41, 26, sk[2]); g.px(27, 32, sk[2]); g.px(36, 32, sk[2]); }
  if (s.age >= 2) { for (let x = 29; x <= 34; x++) g.px(x, 20, sk[2]); for (let x = 30; x <= 33; x++) g.px(x, 22, sk[2]); g.px(26, 33, sk[2]); g.px(37, 33, sk[2]); }
  // mouth
  const my = 35;
  if (shape === "open") {
    for (let x = 29; x <= 34; x++) { g.px(x, my - 1, dark); g.px(x, my + 3, dark); }
    for (let y = my; y <= my + 2; y++) { g.px(28, y, dark); g.px(35, y, dark); for (let x = 29; x <= 34; x++) g.px(x, y, "#5a1626"); }
    for (let x = 29; x <= 34; x++) g.px(x, my, "#f4efe6");
    g.px(31, my + 2, "#d0566a"); g.px(32, my + 2, "#d0566a");
  } else if (shape === "mid") {
    g.px(31, my - 1, dark); g.px(32, my - 1, dark);
    g.px(30, my, dark); g.px(33, my, dark); g.px(31, my, "#5a1626"); g.px(32, my, "#5a1626");
    g.px(30, my + 1, dark); g.px(33, my + 1, dark); g.px(31, my + 1, "#5a1626"); g.px(32, my + 1, "#5a1626");
    g.px(31, my + 2, dark); g.px(32, my + 2, dark);
  } else if (s.grin) {
    for (let x = 29; x <= 34; x++) { g.px(x, my, dark); g.px(x, my + 1, "#f4efe6"); g.px(x, my + 2, dark); }
    g.px(28, my, dark); g.px(35, my, dark); g.px(28, my - 1, dark); g.px(35, my - 1, dark);
  } else {
    for (let x = 29; x <= 34; x++) g.px(x, my + 1, isHex(s.lips) ? lip : dark);
    g.px(28, my, isHex(s.lips) ? lip : dark); g.px(35, my, isHex(s.lips) ? lip : dark);
    if (isHex(s.lips)) { g.px(30, my + 2, mix(lip, "#000", 0.2)); g.px(31, my + 2, mix(lip, "#000", 0.2)); g.px(32, my + 2, mix(lip, "#000", 0.2)); g.px(33, my + 2, mix(lip, "#000", 0.2)); }
  }
  // glasses on top of the eyes
  if (s.glasses && s.glasses !== "none") {
    const fc = s.glasses === "thick" ? "#121016" : s.glasses === "round" ? "#8a6a3a" : "#2a2a36";
    const thick = s.glasses === "thick";
    for (const x0 of [22, 34]) {
      const x1 = x0 + 7;
      for (let x = x0; x <= x1; x++) { g.px(x, 25, fc); g.px(x, 30, fc); if (thick) g.px(x, 26, x === x0 || x === x1 ? fc : null); }
      for (let y = 25; y <= 30; y++) { g.px(x0, y, fc); g.px(x1, y, fc); }
      if (s.glasses === "round") { g.px(x0, 25, null); g.px(x1, 25, null); g.px(x0, 30, null); g.px(x1, 30, null); }
      g.px(x0 + 1, 26, "#cfe7ff");
    }
    g.px(30, 26, fc); g.px(31, 26, fc); g.px(32, 26, fc); g.px(33, 26, fc);
    g.px(21, 26, fc); g.px(42, 26, fc);
  }
  if (isHex(s.earrings)) { g.px(19, 32, s.earrings); g.px(44, 32, s.earrings); g.px(19, 33, mix(s.earrings, "#000", 0.3)); g.px(44, 33, mix(s.earrings, "#000", 0.3)); }
  if (s.necklace) { for (let x = 27; x <= 36; x++) g.px(x, 48 + (x > 29 && x < 34 ? 1 : 0), "#f1c84b"); }
}

// ---------------------------------------------------------------- shading and outline
const CASTERS = new Set(["hair", "hat", "hat2", "brim", "beard"]);
function palette(s) {
  const skin = SKIN[s.skin];
  return {
    skin: ramp(skin), neck: ramp(mix(skin, "#4a2440", 0.12)),
    hair: ramp(s.hairColor), hairLine: ramp(mix(s.hairColor, "#000", 0.35)),
    beard: ramp(s.beardColor), stubble: ramp(mix(skin, s.beardColor, 0.55)),
    outfit: ramp(s.outfitColor), outfit2: ramp(mix(s.outfitColor, "#000", 0.28)),
    shirt: ramp(s.shirtColor), tie: ramp(s.tieColor), button: ramp(mix(s.shirtColor, "#000", 0.3)),
    string: ramp("#e9e4da"),
    hat: ramp(s.hatColor), hat2: ramp(mix(s.hatColor, "#000", 0.3)), brim: ramp(mix(s.hatColor, "#000", 0.45)),
    logo: ramp(isHex(s.logoColor) ? s.logoColor : "#e9e4da"),
  };
}

/** Render one frame. Returns RGBA bytes, SIZE x SIZE. */
export function renderSprite(spec, shape = "base", seat = {}) {
  const s = fullSpec(spec, seat);
  const g = grid();
  drawBackHair(g, s);
  drawBody(g, s);
  drawHead(g, s);
  drawBeard(g, s);
  drawHair(g, s);
  drawHat(g, s);
  // the hat sits on top of the hair; nothing pokes out above a cap except long hair at the sides
  if (s.hat === "cap") for (let y = 0; y < 16; y++) for (let x = 0; x < GRID; x++) if (g.get(x, y) === "hair") g.set(x, y, null);

  const pal = palette(s);
  const out = new Array(GRID * GRID).fill(null);
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    const m = g.get(x, y); if (!m) continue;
    const r = pal[m] || ramp("#ff00ff");
    const same = (dx, dy) => g.get(x + dx, y + dy) === m;
    let tone = 1;
    const castAbove = CASTERS.has(g.get(x, y - 1)) && !CASTERS.has(m);
    if (!same(1, 0) || !same(0, 1) || (!same(2, 0) && x > 32) || castAbove || (m === "skin" && x >= 41)) tone = 2;
    else if ((g.get(x - 1, y) === null || g.get(x, y - 1) === null || (!same(-1, 0) && x < 30)) && y < 56) tone = 0;
    // hair and bald heads get a shine band
    if ((m === "hair" || (m === "skin" && s.hair === "bald")) && tone === 1 && y < 20 && x > 24 && x < 31 && (x + y) % 3 === 0) tone = 0;
    if (m === "skin" && s.hair === "bald" && y >= 15 && y <= 17 && x >= 26 && x <= 29) tone = 0;
    out[y * GRID + x] = r[tone];
  }
  // a dark outline around the silhouette, and between the head and the body
  const filled = (x, y) => x >= 0 && y >= 0 && x < GRID && y < GRID && out[y * GRID + x] !== null;
  const line = [];
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    if (filled(x, y)) continue;
    if (filled(x + 1, y) || filled(x - 1, y) || filled(x, y + 1) || filled(x, y - 1)) line.push(y * GRID + x);
  }
  for (const i of line) out[i] = OUTLINE;
  // inner contour: where hair, hat or beard meets skin, and the jaw over the neck
  for (let y = 1; y < GRID; y++) for (let x = 1; x < GRID - 1; x++) {
    const m = g.get(x, y), up = g.get(x, y - 1);
    if (m === "neck" && up === "skin" && y >= 36) out[y * GRID + x] = mix(SKIN[s.skin], "#2a1440", 0.55);
    if ((m === "outfit" || m === "outfit2") && (g.get(x, y - 1) === "hair") && y > 40) out[y * GRID + x] = mix(s.hairColor, "#000", 0.5);
  }
  features(g, s, shape);
  for (let i = 0; i < out.length; i++) if (g.top[i] !== null && g.top[i] !== undefined) out[i] = g.top[i];

  const rgba = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const c = out[(y + CROP.y) * GRID + x + CROP.x]; if (!c) continue;
    const [r, gg, b] = hex(c); rgba.set([r, gg, b, 255], (y * SIZE + x) * 4);
  }
  return rgba;
}

/** Browser only: a frame as a PNG data URL (used when a seat has no PNG frames yet). */
export function spriteDataUrl(spec, shape, seat, scale = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = SIZE * scale;
  const ctx = c.getContext("2d");
  const img = new ImageData(renderSprite(spec, shape, seat), SIZE, SIZE);
  if (scale === 1) ctx.putImageData(img, 0, 0);
  else { const t = document.createElement("canvas"); t.width = t.height = SIZE; t.getContext("2d").putImageData(img, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(t, 0, 0, SIZE * scale, SIZE * scale); }
  return c.toDataURL("image/png");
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
