// Range Rat²: the cast.
//   createMice({ low }) -> { group, m: MouseState[MICE], flush(dt, t), calm, meshes, stats() }
// m[i] is a plain object show.js writes and flush() turns into instance matrices, once a frame. stage.js reads only
// on, x, y, z and scale (the contact shadow).
//
// Every mouse is a row of instances in a few shared InstancedMeshes (one kit material, castkit.js): torso, head, lids,
// ears (2 each), arms (2), legs (2), tail, the held item, and one mesh per hat shape, filled with only the mice that
// wear it. Per-instance colours give each mouse its fur and its vest / polo / cap colour; per-instance selectors pick
// the outfit, the shoes, the face (expression x brows) and the item from variants baked into the same geometry.
//
// MouseState (show.js writes these; flush reads them):
//   on, x, y, z, yaw, scale        where; yaw 0 faces +z (the camera)
//   fur, cloth                     hex colours          hat: HAT.*   outfit: OUTFIT.*   shoes: 0 boots, 1 golf, 2 black
//   girth                          torso width (Gary is round)                          item: ITEM.*
//   clip, rate                     clips.js name, and clip seconds per second (walk-type clips: stride cycles per s)
//   expr, brow                     -1: the clip's own, else clips.js EXPR / BROW
//   look, lx, ly, lz               0..1: how much the head turns to look at (lx, ly, lz)
//   noblink, squish, straight      no blinking; extra flatten (1 = none); stand up straight (inspection)
// After a flush: hx, hy, hz is the right paw (where the held item is), headY the top of the head.
import * as THREE from 'three';
import { MICE, PAL, ROLES } from './layout.js';
import { CLIPS, newPose, resetPose, blink } from './clips.js';
import { kitGeo, kitMesh, maskOf } from './castkit.js';

export const HAT = { none: 0, cap: 1, hard: 2, visor: 3, bowler: 4 };
export const OUTFIT = { vest: 0, mattress: 1, potlid: 2, polo: 3, suit: 4 };
export const ITEM = { none: 0, thimble: 1, washer: 2, club: 3, clipboard: 4, broom: 5, cheese: 6 };
const HANG = [false, true, false, false, true, false, true];   // items that stay upright in the paw (by ITEM id)

// The skeleton (cm at scale 1): hip height, neck above the hip, shoulder, arm length to the paw centre, tail root.
const HIP = 1.3, NECK = 2.72, SHX = 1.14, SHY = 2.25, ARM = 1.36, LEGX = 0.6, TAILY = 0.45, TAILZ = -1.2;
const EYE = { x: 0.56, y: 1.4, z: 1.2, r: 0.43 };
const LID = { y: EYE.y + EYE.r * 1.2, z: 0 };
const EARS = { x: 0.95, y: 2.0, z: -0.25 };
const PINK = 0xf29bb5, NOSE = 0xee7593, PAW = 0xf1b0a6, TAILC = 0xe9a3a6, DARK = 0x2a1d1b, WHITE = 0xfbf8f0;

const hyp = (a, b) => Math.sqrt(a * a + b * b);   // Math.hypot boxes its arguments: not in a frame loop
const sph = (r, w, h, ...a) => new THREE.SphereGeometry(r, w, h, ...a);
const cyl = (a, b, h, n, open = false, s = 0, l = Math.PI * 2) => new THREE.CylinderGeometry(a, b, h, n, 1, open, s, l);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const quad = (w, h) => new THREE.PlaneGeometry(w, h);
const disc = (r, n, s = 0, l = Math.PI * 2) => new THREE.CircleGeometry(r, n, s, l);
const lathe = (pts, n, s = 0, l = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n, s, l);

