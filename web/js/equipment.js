// Camera-local metres, looking down -Z. The push picker alone is world scale.
// Each rigid tool is a single coloured mesh.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { softBox } from './returnkit.js';

const ivory = 0xfff3d8, rubber = 0x183342, teal = 0x087568;
const orange = 0xff6817, yellow = 0xffbf19, chrome = 0xb7d6db, blue = 0x157eca;
const half = Math.PI / 2;
const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const batch = parts => new THREE.Mesh(mergeParts(parts), material);
const ring = (color, x, y, z, r, d, rx = half, rz = 0) =>
  ({ color, x, y, z, rx, rz, g: new THREE.CylinderGeometry(r, r, d, 16) });
const round = (color, x, y, z, w, h, d, r) =>
  ({ color, x, y, z, g: softBox(w, h, d, r, r * 0.45) });

export function washerTool() {
  const root = new THREE.Group();
  root.name = 'pressure-washer';
  const x = 0.34, y = -0.19;
  const parts = [
    round(rubber, x, -0.288, -0.68, 0.076, 0.24, 0.09, 0.018),
    round(orange, x, y, -0.755, 0.185, 0.166, 0.365, 0.048),
    round(yellow, x, y, -0.738, 0.194, 0.176, 0.206, 0.048),
    ring(teal, x, y, -0.944, 0.078, 0.104),
    ring(chrome, x, y, -1.197, 0.026, 0.42),
    ring(rubber, x, y, -1.065, 0.042, 0.154),
    ring(yellow, x, y, -1.36, 0.039, 0.048),
    ring(rubber, x, y, -1.446, 0.032, 0.046),
    ring(chrome, x, -0.41, -0.68, 0.042, 0.063, 0),
    ring(teal, x, -0.448, -0.68, 0.048, 0.037, 0),
    // Round pressure dial with a green operating zone.
    ring(rubber, x, y, -0.567, 0.076, 0.04),
    ring(chrome, x, y, -0.543, 0.067, 0.012),
    ring(ivory, x, y, -0.535, 0.058, 0.008),
  ];
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.51;
    parts.push({ color: i > 2 ? orange : teal, x: x + 0.046 * Math.sin(a), y: y + 0.046 * Math.cos(a),
      z: -0.529, w: 0.008, h: 0.014, d: 0.004, rz: -a });
  }
  for (let i = 0; i < 4; i++) parts.push(ring(teal, x, y, -1.01 - i * 0.034, 0.045, 0.012));
  for (let i = 0; i < 4; i++) parts.push(ring(teal, x, -0.29 - i * 0.03, -0.68, 0.05, 0.013, 0));
  root.add(batch(parts));
  const needle = batch([{ color: 0xd5301f, x: 0, y: 0.017, w: 0.007, h: 0.044, d: 0.004 }, ring(rubber, 0, 0, 0.003, 0.011, 0.006)]);
  needle.name = 'pressure-needle';
  needle.position.set(x, y, -0.524);
  const tip = new THREE.Object3D();
  tip.name = 'nozzleTip';
  tip.position.set(x, y, -1.47);
  const coupling = new THREE.Object3D();
  coupling.name = 'hose-coupling';
  coupling.position.set(x, -0.467, -0.68);
  root.add(needle, tip, coupling);
  return root;
}

// Rotate only the local handle. The rolling drum, load and
// teammates all retain their original world transforms.
export function pickerGrip(root) {
  const pivot = new THREE.Group();
  pivot.position.copy(root.getObjectByName('drum').position);
  const frame = root.getObjectByName('picker-frame');
  frame.position.sub(pivot.position);
  pivot.add(frame);
  root.add(pivot);
  return pivot;
}

export function retriever() {
  const root = new THREE.Group(), parts = [], slots = [];
  // An open rail exposes the stack. The rubber mouth points down-range.
  const base = new THREE.Vector3(0.39, -0.225, -0.68);
  const axis = new THREE.Vector3(-0.39, -0.54, -0.75).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  const rail = (color, x, y, z, r, d) => {
    const g = new THREE.CylinderGeometry(r, r, d, 14).translate(x, y, z).applyQuaternion(q);
    parts.push({ color, g: g.translate(base.x, base.y, base.z) });
  };
  // The downturned support continues past the camera edge.
  const elbow = base.clone().addScaledVector(axis, -0.09);
  parts.push(ring(teal, elbow.x, elbow.y - 0.23, elbow.z, 0.038, 0.46, 0),
    ring(orange, elbow.x, elbow.y - 0.08, elbow.z, 0.05, 0.078, 0),
    ring(rubber, elbow.x, elbow.y - 0.25, elbow.z, 0.046, 0.24, 0));
  for (let i = 0; i < 5; i++) parts.push(ring(teal, elbow.x, elbow.y - 0.15 - i * 0.045, elbow.z, 0.049, 0.012, 0));
  rail(teal, 0, 0, 0, 0.044, 0.24);
  for (let i = 0; i < 4; i++) rail(rubber, 0, -0.09 + i * 0.042, 0, 0.048, 0.015);
  rail(orange, 0, -0.131, 0, 0.057, 0.05);
  rail(yellow, 0, -0.162, 0, 0.052, 0.02);
  for (const x of [-0.051, 0.051]) rail(chrome, x, 0.46, 0, 0.009, 0.66);
  for (const d of [0.13, 0.45, 0.78]) rail(blue, 0, d, 0, 0.066, 0.028);
  rail(orange, 0, 0.81, 0, 0.078, 0.042);
  rail(rubber, 0, 0.85, 0, 0.083, 0.038);
  for (let i = 0; i < 8; i++) slots.push(base.clone().addScaledVector(axis, 0.736 - i * 0.079));
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.038, 12, 8),
    new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x232525 }), slots.length);
  slots.forEach((p, i) => balls.setMatrixAt(i, new THREE.Matrix4().setPosition(p)));
  balls.computeBoundingSphere();
  balls.count = 0;
  root.add(batch(parts), balls);
  return { root, balls, mouth: base.clone().addScaledVector(axis, 0.87), setLoad(n) { balls.count = Math.max(0, Math.min(slots.length, n)); } };
}
