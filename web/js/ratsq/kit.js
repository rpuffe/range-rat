// Range Rat²'s modelling kit: primitives in, ONE indexed geometry out. Build time only; nothing here runs per frame.
//   const b = batch(); b.add(geo, colour, M(x, y, z, rx, ry, rz, sx, sy, sz), opts); b.build({ uv, skin, ao })
// colour: a hex, or a function (x, y, z) -> hex of the vertex's position in the batch frame (stripes, wood grain).
// opts: vary   per-vertex brightness noise (default 0.05: felt, dirt and cardboard look handled, not flat)
//       ao     false: skip the contact darkening near the ground (flat things lying on it, the ground itself)
//       uv     [u0, v0, u1, v1]: squeeze the part's own uvs into that atlas rect; 'own': keep them; unset: plain texel
//       tag    a name: the part's vertices can be folded away and back later (showTag): look-dependent dressing
//       bone   skin index (skinned movers): the part follows that bone
//       shade  (x, y, z) -> multiplier, after everything else
import * as THREE from 'three';

const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), K = new THREE.Color();

export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));

// A cheap smooth-ish wobble in [-1, 1]: enough to stop large faces looking printed.
export const wob = (x, y, z) => Math.sin(x * 0.71 + z * 0.37 + Math.sin(z * 0.53 - y * 0.4) * 1.7) * Math.cos(z * 0.67 - x * 0.29 + Math.sin(x * 0.41 + y * 0.3) * 1.3);
export const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- shapes
export function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  r = Math.max(0.0005, Math.min(r, w / 2, h / 2));
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// A chunky rounded box (w × h × d, centred): rounded corners in xy, bevelled front and back. seg 1 is a chamfer.
export function rbox(w, h, d, r = 0.3, seg = 1) {
  const b = Math.max(0.001, Math.min(r, d / 2 - 0.001, w / 2 - 0.001, h / 2 - 0.001));
  const g = new THREE.ExtrudeGeometry(roundRect(w - 2 * b, h - 2 * b, b), { depth: Math.max(0.001, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: seg, curveSegments: seg });
  g.translate(0, 0, -(d - 2 * b) / 2);
  return g;
}
export const box = (w, h, d, sx = 1, sy = 1, sz = 1) => new THREE.BoxGeometry(w, h, d, sx, sy, sz);
export const cyl = (rt, rb, h, n = 10, open = false, hs = 1) => new THREE.CylinderGeometry(rt, rb, h, n, hs, open);
export const ball = (r, w = 10, h = 7) => new THREE.SphereGeometry(r, w, h);
export const lathe = (pts, n = 12) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
export const tube = (pts, r, seg = 16, n = 6, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), seg, r, n, closed);
export const plane = (w, h, sx = 1, sy = 1) => new THREE.PlaneGeometry(w, h, sx, sy);
export const disc = (r, n = 12) => new THREE.CircleGeometry(r, n);
export const torus = (r, t, n = 6, m = 14, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, n, m, arc);
// An extruded 2D shape from [x, y] points (in the xy plane, depth along z, centred).
export function prism(points, depth, bevel = 0) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -depth / 2);
  return g;
}
// A sagging string between a and b: n + 1 points.
export function sag(a, b, drop, n = 12) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
  return out;
}

