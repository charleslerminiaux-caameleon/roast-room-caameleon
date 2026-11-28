// The Roast Room flame: logo, the Chair's avatar, the neon sign and the favicon. Runs in the
// browser and in Node (app/scripts/sprites.mjs writes the brand PNGs).
const OUTLINE = "#120a1a";
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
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
