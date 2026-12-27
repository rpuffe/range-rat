// Pocket Muni sign frames: the Ball Value board's cabinet (board.js), and the standing signs (POND, COUNTY LINE, FOR SALE,
// LINKED GUTTERS). Every frame is parts for boxmerge.js mergeParts, so a sign is ONE vertex-coloured mesh plus its face.
//   - posts end inside or under the board, never in front of the words;
//   - a standing sign's face is two quads back to back (twoFaces), so it reads from both sides and never mirrored;
//   - paintLines shrinks each line until it fits, so words cannot run off a board.
// low: fewer segments (Graphics Low and Xbox Auto). Budgets are pinned in test/signkit.test.mjs.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { roundRect } from './returnkit.js';

export const TOY = Object.freeze({ teal: 0x16604f, deep: 0x143e3a, cream: 0xfbf1dc, red: 0xe04e37, gold: 0xf3b63a, wood: 0x8b6b45 });

// A bevelled, rounded slab w x h x d, centred. hole: [w, h] cuts a square window through it.
function slab(w, h, d, r, low, hole = null) {
  const b = Math.min(0.04, d / 4), s = roundRect(w - 2 * b, h - 2 * b, r);
  if (hole) {
    const x = hole[0] / 2 + b, y = hole[1] / 2 + b;
    s.holes.push(new THREE.Path([[-x, -y], [-x, y], [x, y], [x, -y]].map(([a, c]) => new THREE.Vector2(a, c))));
  }
  return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: low ? 2 : 4 }).translate(0, 0, b - d / 2);
}

// ---- the Ball Value board ---------------------------------------------------------------------------------------
// RIM is how far the cabinet reaches past the face. The posts stand as a pair under the middle: further out, one
// runs through the silo and the other through the spot where a Rat fills the baskets (layout.js FILL_POINT). The faces sit 6 cm either side of the middle, inside the cabinet's lip.
export const CABINET = Object.freeze({ RIM: 0.26, D: 0.34, POST_X: 0.55, POST_R: 0.15 });

// Board-local: x across, y up from the ground, the face w x h with its bottom edge at `bottom`. `paint` marks the parts
// that take the crew's colour in the endless range.
export function cabinetParts({ w, h, bottom, low = false }) {
  const C = CABINET, P = [], cy = bottom + h / 2, W = w + 2 * C.RIM, H = h + 2 * C.RIM, foot = bottom - C.RIM, n = low ? 6 : 10;
  // A cream line round the window, proud of the cabinet on both sides. The window is cut inside the line, so the two
  // never share a wall (they flickered).
  const t = 0.07, z = C.D + 0.03;
  P.push({ g: slab(W, H, C.D, 0.3, low, [w + t, h + t]), color: TOY.teal, y: cy, paint: true });
  for (const s of [-1, 1]) {
    P.push({ w: w + 2 * t, h: t, d: z, color: TOY.cream, y: cy + s * (h + t) / 2 }, { w: t, h, d: z, color: TOY.cream, x: s * (w + t) / 2, y: cy });
  }
  for (const s of [-1, 1]) {
    const x = s * C.POST_X, band = foot / 5;
    for (let i = 0; i < 5; i++) P.push({ g: new THREE.CylinderGeometry(C.POST_R, C.POST_R, band, n, 1, true), color: i % 2 ? TOY.cream : TOY.red, x, y: (i + 0.5) * band });
    P.push({ g: new THREE.CylinderGeometry(0.22, 0.27, 0.16, n), color: TOY.deep, x, y: 0.08 });
    P.push({ g: new THREE.SphereGeometry(0.17, n, low ? 4 : 6), color: TOY.gold, x: s * (W / 2 - 0.34), y: cy + H / 2 + 0.1 });
  }
  P.push({ g: slab(W - 1.5, 0.2, C.D + 0.1, 0.06, low), color: TOY.cream, y: cy + H / 2 + 0.06 });                 // the cap
  P.push({ w: 2.2, h: 0.18, d: 0.44, color: TOY.gold, y: foot - 0.05 }, { w: 2 * C.POST_X, h: 0.14, d: 0.12, color: TOY.gold, y: 1.2 });   // the bracket under the cabinet, the tie between the posts
  if (!low) {
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      P.push({ g: new THREE.CylinderGeometry(0.06, 0.06, 0.05, 6), color: TOY.gold, x: sx * (W / 2 - 0.13), y: cy + sy * (H / 2 - 0.13), z: sz * C.D / 2, rx: Math.PI / 2 });
    }
  }
  return P;
}
// The cabinet's mesh. frameColor(hex) paints the cabinet only, and null puts the teal back.
export function buildCabinet(o) {
  const parts = cabinetParts(o), geo = mergeParts(parts), col = geo.attributes.color, ix = geo.index, c = new THREE.Color();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1c1812 })); mesh.name = 'board-cabinet';
  return { mesh, frameColor(hex) {
    for (const p of parts) if (p.paint) { c.set(hex ?? p.color); for (let i = p.start; i < p.end; i++) col.setXYZ(ix.getX(i), c.r, c.g, c.b); }
    col.needsUpdate = true;
  } };
}

