// The customers' car park (Pocket Muni): six toy cars in three shapes, the bay lines, kerbs, wheel stops and what people
// left lying about. Two draw calls: the flat paint (a decal over the asphalt) and everything that stands up. Both keep
// real bounds, so a lot behind you is not drawn. Nothing runs per frame and nothing here is an obstacle: the lot is
// behind the fence. scenery.js lays the asphalt and the path. Budgets are pinned in test/lotkit.test.mjs.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { sculpt } from './living/toykit.js';
import { TOY, pane, flat, lettering } from './toyparts.js';

const { CREAM, RED, TEAL, GOLD, STONE, DARK, GLASS, SHINE, BULB } = TOY;
const TYRE = 0x25272c, ARCH = 0x17181b, CHROME = 0xc9ccc8, TAIL = 0xc8281e, WHITE = 0xe9e6dc;

export const LOT = Object.freeze({ X0: -28, X1: 8, Z0: 20, Z1: 42, BAY: 3, BAY_L: 5.5, AISLE: [27.2, 35.2], GATE_X: -3, GATE_HW: 1.35 });

// The same six bays the cars have always stood in. yaw 0 noses south (away from the range), PI noses at the fence.
export const CARS = Object.freeze([
  { x: -24, z: 23.8, yaw: Math.PI, kind: 'pickup', paint: 0xc0392b },
  { x: -18, z: 23.8, yaw: Math.PI, kind: 'van', paint: 0x4f86b8, tired: true },
  { x: 3, z: 23.8, yaw: Math.PI, kind: 'hatch', paint: 0xf0bd35, cat: true },
  { x: -15, z: 38.7, yaw: 0, kind: 'van', paint: 0xe6dfcd, box: true },
  { x: -12, z: 38.7, yaw: 0, kind: 'pickup', paint: 0x3b8a55 },
  { x: -6, z: 38.7, yaw: 0, kind: 'hatch', paint: 0x7d55a8 },
]);

// Each shape, nose at +z: the body's side profile [z, y], the cabin's four corners [z, y] and its widths foot and roof.
const KIND = {
  hatch: { w: 1.72, body: [[-1.72, 0.36], [1.74, 0.36], [1.84, 0.62], [1.72, 0.9], [0.7, 1.0], [-1.76, 1.0], [-1.84, 0.7]],
    cab: { b0: -1.72, b1: 0.86, t0: -1.42, t1: 0.3, y0: 0.98, y1: 1.6, w0: 1.6, w1: 1.32 }, axles: [-1.12, 1.12], nose: 1.82, tail: -1.82, lampY: 0.78, sides: [[0.08, 0.46], [0.54, 0.92]] },
  van: { w: 1.8, body: [[-1.98, 0.36], [1.94, 0.36], [2.04, 0.66], [1.94, 0.98], [1.2, 1.1], [-2.0, 1.1], [-2.06, 0.7]],
    cab: { b0: -1.98, b1: 1.32, t0: -1.82, t1: 0.62, y0: 1.08, y1: 1.86, w0: 1.7, w1: 1.46 }, axles: [-1.3, 1.26], nose: 2.02, tail: -2.04, lampY: 0.84, sides: [[0.05, 0.32], [0.37, 0.64], [0.69, 0.94]] },
  pickup: { w: 1.8, body: [[-2.04, 0.44], [2.0, 0.44], [2.1, 0.72], [2.0, 1.04], [1.1, 1.12], [-0.3, 1.12], [-0.3, 0.78], [-2.08, 0.78]],
    cab: { b0: -0.3, b1: 1.2, t0: -0.22, t1: 0.72, y0: 1.1, y1: 1.76, w0: 1.68, w1: 1.42 }, axles: [-1.3, 1.36], nose: 2.08, tail: -2.1, lampY: 0.88, sides: [[0.14, 0.9]] },
};

// The body: its side profile pushed across the car, with a soft edge on High.
function bodyGeo(profile, w, low) {
  const s = new THREE.Shape(profile.map(p => new THREE.Vector2(...p))), b = low ? 0 : 0.07;
  return new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: !low, bevelSize: b * 0.6, bevelThickness: b, bevelSegments: 1, steps: 1, curveSegments: 1 })
    .translate(0, 0, -(w - 2 * b) / 2).rotateY(-Math.PI / 2);
}

