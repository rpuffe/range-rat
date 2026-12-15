// Range Rat²'s set pieces: every structure on the miniature range, each an obvious household object so the scale reads
// at once. Each function only adds parts to the shared batches in `k` (world.js merges them: one mesh per material).
//   k.part(geo, colour, matrix, opts)   the lit, vertex-coloured set (MeshLambert)
//   k.lit(geo, colour, matrix, opts)    things that glow (MeshBasic): windows, bulbs, mushroom caps
//   k.quad(id, w, h, matrix, opts)      a printed face from the sign atlas (signs.js)
//   k.live(uvRect, w, h, matrix)        a face on the live-number canvas (the LCD, the incident tile)
//   k.pool(x, z, w, d, colour, ry)      a soft additive light pool on the ground
//   k.blob(x, z, w, d, ry)              a soft contact shadow on the ground
// Every position comes from layout.js MINI. Centimetres; +x right, the camera on +z, y up.
import * as THREE from 'three';
import { MINI, PAL } from './layout.js';
import { M, rbox, box, cyl, ball, lathe, tube, plane, disc, torus, prism, sag, wob, hash } from './kit.js';
import { atlasUv, atlasSub, DYN } from './signs.js';

const PI = Math.PI, H = PI / 2;
export const mul = (...ms) => ms.reduce((a, b) => new THREE.Matrix4().multiplyMatrices(a, b));
// A local frame: at(G)(x, y, z, rx, ry, rz, sx, sy, sz) is M(...) inside G.
export const at = G => (...a) => mul(G, M(...a));
export const C = {
  card: 0xf3e3bf, cardEdge: 0xd9c39a, teal: 0x1f6b52, gold: 0xe0b04a, wood: 0xe2bd85, woodDark: 0x9a6a3e, toothpick: 0xf0d9a8,
  steel: 0xc9d0d6, tin: 0xb9c2c8, copper: 0xc8743a, glowWarm: 0xffc86a, ink: 0x23201e, eraser: 0xf29bb5, grass: 0x4fb43a,
};

// ---------------------------------------------------------------- small reusable things
function toothpick(k, x, z, h) {
  k.part(cyl(0.13, 0.13, h - 0.6, 5), C.toothpick, M(x, (h - 0.6) / 2, z), { vary: 0.03 });
  k.part(cyl(0.01, 0.13, 0.6, 5), C.toothpick, M(x, h - 0.3, z), { vary: 0.03 });
  k.part(ball(0.32, 6, 4), 0x5aa0d8, M(x, 0.16, z, 0, 0, 0, 1, 0.5, 1));   // a dab of blu-tack
}
// A toothpick with a paper pennant (a flag in a hole).
function pennant(k, x, z, h, color) {
  toothpick(k, x, z, h);
  const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(2.6, -0.8), new THREE.Vector2(0, -1.6)]);
  k.part(new THREE.ShapeGeometry(s), color, M(x + 0.14, h - 0.5, z, 0, 0, 0), { ao: false });
}
// A card on two toothpicks, facing +z: the atlas face plus a paper back.
function placard(k, id, x, z, w, h, y0, { posts = true, back = 0xf6ecd2, tilt = -0.1 } = {}) {
  const G = M(x, 0, z, 0, 0, 0), L = at(G);
  if (posts) for (const s of [-1, 1]) { k.part(cyl(0.13, 0.13, y0 + h - 0.4, 5), C.toothpick, L(s * (w / 2 - 0.6), (y0 + h - 0.4) / 2, -0.12), { vary: 0.03 }); k.part(ball(0.3, 6, 4), 0x5aa0d8, L(s * (w / 2 - 0.6), 0.12, -0.12, 0, 0, 0, 1, 0.5, 1)); }
  const yc = y0 + h / 2;
  k.part(box(w, h, 0.06), back, L(0, yc, -0.06, tilt), { ao: false });
  k.quad(id, w, h, L(0, yc, -0.02, tilt));
}
function pushpin(k, x, y, z, color = 0xe2422e) {
  k.part(cyl(0.35, 0.45, 0.35, 8), color, M(x, y, z + 0.2, H), { ao: false });
  k.part(cyl(0.2, 0.2, 0.4, 6), color, M(x, y, z + 0.5, H), { ao: false });
  k.part(ball(0.42, 8, 5), color, M(x, y, z + 0.78), { ao: false });
}
// A real golf ball (radius r) with dimples from the atlas, centre at (x, y, z).
function golfBall(k, x, y, z, r, n = 24) {
  k.quad(null, 0, 0, M(x, y, z), { geo: ball(r, n, Math.round(n * 0.66)), uv: atlasUv('dimple') });
}
function bottleCap(k, x, y, z, color, r = 1.45, rx = 0, rz = 0) {
  const n = k.seg(21, 11);
  k.part(cyl(r, r * 1.04, 0.62, n, false), color, M(x, y + 0.31, z, rx, 0, rz), { shade: (px, py, pz) => 0.82 + 0.18 * (((Math.round(Math.atan2(pz - z, px - x) / (2 * PI) * n * 2) % 2) + 2) % 2) });
  k.part(cyl(r * 0.86, r * 0.86, 0.04, k.seg(14, 8)), 0xf6ecd2, M(x, y + 0.63, z, rx, 0, rz), { ao: false });
}
function matchstick(k, x, y, z, ry, len = 4.6, rz = 0) {
  const G = M(x, y, z, 0, ry, rz);
  k.part(box(len, 0.24, 0.24), C.wood, mul(G, M(0, 0, 0)), { vary: 0.03, ao: false });
  k.part(ball(0.26, 6, 5), 0xc9361f, mul(G, M(len / 2 + 0.1, 0, 0, 0, 0, 0, 1.4, 1, 1)), { ao: false });
}
// A chunky die, pips on top and front.
function die(k, x, z, ry, size = 1.9) {
  const G = M(x, size / 2, z, 0, ry, 0), L = at(G), s = size;
  k.part(k.low ? box(s, s, s) : rbox(s, s, s, s * 0.18, 2), 0xd8322a, G, { vary: 0.02 });
  k.quad('die2', s * 0.84, s * 0.84, L(0, s / 2 + 0.01, 0, -H));
  k.quad('die', s * 0.84, s * 0.84, L(0, 0, s / 2 + 0.01));
  k.blob(x, z, s * 2.2, s * 2.2, ry);
}

