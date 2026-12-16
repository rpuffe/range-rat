// The Stadium's stands and the fans in them (Pocket Muni). Built for the Xbox first:
//   - a stand is ONE vertex-coloured mesh (steps, benches, rails, back wall, striped roof, pennants);
//   - a stand's fans are ONE InstancedMesh whose matrices are written once. The bob, the wave and the raised arms
//     are done in the vertex shader from two uniforms (uT, uBob), so a frame costs no matrix writes and no upload;
//   - both have real bounds, so a stand that is off screen is not drawn.
// Budgets are pinned in test/stands.test.mjs. venues.js places them; views/stadium.js drives the mood (crowdBob).
import * as THREE from 'three';
import { SECTIONS, SOUV } from './stadium.js';
import { mergeParts } from './boxmerge.js';

// The stand in its own frame, the right-hand one: x grows away from the field. The left stand is this mesh mirrored.
export const STAND = Object.freeze({
  X0: 75, X1: 84, Z0: -120, Z1: -20,          // the footprint (venues.js: the old three concrete steps)
  TIERS: 3, STEP: 2.6, RISE: 2.2,             // each tier is STEP deep and RISE higher than the one in front
  SEAT_Y: 0.46,                               // a bench top above its tier
  ROOF_SPANS: 6,
  PER: 140,                                   // fans in a stand
});

const CREAM = 0xfbf1dc, STEP_COL = 0xdccfb6, WALL = 0x1d7f6b, BACK = 0x1e6a4a, RED = 0xe04e37, RAIL = 0xf6ecd2;
// One colour a section, so "Section C wants a ball" can be read off the seats.
export const SECTION_COLS = Object.freeze([0xe04e37, 0xf3b63a, 0x2a9d8f, 0x3d7fd6, 0xef7fa7, 0x8bc34a]);

// One stand: 1 draw call, about 1.4k triangles.
export function standGeometry(side = 1) {
  const sections = SECTIONS.filter(sc => sc.side === side).sort((a,b) => a.z0-b.z0);
  const P = [], S = STAND, len = S.Z1 - S.Z0, zc = (S.Z0 + S.Z1) / 2;
  const box = (w, h, d, color, x, y, z, rz = 0) => P.push({ w, h, d, color, x, y, z, rz });
  const top = S.TIERS * S.RISE;
  for (let t = 0; t < S.TIERS; t++) {
    const x0 = S.X0 + t * S.STEP, h = (t + 1) * S.RISE;
    box(S.X1 - x0, h, len, STEP_COL, (x0 + S.X1) / 2, h / 2, zc);
    const bench = (from, to, color) => {
      const z = (from + to) / 2, length = to - from - .5;
      if (length <= 0) return;
      box(1.5, .12, length, color, x0 + 2, h + S.SEAT_Y - .06, z);
      box(.12, .62, length, color, x0 + 2.5, h + S.SEAT_Y + .3, z);
    };
    let start = SOUV.RAIL_Z0;
    for (const sc of sections) {
      bench(start, sc.z0, CREAM);
      bench(sc.z0, sc.z1, SECTION_COLS[sc.i]);
      start = sc.z1;
    }
    bench(start, SOUV.RAIL_Z1, CREAM);
  }
  // The field wall: a painted band with a cream cap, and a rail along the front row.
  box(0.1, S.RISE - 0.5, len, WALL, S.X0 - 0.05, (S.RISE - 0.5) / 2 + 0.25, zc);
  box(0.24, 0.14, len, CREAM, S.X0, S.RISE + 0.07, zc);
  for (let z = S.Z0; z <= S.Z1 + 0.01; z += 4) box(0.12, 0.95, 0.12, RAIL, S.X0 + 0.12, S.RISE + 0.47, z);
  box(0.1, 0.1, len, RAIL, S.X0 + 0.12, S.RISE + 0.95, zc);
  // The back wall, and a striped awning on struts (the kitchen's red and cream).
  box(0.5, top + 4.4, len, BACK, S.X1 + 0.25, (top + 4.4) / 2, zc);
  box(0.6, 0.3, len, CREAM, S.X1 + 0.25, top + 4.55, zc);
  const roofY = top + 4.9, roofW = 6.4, tilt = -0.13, n = 25, pw = len / n;
  for (let i = 0; i < n; i++) box(roofW, 0.16, pw, i % 2 ? CREAM : RED, S.X1 + 0.3 - roofW / 2, roofY, S.Z0 + (i + 0.5) * pw, tilt);
  const edgeX = S.X1 + 0.3 - roofW, edgeY = roofY + Math.sin(-tilt) * roofW / 2;
  box(0.14, 0.5, len, CREAM, edgeX + 0.05, edgeY - 0.2, zc);                          // the valance
  for (let i = 0; i <= S.ROOF_SPANS; i++) {
    const z = SOUV.RAIL_Z0 + i * (SOUV.RAIL_Z1 - SOUV.RAIL_Z0) / S.ROOF_SPANS;
    const section = sections.find(sc => z >= sc.z0 && z <= sc.z1);
    box(0.22, edgeY - top - 0.4, 0.22, CREAM, edgeX + 0.6, top + (edgeY - top - 0.4) / 2, z);   // a strut
    box(0.08, 1.7, 0.08, RAIL, edgeX + 0.1, edgeY + 0.85, z);                         // a pole
    box(0.05, 0.5, 0.95, section ? SECTION_COLS[section.i] : CREAM, edgeX + 0.1, edgeY + 1.42, z + 0.5);   // its pennant
  }
  const g = mergeParts(P);
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// One fan, seated, facing +z, the seat at y 0. Vertex attribute aTint says what colours a vertex:
// 1 the instance colour (shirt and cap), -1 the instance skin (aSkin), 0 its own baked colour.
// aUp is how far a vertex moves when the arms go up. Low (Xbox Auto) drops the arms and legs: 48 triangles, what an old egg cost.
export function fanGeometry(low = false) {
  const P = [], tag = (p, tint, up = 0) => { p.tint = tint; p.up = up; P.push(p); };
  tag({ g: new THREE.CylinderGeometry(0.21, 0.31, 0.52, 4), x: 0, y: 0.26, z: 0, ry: Math.PI / 4 }, 1);   // a chunky taper
  tag({ g: new THREE.IcosahedronGeometry(0.21, 0), x: 0, y: 0.71, z: 0.01 }, -1);
  tag({ w: 0.36, h: 0.1, d: 0.42, x: 0, y: 0.9, z: 0.05 }, 1);                          // the cap, peak forward
  if (!low) {
    tag({ w: 0.42, h: 0.15, d: 0.36, color: 0x3d4a66, x: 0, y: 0.04, z: 0.22 }, 0);     // knees
    for (const s of [-1, 1]) tag({ w: 0.11, h: 0.36, d: 0.11, x: s * 0.29, y: 0.3, z: 0.03 }, -1, s);
  }
  const g = mergeParts(P), n = g.attributes.position.count, idx = g.index.array;
  const tint = new Float32Array(n), up = new Float32Array(n * 3);
  for (const p of P) for (let i = p.start; i < p.end; i++) {
    const v = idx[i];
    tint[v] = p.tint;
    if (p.up) { up[v * 3] = p.up * 0.05; up[v * 3 + 1] = 0.46; }
  }
  g.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
  g.setAttribute('aUp', new THREE.BufferAttribute(up, 3));
  return g;
}

const SHIRTS = [0xe04e37, 0xf3b63a, 0x2a9d8f, 0x3d7fd6, 0xef7fa7, 0xfbf1dc, 0xf28a2e, 0x8bc34a, 0x7b5fd0];
const SKINS = [0xffc591, 0xf0b07a, 0xc98a5a, 0x8d5a3b, 0x6b4129, 0xffd9b0];
// A small fixed-seed generator: the same crowd every visit and on every client, and tests can read it.
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; }; }