function golfBag(s, x, z, color, lean, low) {
  const top = 1.62, y = 1.18, dx = Math.sin(lean) * 0.42;
  s.cyl(0.17, 0.15, 0.86, color, x, y, z, 0, -lean); if (!low) s.cyl(0.19, 0.19, 0.1, CREAM, x + dx, y + 0.4, z, 0, -lean);
  if (low) return;
  for (const [cx, cz, h, head] of [[-0.07, 0.04, 0.3, CHROME], [0.06, 0.06, 0.4, RED], [0.02, -0.07, 0.35, CHROME]]) {
    s.box(0.03, h, 0.03, DARK, x + dx + cx, top + h / 2 - 0.02, z + cz); s.box(0.13, 0.08, 0.08, head, x + dx + cx + 0.03, top + h, z + cz);
  }
}

// One car in its own frame: +z the nose, y 0 the tarmac.
export function carParts(car, low = false) {
  const K = KIND[car.kind], c = K.cab, s = sculpt(low), W = K.w, seg = low ? 7 : 12;
  s.P.push({ g: bodyGeo(K.body, W, low), color: car.paint });
  // Axles run right through, so a pair of wheels is one cylinder a layer: the arch, the tyre and the hubcap.
  K.axles.forEach((z, a) => {
    if (!low) s.cyl(0.45, 0.45, W + 0.02, ARCH, 0, 0.42, z, 0, Math.PI / 2, seg);
    s.cyl(0.36, 0.36, W + 0.14, TYRE, 0, 0.36, z, 0, Math.PI / 2, seg);
    const lost = car.tired && a === 1;   // one hubcap short
    s.cyl(0.2, 0.2, lost ? W / 2 + 0.09 : W + 0.18, lost ? CHROME : CREAM, lost ? -(W / 2 + 0.09) / 2 : 0, 0.36, z, 0, Math.PI / 2, low ? 5 : 8);
  });
  // The cabin: a tapered painted shell with the glass laid on its five faces.
  const h0 = c.w0 / 2, h1 = c.w1 / 2, y0 = c.y0, y1 = c.y1;
  const front = [[-h0, y0, c.b1], [h0, y0, c.b1], [h1, y1, c.t1], [-h1, y1, c.t1]], back = [[h0, y0, c.b0], [-h0, y0, c.b0], [-h1, y1, c.t0], [h1, y1, c.t0]];
  const right = [[h0, y0, c.b1], [h0, y0, c.b0], [h1, y1, c.t0], [h1, y1, c.t1]], left = [[-h0, y0, c.b0], [-h0, y0, c.b1], [-h1, y1, c.t1], [-h1, y1, c.t0]];
  for (const f of [front, back, right, left]) s.P.push(pane(car.paint, f, 0, 1, 0, 1, 0));
  s.box(c.w1 + 0.1, 0.09, c.t1 - c.t0 + 0.12, car.paint, 0, y1 + 0.03, (c.t0 + c.t1) / 2);
  s.P.push(pane(GLASS, front, 0.07, 0.93, 0.1, 0.92), pane(GLASS, back, 0.1, 0.9, 0.2, 0.88));
  for (const [a, b] of K.sides) s.P.push(pane(GLASS, right, a, b, 0.12, 0.9), pane(GLASS, left, 1 - b, 1 - a, 0.12, 0.9));
  if (!low) s.P.push(pane(SHINE, front, 0.14, 0.24, 0.2, 0.82, 0.03), pane(SHINE, front, 0.28, 0.32, 0.2, 0.82, 0.03), pane(SHINE, back, 0.72, 0.82, 0.3, 0.78, 0.03));
  // Bumpers, lamps, a grille and a blank plate at each end. Low keeps only the face you see of a trim piece.
  const trim = (w, h, d, color, x, y, z) => { if (!low) s.box(w, h, d, color, x, y, z); else s.P.push(flat(w, h, color, { x, y, z: z + Math.sign(z) * d / 2, ry: z > 0 ? 0 : Math.PI })); };
  s.box(W + 0.08, 0.2, 0.18, CHROME, 0, 0.48, K.nose + 0.02); s.box(W + 0.08, 0.2, 0.18, CHROME, 0, 0.48, K.tail - 0.02);
  for (const e of [-1, 1]) {
    const x = e * (W / 2 - 0.3), out = car.tired && e > 0;
    if (!low) s.cyl(0.19, 0.19, 0.1, CHROME, x, K.lampY, K.nose, Math.PI / 2, 0, 10);
    s.cyl(0.15, 0.15, 0.16, out ? 0x8d8f8a : BULB, x, K.lampY, K.nose, Math.PI / 2, 0, low ? 6 : 10);
    trim(0.22, 0.26, 0.08, TAIL, e * (W / 2 - 0.18), K.lampY + 0.02, K.tail);
    if (!low) { s.box(0.18, 0.13, 0.1, car.paint, e * (h0 + 0.1), y0 + 0.14, c.b1 - 0.28); s.box(0.03, 0.05, 0.2, CHROME, e * (W / 2 + 0.01), y0 - 0.13, (c.b0 + c.b1) / 2 - 0.1); }
  }
  trim(W - 1.1, 0.16, 0.06, DARK, 0, K.lampY - 0.02, K.nose);
  for (const z of [K.tail - 0.12, K.nose + 0.12]) trim(0.44, 0.15, 0.03, CREAM, 0, 0.5, z);

  if (car.kind === 'pickup') {   // the bed's sides, and somebody's Saturday
    for (const e of [-1, 1]) s.box(0.1, 0.36, 1.78, car.paint, e * (W / 2 - 0.05), 0.94, -1.2);
    s.box(W, 0.36, 0.1, car.paint, 0, 0.94, -2.04); s.P.push(flat(W - 0.2, 1.7, DARK, { y: 0.8, z: -1.18, rx: -Math.PI / 2 }));
    if (!low) s.box(0.7, 0.1, 0.03, CREAM, 0, 0.98, -2.1);
    golfBag(s, -0.48, -1.55, RED, 0.2, low); golfBag(s, 0.05, -1.35, 0x3a6ea8, -0.12, low); golfBag(s, 0.5, -1.6, GOLD, -0.25, low);
  }
  if (car.box) {   // a holiday's worth of luggage on the roof
    for (const z of [-1.3, 0.1]) s.box(1.5, 0.07, 0.08, DARK, 0, 1.96, z);
    s.box(0.86, 0.34, 1.7, RED, -0.2, 2.15, -0.6); s.box(0.9, 0.05, 1.74, CREAM, -0.2, 2.17, -0.6);
    if (!low) s.box(0.4, 0.26, 0.8, 0x9a6b42, 0.5, 2.1, -0.5);
  }
  if (car.tired) {   // the wrong door, a strapped-on bin bag of a repair, and the reason they park further back now
    s.P.push(flat(0.92, 0.5, 0xb9b3a4, { x: W / 2 + 0.012, y: 0.78, z: 0.35, ry: Math.PI / 2 }), flat(0.92, 0.5, 0xb9b3a4, { x: -W / 2 - 0.012, y: 0.78, z: 0.35, ry: -Math.PI / 2 }));
    const tilt = -Math.atan2(c.b1 - c.t1, y1 - y0);
    (low ? [[0.4, 0.5], [1.9, 0.44]] : [[0.25, 0.62], [0.95, 0.44], [1.6, 0.56], [2.2, 0.42], [2.75, 0.5]]).forEach(([a, l], i) => s.P.push(flat(l, 0.025, WHITE, { x: 0.24, y: 1.47, z: 1.0 + i * 0.002, rx: tilt, rz: a })));
    s.ell(0.1, 1, 1, 1, 0xffffff, 0.24, 1.49, 1.03);
  }
  if (car.cat) {   // asleep on the warm bonnet
    s.ell(0.26, 1.25, 0.62, 0.85, 0xe08a3c, 0.2, 1.1, 1.28); s.ell(0.15, 1, 0.9, 1, 0xe08a3c, -0.12, 1.2, 1.44);
    if (!low) { for (const e of [-1, 1]) s.cone(0.06, 0.12, 0xb9672a, -0.12 + e * 0.08, 1.35, 1.44, 0, 0, 4); s.box(0.36, 0.07, 0.07, 0xb9672a, 0.14, 1.03, 1.5, 0, 0.35); s.box(0.06, 0.02, 0.36, 0xb9672a, 0.24, 1.26, 1.28); s.box(0.06, 0.02, 0.34, 0xb9672a, 0.38, 1.23, 1.28); }
  }
  return s.P;
}

