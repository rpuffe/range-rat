// Wave 3, the fun lane (design/fb3-fun.md; map review R15): the County's yards get their numbers, for callouts
// ("strays in 3!"). Each yard already had a sign on a post by its gate end, but the boards were blank and the four lawns
// looked the same apart from the pool. Now each board says YARD N on both faces, and each lawn has a big painted number
// that reads from the kerb as you walk in.
//
// Perf: built once, inside the County's static group, so mergeStatic folds the boards' faces into one draw and the
// lawn numbers into another (one shared canvas atlas, two materials). Nothing moves, nothing per frame.
import * as THREE from 'three';
import { YARD_NUMS, yardNumberSpots } from './yardnumrules.js';

// The atlas: four cells, "YARD 1".."YARD 4" on the sign green (top row) and a big "1".."4" on clear (bottom row).
function atlas() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const c = cv.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const x = i * 256;
    c.fillStyle = '#2d7a3a'; c.fillRect(x, 0, 256, 108);
    c.strokeStyle = '#f4f1e8'; c.lineWidth = 6; c.strokeRect(x + 6, 6, 244, 96);
    c.fillStyle = '#f4f1e8'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 64px sans-serif'; c.fillText(`YARD ${i + 1}`, x + 128, 58);
    c.font = 'bold 380px sans-serif'; c.globalAlpha = 0.85; c.fillText(String(i + 1), x + 128, 330); c.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
// A plane whose UVs show cell `i` of the atlas's top (sign) or bottom (lawn) band.
function cellPlane(w, h, i, band) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  const u0 = i / 4, u1 = (i + 1) / 4, v0 = band === 'sign' ? 1 - 108 / 512 : 0, v1 = band === 'sign' ? 1 : 1 - 140 / 512;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) ? u1 : u0, uv.getY(k) ? v1 : v0);
  return g;
}

// Adds the numbers to `statics` (the County's group that views/county.js merges). Returns nothing.
export function addYardNumbers(statics, Y) {
  if (typeof document === 'undefined') return;
  const tex = atlas();
  const signMat = new THREE.MeshLambertMaterial({ map: tex });
  const lawnMat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.3, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const S = YARD_NUMS.SIGN, L = YARD_NUMS.LAWN;
  for (const s of yardNumberSpots(Y)) {
    for (const side of [1, -1]) {   // both faces of the board, a hair off it
      const m = new THREE.Mesh(cellPlane(S.W, S.H, s.n - 1, 'sign'), signMat);
      m.position.set(s.sign.x, s.sign.y, s.sign.z + side * (S.T / 2 + 0.005));
      if (side < 0) m.rotation.y = Math.PI;
      statics.add(m);
    }
    // The lawn number lies flat and reads from the kerb (you walk in along +x): its top points +x.
    const lawn = new THREE.Mesh(cellPlane(L.H * 0.67, L.H, s.n - 1, 'lawn'), lawnMat);
    lawn.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
    lawn.position.set(s.lawn.x, 0.03, s.lawn.z);
    lawn.receiveShadow = true;
    statics.add(lawn);
  }
}