// ---------------------------------------------------------------- the clubhouse: a tea box
export function clubhouse(k) {
  const { x: X, z: Z, w, d, h } = MINI.CLUB, F = Z + d / 2;   // F: the front face
  k.part(rbox(w, h, d, 0.4, 1), C.card, M(X, h / 2, Z), { vary: 0.035 });
  k.part(box(w + 0.1, 2.4, d + 0.1), C.teal, M(X, 1.2, Z), { vary: 0.03 });
  k.part(box(w + 0.12, 0.3, d + 0.12), C.gold, M(X, 2.55, Z), { ao: false });
  // the gable ends and the roof: playing cards, red backs up, ridge along x
  const rise = 4.7, run = d / 2 + 1.6, slope = Math.atan2(rise, run), len = Math.hypot(rise, run) + 0.2;
  for (const s of [-1, 1]) k.part(prism([[-d / 2, 0], [d / 2, 0], [0, rise]], 0.3), C.cardEdge, M(X + s * (w / 2 - 0.15), h, Z, 0, H, 0));
  const cards = 4, cw = 6.4;
  for (const s of [1, -1]) for (let i = 0; i < cards; i++) {
    const cx = X - (w + 2) / 2 + cw / 2 + i * ((w + 2 - cw) / (cards - 1)), lift = i * 0.05;
    const G = mul(M(cx, h + rise, Z, 0, s < 0 ? PI : 0, 0), M(0, 0, 0, slope, 0, (i - 1.5) * 0.015), M(0, 0.08 + lift, len / 2));
    k.part(box(cw, 0.1, len), 0xfbf8f0, G, { ao: false, vary: 0.02 });
    k.quad('cardBack', cw - 0.1, len - 0.1, mul(G, M(0, 0.06, 0, -H)));
  }
  k.part(cyl(0.5, 0.5, w + 2.4, 8), PAL.red, M(X, h + rise + 0.2, Z, 0, 0, H), { ao: false });   // a straw along the ridge
  // the sign on the ridge
  for (const s of [-1, 1]) k.part(cyl(0.16, 0.16, 6, 5), C.toothpick, M(X + s * 5.5, h + rise + 3, Z + 1.2), { ao: false });
  k.part(rbox(15.6, 4.6, 0.4, 0.6, 1), 0xf6ecd2, M(X, h + rise + 4.4, Z + 1.5), { ao: false });
  k.quad('clubSign', 15, 4.2, M(X, h + rise + 4.4, Z + 1.72));
  // windows (lit, with cut-card frames and crossbars), the door flap, employee of the month
  for (const wx of [X - 7, X + 3.2]) {
    k.lit(plane(4.2, 4.2), C.glowWarm, M(wx, 8.6, F + 0.03));
    for (const [fx, fy, fw, fh] of [[0, 2.25, 4.9, 0.5], [0, -2.25, 4.9, 0.5], [-2.25, 0, 0.5, 4.5], [2.25, 0, 0.5, 4.5]]) k.part(box(fw, fh, 0.4), C.cardEdge, M(wx + fx, 8.6 + fy, F + 0.12), { ao: false });
    k.part(box(0.25, 4.2, 0.12), C.card, M(wx, 8.6, F + 0.08), { ao: false });
    k.part(box(4.2, 0.25, 0.12), C.card, M(wx, 8.6, F + 0.08), { ao: false });
    k.pool(wx, F + 4, 9, 7, 0x5a3c18);
    {   // flower boxes, from matchbox drawers (Spruce up 3)
      k.part(rbox(4.8, 1.1, 1.3, 0.2), PAL.red, M(wx, 5.5, F + 0.75), { tag: 'flowers' });
      for (let i = 0; i < 5; i++) {
        const fx = wx - 1.8 + i * 0.9, c = [PAL.pink, PAL.yellow, 0xffffff, PAL.pink, 0xf08ad0][i];
        k.part(ball(0.55, 6, 4), 0x2f8f4e, M(fx, 6.2, F + 0.75, 0, 0, 0, 1, 0.7, 1), { tag: 'flowers' });
        k.part(ball(0.38, 6, 4), c, M(fx + 0.2, 6.75 + (i % 2) * 0.25, F + 1), { tag: 'flowers', ao: false });
      }
    }
  }
  const dx = X - 1.9;
  k.lit(plane(3.6, 6.6), 0x8a5622, M(dx, 3.3, F + 0.03));
  k.part(box(4.4, 0.45, 0.35), C.cardEdge, M(dx, 6.8, F + 0.12), { ao: false });
  const door = mul(M(dx - 1.8, 0, F + 0.05, 0, -1.0, 0), M(1.8, 3.3, 0));
  k.part(rbox(3.6, 6.6, 0.25, 0.12), 0x2f8f4e, door, { vary: 0.03 });
  k.part(ball(0.28, 6, 5), C.gold, mul(door, M(1.2, 0, 0.2)), { ao: false });
  k.part(rbox(3.4, 4.6, 0.3, 0.15), C.woodDark, M(X + w / 2 - 1.95, 9.4, F + 0.15), { ao: false });
  k.quad('eotm', 3.1, 4.25, M(X + w / 2 - 1.95, 9.4, F + 0.32));
  // the tea label down the right side, and a postage stamp hung as a painting
  k.quad('teaLabel', 9, 6.8, M(X + w / 2 + 0.02, 8, Z + 0.6, 0, H, 0));
  k.quad('stamp', 1.7, 2.1, M(X + w / 2 + 0.03, 13.2, Z - 4.2, 0, H, 0));
  // the awning: paper straws, red and white, sloping out; a scalloped edge; matchstick posts
  const ay = 12.9, out = 3.4, drop = 1.5, t = Math.atan2(drop, out), al = Math.hypot(out, drop) + 0.3, n = 22;
  for (let i = 0; i < n; i++) {
    const sx = X - w / 2 - 0.4 + (i + 0.5) * (w + 0.8) / n, c = i % 2 ? 0xfbf8f0 : PAL.red;
    k.part(cyl(0.48, 0.48, al, k.seg(6, 4)), c, M(sx, ay - drop / 2, F + out / 2, H + t, 0, 0), { ao: false, vary: 0.02 });
    k.part(new THREE.CircleGeometry(0.5, 6, PI, PI), c, M(sx, ay - drop - 0.05, F + out + 0.1), { ao: false });
  }
  for (const px of [X - w / 2 + 0.5, X + w / 2 - 0.5]) {
    k.part(box(0.5, ay - drop, 0.5), C.wood, M(px, (ay - drop) / 2, F + out - 0.2), { vary: 0.03 });
    k.part(ball(0.42, 7, 5), 0xc9361f, M(px, ay - drop - 0.1, F + out - 0.2, 0, 0, 0, 1, 1.4, 1), { ao: false });
  }
  // the porch: lolly sticks
  for (let i = 0; i < 3; i++) k.part(rbox(w + 1.5, 0.95, 0.35, 0.45, 2), C.wood, M(X, 0.18, F + 0.7 + i * 1.05, H, 0, 0), { vary: 0.04, ao: false });
  // bunting from the eaves (Spruce up 2)
  {
    const pts = sag([X - w / 2 - 0.6, h - 0.4, F + 0.6], [X + w / 2 + 0.6, h - 0.4, F + 0.6], 1.6, 12);
    k.part(tube(pts, 0.05, 24, 3), C.ink, null, { tag: 'bunting', ao: false });
    const cols = [PAL.red, PAL.yellow, PAL.blue, 0xfbf8f0, PAL.green];
    for (let i = 1; i < pts.length - 1; i++) {
      const s = new THREE.Shape([new THREE.Vector2(-0.6, 0), new THREE.Vector2(0.6, 0), new THREE.Vector2(0, -1.3)]);
      k.part(new THREE.ShapeGeometry(s), cols[i % cols.length], M(pts[i][0], pts[i][1], pts[i][2] + 0.05), { tag: 'bunting', ao: false });
    }
  }
  k.blob(X, Z + 1.5, w + 9, d + 10);
}

