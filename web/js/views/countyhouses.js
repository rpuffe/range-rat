// fb4-spray: the County's houses, one behind each back yard (layout: web/js/county.js houseLayout). Owner: "we dont see
// houses, but we see backyards". Each is a shallow toy house past the right net, its back wall toward the yard: chunky
// windows with shutters, a back door with a step and a lit lamp, a striped awning, a shingle roof with a fat edge, a chimney
// or an AC unit, a deck or a patio. Parts for the County's one standing mesh (views/county.js), detail on the yard side only.
import * as THREE from 'three';
import { MAP } from '../map.js';
import { HOUSE, houseLayout } from '../county.js';
import { poly, TOY } from '../toyparts.js';
import { crate } from '../countykit.js';

const { CREAM, STONE, GOLD, DARK, GLASS, SHINE } = TOY;
const LAMP = new THREE.Color(2.6, 1.9, 0.9);   // brighter than white, so it still shines at dusk
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
// A rectangle facing the yard (-x) at depth x, d wide along z and h tall.
const pane = (x, y, z, d, h, color) => poly(color, [x, y - h / 2, z - d / 2], [x, y - h / 2, z + d / 2], [x, y + h / 2, z + d / 2], [x, y + h / 2, z - d / 2]);

// The roof: three rows of shingles a side, each lapping the one below, over a rounded trim edge. The ridge runs along z.
function roof(P, cx, y, zc, w, len, h) {
  const hw = w / 2, rise = 2.4, z0 = zc - len / 2, z1 = zc + len / 2, lap = 0.12, side = [[hw - 0.2, -0.12, h.trim], [hw - 0.04, -0.06, h.trim], [hw, 0.08, h.trim], [hw - 0.1, 0.24, h.roof]];
  for (let k = 1; k <= 3; k++) {
    const u = k / 3, x = (hw - 0.1) * (1 - u) + 0.16 * u, yy = 0.24 + rise * u;
    side.push([x, yy, k < 3 ? shade(h.roof, 0.72) : h.roof]);
    if (k < 3) side.push([x, yy + lap, k % 2 ? shade(h.roof, 1.18) : h.roof]);
  }
  // [x, y, the colour of the run that starts here], round from the right eave over the ridge to the left one.
  const run = [...side, ...side.map(([x, yy], i) => [-x, yy, side[Math.max(0, i - 1)][2]]).reverse()];
  for (let i = 0; i < run.length; i++) {
    const [ax, ay, color] = run[i], [bx, by] = run[(i + 1) % run.length], c = i === run.length - 1 ? h.trim : color;
    P.push(poly(c, [cx + ax, y + ay, z1], [cx + ax, y + ay, z0], [cx + bx, y + by, z0], [cx + bx, y + by, z1]));
    for (const s of [-1, 1]) { const z = s > 0 ? z1 : z0, a = [cx + ax, y + ay, z], b = [cx + bx, y + by, z]; if (i < run.length - 1) P.push(poly(h.trim, [cx, y - 0.12, z], ...(s > 0 ? [a, b] : [b, a]))); }
  }
  for (const s of [-1, 1]) {   // the gable, set in the trim
    const z = (s > 0 ? z1 : z0) + s * 0.06, a = [cx - hw + 0.95, y + 0.02, z], b = [cx + hw - 0.95, y + 0.02, z];
    P.push(poly(h.wall, ...(s > 0 ? [a, b] : [b, a]), [cx, y + 2.05, z]));
  }
}

function windowParts(P, X, y, z, h, low) {
  P.push(crate(0.16, 1.5, 1.62, low ? 'LTFB' : 'LTFBD', h.trim, { x: X - 0.08, y, z }));
  P.push(crate(0.06, 1.2, 1.3, low ? 'L' : 'LTFB', GLASS, { x: X - 0.18, y, z }));
  P.push(pane(X - 0.25, y, z, 0.1, 1.2, h.trim), pane(X - 0.25, y + 0.1, z - 0.35, 0.6, 0.1, h.trim), pane(X - 0.25, y + 0.1, z + 0.35, 0.6, 0.1, h.trim));
  P.push(poly(SHINE, [X - 0.25, y + 0.24, z - 0.58], [X - 0.25, y + 0.24, z - 0.42], [X - 0.25, y + 0.54, z - 0.14], [X - 0.25, y + 0.54, z - 0.3]));
  for (const s of [-1, 1]) {
    P.push(crate(0.1, 1.44, 0.4, low ? 'L' : 'LTFB', h.door, { x: X - 0.05, y, z: z + s * 1.04 }));
    if (!low) for (const dy of [-0.42, 0, 0.42]) P.push(pane(X - 0.14, y + dy, z + s * 1.04, 0.28, 0.24, shade(h.door, 0.75)));
  }
  if (!low) P.push(crate(0.3, 0.1, 1.8, 'LTFBD', CREAM, { x: X - 0.15, y: y - 0.79, z }));
}

// A striped cover over the back door, falling from the wall to a hanging edge.
function awning(P, X, y, z, out, w, n, h) {
  const x0 = X, x1 = X - out, y1 = y - 0.42, d = w / n;
  for (let i = 0; i < n; i++) {
    const a = z - w / 2 + i * d, b = a + d, c = i % 2 ? CREAM : h.door;
    P.push(poly(c, [x1, y1, a], [x1, y1, b], [x0, y, b], [x0, y, a]), poly(c, [x1, y1, b], [x1, y1, a], [x0, y, a], [x0, y, b]), poly(c, [x1, y1 - 0.24, a], [x1, y1 - 0.24, b], [x1, y1, b], [x1, y1, a]));
  }
}

