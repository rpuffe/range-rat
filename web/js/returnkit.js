// The returns' kit (design/models-pilot.md, "build what's missing" #1): the parts that make a ball return read as
// "bank here" from across the range, authored in code. Geometry only, as (geometry, colour, matrix, uvMode) parts that
// the caller merges into ONE mesh per return (vertex colours + its sign atlas), so draw calls don't grow.
//   - a giant faceted golf ball on a giant tee, on a red-and-white striped mast: the landmark you look for;
//   - a big double-sided sign on the mast (the caller's atlas row: "BALL RETURN · BANK HERE", "RETURN 2", ...);
//   - a chunky funnel hopper (lathe, rolled rim) for the main return, and a rounded, bevelled cabinet for the field ones.
// The old builds stay one switch away (`?classic`): main.js and ballreturn.js only add this kit when it's on.
// No DOM here and no state: test/models.test.mjs builds it under node and counts its triangles.
import * as THREE from 'three';

export const KIT = {
  // The hub's ball clears the Board's top (6.6 m) from across the range; the field ones clear their tube (3.8 m).
  hub: { mast: [-0.82, 0.46], mastH: 7.6, ballR: 1.0, signY: 4.6, signW: 2.5, signH: 0.86, funnel: { y0: 0.98, y1: 1.47, r0: 0.2, r1: 0.47 } },
  field: { mast: [-0.72, -0.3], mastH: 5.2, ballR: 0.72, signY: 3.0, signW: 1.8, signH: 0.46 },
  RED: 0xc62a20, WHITE: 0xf7f4ec, STEEL: 0x9aa1a7, TEE: 0xffb22e, BLUE: 0x2f6fbf, BALL: 0xffffff, DARK: 0x2a2418,
};

const M = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));

