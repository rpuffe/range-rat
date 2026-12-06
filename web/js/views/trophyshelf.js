// Wave 4 (trophy lane, design/fb4-trophy.md): the trophy shelf in the Rat Cabin's lit window (cabin tier 2+). Plank
// shelves across the window, one small trophy per category the crew has won (trophyrules.js), silhouetted against the
// warm pane. Returns mergeKit parts in world coordinates: views/cabin.js merges them into the cabin's own solid mesh, so
// the shelf adds no draw call and nothing per frame; it is rebuilt with the cabin, only when the set changes.
// Low graphics drops the trims (handles, the statue's raised arm and ball, the plaque's gold strip) and uses fewer sides.
import * as THREE from 'three';
import { SHACK } from '../cabin.js';
import { TROPHIES, shelfLayout } from '../trophyrules.js';

const GOLD = 0xd8a838, BASE = 0x4a3626, PLANK = 0x8a7458;
const K = 1.2;   // every trophy's size, so a cup reads from the porch steps
const EU = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const M = (x, y, z, rx = 0) => new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(EU.set(rx, 0, 0)), ONE);

// One trophy's parts, local: base centre at the origin, y up, its front to -x (out of the window). [geo, colour, [x, y, z, rx]]
function trophy(shape, c, low) {
  const seg = low ? 6 : 10, out = [];
  const box = (w, h, d, col, x, y, z, rx = 0) => out.push([new THREE.BoxGeometry(w * K, h * K, d * K), col, [x, y, z, rx]]);
  if (shape === 'cup') {
    box(0.09, 0.035, 0.09, BASE, 0, 0.0175, 0);
    box(0.06, 0.025, 0.06, BASE, 0, 0.047, 0);
    out.push([new THREE.CylinderGeometry(0.014 * K, 0.014 * K, 0.05 * K, 6), GOLD, [0, 0.085, 0]]);
    out.push([new THREE.CylinderGeometry(0.05 * K, 0.022 * K, 0.075 * K, seg), c, [0, 0.147, 0]]);
    if (!low) for (const z of [-0.055, 0.055]) box(0.012, 0.045, 0.012, GOLD, 0, 0.15, z);
  } else if (shape === 'plaque') {
    box(0.06, 0.02, 0.1, BASE, 0, 0.01, 0);
    box(0.025, 0.17, 0.11, BASE, 0.005, 0.105, 0);
    box(0.01, 0.11, 0.08, c, -0.013, 0.115, 0);
    if (!low) box(0.012, 0.022, 0.08, GOLD, -0.013, 0.045, 0);
  } else {   // statue: a little Rat on a plinth, the category's colour, a gold head (and a ball held up, High)
    box(0.08, 0.045, 0.08, BASE, 0, 0.0225, 0);
    out.push([new THREE.CylinderGeometry(0.024 * K, 0.03 * K, 0.09 * K, seg), c, [0, 0.09, 0]]);
    out.push([new THREE.SphereGeometry(0.026 * K, seg, low ? 4 : 6), GOLD, [0, 0.16, 0]]);
    if (!low) {
      box(0.005, 0.02, 0.05, GOLD, -0.041, 0.0225, 0);
      box(0.014, 0.07, 0.014, c, 0, 0.16, 0.035, -0.3);
      out.push([new THREE.SphereGeometry(0.018 * K, 6, 4), GOLD, [0, 0.205, 0.05]]);
    }
  }
  return out;
}

// The shelf for `ids` (trophyrules.js shelfOf: oldest first): [geo, colour, Matrix4][]; empty when nothing is won yet
// (no bare plank hinting at what's to come). Row 0 stands on the window's bottom rail, row 1 on its cross bar.
export function trophyShelfParts(ids, low) {
  if (!ids?.length) return [];
  const S = SHACK, Wn = S.WINDOW, wz = (Wn.z0 + Wn.z1) / 2, ww = Wn.z1 - Wn.z0, x = S.x0 - 0.035;
  const tops = [Wn.y0 + 0.07, (Wn.y0 + Wn.y1) / 2 + 0.055];   // the rail and the cross bar, plus a plank
  const slots = shelfLayout(ids.length), parts = [];
  const rows = slots.some(s => s.row === 1) ? 2 : 1;
  for (let r = 0; r < rows; r++) parts.push([new THREE.BoxGeometry(0.13, 0.03, ww - 0.1), PLANK, M(x, tops[r] - 0.015, wz)]);
  slots.forEach((s, i) => {
    const t = TROPHIES[ids[i]];
    if (!t) return;
    for (const [geo, col, [lx, ly, lz, rx = 0]] of trophy(t.shape, t.c, low)) parts.push([geo, col, M(x + lx * K, tops[s.row] + ly * K, wz + s.dz + lz * K, rx)]);
  });
  return parts;
}