// ---------------------------------------------------------------- the ball return: a real golf ball on a straw, a thimble on a spool
export function ballReturn(k) {
  const { x: X, z: Z } = MINI.RETURN;
  // the thread spool
  const n = k.seg(16, 10);
  k.part(cyl(2.3, 2.3, 0.5, n), C.wood, M(X, 0.25, Z), { vary: 0.04 });
  k.part(cyl(1.95, 1.95, 2.5, n, false, k.seg(6, 2)), PAL.red, M(X, 1.75, Z), { shade: (x, y) => 0.88 + 0.12 * Math.sin(y * 30) });
  k.part(cyl(2.3, 2.3, 0.5, n), C.wood, M(X, 3.25, Z), { vary: 0.04 });
  // the thimble: steel, dimpled, open side up
  const prof = [[0.01, 0], [1.05, 0.02]];
  for (let i = 1; i <= 8; i++) prof.push([1.05 + 0.25 * i / 8, i * 0.29]);
  prof.push([1.42, 2.36], [1.47, 2.5], [1.38, 2.55], [1.22, 2.35], [1.0, 0.45], [0.01, 0.42]);
  k.part(lathe(prof, k.seg(18, 12)), C.steel, M(X, 3.5, Z), { ao: false, shade: (x, y, z) => { const a = Math.atan2(z - Z, x - X); return 1 - 0.2 * ((Math.sin(a * 11 + (Math.round(y * 3.4) % 2) * 1.6) > 0.35 && y < 5.7) ? 1 : 0); } });
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? 0.62 : 0; k.part(ball(0.42, 6, 5), PAL.pea, M(X + Math.cos(a) * r, 5.55 + (i ? 0 : 0.3), Z + Math.sin(a) * r), { ao: false }); }
  // the landmark: a striped straw in a cork, a wooden tee, a real golf ball, the sign
  const sx = X + 0.3, sz = Z - 3.7, top = 25;
  k.part(cyl(1.35, 1.6, 2.4, 14), 0xc99a62, M(sx, 1.2, sz), { vary: 0.12 });
  const bands = Math.floor((top - 2.4) / 0.9);
  for (let i = 0; i < bands; i++) k.part(cyl(0.5, 0.5, 0.9, k.seg(8, 5), true), i % 2 ? 0xfbf8f0 : PAL.red, M(sx, 2.85 + i * 0.9, sz), { ao: false, vary: 0.02 });
  const ty = 2.4 + bands * 0.9;
  k.part(lathe([[0.01, 0], [0.42, 0.05], [0.42, 0.25], [0.7, 0.9], [1.05, 1.05], [1.1, 1.2], [0.9, 1.2]], 12), 0xf6c231, M(sx, ty - 0.2, sz), { ao: false });
  golfBall(k, sx, ty + 0.85 + MINI.GOLF_R * 0.82, sz, MINI.GOLF_R, k.seg(22, 14));
  const sy = 16.5;
  k.part(rbox(11, 3.9, 1.3, 0.55, 2), 0xfbf8f0, M(sx, sy, sz), { ao: false });
  k.quad('ballSign', 10.3, 3.3, M(sx, sy, sz + 0.66));
  k.quad('ballSign', 10.3, 3.3, M(sx, sy, sz - 0.66, 0, PI, 0));
  // the bendy straw down to the bank
  const B = MINI.BANK;
  const pts = [[X - 1.25, 4.7, Z - 0.3], [X - 2.8, 4.4, Z - 0.8], [X - 4.3, 3.0, Z - 1.6], [X - 5.6, 1.4, Z - 2.4], [B.x + 7.5, 1.05, B.z + 0.6], [B.x + 4.6, 1.15, B.z + 0.2], [B.x + 3.6, 1.3, B.z]];
  k.part(tube(pts, 0.42, k.seg(36, 18), k.seg(7, 5)), (x, y, z) => (Math.sin((x * 0.9 - z * 0.4) * 3.2) > 0 ? 0x6fc2e8 : 0xfbf8f0), null, { ao: false, vary: 0.02 });
  k.blob(X, Z, 7.5, 7.5); k.blob(sx, sz, 4.5, 4.5);
}

// ---------------------------------------------------------------- the bank: a mint tin, lid open, cheese inside
export function bank(k) {
  const { x: X, z: Z } = MINI.BANK, w = 8, d = 5.4, h = 2.2;
  k.part(rbox(w, d, h, 1.0, 2), 0xd8362a, M(X, h / 2, Z, H, 0, 0), { vary: 0.03 });
  k.part(rbox(w + 0.12, d + 0.12, 0.4, 1.05, 2), C.tin, M(X, h - 0.15, Z, H, 0, 0), { ao: false });
  k.part(rbox(w - 0.5, d - 0.5, 0.06, 0.8, 1), 0x8e979e, M(X, h + 0.06, Z, H, 0, 0), { ao: false });
  // the lid, swung up and back on its hinge
  const lid = mul(M(X, h + 0.05, Z - d / 2), M(0, 0, 0, -1.83, 0, 0), M(0, 0.2, d / 2));
  k.part(rbox(w + 0.1, d + 0.1, 0.4, 1.05, 2), 0xd8362a, mul(lid, M(0, 0, 0, H, 0, 0)), { ao: false, vary: 0.03 });
  k.part(box(w - 0.4, 0.06, d - 0.4), C.tin, mul(lid, M(0, -0.2, 0)), { ao: false });
  k.quad('bankLid', w - 0.9, d - 0.9, mul(lid, M(0, -0.25, 0, H, 0, 0)));
  // cheese wedges, stacked
  const wedge = (x, y, z, ry, s = 1) => {
    const G = mul(M(x, y, z, 0, ry, 0, s));
    k.part(prism([[0, -0.75], [2.1, 0], [0, 0.75]], 1.05, 0.06), PAL.cheese, mul(G, M(0, 0.56, 0, -H)), { vary: 0.06, ao: false });
    for (const [hx, hz, r] of [[0.55, 0.15, 0.17], [1.1, -0.1, 0.12], [0.3, -0.35, 0.1]]) k.part(disc(r, 7), 0xc9952a, mul(G, M(hx, 1.1, hz, -H)), { ao: false });
    k.part(disc(0.16, 7), 0xc9952a, mul(G, M(0.9, 0.5, 0.4, 0, 0.35, 0)), { ao: false });
  };
  wedge(X - 2.6, h, Z - 0.8, 0.2); wedge(X - 0.2, h, Z + 0.9, 2.6); wedge(X + 1.2, h, Z - 1.1, 1.2); wedge(X - 1.5, h + 1.1, Z + 0.1, 0.9, 0.95);
  if (!k.low) wedge(X + 2.6, h, Z + 0.6, 3.6, 0.9);
  k.blob(X, Z - 0.6, 12, 9);
}

