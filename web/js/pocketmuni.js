// Pocket Muni. Keep each rigid assembly in one draw, including the trim.
// Shared templates let newly joined players and hand swaps reuse GPU buffers.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { softBox } from './returnkit.js';

const cream = 0xffebba, orange = 0xff731c, gold = 0xffbf14, ink = 0x263038;
const blue = 0x188ad4, steel = 0xb1c4ca, green = 0x117258, red = 0xe83e24;
const half = Math.PI / 2;
const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const box = (color, x, y, z, w, h, d, rx = 0) => ({ color, x, y, z, w, h, d, rx });
const rod = (color, x, y, z, r, length, rx = 0, rz = 0, sides = 8) =>
  ({ color, x, y, z, g: new THREE.CylinderGeometry(r, r, length, sides), rx, rz });
const orb = (color, x, y, z, r) => ({ color, x, y, z, g: new THREE.SphereGeometry(r, 10, 7) });
const batch = parts => new THREE.Mesh(mergeParts(parts), material);

export function clubhouseFront({ trim: green = 0x117258, accent: orange = 0xff731c } = {}) {
  const parts = [box(green, 0, 1.58, -4.1, 1.65, 2.56, 0.21),
    box(0x134137, 0, 1.54, -4.22, 1.36, 2.48, 0.07), orb(gold, -0.48, 1.42, -4.3, 0.09),
    box(cream, 0, 0.16, -6.66, 3.5, 0.3, 0.54), box(0xd09155, 0, 0.08, -7.1, 4, 0.16, 0.4)];
  // Sloping canvas and rounded scallops, facing the range (-Z).
  for (let i = 0; i < 24; i++) {
    const x = (i - 11.5) * 0.6, c = i % 2 ? orange : cream;
    parts.push(box(c, x, 3.58, -5.26, 0.6, 0.13, 3.06, -0.25),
      box(c, x, 3.1, -6.72, 0.6, 0.29, 0.13),
      { color: c, x, y: 2.96, z: -6.72, g: new THREE.CylinderGeometry(0.3, 0.3, 0.13, 10, 1, false, -half, Math.PI).rotateX(half) });
  }
  for (const x of [-5.1, -2.94, 2.94, 5.1]) {
    parts.push(box(green, x, 1.83, -4.08, 1.94, 2.04, 0.18),
      box(cream, x, 0.8, -4.23, 2.07, 0.14, 0.5),
      box(green, x, 1.83, -4.22, 1.72, 0.1, 0.07),
      box(green, x, 1.83, -4.22, 0.1, 1.8, 0.07));
  }
  for (const s of [-1, 1]) {
    const x = 1.54 * s;
    parts.push(rod(orange, x, 0.59, -5.96, 0.38, 0.58),
      rod(cream, x, 0.85, -5.96, 0.42, 0.11), orb(0x69b936, x, 1.25, -5.96, 0.53));
    for (const dx of [2.22, 6.8]) parts.push(rod(cream, dx * s, 1.71, -6.23, 0.115, 2.82));
  }
  const front = batch(parts);
  front.castShadow = true;
  return front;
}

export function clubhouseWindows() {
  const panes = batch([-5.1, -2.94, 2.94, 5.1].map(x => box(0xffffff, x, 1.83, -4.18, 1.68, 1.79, 0.05)));
  panes.material = new THREE.MeshBasicMaterial({ color: 0xe9a74a });
  return panes;
}

let canopy;
export function cartCage() {
  if (canopy) return canopy.clone();
  const parts = [
    { color: orange, g: softBox(1.74, 1.98, 0.15, 0.2, 0.043), rx:half, y:2.25, z:0.05 },
    { color: cream, g: softBox(1.69, 1.93, 0.044, 0.18, 0.012), rx:half, y:2.17, z:0.05 },
    box(ink, 0, 2.15, 0.05, 1.55, 0.05, 1.76),
    rod(ink, 0, 2.36, -0.59, 0.15, 0.07),
    rod(gold, 0, 2.44, -0.59, 0.115, 0.13), orb(gold, 0, 2.5, -0.59, 0.115)
  ];
  for (const s of [-1, 1]) {
    for (const z of [-0.8, 0.9]) parts.push(rod(orange, s * 0.72, 1.46, z, 0.061, 1.45),
      rod(ink,s*0.72,2.055,z,0.073,0.12),rod(gold,s*0.72,0.873,z,0.073,0.138));
    parts.push(rod(orange,s*0.72,1.014,0.05,0.049,1.72,half),
      rod(cream,s*0.45,1.715,0.9,0.026,0.86),
      box(cream,s*0.475,2.252,1.041,0.25,0.05,0.014));
    for (let i = -2; i <= 2; i++) parts.push(rod(cream, s * 0.72, 1.48, i * 0.28 + 0.05, 0.023, 1.42));
    for (let i = 0; i < 4; i++) parts.push(rod(cream, s * 0.72, 1.04 + i * 0.29, 0.05, 0.023, 1.7, half));
    parts.push(rod(orange, s * 0.49, 0.54, -1.5, 0.06, 0.86, half));
  }
  for (const y of [1.355,1.8,2.04]) parts.push(rod(cream,0,y,0.9,0.022,1.44,0,half));
  canopy = batch(parts);
  return canopy.clone();
}

