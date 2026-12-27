// Golf Ball Slots: the machine (web/js/slots/rules.js has the rules). Pocket Muni: chunky, rounded, vertex-coloured.
//
// Six meshes at most, six draw calls at most:
//   cabinet   one merged mesh (the shared toy material)        lever    one merged mesh, turned about its pivot
//   reels     one InstancedMesh of three drums (unlit, one strip texture: every drum carries the same 20 stops)
//   signs     one mesh, two quads on one canvas: the marquee and the pay table (unlit)
//   bulbs     one merged mesh on its own unlit material, so a win can flash them by changing one colour
//   prize     one InstancedMesh of gold balls, hidden except while a big win pours out
// No lights, no shadows, no transparency. The view (views/slots.js) fetches this file the first time a Rat comes
// near and keeps the group in the scene only while one is. Budgets are pinned in test/slotskit.test.mjs.
// Local frame: the cabinet stands on its origin and its front faces +z. A drum turns about x: rotation.x = stop × STEP.
import * as THREE from 'three';
import { mergeParts } from '../boxmerge.js';
import { PAL, toyMat, trisOf } from '../living/toykit.js';
import { STRIP, STOPS, SYMBOLS, PAYS, LINES } from './rules.js';

export const REEL = Object.freeze({ R: 0.55, W: 0.22, GAP: 0.05, Y: 1.5, STEP: Math.PI * 2 / STOPS });
export const KIT = Object.freeze({ W: 1.5, D: 1.3, H: 3.0, LEVER: { x: 0.9, y: 1.25, z: 0.2, LEN: 0.85 }, TRAY: { y: 0.82, z: 0.74 }, PRIZE: 24, PRIZE_LOW: 12 });
const GREEN = 0x117258, DEEP = 0x134137, ORANGE = 0xff731c;
const CELL = { w: 128, h: 102.4 };

