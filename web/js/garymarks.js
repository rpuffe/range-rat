// Build what's missing #4 (design/models-pilot.md): a clipboard marker by every mat Gary will inspect, while his mats
// are still ahead of him. Red and wobbling while that mat would fail his check, green once it's hosed clean.
// One InstancedMesh (a post and a clipboard plate, "GARY CHECKS"; the instance colour is the verdict). The rules are
// pure in garymarkrules.js.
import * as THREE from 'three';
import { garyMarks } from './garymarkrules.js';
import { mergeKit } from './returnkit.js';
import { LINE_Z } from './bays.js';

const MAX = 16, FAIL = new THREE.Color(0xff5a46), PASS = new THREE.Color(0x56d46e);
export const MARK = { dx: -0.95, z: LINE_Z + 1.15, H: 1.45 };   // at each mat's back corner, on the walkway side (mats 4 m apart on z = 0), facing the walkway (+z)

export function createGaryMarks(scene) {
  let map = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 128; c.height = 192;
    const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 192);
    x.fillStyle = '#f7f1e1'; x.fillRect(10, 22, 108, 160);                                 // the paper
    x.fillStyle = '#3a3a40'; x.fillRect(40, 6, 48, 26);                                    // the clip
    x.fillStyle = '#2a2418'; x.textAlign = 'center'; x.font = '900 34px Impact, "Arial Black", system-ui, sans-serif';
    x.fillText('GARY', 64, 70); x.font = '900 24px Impact, "Arial Black", system-ui, sans-serif'; x.fillText('CHECKS', 64, 98);
    x.fillText('THIS MAT', 64, 124);
    x.lineWidth = 5; x.strokeStyle = '#2a2418';
    for (let k = 0; k < 2; k++) { const y = 146 + k * 22; x.strokeRect(22, y - 8, 14, 14); x.beginPath(); x.moveTo(46, y); x.lineTo(104, y); x.stroke(); }
    map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  }
  const M = (px, py, pz, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(1, 1, 1));
  const geo = mergeKit([
    [new THREE.CylinderGeometry(0.05, 0.06, MARK.H, 8), 0xd8d8d8, M(0, MARK.H / 2, 0)],
    [new THREE.BoxGeometry(0.74, 0.96, 0.05), 0xd8d8d8, M(0, MARK.H + 0.3, 0, -0.2)],                       // the board
    [new THREE.PlaneGeometry(0.68, 0.9), 0xffffff, M(0, MARK.H + 0.3, 0, -0.2).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.027)), 'sign'],
  ], (u, v) => [u, v], [0.02, 0.98]);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, map }), MAX);
  mesh.name = 'garyMarks'; mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = true;
  for (let i = 0; i < MAX; i++) mesh.setColorAt(i, PASS);
  scene.add(mesh);
  let marks = [];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
  return {
    mesh,
    // crew: the snapshot. Rebuilds the list; colours change only when a verdict flips.
    update(crew) {
      marks = garyMarks(crew?.phase === 'shift' ? crew.gary : null, crew?.fixtures ?? {}, crew?.nMats ?? 10).slice(0, MAX);
      mesh.count = marks.length; mesh.visible = marks.length > 0;
      marks.forEach((k, j) => mesh.setColorAt(j, k.pass ? PASS : FAIL));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    // t: seconds. A failing mark wobbles and bobs; a passing one stands still.
    tick(t) {
      if (!marks.length) return;
      marks.forEach((k, j) => {
        const w = k.pass ? 0 : Math.sin(t * 6 + j) * 0.12;
        _p.set(k.x + MARK.dx, k.pass ? 0 : Math.abs(Math.sin(t * 3 + j)) * 0.08, MARK.z);
        mesh.setMatrixAt(j, _m.compose(_p, _q.setFromEuler(_e.set(0, 0, w)), _s));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