// ---------------------------------------------------------------- the bays: scouring-pad mats, card dividers, bottle-cap tees
export function bays(k) {
  const caps = [PAL.red, PAL.blue, 0xe0b04a];
  MINI.BAYS.forEach((b, i) => {
    k.part(rbox(8.6, 7.6, 0.1, 0.5, 1), 0xf6d34a, M(b.x, 0.05, b.z + 0.4, H, 0, 0), { ao: false, vary: 0.06 });
    k.part(rbox(8, 7, 0.16, 0.45, 1), 0x2f8a3a, M(b.x, 0.16, b.z + 0.4, H, 0, 0), { ao: false, vary: 0.16 });
    bottleCap(k, b.x, 0.2, b.z + MINI.TEE_DZ, caps[i], 0.8);
    // a matchbox bench behind, a flag at the back corner
    const bz = b.z - 6.2;
    k.part(rbox(5.3, 1.6, 3.6, 0.2, 1), 0x7a4a2a, M(b.x, 0.8, bz), { vary: 0.08 });
    k.quad('match', 5.0, 3.3, M(b.x, 1.62, bz, -H));
    toothpick(k, b.x - 4.4, b.z - 4, 8);
    k.quad(null, 0, 0, M(b.x - 3.1, 7.0, b.z - 4), { geo: plane(2.5, 1.7), uv: atlasSub('flags', i / 3, 0, (i + 1) / 3, 1) });
    k.part(box(2.5, 1.7, 0.04), 0xfbf8f0, M(b.x - 3.1, 7.0, b.z - 4.03), { ao: false });
    k.blob(b.x, bz, 7.5, 5.5);
  });
  // dividers: playing cards standing on edge in eraser feet
  const faces = ['cardA', 'cardK', 'cardBack', 'cardA'];
  [8, 20, 32, 44].forEach((x, i) => {
    const z = MINI.BAYS[0].z + 0.4, G = M(x, 0, z, 0, (i - 1.5) * 0.03, 0), L = at(G);
    k.part(box(0.07, 6.4, 8.9), 0xfbf8f0, L(0, 3.4, 0), { ao: false });
    k.quad(faces[i], 8.8, 6.3, L(0.05, 3.4, 0, 0, H, 0));
    k.quad(faces[(i + 2) % 4], 8.8, 6.3, L(-0.05, 3.4, 0, 0, -H, 0));
    for (const s of [-1, 1]) k.part(k.low ? box(1.4, 1.0, 2.0) : rbox(1.4, 1.0, 2.0, 0.25), C.eraser, L(0, 0.5, s * 3.6), { vary: 0.04 });
    k.blob(x, z, 3.2, 11);
  });
  // a thimble of peas by the middle bench
  const tx = MINI.BAYS[1].x + 4.2, tz = MINI.BAYS[1].z - 6.6;
  k.part(lathe([[0.01, 0], [0.8, 0.02], [0.95, 1.4], [1.02, 1.55], [0.9, 1.6], [0.01, 1.3]], 14), C.steel, M(tx, 0, tz), {});
  for (let i = 0; i < 6; i++) k.part(ball(0.42, 6, 5), PAL.pea, M(tx + Math.cos(i * 2.1) * 0.45 * (i ? 1 : 0), 1.7 + (i ? 0 : 0.3), tz + Math.sin(i * 2.1) * 0.45 * (i ? 1 : 0)), { ao: false });
  for (let i = 0; i < 3; i++) k.part(ball(0.42, 6, 5), PAL.pea, M(tx + 1.3 + i * 0.7, 0.42, tz + 0.9 - i * 0.3), {});
  // dice as tee markers
  die(k, 3.6, -29.5, 0.3); die(k, 49, -29.5, -0.2);
  // the muddy bay sign the washer keeps cleaning, and its puddle
  const W = MINI.WASH;
  placard(k, 'wash', W.x, W.z - 3, 6.2, 4.1, 2.2);
  k.part(new THREE.CircleGeometry(3.2, 12).rotateX(-H), 0x4e3620, M(W.x - 0.5, 0.05, W.z - 1.2, 0, 0, 0, 1.3, 1, 0.8), { ao: false, vary: 0.12 });
  k.blob(W.x, W.z - 3, 7, 3);
}

// ---------------------------------------------------------------- the scoreboard: a pocket calculator propped on a clothes peg
export function scoreboard(k) {
  const { x: X, z: Z } = MINI.BOARD, lean = -0.27, G = mul(M(X, 0, Z), M(0, 0, 0, lean, 0, 0)), L = at(G);
  const w = 9.4, h = 14, d = 1.4, f = d / 2;
  k.part(rbox(w, h, d, 0.9, 2), 0x3a3f46, L(0, h / 2, 0), { vary: 0.03 });
  k.quad('calcTop', 8.2, 2.05, L(0, 12.45, f + 0.02));
  k.part(box(3.4, 0.8, 0.1), 0x4a2a1a, L(2.2, 10.85, f + 0.03), { ao: false });
  for (let i = 0; i < 4; i++) k.part(box(0.05, 0.8, 0.12), 0x8a6a4a, L(0.65 + i * 0.85, 10.85, f + 0.04), { ao: false });
  k.part(rbox(8.4, 3.1, 0.2, 0.3), 0x22262b, L(0, 8.6, f + 0.05), { ao: false });
  k.live(DYN.lcd, 7.7, 2.35, L(0, 8.6, f + 0.17));
  k.quad('calcStrip', 7.9, 1.95, L(0, 6.2, f + 0.02));
  const keys = [[0xe2422e, 0xd9dcdf, 0xd9dcdf, PAL.orange], [0xd9dcdf, 0xd9dcdf, 0xd9dcdf, PAL.orange], [0xd9dcdf, 0xd9dcdf, 0xd9dcdf, PAL.orange], [0xd9dcdf, 0xd9dcdf, 0xd9dcdf, PAL.orange]];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) k.part(k.low ? box(1.75, 0.95, 0.35) : rbox(1.75, 0.95, 0.35, 0.22), keys[r][c], L(-3.05 + c * 2.03, 4.45 - r * 1.15, f + 0.12), { ao: false, vary: 0.02 });
  // the clothes peg behind: two wooden prongs and a spring
  const P = mul(M(X, 0, Z - 4.7, 0, 0.12, 0), M(0, 0, 0, -0.42, 0, 0)), PL = at(P);
  for (const s of [-1, 1]) k.part(rbox(0.9, 0.55, 7.4, 0.25), C.wood, PL(s * 0.5, 1.4, -0.2), { vary: 0.05 });
  k.part(torus(0.55, 0.12, 5, 10), C.steel, PL(0, 1.4, 0.4, 0, H, 0), { ao: false });
  k.blob(X, Z - 1.6, 13, 9);
}

