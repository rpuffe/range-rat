// Range Rat²: one material for the whole cast, so a mouse costs instances, not draw calls.
// A kit geometry is merged from parts, and every vertex carries:
//   color   its own colour (tint 0), or a shade multiplier for a tinted part
//   tint    0 fixed colour, 1 the instance's fur (instanceColor), 2 the instance's cloth (icloth)
//   mask    vec2 bitmasks over the instance's isel.x / isel.y: the vertex shows only while bit isel is set (0: always)
// so a head geometry holds every hat and every expression, and each instance picks one of each. Hidden variants
// collapse to a point (degenerate triangles, never rasterised).
import * as THREE from 'three';

let shared = null;
export function kitMaterial() {
  if (shared) return shared;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float tint;
attribute vec2 mask;
attribute vec3 icloth;
attribute vec2 isel;
bool kitOn(float m, float s) { return m < 0.5 || mod(floor(m / exp2(s)), 2.0) > 0.5; }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if (!kitOn(mask.x, isel.x) || !kitOn(mask.y, isel.y)) transformed = vec3(0.0);`)
      .replace('#include <color_vertex>', `vColor = color;
#ifdef USE_INSTANCING_COLOR
vColor *= tint > 1.5 ? icloth : (tint > 0.5 ? instanceColor.xyz : vec3(1.0));
#endif`);
  };
  mat.customProgramCacheKey = () => 'ratsq-kit';
  shared = mat;
  return mat;
}

// The bitmask of the selector values (0..15) for which keep(v) is true.
export const maskOf = keep => { let m = 0; for (let v = 0; v < 16; v++) if (keep(v)) m += 2 ** v; return m; };

const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Matrix3(), C = new THREE.Color();

// part = { g, x, y, z, rx, ry, rz (XYZ), sx, sy, sz, c: hex (fixed) | t: 1 fur, 2 cloth with k: shade, ma, mb }
//   kf(x, y, z) -> shade, per vertex in the part's own frame (a pale belly painted on, not modelled)
export function kitGeo(parts) {
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.g.attributes.position.count; ni += p.g.index ? p.g.index.count : p.g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), tint = new Float32Array(nv), mask = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const p of parts) {
    const g = p.g;
    M.compose(V.set(p.x ?? 0, p.y ?? 0, p.z ?? 0), Q.setFromEuler(E.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)), S.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1));
    N.getNormalMatrix(M);
    const t = p.t ?? 0;
    if (t) C.setRGB(p.k ?? 1, p.k ?? 1, p.k ?? 1); else C.set(p.c ?? 0xffffff);
    const P = g.attributes.position, Nn = g.attributes.normal, n = P.count;
    for (let i = 0; i < n; i++) {
      const o = (vo + i) * 3;
      if (p.kf) { const k = p.kf(P.getX(i), P.getY(i), P.getZ(i)); C.setRGB(k, k, k); }
      V.fromBufferAttribute(P, i).applyMatrix4(M); pos[o] = V.x; pos[o + 1] = V.y; pos[o + 2] = V.z;
      V.fromBufferAttribute(Nn, i).applyMatrix3(N).normalize(); nor[o] = V.x; nor[o + 1] = V.y; nor[o + 2] = V.z;
      col[o] = C.r; col[o + 1] = C.g; col[o + 2] = C.b;
      tint[vo + i] = t; mask[(vo + i) * 2] = p.ma ?? 0; mask[(vo + i) * 2 + 1] = p.mb ?? 0;
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo; else for (let i = 0; i < n; i++) idx[io + i] = vo + i;
    vo += n; io += g.index ? g.index.count : n;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('tint', new THREE.BufferAttribute(tint, 1));
  out.setAttribute('mask', new THREE.BufferAttribute(mask, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

// An InstancedMesh of a kit geometry with its per-instance fur, cloth and selectors. n instances, all hidden.
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export function kitMesh(geo, n, name) {
  const cloth = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
  const sel = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
  cloth.setUsage(THREE.DynamicDrawUsage); sel.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('icloth', cloth); geo.setAttribute('isel', sel);
  const mesh = new THREE.InstancedMesh(geo, kitMaterial(), n);
  mesh.name = name; mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
  for (let i = 0; i < n; i++) mesh.setMatrixAt(i, ZERO);
  return { mesh, cloth, sel, n,
    fur(i, hex) { C.set(hex); mesh.instanceColor.setXYZ(i, C.r, C.g, C.b); mesh.instanceColor.needsUpdate = true; },
    cloth2(i, hex) { C.set(hex); cloth.setXYZ(i, C.r, C.g, C.b); cloth.needsUpdate = true; },
    pick(i, a, b = 0) { if (sel.getX(i) !== a || sel.getY(i) !== b) { sel.setXY(i, a, b); sel.needsUpdate = true; } },
    put(i, m) { mesh.setMatrixAt(i, m); },
    hide(i) { mesh.setMatrixAt(i, ZERO); },
  };
}