// Where every fan sits. side: -1 the left stand, 1 the right. -> [{ x, y, z, yaw, s, shirt, skin }]
export function fanSpots(side) {
  const S = STAND, out = [], r = rng(side < 0 ? 3301 : 7717);
  for (let i = 0; i < S.PER; i++) {
    const t = i % 3, row = (i / 3) | 0;
    out.push({
      x: side * (S.X0 + t * S.STEP + 1.7 + (row % 2) * 0.55), y: (t + 1) * S.RISE + S.SEAT_Y,
      z: SOUV.RAIL_Z0 + (row % 47) * 2.0 + (i % 2) * 0.7,
      yaw: -side * Math.PI / 2 + (r() - 0.5) * 0.5, s: 1.3 + r() * 0.35,
      shirt: SHIRTS[(r() * SHIRTS.length) | 0], skin: SKINS[(r() * SKINS.length) | 0],
    });
  }
  return out;
}

// The fans' material and its two uniforms. One material and one program for both stands.
export function fanMaterial() {
  const U = { uT: { value: 0 }, uBob: { value: 0.35 } };
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x15100a });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTint; attribute vec3 aUp; attribute vec3 aSkin; attribute float aRequest; uniform float uT; uniform float uBob;')
      .replace('#include <color_vertex>', `#include <color_vertex>
#ifdef USE_INSTANCING_COLOR
  vColor.xyz = color.xyz * (aTint > 0.5 ? instanceColor.xyz : (aTint < -0.5 ? aSkin : vec3(1.0)));
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  { float rrUp = max(0.0, sin(uT * 3.0 + instanceMatrix[3].z * 2.3 + instanceMatrix[3].x * 1.1));
    transformed.y += rrUp * uBob / max(0.001, length(instanceMatrix[1].xyz));
    transformed += aUp * mix(rrUp * smoothstep(0.12, 0.3, uBob), 0.8 + 0.2 * rrUp, aRequest); }
#endif`);
  };
  m.customProgramCacheKey = () => 'rr-stand-fans';
  m.userData.fans = U;
  return m;
}

// A stand's fans: one InstancedMesh, written once. mat is shared by both stands.
export function buildFans(side, low, mat) {
  const geo = fanGeometry(low);
  const spots = fanSpots(side), im = new THREE.InstancedMesh(geo, mat, spots.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  const skin = new Float32Array(spots.length * 3);
  spots.forEach((f, i) => {
    im.setMatrixAt(i, M.compose(V.set(f.x, f.y, f.z), Q.setFromAxisAngle(Y, f.yaw), Sc.set(f.s, f.s, f.s)));
    im.setColorAt(i, C.set(f.shirt));
    C.set(f.skin).toArray(skin, i * 3);
  });
  // Full-detail fans can wave their own arms. Only update the mask when the lit sections change.
  geo.setAttribute('aRequest', new THREE.InstancedBufferAttribute(new Float32Array(spots.length), 1));
  im.userData.hasArms = !low;
  geo.setAttribute('aSkin', new THREE.InstancedBufferAttribute(skin, 3));
  im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
  im.name = side < 0 ? 'fans_left' : 'fans_right';
  // Real bounds (the matrices never change), padded for the bob and the raised arms: off screen, it is not drawn.
  im.computeBoundingSphere(); im.boundingSphere.radius += 1.6;
  return im;
}
