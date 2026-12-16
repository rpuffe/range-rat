// The Rat Shack's one sign atlas: where each painted thing lives on the 2048 × 2048 canvas. Pure (no DOM): the set
// (shack/set.js) maps quads to these rectangles, the painter (shack/signs.js) fills them. [x, y, w, h] in pixels.
export const ATLAS_SIZE = 2048;
const lockers = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`locker${i}`, [i * 176, 512, 176, 448]]));
const photos = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`photo${i}`, [i * 256, 960, 256, 208]]));
const shelves = Object.fromEntries(Array.from({ length: 4 }, (_, i) => [`shelf${i}`, [0, 1168 + i * 72, 1280, 72]]));
const tvs = Object.fromEntries(Array.from({ length: 3 }, (_, i) => [`tv${i}`, [768 + i * 256, 320, 256, 144]]));
export const ATLAS = Object.freeze({
  board: [0, 0, 768, 512], view: [768, 0, 832, 320], ...tvs,
  bath: [1600, 0, 256, 256], poster: [1856, 0, 192, 256], darts: [1600, 256, 256, 256], incident: [1856, 256, 192, 256],
  ...lockers, fridge: [1056, 512, 224, 448], vend: [1280, 512, 224, 448], floors: [1504, 512, 256, 224], walls: [1504, 736, 256, 224],
  arcade: [1760, 512, 160, 224], site: [1760, 736, 288, 160],
  ...photos, neon1: [1536, 960, 512, 128], neon2: [1536, 1088, 512, 128], neon3: [1536, 1216, 256, 96],
  ...shelves, score: [1280, 1456, 384, 256], door: [1792, 1216, 256, 96],
});
export const TV_STEP = 256 / ATLAS_SIZE;   // one channel along, in UV
// A rectangle's UV corners: { u0, v0, u1, v1 } with v up (the canvas's y is down).
export function uvOf(key, inset = 0.5) {
  const [x, y, w, h] = ATLAS[key];
  return { u0: (x + inset) / ATLAS_SIZE, u1: (x + w - inset) / ATLAS_SIZE, v0: 1 - (y + h - inset) / ATLAS_SIZE, v1: 1 - (y + inset) / ATLAS_SIZE };
}