// ---------------------------------------------------------------- notes, rules, memos
export function paperwork(k) {
  const R = MINI.RULES;
  placard(k, 'rules', R.x, R.z, 8.4, 9.4, 2.6, { back: 0xf3d550 });
  pushpin(k, R.x, 11.75, R.z - 0.6, PAL.blue);
  k.blob(R.x, R.z, 10, 3);
  const N = MINI.NAP;   // the slacker's sugar cube
  k.part(rbox(2.6, 2.6, 2.6, 0.28, 1), 0xfbfbf6, M(N.x, 1.3, N.z - 2.6, 0, 0.35, 0), { vary: 0.14 });
  k.part(rbox(1.6, 1.6, 1.6, 0.2, 1), 0xfbfbf6, M(N.x + 2.4, 0.8, N.z - 3.2, 0, 0.9, 0), { vary: 0.14 });
  k.blob(N.x + 0.8, N.z - 2.8, 6, 4.5);
  // Gary's reserved spot, taped on the felt
  const I = MINI.INSPECT;
  k.quad('gary', 5.4, 1.8, M(I.x, 0.06, I.z + 4.6, -H));
  for (const [x, z, w, d] of [[0, -4, 9, 0.5], [-4.5, 0, 0.5, 8.5], [4.5, 0, 0.5, 8.5]]) k.part(plane(w, d).rotateX(-H), 0xf3e6bf, M(I.x + x, 0.055, I.z + z), { ao: false });
}

