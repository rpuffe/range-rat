// Pocket Muni crew only. Local +Z faces the player. All trim is baked into
// the same coloured mesh as its parent, including the player's team colours.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';

const ink = 0x172e43, steel = 0x6688a4, silver = 0xc0d8e2, glint = 0xf4ffff;
const gold = 0xffb521, lemon = 0xffdf5a, orange = 0xe86415, cream = 0xffefca;
const half = Math.PI / 2;
const box = (color, x, y, z, w, h, d, rz = 0) => ({ color, x, y, z, w, h, d, rz });
const oval = (color, x, y, z, w, h, d, n, rz = 0) =>
  ({ color, x, y, z, rz, g: new THREE.SphereGeometry(1, n, n / 2).scale(w, h, d) });
const band = (color, y, top, bottom, h, depth, n) =>
  ({ color, y, g: new THREE.CylinderGeometry(top, bottom, h, n).scale(1, 1, depth) });
const stud = (color, x, y, z, r, n) =>
  ({ color, x, y, z, g: new THREE.CylinderGeometry(r, r, 0.009, n).rotateX(half) });

// people.js combines the visible pieces into one non-indexed seated driver.
function bake(parts) {
  const indexed = mergeParts(parts);
  const geometry = indexed.toNonIndexed();
  indexed.dispose();
  return geometry;
}

export function hardHat(low) {
  const n = low ? 16 : 24;
  const parts = [
    { color: 0xffc21a, y: 0.17, g: new THREE.SphereGeometry(0.142, n, 7, 0, 2 * Math.PI, 0, half).scale(1, 0.89, 1.03) },
    band(orange, 0.176, 0.144, 0.146, 0.024, 1.02, n),
    band(lemon, 0.184, 0.145, 0.146, 0.006, 1.02, n),
    oval(gold, 0, 0.168, 0.023, 0.166, 0.014, 0.186, n),
    oval(orange, 0, 0.163, 0.024, 0.163, 0.011, 0.181, n),
    stud(orange, 0, 0.215, 0.14, 0.033, 12),
    stud(cream, 0, 0.215, 0.146, 0.026, 12),
    stud(0x126651, 0, 0.215, 0.152, 0.018, 12),
    stud(glint, 0, 0.216, 0.158, 0.011, 10),
  ];
  for (const side of [-1, 0, 1]) {
    const r = side ? 0.134 : 0.149;
    parts.push({ color: side ? gold : lemon, x: side * 0.061, y: 0.17,
      g: new THREE.TorusGeometry(r, 0.009, 5, 12, Math.PI).rotateY(half).scale(1, 0.9, 1) });
  }
  return bake(parts);
}

// A pair of stuffed, piped cushions with ticking, tuft buttons and duct tape.
export function mattress(low) {
  const n = low ? 6 : 12, blue = 0x397cb4;
  const parts = [];
  for (const s of [-1, 1]) {
    const z = s * 0.215;
    parts.push(box(cream, 0, 0.23, z, 0.46, 0.47, 0.095));
    for (const side of [-1, 1]) {
      parts.push({ color: blue, x: side * 0.23, y: 0.23, z,
        g: new THREE.CapsuleGeometry(0.045, 0.4, low ? 1 : 2, n) });
      parts.push({ color: blue, y: 0.23 + side * 0.21, z, rz: half,
        g: new THREE.CapsuleGeometry(0.041, 0.45, low ? 1 : 2, n) });
      parts.push(box(blue, side * 0.162, 0.23, z + s * 0.048, 0.044, 0.47, 0.006));
      for (const y of [0.104, 0.358]) {
        parts.push(oval(0xfff6db, side * 0.071, y, z + s * 0.045, 0.072, 0.11, 0.021, n),
          stud(0xcb955d, side * 0.071, y, z + s * 0.066, 0.018, 8));
      }
    }
  }
  parts.push(box(0x63727d, 0, 0.23, 0, 0.558, 0.098, 0.58, -0.07),
    box(0xb2c2c5, 0, 0.235, 0, 0.56, 0.069, 0.582, -0.07),
    box(0xd9e3db, 0.077, 0.23, 0.293, 0.082, 0.07, 0.008, 0.12));
  return bake(parts);
}