// ---- the symbols, painted (no emoji: every console draws those differently) ------------------------------------
function ball(g, x, y, r, fill = '#fbfbf6', edge = '#b9b6aa') {
  g.fillStyle = fill; g.strokeStyle = edge; g.lineWidth = Math.max(1.5, r * 0.09);
  g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.stroke();
  g.fillStyle = edge;
  for (const [dx, dy] of [[-0.35, -0.2], [0.1, -0.45], [0.4, 0.05], [-0.1, 0.15], [-0.45, 0.35], [0.2, 0.5]]) { g.beginPath(); g.arc(x + dx * r, y + dy * r, r * 0.08, 0, 6.3); g.fill(); }
}
function rounded(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
const PAINT = {
  ball(g, x, y, s) { ball(g, x, y, s * 0.78); },
  bucket(g, x, y, s) {
    for (const [dx, dy] of [[-0.42, -0.52], [0, -0.66], [0.42, -0.52]]) ball(g, x + dx * s, y + dy * s, s * 0.27);
    g.fillStyle = '#ff731c'; g.beginPath(); g.moveTo(x - s * 0.8, y - s * 0.42); g.lineTo(x + s * 0.8, y - s * 0.42); g.lineTo(x + s * 0.58, y + s * 0.85); g.lineTo(x - s * 0.58, y + s * 0.85); g.closePath(); g.fill();
    g.fillStyle = '#fbf1dc'; g.fillRect(x - s * 0.74, y - s * 0.12, s * 1.48, s * 0.22);
    g.fillStyle = '#c4530f'; g.fillRect(x - s * 0.84, y - s * 0.48, s * 1.68, s * 0.14);
  },
  fries(g, x, y, s) {
    g.fillStyle = '#f3c23a';
    for (const [dx, h, a] of [[-0.5, 0.95, -0.14], [-0.24, 1.1, -0.05], [0.02, 1.0, 0.04], [0.27, 1.12, 0.1], [0.5, 0.92, 0.17]]) { g.save(); g.translate(x + dx * s, y + s * 0.2); g.rotate(a); g.fillRect(-s * 0.11, -h * s, s * 0.22, h * s); g.restore(); }
    g.fillStyle = '#e04e37'; g.beginPath(); g.moveTo(x - s * 0.72, y - s * 0.1); g.lineTo(x + s * 0.72, y - s * 0.1); g.lineTo(x + s * 0.52, y + s * 0.88); g.lineTo(x - s * 0.52, y + s * 0.88); g.closePath(); g.fill();
    g.fillStyle = '#fbf1dc'; g.beginPath(); g.arc(x, y + s * 0.42, s * 0.2, 0, 6.3); g.fill();
  },
  dog(g, x, y, s) {
    g.fillStyle = '#e3b469'; rounded(g, x - s * 0.98, y - s * 0.1, s * 1.96, s * 0.62, s * 0.3); g.fill();
    g.fillStyle = '#b5452f'; rounded(g, x - s * 1.08, y - s * 0.4, s * 2.16, s * 0.48, s * 0.24); g.fill();
    g.fillStyle = '#d99a4a'; rounded(g, x - s * 0.98, y + s * 0.1, s * 1.96, s * 0.44, s * 0.22); g.fill();
    g.strokeStyle = '#f3c23a'; g.lineWidth = s * 0.11; g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i <= 8; i++) { const px = x - s * 0.8 + i * s * 0.2, py = y - s * 0.17 + (i % 2 ? -1 : 1) * s * 0.09; i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke();
  },
  clip(g, x, y, s) {
    g.fillStyle = '#8a5a34'; rounded(g, x - s * 0.66, y - s * 0.82, s * 1.32, s * 1.7, s * 0.12); g.fill();
    g.fillStyle = '#fbfbf6'; g.fillRect(x - s * 0.54, y - s * 0.6, s * 1.08, s * 1.36);
    g.fillStyle = '#8a8f99'; rounded(g, x - s * 0.3, y - s * 0.94, s * 0.6, s * 0.3, s * 0.08); g.fill();
    g.fillStyle = '#9aa0a8'; for (let i = 0; i < 3; i++) g.fillRect(x - s * 0.18, y - s * 0.36 + i * s * 0.34, s * 0.6, s * 0.09);
    g.strokeStyle = '#e04e37'; g.lineWidth = s * 0.1; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const cy = y - s * 0.32 + i * s * 0.34; g.beginPath(); g.moveTo(x - s * 0.44, cy); g.lineTo(x - s * 0.36, cy + s * 0.1); g.lineTo(x - s * 0.24, cy - s * 0.1); g.stroke(); }
  },
  mowe(g, x, y, s) {
    g.fillStyle = '#2a1d1b'; for (const dx of [-0.66, 0.66]) { g.beginPath(); g.arc(x + dx * s, y + s * 0.62, s * 0.3, 0, 6.3); g.fill(); }
    g.fillStyle = '#e04e37'; rounded(g, x - s * 0.98, y - s * 0.5, s * 1.96, s * 1.06, s * 0.3); g.fill();
    g.fillStyle = '#8a8f99'; g.fillRect(x - s * 0.8, y + s * 0.3, s * 1.6, s * 0.16);
    g.fillStyle = '#fbfbf6'; for (const dx of [-0.4, 0.4]) { g.beginPath(); g.arc(x + dx * s, y - s * 0.08, s * 0.24, 0, 6.3); g.fill(); }
    g.fillStyle = '#2a1d1b'; for (const dx of [-0.36, 0.36]) { g.beginPath(); g.arc(x + dx * s, y - s * 0.04, s * 0.11, 0, 6.3); g.fill(); }
    g.strokeStyle = '#2a1d1b'; g.lineWidth = s * 0.12; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - s * 0.72, y - s * 0.44); g.lineTo(x - s * 0.16, y - s * 0.22); g.moveTo(x + s * 0.72, y - s * 0.44); g.lineTo(x + s * 0.16, y - s * 0.22); g.stroke();
  },
  gold(g, x, y, s) {
    ball(g, x, y, s * 0.8, '#f3b63a', '#b77f14');
    g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(x - s * 0.3, y - s * 0.32, s * 0.2, 0, 6.3); g.fill();
    g.fillStyle = '#fff';
    for (const [dx, dy, k] of [[0.82, -0.62, 0.3], [-0.9, 0.5, 0.22], [0.7, 0.66, 0.16]]) {
      g.beginPath(); const px = x + dx * s, py = y + dy * s, r = k * s;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.35 : r; i ? g.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr) : g.moveTo(px + rr, py); }
      g.closePath(); g.fill();
    }
  },
};
export function paintSymbol(g, sym, x, y, s) { PAINT[SYMBOLS[sym]](g, x, y, s); }