// ---- standing signs ---------------------------------------------------------------------------------------------
export const RIM = 0.12, DEPTH = 0.18, FACE_Z = DEPTH / 2 + 0.012;
// The face is 12 mm off the board: from across the range the depth buffer mixes the two, and green flecks broke through.
export const FACE_OFFSET = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

// A sign facing +z whose face is w x h with its middle at height y. postX: the posts' offset (default near the edges).
export function standParts({ w, h, y, frame = TOY.teal, post = TOY.cream, postX = w / 2 - 0.3, low = false }) {
  const P = [{ g: slab(w + 2 * RIM, h + 2 * RIM, DEPTH, 0.1, low), color: frame, y }], n = low ? 5 : 8, top = y + h / 2 + RIM;
  for (const s of [-1, 1]) {
    const x = s * postX, len = y - h / 2;
    P.push({ g: new THREE.CylinderGeometry(0.075, 0.075, len, n, 1, true), color: post, x, y: len / 2 });
    P.push({ g: new THREE.CylinderGeometry(0.12, 0.16, 0.14, n), color: TOY.deep, x, y: 0.07 });
    P.push({ g: new THREE.SphereGeometry(0.1, n, 4), color: TOY.gold, x, y: top + 0.06 });
  }
  return P;
}
// One face on each side of the board, in its own frame (the board's middle at 0).
export function twoFaces(w, h) {
  return mergeUv([new THREE.PlaneGeometry(w, h).translate(0, 0, FACE_Z), new THREE.PlaneGeometry(w, h).translate(0, 0, FACE_Z).rotateY(Math.PI)]);
}
function mergeUv(geos) {
  const out = new THREE.BufferGeometry(), idx = []; let n = 0;
  for (const name of ['position', 'normal', 'uv']) out.setAttribute(name, new THREE.Float32BufferAttribute(geos.flatMap(g => [...g.attributes[name].array]), name === 'uv' ? 2 : 3));
  for (const g of geos) { for (const i of g.index.array) idx.push(i + n); n += g.attributes.position.count; g.dispose(); }
  out.setIndex(idx);
  return out;
}