export function breastplate(shirt, low) {
  const n = low ? 10 : 18;
  const parts = [
    band(ink, 0.196, 0.265, 0.236, 0.43, 0.82, n),
    band(steel, 0.22, 0.28, 0.25, 0.30, 0.79, n),
    band(silver, 0.37, 0.22, 0.28, 0.23, 0.81, n),
    band(gold, 0.468, 0.23, 0.24, 0.035, 0.83, n),
    band(ink, 0.061, 0.257, 0.256, 0.095, 0.84, n),
    band(gold, 0.094, 0.263, 0.262, 0.018, 0.84, n),
    box(gold, 0, 0.054, 0.216, 0.117, 0.076, 0.025),
    box(ink, 0, 0.054, 0.232, 0.072, 0.041, 0.012),
    stud(ink, 0, 0.27, -0.225, 0.124, n),
    stud(gold, 0, 0.27, -0.232, 0.108, n),
    stud(shirt, 0, 0.27, -0.239, 0.088, n),
    box(cream, 0.025, 0.27, -0.249, 0.014, 0.124, 0.01),
    box(cream, -0.004, 0.306, -0.25, 0.07, 0.044, 0.01),
    stud(glint, -0.027, 0.23, -0.25, 0.019, 8),
    stud(ink, 0, 0.28, 0.228, 0.113, n),
    stud(gold, 0, 0.28, 0.236, 0.099, n),
    stud(shirt, 0, 0.28, 0.243, 0.079, n),
    oval(glint, 0, 0.293, 0.249, 0.043, 0.043, 0.023, n),
    box(lemon, 0, 0.238, 0.252, 0.029, 0.035, 0.012),
  ];
  for (const s of [-1, 1]) {
    parts.push(oval(ink, s * 0.24, 0.43, 0, 0.133, 0.097, 0.167, n),
      oval(gold, s * 0.24, 0.46, 0, 0.143, 0.079, 0.17, n),
      oval(steel, s * 0.24, 0.485, 0, 0.14, 0.094, 0.166, n),
      oval(silver, s * 0.24, 0.515, 0, 0.122, 0.079, 0.15, n),
      stud(lemon, s * 0.259, 0.477, 0.165, 0.021, 8),
      box(steel, s * 0.108, -0.06, 0.181, 0.17, 0.135, 0.046, s * 0.1),
      box(gold, s * 0.115, -0.117, 0.184, 0.173, 0.024, 0.05, s * 0.1));
  }
  return bake(parts);
}

// A raised visor leaves the eyes and mouth clear at the Pocket Muni head scale.
export function greatHelm(shirt, low) {
  const n = low ? 10 : 18;
  const parts = [
    { color: steel, y: 0.155, g: new THREE.SphereGeometry(0.15, n, 6, 0, 2 * Math.PI, 0, half).scale(1, 0.88, 1) },
    { color: steel, y: 0.106, g: new THREE.CylinderGeometry(0.151, 0.144, 0.128, n, 1, true, 0.8, 2 * Math.PI - 1.6) },
    { color: gold, y: 0.054, g: new THREE.CylinderGeometry(0.15, 0.151, 0.018, n, 1, true, 0.8, 2 * Math.PI - 1.6) },
    { color: shirt, y: 0.105, g: new THREE.CylinderGeometry(0.152, 0.15, 0.041, n, 1, true, 0.8, 2 * Math.PI - 1.6) },
    band(ink, 0.175, 0.155, 0.155, 0.026, 1, n),
    band(gold, 0.167, 0.158, 0.16, 0.013, 1.04, n),
    band(silver, 0.21, 0.142, 0.156, 0.054, 1.04, n),
    band(gold, 0.237, 0.136, 0.145, 0.012, 1.04, n),
    band(gold, 0.289, 0.044, 0.063, 0.042, 1, n),
    oval(shirt, 0, 0.337, -0.044, 0.046, 0.054, 0.105, n),
    oval(shirt, 0, 0.315, -0.128, 0.04, 0.054, 0.066, n),
    oval(shirt, 0, 0.273, -0.168, 0.028, 0.047, 0.034, n),
  ];
  for (const s of [-1, 1]) {
    parts.push(oval(ink, s * 0.106, 0.104, 0.092, 0.026, 0.073, 0.026, n, s * -0.18),
      oval(silver, s * 0.11, 0.106, 0.099, 0.022, 0.066, 0.024, n, s * -0.18),
      { color: gold, x: s * 0.149, y: 0.148, g: new THREE.CylinderGeometry(0.038, 0.038, 0.025, 10).rotateZ(half) });
  }
  for (let i = -3; i <= 3; i++) {
    const angle = i * 0.17;
    parts.push({ ...box(ink, Math.sin(angle) * 0.156, 0.21, Math.cos(angle) * 0.156, 0.011, 0.034, 0.011), ry: angle });
  }
  return bake(parts);
}