// A single scalloped surface rides the load rather than drawing hundreds of balls.
export function hopperLoad() {
  const parts = [box(0xd8dfde, 0, -0.055, 0, 1.22, 0.06, 0.51)];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.13 + (row % 2 ? 0.025 : -0.025);
      parts.push({ color: 0xfffdf1, x, y: 0.035 - Math.abs(x) * 0.08, z: (row - 1.5) * 0.122,
        g: new THREE.SphereGeometry(0.072, 7, 5) });
    }
  }
  return batch(parts);
}

export function cartHopper() {
  // Hinge at local z=0. Leave windows between the ribs so low loads are visible.
  const parts = [box(blue, 0, 0.025, -0.3, 1.36, 0.05, 0.64)];
  for (const s of [-1, 1]) {
    parts.push(box(blue, s * 0.656, 0.25, -0.3, 0.05, 0.5, 0.64),
      rod(gold, s * 0.69, 0.08, -0.06, 0.092, 0.055, 0, half));
    parts.push(rod(0x124574,0,0.508,-0.3+s*0.31,0.031,1.4,0,half),
      box(cream,s*0.505,0.455,0.04,0.215,0.046,0.018),
      box(orange,s*0.689,0.35,-0.265,0.022,0.075,0.425));
    for (const y of [0.09, 0.46]) parts.push(box(blue, 0, y, -0.3 + s * 0.31, 1.39, 0.095, 0.055));
    for (let i = -3; i <= 3; i++) parts.push(box(blue, i * 0.17, 0.25, -0.3 + s * 0.305, 0.036, 0.43, 0.044));
  }
  return batch(parts);
}

// Stationary frame spans the actual reel tier. Only the drum spins.
const rails = new Map();
export function reelRail(width) {
  if (!rails.has(width)) {
    const parts = [rod(orange,0,0.62,0,0.059,width+0.19,0,half,12)];
    for (const s of [-1,1]) {
      const x = s*(width/2+0.092);
      parts.push(rod(orange,x,0.45,0,0.055,0.35),
        rod(ink,x,0.28,0,0.086,0.095,0,half),
        rod(gold,x+s*0.052,0.28,0,0.048,0.025,0,half),
        rod(ink,s*0.49,0.62,0,0.069,0.14,0,half),
        rod(cream,x*0.8,0.62,0,0.062,0.23,0,half));
    }
    rails.set(width,batch(parts));
  }
  return rails.get(width).clone();
}

const reels = new Map();
export function cartReel(width) {
  if (!reels.has(width)) {
    const parts = [rod(ink, 0, 0, 0, 0.155, width, 0, half, 12)];
    const n = Math.round(width / 0.14);
    for (let i = 0; i <= n; i++) {
      const end = i === 0 || i === n;
      parts.push(rod(end ? orange : i % 5 === 0 ? gold : 0x566574, width * (i / n - 0.5), 0, 0, 0.26, end ? 0.085 : 0.048, 0, half, 14));
    }
    for (const s of [-1, 1]) parts.push(rod(gold, s * (width / 2 + 0.05), 0, 0, 0.12, 0.064, 0, half));
    reels.set(width, batch(parts));
  }
  return reels.get(width).clone();
}

