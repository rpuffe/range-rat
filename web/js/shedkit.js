// The Mower Shed's dressing (Pocket Muni): a red board barn with a ribbed teal roof, its two door leaves folded back, a
// painted name board and the greenkeeper's tools. terrain.js bakes the plain walls, slab and lid this goes over, on
// wayfinding.js MOWER_SHED_BOX, and mower.js hangs the rattling roller door in the doorway: keep the doorway clear.
// One draw call, real bounds, nothing per frame, and no obstacle (the shed has never been one). Budgets are pinned in
// test/shedkit.test.mjs.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { sculpt } from './living/toykit.js';
import { MOWER_SHED_BOX } from './wayfinding.js';
import { TOY, poly, flat, lettering } from './toyparts.js';

const { CREAM, RED, RED_D, TEAL, TEAL_D, GOLD, STONE, DARK, GLASS, SHINE } = TOY;
const WOOD = 0x9a6b42, STEEL = 0xa9b0b3;

// The loft hangs LIP past the walls, far enough to hide the old lid. BAND: its underside. EAVE, RIDGE: the roof's heights.
export const SHED_ART = Object.freeze({ LIP: 0.46, BAND: 2.66, EAVE: 3.5, RIDGE: 4.85 });

export function shedGeometry(low = false) {
  const S = MOWER_SHED_BOX, A = SHED_ART, s = sculpt(low), hp = Math.PI / 2;
  const cx = (S.x0 + S.x1) / 2, cz = (S.z0 + S.z1) / 2, W = S.x1 - S.x0, L = S.z1 - S.z0, H = A.BAND;
  const dz0 = cz - S.DOOR.W / 2, dz1 = cz + S.DOOR.W / 2;
  // The walls: red boards on a stone foot, cream corners. o: which way a wall faces.
  for (const o of [-1, 1]) {
    const z = o > 0 ? S.z1 : S.z0, f = z + o * 0.02;
    s.P.push(flat(W, H, RED, { x: cx, y: H / 2, z: f, ry: o > 0 ? 0 : Math.PI }));
    s.box(W + 0.1, 0.34, 0.1, STONE, cx, 0.24, z + o * 0.04);
    if (!low) for (let x = S.x0 + 0.62; x < S.x1 - 0.3; x += 0.62) s.P.push(flat(0.05, H - 0.4, RED_D, { x, y: H / 2 + 0.2, z: f + o * 0.012, ry: o > 0 ? 0 : Math.PI }));
    for (const x of [S.x0, S.x1]) s.box(0.2, H, 0.2, CREAM, x + (x === S.x0 ? 0.06 : -0.06), H / 2, z - o * 0.05);
  }
  s.P.push(flat(L, H, RED, { x: S.x0 - 0.02, y: H / 2, z: cz, ry: -hp })); s.box(0.1, 0.34, L, STONE, S.x0 - 0.04, 0.24, cz);
  for (const [a, b] of [[S.z0, dz0], [dz1, S.z1]]) { s.P.push(flat(b - a, H, RED, { x: S.x1 + 0.008, y: H / 2, z: (a + b) / 2, ry: hp })); s.box(0.08, 0.34, b - a - 0.06, STONE, S.x1, 0.24, (a + b) / 2); }

  // The loft: a band all round that the roof sits on, and a gable each end.
  const X0 = S.x0 - A.LIP, X1 = S.x1 + A.LIP, Z0 = S.z0 - A.LIP, Z1 = S.z1 + A.LIP, BH = A.EAVE - A.BAND, by = (A.EAVE + A.BAND) / 2;
  for (const z of [Z0, Z1]) { const o = z === Z1 ? 1 : -1; s.box(X1 - X0, BH, 0.06, RED, cx, by, z); s.box(X1 - X0 + 0.08, 0.14, 0.14, CREAM, cx, A.BAND + 0.05, z + o * 0.02); }
  for (const x of [X0, X1]) {
    const o = x === X1 ? 1 : -1, tri = [[x + o * 0.03, A.EAVE - 0.02, o > 0 ? Z1 : Z0], [x + o * 0.03, A.EAVE - 0.02, o > 0 ? Z0 : Z1], [x + o * 0.03, A.RIDGE, cz]];
    s.box(0.06, BH, Z1 - Z0, RED, x, by, cz); s.box(0.14, 0.14, Z1 - Z0 + 0.12, CREAM, x + o * 0.02, A.BAND + 0.05, cz);
    s.P.push(poly(RED, ...tri));
    // The loft hatch: a golf ball looking out of a round window.
    const z = cz, y = A.EAVE + 0.52;
    s.cyl(0.4, 0.4, 0.08, CREAM, x + o * 0.05, y, z, 0, hp, low ? 8 : 16); s.cyl(0.31, 0.31, 0.1, o > 0 ? TEAL_D : GLASS, x + o * 0.05, y, z, 0, hp, low ? 8 : 16);
    if (o > 0) s.ell(0.23, 0.6, 1, 1, 0xffffff, x + 0.08, y, z);
  }
  // Brackets under the loft's front corners.
  for (const z of [S.z0 + 0.1, S.z1 - 0.1]) s.box(0.1, 0.62, 0.12, CREAM, S.x1 + 0.22, A.BAND - 0.2, z, 0, 0, -0.78);

  // The roof: two teal slopes with ribs, cream barge boards, a gold ridge.
  const run = L / 2 + A.LIP + 0.24, rise = A.RIDGE - A.EAVE, pitch = Math.atan2(rise, L / 2 + A.LIP), len = run / Math.cos(pitch), RX0 = X0 - 0.22, RX1 = X1 + 0.22;
  for (const o of [-1, 1]) {
    const mz = cz + o * run / 2, my = A.RIDGE + 0.05 - Math.tan(pitch) * run / 2;
    s.box(RX1 - RX0, 0.12, len, TEAL, cx, my, mz, o * pitch);
    for (let i = 0, n = low ? 5 : 9; i < n; i++) s.box(0.09, 0.07, len, TEAL_D, RX0 + (i + 0.5) * (RX1 - RX0) / n, my + 0.09, mz, o * pitch);
    for (const x of [RX0, RX1]) s.box(0.1, 0.2, len + 0.02, CREAM, x, my, mz, o * pitch);
  }
  s.box(RX1 - RX0 + 0.06, 0.12, 0.3, GOLD, cx, A.RIDGE + 0.13, cz);
  // A weathervane at the front of the ridge: a ball on a tee, and an arrow.
  const vx = S.x1 - 0.7, vy = A.RIDGE + 0.15;
  s.cyl(0.035, 0.05, 0.8, DARK, vx, vy + 0.4, cz); s.box(0.9, 0.05, 0.05, GOLD, vx, vy + 0.48, cz); s.cone(0.12, 0.26, GOLD, vx + 0.52, vy + 0.48, cz, 0, -hp, 4); s.box(0.24, 0.24, 0.04, GOLD, vx - 0.42, vy + 0.48, cz);
  s.ell(0.15, 1, 1, 1, 0xffffff, vx, vy + 0.92, cz);

  // The name board across the front.
  s.box(0.1, 0.66, 5.0, CREAM, X1 + 0.07, by + 0.03, cz); s.box(0.12, 0.54, 4.86, TEAL, X1 + 0.08, by + 0.03, cz);
  s.P.push(lettering('MOWER SHED', 0.36, CREAM, { x: X1 + 0.15, y: by + 0.03, z: cz, ry: hp }));
  if (!low) for (const o of [-1, 1]) s.cyl(0.06, 0.06, 0.05, GOLD, X1 + 0.15, by + 0.03, cz + o * 2.3, 0, hp, 6);

  // The door leaves, folded back flat against the front, clear of the doorway.
  for (const z of [(S.z0 + dz0) / 2 + 0.02, (S.z1 + dz1) / 2 - 0.02]) {
    const x = S.x1 + 0.09, w = 1.18, h = 2.06, y = 0.12 + h / 2;
    s.box(0.07, h, w, TEAL, x, y, z);
    for (const o of [-1, 1]) { s.box(0.05, 0.13, w, CREAM, x + 0.05, y + o * (h / 2 - 0.065), z); s.box(0.05, h, 0.13, CREAM, x + 0.05, y, z + o * (w / 2 - 0.065)); }
    const dh = h - 0.26, dw = w - 0.26, a = Math.atan2(dw, dh), dl = Math.hypot(dw, dh);
    for (const o of low ? [1] : [-1, 1]) s.P.push(flat(0.11, dl, CREAM, { x: x + 0.05 + o * 0.004, y, z, ry: hp, rz: o * a }));
    s.box(0.06, 0.16, 0.05, GOLD, x + 0.09, y, z + (z < cz ? 1 : -1) * (w / 2 - 0.07));
  }

  // The path side: a window with a box of flowers, a rake, a spade and a coiled hose. The field side: a ladder and a window.
  const win = (x, y, z, o) => {
    s.box(1.24, 0.94, 0.08, CREAM, x, y, z + o * 0.05); const g = (w, h, c, dx, dy, k) => s.P.push(flat(w, h, c, { x: x + dx, y: y + dy, z: z + o * k, ry: o > 0 ? 0 : Math.PI }));
    for (const dx of [-0.28, 0.28]) for (const dy of [-0.2, 0.2]) g(0.5, 0.35, GLASS, dx, dy, 0.1);
    if (!low) { g(0.09, 0.28, SHINE, -0.36, 0.2, 0.105); g(0.09, 0.28, SHINE, 0.2, 0.2, 0.105); }
    s.box(1.34, 0.1, 0.18, CREAM, x, y - 0.5, z + o * 0.08);
  };
  const z1 = S.z1 + 0.02, z0 = S.z0 - 0.02;
  win(cx + 1.5, 1.6, z1, 1); win(cx - 1.4, 1.6, z0, -1);
  s.box(1.2, 0.24, 0.24, WOOD, cx + 1.5, 0.98, z1 + 0.16);
  for (let i = 0; i < (low ? 3 : 6); i++) { const x = cx + 1.5 + (i - (low ? 1 : 2.5)) * (low ? 0.38 : 0.2); s.ell(0.12, 1, 0.8, 0.9, [RED, GOLD, 0xf2b6c0][i % 3], x, 1.18, z1 + 0.17); }
  const tool = (x, z, head) => { s.box(0.05, 1.7, 0.05, WOOD, x, 1.28, z); head(x, z); };
  s.box(1.9, 0.1, 0.08, CREAM, cx - 1.3, 2.08, z1 + 0.05);
  tool(cx - 2.0, z1 + 0.12, (x, z) => { s.box(0.56, 0.06, 0.06, RED, x, 0.46, z); for (let i = 0; i < (low ? 3 : 6); i++) s.box(0.035, 0.16, 0.035, STEEL, x + (i / (low ? 2 : 5) - 0.5) * 0.5, 0.38, z); });
  tool(cx - 1.4, z1 + 0.12, (x, z) => { s.box(0.28, 0.4, 0.05, STEEL, x, 0.44, z); s.box(0.2, 0.05, 0.06, RED, x, 2.12, z); });
  for (const [r, c] of low ? [[0.3, 0x4d9a4a]] : [[0.32, 0x4d9a4a], [0.24, 0x5bb057]]) s.P.push({ g: new THREE.TorusGeometry(r, 0.05, low ? 3 : 5, low ? 8 : 14), color: c, x: cx - 0.7, y: 1.72, z: z1 + 0.1 });
  for (const y of [1.25, 1.72]) s.box(2.5, 0.08, 0.07, GOLD, cx + 1.25, y, z0 - 0.1);
  for (let i = 0; i < (low ? 4 : 7); i++) s.box(0.06, 0.47, 0.05, GOLD, cx + 1.25 + (i / (low ? 3 : 6) - 0.5) * 2.2, 1.485, z0 - 0.1);

  // Inside, seen through the doorway: cream boards, a pegboard, a bench with cans on it, and tyres. The middle is MOW-E's.
  const ix0 = S.x0 + 0.17, iz0 = S.z0 + 0.17, iz1 = S.z1 - 0.17, IH = 2.6;
  s.P.push(flat(iz1 - iz0, IH, 0xe5d3ab, { x: ix0, y: IH / 2 + 0.08, z: cz, ry: hp }), flat(W - 0.3, IH, 0xd9c598, { x: cx, y: IH / 2 + 0.08, z: iz0 }), flat(W - 0.3, IH, 0xd9c598, { x: cx, y: IH / 2 + 0.08, z: iz1, ry: Math.PI }));
  s.P.push(flat(3.4, 1.1, TEAL, { x: ix0 + 0.02, y: 1.72, z: cz, ry: hp }));
  s.box(0.6, 0.1, 3.4, WOOD, ix0 + 0.32, 0.92, cz); for (const o of [-1, 1]) s.box(0.5, 0.86, 0.12, WOOD, ix0 + 0.3, 0.46, cz + o * 1.55);
  s.box(0.26, 0.4, 0.34, RED, ix0 + 0.34, 1.17, cz - 1.2); s.box(0.3, 0.22, 0.5, TEAL_D, ix0 + 0.32, 1.08, cz + 0.8);
  if (!low) {
    s.box(0.08, 0.08, 0.2, DARK, ix0 + 0.34, 1.4, cz - 1.2); s.cyl(0.13, 0.13, 0.3, GOLD, ix0 + 0.34, 1.12, cz - 0.7);
    s.box(0.04, 0.1, 1.0, STEEL, ix0 + 0.06, 2.0, cz - 0.9); s.box(0.04, 0.6, 0.08, WOOD, ix0 + 0.06, 1.65, cz + 0.2); s.box(0.06, 0.16, 0.3, STEEL, ix0 + 0.07, 1.98, cz + 0.2);   // a spare blade, a mallet
    s.cyl(0.24, 0.24, 0.05, GOLD, ix0 + 0.06, 1.72, cz + 1.1, 0, hp, 12); s.cyl(0.08, 0.08, 0.07, DARK, ix0 + 0.07, 1.72, cz + 1.1, 0, hp, 6);   // a pulley
    for (let i = 0; i < 3; i++) s.cyl(0.38, 0.38, 0.2, i % 2 ? 0x33363c : DARK, S.x0 + 1.0, 0.2 + i * 0.21, iz1 - 0.5, 0, 0, 12);
  }
  const g = mergeParts(s.P);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
