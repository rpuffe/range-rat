// Static scenery in one draw call: merge boxes (and any other three.js primitive) into a single vertex-coloured geometry.
// part = { g?: BufferGeometry (default a box from w/h/d), w, h, d, x, y, z, rx, ry, rz, color }. Without `color`, a g that
// carries its own vertex colours keeps them. Positions are in the group's local frame. Shared by the repair shed (garageview.js) and the on-cart dents (cartwear.js). No per-frame cost.
import * as THREE from 'three';

const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), N = new THREE.Matrix3(), C = new THREE.Color();

export function mergeParts(parts) {
  let nv = 0, ni = 0;
  const geos = parts.map(p => { const g = p.g ?? new THREE.BoxGeometry(p.w, p.h, p.d); nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; return g; });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  parts.forEach((p, k) => {
    const g = geos[k];
    M.compose(V.set(p.x ?? 0, p.y ?? 0, p.z ?? 0), Q.setFromEuler(E.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)), ONE);
    N.getNormalMatrix(M);
    C.set(p.color ?? 0xffffff);
    const P = g.attributes.position, Nn = g.attributes.normal, own = p.color === undefined ? g.attributes.color : null, n = P.count;
    for (let i = 0; i < n; i++) {
      V.fromBufferAttribute(P, i).applyMatrix4(M); pos[(vo + i) * 3] = V.x; pos[(vo + i) * 3 + 1] = V.y; pos[(vo + i) * 3 + 2] = V.z;
      V.fromBufferAttribute(Nn, i).applyMatrix3(N).normalize(); nor[(vo + i) * 3] = V.x; nor[(vo + i) * 3 + 1] = V.y; nor[(vo + i) * 3 + 2] = V.z;
      if (own) C.fromBufferAttribute(own, i);
      col[(vo + i) * 3] = C.r; col[(vo + i) * 3 + 1] = C.g; col[(vo + i) * 3 + 2] = C.b;
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo; else for (let i = 0; i < n; i++) idx[io + i] = vo + i;
    p.start = io; vo += n; io += g.index ? g.index.count : n; p.end = io;
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