let picker;
export function pushPicker() {
  if (picker) return picker.clone();
  picker = new THREE.Group();
  const frame = [rod(ink, 0, 1.03, -0.55, 0.053, 0.68, 0, half),
    rod(orange, 0, 0.54, -1.39, 0.036, 0.98, 0, half)];
  const roller = [rod(ink, 0, 0, 0, 0.047, 1.03, 0, half)];
  for (const s of [-1, 1]) {
    frame.push(rod(gold, s * 0.32, 1.03, -0.55, 0.058, 0.025, 0, half),
      rod(green, s * 0.105, 1.03, -0.55, 0.057, 0.022, 0, half),
      rod(orange, s * 0.36, 0.655, -1.075, 0.032, 1.29, 0.951),
      orb(orange, s * 0.36, 1.03, -0.55, 0.053),
      rod(orange, s * 0.48, 0.41, -1.495, 0.038, 0.35, 0.68),
      rod(gold, s * 0.505, 0.28, -1.6, 0.1, 0.05, 0, half));
    roller.push(rod(orange, s * 0.443, 0, 0, 0.28, 0.056, 0, half, 20),
      rod(ink, s * 0.443, 0, 0, 0.235, 0.063, 0, half, 20));
  }
  for (let i = -3; i <= 3; i++) roller.push({ color: steel, x: i * 0.111,
    g: new THREE.TorusGeometry(0.263, 0.013, 5, 18).rotateY(half) });
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    roller.push(rod(cream, 0, 0.258 * Math.sin(a), 0.258 * Math.cos(a), 0.013, 0.87, 0, half, 5));
  }
  const drum = batch(roller);
  drum.name = 'drum';
  drum.position.set(0, 0.28, -1.6);
  const handle = batch(frame);
  handle.name = 'picker-frame';
  picker.add(handle, drum);
  return picker.clone();
}

// The distant crowd: one instanced draw of a small golfer with a face, a cap and sloped shoulders, facing -z. The mesh
// holds two pairs of arms, hanging and on a club, and a golf bag. aPose picks them per golfer, so a walker carries no club.
// aPart = (tint: 0 none, 1 shirt, 2 trousers, 3 skin, 4 cap; role: -1 left leg, -2 right leg, 1 upper body, 2 address, 3 walking, 4 brim, 5 bag).
const HIP = 0.8, SHOULDER = 1.2, LEAN = 0.32;
export function distantGolfer() {
  const parts = [], white = 0xffffff, c = Math.cos(LEAN), s = Math.sin(LEAN);
  const add = (tint, role, part) => parts.push({ tint, role, ...part });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  const limb = (color, from, to, r0, r1, sides = 5) => {
    a.set(...from); b.set(...to);
    const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), sides, 1, true);
    g.applyQuaternion(q.setFromUnitVectors(up, b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return { color, g };
  };
  // Where a point of the finished address pose sits before the shader leans the upper body forward.
  const lean = (x, y, z) => [x, HIP + (y - HIP) * c - z * s, (y - HIP) * s + z * c];
  add(3, 1, { color: white, y: 1.47, g: new THREE.SphereGeometry(0.26, 8, 5) });
  add(4, 1, { color: white, y: 1.53, g: new THREE.SphereGeometry(0.288, 8, 2, 0, Math.PI * 2, 0, half).scale(1, 0.82, 1) });
  add(4, 4, box(white, 0, 1.55, -0.31, 0.36, 0.035, 0.22, 0.12));
  add(1, 1, { color: white, g: new THREE.LatheGeometry([[0.2, 0.74], [0.235, 0.9], [0.21, 1.16], [0.1, 1.29]].map(p => new THREE.Vector2(...p)), 8) });
  for (const k of [-1, 1]) {
    add(0, 1, { color: 0x2a211d, x: k * 0.092, y: 1.455, z: -0.226, ry: Math.PI - k * 0.39, g: new THREE.CircleGeometry(0.036, 5).scale(0.8, 1.25, 1) });
    add(2, k < 0 ? -1 : -2, limb(white, [k * 0.12, 0.08, 0], [k * 0.105, 0.82, 0], 0.095, 0.125));
    add(0, k < 0 ? -1 : -2, box(cream, k * 0.125, 0.06, -0.05, 0.18, 0.12, 0.31));
    const top = [k * 0.2, SHOULDER, 0];
    add(1, 3, limb(white, top, [k * 0.28, 0.99, -0.01], 0.085, 0.09)); add(3, 3, limb(white, [k * 0.27, 1.02, -0.01], [k * 0.3, 0.7, -0.05], 0.06, 0.07));
    const elbow = lean(k * 0.17, 0.98, -0.31), hand = lean(k * 0.02, 0.77, -0.37);
    add(1, 2, limb(white, top, elbow, 0.085, 0.085)); add(3, 2, limb(white, elbow, hand, 0.06, 0.07));
  }
  add(0, 2, limb(steel, lean(0, 0.8, -0.35), lean(0, 0.05, -0.58), 0.018, 0.016, 3));
  const head = lean(0, 0.05, -0.6);
  add(0, 2, box(ink, head[0], head[1], head[2], 0.07, 0.07, 0.15, -LEAN));
  const bag = (color, u, v, r) => add(0, 5, limb(color, [0.12 + u * 0.16, 0.56 + u * 0.64, 0.24 + u * 0.12], [0.12 + v * 0.16, 0.56 + v * 0.64, 0.24 + v * 0.12], r, r));
  bag(green, 0, 0.9, 0.12); bag(cream, 0.88, 1.03, 0.13);
  add(0, 5, box(steel, 0.29, 1.3, 0.37, 0.14, 0.24, 0.08));
  const g = mergeParts(parts), part = new Float32Array(g.attributes.position.count * 2);
  for (const p of parts) for (let i = p.start; i < p.end; i++) part.set([p.tint, p.role], g.index.getX(i) * 2);
  g.setAttribute('aPart', new THREE.BufferAttribute(part, 2));
  return g;
}

