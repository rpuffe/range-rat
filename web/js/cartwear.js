// A cart wears its state on its body (owner feedback, fb2 carts): a small gas gauge on the rear bumper, dents and a crooked
// bumper as wear rises, a list to one side and a puff of smoke when it is rough, and a red gas-can flag over a dry cart.
// Cheap by construction: per cart ONE merged dent mesh (a draw range grows with the wear bucket), ONE scaled gauge bar,
// ONE smoke mesh (only while rough), ONE sprite (only while dry); shared materials; nothing is rebuilt or redrawn. update()
// compares two small bucket numbers and returns at once while they hold; only a changed bucket touches anything.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { fuelBucket, wearBucket } from './garagerules.js';

const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
const bar = { good: new THREE.MeshBasicMaterial({ color: 0x59d36b }), mid: new THREE.MeshBasicMaterial({ color: 0xffb347 }), low: new THREE.MeshBasicMaterial({ color: 0xff4d3d }) };
const smokeMat = new THREE.MeshLambertMaterial({ color: 0x4a4a4a, transparent: true, opacity: 0.65, depthWrite: false });
let barGeo = null, smokeGeo = null, flagMat = null;
const GAUGE_W = 0.56;

// The dents, in the order they appear (draw range = plate + the first n). Local frame: -z forward, body half-width 0.7.
const DENTS = [
  { w: 0.04, h: 0.2, d: 0.38, x: 0.72, y: 0.5, z: -0.2, c: 0x4a4038 },
  { w: 0.04, h: 0.16, d: 0.3, x: -0.72, y: 0.55, z: 0.5, c: 0x4a4038 },
  { w: 0.04, h: 0.24, d: 0.45, x: -0.72, y: 0.5, z: -0.5, c: 0x6b3d2a, rz: 0.1 },
  { w: 0.04, h: 0.18, d: 0.34, x: 0.72, y: 0.58, z: 0.55, c: 0x6b3d2a },
  { w: 0.5, h: 0.14, d: 0.04, x: 0.3, y: 0.52, z: -1.22, c: 0x4a4038 },
  { w: 0.04, h: 0.3, d: 0.5, x: 0.72, y: 0.45, z: -0.75, c: 0x2f2a26, rz: -0.15 },
  { w: 0.36, h: 0.2, d: 0.04, x: -0.35, y: 0.6, z: -1.22, c: 0x6b3d2a },
  { w: 0.04, h: 0.34, d: 0.6, x: -0.72, y: 0.46, z: 0.05, c: 0x2f2a26, rz: 0.15 },
];
// How many dents each wear bucket shows, and the lean (radians) and smoke it adds.
const WEAR_PARTS = [0, 2, 4, 7, 9], LEAN = [0, 0, 0.025, 0.045, 0.07];   // WEAR_PARTS: the last part index each wear bucket draws

function flagTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#b3261e'; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill();
  x.fillStyle = '#fff8ec'; x.fillRect(20, 24, 22, 26); x.fillRect(24, 16, 10, 9); x.fillRect(40, 20, 10, 5); x.fillRect(46, 20, 4, 14);
  x.fillStyle = '#b3261e'; x.fillRect(26, 32, 10, 10);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// view: the cart's buildCart() view ({ g, body, model }). Returns { update(fuel, wear, gasOn), tick(t) }.
export function createCartWear(view) {
  if (!barGeo) { barGeo = new THREE.BoxGeometry(1, 0.1, 0.03); smokeGeo = mergeParts([{ g: new THREE.IcosahedronGeometry(0.2, 0), x: 0, y: 0, z: 0, color: 0xffffff }, { g: new THREE.IcosahedronGeometry(0.15, 0), x: 0.18, y: 0.3, z: 0.05, color: 0xffffff }, { g: new THREE.IcosahedronGeometry(0.11, 0), x: -0.1, y: 0.58, z: -0.04, color: 0xffffff }]); }
  const parts = [{ w: GAUGE_W + 0.08, h: 0.17, d: 0.05, x: 0, y: 0.46, z: 1.22, color: 0x1b1b1f }];   // the gauge's plate always draws
  const add = d => parts.push({ w: d.w, h: d.h, d: d.d, x: d.x, y: d.y, z: d.z, rz: d.rz ?? 0, color: d.c });
  DENTS.slice(0, 6).forEach(add);
  parts.push({ w: 1.0, h: 0.08, d: 0.1, x: -0.1, y: 0.36, z: -1.3, rz: 0.22, color: 0x2f2a26 });   // the crooked bumper (the 4th bucket on)
  DENTS.slice(6).forEach(add);
  const geo = mergeParts(parts);
  const dents = new THREE.Mesh(geo, mat); dents.castShadow = false; view.g.add(dents);
  const fuelBar = new THREE.Mesh(barGeo, bar.good); fuelBar.position.set(0, 0.46, 1.25); view.g.add(fuelBar);
  const smoke = new THREE.Mesh(smokeGeo, smokeMat); smoke.position.set(0, 1.0, -1.1); smoke.visible = false; view.g.add(smoke);
  if (!flagMat) flagMat = new THREE.SpriteMaterial({ map: flagTexture(), depthWrite: false });
  const flag = new THREE.Sprite(flagMat); flag.scale.set(1.1, 1.1, 1); flag.position.y = 3.0; flag.visible = false; view.g.add(flag);
  const ENDS = WEAR_PARTS.map(k => parts[k].end);   // the draw range per wear bucket: plate, +2 dents, +2, +2 and the bumper, +2 more
  let key = -1, smoking = false;
  const hide = () => { dents.visible = false; fuelBar.visible = false; smoke.visible = false; flag.visible = false; };
  return {
    // fuel/wear: the cart's values; gasOn: the crew's carts burn gas (not electric, not the early Muni); repairOn: carts wear.
    update(fuel, wear, gasOn, repairOn) {
      const fb = gasOn ? fuelBucket(fuel) : -1, wb = repairOn ? wearBucket(wear) : 0;
      const k = (fb + 1) * 10 + wb + (view.model ? 100 : 0);
      if (k === key) return;
      key = k;
      dents.visible = true;
      geo.setDrawRange(0, ENDS[wb]);
      fuelBar.visible = gasOn;
      if (gasOn) {
        const f = Math.max(0, Math.min(1, fuel)); fuelBar.scale.x = Math.max(0.04, f * GAUGE_W); fuelBar.position.x = -GAUGE_W / 2 + fuelBar.scale.x / 2;
        fuelBar.material = fb >= 3 ? bar.good : fb === 2 ? bar.mid : bar.low;
      }
      flag.visible = fb === 0;
      smoking = wb >= 3; smoke.visible = smoking; smoke.scale.setScalar(wb >= 4 ? 1.5 : 1);
      const lean = view.model ?? view.body; if (lean) lean.rotation.z = LEAN[wb] * (lean === view.body ? 0.6 : 1);
    },
    // Called a few times a second at most, and only does work for a smoking cart.
    tick(t) { if (smoking) { smoke.position.y = 1.0 + 0.1 * Math.sin(t * 3); smoke.rotation.y = t * 0.8; } },
    hide,
  };
}
