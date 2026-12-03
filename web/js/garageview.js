// The machine shop in the world: a pump island with a small canopy and a GARAGE sign, beside the cart park. Plain boxes
// (no assets, no per-frame cost: it only toggles `.visible` when the shop opens or closes). garagerules.js has the where.
import * as THREE from 'three';
import { GARAGE } from './garagerules.js';

export function createGarageView(scene) {
  const g = new THREE.Group(); g.name = 'garage'; g.position.set(GARAGE.AT.x, 0, GARAGE.AT.z); g.visible = false;
  const lam = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const steel = lam(0x5b6770), red = lam(0xc0392b), cream = lam(0xf1e9d6);
  box(1.6, 0.18, 0.9, lam(0x8d8d8d), 0, 0.09, 0);                       // the island kerb
  box(0.5, 1.5, 0.4, red, 0, 0.93, 0);                                  // the pump
  box(0.34, 0.26, 0.04, lam(0x1b2a1b), 0, 1.4, -0.21);                  // its screen
  box(0.1, 0.1, 0.5, steel, 0.34, 1.0, 0);                              // the nozzle holster
  for (const sx of [-0.8, 0.8]) box(0.1, 2.9, 0.1, steel, sx, 1.5, 0.3); // canopy posts
  box(2.2, 0.16, 1.6, cream, 0, 3.0, 0.1);                              // canopy
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = '#1d4d2f'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#fff8ec'; x.font = 'bold 40px system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GARAGE', 128, 34);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  sign.position.set(0, 3.3, 0.9); g.add(sign);
  scene.add(g);
  let shown = false;
  return { group: g, show(on) { on = !!on; if (on !== shown) { shown = on; g.visible = on; } } };
}