// Everything that stands on the tarmac: one draw call.
export function lotGeometry(low = false) {
  const L = LOT, s = sculpt(low), mid = (a, b) => (a + b) / 2;
  const kerbX = (a, b, z) => s.box(b - a, 0.14, 0.24, STONE, mid(a, b), 0.07, z), kerbZ = (a, b, x) => s.box(0.24, 0.14, b - a, STONE, x, 0.07, mid(a, b));
  // The kerb, open where the customers walk out and where the aisle leaves at each end.
  kerbX(L.X0, L.GATE_X - L.GATE_HW, L.Z0); kerbX(L.GATE_X + L.GATE_HW, L.X1, L.Z0); kerbX(L.X0, L.X1, L.Z1);
  for (const x of [L.X0, L.X1]) { kerbZ(L.Z0, L.AISLE[0], x); kerbZ(L.AISLE[1], L.Z1, x); }
  if (!low) for (const x of [L.X0, L.X1]) for (const z of L.AISLE) s.box(0.3, 0.16, 0.5, RED, x, 0.08, z + (z === L.AISLE[0] ? -0.25 : 0.25));
  if (!low) for (let x = -24; x <= 6; x += L.BAY) for (const z of [L.Z0 + 0.95, L.Z1 - 0.85]) {   // a wheel stop a bay
    if (x === L.GATE_X && z < 30) continue;
    s.box(1.7, 0.13, 0.2, CREAM, x, 0.065, z);
  }
  // Cones by the hatched bay, and the sign by the way out.
  for (const [x, z] of [[0.75, 26], [-0.7, 26.1]]) { s.box(0.42, 0.05, 0.42, RED, x, 0.05, z); s.cone(0.16, 0.6, RED, x, 0.36, z, 0, 0, low ? 5 : 9); if (!low) s.cyl(0.075, 0.105, 0.12, CREAM, x, 0.4, z, 0, 0, 9); }
  const px = -5.6, pz = 20.5;
  s.cyl(0.05, 0.06, 2.1, CREAM, px, 1.05, pz); s.box(0.96, 0.96, 0.1, CREAM, px, 2.35, pz); s.box(0.82, 0.82, 0.13, TEAL, px, 2.35, pz);
  s.P.push(lettering('P', 0.52, CREAM, { x: px, y: 2.35, z: pz - 0.08, ry: Math.PI }), lettering('P', 0.52, CREAM, { x: px, y: 2.35, z: pz + 0.08 }));
  const at = new THREE.Object3D(), own = new THREE.Object3D(); at.add(own);
  for (const car of CARS) {
    at.position.set(car.x, 0, car.z); at.rotation.y = car.yaw;
    for (const p of carParts(car, low)) {
      own.position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0); own.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0); at.updateMatrixWorld(true);
      s.P.push({ g: (p.g ?? new THREE.BoxGeometry(p.w, p.h, p.d)).applyMatrix4(own.matrixWorld), color: p.color });
    }
  }
  return finish(s.P);
}