// The pear, as a lathe profile (r, y) from the hips. The vest follows it, a little proud.
const PEAR = [[0, -0.6], [1.15, -0.2], [1.47, 0.8], [1.22, 1.85], [0.72, 2.72], [0, 3.05]];
const VEST = [[1.5, 0.45], [1.58, 0.95], [1.33, 1.9], [1.0, 2.42]];
function torsoGeo(lo) {
  const n = lo ? 6 : 10, gap = 0.62, arc = Math.PI * 2 - gap * 2, staff = maskOf(v => v <= 2);
  const belly = (x, y, z) => (z > 0.4 && y > -0.2 && y < 2.4 ? 1 + 0.5 * Math.min(1, (z - 0.4) / 0.6) : 1);
  return kitGeo([
    { g: lathe(PEAR, n), t: 1, kf: belly },
    { g: lathe(VEST, lo ? 5 : 9, gap, arc), t: 2 },                                                       // the vest
    { g: lathe([[1.65, 0.92], [1.61, 1.18]], lo ? 5 : 10, gap, arc), c: 0xf3ee9a, ma: staff },               // hi-vis tape
    { g: lo ? quad(2.3, 2.5) : box(2.3, 2.5, 0.8), y: 1.4, z: lo ? -1.95 : -1.6, ry: lo ? Math.PI : 0, c: 0xdfe8f2, ma: maskOf(v => v === 1) },                       // a mattress on its back
    { g: disc(0.95, 7), y: 1.45, z: 1.45, rx: -0.2, c: PAL.tin, ma: maskOf(v => v === 2) },   // a pot lid
    { g: lo ? quad(0.75, 1.35) : box(0.75, 1.35, 0.2), y: 1.65, z: lo ? 1.28 : 1.18, rx: -0.3, c: WHITE, ma: maskOf(v => v === 4) },            // shirt front and tie
    { g: lo ? quad(0.3, 1.15) : box(0.3, 1.15, 0.12), y: 1.5, z: lo ? 1.4 : 1.34, rx: -0.3, c: 0xc8302a, ma: maskOf(v => v === 4) },
  ]);
}