// Twin canisters flank a little pressure dial. The dial faces away from the wearer.
export function washerPack(low) {
  const n = low ? 8 : 14;
  const parts = [
    box(ink, 0, -0.05, 0.034, 0.36, 0.375, 0.1),
    box(0x157fba, 0, -0.192, -0.031, 0.40, 0.114, 0.226),
    box(ink, 0, -0.239, -0.03, 0.404, 0.039, 0.229),
    box(orange, 0, -0.176, -0.15, 0.22, 0.04, 0.014),
    stud(ink, 0, -0.045, -0.173, 0.098, n + 4),
    stud(gold, 0, -0.045, -0.18, 0.087, n + 4),
    stud(cream, 0, -0.045, -0.187, 0.071, n + 4),
    box(0xcc3824, -0.014, -0.03, -0.196, 0.014, 0.064, 0.008, 0.71),
    stud(ink, 0, -0.045, -0.205, 0.017, 8),
    { color: ink, x: 0.168, y: -0.152, z: -0.116, g: new THREE.TorusGeometry(0.089, 0.014, 5, n + 4) },
  ];
  for (const s of [-1, 1]) {
    const x = 0.098 * s;
    parts.push({ color: gold, x, y: -0.022, z: -0.067, g: new THREE.CapsuleGeometry(0.091, 0.215, 3, n) },
      { color: 0x087868, x, y: 0.17, z: -0.067, g: new THREE.CylinderGeometry(0.051, 0.056, 0.04, n) },
      { color: lemon, x, y: 0.084, z: -0.067, g: new THREE.CylinderGeometry(0.093, 0.093, 0.028, n) },
      { color: ink, x, y: 0.056, z: -0.067, g: new THREE.CylinderGeometry(0.094, 0.094, 0.03, n) });
  }
  return bake(parts);
}

// The frame keeps the upgrade colour. The mask sits above both eyes, even
// with a hard hat or raised visor. The snorkel stays on the outside edge.
export function diveMask(frame, low) {
  const n = low ? 8 : 12;
  const parts = [
    { color: ink, y: 0.008, g: new THREE.CylinderGeometry(0.155, 0.155, 0.026, n * 2, 1, true) },
    box(frame, 0, 0, 0.147, 0.068, 0.034, 0.029),
    { color: ink, x: 0.153, y: 0.005, z: 0.041, g: new THREE.CylinderGeometry(0.012, 0.012, 0.178, n) },
    { color: frame, x: 0.153, y: 0.1, z: 0.041, g: new THREE.CylinderGeometry(0.015, 0.015, 0.036, n) },
    { color: cream, x: 0.153, y: 0.093, z: 0.041, g: new THREE.CylinderGeometry(0.016, 0.016, 0.009, n) },
  ];
  for (const s of [-1, 1]) {
    const x = s * 0.057;
    parts.push(oval(ink, x, 0, 0.137, 0.063, 0.054, 0.034, n),
      oval(frame, x, 0, 0.146, 0.06, 0.051, 0.032, n),
      oval(0x123c56, x, 0, 0.161, 0.049, 0.039, 0.022, n),
      oval(0x2796b0, x, -0.009, 0.17, 0.038, 0.022, 0.014, n),
      oval(glint, x - 0.011, 0.014, 0.182, 0.018, 0.005, 0.003, 6, 0.5));
  }
  return bake(parts);
}
