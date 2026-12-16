// The Orbital's Lift and its tether winch (Pocket Muni). Built for the Xbox first: the mast, the pad and the car are
// one vertex-coloured mesh each and share one material, the winch is parts for the upgrades view's one merged mesh,
// and nothing here runs per frame except the car's own inside test (two compares, in its onBeforeRender).
// Budgets are pinned in test/lift.test.mjs. venues.js places the Lift; views/upgrades.js places the winch.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';

export const LIFT_ART = Object.freeze({
  H: 400, R0: 0.9, R1: 0.5, BANDS: 32,        // the mast: its height, its radius at the foot and the top, its paint bands
  GAP: 1.9,                                   // the mast stands this far behind the car (+z)
  LIGHT_Y0: 20, LIGHT_STEP: 30, LIGHT_N: 13,  // a collar and two warning lights every LIGHT_STEP metres
  RAIL_TOP: 126, RAIL_X: 0.98, RAIL_Z: -0.25, // the car's two guide rails, on the mast's flanks, up to the top station
  HALF: 1.0, FLOOR: -1.2, ROOF: 1.65,         // the car about its centre (views/garycameo.js CAMEO.ROOF: where Gary stands)
  PAD_R: 1.6, PAD_Y: 0.3,                     // the boarding deck (the car's floor rests on it at carY 1.5)
});

const CREAM = 0xfbf1dc, RED = 0xe04e37, TEAL = 0x1d7f6b, TEAL_D = 0x16604f, GOLD = 0xf3b63a, DARK = 0x2a2d33;
const STONE = 0xdccfb6, GLASS = 0x2c4a6e, SHINE = 0x9fd6f0, AMBER = 0xffb02e, CABLE = 0xd99a1e;

// The mast's radius at height y.
export const mastR = y => LIFT_ART.R0 + (LIFT_ART.R1 - LIFT_ART.R0) * Math.max(0, Math.min(1, y / LIFT_ART.H));
export const lightYs = () => Array.from({ length: LIFT_ART.LIGHT_N }, (_, i) => LIFT_ART.LIGHT_Y0 + i * LIFT_ART.LIGHT_STEP);

const cyl = (r1, r0, h, seg, color, x, y, z, o = {}) => ({ g: new THREE.CylinderGeometry(r1, r0, h, seg, 1, !!o.open), color, x, y, z, rx: o.rx, ry: o.ry, rz: o.rz });
const box = (w, h, d, color, x, y, z, o = {}) => ({ w, h, d, color, x, y, z, ...o });
// A cylinder from a to b.
function rod(a, b, r, color, seg = 5) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz) || 1;
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len)));
  return { g, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, color };
}