export function houseParts(low = false) {
  const P = [], X = HOUSE.X, D = HOUSE.DEPTH, STOREY = 3, cx = X + D / 2;
  for (const h of houseLayout(MAP.YARDS)) {
    const H = h.storeys * STOREY, { zc, w } = h, doorZ = zc + w * 0.18, porch = h.yard === 'porch', base = porch ? 0.3 : 0.18;
    P.push(crate(D, H, w, 'LRFB', h.wall, { x: cx, y: H / 2, z: zc }), crate(D + 0.36, 0.34, w + 0.36, 'LRFBT', STONE, { x: cx, y: 0.17, z: zc }));
    roof(P, cx, H, zc, D + 0.9, w + 0.9, h);
    // The back wall (faces -x): the door a third of the way along, windows either side of it, a row upstairs.
    const row = (y, skipDoor) => { for (let k = -2; k <= 2; k++) { const z = zc + k * (w / 5.2); if (!skipDoor || Math.abs(z - doorZ) >= 2.2) windowParts(P, X, y, z, h, low); } };
    row(1.7, true);
    if (h.storeys > 1) { row(STOREY + 1.6, false); P.push(crate(0.14, 0.2, w + 0.2, 'LTDFB', h.trim, { x: X - 0.07, y: STOREY + 0.36, z: zc })); }
    P.push(crate(0.24, 2.36, 1.5, 'LTFB', h.trim, { x: X - 0.12, y: base + 1.18, z: doorZ }), crate(0.08, 2.08, 1.08, 'LTFB', h.door, { x: X - 0.28, y: base + 1.04, z: doorZ }));
    P.push(pane(X - 0.37, base + 1.55, doorZ, 0.62, 0.62, GLASS), crate(0.1, 0.1, 0.1, 'LTFB', GOLD, { x: X - 0.37, y: base + 0.98, z: doorZ + 0.38 }));
    P.push(crate(0.18, 0.3, 0.22, 'LTFBD', LAMP, { x: X - 0.09, y: 2.05, z: doorZ - 1.05 }), crate(0.24, 0.08, 0.3, 'LTFB', DARK, { x: X - 0.12, y: 2.24, z: doorZ - 1.05 }));
    // A chimney through the roof, or an AC unit against the back wall.
    if (h.extra === 'chimney') P.push(crate(1, 3.2, 1, 'LRFB', 0xb5583f, { x: X + 2.2, y: H + 1.3, z: zc - w * 0.3 }), crate(1.26, 0.28, 1.26, 'LRFBTD', CREAM, { x: X + 2.2, y: H + 2.98, z: zc - w * 0.3 }));
    else {
      const z = zc - w * 0.36;
      P.push(crate(0.9, 0.85, 1.05, 'LTFB', CREAM, { x: X - 0.65, y: 0.43, z }), { g: new THREE.CircleGeometry(0.32, low ? 7 : 12), color: DARK, x: X - 1.14, y: 0.44, z, ry: -Math.PI / 2 }, pane(X - 1.18, 0.44, z, 0.6, 0.08, CREAM), pane(X - 1.18, 0.44, z, 0.08, 0.6, CREAM));
    }
    // The back porch (a deck, posts and a cover over it) or a patio (a slab, a step and two chairs).
    const out = Math.min(HOUSE.PORCH, X - MAP.YARDS.NET_X - HOUSE.PORCH_GAP), px = X - out / 2;
    if (porch) {
      P.push(crate(out, 0.3, 4.2, 'LTFB', 0xb88a55, { x: px, y: 0.15, z: doorZ }));
      awning(P, X, 3.02, doorZ, out, 4.5, low ? 7 : 9, h);
      for (const s of [-1, 1]) P.push(crate(0.18, 2.4, 0.18, 'LRFB', h.trim, { x: X - out + 0.14, y: 1.4, z: doorZ + s * 1.95 }));
    } else {
      P.push(crate(out, 0.08, 5, 'LTFB', STONE, { x: px, y: 0.04, z: doorZ - 3.2 }), crate(0.8, 0.18, 1.9, 'LTFB', STONE, { x: X - 0.4, y: 0.09, z: doorZ }));
      awning(P, X, 3.08, doorZ, 1.1, 2.2, 5, h);
      for (const s of [-1, 1]) { const z = doorZ - 3.2 + s * 1.1; P.push(crate(0.55, 0.4, 0.6, 'LTFB', CREAM, { x: px, y: 0.28, z }), crate(0.14, 0.6, 0.6, 'LRTFB', h.door, { x: px + 0.25, y: 0.62, z })); }
    }
    // Round bushes along the foot of the wall.
    for (const [k, r] of low ? [[-0.47, 0.62], [0.46, 0.7]] : [[-0.47, 0.62], [0.36, 0.5], [0.46, 0.7]]) {
      P.push({ g: new THREE.SphereGeometry(r, low ? 6 : 8, low ? 4 : 5).scale(1, 0.9, 1), color: k < 0 ? 0x4f9a3a : 0x6ab04a, x: X - 0.6, y: r * 0.55, z: zc + w * k });
    }
  }
  return P;
}
