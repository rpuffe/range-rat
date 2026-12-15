// Pocket Muni turf. The two cuts meet in vertex colour, with no translucent
// ground overlays. Leave a soft, darker shoulder along each side net.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';

export function fairwayGeometry() {
  const positions = [], colours = [], indices = [], normals = [];
  const light = new THREE.Color(0x96c649), dark = new THREE.Color(0x75aa37);
  const shoulder = new THREE.Color(0x427844), c = new THREE.Color();
  const rows = [];
  for (let z = -194; z < 10; z += 12) {
    const cut = rows.length % 4 ? 0.90 : 1.08;
    rows.push([z + 0.24, cut], [z + 11.76, cut]);
  }
  rows[0][0] = -194;
  rows[rows.length - 1][0] = 10;
  const stride = rows.length;
  for (let lane = 0; lane < 64; lane++) {
    for (const edge of [0.04, 1.96]) {
      const x = lane * 2 - 64 + edge;
      for (const [z, cut] of rows) {
        const i = positions.length / 3;
        // Broad warm and cool swathes break up the repeating cut without extra texture taps.
        const tint = .064*Math.sin(x*.31 + z*.16) + .052*Math.cos(x*.13 - z*.27);
        c.copy(lane % 2 ? light : dark).multiplyScalar(cut + tint)
          .lerp(shoulder, THREE.MathUtils.smoothstep(Math.abs(x), 53 + 1.7*Math.sin(z*.17), 63));
        positions.push(x, 0, z);
        colours.push(c.r, c.g, c.b);
        normals.push(0, 1, 0);
        if (i >= stride && i % stride) {
          indices.push(i - stride - 1, i - stride, i, i - stride - 1, i, i - 1);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(colours.length / 3 * 2), 2));
  g.setIndex(indices);
  return g;
}

// A single repeated window box for the purchased flower beds.
export function flowerBoxGeometry() {
  const parts = [
    { w: 3.56, h: 0.34, d: 0.83, y: 0.17, color: 0xa05430 },
    { w: 3.62, h: 0.075, d: 0.91, y: 0.34, color: 0xffbd70 },
    { w: 3.44, h: 0.03, d: 0.76, y: 0.385, color: 0x573d2b },
    { w: 3.6, h: 0.065, d: 0.86, y: 0.055, color: 0x773522 },
  ];
  for (const x of [-1.72, -0.6, 0.6, 1.72]) parts.push({ x, w: 0.11, h: 0.28, d: 0.88, y: 0.19, color: 0xd98341 });
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.43, y = 0.63 + (i % 3) * 0.035;
    parts.push({ x, y: 0.47, g: new THREE.SphereGeometry(1, 6, 4).scale(0.31, 0.2, 0.35), color: i % 2 ? 0x549f37 : 0x317744 });
    for (const side of [-1, 1]) {
      const z = side * 0.24, color = [0xff6974, 0xfff1cb, 0xff9bbb, 0xffc629][i % 4];
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * 0.4;
        parts.push({ x: x + 0.095 * Math.sin(a), y: y + 0.095 * Math.cos(a), z,
          g: new THREE.OctahedronGeometry(0.096), color });
      }
      parts.push({ x, y, z: side * 0.293, g: new THREE.IcosahedronGeometry(0.076), color: 0xffaa17 });
    }
  }
  return mergeParts(parts);
}
