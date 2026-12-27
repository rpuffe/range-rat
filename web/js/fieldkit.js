// Dimples Rock and the Old Tractor (Pocket Muni): parts for the one mesh terrain.js builds from them and MOW-E's shed.
// Balls and carts meet the circle and the box in map.js (ROCKS, BOXES), so both toys fill those shapes and no more.
// Budgets are pinned in test/fieldkit.test.mjs.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { roundRect } from './returnkit.js';
import { flat, TOY } from './toyparts.js';
import { MAP } from './map.js';

const { CREAM, RED, RED_D, GOLD, DARK } = TOY;
const STONE = 0xc9c8ba, DENT = 0x9c9d92, DENT_LIT = 0xe0dfd0;

// A block w x h x d with rounded edges along z and a bevelled front and back.
export function block(w, h, d, r, low) {
  const b = Math.min(0.05, d / 4);
  return new THREE.ExtrudeGeometry(roundRect(w - 2 * b, h - 2 * b, r), { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: low ? 1 : 3 }).translate(0, 0, b - d / 2);
}

// ---- the Rock: a half-buried golf ball of a boulder ----------------------------------------------------------------
// The stone is an ellipsoid R wide, its middle CY off the grass and its top at map.js's height. Directions: az 0 faces the mats (+z), el is up.
const CY = 0.35, D2R = Math.PI / 180;
function rockGeometry(rock, low) {
  const R = rock.r, RY = rock.h - CY, pos = [], nor = [], col = [], C = new THREE.Color(), tint = new THREE.Color(DENT_LIT);
  // The point on the stone below direction d (any length), lifted `out` along the surface's own normal.
  const on = (d, out) => {
    const u = d.clone().normalize(), n = new THREE.Vector3(u.x / R, u.y / RY, u.z / R).normalize();
    return { p: new THREE.Vector3(u.x * R, CY + u.y * RY, u.z * R).addScaledVector(n, out), n, u };
  };
  const dir = (az, el) => new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  const vert = (v, c, n = v.n) => { pos.push(v.p.x, v.p.y, v.p.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b); };
  const quad = (a, b, c, d, hex, n) => { C.set(hex); for (const v of [a, b, c, a, c, d]) vert(v, C, n); };

  // A dimple: a painted disc, dark at its top edge and light at its bottom one, so it reads as a dent under the sun.
  const seg = low ? 7 : 9, shade = new THREE.Color();
  const dimple = (az, el, r) => {
    const mid = on(dir(az, el), 0.03), side = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), up = new THREE.Vector3().crossVectors(mid.n, side);
    const rim = i => { const a = i / seg * Math.PI * 2, d = mid.u.clone().multiply(new THREE.Vector3(R, RY, R)).addScaledVector(side, r * Math.cos(a)).addScaledVector(up, r * Math.sin(a)); return on(d.divide(new THREE.Vector3(R, RY, R)), 0.03); };
    const paint = i => shade.set(DENT).lerp(tint, Math.max(0, -Math.sin(i / seg * Math.PI * 2)) * 0.8);
    for (let i = 0; i < seg; i++) { vert(mid, C.set(DENT)); vert(rim(i), paint(i)); vert(rim(i + 1), paint(i + 1)); }
  };
  dimple(0, Math.PI / 2 - 0.001, 0.23);
  for (const [el, n, off] of [[66, 7, 0], [27, 13, 0.5], [6, 15, 0]]) {
    for (let i = 0; i < n; i++) {
      const az = (i + off) / n * Math.PI * 2, front = Math.abs(Math.atan2(Math.sin(az), Math.cos(az)));
      if (el > 50 || front > 0.28) dimple(az, el * D2R, 0.23);
    }
  }
  // The 1962 promotional necktie: a band right round him, and a blade that follows his front down to the grass.
  const n = low ? 16 : 24, B0 = 43 * D2R, B1 = 50 * D2R;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, v = (az, el, out) => on(dir(az, el), out);
    quad(v(a, B0, 0.07), v(b, B0, 0.07), v(b, B1, 0.07), v(a, B1, 0.07), RED_D);
    quad(v(a, B1, 0.07), v(b, B1, 0.07), v(b, B1, -0.05), v(a, B1, -0.05), RED_D);
  }
  // Rows down the blade: [elevation of its middle, half its width, how far the row slants, the colour below it].
  const rows = [[45, 0.13, 0, RED], [36, 0.22, 3, CREAM], [31, 0.25, 3, RED], [21, 0.31, 3, GOLD], [17, 0.33, 3, RED], [5, 0.39, 0, RED], [-7, 0.02, 0, RED]];
  const ends = rows.map(([el, hw, slant]) => [-1, 1].map(s => [0.1, -0.05].map(out => on(dir(s * hw / R, (el + s * slant) * D2R), out))));
  for (let i = 0; i < rows.length - 1; i++) {
    const [[l, li], [r, ri]] = ends[i], [[l2, li2], [r2, ri2]] = ends[i + 1], hex = rows[i][3];
    quad(l2, r2, r, l, hex);
    quad(li2, l2, l, li, RED_D, new THREE.Vector3(-1, 0, 0)); quad(r2, ri2, ri, r, RED_D, new THREE.Vector3(1, 0, 0));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const knot = on(dir(0, 46 * D2R), 0.12).p;
  const stone = new THREE.SphereGeometry(1, low ? 16 : 22, low ? 7 : 10, 0, Math.PI * 2, 0, Math.PI / 2 + 12 * D2R).scale(R, RY, R).translate(0, CY, 0);
  return mergeParts([
    { g: stone, color: STONE }, { g },
    { g: new THREE.SphereGeometry(1, low ? 6 : 10, low ? 4 : 6).scale(0.25, 0.19, 0.14), color: RED, x: knot.x, y: knot.y, z: knot.z, rx: -0.8 },
  ]);
}

