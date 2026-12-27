// The Upper Deck's structure and the bay dividers (Pocket Muni). Built for the Xbox first: everything fixed on the deck
// (legs, back wall, rail posts, the striped beam, the stairs) is ONE vertex-coloured mesh, and the dividers are ONE
// InstancedMesh of a small merged panel. Nothing here runs per frame. The deck's floor stays its own mesh in venues.js,
// for its wood texture. Budgets are pinned in test/deckkit.test.mjs.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { flat } from './toyparts.js';

export const DECK_ART = Object.freeze({
  X0: -20, X1: 20, Z0: 2, Z1: 6, Y: 3,        // the floor's footprint and its top (venues.js live.deck)
  WALL_Z: 6.1, WALL_TOP: 6.2,                 // the back wall
  RAIL_Z: 2.15, BEAM_Y: 4.86,                 // the bay posts at the front, and the beam over them
  STAIR_X0: -24.55, STEP: 0.9, RISE: 0.5, STEPS: 6, STAIR_Z: 4, STAIR_D: 3,   // the stairs at the left end, rising toward +x
});
// The stairs are for the loungers: a Rat on foot walks round them (views/deck.js clamp), as round the cabin's walls.
const R = 0.35, STAIRS = { x0: DECK_ART.STAIR_X0 - DECK_ART.STEP / 2 - R, x1: DECK_ART.X0 + 0.3 + R, z0: DECK_ART.STAIR_Z - DECK_ART.STAIR_D / 2 - R, z1: DECK_ART.STAIR_Z + DECK_ART.STAIR_D / 2 + R };
export function offStairs(p) {
  const S = STAIRS;
  if (!p || p.x <= S.x0 || p.x >= S.x1 || p.z <= S.z0 || p.z >= S.z1) return false;
  const w = p.x - S.x0, e = S.x1 - p.x, s = p.z - S.z0, n = S.z1 - p.z, m = Math.min(w, e, s, n);
  if (m === w) p.x = S.x0; else if (m === e) p.x = S.x1; else if (m === s) p.z = S.z0; else p.z = S.z1;
  return true;
}
const CREAM = 0xfbf1dc, RED = 0xe04e37, TEAL = 0x1d7f6b, TEAL_D = 0x16604f, GOLD = 0xf3b63a, STONE = 0xdccfb6, BOARD = 0xf5e6c8;
const box = (w, h, d, color, x, y, z, o = {}) => ({ w, h, d, color, x, y, z, ...o });

