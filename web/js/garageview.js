// The repair shed in the world (owner feedback, fb2 carts: "a real repair shed"): a small open-fronted building behind the cart
// park with a workbench and pegboard, a tyre stack, oil drums and a hazard-striped bay, and a gas pump with a red can at its
// front apron. ONE merged vertex-coloured mesh for all of it (boxmerge.js) plus one sign plane (a canvas drawn once): two draw
// calls, no lights, no per-frame work. It only toggles `.visible` when the shop opens or closes. garagerules.js has the where
// (GARAGE.SHED is the footprint, GARAGE.AT the pump; the shed's front faces -z, onto the cart spots at x 31 and 35, z 10).
import * as THREE from 'three';
import { GARAGE } from './garagerules.js';
import { BREAK_AT } from './breakdownrules.js';
import { mergeParts } from './boxmerge.js';

function shedParts() {
  const { w, d } = GARAGE.SHED, hw = w / 2, hd = d / 2;
  const WALL = 0x8a5a3c, WALL2 = 0x7a4d33, ROOF = 0x44505a, STEEL = 0x5b6770, RED = 0xc0392b, CONC = 0x8d8d86;
  const P = [];
  const b = (bw, bh, bd, x, y, z, color, o = {}) => P.push({ w: bw, h: bh, d: bd, x, y, z, color, ...o });
  const cyl = (r, h, x, y, z, color, seg = 10) => P.push({ g: new THREE.CylinderGeometry(r, r, h, seg), x, y, z, color });
  const tyre = (x, y, z, rx = 0) => P.push({ g: new THREE.TorusGeometry(0.36, 0.14, 6, 12), x, y, z, rx: rx || Math.PI / 2, color: 0x1d1d1f });
  // floor slab, extending out under the pump apron
  b(w, 0.08, d, 0, 0.04, 0, CONC);
  b(w, 0.06, 2.6, 0, 0.03, -d / 2 - 1.3, 0xa9a9a1);
  // hazard stripes across the bay mouth
  for (let i = 0; i < 12; i++) b(0.5, 0.02, 0.3, -hw + 0.5 + i * 0.72, 0.09, -hd + 0.25, i % 2 ? 0x1d1d1f : 0xf2c230);
  // walls: back and both sides, planked
  b(w, 2.85, 0.2, 0, 1.425, hd - 0.1, WALL);
  b(0.2, 2.85, d, -hw + 0.1, 1.425, 0, WALL2); b(0.2, 2.85, d, hw - 0.1, 1.425, 0, WALL2);
  for (let i = 0; i < 8; i++) b(0.06, 2.85, 0.05, -hw + 0.6 + i * 1.12, 1.425, hd - 0.22, 0x6d4430);   // battens
  // front posts and the header beam (open front)
  b(0.3, 3.5, 0.3, -hw + 0.15, 1.75, -hd + 0.15, 0x5a3a28); b(0.3, 3.5, 0.3, hw - 0.15, 1.75, -hd + 0.15, 0x5a3a28);
  b(w, 0.8, 0.3, 0, 3.1, -hd + 0.15, 0x1d4d2f);   // the header beam: the sign board
  // roof: a shallow pitch, high at the front, with a deep eave over the bay
  b(w + 0.8, 0.18, d + 1.2, 0, 3.55, -0.1, ROOF, { rx: 0.12 });
  // map review R16: a tall striped mast with a red-and-gold pennant at the back-right corner, so the shed can be picked out from the
  // field over the Board and the tube (merged into this mesh: no extra draw call)
  for (let i = 0; i < 6; i++) cyl(0.1, 1.2, hw - 0.5, 3.6 + i * 1.2, hd - 0.5, i % 2 ? 0xfff8ec : RED, 8);
  P.push({ g: new THREE.SphereGeometry(0.22, 8, 6), x: hw - 0.5, y: 10.95, z: hd - 0.5, color: 0xf2c230 });
  b(1.8, 0.9, 0.06, hw - 1.45, 10.15, hd - 0.5, RED); b(1.8, 0.22, 0.07, hw - 1.45, 10.15, hd - 0.5, 0xf2c230);
  // pegboard and tools on the back wall
  b(3.2, 1.3, 0.05, -2.2, 1.9, hd - 0.23, 0x3b5a6b);
  const toolCols = [0xe0b030, 0xc0392b, 0xdfe3e6, 0x27ae60];
  for (let i = 0; i < 8; i++) b(0.1, 0.45 + (i % 3) * 0.12, 0.05, -3.5 + i * 0.36, 2.0 - (i % 2) * 0.1, hd - 0.28, toolCols[i % 4]);
  // workbench along the back wall, left
  b(3.0, 0.12, 0.85, -2.2, 0.95, hd - 0.75, 0xb8895a);
  for (const lx of [-3.55, -0.85]) { b(0.12, 0.9, 0.12, lx, 0.5, hd - 0.4, STEEL); b(0.12, 0.9, 0.12, lx, 0.5, hd - 1.1, STEEL); }
  b(3.0, 0.08, 0.7, -2.2, 0.35, hd - 0.75, STEEL);   // the shelf under
  b(0.3, 0.2, 0.26, -3.1, 1.12, hd - 0.7, 0x3d3d44);   // vise
  b(0.5, 0.22, 0.3, -1.7, 1.12, hd - 0.7, RED);        // toolbox
  b(0.6, 0.1, 0.06, -2.4, 1.06, hd - 0.55, 0xdfe3e6, { rz: 0.2 });   // a wrench left lying
  // a lift jack and a parts shelf on the right wall
  b(0.12, 1.9, 1.6, hw - 0.3, 1.1, 0.3, STEEL);
  b(0.5, 0.06, 1.6, hw - 0.5, 0.9, 0.3, 0x6b7780); b(0.5, 0.06, 1.6, hw - 0.5, 1.5, 0.3, 0x6b7780);
  b(0.3, 0.3, 0.3, hw - 0.5, 1.08, 0.0, 0xd9a441); b(0.3, 0.3, 0.3, hw - 0.5, 1.08, 0.6, 0xe9e4d8); b(0.3, 0.3, 0.3, hw - 0.5, 1.68, 0.4, 0xc0392b);
  // tyre stack (right of centre) and one leaning on the wall
  for (let i = 0; i < 4; i++) tyre(2.0, 0.22 + i * 0.28, hd - 0.85);
  P.push({ g: new THREE.TorusGeometry(0.36, 0.14, 6, 12), x: 2.9, y: 0.5, z: hd - 0.4, ry: 0.3, color: 0x1d1d1f });
  // oil drums
  cyl(0.3, 0.9, 3.4, 0.45, -0.2, 0x2d6ca2); cyl(0.3, 0.9, 3.45, 0.45, 0.45, 0xc0392b); cyl(0.31, 0.04, 3.4, 0.92, -0.2, 0x1d1d1f); cyl(0.31, 0.04, 3.45, 0.92, 0.45, 0x1d1d1f);
  // a trolley jack out in the bay
  b(0.9, 0.18, 0.4, -0.3, 0.17, 0.1, RED); b(0.2, 0.5, 0.2, -0.3, 0.44, 0.1, STEEL); b(0.6, 0.06, 0.06, 0.15, 0.7, 0.1, STEEL, { rz: 0.4 });
  // the pump on its island, at GARAGE.AT (the front apron)
  const px = GARAGE.AT.x - GARAGE.SHED.x, pz = GARAGE.AT.z - GARAGE.SHED.z;
  b(1.8, 0.2, 1.0, px, 0.1, pz, 0x8d8d8d);
  b(0.5, 1.5, 0.4, px, 0.95, pz, RED);
  b(0.34, 0.26, 0.04, px, 1.42, pz - 0.21, 0x1b2a1b);
  b(0.56, 0.12, 0.46, px, 1.74, pz, 0x7b1f17);
  b(0.1, 0.1, 0.5, px + 0.34, 1.0, pz, STEEL);
  b(0.04, 1.0, 0.04, px - 0.32, 1.1, pz - 0.1, 0x1d1d1f);   // the hose
  for (const sx of [-0.8, 0.8]) b(0.06, 0.5, 0.06, px + sx, 0.45, pz + 0.3, 0xf2c230);   // bollards
  // a red gas can on the island (what a Rat fills for a dry cart)
  b(0.3, 0.38, 0.14, px - 0.62, 0.39, pz - 0.1, 0xd8352a); b(0.14, 0.05, 0.1, px - 0.62, 0.62, pz - 0.1, 0x1d1d1f);
  return P;
}

function signTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#1d4d2f'; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = '#f2c230'; x.lineWidth = 6; x.strokeRect(6, 6, 500, 116);
  x.fillStyle = '#fff8ec'; x.font = 'bold 66px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('REPAIR SHED', 256, 52);
  x.fillStyle = '#f2c230'; x.font = 'bold 30px system-ui, sans-serif'; x.fillText('GAS  ·  FIXES', 256, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createGarageView(scene) {
  const g = new THREE.Group(); g.name = 'garage'; g.position.set(GARAGE.SHED.x, 0, GARAGE.SHED.z); g.visible = false;
  const body = new THREE.Mesh(mergeParts(shedParts()), new THREE.MeshLambertMaterial({ vertexColors: true }));
  body.castShadow = true; g.add(body);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.75), new THREE.MeshBasicMaterial({ map: signTexture() }));
  sign.position.set(0, 3.1, -GARAGE.SHED.d / 2 - 0.02); sign.rotation.y = Math.PI; g.add(sign);
  scene.add(g);
  // A broken machine smokes: three grey puffs over it, bobbing (nothing runs while no machine is down).
  const smokeG = new THREE.Group(); smokeG.visible = false; scene.add(smokeG);
  const puffMat = new THREE.MeshLambertMaterial({ color: 0x555555, transparent: true, opacity: 0.7 });
  const puffs = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), puffMat); smokeG.add(m); return m; });
  let shown = false, machine = null;
  return {
    group: g,
    show(on) { on = !!on; if (on !== shown) { shown = on; g.visible = on; } },
    smoke(m, t) {
      if (m !== machine) { machine = m; smokeG.visible = !!m; if (m) smokeG.position.set(BREAK_AT[m].x, 0, BREAK_AT[m].z); }
      if (!m) return;
      puffs.forEach((p, i) => { const k = ((t * 0.5 + i / 3) % 1); p.position.set(Math.sin(t * 1.3 + i * 2) * 0.25, 2.2 + k * 1.6, Math.cos(t + i) * 0.2); p.scale.setScalar(0.6 + k * 0.9); });
    },
  };
}