// ---------------------------------------------------------------- the batch
export function batch() {
  const parts = [];
  const api = {
    add(geo, color, m = null, o = {}) { parts.push({ geo, color, m, o }); return api; },
    get size() { return parts.length; },
    // uv: [u, v] for parts with no uv option (a plain texel), or false for no uv attribute at all.
    // ao: [y0, y1, min]: darken vertices below y1 toward `min` at y0 (contact shading); null for none.
    // light: (x, y, z) -> multiplier for every part (the set's lamp falloff); a part opts out with { lamp: false }.
    build({ uv = false, skin = false, ao = [0, 1.4, 0.72], light = null } = {}) {
      let nv = 0, ni = 0;
      for (const p of parts) { const g = p.geo; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
      const uvs = uv ? new Float32Array(nv * 2) : null, si = skin ? new Uint16Array(nv * 4) : null, sw = skin ? new Float32Array(nv * 4) : null;
      const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      const tags = new Map();
      let vo = 0, io = 0, pi = 0;
      for (const { geo: g, color, m, o } of parts) {
        pi++;
        if (m) g.applyMatrix4(m);
        const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, n = P.count;
        const vary = o.vary ?? 0.05, useAo = ao && o.ao !== false, seed = hash(pi, n, 1.7) * 10;
        const fn = typeof color === 'function';
        if (!fn) K.set(color);
        const part = (hash(pi * 0.37, n * 0.11, 3.3) - 0.5) * vary * 0.8;   // a per-part shade, so repeats differ
        for (let i = 0; i < n; i++) {
          const x = P.getX(i), y = P.getY(i), z = P.getZ(i), j = vo + i;
          pos[j * 3] = x; pos[j * 3 + 1] = y; pos[j * 3 + 2] = z;
          V.fromBufferAttribute(N, i).normalize(); nor[j * 3] = V.x; nor[j * 3 + 1] = V.y; nor[j * 3 + 2] = V.z;
          if (fn) C.set(color(x, y, z)); else C.copy(K);
          let k = 1 + part + vary * (0.65 * wob(x * 1.9 + seed, y * 1.9, z * 1.9) + 0.35 * (hash(x, y, z) * 2 - 1));
          if (useAo) k *= ao[2] + (1 - ao[2]) * smooth(ao[0], ao[1], y);
          if (o.shade) k *= o.shade(x, y, z);
          if (light && o.lamp !== false) k *= light(x, y, z);
          col[j * 3] = C.r * k; col[j * 3 + 1] = C.g * k; col[j * 3 + 2] = C.b * k;
          if (uvs) {
            if (Array.isArray(o.uv) && U) { uvs[j * 2] = o.uv[0] + (o.uv[2] - o.uv[0]) * U.getX(i); uvs[j * 2 + 1] = o.uv[1] + (o.uv[3] - o.uv[1]) * U.getY(i); }
            else if (o.uv === 'own' && U) { uvs[j * 2] = U.getX(i); uvs[j * 2 + 1] = U.getY(i); }
            else { uvs[j * 2] = uv[0]; uvs[j * 2 + 1] = uv[1]; }
          }
          if (si) { si[j * 4] = o.bone ?? 0; sw[j * 4] = 1; }
        }
        if (g.index) for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo; else for (let i = 0; i < n; i++) idx[io + i] = vo + i;
        if (o.tag) { if (!tags.has(o.tag)) tags.set(o.tag, []); tags.get(o.tag).push(vo, n); }
        vo += n; io += g.index ? g.index.count : n;
        g.dispose();
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      out.setAttribute('color', new THREE.BufferAttribute(col, 3));
      if (uvs) out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      if (si) { out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
      out.setIndex(new THREE.BufferAttribute(idx, 1));
      out.computeBoundingSphere();
      out.userData.tags = tags;
      if (tags.size) out.userData.rest = pos.slice();
      parts.length = 0;
      return out;
    },
  };
  return api;
}

// Fold a tagged part away (every vertex onto its first: zero-area triangles, nothing drawn) or bring it back.
// Look-dependent dressing costs no extra draw call.
export function showTag(geo, tag, on) {
  const r = geo.userData.tags?.get(tag); if (!r) return;
  const pos = geo.attributes.position.array, rest = geo.userData.rest;
  for (let k = 0; k < r.length; k += 2) {
    const v0 = r[k], n = r[k + 1];
    if (on) pos.set(rest.subarray(v0 * 3, (v0 + n) * 3), v0 * 3);
    else for (let i = 0; i < n; i++) { pos[(v0 + i) * 3] = rest[v0 * 3]; pos[(v0 + i) * 3 + 1] = rest[v0 * 3 + 1]; pos[(v0 + i) * 3 + 2] = rest[v0 * 3 + 2]; }
  }
  geo.attributes.position.needsUpdate = true;
}

// A soft radial dot (white, alpha falls off): the light pools (additive) and the contact shadows (black vertex colour)
// share it. The right half is a vertical beam gradient for the daylight shafts, and a solid white texel.
export function glowTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.62)'); r.addColorStop(0.7, 'rgba(255,255,255,0.2)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const img = g.createImageData(56, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 56; x++) {
    const sx = Math.sin(Math.PI * (x + 0.5) / 56), vy = (y + 0.5) / 64, sy = smooth(0, 0.3, vy) * (1 - smooth(0.75, 1, vy));
    const j = (y * 56 + x) * 4;
    img.data[j] = img.data[j + 1] = img.data[j + 2] = 255; img.data[j + 3] = Math.round(sx * sx * sy * 255);
  }
  g.putImageData(img, 66, 0);
  g.fillStyle = '#fff'; g.fillRect(124, 0, 4, 4);
  return new THREE.CanvasTexture(c);
}
export const GLOW_UV = { dot: [0.004, 0.008, 0.496, 0.992], beam: [66.5 / 128, 0.01, 121.5 / 128, 0.99], solid: [126 / 128, 62 / 64] };