// The strip: 20 cells down one canvas, in the order of rules.js STRIP. Cell i is drum face i.
export function paintStrip(g, w = CELL.w, h = CELL.h * STOPS) {
  const ch = h / STOPS;
  for (let i = 0; i < STOPS; i++) {
    const gold = SYMBOLS[STRIP[i]] === 'gold';
    g.fillStyle = gold ? '#3a2a12' : i % 2 ? '#fbf1dc' : '#f4e6c8'; g.fillRect(0, i * ch, w, ch);
    g.fillStyle = '#d9c9a4'; g.fillRect(0, i * ch, w, 2);
    paintSymbol(g, STRIP[i], w / 2, i * ch + ch / 2, ch * 0.4);
  }
}
// The signs: the marquee on the top 160 rows of a 512 square, the pay table under it.
export const SIGN = Object.freeze({ W: 512, H: 512, TOP: 160 });
export function paintSigns(g) {
  const { W, H, TOP } = SIGN;
  g.fillStyle = '#e04e37'; g.fillRect(0, 0, W, TOP);
  g.fillStyle = '#fbf1dc'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 64px system-ui, sans-serif'; g.fillText('GOLF BALL', W / 2, 50);
  g.font = '900 72px system-ui, sans-serif'; g.fillStyle = '#f3b63a'; g.fillText('SLOTS', W / 2, 116);
  g.fillStyle = '#fbf1dc'; g.fillRect(0, TOP, W, H - TOP);
  g.fillStyle = '#134137'; g.fillRect(0, TOP, W, 34);
  g.fillStyle = '#fbf1dc'; g.font = '700 22px system-ui, sans-serif'; g.fillText('PAYS × YOUR CHIP', W / 2, TOP + 18);
  const rows = PAYS, rh = (H - TOP - 34 - 40) / Math.ceil(rows.length / 2);
  rows.forEach((p, k) => {
    const col = k % 2, row = k >> 1, x0 = col * W / 2 + 10, y = TOP + 34 + row * rh + rh / 2;
    const sym = p.three ?? p.count, n = p.three != null ? 3 : p.n;
    for (let i = 0; i < n; i++) paintSymbol(g, sym, x0 + 22 + i * 40, y, 15);
    g.fillStyle = '#2a1d1b'; g.font = '900 30px system-ui, sans-serif'; g.textAlign = 'right'; g.fillText('×' + p.x, x0 + W / 2 - 24, y + 1);
  });
  g.textAlign = 'center'; g.fillStyle = '#134137'; g.fillRect(0, H - 40, W, 40);
  g.fillStyle = '#fbf1dc'; g.font = '600 17px system-ui, sans-serif'; g.fillText(LINES.small, W / 2, H - 19);
}

// ---- geometry ---------------------------------------------------------------------------------------------------
// One drum: 20 flat faces about the x axis, face i centred at angle i × STEP from +z (toward +y), mapped to cell i.
export function reelGeo() {
  const { R, W, STEP } = REEL, rc = R / Math.cos(STEP / 2);
  const pos = [], uv = [], idx = [];
  for (let i = 0; i < STOPS; i++) {
    const a0 = (i - 0.5) * STEP, a1 = (i + 0.5) * STEP, v0 = 1 - (i + 1) / STOPS, v1 = 1 - i / STOPS, b = i * 4;
    pos.push(-W / 2, rc * Math.sin(a0), rc * Math.cos(a0), W / 2, rc * Math.sin(a0), rc * Math.cos(a0), W / 2, rc * Math.sin(a1), rc * Math.cos(a1), -W / 2, rc * Math.sin(a1), rc * Math.cos(a1));
    uv.push(0, v0, 1, v0, 1, v1, 0, v1);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.1);   // all three drums, wherever they have turned to
  return g;
}