// The deck's fixed structure, in the range's frame. 1 draw call.
export function deckGeometry(low = false) {
  const A = DECK_ART, P = [], len = A.X1 - A.X0, xc = (A.X0 + A.X1) / 2;
  // The legs: cream posts on teal feet, a teal cap under the floor.
  for (let i = 0; i <= 10; i++) {
    const x = -19.6 + i * 3.92, z = 3.9;
    P.push(box(0.3, 2.7, 0.3, CREAM, x, 1.35, z), box(0.46, 0.36, 0.46, TEAL, x, 0.18, z), box(0.5, 0.14, 0.5, TEAL, x, 2.63, z));
  }
  // A fascia round the floor's edge.
  P.push(box(len + 0.1, 0.34, 0.08, TEAL, xc, A.Y - 0.15, A.Z0 - 0.04));
  for (const s of [-1, 1]) P.push(box(0.08, 0.34, A.Z1 - A.Z0, TEAL, s * (len / 2 + 0.04), A.Y - 0.15, (A.Z0 + A.Z1) / 2));
  // The ceiling over the walk behind the mats: painted boards and a teal joist a post. From below, the floor is this.
  for (let i = 0; i < 40; i++) P.push(flat(1, A.Z1 - A.Z0, i % 2 ? CREAM : BOARD, { x: A.X0 + i + 0.5, y: A.Y - 0.31, z: (A.Z0 + A.Z1) / 2, rx: Math.PI / 2 }));
  for (let i = 0; i <= 10; i++) {
    const x = -19.6 + i * 3.92, z = (A.Z0 + A.Z1) / 2, d = A.Z1 - A.Z0;
    P.push(flat(0.2, d, TEAL, { x, y: A.Y - 0.47, z, rx: Math.PI / 2 }));
    for (const s of [-1, 1]) P.push(flat(d, 0.17, TEAL, { x: x + s * 0.1, y: A.Y - 0.385, z, ry: s * Math.PI / 2 }));
  }
  // The back wall: a teal wainscot, cream boards between teal pilasters, a cap, and a red and cream parapet.
  P.push(box(len, 0.9, 0.3, TEAL, xc, A.Y + 0.45, A.WALL_Z), box(len, 1.84, 0.26, CREAM, xc, A.Y + 1.82, A.WALL_Z), box(len + 0.2, 0.16, 0.42, CREAM, xc, A.Y + 2.82, A.WALL_Z));
  for (let i = 0; i < 20; i++) P.push(box(len / 20, 0.3, 0.3, i % 2 ? CREAM : RED, A.X0 + (i + 0.5) * len / 20, A.WALL_TOP - 0.15, A.WALL_Z));
  for (let i = 0; i <= 10; i++) P.push(box(0.3, 2.9, 0.4, TEAL, A.X0 + i * 4, A.Y + 1.45, A.WALL_Z));
  for (let i = 0; i < 10; i++) P.push(box(0.5, 0.5, 0.32, GOLD, A.X0 + 2 + i * 4, A.Y + 1.85, A.WALL_Z, { rz: Math.PI / 4 }));   // a diamond a bay
  // The bay posts at the front, the striped beam over them and the low rail.
  for (let i = 0; i <= 10; i++) P.push(box(0.22, 1.8, 0.22, CREAM, A.X0 + i * 4, A.Y + 0.9, A.RAIL_Z), box(0.34, 0.2, 0.34, TEAL, A.X0 + i * 4, A.Y + 0.1, A.RAIL_Z));
  for (let i = 0; i < 20; i++) P.push(box(len / 20, 0.22, 0.26, i % 2 ? CREAM : RED, A.X0 + (i + 0.5) * len / 20, A.BEAM_Y, A.RAIL_Z));
  P.push(box(len, 0.08, 0.08, GOLD, xc, A.Y + 0.5, A.RAIL_Z - 0.05));
  // The stairs: stone steps with a red runner, and a gold handrail on cream balusters down each side.
  const zs = [A.STAIR_Z - A.STAIR_D / 2 + 0.05, A.STAIR_Z + A.STAIR_D / 2 - 0.05];
  for (let i = 0; i < A.STEPS; i++) {
    const x = A.STAIR_X0 + i * A.STEP, h = (i + 1) * A.RISE;
    P.push(box(A.STEP, h, A.STAIR_D, STONE, x, h / 2, A.STAIR_Z), box(A.STEP + 0.05, 0.07, A.STAIR_D + 0.08, CREAM, x - 0.025, h - 0.035, A.STAIR_Z), flat(A.STEP, 1.6, RED, { x, y: h + 0.02, z: A.STAIR_Z, rx: -Math.PI / 2 }));
    for (const z of zs) P.push(box(0.07, 0.9, 0.07, CREAM, x, h + 0.45, z));
  }
  stairSide(P, 1, low); stairSide(P, -1, low);
  const run = (A.STEPS - 1) * A.STEP, rise = (A.STEPS - 1) * A.RISE, rl = Math.hypot(run, rise) + 0.5;
  for (const z of zs) P.push(box(rl, 0.08, 0.1, GOLD, A.STAIR_X0 + run / 2, A.RISE + rise / 2 + 0.9, z, { rz: Math.atan2(rise, run) }));
  const g = mergeParts(P);
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// One side of the stairs (o 1: the path, -1: the field), dressed like the back wall: a teal foot and posts, a stringer that
// climbs with the steps, diamonds and lattice in the panels, and the cupboard under the top steps. All of it is flat and
// stays inside the treads' own overhang, so the stairs are no wider than they were.
function stairSide(P, o, low) {
  const A = DECK_ART, z = A.STAIR_Z + o * A.STAIR_D / 2, x0 = A.STAIR_X0 - A.STEP / 2;
  const lay = (w, h, color, x, y, k, rz = 0) => P.push(flat(w, h, color, { x, y, z: z + o * k, ry: o > 0 ? 0 : Math.PI, rz: o * rz }));
  const len = A.STEPS * A.STEP, FOOT = 0.2, BAND = 0.12;
  lay(len, FOOT, TEAL_D, x0 + len / 2, FOOT / 2, 0.024);
  const door = o > 0 ? 4 : -1;   // the cupboard takes the last two panels on the path side
  for (let i = 0; i < A.STEPS; i++) {
    const x = A.STAIR_X0 + i * A.STEP, top = (i + 1) * A.RISE - 0.07, x1 = x - A.STEP / 2;
    lay(A.STEP, BAND, TEAL, x, top - BAND / 2, 0.02);                                        // the stringer, under each tread
    if (i !== door + 1) lay(0.12, top - FOOT, TEAL, x1 + 0.06, (top + FOOT) / 2, 0.022);    // a post where each step rises
    const h = top - BAND - FOOT, y = FOOT + h / 2, px = x + 0.06, w = A.STEP - 0.12;
    if (i < 1 || (door > 0 && i >= door)) continue;
    if (h < 1) { lay(0.24, 0.24, GOLD, px, y, 0.02, Math.PI / 4); continue; }
    lay(w - 0.14, h - 0.14, TEAL_D, px, y, 0.012);                                           // a lattice panel
    const n = low ? 1 : Math.round(h / 0.66), ch = (h - 0.14) / n, cw = w - 0.14, dl = Math.hypot(cw, ch), a = Math.atan2(ch, cw);
    for (let k = 0; k < n; k++) for (const s of [-1, 1]) lay(dl - 0.07, 0.07, CREAM, px, FOOT + 0.07 + (k + 0.5) * ch, 0.018 + s * 0.003, s * a);
    if (!low) for (let k = 0; k < n; k++) lay(0.15, 0.15, GOLD, px, FOOT + 0.07 + (k + 0.5) * ch, 0.028, Math.PI / 4);
  }
  if (door < 0) return;
  const dx = x0 + (door + 1) * A.STEP + 0.06, y = 1.12;
  lay(1.16, 2.0, CREAM, dx, y, 0.02); lay(1.0, 1.84, RED, dx, y, 0.026); lay(0.04, 1.84, 0xb93d2a, dx, y, 0.03);
  for (const s of [-1, 1]) for (const v of [-0.44, 0.44]) lay(0.34, 0.68, 0xb93d2a, dx + s * 0.25, y + v, 0.03);
  for (const s of [-1, 1]) lay(0.07, 0.16, GOLD, dx + s * 0.08, y, 0.035);
}

// One bay divider about the middle of its foot, running along z: a cream board in a teal frame.
export const DIVIDER = Object.freeze({ H: 1.1, LEN: 1.8 });
export function dividerGeometry() {
  const D = DIVIDER, e = D.LEN / 2 - 0.05, P = [
    box(0.06, 0.72, D.LEN - 0.2, CREAM, 0, 0.6, 0),
    box(0.1, D.H, 0.1, TEAL, 0, D.H / 2, -e), box(0.1, D.H, 0.1, TEAL, 0, D.H / 2, e),
    box(0.09, 0.08, D.LEN, TEAL, 0, D.H - 0.04, 0), box(0.08, 0.1, D.LEN - 0.2, TEAL_D, 0, 0.19, 0),
  ];
  return mergeParts(P);
}

// The dividers at [[x, z]] (each one's middle): one InstancedMesh, written once. venues.js sets .count as bays are built.
export function buildDividers(spots, mat) {
  const im = new THREE.InstancedMesh(dividerGeometry(), mat, spots.length), M = new THREE.Matrix4();
  spots.forEach(([x, z], i) => im.setMatrixAt(i, M.makeTranslation(x, 0, z)));
  im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.name = 'bay_dividers';
  return im;
}