// Faces: isel.y = expr * 3 + brow. Eyes, brows and mouths are decals on the head (discs and quads facing out).
const ex = (...e) => maskOf(v => e.includes(Math.floor(v / 3)));
const br = b => maskOf(v => v % 3 === b);
// The head is an ellipsoid at (0, HC, 0) with radii HR; surfZ is its front surface at (x, y).
const HC = 1.15, HR = [1.53, 1.36, 1.42];
const surfZ = (x, y) => HR[2] * Math.sqrt(Math.max(0, 1 - (x / HR[0]) ** 2 - ((y - HC) / HR[1]) ** 2));
// The muzzle: an ellipsoid at (0, MC.y, MC.z) with radii MR.
const MC = { y: 0.72, z: 1.08 }, MR = [0.92, 0.64, 0.82];
const mouthZ = y => MC.z + MR[2] * Math.sqrt(Math.max(0, 1 - ((y - MC.y) / MR[1]) ** 2)) + 0.025;
function headGeo(lo) {
  const P = [], open = ex(0, 1, 2, 4), ez = surfZ(EYE.x, EYE.y) + 0.08;
  P.push({ g: sph(1, lo ? 7 : 10, lo ? 4 : 8), y: HC, sx: HR[0], sy: HR[1], sz: HR[2], t: 1 });
  P.push({ g: sph(1, lo ? 5 : 6, lo ? 3 : 4), y: MC.y, z: MC.z, sx: MR[0], sy: MR[1], sz: MR[2], t: 1, k: 1.42 });   // muzzle
  P.push({ g: sph(0.3, lo ? 4 : 5, lo ? 2 : 3), y: 0.93, z: 1.86, sx: 1.15, sy: 0.9, c: NOSE });
  for (const s of [-1, 1]) {
    const ry = s * 0.36, rx = -0.2, e = { x: s * EYE.x, y: EYE.y, rx, ry };
    P.push({ g: disc(EYE.r, lo ? 7 : 10), ...e, z: ez, sx: 0.86, sy: 1.18, c: WHITE, mb: open });                       // the white
    P.push({ g: disc(EYE.r * 0.74, lo ? 6 : 8), ...e, x: s * (EYE.x - 0.05), y: EYE.y - 0.03, z: ez + 0.03, sx: 0.88, sy: 1.15, c: 0x17110f, mb: open });   // pupil
    P.push({ g: disc(0.11, lo ? 4 : 6), ...e, x: s * EYE.x - 0.06 * s - 0.04, y: EYE.y + 0.13, z: ez + 0.06, c: WHITE, mb: open });   // the shine
    if (!lo) P.push({ g: disc(0.055, 4), ...e, x: s * (EYE.x - 0.17), y: EYE.y - 0.16, z: ez + 0.06, c: WHITE, mb: open });
    for (const r of [-0.8, 0.8]) P.push({ g: quad(0.6, 0.12), ...e, z: ez + 0.02, rz: r, c: DARK, mb: ex(3) });   // X eyes
    if (!lo) P.push({ g: disc(0.26, 6), x: s * 0.86, y: 0.82, z: surfZ(0.86, 0.82) + 0.07, ry: s * 0.62, sy: 0.75, c: 0xf6a3b4 });   // blush
    // Brows: calm, cross (inner ends down), worried (inner ends up). s * rz > 0 raises the outer end.
    const by = 2.0, bz = surfZ(EYE.x, by) + 0.02;
    P.push({ g: quad(0.6, 0.14), x: s * EYE.x, y: by, z: bz, rx: -0.75, ry, rz: s * 0.1, t: 1, k: 0.45, mb: br(0) });
    P.push({ g: quad(0.64, 0.16), x: s * (EYE.x + 0.03), y: by - 0.06, z: bz + 0.04, rx: -0.75, ry, rz: s * 0.45, t: 1, k: 0.4, mb: br(1) });
    P.push({ g: quad(0.6, 0.14), x: s * EYE.x, y: by + 0.1, z: bz - 0.06, rx: -0.75, ry, rz: -s * 0.4, t: 1, k: 0.45, mb: br(2) });
    if (!lo) for (const a of [-0.14, 0.1]) P.push({ g: quad(1.45, 0.06), x: s * 1.35, y: 0.82 + a, z: 1.5, rx: -0.5, ry: s * 0.35, rz: s * a * 1.3, c: 0x3b3230 });   // whiskers
  }
  // Mouths. 0 smile (with buck teeth), 1 open, 2 grimace, 3 KO, 4 flat.
  const my = 0.46, mz = mouthZ(my), rx = 0.5;
  P.push({ g: new THREE.TorusGeometry(0.25, 0.055, 2, lo ? 3 : 4, Math.PI), y: my + 0.06, z: mz, rx, rz: Math.PI, c: DARK, mb: ex(0) });
  P.push({ g: quad(0.3, 0.24), y: 0.25, z: mouthZ(0.25) - 0.01, rx: 0.9, c: WHITE, mb: ex(0) });
  P.push({ g: disc(0.36, lo ? 6 : 9), y: my - 0.05, z: mz, rx, sy: 1.2, c: 0x4a1a1c, mb: ex(1) });
  P.push({ g: disc(0.2, lo ? 4 : 6), y: my - 0.27, z: mz + 0.01, rx, sy: 0.6, c: 0xee8090, mb: ex(1) });
  P.push({ g: quad(0.34, 0.16), y: my + 0.28, z: mouthZ(my + 0.28) + 0.005, rx: 0.2, c: WHITE, mb: ex(1) });
  P.push({ g: quad(0.8, 0.32), y: my, z: mz, rx, c: 0x4a1a1c, mb: ex(2) });
  P.push({ g: quad(0.72, 0.13), y: my, z: mz + 0.01, rx, c: WHITE, mb: ex(2) });
  P.push({ g: disc(0.2, lo ? 5 : 7), y: my, z: mz, rx, c: 0x4a1a1c, mb: ex(3) });
  P.push({ g: quad(0.22, 0.36), x: 0.17, y: my - 0.22, z: mouthZ(my - 0.22) + 0.01, rx: 0.8, c: 0xee8090, mb: ex(3) });
  P.push({ g: quad(0.5, 0.08), y: my, z: mz, rx, c: DARK, mb: ex(4) });
  return kitGeo(P);
}