// A rounded rectangle (w × h, corner r) in the xy plane, centred.
export function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// A rounded, bevelled box (w × h × d), centred, as ExtrudeGeometry (the front and back faces get the bevel).
export function softBox(w, h, d, r = 0.06, bevel = 0.03) {
  const g = new THREE.ExtrudeGeometry(roundRect(w - 2 * bevel, h - 2 * bevel, r), { depth: d - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(d - 2 * bevel) / 2);
  return g;
}

// The landmark: a striped mast at (x, z) local, height H, a tee and a faceted ball on top, and the sign plate pair
// at signY. put(geo, colour, matrix, uv): uv 'sign' for the plate faces (the caller maps them to its atlas row),
// anything else plain (vertex colour only).
export function landmark(put, { x, z, H, ballR, signY, signW, signH, signYaw = 0 }) {
  // the mast: red and white bands, 0.5 m each, then a steel cap
  const bands = Math.floor((H - 0.4) / 0.5);
  const mr = H > 6 ? 0.12 : 0.09;   // a stouter mast for the tall one
  for (let i = 0; i < bands; i++) put(new THREE.CylinderGeometry(mr, mr, 0.5, 10, 1, true), i % 2 ? KIT.WHITE : KIT.RED, M(x, 0.2 + 0.25 + i * 0.5, z));
  put(new THREE.CylinderGeometry(0.11, 0.13, 0.4, 10), KIT.STEEL, M(x, 0.2, z));                         // the foot collar
  put(new THREE.CylinderGeometry(0.3, 0.34, 0.06, 12), KIT.STEEL, M(x, 0.03, z));                         // the base plate
  const top = 0.2 + bands * 0.5;
  // the tee: a lathe (a golf tee, giant), its cup holding the ball
  const k = ballR / 0.62;   // the tee scales with its ball
  const tee = new THREE.LatheGeometry([[0.0, 0], [0.06, 0.02], [0.07, 0.25], [0.1, 0.36], [0.38, 0.48], [0.41, 0.53]].map(([r, y]) => new THREE.Vector2(r * k, y * k)), 12);
  put(tee, KIT.TEE, M(x, top, z));
  // the ball: a faceted golf ball (icosahedron, detail 2: the facets read as dimples)
  const ballY = top + 0.48 * k + ballR * 0.82;
  put(new THREE.IcosahedronGeometry(ballR, 2), KIT.BALL, M(x, ballY, z));
  // the sign: a bevelled red frame and the two printed faces
  put(softBox(signW + 0.14, signH + 0.14, 0.08, 0.06, 0.025), KIT.RED, M(x, signY, z, 0, signYaw));
  put(new THREE.PlaneGeometry(signW, signH), 0xffffff, M(x, signY, z - 0.045, 0, signYaw + Math.PI), 'sign');   // faces -z (the range)
  put(new THREE.PlaneGeometry(signW, signH), 0xffffff, M(x, signY, z + 0.045, 0, signYaw), 'sign');             // and +z (the hub)
  // the sign's bracket arms
  for (const dy of [-signH / 2 - 0.02, signH / 2 + 0.02]) put(new THREE.BoxGeometry(0.06, 0.05, 0.14), KIT.STEEL, M(x, signY + dy, z));
  return ballY + ballR;   // the ball's top (for tests and name tags)
}

// The main return's parts, in its local frame (origin at the bin's foot, -z the range side). Its funnel hopper sits
// where the old blue bucket did (same rim height), so props.js's mud lip still lands on its rim.
export function hubParts(put) {
  const H = KIT.hub, f = H.funnel;
  const prof = [];
  for (let i = 0; i <= 6; i++) { const k = i / 6; prof.push(new THREE.Vector2(f.r0 + (f.r1 - f.r0) * k * k, f.y0 + (f.y1 - f.y0) * k)); }
  put(new THREE.LatheGeometry(prof, 16), KIT.BLUE, M(0, 0, 0));
  put(new THREE.TorusGeometry(f.r1, 0.045, 6, 18), KIT.WHITE, M(0, f.y1, 0, Math.PI / 2));             // the rolled rim
  put(new THREE.CylinderGeometry(f.r0 + 0.02, f.r0 + 0.02, 0.08, 12), KIT.STEEL, M(0, f.y0 + 0.02, 0));  // the throat
  return landmark(put, { x: H.mast[0], z: H.mast[1], H: H.mastH, ballR: H.ballR, signY: H.signY, signW: H.signW, signH: H.signH });
}

// A field return's parts at (X, Z): the rounded cabinet (W × H × D on a pad) and its landmark. The caller keeps its
// lid, mouth and collar.
export function fieldParts(put, X, Z, { W, H, D }) {
  const F = KIT.field;
  put(softBox(W, H, D, 0.08, 0.03), KIT.RED, M(X, 0.08 + H / 2, Z));
  put(new THREE.BoxGeometry(W + 0.04, 0.1, D + 0.04), KIT.WHITE, M(X, 0.08 + H * 0.72, Z));                 // a white band: FHI livery
  return landmark(put, { x: X + F.mast[0], z: Z + F.mast[1], H: F.mastH, ballR: F.ballR, signY: F.signY, signW: F.signW, signH: F.signH });
}

// Merge parts into one non-indexed geometry with vertex colours and uvs. sign(u, v) maps a sign face's uv into the
// atlas row; everything else samples `plainUv` (a white texel).
export function mergeKit(parts, sign = (u, v) => [u, v], plainUv = [0.99, 0.99]) {
  const pos = [], nor = [], col = [], uv = [];
  for (const [geo, color, m, mode] of parts) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    const c = new THREE.Color(color), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b);
      if (mode === 'sign' && u) uv.push(...sign(u.getX(i), u.getY(i)));
      else if (mode === 'uv' && u) uv.push(u.getX(i), u.getY(i));   // the part's own uvs (a tiling texture)
      else uv.push(plainUv[0], plainUv[1]);
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

// The main return's sign (a canvas, browser only): red, "BALL RETURN" in white, "▼ BANK HERE ▼" in yellow.
export function hubSignCanvas() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 256);                 // the bottom half: white (the plain texel lives here)
  g.fillStyle = '#c62a20'; g.fillRect(0, 0, 512, 176);
  g.strokeStyle = '#f7f4ec'; g.lineWidth = 8; g.strokeRect(10, 10, 492, 156);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 70px Impact, "Arial Black", system-ui, sans-serif'; g.fillText('BALL RETURN', 256, 66);
  g.fillStyle = '#ffd23f'; g.font = '900 44px Impact, "Arial Black", system-ui, sans-serif'; g.fillText('▼  BANK HERE  ▼', 256, 132);
  return c;
}
