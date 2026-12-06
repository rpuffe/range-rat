// fb4-spray: the County's houses, one behind each back yard (layout: web/js/county.js houseLayout). Owner: "we dont see
// houses, but we see backyards". Each is a shallow house past the right net, its back wall toward the yard: windows with
// white trim, a back door with a step and a warm patio light, a gable roof, a chimney or an AC unit, a back porch or a
// patio. Every box is vertex-coloured on ONE shared Lambert material (and the lights on one shared unlit one), added to
// the County's static group, so mergeStatic folds all four houses into two draws. Low: no trims, chairs, posts or grilles.
import * as THREE from 'three';
import { MAP } from '../map.js';
import { HOUSE, houseLayout } from '../county.js';

const lit = new THREE.MeshLambertMaterial({ vertexColors: true });
const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
const col = new THREE.Color();

// A non-indexed geometry with a colour attribute (so every part of every house can merge into one buffer).
function paint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  col.setHex(hex);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
// A gable roof's prism: the ridge runs along z. w: across x, h: the rise, len: along z.
function prism(w, h, len) {
  const x = w / 2, z = len / 2;
  const p = [
    -x, 0, z, x, 0, z, 0, h, z,          // the gable ends
    x, 0, -z, -x, 0, -z, 0, h, -z,
    -x, 0, -z, -x, 0, z, 0, h, z, -x, 0, -z, 0, h, z, 0, h, -z,   // the near slope (toward -x)
    x, 0, z, x, 0, -z, 0, h, -z, x, 0, z, 0, h, -z, 0, h, z,      // the far slope
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2));
  g.computeVertexNormals();
  return g;
}

export function addHouses(group, { low = false } = {}) {
  const part = (geo, hex, x, y, z, m = lit) => { const o = new THREE.Mesh(paint(geo, hex), m); o.position.set(x, y, z); group.add(o); return o; };
  const box = (w, h, d, hex, x, y, z, m) => part(new THREE.BoxGeometry(w, h, d), hex, x, y, z, m);
  const X = HOUSE.X, D = HOUSE.DEPTH, STOREY = 3;
  for (const h of houseLayout(MAP.YARDS)) {
    const H = h.storeys * STOREY, zc = h.zc, w = h.w, cx = X + D / 2;
    box(D, H, w, h.wall, cx, H / 2, zc);                                       // the body
    box(D + 0.3, 0.3, w + 0.3, h.trim, cx, 0.15, zc);                          // the footing
    part(prism(D + 0.9, 2.4, w + 0.9), h.roof, cx, H, zc);                     // the roof
    // The back wall (faces -x): the door a third of the way along, windows either side of it, a row upstairs.
    const doorZ = zc + w * 0.18;
    box(0.12, 2.15, 1.05, h.door, X - 0.06, 1.08, doorZ);
    box(0.4, 0.18, 1.6, 0xb9b6ad, X - 0.2, 0.09, doorZ);                       // the step
    box(0.14, 0.22, 0.22, 0xffd27a, X - 0.08, 2.45, doorZ - 0.85, glow);       // the patio light
    const row = (y, skipDoor) => {
      for (let k = -2; k <= 2; k++) {
        const z = zc + k * (w / 5.2);
        if (skipDoor && Math.abs(z - doorZ) < 2.2) continue;
        if (!low) box(0.06, 1.45, 1.65, h.trim, X - 0.03, y, z);               // the frame
        box(0.08, 1.2, 1.4, 0x2b3d52, X - 0.06, y, z);                          // the glass
      }
    };
    row(1.6, true);
    if (h.storeys > 1) row(STOREY + 1.6, false);
    // A chimney through the roof, or an AC unit against the back wall.
    if (h.extra === 'chimney') box(0.9, 3.2, 0.9, 0x8a4a3a, X + 2.2, H + 1.3, zc - w * 0.3);
    else {
      box(1.0, 0.85, 1.0, 0xc9ccd0, X - 0.6, 0.43, zc - w * 0.36);
      if (!low) box(0.04, 0.6, 0.7, 0x55595e, X - 1.12, 0.45, zc - w * 0.36);  // the grille
    }
    // The back porch (a deck, posts and a little roof over the door) or a patio (a slab and two chairs).
    const out = Math.min(HOUSE.PORCH, X - MAP.YARDS.NET_X - HOUSE.PORCH_GAP), px = X - out / 2;
    if (h.yard === 'porch') {
      box(out, 0.3, 4.2, 0x9a7650, px, 0.15, doorZ);
      box(out + 0.2, 0.12, 4.4, h.trim, px, 2.75, doorZ);
      if (!low) for (const s of [-1, 1]) box(0.14, 2.45, 0.14, h.trim, X - out + 0.1, 1.5, doorZ + s * 2);
    } else {
      box(out, 0.08, 5, 0xb9b6ad, px, 0.04, doorZ - 3.2);
      if (!low) for (const s of [-1, 1]) box(0.5, 0.6, 0.5, 0xf0f0ea, px, 0.3, doorZ - 3.2 + s * 1.1);
    }
  }
}