const HATS = [null,
  lo => [{ g: sph(1.3, lo ? 7 : 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), y: 2.0, z: -0.1, sx: 1.05, sy: 0.72, sz: 1.0, rx: -0.15, t: 2 },   // cap
    { g: disc(0.95, lo ? 5 : 7, 0, Math.PI), y: 2.12, z: 0.95, rx: -Math.PI / 2 - 0.2, rz: Math.PI, sy: 1.1, t: 2, k: 0.8 }],
  lo => [{ g: sph(1.45, lo ? 7 : 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), y: 1.9, z: -0.05, sx: 1.05, sy: 0.85, sz: 1.05, rx: -0.12, c: 0xf6c231 },   // hard hat
    { g: disc(1.78, lo ? 8 : 10), y: 1.93, z: 0.05, rx: -Math.PI / 2 - 0.12, c: 0xe8ab1c },
    ...(lo ? [] : [{ g: box(0.34, 0.28, 2.2), y: 3.05, z: -0.15, rx: -0.12, c: 0xffd75a }])],
  lo => [{ g: cyl(1.38, 1.42, 0.4, lo ? 8 : 10, true), y: 2.05, z: -0.05, sz: 0.94, rx: -0.12, t: 2 },   // visor
    { g: disc(1.2, lo ? 5 : 7, 0, Math.PI), y: 2.02, z: 0.95, rx: -Math.PI / 2 - 0.1, rz: Math.PI, sy: 0.95, t: 2, k: 0.82 }],
  lo => [{ g: sph(1.2, lo ? 6 : 8, lo ? 3 : 4, 0, Math.PI * 2, 0, Math.PI * 0.55), y: 2.3, z: -0.08, sy: 1.08, c: 0x2b2622 },   // bowler
    { g: disc(1.75, lo ? 9 : 12), y: 2.31, z: -0.06, rx: -Math.PI / 2 - 0.1, c: 0x2b2622 },
    { g: cyl(1.23, 1.23, 0.26, lo ? 7 : 8, true), y: 2.44, z: -0.08, c: 0x7a2a22 }],
];