// ---------------------------------------------------------------- the pond, the greens, the ruler, the fence
export function fairway(k) {
  const P = MINI.POND, r = P.r;
  k.part(lathe([[0.01, 0], [r, 0], [r + 0.1, 0.25], [r + 0.12, 1.35], [r - 0.05, 1.55], [r - 0.35, 1.4], [r - 0.35, 0.3], [0.01, 0.3]], k.seg(28, 16)), 0xd9a53a,
    M(P.x, 0, P.z), { shade: (x, y, z) => 0.85 + 0.15 * (Math.sin(Math.atan2(z - P.z, x - P.x) * 40) > 0 ? 1 : 0) * (y > 0.3 ? 1 : 0) });
  k.part(disc(r - 0.3, k.seg(24, 14)).rotateX(-H), (x, y, z) => { const t = Math.hypot(x - P.x, z - P.z) / r; return t < 0.5 ? 0x63c6e6 : t < 0.8 ? 0x3c9fd0 : 0x2b7cb2; }, M(P.x, 1.05, P.z), { ao: false, vary: 0.03 });
  k.pool(P.x + 1.6, P.z - 1.4, 3.2, 1.2, 0x4a4a3a); k.pool(P.x - 2, P.z + 1.8, 2, 0.8, 0x403828);
  k.part(torus(0.85, 0.36, 6, 12), 0xd9a35a, M(P.x + 2.6, 1.15, P.z + 2.2, H), { ao: false });   // a cereal-hoop life ring
  // NO DIVING, and a cocktail umbrella
  toothpick(k, P.x - 4.4, P.z - 5.1, 6.6);
  k.part(box(3.8, 1.9, 0.06), 0xfbf8f0, M(P.x - 2.4, 5.4, P.z - 4.95), { ao: false });
  k.quad('noDiving', 3.8, 1.9, M(P.x - 2.4, 5.4, P.z - 4.9));
  const ux = P.x + 4.6, uz = P.z - 3.8, lean = 0.22;
  k.part(cyl(0.12, 0.12, 8, 5), C.toothpick, M(ux, 4, uz, 0, 0, -lean), { ao: false });
  const top = [ux + Math.sin(lean) * 7.4, 7.4 * Math.cos(lean), uz];
  k.part(cyl(0.05, 3.3, 1.3, 12, true), (x, y, z) => [PAL.pink, PAL.yellow, 0x6fd3c8, 0xfbf8f0][((Math.floor((Math.atan2(z - top[2], x - top[0]) + PI) / (2 * PI) * 12)) % 4 + 4) % 4],
    M(top[0], top[1] - 0.4, top[2], 0, 0, -lean), { ao: false, vary: 0.03 });
  k.blob(P.x, P.z, r * 2.8, r * 2.8);
  // the greens: coat buttons with toothpick flags in a hole
  const cols = [0xe9e1cf, 0xd94f3a, 0xf6c231], flags = [PAL.red, PAL.blue, 0xfbf8f0];
  MINI.GREENS.forEach((g, i) => {
    const R = g.r;
    k.part(lathe([[0.01, 0], [R, 0], [R * 1.02, 0.3], [R * 0.97, 0.55], [R * 0.82, 0.45], [R * 0.78, 0.32], [0.01, 0.32]], k.seg(30, 14)), cols[i], M(g.x, 0.03, g.z), { ao: false, vary: 0.04 });
    for (const [hx, hz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.part(disc(R * 0.09, 8).rotateX(-H), 0x3a2a1e, M(g.x + hx * R * 0.2, 0.37, g.z + hz * R * 0.2), { ao: false });
    pennant(k, g.x + R * 0.2, g.z - R * 0.2, 9, flags[i]);
    k.blob(g.x, g.z, R * 2.5, R * 2.5);
  });
  // the yardage marker: a wooden ruler along the right edge of the felt
  const rx = MINI.FELT.x1 + 2.2, rz = 34;
  k.part(rbox(3, 30, 0.35, 0.3), 0xd9ac6a, M(rx, 0.18, rz, -H), { ao: false, vary: 0.03 });
  k.quad('ruler', 29.6, 2.6, M(rx, 0.37, rz, -H, 0, H));
  k.blob(rx, rz, 5, 33);
  // the domino fence down the left, with Gary's gate
  const fx = MINI.BOUNDS.x0, G = MINI.GATE;
  for (let z = MINI.BOUNDS.z0 + 2, i = 0; z < MINI.BOUNDS.z1 - 6; z += 2.75, i++) {
    if (Math.abs(z - G.z) < 5.5) continue;
    const ry = (hash(i, 2, 3) - 0.5) * 0.12, rz = (hash(i, 5, 1) - 0.5) * 0.06, Gd = M(fx, 2.4, z, 0, ry, rz);
    k.part(k.low ? box(0.8, 4.8, 2.4) : rbox(0.8, 4.8, 2.4, 0.3, 1), i % 7 === 3 ? 0x2a2622 : 0xf4ecda, Gd, { vary: 0.03 });
    if (i % 7 !== 3) k.quad(i % 2 ? 'domino' : 'domino2', 2.2, 4.6, mul(Gd, M(0.41, 0, 0, 0, H, 0)));
  }
  k.blob(fx + 0.6, -3, 5, 112);
}

// ---------------------------------------------------------------- the Rat Cabin, cubed: a matchbox, by tier (tags c0..c4)
export const HOLE3_EYES = [MINI.CABIN.x + MINI.CABIN.w / 2 + 0.15, 0.95, MINI.HOLE3.z];
export function miniCabin(k) {
  const { x: X, z: Z, w, d } = MINI.CABIN, hx = X + w / 2, hz = MINI.HOLE3.z, bh = 4.4;
  // tier 0: a scrap of blue tarp over a toothpick ridge, a bottle cap on edge for a door
  {
    const g = plane(w + 1, d + 1.4, 8, 6).rotateX(-H), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getZ(i), t = Math.abs(v) / ((d + 1.4) / 2); p.setY(i, 3.4 * (1 - Math.pow(t, 0.85)) + 0.15 + 0.25 * wob(u * 2, 0, v * 2) * t); }
    g.computeVertexNormals();
    k.part(g, PAL.blue, M(X - 0.5, 0, Z), { tag: 'c0', vary: 0.08 });
    k.part(cyl(0.12, 0.12, w + 1.4, 5), C.toothpick, M(X - 0.5, 3.6, Z, 0, 0, H), { tag: 'c0', ao: false });
    k.part(prism([[-1.6, 0], [1.6, 0], [0, 3.0]], 0.1), 0x140d08, M(hx - 0.2, 0, Z, 0, H, 0), { tag: 'c0', ao: false });
    k.part(torus(1.3, 0.22, 5, 16), PAL.red, M(hx + 0.05, 1.45, hz, 0, H, 0), { tag: 'c0', ao: false });
  }
  // tier 1+: the matchbox, a door, a window, and the even smaller hole in its +x side
  k.part(rbox(w, bh, d, 0.25, 1), 0xd63a26, M(X, bh / 2, Z), { tag: 'c1', vary: 0.04 });
  k.part(box(w + 0.05, 0.5, d + 0.05), 0xf6c231, M(X, bh - 0.5, Z), { tag: 'c1', ao: false });
  k.part(box(0.1, bh - 1.2, d - 1.2), 0x6a3a1e, M(X - w / 2 - 0.03, bh / 2, Z), { tag: 'c1', vary: 0.2 });   // the striker
  k.quad('match', w - 0.6, d - 0.6, M(X, bh + 0.01, Z, -H), { tag: 'c1only' });
  k.part(rbox(1.7, 2.8, 0.2, 0.1), 0x7a4a2a, M(X - 2.2, 1.4, Z + d / 2 + 0.05), { tag: 'c1' });
  k.part(ball(0.14, 5, 4), C.gold, M(X - 1.65, 1.4, Z + d / 2 + 0.2), { tag: 'c1', ao: false });
  k.part(box(2.3, 1.7, 0.2), 0xf6ecd2, M(X + 1.7, 2.3, Z + d / 2 + 0.05), { tag: 'c1', ao: false });
  k.part(box(1.9, 1.3, 0.1), 0x2a3440, M(X + 1.7, 2.3, Z + d / 2 + 0.12), { tag: 'c1', ao: false });
  k.lit(plane(1.9, 1.3), C.glowWarm, M(X + 1.7, 2.3, Z + d / 2 + 0.19), { tag: 'c2' });
  k.pool(X + 1.7, Z + d / 2 + 2.2, 5, 4, 0x4a3214, 0, { tag: 'c2' });
  k.part(disc(0.62, 10), 0x0d0805, M(hx + 0.02, 0.95, hz, 0, H, 0), { tag: 'c1', ao: false });
  k.part(box(0.04, 0.95, 1.24), 0x0d0805, M(hx + 0.02, 0.48, hz), { tag: 'c1', ao: false });
  // tier 2+: a crinkled tin-foil roof
  {
    const g = plane(w + 1.4, d + 1.6, 10, 6).rotateX(-H), p = g.attributes.position, half = (d + 1.6) / 2;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getZ(i); p.setY(i, 2.2 * (1 - Math.abs(v) / half) + 0.2 * (hash(u, v, 1) - 0.5)); }
    g.computeVertexNormals();
    k.part(g, (x, y, z) => (hash(Math.round(x * 3), Math.round(y * 3), Math.round(z * 3)) > 0.6 ? 0xf4f8fb : 0xaab4bd), M(X, bh, Z), { tag: 'c2', vary: 0.12, ao: false });
    for (const s of [-1, 1]) k.part(prism([[-d / 2, 0], [d / 2, 0], [0, 2.1]], 0.1), 0xc9d0d6, M(X + s * (w / 2 - 0.05), bh, Z, 0, H, 0), { tag: 'c2', ao: false, vary: 0.1 });
  }
  // tier 3+: a lolly-stick porch with a string of lights
  {
    const pz = Z + d / 2 + 1.4;
    k.part(rbox(w + 1, 0.3, 2.6, 0.12), C.wood, M(X, 0.15, pz - 0.2), { tag: 'c3', vary: 0.05 });
    for (const s of [-1, 1]) k.part(cyl(0.12, 0.12, 4.6, 5), C.toothpick, M(X + s * (w / 2 + 0.2), 2.3, pz + 0.9), { tag: 'c3', ao: false });
    const pts = sag([X - w / 2 - 0.2, 4.5, pz + 0.9], [X + w / 2 + 0.2, 4.5, pz + 0.9], 0.9, 8);
    k.part(tube(pts, 0.05, 16, 3), C.ink, null, { tag: 'c3', ao: false });
    for (let i = 1; i < pts.length - 1; i++) k.lit(ball(0.24, 6, 4), PAL.bulbs[i % PAL.bulbs.length], M(pts[i][0], pts[i][1] - 0.25, pts[i][2]), { tag: 'c3' });
    k.pool(X, pz + 1.5, 12, 6, 0x4a3418, 0, { tag: 'c3' });
  }
  // tier 4: the sign and a flag
  {
    k.part(rbox(6.6, 2.2, 0.3, 0.3), C.woodDark, M(X, bh + 3.4, Z + 1.0), { tag: 'c4', ao: false });
    k.quad('ratCabin', 6.2, 2.05, M(X, bh + 3.4, Z + 1.17), { tag: 'c4' });
    k.part(cyl(0.1, 0.1, 4.5, 5), C.toothpick, M(X - 3.6, bh + 4.2, Z), { tag: 'c4', ao: false });
    const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(2, -0.6), new THREE.Vector2(0, -1.2)]);
    k.part(new THREE.ShapeGeometry(s), PAL.yellow, M(X - 3.5, bh + 6.3, Z), { tag: 'c4', ao: false });
  }
  k.blob(X, Z + 0.5, w + 5, d + 6);
}