// aPose, per golfer = (address 0..1, angle in radians, cap 1 + bag 2). The angle is the club's swing at address and the
// stride (the legs' swing) when not. The shirt is the instance colour.
export function golferMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec2 aPart; attribute vec3 aPose, aSkin, aPants, aHat;
vec3 golferTurn(vec3 v) {
  float c, s, stride = aPose.y * (1. - aPose.x), pivot = 0., a = 0.;
  if (aPart.y < 0.) a = aPart.y < -1.5 ? stride : -stride;
  if (aPart.y == 3.) { a = position.x < 0. ? stride : -stride; pivot = ${SHOULDER - HIP}; }
  if (a != 0.) { c = cos(a); s = sin(a); v.y -= pivot; v.yz = vec2(c*v.y - s*v.z, s*v.y + c*v.z); v.y += pivot; }
  if (aPart.y > .5) { c = cos(stride*.12); s = sin(stride*.12); v.xy = vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
  if (aPart.y > 1.5 && aPart.y < 2.5) { c = cos(aPose.y); s = sin(aPose.y); v.y -= ${SHOULDER - HIP}; v.xy = vec2(c*v.x - s*v.y, s*v.x + c*v.y); v.y += ${SHOULDER - HIP}; }
  if (aPart.y > .5) {
    c = cos(aPose.y*.3); s = sin(aPose.y*.3); v.xz = vec2(c*v.x - s*v.z, s*v.x + c*v.z);
    c = cos(aPose.x*${LEAN}); s = sin(aPose.x*${LEAN}); v.yz = vec2(c*v.y + s*v.z, c*v.z - s*v.y);
  }
  return v;
}`)
      .replace('#include <color_vertex>', `vColor = color;
vColor *= aPart.x < .5 ? vec3(1.) : aPart.x < 1.5 ? instanceColor : aPart.x < 2.5 ? aPants : aPart.x < 3.5 ? aSkin : aHat;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = golferTurn(normal) - golferTurn(vec3(0.));')
      .replace('#include <begin_vertex>', `vec3 transformed = golferTurn(position - vec3(0., ${HIP}, 0.)) + vec3(0., ${HIP}, 0.);
if ((aPart.y == 2. && aPose.x < .5) || (aPart.y == 3. && aPose.x >= .5) || (aPart.y == 4. && mod(aPose.z, 2.) < .5) || (aPart.y == 5. && aPose.z < 1.5)) transformed = vec3(0., 1., 0.);
transformed.y -= ${HIP}*(1. - cos(aPose.y*(1. - aPose.x)));
if (aPart.y < 0.) transformed.y = max(transformed.y, 0.);`);
  };
  m.customProgramCacheKey = () => 'rr-distant-golfer';
  return m;
}

