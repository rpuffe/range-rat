// The Visitors' models (web/js/uforules.js has the rules): the saucer, its beam, its shadow, the claims desk it leaves
// at the back fence and the adjuster behind it. Pocket Muni: chunky, rounded, warm, vertex-coloured.
//
// Five meshes at most, five draw calls at most, on two shared materials plus the beam's and the shadow's own:
//   saucer    one merged mesh (the toy material)        beam      one open cone with a glow disc (additive, unlit)
//   shadow    one dark disc on the grass                desk      one merged mesh: table, chair, sign, queue ropes
//   adjuster  one merged mesh, so he can nod and stamp
// The view (views/ufo.js) fetches this file the first time a saucer is due and adds the group to the scene only while
// a visit is on. Budgets are pinned in test/ufokit.test.mjs. Local frames: the saucer hangs from its own origin (the
// hull's middle); the desk and the adjuster stand at the table's spot and face +z, toward the bays.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { PAL, sculpt, toyMat, trisOf } from './living/toykit.js';

export const SAUCER = Object.freeze({ R: 4.3, BELLY: 1.25 });   // m: the rim's radius; how far the emitter hangs under the origin
const GREY = 0x9fb8a8, SUIT = 0x39414f, STEEL = 0x8a8f99, GLASS = 0x8fd6c8;

export function saucerGeo(low = false) {
  const n = low ? 10 : 18, P = [];
  const cyl = (r0, r1, h, color, y, seg = n) => P.push({ g: new THREE.CylinderGeometry(r0, r1, h, seg), color, y });
  P.push({ g: new THREE.SphereGeometry(4.2, n, low ? 4 : 6).scale(1, 0.24, 1), color: PAL.cream });          // the hull
  cyl(SAUCER.R, SAUCER.R, 0.3, PAL.red, 0);                                                                  // the rim band
  cyl(2.7, 1.9, 0.5, PAL.teal, -0.85);                                                                       // the belly
  cyl(1.5, 1.25, 0.2, PAL.gold, -SAUCER.BELLY + 0.1);                                                        // the emitter
  cyl(2.0, 2.25, 0.26, PAL.gold, 0.72);                                                                      // the dome's collar
  P.push({ g: new THREE.SphereGeometry(1.9, n, low ? 3 : 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.92, 1), color: GLASS, y: 0.8 });
  const lights = low ? 6 : 8;
  for (let i = 0; i < lights; i++) {
    const a = i / lights * Math.PI * 2;
    P.push({ g: new THREE.SphereGeometry(0.34, low ? 5 : 6, low ? 3 : 4), color: i % 2 ? PAL.red : PAL.gold, x: Math.cos(a) * 3.35, y: -0.62, z: Math.sin(a) * 3.35 });
  }
  cyl(0.06, 0.06, 1.0, PAL.ink, 3.0, 5);                                                                     // the aerial
  P.push({ g: new THREE.SphereGeometry(0.22, 6, 4), color: PAL.red, y: 3.55 });
  // A parking permit on the hull, because of course it has one.
  P.push({ w: 0.7, h: 0.04, d: 0.5, color: PAL.white, x: 0, y: 0.98, z: 2.6, rx: 0.42 });
  P.push({ w: 0.5, h: 0.05, d: 0.16, color: PAL.red, x: 0, y: 1.02, z: 2.5, rx: 0.42 });
  return mergeParts(P);
}

// A cone from the emitter (y 0) down one metre (scale.y stretches it to the ground), brightest at the top, with a glow
// disc at its foot. Drawn additively, so it never darkens what is behind it and needs no sorting.
export function beamGeo(low = false) {
  const n = low ? 10 : 16;
  const g = mergeParts([
    { g: new THREE.CylinderGeometry(1.15, 2.5, 1, n, 1, true), color: 0x9ff5d2, y: -0.5 },
    { g: new THREE.CircleGeometry(2.5, n).rotateX(-Math.PI / 2), color: 0xbdf7dd, y: -1 },
  ]);
  const pos = g.attributes.position, col = g.attributes.color;
  // The cone's rim vertices at the foot share y -1 with the disc: they are told apart by their normal (the disc's is up).
  const nor = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), f = nor.getY(i) > 0.9 ? 0.16 : 0.34 + 0.24 * y; col.setXYZ(i, col.getX(i) * f, col.getY(i) * f, col.getZ(i) * f); }
  return g;
}

