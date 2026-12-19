// The pressure washer's nozzle in your hands, one shape a tier of the wand row (Pocket Muni): the hose's red stub,
// the wide yellow fan, the long green turbo, and the foam cannon: a white bell with a bottle of foam slung under it.
// Each is ONE small vertex-coloured mesh, built once and cached; props.js swaps the geometry when the tier changes.
// Its own frame is the old nozzle's: y runs along the barrel, -y is the muzzle, +z hangs down, the origin is the collar.
// The colours come from upgradevis.js NOZZLE, the same table the shop describes. Budgets: test/nozzlekit.test.mjs.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { NOZZLE } from './upgradevis.js';

const CREAM = 0xfbf1dc, TEAL = 0x1d7f6b, DARK = 0x2a2d33, GOLD = 0xf3b63a, RED = 0xe04e37;
const cache = new Map();

export function nozzleParts(tier) {
  const t = Math.max(0, Math.min(NOZZLE.length - 1, tier | 0)), c = NOZZLE[t].c, P = [];
  const cyl = (r0, r1, len, color, y, n = 12, x = 0, z = 0, rx = 0) => P.push({ g: new THREE.CylinderGeometry(r0, r1, len, n), color, x, y, z, rx });
  cyl(0.042, 0.042, 0.035, t === 3 ? RED : c, 0);                              // the collar on the lance, every tier
  if (t === 0) cyl(0.03, 0.026, 0.03, DARK, -0.03, 10);                        // a plain jet
  if (t === 1) {                                                               // the fan: a flat mouth, wide across
    P.push({ g: new THREE.CylinderGeometry(0.032, 0.085, 0.075, 10).scale(1, 1, 0.42), color: c, x: 0, y: -0.052, z: 0 });
    P.push({ w: 0.15, h: 0.012, d: 0.022, color: DARK, x: 0, y: -0.092, z: 0 });
  }
  if (t === 2) {                                                               // the turbo: a long ribbed barrel
    cyl(0.03, 0.03, 0.12, c, -0.075, 10);
    for (const y of [-0.04, -0.075, -0.11]) cyl(0.04, 0.04, 0.012, GOLD, y, 10);
    cyl(0.026, 0.034, 0.02, DARK, -0.143, 10);
  }
  if (t === 3) {                                                               // the foam cannon
    cyl(0.04, 0.1, 0.1, c, -0.066);                                            // the bell
    cyl(0.104, 0.104, 0.014, CREAM, -0.118);                                   // its rolled lip
    cyl(0.088, 0.088, 0.004, DARK, -0.1265);                                   // the dark mouth
    cyl(0.022, 0.022, 0.04, TEAL, -0.004, 8, 0, 0.055, Math.PI / 2);           // the bottle's neck, down from the collar
    cyl(0.05, 0.046, 0.11, CREAM, -0.004, 10, 0, 0.13, Math.PI / 2);           // the bottle of foam
    cyl(0.052, 0.052, 0.03, RED, -0.004, 10, 0, 0.125, Math.PI / 2);           // its label
    cyl(0.03, 0.04, 0.02, TEAL, -0.004, 8, 0, 0.195, Math.PI / 2);             // and its cap
  }
  return P;
}

export function nozzleGeometry(tier) {
  const t = Math.max(0, Math.min(NOZZLE.length - 1, tier | 0));
  if (!cache.has(t)) { const g = mergeParts(nozzleParts(t)); g.computeBoundingBox(); g.computeBoundingSphere(); cache.set(t, g); }
  return cache.get(t);
}