// ---- the Tractor: nose at +x, 3.2 x 1.8 m on the ground ---------------------------------------------------------------
const GREEN = 0x86b45a, GREEN_D = 0x6a9646, RUST = 0xb8703c, TYRE = 0x2b2d33, TYRE_D = 0x3a3d44, YELLOW = 0xf2bd3a;
function wheel(P, x, z, r, w, seg, low) {
  const s = Math.sign(z), rim = r * 0.56, tyre = [[rim, -w / 2], [r * 0.9, -w / 2], [r, -w * 0.28], [r, w * 0.28], [r * 0.9, w / 2], [rim, w / 2]];
  P.push({ g: new THREE.LatheGeometry(tyre.map(p => new THREE.Vector2(...p)), seg), color: TYRE, x, y: r, z, rx: Math.PI / 2 });
  for (const k of [-1, 1]) P.push({ g: new THREE.CircleGeometry(rim * 1.1, seg), color: YELLOW, x, y: r, z: z + k * w * 0.35, ry: k < 0 ? Math.PI : 0 });
  P.push({ g: new THREE.CylinderGeometry(rim * 0.3, rim * 0.38, 0.1, low ? 5 : 8), color: CREAM, x, y: r, z: z + s * w * 0.4, rx: s * Math.PI / 2 });
}
function tractorGeometry(low) {
  const P = [], side = Math.PI / 2;
  P.push({ w: 2.6, h: 0.26, d: 0.5, color: DARK, x: 0.1, y: 0.72 });                                       // the chassis
  P.push({ g: block(0.78, 0.66, 1.5, 0.2, low), color: GREEN, x: 0.72, y: 1.14, ry: side });               // the hood
  P.push({ g: block(0.7, 0.62, 0.12, 0.14, low), color: CREAM, x: 1.5, y: 1.1, ry: side });                // the grille
  P.push(flat(0.46, 0.4, DARK, { x: 1.575, y: 1.05, ry: side }));
  for (const z of [-0.13, 0, 0.13]) P.push(flat(0.05, 0.4, CREAM, { x: 1.6, y: 1.05, z, ry: side }));
  for (const s of [-1, 1]) {
    P.push({ g: new THREE.CylinderGeometry(0.13, 0.1, 0.12, low ? 6 : 10), color: GOLD, x: 1.52, y: 1.36, z: s * 0.31, rz: -side });   // headlights
    P.push(flat(0.44, 0.2, RUST, { x: 0.42, y: 1.0, z: s * 0.41, ry: s < 0 ? Math.PI : 0 }), flat(0.22, 0.13, RUST, { x: 0.78, y: 0.94, z: s * 0.41, ry: s < 0 ? Math.PI : 0 }));
    for (const x of [-1.2, -0.22]) P.push({ w: 0.08, h: 0.95, d: 0.08, color: GREEN_D, x, y: 1.5, z: s * 0.46 });   // the roof's posts
    // A mudguard: three flat steps over the back wheel.
    for (const a of [-0.85, 0, 0.85]) P.push({ w: 0.8, h: 0.07, d: 0.36, color: GREEN, x: -0.82 + Math.sin(a) * 0.86, y: 0.8 + Math.cos(a) * 0.86, z: s * 0.68, rz: -a });
    wheel(P, -0.82, s * 0.7, 0.78, 0.38, low ? 10 : 16, low);
    wheel(P, 1.02, s * 0.66, 0.44, 0.26, low ? 8 : 12, low);
    if (!low) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; P.push({ w: 0.12, h: 0.06, d: 0.34, color: TYRE_D, x: -0.82 + Math.sin(a) * 0.78, y: 0.78 + Math.cos(a) * 0.78, z: s * 0.7, rz: -a }); }
  }
  P.push({ g: block(1.3, 0.16, 1.36, 0.06, low), color: CREAM, x: -0.72, y: 2.02 });                       // the roof
  P.push({ w: 1.1, h: 0.36, d: 0.9, color: GREEN_D, x: -0.7, y: 0.98 });                                    // the driver's floor
  P.push({ g: block(0.5, 0.14, 0.5, 0.05, low), color: RED, x: -0.82, y: 1.24 }, { w: 0.12, h: 0.42, d: 0.48, color: RED_D, x: -1.08, y: 1.42, rz: 0.15 });   // the seat
  P.push({ g: new THREE.CylinderGeometry(0.03, 0.03, 0.4, 4, 1, true), color: DARK, x: -0.22, y: 1.42, rz: 0.6 }, { g: new THREE.CylinderGeometry(0.2, 0.2, 0.04, low ? 7 : 12), color: DARK, x: -0.33, y: 1.58, rz: 0.6 });   // the wheel
  P.push({ g: new THREE.CylinderGeometry(0.06, 0.06, 0.62, low ? 5 : 8, 1, true), color: DARK, x: 0.98, y: 1.72, z: 0.2 }, { g: new THREE.CylinderGeometry(0.09, 0.07, 0.1, low ? 5 : 8), color: RUST, x: 0.98, y: 2.04, z: 0.2 });   // the stack
  return mergeParts(P);
}

export function fieldParts(low = false) {
  const rock = MAP.ROCKS[0], t = MAP.BOXES[0];
  return [{ g: rockGeometry(rock, low), x: rock.x, z: rock.z }, { g: tractorGeometry(low), x: t.x, z: t.z }];
}