// ---------------------------------------------------------------- MOW-E's dock: an upturned tin with its lid rolled up
export function dock(k) {
  const { x: X, z: Z } = MINI.DOCK, G = M(X, 0, Z, 0, 0.62, 0), L = at(G), w = 11, d = 9, h = 6;
  const band = (x, y, z) => (y > h * 0.45 && y < h * 0.7 ? 0xf6c231 : 0x2f6fbf);
  k.part(box(w, 0.4, d), C.tin, L(0, h, 0), { ao: false, vary: 0.04 });
  k.part(box(0.4, h, d), band, L(w / 2 - 0.2, h / 2, 0), { vary: 0.03 });
  for (const s of [-1, 1]) k.part(box(w, h, 0.4), band, L(0, h / 2, s * (d / 2 - 0.2)), { vary: 0.03 });
  k.part(plane(w - 0.8, h - 0.2).rotateY(-H), 0x1e2226, L(w / 2 - 0.45, h / 2, 0), { ao: false });
  k.part(plane(w, d).rotateX(H), 0x2a2f33, L(0, h - 0.21, 0), { ao: false });
  // the rolled-up lid on its key, over the opening
  k.part(cyl(0.85, 0.85, d + 0.4, 12), C.tin, L(-w / 2 - 0.2, h + 0.2, 0, H, 0, 0), { ao: false, shade: (x, y, z) => 0.85 + 0.15 * Math.sin(y * 9) });
  k.part(torus(0.9, 0.2, 5, 10), C.steel, L(-w / 2 - 0.2, h + 0.2, d / 2 + 0.6), { ao: false });
  // hazard stripes on the sill and the posts
  for (let i = 0; i < 8; i++) k.part(box(1.4, 0.14, d / 8), i % 2 ? 0xf6c231 : C.ink, L(-w / 2 - 0.4, 0.07, -d / 2 + (i + 0.5) * d / 8), { ao: false, vary: 0.02 });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.part(box(0.5, h / 6, 0.5), i % 2 ? 0xf6c231 : C.ink, L(-w / 2 + 0.05, (i + 0.5) * h / 6, s * (d / 2 - 0.05)), { ao: false, vary: 0.02 });
  k.blob(X + 0.6, Z, w + 5, d + 5, 0.62);
  // DAYS SINCE LAST MOW-E INCIDENT
  const sx = X + 9, sz = Z + 3;
  for (const s of [-1, 1]) k.part(cyl(0.14, 0.14, 9, 5), C.toothpick, M(sx + s * 3.3, 4.5, sz - 0.2), { ao: false });
  k.part(rbox(7.6, 5.6, 0.25, 0.25), C.ink, M(sx, 6.4, sz - 0.1), { ao: false });
  k.quad('incident', 7.2, 2.7, M(sx, 7.7, sz + 0.05));
  k.live(DYN.days, 3.2, 1.6, M(sx, 5.0, sz + 0.05));
  k.blob(sx, sz, 9, 3);
}

// ---------------------------------------------------------------- the wall: a memo and the staff roster, pinned up
export function wallNotes(k, wz) {
  for (const [id, x, y, w, h, pin] of [['memo', -13, 21.5, 6.4, 4.0, PAL.red], ['roster', 26, 22, 6, 6, PAL.blue]]) {
    k.part(box(w + 0.1, h + 0.1, 0.06), 0xfbf8f0, M(x, y, wz + 0.04, 0, 0, (hash(x, y, 1) - 0.5) * 0.08), { ao: false });
    k.quad(id, w, h, M(x, y, wz + 0.09, 0, 0, (hash(x, y, 1) - 0.5) * 0.08));
    pushpin(k, x, y + h / 2 - 0.5, wz + 0.1, pin);
  }
}

// ---------------------------------------------------------------- fairy lights between two pencils, on a taped battery pack
export function fairyLights(k) {
  const a = [-25.5, 17.4, -59], b = [50, 17.4, -59];
  for (const [p, col] of [[a, PAL.yellow], [b, PAL.blue]]) {
    k.part(rbox(2.6, 1.6, 4, 0.3, 1), C.eraser, M(p[0], 0.8, p[2]), { vary: 0.05 });
    k.part(cyl(0.45, 0.45, 15.6, 6), col, M(p[0], 9.2, p[2]), { vary: 0.03 });
    k.part(cyl(0.47, 0.47, 0.9, 8), C.steel, M(p[0], 1.9, p[2]), { ao: false });
    k.part(cyl(0.12, 0.45, 1.8, 6), 0xe9c48a, M(p[0], 17.9, p[2]), { ao: false });
    k.part(cyl(0.01, 0.12, 0.5, 6), 0x3a3a3a, M(p[0], 19.05, p[2]), { ao: false });
    k.blob(p[0], p[2], 5, 6);
  }
  const n = k.seg(24, 16), pts = sag(a, b, 6.2, n);
  k.part(tube(pts, 0.08, n * 2, 3), 0x24331f, null, { ao: false });
  for (let i = 1; i < n; i++) {
    const [x, y, z] = pts[i];
    k.part(cyl(0.2, 0.2, 0.45, 4), 0x24331f, M(x, y - 0.25, z), { ao: false });
    k.lit(ball(0.42, k.seg(6, 5), 4), PAL.bulbs[i % PAL.bulbs.length], M(x, y - 0.75, z, 0, 0, 0, 0.85, 1.2, 0.85));
    if (i % 2 === 0) k.pool(x, z + 2, 12, 9, 0x3a2810);
    if (i % 3 === 0) k.wallGlow(x, y - 4, 13, 12, 0x3c2a12);
  }
  // the battery pack: two AAs taped together, wired to the left pencil
  const bx = -33, bz = -61;
  for (const s of [-1, 1]) {
    k.part(cyl(0.72, 0.72, 5, 12), PAL.green, M(bx, 0.72, bz + s * 0.74, 0, 0, H), { vary: 0.03 });
    k.part(cyl(0.73, 0.73, 1.2, 12), 0xe0b04a, M(bx + 1.9, 0.72, bz + s * 0.74, 0, 0, H), { ao: false });
    k.part(cyl(0.3, 0.3, 0.3, 8), C.steel, M(bx + 2.65, 0.72, bz + s * 0.74, 0, 0, H), { ao: false });
  }
  for (const tx of [-1.2, 0.8]) k.part(box(0.9, 1.6, 3.1), 0xe7dcc0, M(bx + tx, 0.75, bz), { vary: 0.04 });
  k.part(tube([[bx + 2.8, 0.75, bz - 0.7], [bx + 4.5, 0.3, bz - 0.2], [a[0] - 1.5, 0.3, a[2] - 1], [a[0], 1.6, a[2] - 0.3]], 0.1, 16, 4), 0xd23a2a, null, { ao: false });
  k.part(tube([[bx - 2.6, 0.75, bz + 0.7], [bx - 3.2, 0.25, bz + 2.4], [a[0] - 2.5, 0.25, a[2] + 2], [a[0], 1.4, a[2] + 0.3]], 0.1, 16, 4), C.ink, null, { ao: false });
  k.blob(bx, bz, 8, 5);
}

