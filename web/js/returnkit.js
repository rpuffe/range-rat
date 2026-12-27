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
  hub: { mast: [-0.82, 0.46], mastH: 7.6, ballR: 1.0, signY: 4.6, signW: 3.3, signH: 1.14, funnel: { y0: 0.98, y1: 1.47, r0: 0.2, r1: 0.47 } },
  field: { mast: [-0.72, -0.3], mastH: 5.2, ballR: 0.72, signY: 3.0, signW: 1.8, signH: 0.46 },
  RED: 0xe83c20, WHITE: 0xf7f4ec, STEEL: 0x9aa1a7, TEE: 0xffb22e, BLUE: 0x2f6fbf, BALL: 0xffffff, DARK: 0x2a2418,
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
export function softBox(w, h, d, r = 0.06, bevel = 0.03, opening = 0) {
  const shape = roundRect(w - 2 * bevel, h - 2 * bevel, r);
  if (opening) shape.holes.push(new THREE.Path().absarc(0, 0, opening + bevel, 0, Math.PI * 2, true));
  const g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(d - 2 * bevel) / 2);
  return g;
}

// The landmark: a striped mast at (x, z) local, height H, a tee and a faceted ball on top, and the sign plate pair
// at signY. put(geo, colour, matrix, uv): uv 'sign' for the plate faces (the caller maps them to its atlas row),
// anything else plain (vertex colour only).
export function landmark(put, { x, z, H, ballR, signY, signW, signH, signYaw = 0 }) {
  // the mast: red and white bands, 0.5 m each, then a steel cap
  const bands = Math.floor((H - 0.4) / 0.5);
  const mr = H > 6 ? 0.18 : 0.09;   // a stouter mast for the tall one
  for (let i = 0; i < bands; i++) put(new THREE.CylinderGeometry(mr, mr, 0.5, 10, 1, true), i % 2 ? KIT.WHITE : KIT.RED, M(x, 0.2 + 0.25 + i * 0.5, z));
  put(new THREE.CylinderGeometry(0.11, 0.13, 0.4, 10), KIT.STEEL, M(x, 0.2, z));                         // the foot collar
  put(new THREE.CylinderGeometry(0.3, 0.34, 0.06, 12), KIT.STEEL, M(x, 0.03, z));                         // the base plate
  const top = 0.2 + bands * 0.5;
  // the tee: a lathe (a golf tee, giant), its cup holding the ball
  const k = ballR / 0.62;   // the tee scales with its ball
  const tee = new THREE.LatheGeometry([[0.0, 0], [0.06, 0.02], [0.07, 0.25], [0.1, 0.36], [0.38, 0.48], [0.41, 0.53]].map(([r, y]) => new THREE.Vector2(r * k, y * k)), 12);
  put(tee, KIT.TEE, M(x, top, z));
  // The hub ball samples the lower-left dimple patch on the sign atlas.
  const ballY = top + 0.48 * k + ballR * 0.82;
  if (H === KIT.hub.mastH) {
    const ball = new THREE.SphereGeometry(ballR, 24, 16);
    const uv = ball.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (8 + uv.getX(i) * 144) / 512, (4 + uv.getY(i) * 72) / 256);
    put(ball, KIT.BALL, M(x, ballY, z), 'uv');
  } else put(new THREE.IcosahedronGeometry(ballR, 2), KIT.BALL, M(x, ballY, z));
  // the sign: a bevelled red frame and the two printed faces
  // Both printed faces must clear the full diameter of the striped pole.
  const depth = 2 * mr + 0.04, face = depth / 2 + 0.025;   // any closer and, from down the range, the frame broke through the words
  put(softBox(signW + 0.14, signH + 0.14, depth, 0.1, 0.025), KIT.WHITE, M(x, signY, z, 0, signYaw));
  put(new THREE.PlaneGeometry(signW, signH), 0xffffff, M(x - face * Math.sin(signYaw), signY, z - face * Math.cos(signYaw), 0, signYaw + Math.PI), 'sign');   // faces -z (the range)
  put(new THREE.PlaneGeometry(signW, signH), 0xffffff, M(x + face * Math.sin(signYaw), signY, z + face * Math.cos(signYaw), 0, signYaw), 'sign');             // and +z (the hub)
  // the sign's bracket arms
  for (const dy of [-signH / 2 - 0.02, signH / 2 + 0.02]) put(new THREE.BoxGeometry(0.06, 0.05, 0.14), KIT.STEEL, M(x, signY + dy, z));
  return ballY + ballR;   // the ball's top (for tests and name tags)
}

