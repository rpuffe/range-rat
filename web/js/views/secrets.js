// fb4 secrets (design/fb4-secrets.md): the three hidden props for the finds at Tiered, the Stadium and the Orbital. The
// server spots and the cards are story.js (FIND_SPOTS, find:post / find:binos / find:mulligan); this only draws them.
// Each prop is one merged, vertex-coloured mesh built once, static, with no tick: it costs a draw call while on screen
// and nothing else. Each stays from its venue on, like its find. Low drops the carving's text and the finer parts.
import * as THREE from 'three';
import { mergeParts } from '../boxmerge.js';
import { FIND_BY_ID, MULLIGAN_Y } from '../story.js';
import { RIVAL_LOOK } from '../today.js';   // Site 13's jacket colour, for their binoculars

const venueOf = s => (s?.endless ? 5 : s?.venue ?? 0);

// The old bay post under the Tiered deck: a weathered timber post with a cap, a rusted bolt plate and, on High, the
// carving on the face toward the mats (readable from a metre or two, a few pixels from anywhere else).
function post(low) {
  const P = FIND_BY_ID['find:post'], wood = 0x6e5a44, dark = 0x4a3b2c;
  const g = new THREE.Group(); g.name = 'secret_post'; g.position.set(P.x, 0, P.z); g.rotation.y = 0.12;
  const parts = [{ w: 0.2, h: 1.15, d: 0.2, y: 0.575, color: wood }, { w: 0.26, h: 0.06, d: 0.26, y: 1.18, color: dark }];
  if (!low) parts.push({ w: 0.21, h: 0.12, d: 0.21, y: 0.86, color: 0x6b4a32 }, { w: 0.22, h: 0.05, d: 0.22, y: 0.05, color: dark });
  g.add(new THREE.Mesh(mergeParts(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
  if (!low) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#6e5a44'; x.fillRect(0, 0, 64, 128);
    x.strokeStyle = '#5c4a37'; x.lineWidth = 1; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(6 + i * 7, 0); x.lineTo(4 + i * 7 + (i % 3), 128); x.stroke(); }
    x.fillStyle = '#2e241a'; x.textAlign = 'center'; x.font = 'bold 15px system-ui, sans-serif';
    x.fillText('GARY', 32, 34); x.fillText('WAS', 32, 54); x.fillText('HERE', 32, 74); x.font = 'bold 17px system-ui, sans-serif'; x.fillText('’87', 32, 98);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.4), new THREE.MeshLambertMaterial({ map: tex }));
    face.position.set(0, 0.5, -0.101); face.rotation.y = Math.PI;   // faces -z, toward the mats and the field
    g.add(face);
  }
  return g;
}

// Site 13's binoculars, dropped from the left stand: lying in the grass inside the net, in their jacket's slate, the
// lenses toward the bank (the Board). From a few metres it is a dark lump by the net.
function binos(low) {
  const P = FIND_BY_ID['find:binos'], slate = RIVAL_LOOK.hex, black = 0x1d2126, glass = 0x6fa8c8, n = low ? 8 : 12;
  const barrel = (x, len, r, color, z = 0) => ({ g: new THREE.CylinderGeometry(r, r, len, n), rx: Math.PI / 2, x, y: 0.055, z, color });
  const parts = [barrel(-0.06, 0.17, 0.05, slate), barrel(0.06, 0.17, 0.05, slate), { w: 0.08, h: 0.035, d: 0.07, y: 0.075, color: black }];
  if (!low) parts.push(barrel(-0.06, 0.03, 0.054, black, -0.095), barrel(0.06, 0.03, 0.054, black, -0.095),   // the lens rims
    barrel(-0.06, 0.004, 0.044, glass, -0.111), barrel(0.06, 0.004, 0.044, glass, -0.111),                        // the glass
    barrel(-0.06, 0.04, 0.032, black, 0.1), barrel(0.06, 0.04, 0.032, black, 0.1),                                 // the eyepieces
    { w: 0.012, h: 0.01, d: 0.4, x: 0.16, y: 0.006, z: 0.12, ry: 0.4, color: black });                              // the strap
  const m = new THREE.Mesh(mergeParts(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
  // Lenses (local -z) toward the Board (sim.js BANK, about x 26, z 6): yaw = atan2(-dx, -dz).
  m.name = 'secret_binos'; m.position.set(P.x, 0, P.z); m.rotation.y = Math.atan2(-(26 - P.x), -(6 - P.z));
  return m;
}

// The founder's mulligan: an old ball at the EVA disc's rim, behind the tower. It looks like the debris ring's balls from afar
// (white, banded), but ivory, faded, and still: the vacuum never takes it.
function mulligan(low) {
  const P = FIND_BY_ID['find:mulligan'];
  const parts = [
    { g: new THREE.SphereGeometry(0.21, low ? 10 : 14, low ? 8 : 10), color: 0xebe2c6 },
    { g: new THREE.TorusGeometry(0.212, 0.026, 5, low ? 14 : 20), rx: 1.2, ry: 0.4, color: 0x8a6a3a },
  ];
  const m = new THREE.Mesh(mergeParts(parts), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a2820 }));
  m.name = 'secret_mulligan'; m.position.set(P.x, MULLIGAN_Y, P.z);
  return m;
}

export default {
  id: 'secrets',
  venue: 2,
  create(ctx) {
    const low = !!ctx.perf?.low;
    const root = new THREE.Group(); root.name = 'secrets'; ctx.scene.add(root);
    const props = [[2, post(low)], [3, binos(low)], [5, mulligan(low)]];
    for (const [, o] of props) { o.visible = false; o.matrixAutoUpdate = false; o.updateMatrix(); o.traverse(c => { c.matrixAutoUpdate = false; c.updateMatrix(); }); root.add(o); }
    let at = -1;
    return {
      show(on) { root.visible = on; },
      onSnapshot(s) {
        const v = venueOf(s);
        if (v === at) return;
        at = v;
        for (const [from, o] of props) o.visible = v >= from;
      },
    };
  },
};