// A five-row pixel face for the sign: flat quads on the +z side, one per run of lit pixels.
const FONT = {
  C: ['.###', '#...', '#...', '#...', '.###'], L: ['#...', '#...', '#...', '#...', '####'], A: ['.##.', '#..#', '####', '#..#', '#..#'],
  I: ['###', '.#.', '.#.', '.#.', '###'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], S: ['.###', '#...', '.##.', '...#', '###.'],
};
function letters(P, text, cx, cy, z, px, color) {
  const wide = [...text].reduce((a, ch) => a + FONT[ch][0].length + 1, -1);
  let x0 = cx - wide * px / 2;
  for (const ch of text) {
    const rows = FONT[ch];
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        if (row[c] !== '#') continue;
        let e = c; while (e + 1 < row.length && row[e + 1] === '#') e++;
        const w = (e - c + 1) * px;
        P.push({ g: new THREE.PlaneGeometry(w, px), color, x: x0 + c * px + w / 2, y: cy + (2 - r) * px, z });
        c = e;
      }
    });
    x0 += (rows[0].length + 1) * px;
  }
}

export function deskGeo(low = false) {
  const s = sculpt(low), P = s.P;
  // The folding table.
  s.box(2.1, 0.06, 0.85, PAL.cream, 0, 0.76, 0);
  s.box(2.14, 0.05, 0.04, PAL.stone, 0, 0.74, 0.42).box(2.14, 0.05, 0.04, PAL.stone, 0, 0.74, -0.42);
  for (const sx of [-1, 1]) { s.box(0.05, 0.84, 0.05, STEEL, sx * 0.85, 0.38, 0, 0.42).box(0.05, 0.84, 0.05, STEEL, sx * 0.85, 0.38, 0, -0.42); }
  // On it: the IN tray (full), the OUT tray (empty), a stamp pad and a mug.
  s.box(0.42, 0.05, 0.32, PAL.red, -0.68, 0.815, 0.05).box(0.36, 0.1, 0.26, PAL.white, -0.68, 0.87, 0.05).box(0.34, 0.03, 0.25, PAL.white, -0.66, 0.935, 0.06, 0, 0.12);
  s.box(0.42, 0.05, 0.32, PAL.teal, 0.72, 0.815, 0.05);
  s.box(0.2, 0.03, 0.14, PAL.ink, 0.22, 0.805, 0.16);
  s.cyl(0.06, 0.05, 0.12, PAL.gold, -0.2, 0.85, 0.24);
  s.box(0.3, 0.012, 0.4, PAL.white, 0.02, 0.796, -0.02, 0, 0.08);   // the form, squared to the adjuster
  // The folding chair behind it.
  s.box(0.5, 0.05, 0.46, PAL.teal, 0, 0.47, -0.78).box(0.5, 0.46, 0.05, PAL.teal, 0, 0.84, -1.02, -0.1);
  for (const sx of [-1, 1]) s.box(0.04, 0.5, 0.04, STEEL, sx * 0.22, 0.24, -0.62, 0.2).box(0.04, 0.5, 0.04, STEEL, sx * 0.22, 0.24, -0.94, -0.2);
  // The sign on its stake.
  s.cyl(0.05, 0.05, 1.5, 0x6b4a2e, -1.75, 0.75, 0.3, 0, 0, 5);
  s.box(1.7, 0.52, 0.07, PAL.gold, -1.75, 1.72, 0.3).box(1.78, 0.06, 0.09, PAL.red, -1.75, 2.0, 0.3).box(1.78, 0.06, 0.09, PAL.red, -1.75, 1.44, 0.3);
  letters(P, 'CLAIMS', -1.75, 1.72, 0.34, 0.052, PAL.ink);
  // "Please wait behind the line": two short runs of rope and a painted line.
  for (const sx of [-1, 1]) {
    for (const z of [1.5, 3.3]) { s.cyl(0.05, 0.07, 0.95, PAL.gold, sx * 0.95, 0.475, z, 0, 0, 6); s.ell(0.09, 1, 1, 1, PAL.gold, sx * 0.95, 0.98, z); }
    s.box(0.045, 0.045, 1.8, PAL.red, sx * 0.95, 0.84, 2.4);
  }
  s.box(1.5, 0.012, 0.1, PAL.white, 0, 0.012, 1.45);
  return s.geo();
}