export function cabinetGeo(low = false) {
  const n = low ? 8 : 14, P = [];
  const box = (color, x, y, z, w, h, d, rx = 0) => P.push({ color, x, y, z, w, h, d, rx });
  const win = 3 * REEL.W + 2 * REEL.GAP + 0.06, side = (KIT.W - win) / 2, top = REEL.Y + 0.29, bot = REEL.Y - 0.29;
  box(PAL.ink, 0, 0.1, 0, KIT.W + 0.14, 0.2, KIT.D + 0.14);                                        // the plinth
  box(GREEN, 0, 0.575, 0, KIT.W, 0.75, KIT.D);                                                     // the belly
  for (const s of [-1, 1]) box(PAL.white, s * (win / 2 + side / 2), 1.525, 0, side, 1.15, KIT.D);  // the housing's cheeks
  box(PAL.white, 0, (0.95 + bot) / 2, KIT.D / 2 - 0.06, win, bot - 0.95, 0.12);                    // under the window
  box(PAL.white, 0, (top + 2.1) / 2, KIT.D / 2 - 0.06, win, 2.1 - top, 0.12);                      // over it
  box(PAL.white, 0, 2.15, 0, KIT.W, 0.1, KIT.D);                                                   // the lid
  box(PAL.cream, 0, 1.525, -KIT.D / 2 + 0.05, win, 1.15, 0.1);                                     // the back
  box(PAL.ink, 0, REEL.Y, -0.13, win, 1.1, 1.0);                                                   // the dark behind the drums
  for (const s of [-1, 1]) {                                                                       // the line's two pointers
    P.push({ g: new THREE.ConeGeometry(0.06, 0.13, 4).rotateZ(s * Math.PI / 2), color: PAL.gold, x: s * (win / 2 + 0.035), y: REEL.Y, z: KIT.D / 2 + 0.03 });
  }
  box(ORANGE, 0, 0.955, KIT.D / 2 + 0.01, KIT.W + 0.04, 0.07, 0.08);                               // a trim band
  box(DEEP, 0, KIT.TRAY.y - 0.1, KIT.TRAY.z - 0.06, 0.9, 0.06, 0.3);                               // the tray
  box(PAL.gold, 0, KIT.TRAY.y - 0.04, KIT.TRAY.z + 0.08, 0.96, 0.14, 0.05);
  for (const s of [-1, 1]) box(PAL.gold, s * 0.47, KIT.TRAY.y - 0.04, KIT.TRAY.z - 0.05, 0.04, 0.14, 0.3);
  box(PAL.red, 0, 2.5, 0.1, KIT.W + 0.1, 0.6, 0.9);                                                // the marquee's box
  P.push({ g: new THREE.CylinderGeometry(0.45, 0.45, KIT.W + 0.1, n, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), color: PAL.red, x: 0, y: 2.8, z: 0.1 });
  P.push({ g: new THREE.CylinderGeometry(0.2, 0.24, 0.1, n), color: PAL.gold, y: 3.27, z: 0.1 });   // the topper's collar
  P.push({ g: new THREE.SphereGeometry(0.3, n, low ? 5 : 8), color: PAL.white, y: 3.57, z: 0.1 });               // a range ball on top
  box(PAL.ink, KIT.LEVER.x - 0.09, KIT.LEVER.y, KIT.LEVER.z, 0.16, 0.3, 0.3);                                    // the lever's mount
  return mergeParts(P);
}
// The lever, about its pivot (the origin): a rod up and a red knob. rotation.x pulls it toward the player.
export function leverGeo(low = false) {
  const n = low ? 6 : 10, L = KIT.LEVER.LEN;
  return mergeParts([
    { g: new THREE.CylinderGeometry(0.07, 0.07, 0.2, n).rotateZ(Math.PI / 2), color: PAL.gold },
    { g: new THREE.CylinderGeometry(0.035, 0.045, L, n), color: 0xb9bcc4, y: L / 2 },
    { g: new THREE.SphereGeometry(0.13, n, low ? 4 : 7), color: PAL.red, y: L + 0.06 },
  ]);
}
// The bulbs along the marquee's face: one mesh, one colour.
export function bulbsGeo(low = false) {
  const P = [], k = low ? 6 : 9;
  for (let i = 0; i < k; i++) {
    const x = (i / (k - 1) - 0.5) * (KIT.W - 0.1);
    for (const y of [2.26, 2.76]) P.push({ g: new THREE.SphereGeometry(0.055, low ? 5 : 6, low ? 3 : 4), color: 0xffffff, x, y, z: 0.57 });
  }
  return mergeParts(P);
}
// The marquee and the pay table: two quads facing +z, on the one sign canvas.
export function signsGeo() {
  const t = SIGN.TOP / SIGN.H, pos = [], uv = [], idx = [];
  const quad = (x0, y0, x1, y1, z, v0, v1) => {
    const b = pos.length / 3;
    pos.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); uv.push(0, v0, 1, v0, 1, v1, 0, v1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  quad(-0.7, 2.3, 0.7, 2.72, 0.555, 1 - t, 1);        // the marquee
  quad(-0.62, 0.24, 0.62, 0.9, KIT.D / 2 + 0.005, 0, 1 - t);   // the pay table, on the belly under the tray
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function canvasTex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

let shared = null;   // geometries, built once a page
// The machine: everything in one group, standing at the origin. low: Graphics Low and Xbox Auto.
export function buildSlots(low = false, { textures = true } = {}) {
  shared ??= {};
  const G = (shared[low ? 'lo' : 'hi'] ??= { cabinet: cabinetGeo(low), lever: leverGeo(low), bulbs: bulbsGeo(low), reel: reelGeo(), signs: signsGeo(), ball: new THREE.SphereGeometry(0.075, low ? 5 : 6, low ? 4 : 5) });
  const group = new THREE.Group(); group.name = 'slots';
  const cabinet = new THREE.Mesh(G.cabinet, toyMat()); cabinet.name = 'slots-cabinet';
  const lever = new THREE.Mesh(G.lever, toyMat()); lever.name = 'slots-lever';
  lever.position.set(KIT.LEVER.x + 0.02, KIT.LEVER.y, KIT.LEVER.z);
  const stripCell = low ? 0.5 : 1;
  const reelMat = new THREE.MeshBasicMaterial({ map: textures ? canvasTex(CELL.w * stripCell, Math.round(CELL.h * STOPS * stripCell), g => { g.scale(stripCell, stripCell); paintStrip(g); }) : null });
  const reels = new THREE.InstancedMesh(G.reel, reelMat, 3); reels.name = 'slots-reels';
  reels.position.set(0, REEL.Y, 0);
  const signs = new THREE.Mesh(G.signs, new THREE.MeshBasicMaterial({ map: textures ? canvasTex(SIGN.W, SIGN.H, paintSigns) : null })); signs.name = 'slots-signs';
  const bulbs = new THREE.Mesh(G.bulbs, new THREE.MeshBasicMaterial({ color: 0xf3b63a })); bulbs.name = 'slots-bulbs';
  const n = low ? KIT.PRIZE_LOW : KIT.PRIZE;
  const prize = new THREE.InstancedMesh(G.ball, new THREE.MeshLambertMaterial({ color: 0xf6c544, emissive: 0x4a3208 }), n); prize.name = 'slots-prize';
  prize.visible = false; prize.frustumCulled = false; prize.count = 0;
  for (const m of [cabinet, lever, reels, signs, bulbs, prize]) { m.castShadow = false; m.receiveShadow = false; group.add(m); }

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const pitch = REEL.W + REEL.GAP;
  // Turn drum k to `stop` (a real number of stops). Call upload() once after the last drum of a frame.
  function setReel(k, stop) {
    Q.setFromAxisAngle(X, stop * REEL.STEP);
    reels.setMatrixAt(k, M.compose(V.set((k - 1) * pitch, 0, 0), Q, ONE));
  }
  const upload = () => { reels.instanceMatrix.needsUpdate = true; };
  for (let k = 0; k < 3; k++) setReel(k, 0);
  upload();
  function setBall(i, x, y, z) { prize.setMatrixAt(i, M.makeTranslation(x, y, z)); }

  const tris = { cabinet: trisOf(G.cabinet), lever: trisOf(G.lever), reels: trisOf(G.reel) * 3, signs: trisOf(G.signs), bulbs: trisOf(G.bulbs), prize: trisOf(G.ball) * n };
  return { group, cabinet, lever, reels, signs, bulbs, prize, setReel, upload, setBall, prizeMax: n, tris, draws: 6,
    dispose() { reelMat.map?.dispose(); reelMat.dispose(); signs.material.map?.dispose(); signs.material.dispose(); bulbs.material.dispose(); prize.material.dispose(); } };
}