// ---------------------------------------------------------------- glowing mushrooms in the dirt
export function mushrooms(k) {
  const spots = [[-57, 12, 0x8ff7d0], [58, -24, 0x9fe0ff], [-50, -61, 0xffc48a], [58, 48, 0x8ff7d0], [-25, 58, 0x9fe0ff]];
  for (const [x, z, c] of (k.low ? spots.slice(0, 2) : spots)) {
    for (let i = 0; i < 3; i++) {
      const mx = x + [0, 1.6, -1.2][i], mz = z + [0, 0.8, 1.3][i], h = [3.2, 2.1, 1.5][i], r = [1.5, 1.0, 0.75][i], lean = [0.08, -0.2, 0.25][i];
      k.part(cyl(0.22 * r, 0.32 * r, h, 5), 0xf1e6cc, M(mx, h / 2, mz, 0, 0, lean), { vary: 0.05 });
      k.lit(new THREE.SphereGeometry(r, k.seg(9, 6), 3, 0, PI * 2, 0, PI / 2).scale(1, 0.75, 1), c, M(mx - Math.sin(lean) * h, h * Math.cos(lean) - 0.05, mz, 0, 0, lean));
      k.part(disc(r * 0.98, k.seg(9, 6)).rotateX(H), 0x6a5a48, M(mx - Math.sin(lean) * h, h * Math.cos(lean) - 0.06, mz, 0, 0, lean), { ao: false });
    }
    const pc = new THREE.Color(c).multiplyScalar(0.28).getHex();
    k.pool(x, z + 0.5, 11, 10, pc);
    k.blob(x, z + 0.6, 4, 4);
  }
}

// ---------------------------------------------------------------- scale props round the edges (dropped on Low)
export function clutter(k) {
  // a soda can on its side
  const cx = 57, cz = 20;
  const ca = 0.3, along = (x, z) => -(x - cx) * Math.sin(ca) + (z - cz) * Math.cos(ca);
  k.part(cyl(3.3, 3.3, 11.6, 22, false, 8), (x, y, z) => { const t = along(x, z); return Math.abs(t) > 5.5 ? C.tin : t > 1.2 && t < 2.8 ? 0xfff4dc : t < -3.6 ? 0xe0601d : 0xf39a2c; }, mul(M(cx, 3.3, cz, 0, -ca, 0), M(0, 0, 0, H, 0, 0)), { ao: false, vary: 0.03 });
  k.part(torus(0.6, 0.15, 4, 8), C.steel, mul(M(cx, 3.3, cz, 0, -ca, 0), M(0, 1.4, 5.85)), { ao: false });
  k.blob(cx, cz, 9, 14, 0.3);
  // a clothes peg, a safety pin, a bottle cap, buttons, a pencil stub
  { const G = M(-47, 0.5, 46, 0, 0.7, 0), L = at(G);
    for (const s of [-1, 1]) k.part(rbox(0.9, 0.6, 7.2, 0.25), C.wood, L(s * 0.48, 0.3, 0, 0, s * 0.04, 0), { vary: 0.05 });
    k.part(torus(0.5, 0.11, 5, 10), C.steel, L(0, 0.3, 0.5, 0, H, 0), { ao: false }); k.blob(-47, 46, 4, 8, 0.7); }
  k.part(tube([[0, 0, 0], [4.6, 0, 0.15], [4.9, 0, 0.6], [4.6, 0, 1.05], [0.6, 0, 0.6], [0, 0, 0.3]].map(([x, y, z]) => [x - 51, 0.18, z + 2]), 0.09, 24, 4, true), C.steel, null, { ao: false });
  k.part(rbox(1.0, 0.4, 0.8, 0.15), C.steel, M(-46.2, 0.25, 2.6), { ao: false });
  bottleCap(k, 50, 0, -19, PAL.red);
  for (const [x, z, r, c] of [[-46, 55, 0.9, 0x3b8fe0], [36, 54, 1.1, 0x7a4a2a], [-14, -47, 0.8, 0xe9e1cf]]) {
    k.part(cyl(r, r, 0.3, 14), c, M(x, 0.15, z), { ao: false });
    for (const [hx, hz] of [[-1, 0], [1, 0]]) k.part(disc(r * 0.13, 6).rotateX(-H), 0x23201e, M(x + hx * r * 0.28, 0.31, z + hz), { ao: false });
  }
  { const G = M(-38, 0.45, 57, 0, -0.35, H), L = at(G);
    k.part(cyl(0.45, 0.45, 5, 6), PAL.yellow, L(0, 0, 0), { ao: false });
    k.part(cyl(0.47, 0.47, 0.8, 8), C.steel, L(0, 2.9, 0), { ao: false });
    k.part(cyl(0.45, 0.45, 0.8, 8), C.eraser, L(0, 3.6, 0), { ao: false });
    k.part(cyl(0.45, 0.06, 1.5, 6), 0xe9c48a, L(0, -3.2, 0), { ao: false });
    k.blob(-38, 57, 7, 2.5, -0.35); }
  // a spilled box of matches
  { const mx = 47, mz = 49;
    k.part(rbox(5.3, 1.6, 3.6, 0.2), 0x7a4a2a, M(mx, 0.8, mz, 0, 0.4, 0), { vary: 0.08 });
    k.quad('match', 5.0, 3.3, M(mx, 1.62, mz, -H, 0, 0.4));
    k.part(box(4.6, 1.1, 3.2), 0xf3e3bf, M(mx - 3.0, 0.55, mz + 1.6, 0, 0.4, 0), { vary: 0.04 });
    for (let i = 0; i < 7; i++) matchstick(k, mx - 4 - i * 0.9 + hash(i, 1, 2) * 2, 0.13, mz + 3.5 + hash(i, 4, 1) * 3, hash(i, 7, 7) * 2.4);
    k.blob(mx - 1.6, mz + 1.6, 11, 8, 0.4); }
  // a lost golf ball, half buried
  { const gx = -55, gz = 50;
    golfBall(k, gx, 0.6, gz, MINI.GOLF_R, 20);
    k.part(lathe([[3.4, 0], [2.6, 0.45], [2.05, 0.7], [1.9, 0.72]], 16), PAL.dirt, M(gx, 0, gz), { ao: false, vary: 0.1 });
    k.blob(gx, gz, 8, 8); }
  // a playing card, dropped face up
  k.part(box(6.4, 0.05, 8.9), 0xfbf8f0, M(52, 0.03, 36 + 18, 0, 0.5, 0), { ao: false });
  k.quad('cardK', 6.3, 8.8, M(52, 0.07, 54, -H, 0, 0.5));
}