// ---- the words ----------------------------------------------------------------------------------------------------
// lines: [text, middle y, px, ink, weight = 900], in canvas pixels. Each shrinks until it clears the margin.
export const MARGIN = 0.07;
export function paintLines(g, w, lines) {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [text, y, size, ink, weight = 900] of lines) {
    let px = size;
    do { g.font = `${weight} ${px}px system-ui, sans-serif`; } while (g.measureText(text).width > w * (1 - 2 * MARGIN) && --px > 8);
    g.fillStyle = ink; g.fillText(text, w / 2, y);
  }
}
// POND · CLOSED FOR SYNERGY, 512 x 256.
export function paintPond(g, l1, l2) {
  g.fillStyle = '#fbf1dc'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#e04e37'; g.fillRect(0, 122, 512, 74);
  paintLines(g, 512, [[l1, 66, 112, '#16604f'], [l2, 161, 48, '#fbf1dc'], ['FHI GROUNDS  ·  THANK YOU FOR YOUR SYNERGY', 226, 22, '#4a4438', 700]]);
}
// The A-board by the road sign: HIT MORE BALLS!, in a w x h box at (0, y).
export function paintAd(g, y, w, h) {
  g.fillStyle = '#fbf1dc'; g.fillRect(0, y, w, h);
  g.fillStyle = '#e04e37'; g.fillRect(0, y + h * 0.52, w, h * 0.48);
  paintLines(g, w, [['HIT MORE', y + h * 0.28, Math.round(h * 0.4), '#16604f'], ['BALLS!', y + h * 0.77, Math.round(h * 0.46), '#fbf1dc']]);
}
// An A-board standing at (0, 0, 0): two leaning slabs, face w x h with its middle at height y, joined under a gold bar. aFace(s)
// is where the words go on side s (+1 faces +z): { y, z, tilt }, the tilt being how far its top leans back.
export const ABOARD = Object.freeze({ W: 1.7, H: 0.85, Y: 0.86, TILT: 0.2, D: 0.1, GAP: 0.17 });
export const aFace = s => ({ y: ABOARD.Y + Math.sin(ABOARD.TILT) * (ABOARD.D / 2 + 0.012), z: s * (ABOARD.GAP + Math.cos(ABOARD.TILT) * (ABOARD.D / 2 + 0.012)), tilt: ABOARD.TILT });
export function aBoardParts(low = false) {
  const A = ABOARD, P = [], c = Math.cos(A.TILT), sn = Math.sin(A.TILT), half = A.H / 2 + RIM;
  for (const s of [-1, 1]) {
    P.push({ g: slab(A.W + 2 * RIM, 2 * half, A.D, 0.1, low), color: TOY.teal, y: A.Y, z: s * A.GAP, rx: -s * A.TILT });
    const len = (A.Y - half * c) / c + 0.03, d = half + len / 2 - 0.03;
    for (const x of [-0.72, 0.72]) P.push({ w: 0.14, h: len, d: 0.08, color: TOY.cream, x, y: A.Y - d * c, z: s * (A.GAP + d * sn), rx: -s * A.TILT });
  }
  P.push({ w: A.W - 0.2, h: 0.09, d: 0.26, color: TOY.gold, y: A.Y + half * c + 0.01 });
  return P;
}
// LINKED GUTTERS, in a w x h box at (0, y): three cups on one pipe, as the upgrade works, over the name.
export function paintGutters(g, y, w, h) {
  g.fillStyle = '#1590c0'; g.fillRect(0, y, w, h);
  g.strokeStyle = '#8fe6ff'; g.lineWidth = h * 0.09; g.beginPath(); g.moveTo(w * 0.24, y + h * 0.27); g.lineTo(w * 0.76, y + h * 0.27); g.stroke();
  ['#ff3b5c', '#ffe14a', '#4aa8ff'].forEach((c, i) => {
    const x = w * (0.24 + i * 0.26), cy = y + h * 0.27;
    g.fillStyle = '#fbf1dc'; g.beginPath(); g.arc(x, cy, h * 0.17, 0, Math.PI * 2); g.fill();
    g.fillStyle = c; g.beginPath(); g.arc(x, cy, h * 0.11, 0, Math.PI * 2); g.fill();
  });
  paintLines(g, w, [['LINKED GUTTERS', y + h * 0.7, Math.round(h * 0.44), '#ffffff']]);
}