// Full crowns share the existing instanced tree draw. Dark undersides and
// brighter tops give them volume even with shadow maps turned off.
export function treeCrown() {
  // Sculpt lobes into a single shell, avoiding hidden triangles inside the crown.
  const g = new THREE.SphereGeometry(1, 15, 6);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const lobe = Math.cos(Math.atan2(z, x) * 5);
    const r = 0.92 + 0.08 * lobe * (1 - y * y);
    pos.setXYZ(i, x * r, y + 0.075 * lobe * (1 - y * y), z * r);
    const k = 0.75 + 0.25 * y;
    colors.set([k, 0.94 * k, 0.75 * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

// A landmark beyond the parking lot. The stripe and golf-ball finial read
// from the far tees without any signage textures.
export function waterTower() {
  const parts = [rod(cream, 0, 15, 0, 4, 5.4, 0, 0, 18),
    rod(red, 0, 15.6, 0, 4.06, 1.3, 0, 0, 18),
    rod(green, 0, 12.3, 0, 4.29, 0.48, 0, 0, 18),
    { color: red, y: 18.9, g: new THREE.ConeGeometry(4.55, 2.6, 18) },
    orb(cream, 0, 20.6, 0, 0.76)];
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    parts.push(rod(green, s * 2.45, 6.2, t * 2.45, 0.32, 12.4),
      rod(green, 0, 6.8, t * 2.45, 0.14, 9, 0, s * 0.58));
  }
  const tower = batch(parts);
  tower.position.set(-37, 0, 84);
  return tower;
}

// One reusable first-person prop per gear tier. All transforms are set at
// construction. A pickup changes the instance count, never the geometry.
function bucket() {
  const g = new THREE.Group();
  const parts = [
    { color: blue, g: new THREE.CylinderGeometry(0.197, 0.15, 0.30, 24, 1, true) },
    { color: cream, g: new THREE.CylinderGeometry(0.189, 0.184, 0.031, 24, 1, true), y: 0.076 },
    rod(0x124a86, 0, -0.145, 0, 0.151, 0.014, 0, 0, 24),
    { color: 0x39bdff, g: new THREE.TorusGeometry(0.196, 0.014, 6, 24).rotateX(half), y: 0.15 },
    { color: steel, g: new THREE.TorusGeometry(0.203, 0.011, 6, 20, Math.PI), y: 0.123 },
    { color: orange, g: new THREE.TorusGeometry(0.203, 0.022, 8, 10, 0.76).rotateZ(half - 0.38), y: 0.123 },
  ];
  for (const s of [-1, 1]) parts.push(rod(gold, s * 0.197, 0.118, 0, 0.029, 0.038, 0, half));
  const shell = batch(parts);
  shell.material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  g.add(shell);
  g.position.set(0.49, -0.51, -0.94);
  return g;
}

export function collector(level) {
  const push = level === 3;
  const root = push ? pushPicker() : bucket();
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(push ? 0.041 : 0.049, 10, 7),
    new THREE.MeshLambertMaterial({ color: 0xfffcf4, emissive: 0x272626 }), push ? 60 : 25);
  const m = new THREE.Matrix4();
  let i = 0;
  if (push) {
    // Six staggered arcs of ten inside the rolling wire cage.
    for (const a of [-0.27, 0.27, -0.81, 0.81, -1.35, 1.35]) {
      for (let j = 0; j < 10; j++)
        balls.setMatrixAt(i++, m.makeTranslation((j - 4.5) * 0.083, 0.28 - 0.196 * Math.cos(a), -1.6 + 0.196 * Math.sin(a)));
    }
  } else {
    for (let row = 0; row < 3; row++) {
      const n = 6 + row, r = 0.102 + 0.014 * row, y = -0.087 + row * 0.104;
      balls.setMatrixAt(i++, m.makeTranslation(0, y, 0));
      for (let j = 0; j < n; j++) {
        const a = j * 2 * Math.PI / n + row * 0.52;
        balls.setMatrixAt(i++, m.makeTranslation(r * Math.sin(a), y, r * Math.cos(a)));
      }
    }
    balls.setMatrixAt(i++, m.makeTranslation(0.044, 0.199, 0.04));
  }
  balls.computeBoundingSphere();
  balls.count = 0;
  root.add(balls);
  return { root, balls, mouth: push ? new THREE.Vector3(0, 0.28, -1.6) : new THREE.Vector3(0, 0.15, 0), setLoad(n) { balls.count = Math.min(i, Math.max(0, n)); } };
}

// Everything except the stock, shutter and sign belongs to one rigid shell.
// The serving window faces -Z. Leave the centre clear for both sign positions.
export function kitchenFront() {
  const parts = [
    box(cream, 0, 1.2, 0, 3, 2.4, 2.4),
    box(red, 0, 0.18, 0, 3.07, 0.36, 2.45),
    box(green, 0, 0.065, 0, 3.12, 0.13, 2.5),
    box(red, 0, 0.9, -1.43, 2.75, 0.18, 0.62),
    box(cream, 0, 1, -1.46, 2.85, 0.1, 0.68),
    rod(gold, 0, 0.95, -1.8, 0.055, 2.84, 0, half),
    box(red, 0, 2.42, 0, 3.44, 0.25, 2.95),
    box(0xff7546, 0, 2.58, 0, 3.25, 0.11, 2.73),
    box(cream, 0, 2.65, 0, 3.07, 0.07, 2.56),
    box(green, 0, 2.28, -1.33, 3.39, 0.12, 0.32),
    { g: softBox(2.19, 0.65, 0.17, 0.09, 0.035), color: cream, y: 2.65, z: -1.45 }
  ];
  for (const s of [-1, 1]) {
    parts.push(rod(red, 1.42 * s, 1.37, -1.19, 0.108, 2.16),
      box(green, 1.16 * s, 1.46, -1.23, 0.1, 0.82, 0.1),
      box(red, 1.52 * s, 0.84, 0, 0.055, 0.14, 2.4));
    for (const z of [-0.62, 0.48]) {
      parts.push(box(green, 1.51 * s, 1.54, z, 0.06, 1.01, 0.89),
        box(0xffb649, 1.55 * s, 1.54, z, 0.04, 0.84, 0.73),
        box(green, 1.58 * s, 1.54, z, 0.03, 0.84, 0.06));
    }
  }
  for (let i = 0; i < 14; i++) {
    const x = (i - 6.5) * 0.25, c = i % 2 ? red : cream;
    parts.push(box(c, x, 2.42, -1.31, 0.25, 0.08, 0.43, -0.32),
      box(c, x, 2.22, -1.49, 0.25, 0.18, 0.08),
      rod(c, x, 2.14, -1.49, 0.125, 0.08, half, 0, 12));
  }
  // Oversize fries carton on the roof. The chimney vents behind it.
  parts.push({ g: softBox(1.24, 0.94, 0.63, 0.14, 0.06), color: red, y: 3.18, z: -0.32 },
    rod(cream, 0, 3.2, -0.65, 0.29, 0.035, half, 0, 24),
    orb(0xfff6db, 0, 3.2, -0.66, 0.21));
  for (let i = -3; i <= 3; i++) {
    const height = 0.85 + [0.38, 0.13, 0.28, 0][Math.abs(i)];
    parts.push({ ...box(i % 2 ? gold : 0xffda50, i * 0.181, 3.45 + height / 2, -0.32 + (i % 2) * 0.12,
      0.154, height, 0.17), rz: -i * 0.101 });
  }
  // Serving tray and under-counter trim. The stock is a separate instance batch.
  parts.push(box(ink, 0.65, 1.07, -1.495, 0.81, 0.04, 0.47),
    box(steel, 0.65, 1.091, -1.495, 0.77, 0.014, 0.435));
  for (let i = -5; i <= 5; i++) {
    parts.push(box(i % 2 ? 0xfcb13e : red, i * 0.236, 0.403, -1.234, 0.236, 0.092, 0.03));
  }
  // Ketchup and mustard at the opposite end of the counter from the fryer.
  for (const [x, c] of [[-0.91, red], [-0.73, gold]]) {
    parts.push(rod(c, x, 1.184, -1.47, 0.072, 0.26), rod(cream, x, 1.33, -1.47, 0.055, 0.045),
      { g: new THREE.ConeGeometry(0.033, 0.09, 8), color: c, x, y: 1.39, z: -1.47 });
  }
  const shell = batch(parts);
  shell.castShadow = true;
  return shell;
}

// One miniature carton per serving. Only the instance count changes on sale.
export function fryStock(capacity) {
  const parts = [box(red, 0, 0.061, 0, 0.126, 0.122, 0.081),
    box(cream, 0, 0.071, -0.042, 0.065, 0.026, 0.005)];
  for (let i = -1; i <= 1; i++) {
    parts.push({ ...box(i ? gold : 0xffdf68, i * 0.042, 0.147, 0, 0.031, i ? 0.098 : 0.15, 0.055), rz: -i * 0.15 });
  }
  const stock = new THREE.InstancedMesh(mergeParts(parts), material, capacity);
  const m = new THREE.Matrix4();
  for (let i = 0; i < capacity; i++) {
    stock.setMatrixAt(i, m.makeTranslation(0.65 + ((i % 5) - 2) * 0.15, 1.1, -1.65 + Math.floor(i / 5) * 0.099));
  }
  stock.computeBoundingSphere();
  stock.count = 0;
  return stock;
}