// The adjuster: a small grey visitor in a suit, seated. Origin at the chair's seat, so a lean pivots at his hips.
export function adjusterGeo(low = false) {
  const s = sculpt(low);
  s.ell(0.22, 1, 1.15, 0.85, SUIT, 0, 0.26, 0);                                                    // jacket
  s.box(0.1, 0.16, 0.02, PAL.white, 0, 0.36, 0.18).box(0.05, 0.22, 0.025, PAL.red, 0, 0.3, 0.19);   // shirt and tie
  s.box(0.12, 0.07, 0.02, PAL.white, -0.12, 0.34, 0.17, 0, -0.3);                                   // a name badge
  s.ell(0.3, 1, 1.12, 0.95, GREY, 0, 0.82, 0.02);                                                   // the head
  for (const sx of [-1, 1]) {
    s.ell(0.085, 0.8, 1.25, 0.5, PAL.ink, sx * 0.12, 0.84, 0.27, 0, 0, sx * 0.45);                  // eyes
    s.cyl(0.012, 0.012, 0.2, GREY, sx * 0.1, 1.2, 0, 0, sx * -0.3, 4).ell(0.035, 1, 1, 1, PAL.gold, sx * 0.13, 1.3, 0);   // feelers
    s.cyl(0.045, 0.04, 0.36, SUIT, sx * 0.24, 0.3, 0.16, -1.1, 0, low ? 5 : 6).ell(0.055, 1, 0.8, 1, GREY, sx * 0.24, 0.38, 0.34);   // arms, hands on the table
    s.cyl(0.05, 0.045, 0.34, SUIT, sx * 0.1, 0.02, 0.2, -1.45, 0, low ? 5 : 6);                     // legs, along the seat
  }
  s.box(0.1, 0.035, 0.008, PAL.ink, 0, 0.71, 0.29);                                                 // a level little mouth
  s.box(0.09, 0.09, 0.09, PAL.red, 0.24, 0.47, 0.36).cyl(0.025, 0.025, 0.1, PAL.ink, 0.24, 0.56, 0.36, 0, 0, 5);   // the rubber stamp
  return s.geo();
}

const cache = new Map();
const geoOf = (name, make, low) => { const k = name + (low ? 'L' : 'H'); let g = cache.get(k); if (!g) cache.set(k, g = make(low)); return g; };

// Build the set once. Nothing is in a scene until the view adds `group`.
export function buildUfo(low = false) {
  const group = new THREE.Group(); group.name = 'ufo';
  const mat = toyMat();
  const saucer = new THREE.Mesh(geoOf('saucer', saucerGeo, low), mat); saucer.name = 'ufo-saucer'; saucer.rotation.order = 'YXZ';
  const beam = new THREE.Mesh(geoOf('beam', beamGeo, low), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false }));
  beam.name = 'ufo-beam'; beam.renderOrder = 6;
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(SAUCER.R, low ? 10 : 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b1410, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  shadow.name = 'ufo-shadow'; shadow.position.y = 0.04; shadow.renderOrder = 2;
  const desk = new THREE.Group(); desk.name = 'ufo-claims';
  const table = new THREE.Mesh(geoOf('desk', deskGeo, low), mat); table.name = 'ufo-desk';
  const adjuster = new THREE.Mesh(geoOf('adjuster', adjusterGeo, low), mat); adjuster.name = 'ufo-adjuster'; adjuster.position.set(0, 0.5, -0.78);
  desk.add(table, adjuster);
  for (const m of [saucer, beam, shadow, desk]) { m.visible = false; group.add(m); }
  const tris = { saucer: trisOf(saucer.geometry), beam: trisOf(beam.geometry), shadow: trisOf(shadow.geometry), desk: trisOf(table.geometry), adjuster: trisOf(adjuster.geometry) };
  return { group, saucer, beam, shadow, desk, table, adjuster, tris, draws: 5,
    dispose() { beam.material.dispose(); shadow.material.dispose(); shadow.geometry.dispose(); } };
}