// The mast, its foot at the origin, the car on its -z side: red and cream bands like a radio mast, a teal collar at
// every pair of lights, the car's guide rails and the top station. 1 draw call.
export function towerGeometry() {
  const A = LIFT_ART, P = [], bh = A.H / A.BANDS;
  for (let i = 0; i < A.BANDS; i++) P.push(cyl(mastR((i + 1) * bh), mastR(i * bh), bh, 8, i % 2 ? CREAM : RED, 0, (i + 0.5) * bh, 0, { open: true }));
  P.push(cyl(A.R1, A.R1, 0.02, 8, RED, 0, A.H, 0));                                         // its lid
  for (const y of lightYs()) { const r = mastR(y) + 0.2; P.push(cyl(r, r, 0.7, 8, TEAL, 0, y, 0)); }
  for (const s of [-1, 1]) P.push(box(0.1, A.RAIL_TOP, 0.14, DARK, s * A.RAIL_X, A.RAIL_TOP / 2, A.RAIL_Z));
  P.push(cyl(1.55, 1.2, 0.5, 8, TEAL, 0, A.RAIL_TOP + 0.25, 0), cyl(1.65, 1.65, 0.12, 8, CREAM, 0, A.RAIL_TOP + 0.56, 0));   // the top station
  const g = mergeParts(P);
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// The boarding deck and the mast's foot, the car's centre line at the origin. 1 draw call.
export function padGeometry() {
  const A = LIFT_ART, P = [];
  P.push(cyl(A.PAD_R + 0.3, A.PAD_R + 0.42, 0.24, 20, GOLD, 0, 0.12, 0));                    // a yellow kerb
  P.push(cyl(A.PAD_R, A.PAD_R, A.PAD_Y, 20, CREAM, 0, A.PAD_Y / 2, 0));                       // the deck
  for (let i = 0; i < 10; i++) { const a = (i + 0.5) * Math.PI / 5; P.push(box(0.2, 0.02, 0.3, DARK, Math.sin(a) * (A.PAD_R + 0.15), 0.245, Math.cos(a) * (A.PAD_R + 0.15), { ry: a })); }   // hazard dashes
  for (const s of [-1, 1]) {                                                                  // two bollards at the front corners
    P.push(cyl(0.09, 0.12, 0.8, 6, CREAM, s * 1.24, 0.64, -1.24));
    P.push({ g: new THREE.IcosahedronGeometry(0.14, 0), color: RED, x: s * 1.24, y: 1.1, z: -1.24 });
  }
  // The foot: a stone plinth behind the car, a teal cap, and three fins leaning on the mast.
  P.push(box(2.7, 0.7, 2.1, STONE, 0, 0.35, A.GAP + 0.2), box(2.8, 0.12, 2.2, TEAL, 0, 0.76, A.GAP + 0.2));
  for (const s of [-1, 1]) P.push(box(0.22, 2.4, 0.8, TEAL, s * 1.05, 1.85, A.GAP + 0.25, { rz: s * 0.2 }));
  P.push(box(0.8, 2.4, 0.22, TEAL, 0, 1.85, A.GAP + 1.05, { rx: -0.2 }));
  const g = mergeParts(P);
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// The car about its centre, its doors facing -z (the field) and its guide arms reaching back (+z) to the rails.
// The ceiling comes first in the index (geometry.userData.ceil indices): a rider inside the car draws only that, as
// before, so the windows never get between them and the view. 1 draw call.
export function carGeometry() {
  const A = LIFT_ART, P = [];
  P.push({ g: new THREE.PlaneGeometry(1.96, 1.96).rotateX(Math.PI / 2), color: TEAL_D, x: 0, y: 1.15, z: 0 });
  // A slab with rounded corners between two heights.
  const slab = (y0, y1, half, color, cr = 0.12) => {
    const h = y1 - y0, y = (y0 + y1) / 2, w = half * 2;
    P.push(box(w, h, w - cr * 2, color, 0, y, 0), box(w - cr * 2, h, w, color, 0, y, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(cyl(cr, cr, h, 8, color, sx * (half - cr), y, sz * (half - cr)));
  };
  slab(A.FLOOR, -0.4, A.HALF, TEAL);                                                          // the wainscot
  slab(-0.4, 1.2, A.HALF, CREAM);                                                             // the cabin
  slab(-0.46, -0.34, A.HALF + 0.03, GOLD, 0.14);                                              // the belt
  slab(-1.18, -1.02, A.HALF + 0.04, DARK, 0.14);                                              // the bumper
  P.push(box(1.9, 0.06, 1.9, DARK, 0, A.FLOOR, 0));                                           // the underside
  // The doors (-z): two panes, a seam and two handles.
  P.push(box(1.5, 1.0, 0.05, TEAL, 0, 0.45, -1.0), box(1.34, 0.84, 0.05, GLASS, 0, 0.45, -1.02), box(0.07, 0.84, 0.05, TEAL, 0, 0.45, -1.035));
  for (const s of [-1, 1]) P.push(box(0.3, 0.06, 0.05, SHINE, s * 0.36 - 0.06, 0.62, -1.03, { rz: 0.7 }), box(0.05, 0.2, 0.05, GOLD, s * 0.12, -0.2, -1.01));
  P.push(box(0.03, 0.76, 0.03, TEAL_D, 0, -0.8, -1.005));
  // A wide window a side.
  for (const s of [-1, 1]) P.push(box(0.05, 1.0, 1.5, TEAL, s * 1.0, 0.45, 0), box(0.05, 0.84, 1.34, GLASS, s * 1.02, 0.45, 0), box(0.05, 0.06, 0.44, SHINE, s * 1.03, 0.62, -0.3, { rx: s * 0.7 }));
  // The back (+z): the drive housing, and two arms a side with a shoe on each rail.
  P.push(box(0.9, 0.6, 0.14, GOLD, 0, -0.1, 1.04), cyl(0.2, 0.2, 0.2, 8, DARK, 0, -0.1, 1.12, { rx: Math.PI / 2 }));
  const rz = A.GAP + A.RAIL_Z;
  for (const s of [-1, 1]) for (const y of [-0.8, 0.8]) P.push(box(0.12, 0.2, rz - 0.9, TEAL_D, s * A.RAIL_X, y, (rz + 0.9) / 2), box(0.26, 0.34, 0.26, DARK, s * A.RAIL_X, y, rz));
  // The roof: a teal cap, red and cream slats (flat: Gary stands here), a low gold rail and two amber lamps.
  slab(1.2, 1.5, 1.1, TEAL, 0.16);
  for (let i = 0; i < 6; i++) P.push(box(2 / 6, 0.15, 2.0, i % 2 ? CREAM : RED, -1 + (i + 0.5) * 2 / 6, A.ROOF - 0.075, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(box(0.06, 0.3, 0.06, GOLD, sx * 0.97, A.ROOF + 0.15, sz * 0.97));
  for (const s of [-1, 1]) {
    P.push(box(2.0, 0.05, 0.05, GOLD, 0, A.ROOF + 0.3, s * 0.97), box(0.05, 0.05, 2.0, GOLD, s * 0.97, A.ROOF + 0.3, 0));
    P.push({ g: new THREE.IcosahedronGeometry(0.1, 0), color: AMBER, x: s * 0.97, y: A.ROOF + 0.4, z: -0.97 });
  }
  const g = mergeParts(P);
  g.userData.ceil = P[0].end;
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// Is a camera inside the car at `car` (its centre)?
export const insideCar = (cam, car) => Math.abs(cam.x - car.x) < 1.1 && Math.abs(cam.z - car.z) < 1.1 && cam.y > car.y - 1.3 && cam.y < car.y + 1.5;

// The Lift's meshes. -> { tower, pad, car }, placed for a lift at L ({ x, z }), the car's centre at carY.
export function buildLift(L, mat, carY = 1.5) {
  const tower = new THREE.Mesh(towerGeometry(), mat); tower.name = 'lift_tower'; tower.position.set(L.x, 0, L.z + LIFT_ART.GAP);
  const pad = new THREE.Mesh(padGeometry(), mat); pad.name = 'lift_pad'; pad.position.set(L.x, 0, L.z);
  const geo = carGeometry(), car = new THREE.Mesh(geo, mat); car.name = 'lift_car'; car.position.set(L.x, carY, L.z);
  car.onBeforeRender = (_r, _s, cam) => geo.setDrawRange(0, insideCar(cam.position, car.position) ? geo.userData.ceil : Infinity);
  return { tower, pad, car };
}

// The tether winch's parts (world frame) for the upgrades view's merged mesh: a skid, a yellow drum of cable between
// red flanges, a green motor, a lever, and the cable up to the top station. w: the winch's spot; L: the Lift.
// The label (views/upgrades.js) goes on the skid's -z face.
export function winchParts(w, L) {
  const P = [], tz = L.z + LIFT_ART.GAP, X = Math.PI / 2;
  P.push(box(1.5, 0.5, 1.1, DARK, w.x, 0.25, w.z), box(0.7, 0.5, 0.9, DARK, w.x + 1.0, 0.25, w.z));        // the skid, and its end under the motor
  for (const s of [-1, 1]) P.push(box(2.3, 0.12, 0.16, GOLD, w.x + 0.35, 0.06, w.z + s * 0.5));              // two runners
  P.push(cyl(0.4, 0.4, 0.96, 12, GOLD, w.x, 1.02, w.z, { rz: X }), cyl(0.47, 0.47, 0.6, 12, CABLE, w.x, 1.02, w.z, { rz: X }));   // the drum and its cable
  for (const s of [-1, 1]) {
    P.push(cyl(0.6, 0.6, 0.08, 12, RED, w.x + s * 0.5, 1.02, w.z, { rz: X }));                               // a flange
    P.push(box(0.12, 0.62, 0.7, TEAL, w.x + s * 0.62, 0.78, w.z), cyl(0.2, 0.2, 0.16, 8, CREAM, w.x + s * 0.64, 1.02, w.z, { rz: X }));   // a cheek and its bearing
  }
  P.push(cyl(0.27, 0.27, 0.56, 10, TEAL, w.x + 1.02, 0.86, w.z, { rz: X }), cyl(0.2, 0.2, 0.08, 10, CREAM, w.x + 1.33, 0.86, w.z, { rz: X }));   // the motor
  for (let i = 0; i < 3; i++) P.push(box(0.04, 0.62, 0.62, TEAL_D, w.x + 0.86 + i * 0.14, 0.86, w.z));       // its cooling fins
  P.push({ g: new THREE.IcosahedronGeometry(0.09, 0), color: AMBER, x: w.x + 1.02, y: 1.22, z: w.z });
  P.push(box(0.05, 0.7, 0.05, DARK, w.x - 0.9, 0.6, w.z - 0.3, { rz: 0.25 }), { g: new THREE.IcosahedronGeometry(0.09, 0), color: RED, x: w.x - 0.99, y: 0.96, z: w.z - 0.3 });   // the lever
  P.push(rod({ x: w.x, y: 1.45, z: w.z }, { x: L.x + 1.3, y: LIFT_ART.RAIL_TOP + 0.2, z: tz }, 0.05, GOLD));   // the cable, up to the top station
  return P;
}