// The main return's parts, in its local frame (origin at the bin's foot, -z the range side). Its funnel hopper sits
// where the old blue bucket did (same rim height), so props.js's mud lip still lands on its rim.
export function hubParts(put) {
  const H = KIT.hub, f = H.funnel;
  // Keep the centre of the red cabinet clear for the washable decal.
  put(softBox(2.14, 0.17, 1.34, 0.04, 0.03), 0x143e3a, M(0, 0.105, 0));
  put(softBox(2.14, 0.12, 1.34, 0.025, 0.024), 0xffe5a8, M(0, 0.988, 0));
  for (const s of [-1, 1]) {
    put(new THREE.CylinderGeometry(0.136, 0.136, 0.86, 12), 0xeb4324, M(s * 0.933, 0.56, -0.535));
    for (const y of [0.28, 0.83]) {
      put(new THREE.CylinderGeometry(0.074, 0.074, 0.043, 8), 0xffc33c, M(s * 0.93, y, -0.675, Math.PI / 2));
    }
    put(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16), 0xf2ab12, M(s * 1.06, 0.54, 0, 0, 0, Math.PI / 2));
    put(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8), 0xffebc5, M(s * 1.15, 0.54, 0, 0, 0, Math.PI / 2));
  }
  put(new THREE.CylinderGeometry(0.285, 0.32, 0.09, 20), 0xffb01c, M(0, 1.085, 0));
  const prof = [];
  for (let i = 0; i <= 6; i++) { const k = i / 6; prof.push(new THREE.Vector2(f.r0 + (f.r1 - f.r0) * k * k, f.y0 + (f.y1 - f.y0) * k)); }
  put(new THREE.LatheGeometry(prof, 16), 0x18b471, M(0, 0, 0));
  put(new THREE.TorusGeometry(f.r1, 0.065, 6, 18), 0x69efae, M(0, f.y1, 0, Math.PI / 2));             // the rolled rim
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
  // Fewer dimples near the poles keep the spacing even on a sphere.
  for (let j = 0; j < 9; j++) {
    const n = Math.round(18 * Math.sin(Math.PI * (j + 0.5) / 9));
    for (let i = 0; i < n; i++) {
      const x = 8 + (i + (j % 2 ? 0.65 : 0.35)) * 144 / n, y = 184 + j * 8;
      g.save(); g.translate(x, y); g.scale(18 / n, 1);
      const dimple = g.createLinearGradient(0, -3, 0, 3);
      dimple.addColorStop(0, '#92a9c2'); dimple.addColorStop(1, '#fffefb');
      g.fillStyle = dimple; g.beginPath(); g.arc(0, 0, 2.8, 0, 2 * Math.PI); g.fill(); g.restore();
    }
  }
  const enamel = g.createLinearGradient(0, 0, 0, 176);
  enamel.addColorStop(0, '#ff7141'); enamel.addColorStop(0.28, '#f33419'); enamel.addColorStop(1, '#b82015');
  g.fillStyle = enamel; g.fillRect(0, 0, 512, 176);
  g.strokeStyle = '#f7f4ec'; g.lineWidth = 8; g.beginPath(); g.roundRect(10, 10, 492, 156, 26); g.stroke();
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = '#8a2416'; g.shadowOffsetY = 4;
  g.font = '900 70px Impact, "Arial Black", system-ui, sans-serif'; g.fillText('BALL RETURN', 256, 66, 454);
  g.fillStyle = '#ffd23f'; g.font = '900 44px Impact, "Arial Black", system-ui, sans-serif'; g.fillText('▼  BANK HERE  ▼', 256, 132);
  return c;
}
