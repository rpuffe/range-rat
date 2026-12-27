// The repair shed in the world (owner feedback, fb2 carts: "a real repair shed"): a small open-fronted building behind the cart
// park with a workbench and pegboard, a tyre stack, oil drums and a hazard-striped bay, and a gas pump with a red can at its
// front apron. ONE merged vertex-coloured mesh for all of it (boxmerge.js) plus one sign plane (a canvas drawn once): two draw
// calls, no lights, no per-frame work. It only toggles `.visible` when the shop opens or closes. garagerules.js has the where
// (GARAGE.SHED is the footprint, GARAGE.AT the pump; the shed's front faces -z, onto the cart spots at x 31 and 35, z 10).
import * as THREE from 'three';
import { GARAGE } from './garagerules.js';
import { BREAK_AT } from './breakdownrules.js';
import { softBox } from './returnkit.js';
import { mergeParts } from './boxmerge.js';

export function shedParts() {
  const { w, d } = GARAGE.SHED, hw = w / 2, hd = d / 2;
  const WALL = 0xffdd9d, WALL2 = 0xffefca, ROOF = 0x13716a, STEEL = 0x455d68, RED = 0xe93c22, CONC = 0x949d98;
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
  for (let i = 0; i < 8; i++) b(0.06, 2.85, 0.05, -hw + 0.6 + i * 1.12, 1.425, hd - 0.22, 0xd09756);   // battens
  // front posts and the header beam (open front)
  const postX = hw - 0.11, postZ = -hd + 0.11;   // 4 cm proud of the walls and the beam: flush, the two flickered
  for (const side of [-1, 1]) b(0.3, 3.5, 0.3, side * postX, 1.75, postZ, 0x0a615a);
  b(w, 0.8, 0.3, 0, 3.1, -hd + 0.15, 0x10504c);   // the header beam: the sign board
  // roof: a shallow pitch, high at the front, with a deep eave over the bay
  b(w + 0.8, 0.18, d + 1.2, 0, 3.55, -0.1, ROOF, { rx: 0.12 });
  // Rounded petrol-green fascia, workshop lights and two-tone enamel walls.
  const trim = (g, color, x, y, z, rx = 0, rz = 0) => P.push({ g, color, x, y, z, rx, rz });
  trim(softBox(w + 0.86, 0.34, 0.34, 0.1, 0.045), ROOF, 0, 3.77, -hd - 0.56);
  b(w + 0.67, 0.08, 0.1, 0, 3.73, -hd - 0.74, 0xffce39);
  b(w - 0.4, 1, 0.07, 0, 0.58, hd - 0.27, ROOF);
  b(w - 0.4, 0.12, 0.08, 0, 1.17, hd - 0.27, RED);
  for (const side of [-1, 1]) {
    b(0.25, 1, d, side * (hw - 0.1), 0.58, 0, ROOF);
    b(0.25, 0.12, d, side * (hw - 0.1), 1.17, 0, RED);
    b(0.4, 0.56, 0.42, side * postX, 0.35, postZ, 0xffbe22);
    for (const y of [0.53, 2.53]) b(0.36, 0.13, 0.38, side * postX, y, postZ, 0xffebba);
    b(1.5, 0.09, 0.32, side * 2.4, 3.26, -0.9, 0xfff1b8);
    for (let i = 0; i < 3; i++) {
      const x = side * (2.13 + 0.53 * i);
      b(0.29, 0.42, 0.08, x, 3.09, -hd - 0.035, i === 1 ? 0xffeac0 : 0xffbf20, { rz: -0.45 });
    }
  }
  // Wheel over the door. Even its tread is part of the shed's single draw.
  const wheelY = 4.61, wheelZ = -hd - 0.16;
  trim(new THREE.TorusGeometry(0.69, 0.245, 9, 24), 0x263338, 0, wheelY, wheelZ);
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI / 10;
    b(0.18, 0.095, 0.28, Math.sin(a) * 0.917, wheelY + Math.cos(a) * 0.917, wheelZ, 0x354045, { rz: -a });
  }
  trim(new THREE.CylinderGeometry(0.51, 0.51, 0.32, 20), 0xffb815, 0, wheelY, wheelZ, Math.PI / 2);
  trim(new THREE.CylinderGeometry(0.23, 0.23, 0.4, 8), STEEL, 0, wheelY, wheelZ, Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    trim(new THREE.CylinderGeometry(0.048, 0.048, 0.06, 6), 0xfff3c9,
      Math.sin(a) * 0.35, wheelY + Math.cos(a) * 0.35, wheelZ - 0.17, Math.PI / 2);
  }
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
  trim(softBox(0.63, 1.55, 0.5, 0.09, 0.04), RED, px, 0.98, pz);
  trim(softBox(0.75, 0.7, 0.56, 0.13, 0.04), 0xffedc8, px, 1.53, pz);
  b(0.51, 0.26, 0.04, px, 1.55, pz - 0.29, 0x183633);
  for (let i = -2; i <= 2; i++) b(0.038, 0.12, 0.02, px + i * 0.082, 1.55, pz - 0.32, 0x75fada);
  trim(new THREE.CylinderGeometry(0.235, 0.235, 0.14, 20), RED, px, 2.07, pz, Math.PI / 2);
  trim(new THREE.CylinderGeometry(0.178, 0.178, 0.15, 20), 0xffe8b7, px, 2.07, pz, Math.PI / 2);
  b(0.12, 0.12, 0.16, px, 2.07, pz, RED, { rz: Math.PI / 4 });
  b(0.73, 0.12, 0.55, px, 0.27, pz, STEEL);
  for (const side of [-1, 1]) {
    cyl(0.08, 0.67, px + side * 0.78, 0.53, pz + 0.32, 0xffc11a);
    cyl(0.082, 0.11, px + side * 0.78, 0.69, pz + 0.32, 0x263338);
  }
  const hose = new THREE.CatmullRomCurve3([[0.36,1.55],[0.56,1.22],[0.54,0.55],[0.36,0.65],[0.39,1.1]]
    .map(([x,y]) => new THREE.Vector3(px + x, y, pz - 0.09)));
  trim(new THREE.TubeGeometry(hose, 16, 0.035, 6), 0x202928, 0, 0, 0);
  // a red gas can on the island (what a Rat fills for a dry cart)
  b(0.3, 0.38, 0.14, px - 0.62, 0.39, pz - 0.1, 0xd8352a); b(0.14, 0.05, 0.1, px - 0.62, 0.62, pz - 0.1, 0x1d1d1f);
  return P;
}

function signTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#10504c'; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = '#f2c230'; x.lineWidth = 6; x.beginPath(); x.roundRect(6, 6, 500, 116, 18); x.stroke();
  x.fillStyle = '#fff8ec'; x.font = 'bold 66px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('REPAIR SHED', 256, 51, 472);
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