function earGeo(lo) {
  if (lo) return kitGeo([{ g: disc(1.12, 7), y: 0.92, z: 0.02, t: 1 }, { g: disc(1.12, 7), y: 0.92, z: -0.02, ry: Math.PI, t: 1, k: 0.9 },
    { g: disc(0.8, 6), y: 0.95, z: 0.05, c: PINK }]);
  return kitGeo([{ g: cyl(1.12, 1.12, 0.26, 9), y: 0.92, rx: Math.PI / 2, sx: 1, t: 1 },
    { g: disc(0.8, lo ? 6 : 10), y: 0.95, z: 0.14, c: PINK }]);
}
// Lids hinge at the top of the eyes (the lid frame's origin), so scaling y closes them from the top down.
function lidGeo(lo) {
  const P = [], ez = surfZ(EYE.x, EYE.y) + 0.17;
  for (const s of [-1, 1]) {
    P.push({ g: disc(EYE.r * 1.1, lo ? 8 : 10), x: s * EYE.x, y: -EYE.r * 1.2, z: ez, rx: -0.2, ry: s * 0.36, sx: 0.9, sy: 1.22, t: 1, k: 0.92 });
    P.push({ g: quad(0.8, 0.1), x: s * EYE.x, y: -EYE.r * 2.38, z: ez + 0.01, rx: -0.2, ry: s * 0.36, c: DARK });   // the lash line: the lid's edge
  }
  return kitGeo(P);
}
function armGeo(lo) {
  return kitGeo([{ g: cyl(0.34, 0.28, 1.3, lo ? 4 : 5, true), y: -0.62, t: 1 },
    { g: sph(0.46, lo ? 4 : 5, lo ? 2 : 3), y: -ARM, sy: 1.0, sz: 0.9, c: PAW }]);
}
// Shoes are tinted per instance (the legs' cloth colour): work boots, golf shoes, Gary's black ones.
export const SHOES = [0x7a4a26, 0xf4f1e6, 0x26211e];
function legGeo(lo) {
  const P = [{ g: cyl(0.36, 0.32, 0.8, lo ? 4 : 5, true), y: -0.4, t: 1 },
    { g: sph(0.52, lo ? 4 : 6, 3), y: -0.98, z: 0.3, sx: 1.1, sy: 0.82, sz: 1.5, t: 2 }];
  return kitGeo(P);
}
function tailGeo(lo) {
  const pts = [[0, 0, 0], [0, -0.3, -1.1], [0, 0.0, -2.3], [0, 0.85, -3.15], [0, 1.95, -3.05], [0, 2.45, -2.3]].map(p => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(pts), tub = lo ? 3 : 6, rad = 3;
  const g = new THREE.TubeGeometry(curve, tub, 0.22, rad, false);
  const P = g.attributes.position, c = new THREE.Vector3();   // taper toward the tip
  for (let i = 0; i <= tub; i++) {
    curve.getPointAt(i / tub, c); const k = 1 - 0.65 * i / tub;
    for (let j = 0; j <= rad; j++) { const n = i * (rad + 1) + j; P.setXYZ(n, c.x + (P.getX(n) - c.x) * k, c.y + (P.getY(n) - c.y) * k, c.z + (P.getZ(n) - c.z) * k); }
  }
  g.computeVertexNormals();
  return kitGeo([{ g, c: TAILC }]);
}
function itemGeo(lo) {
  const on = v => maskOf(x => x === v);
  return kitGeo([
    // 1 thimble (upright, hanging under the paw), heaped with peas
    { g: cyl(0.78, 0.64, 1.2, lo ? 5 : 7, lo), y: -1.4, z: 0.35, c: 0xc3c9cf, ma: on(1) },
    { g: disc(0.66, 6), y: -0.78, z: 0.35, rx: -Math.PI / 2, c: PAL.pea, ma: on(1) },
    // 2 pressure washer: the gun, its little red tank, the wand along the arm, the nozzle
    { g: box(0.55, 0.8, 0.6), y: -0.12, z: 0.1, c: 0xf6c231, ma: on(2) },
        { g: cyl(0.08, 0.08, 2.3, 4, true), y: -1.65, c: PAL.steel, ma: on(2) },
    { g: cyl(0.15, 0.1, 0.4, 4, true), y: -2.9, c: PAL.black, ma: on(2) },
    // 3 a matchstick club
    { g: cyl(0.09, 0.09, 2.2, 4, true), y: -1.0, c: 0xead2a6, ma: on(3) },
    { g: lo ? box(0.4, 0.55, 0.4) : sph(0.27, 4, 3), y: -2.2, sy: lo ? 1 : 1.35, c: 0xd8402a, ma: on(3) },
    // 4 clipboard, held up toward the face
    { g: lo ? quad(1.45, 1.8) : box(1.45, 1.8, 0.1), y: 0.15, z: 0.5, rx: -2.2, c: PAL.wood, ma: on(4) },
    { g: quad(1.25, 1.5), y: 0.21, z: 0.45, rx: -2.2 + Math.PI, c: WHITE, ma: on(4) },
    { g: quad(1.25, 1.5), y: 0.1, z: 0.56, rx: -2.2, c: WHITE, ma: on(4) },
    // 5 broom
    { g: cyl(0.08, 0.08, 3.0, 4, true), y: -0.9, c: PAL.woodDark, ma: on(5) },
    { g: box(1.25, 0.62, 0.38), y: -2.6, c: 0xd9b25a, ma: on(5) },
    // 6 a wedge of cheese
    { g: cyl(1.25, 1.25, 0.85, 3), y: 0.15, z: 0.65, ry: 0.5, c: PAL.cheese, ma: on(6) },
  ]);
}


export function createMice({ low = false } = {}) {
  const group = new THREE.Group(); group.name = 'ratsq-mice';
  const N = MICE;
  const torso = kitMesh(torsoGeo(low), N, 'torso'), head = kitMesh(headGeo(low), N, 'head'), lids = kitMesh(lidGeo(low), N, 'lids');
  const ears = kitMesh(earGeo(low), N * 2, 'ears'), arms = kitMesh(armGeo(low), N * 2, 'arms'), legs = kitMesh(legGeo(low), N * 2, 'legs');
  const tail = kitMesh(tailGeo(low), N, 'tail'), items = kitMesh(itemGeo(low), N, 'items');
  const hats = HATS.map((f, k) => (f ? kitMesh(kitGeo(f(low)), N, 'hat' + k) : null));
  const all = [torso, head, lids, ears, arms, legs, tail, items, ...hats.filter(Boolean)];
  for (const k of all) group.add(k.mesh);

  const m = Array.from({ length: N }, (_, i) => ({
    on: i < ROLES.length, x: ROLES[i]?.home[0] ?? 0, y: 0, z: ROLES[i]?.home[1] ?? 0, yaw: 0, scale: 1, girth: 1,
    fur: PAL.fur[i % PAL.fur.length], cloth: PAL.orange, hat: HAT.cap, outfit: OUTFIT.vest, shoes: 0, item: ITEM.none,
    clip: 'idle', rate: 1, ct: 0, _clip: '', expr: -1, brow: -1, look: 0, lx: 0, ly: 0, lz: 0,
    noblink: false, squish: 1, straight: false, seed: ((i * 0.618034) % 1), hx: 0, hy: 0, hz: 0, headY: 6.5,
    _fur: -1, _cloth: -1, _shoes: -1,
  }));

  const pose = newPose();
  const X = new THREE.Matrix4(), R = new THREE.Matrix4(), P = new THREE.Matrix4(), B = new THREE.Matrix4(), H = new THREE.Matrix4(), A = new THREE.Matrix4(), O = new THREE.Matrix4();
  const I = new THREE.Matrix4(), hatN = new Int32Array(HATS.length);
  const V = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), W = new THREE.Vector3();
  // out = parent * T(x, y, z) * R(euler) * S(sx, sy, sz)
  const bone = (out, parent, x, y, z, rx, ry, rz, order, sx = 1, sy = 1, sz = 1) => {
    X.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, order)), S.set(sx, sy, sz));
    return out.multiplyMatrices(parent, X);
  };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const clampA = (v, a) => (v < -a ? -a : v > a ? a : v);
  const api = { group, m, calm: false, meshes: all.map(k => k.mesh), flush, stats };

  function flush(dt, t) {
    const calm = api.calm;
    hatN.fill(0);
    let itemN = 0, top = 0;
    for (let i = 0; i < N; i++) {
      const s = m[i];
      if (!s.on) { torso.hide(i); head.hide(i); lids.hide(i); tail.hide(i); for (let j = 0; j < 2; j++) { ears.hide(2 * i + j); arms.hide(2 * i + j); legs.hide(2 * i + j); } continue; }
      top = i + 1;
      if (s._fur !== s.fur) { s._fur = s.fur; torso.fur(i, s.fur); head.fur(i, s.fur); lids.fur(i, s.fur); tail.fur(i, s.fur); for (let j = 0; j < 2; j++) { ears.fur(2 * i + j, s.fur); arms.fur(2 * i + j, s.fur); legs.fur(2 * i + j, s.fur); } }
      if (s._cloth !== s.cloth) { s._cloth = s.cloth; torso.cloth2(i, s.cloth); }
      if (s._shoes !== s.shoes) { s._shoes = s.shoes; legs.cloth2(2 * i, SHOES[s.shoes] ?? SHOES[0]); legs.cloth2(2 * i + 1, SHOES[s.shoes] ?? SHOES[0]); }
      if (s.clip !== s._clip) { s._clip = s.clip; s.ct = 0; } else s.ct += dt * s.rate;
      resetPose(pose);
      (CLIPS[s.clip] ?? CLIPS.idle)(pose, s.ct, s.seed);
      const p = pose;
      // Overlays: blinks, the look-at, inspection posture, the face the show asks for, Reduce Motion.
      if (!s.noblink) p.lid = Math.max(p.lid, blink(t, s.seed));
      if (s.straight) { p.lean = Math.min(p.lean, 0.04); p.sq = Math.max(p.sq, 1.03); }
      if (s.expr >= 0) p.expr = s.expr;
      if (s.brow >= 0) p.brow = s.brow;
      let sq = p.sq * s.squish;
      if (calm) { sq = 1; p.lift *= 0.5; p.bob *= 0.6; }
      if (s.look > 0) {
        const sc = s.scale, hyW = s.y + (HIP + NECK + 1.2) * sc;
        let want = wrap(Math.atan2(s.lx - s.x, s.lz - s.z) - s.yaw);
        const turn = clampA(want, 1.25), rest = clampA(want - turn, 0.9);
        const pitch = clampA(-Math.atan2(s.ly - hyW, hyp(s.lx - s.x, s.lz - s.z)), 0.9);
        const w = s.look;
        p.hy += (turn - p.hy) * w; p.twist += (rest - p.twist) * w; p.hp += (pitch - p.hp) * w; p.hr *= 1 - w;
      }
      const sc = s.scale, fl = p.flat;
      // Root: on the ground at (x, z), facing yaw; flat tips it about the feet; squash keeps the volume.
      const sxz = sc / Math.sqrt(sq);
      bone(R, I, s.x, s.y + p.lift * sc + Math.abs(fl) * 1.25 * sc, s.z, -fl * Math.PI / 2, s.yaw, 0, 'YXZ', sxz, sc * sq, sxz);
      bone(P, R, 0, HIP + p.bob, 0, p.lean, p.twist, p.roll, 'YXZ');
      torso.put(i, bone(B, P, 0, 0, 0, 0, 0, 0, 'XYZ', s.girth, 1, s.girth));
      torso.pick(i, s.outfit);
      bone(H, P, 0, NECK, 0.05 * s.girth, p.hp, p.hy, p.hr, 'YXZ');
      head.put(i, H); head.pick(i, 0, p.expr * 3 + p.brow);
      if (s.hat) { const hm = hats[s.hat], k = hatN[s.hat]++; hm.put(k, H); hm.cloth2(k, s.cloth); }
      if (p.lid > 0.04) lids.put(i, bone(O, H, 0, LID.y, LID.z, 0, 0, 0, 'XYZ', 1, Math.min(1, p.lid), 1)); else lids.hide(i);
      for (let j = 0; j < 2; j++) {
        const sd = j ? 1 : -1, fl2 = j ? p.earL : p.earR;
        ears.put(2 * i + j, bone(O, H, sd * EARS.x, EARS.y, EARS.z, -fl2, -sd * 0.3, -sd * (0.42 + 0.3 * Math.max(0, fl2)), 'XYZ'));
        const f = j ? p.aLF : p.aRF, o = j ? p.aLO : p.aRO;
        bone(A, P, sd * SHX * s.girth, SHY, 0.05, -f, 0, sd * (o + 0.22), 'ZYX');   // a stubby splay, clear of the vest
        arms.put(2 * i + j, A);
        if (!j) {   // the right paw: where the item is
          V.set(0, -ARM, 0).applyMatrix4(A); s.hx = V.x; s.hy = V.y; s.hz = V.z;
          if (s.item) {
            if (HANG[s.item]) { W.copy(V); bone(O, I, W.x, W.y, W.z, 0, s.yaw + p.twist, 0, 'YXZ', sc, sc, sc); }
            else bone(O, A, 0, -ARM, 0, 0, 0, 0, 'XYZ');
            items.put(itemN, O); items.pick(itemN, s.item); itemN++;
          }
        }
        const lf = j ? p.lLF : p.lRF;
        legs.put(2 * i + j, bone(O, R, sd * LEGX, HIP, 0, -lf, 0, sd * p.lO, 'ZYX'));
      }
      tail.put(i, bone(O, P, 0, TAILY, TAILZ * s.girth, p.tailUp, p.tail, 0, 'YXZ', 1, 1, s.girth > 1.1 ? 1.3 : 1));
      s.headY = s.y + (HIP + NECK + 2.6) * sc * sq + p.lift * sc;
    }
    torso.mesh.count = head.mesh.count = lids.mesh.count = tail.mesh.count = top;
    ears.mesh.count = arms.mesh.count = legs.mesh.count = top * 2;
    items.mesh.count = itemN; items.mesh.visible = itemN > 0;
    for (let k = 1; k < hats.length; k++) { hats[k].mesh.count = hatN[k]; hats[k].mesh.visible = hatN[k] > 0; }
    for (const k of all) if (k.mesh.visible) k.mesh.instanceMatrix.needsUpdate = true;
  }

  // Draw calls and triangles this frame (after a flush): what the cast costs.
  function stats() {
    let calls = 0, tris = 0;
    for (const k of all) { const g = k.mesh.geometry; if (!k.mesh.visible || !k.mesh.count) continue; calls++; tris += (g.index.count / 3) * k.mesh.count; }
    return { calls, tris };
  }
  return api;
}