// The paint and the cars' own shade on the tarmac: flat, one draw call, drawn as a decal (the asphalt is one too, and
// its depth offset hid the old lines).
export function lotPaintGeometry(low = false) {
  const L = LOT, P = [], RX = -Math.PI / 2;
  const lay = (w, d, color, x, z, y = 0.02, rz = 0) => P.push(flat(w, d, color, { x, y, z, rx: RX, rz }));
  for (let x = -25.5; x <= 7.6; x += L.BAY) { lay(0.13, L.BAY_L, WHITE, x, L.Z0 + 0.25 + L.BAY_L / 2); lay(0.13, L.BAY_L, WHITE, x, L.Z1 - 0.25 - L.BAY_L / 2); }
  for (const c of CARS) { const n = c.kind === 'hatch' ? 3.9 : 4.4; lay(2.1, n, 0x1f2126, c.x, c.z, 0.019); }
  for (let i = 0; i < 4; i++) lay(0.2, 3.1, GOLD, 0, L.Z0 + 1.9 + i * 1.05, 0.02, Math.PI / 3);   // no parking beside the path
  P.push(lettering('GARY', 0.58, WHITE, { x: -21, y: 0.02, z: 23.4, rx: RX }));                    // his bay. He never uses it.
  for (const [x, z, e] of [[-21, 29.2, 1], [3.5, 33, -1]]) {                                         // the way round
    lay(1.5, 0.22, WHITE, x - e * 0.4, z);
    P.push({ ...flatTri(0.9, 0.9), color: WHITE, x: x + e * 0.75, y: 0.02, z, rx: RX, rz: e > 0 ? 0 : Math.PI });
  }
  if (!low) for (const [x, z, r] of [[-9, 24.4, 0.5], [-8.7, 23.7, 0.25], [0.3, 39.2, 0.45], [6, 24, 0.35]]) P.push({ g: new THREE.CircleGeometry(r, 9), color: 0x24262b, x, y: 0.018, z, rx: RX });   // oil
  return finish(P);
}
const flatTri = (w, h) => ({ g: new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, -h / 2), new THREE.Vector2(w / 2, 0), new THREE.Vector2(-w / 2, h / 2)])) });
const finish = P => { const g = mergeParts(P); g.computeBoundingBox(); g.computeBoundingSphere(); return g; };
