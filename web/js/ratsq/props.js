// Range Rat²: what moves that is not a mouse.
//   buildProps({ low }) -> { group, movers, cart, mowe, kart, bigBall, scope, balls, cheese, stars, drops, emotes, flush(dt, t) }
// Every mover is an Object3D whose origin is on the ground at its centre and whose front is local +z (rotation.y = 0
// faces the camera). show.js sets position / rotation.y / visible; nothing else. Each is ONE merged mesh plus the few
// named moving parts in userData:
//   cart     userData: { wheels: Object3D[] (spin about x), hopper: Object3D (tips about x), seat: [x, y, z], shadow: [w, d] }
//   mowe     userData: { eye: Mesh (MeshBasicMaterial: set .material.color), key: Object3D (wind-up key, spins about z), reel: Object3D (spins about x), shadow }
//   kart     Gary's ride. userData: { wheels, seat, shadow }
//   bigBall  a real golf ball, radius MINI.GOLF_R, origin at its CENTRE (show.js rolls it: set rotation freely)
//   scope    the telescope at MINI.SCOPE (static position). userData: { tube: Object3D (pitch about x) }
// Pools (pool.js): balls (tinted: peas and tiny golf balls, radius MINI.BALL_R), cheese (wedges, ~1.6 long),
//   stars (dizzy stars, ~0.9), drops (water, ~0.35).
// emotes: { show(i, kind, x, y, z, s = 1), hide(i), n }: little bubbles over a head. kinds: '!', '?', 'zzz', 'note',
//   'heart', 'cheese', 'sweat', 'anger', 'dots', 'eye'.
//
// How the moving parts stay one draw: each mover is a SkinnedMesh and its named parts are Bones (Object3Ds), so
// spinning a wheel or tipping the hopper moves vertices on the GPU with no extra mesh. The axle pairs share a bone:
// cart.userData.wheels is [front axle, rear axle]. The cart's hopper hinges on the tray's FRONT bottom edge, so a
// positive rotation.x tips the load out forward. MOW-E's eye is the one extra mesh (its own material, recoloured).
import * as THREE from 'three';
import { MINI, PAL } from './layout.js';
import { createPool } from './pool.js';
import { M, batch, rbox, box, cyl, ball, tube, torus, disc, prism } from './kit.js';

const H = Math.PI / 2, PI = Math.PI;
const steel = 0xd2d8dc, wood = 0xe2bd85, ink = 0x23201e, cream = 0xf3e3bf;
const skinMat = new THREE.MeshLambertMaterial({ vertexColors: true });

// A mover: build(b, bone) adds parts (bone(i) gives the opts for bone i), bones = [[x, y, z] pivot per bone], bone 0 the root.
function mover(name, bones, build) {
  const b = batch();
  build(b, i => ({ bone: i }));
  const geo = b.build({ skin: true, ao: [0, 0.8, 0.8] });
  const root = new THREE.Group(); root.name = name;
  const bs = bones.map(p => { const bn = new THREE.Bone(); bn.position.set(...p); return bn; });
  for (let i = 1; i < bs.length; i++) { bs[i].position.sub(bs[0].position); bs[0].add(bs[i]); }
  root.add(bs[0]);
  const mesh = new THREE.SkinnedMesh(geo, skinMat); mesh.name = name + '-mesh';
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bs));
  return { root, bones: bs, mesh };
}
// A coat button wheel with four holes, axis along x, at (x, y, z); `side` +1 / -1 puts the holes on the outer face.
function buttonWheel(b, o, x, y, z, r, color, side) {
  b.add(cyl(r, r, 0.55, 12), color, M(x, y, z, 0, 0, H), { ...o, ao: false, vary: 0.03, shade: (px, py, pz) => (Math.hypot(py - y, pz - z) > r * 0.8 ? 1.12 : 0.92) });
  for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add(disc(r * 0.13, 6), ink, M(x + side * 0.29, y + a * r * 0.24, z + c * r * 0.24, 0, side * H, 0), { ...o, ao: false });
}

// ---------------------------------------------------------------- the ball cart: a matchbox tray on coat buttons
function buildCart(low) {
  const R = 1.5, AX = 3.45, FZ = 3.4, RZ = -3.4, TRAY = { w: 5.6, h: 2.4, l: 6.4, z0: -1.0, y0: 2.45 };
  const pivot = [0, TRAY.y0, TRAY.z0 + TRAY.l];
  const { root, bones } = mover('ratsq-cart', [[0, 0, 0], [0, R, FZ], [0, R, RZ], pivot], (b, bone) => {
    const o = bone(0);
    // the chassis: two lolly sticks, toothpick axles, a bottle-cap seat, a paper-clip push bar
    for (const s of [-1, 1]) b.add(rbox(1.6, 11.6, 0.4, 0.7, 1), wood, M(s * 1.6, 2.2, 0, H, 0, 0), { ...o, vary: 0.04 });
    b.add(box(5.4, 0.3, 1.2), wood, M(0, 2.05, RZ), o);
    b.add(box(5.4, 0.3, 1.2), wood, M(0, 2.05, FZ), o);
    b.add(cyl(1.4, 1.45, 0.6, 14), PAL.red, M(0, 2.7, -3.7), { ...o, shade: (x, y, z) => (y > 2.95 ? 1.1 : 0.9) });
    b.add(cyl(1.2, 1.2, 0.05, 14), 0xf6ecd2, M(0, 3.02, -3.7), { ...o, ao: false });
    const clip = [[-1.5, 0], [-1.5, 4.2], [-0.9, 4.8], [0.9, 4.8], [1.5, 4.2], [1.5, 1.2], [0.9, 0.6], [-0.4, 0.6], [-0.9, 1.2], [-0.9, 3.6], [-0.4, 4.1], [0.4, 4.1], [0.9, 3.6], [0.9, 2.0]];
    b.add(tube(clip.map(([x, y]) => [x * 1.2, 2.4 + y, -5.5 - y * 0.12]), 0.12, low ? 22 : 32, 3), steel, null, { ...o, ao: false });
    // the axles and their button wheels (one bone per axle pair)
    for (const [i, z] of [[1, FZ], [2, RZ]]) {
      const ob = bone(i);
      b.add(cyl(0.14, 0.14, 2 * AX + 0.4, 5), 0xf0d9a8, M(0, R, z, 0, 0, H), { ...ob, ao: false });
      for (const s of [-1, 1]) buttonWheel(b, ob, s * AX, R, z, R, 0xf6c231, s);
    }
    // the tray (the hopper bone): a matchbox drawer full of peas, a paper-clip cage, a bullseye sticker
    const ot = bone(3), { w, h, l, z0, y0 } = TRAY, zc = z0 + l / 2;
    b.add(box(w, 0.25, l), cream, M(0, y0 + 0.12, zc), { ...ot, ao: false });
    for (const s of [-1, 1]) b.add(box(0.25, h, l), cream, M(s * (w / 2 - 0.12), y0 + h / 2, zc), { ...ot, ao: false, shade: (x, y) => (y > y0 + h - 0.5 ? 0.8 : 1) });
    for (const s of [-1, 1]) b.add(box(w, h, 0.25), cream, M(0, y0 + h / 2, zc + s * (l / 2 - 0.12)), { ...ot, ao: false });
    for (const s of [-1, 1]) b.add(box(0.06, 0.6, l + 0.02), PAL.blue, M(s * (w / 2 + 0.01), y0 + h - 0.45, zc), { ...ot, ao: false });
    b.add(rbox(w - 0.6, l - 0.6, 1.0, 0.45, 1), PAL.pea, M(0, y0 + h - 0.4, zc, H, 0, 0), { ...ot, ao: false, vary: 0.08 });
    for (let i = 0; i < (low ? 5 : 9); i++) { const a = i * 2.39, r = 0.6 + (i % 4) * 0.55; b.add(new THREE.IcosahedronGeometry(0.42, 0), PAL.pea, M(Math.cos(a) * r * 0.9, y0 + h + 0.12, zc + Math.sin(a) * r * 1.1), { ...ot, ao: false }); }
    const arch = z => [[-w / 2 + 0.1, y0 + h, z], [-w / 2 + 0.3, y0 + h + 1.6, z], [0, y0 + h + 2.2, z], [w / 2 - 0.3, y0 + h + 1.6, z], [w / 2 - 0.1, y0 + h, z]];
    for (const z of [z0 + 0.4, zc, z0 + l - 0.4]) b.add(tube(arch(z), 0.09, 8, 3), steel, null, { ...ot, ao: false });
    for (const x of [-1.6, 0, 1.6]) b.add(cyl(0.09, 0.09, l - 0.8, 4), steel, M(x, y0 + h + (x ? 1.55 : 2.2), zc, H, 0, 0), { ...ot, ao: false });
    const fz = z0 + l + 0.02;
    [[0.95, PAL.red], [0.7, 0xfbf8f0], [0.45, PAL.red], [0.2, 0xfbf8f0]].forEach(([r, c], i) => b.add(disc(r, 12), c, M(0, y0 + h * 0.5, fz + i * 0.01), { ...ot, ao: false, vary: 0 }));
  });
  root.userData = { wheels: [bones[1], bones[2]], hopper: bones[3], seat: [0, 3.05, -3.7], shadow: [9, 14] };
  return root;
}

// ---------------------------------------------------------------- MOW-E: a menacing wind-up tin mower
function buildMowe(low) {
  const REEL = [0, 1.15, 3.7], KEY = [0, 3.4, -3.3];
  const { root, bones } = mover('ratsq-mowe', [[0, 0, 0], REEL, KEY], (b, bone) => {
    const o = bone(0), red = 0xd8322a;
    b.add(rbox(5.4, 2.0, 6.2, 0.7, 1), red, M(0, 2.1, -0.2), { ...o, vary: 0.03 });
    b.add(rbox(4.4, 1.8, 4.4, 0.8, 2), 0xb3281f, M(0, 3.6, -0.6), { ...o, vary: 0.03 });
    b.add(rbox(5.0, 1.4, 1.6, 0.5, 1), red, M(0, 2.5, 2.8, -0.35, 0, 0), { ...o, vary: 0.03 });   // the hood over the reel
    // hazard band and rivets down each side
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.add(box(0.06, 0.55, 0.95), i % 2 ? ink : 0xf6c231, M(s * 2.71, 1.75, -2.9 + i * 1.0, (i % 2 ? 0.0 : 0.0)), { ...o, ao: false });
    // teeth over the reel, a frowning brow over the one eye, a chrome bezel
    for (let i = 0; i < 6; i++) b.add(prism([[-0.3, 0], [0.3, 0], [0, -0.6]], 0.12), 0xfbf8f0, M(-1.75 + i * 0.7, 1.95, 3.58, -0.1, 0, 0), { ...o, ao: false });
    b.add(torus(0.82, 0.16, 4, 12), steel, M(0, 4.35, 1.55, -0.25, 0, 0), { ...o, ao: false });
    for (const s of [-1, 1]) b.add(box(1.1, 0.32, 0.3), ink, M(s * 0.5, 5.25 - 0.0, 1.5, 0, 0, s * 0.42), { ...o, ao: false });
    // back wheels, tin
    for (const s of [-1, 1]) { b.add(cyl(1.1, 1.1, 0.6, 12), ink, M(s * 2.75, 1.1, -2.0, 0, 0, H), o); b.add(cyl(0.55, 0.55, 0.64, 10), steel, M(s * 2.77, 1.1, -2.0, 0, 0, H), { ...o, ao: false }); }
    // the bottle-brush reel (bone 1): a wire core, bristle rings, three dark blades so the spin reads
    const or = bone(1), [rx, ry, rz] = REEL;
    b.add(cyl(0.2, 0.2, 5.4, 5), steel, M(rx, ry, rz, 0, 0, H), { ...or, ao: false });
    const rings = low ? 4 : 6;
    for (let i = 0; i < rings; i++) b.add(cyl(1.05, 1.05, 0.5, 8), i % 2 ? 0xfbf8f0 : 0x6fc2e8, M(-2.3 + i * 4.6 / (rings - 1), ry, rz, 0, 0, H), { ...or, ao: false, vary: 0.12 });
    for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3; b.add(box(5.0, 0.16, 0.5), ink, M(0, ry + Math.sin(a) * 0.98, rz + Math.cos(a) * 0.98, a, 0, 0), { ...or, ao: false }); }
    // the wind-up key (bone 2), brass, out of its back
    const ok = bone(2), [kx, ky, kz] = KEY;
    b.add(cyl(0.18, 0.18, 1.4, 6), 0xe0b04a, M(kx, ky, kz - 0.5, H, 0, 0), { ...ok, ao: false });
    for (const s of [-1, 1]) b.add(torus(0.62, 0.2, 4, 10), 0xe0b04a, M(kx + s * 0.75, ky, kz - 1.25), { ...ok, ao: false });
  });
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 7), new THREE.MeshBasicMaterial({ color: 0x55ff77 }));
  eye.name = 'ratsq-mowe-eye'; eye.position.set(0, 4.35, 1.62); eye.scale.set(1, 1, 0.6); root.add(eye);
  root.userData = { eye, key: bones[2], reel: bones[1], shadow: [8, 10] };
  return root;
}

// ---------------------------------------------------------------- Gary's kart: a chunky toy roadster
function buildKart(low) {
  const R = 1.6, AX = 3.55, FZ = 3.5, RZ = -3.5;
  const { root, bones } = mover('ratsq-kart', [[0, 0, 0], [0, R, FZ], [0, R, RZ]], (b, bone) => {
    const o = bone(0), blue = 0x2a52b8;
    b.add(rbox(6.2, 2.4, 10.6, 1.1, 1), blue, M(0, 2.5, 0), { ...o, vary: 0.03 });
    b.add(rbox(5.6, 1.0, 4.0, 0.45, 1), blue, M(0, 4.0, 2.4), { ...o, vary: 0.03 });   // the bonnet
    for (const x of [-0.7, 0.7]) b.add(box(0.5, 0.06, 10.4), 0xfbf8f0, M(x, 3.72, 0), { ...o, ao: false });
    b.add(rbox(4.2, 1.6, 2.4, 0.4, 1), ink, M(0, 3.9, -1.6), o);   // the seat
    b.add(rbox(4.6, 2.2, 0.6, 0.3, 1), ink, M(0, 4.9, -2.8, -0.2, 0, 0), o);
    b.add(box(4.8, 1.4, 0.12), 0xa9dcf2, M(0, 5.0, 0.9, -0.4, 0, 0), { ...o, ao: false });   // the windscreen
    b.add(torus(0.55, 0.1, 3, 10), ink, M(0, 4.6, 0.2, -0.5, 0, 0), { ...o, ao: false });
    b.add(rbox(6.6, 0.7, 0.7, 0.3, 1), steel, M(0, 1.9, 5.3), { ...o, ao: false });
    b.add(rbox(6.6, 0.7, 0.7, 0.3, 1), steel, M(0, 1.9, -5.3), { ...o, ao: false });
    for (const s of [-1, 1]) b.add(cyl(0.45, 0.45, 0.2, 8), 0xffe9a8, M(s * 2.2, 3.0, 5.3, H, 0, 0), { ...o, ao: false, shade: () => 1.3 });
    b.add(box(6.6, 0.2, 1.4), steel, M(0, 5.6, -4.8), { ...o, ao: false });   // the spoiler
    for (const s of [-1, 1]) b.add(box(0.2, 1.4, 0.5), steel, M(s * 2.4, 4.8, -4.8), { ...o, ao: false });
    for (const [i, z] of [[1, FZ], [2, RZ]]) for (const s of [-1, 1]) {
      const ob = bone(i);
      b.add(cyl(R, R, 1.2, 10), ink, M(s * AX, R, z, 0, 0, H), { ...ob, ao: false, vary: 0.02 });
      b.add(cyl(R * 0.55, R * 0.55, 1.24, 6), steel, M(s * AX, R, z, 0, 0, H), { ...ob, ao: false });
      b.add(box(0.1, R * 0.9, 0.3), ink, M(s * (AX + 0.62), R, z), { ...ob, ao: false });
    }
  });
  root.userData = { wheels: [bones[1], bones[2]], seat: [0, 4.7, -1.6], shadow: [9, 13] };
  return root;
}

// ---------------------------------------------------------------- the telescope: a pen cap and a straw on a cork
function buildScope(low) {
  const P = [0, 5.4, 0];
  const { root, bones } = mover('ratsq-scope', [[0, 0, 0], P], (b, bone) => {
    const o = bone(0);
    b.add(cyl(1.5, 1.7, 2.8, 14), 0xc99a62, M(0, 1.4, 0), { ...o, vary: 0.14 });
    for (const s of [-1, 1]) b.add(tube([[s * 0.8, 2.7, 0.3], [s * 1.0, 4.2, 0], [s * 0.75, 5.4, 0], [s * 0.55, 5.9, 0]], 0.09, 10, 4), steel, null, { ...o, ao: false });
    b.add(torus(0.55, 0.09, 4, 10), steel, M(0, 2.85, 0, H, 0, 0), { ...o, ao: false });
    const ot = bone(1), [x, y, z] = P;
    b.add(cyl(0.6, 0.66, 4.2, 12), PAL.blue, M(x, y, z + 0.6, H, 0, 0), { ...ot, vary: 0.03 });   // the pen cap
    b.add(box(0.22, 0.14, 3.2), steel, M(x, y + 0.72, z + 0.3), { ...ot, ao: false });             // its clip
    b.add(cyl(0.44, 0.44, 3.0, 8, false, 4), (px, py, pz) => (Math.sin(pz * 5) > 0 ? PAL.red : 0xfbf8f0), M(x, y, z - 2.6, H, 0, 0), { ...ot, ao: false });
    b.add(cyl(0.5, 0.5, 0.3, 10), ink, M(x, y, z - 4.15, H, 0, 0), { ...ot, ao: false });
    b.add(disc(0.5, 12), 0x9fd8f2, M(x, y, z + 2.72), { ...ot, ao: false, shade: () => 1.2 });
  });
  bones[1].rotation.x = -0.95;
  root.position.set(MINI.SCOPE.x, 0, MINI.SCOPE.z); root.rotation.y = -2.0;
  root.userData = { tube: bones[1], shadow: [5, 5] };
  return root;
}

// ---------------------------------------------------------------- the big ball (a real golf ball, for a mouse to carry)
function dimpleTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 128);
  for (let j = 0; j < 12; j++) {
    const n = Math.max(4, Math.round(30 * Math.sin(PI * (j + 0.5) / 12)));
    for (let i = 0; i < n; i++) {
      const x = (i + (j % 2 ? 0.75 : 0.25)) * 256 / n, y = 5 + j * 10.5;
      g.save(); g.translate(x, y); g.scale(30 / n, 1);
      const d = g.createLinearGradient(0, -4, 0, 4); d.addColorStop(0, '#a9b4c2'); d.addColorStop(1, '#ffffff');
      g.fillStyle = d; g.beginPath(); g.arc(0, 0, 3.4, 0, PI * 2); g.fill(); g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------------------------------------------------------- emotes: four camera-facing bubbles, one draw
const KINDS = ['!', '?', 'zzz', 'note', 'heart', 'cheese', 'sweat', 'anger', 'dots', 'eye'];
function glyphs() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 256;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  KINDS.forEach((kind, i) => {
    g.save(); g.translate((i % 5) * 128, Math.floor(i / 5) * 128);
    // the bubble: white, an ink outline, a tail down to the head
    g.fillStyle = '#fffdf6'; g.strokeStyle = '#23201e'; g.lineWidth = 6;
    g.beginPath(); g.arc(64, 54, 44, 0.62 * PI, 2.38 * PI); g.lineTo(64, 122); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.arc(64, 54, 40, 0, PI * 2); g.fill();
    const t = (s, col, px, x = 64, y = 58) => { g.fillStyle = col; g.font = `900 ${px}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    if (kind === '!') t('!', '#e2422e', 72);
    else if (kind === '?') t('?', '#3b8fe0', 68);
    else if (kind === 'zzz') { t('z', '#5a7aa8', 26, 44, 74); t('z', '#5a7aa8', 34, 62, 56); t('Z', '#3b5f94', 42, 84, 36); }
    else if (kind === 'note') {
      g.fillStyle = '#23201e'; g.beginPath(); g.ellipse(52, 76, 13, 9, -0.4, 0, PI * 2); g.fill();
      g.fillRect(61, 28, 6, 48); g.beginPath(); g.moveTo(64, 28); g.quadraticCurveTo(92, 36, 84, 58); g.quadraticCurveTo(82, 44, 64, 42); g.fill();
    } else if (kind === 'heart') {
      g.fillStyle = '#e2422e'; g.beginPath(); g.moveTo(64, 84); g.bezierCurveTo(20, 56, 36, 18, 64, 40); g.bezierCurveTo(92, 18, 108, 56, 64, 84); g.fill();
    } else if (kind === 'cheese') {
      g.fillStyle = '#f7c331'; g.strokeStyle = '#b8861a'; g.lineWidth = 4; g.beginPath(); g.moveTo(32, 76); g.lineTo(96, 76); g.lineTo(96, 48); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#d9a21e'; for (const [x, y, r] of [[78, 64, 5], [88, 70, 3], [64, 70, 3.5]]) { g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); }
    } else if (kind === 'sweat') {
      g.fillStyle = '#5fb7ec'; g.beginPath(); g.moveTo(64, 24); g.bezierCurveTo(84, 52, 88, 66, 76, 80); g.bezierCurveTo(68, 88, 56, 88, 50, 80); g.bezierCurveTo(40, 66, 44, 52, 64, 24); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(58, 66, 4, 8, 0.3, 0, PI * 2); g.fill();
    } else if (kind === 'anger') {
      g.strokeStyle = '#e2422e'; g.lineWidth = 8;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(64 + sx * 22, 56 + sy * 22, 14, 0, PI * 2); g.stroke(); }
      g.fillStyle = '#fffdf6'; g.fillRect(40, 32, 48, 48);
      g.strokeStyle = '#e2422e'; for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(64 + sx * 6, 56 + sy * 22); g.quadraticCurveTo(64 + sx * 8, 56 + sy * 8, 64 + sx * 22, 56 + sy * 6); g.stroke(); }
    } else if (kind === 'dots') { g.fillStyle = '#23201e'; for (const x of [42, 64, 86]) { g.beginPath(); g.arc(x, 58, 7, 0, PI * 2); g.fill(); } }
    else if (kind === 'eye') {
      g.fillStyle = '#ffffff'; g.strokeStyle = '#23201e'; g.lineWidth = 5; g.beginPath(); g.moveTo(26, 56); g.quadraticCurveTo(64, 20, 102, 56); g.quadraticCurveTo(64, 92, 26, 56); g.fill(); g.stroke();
      g.fillStyle = '#3b8fe0'; g.beginPath(); g.arc(64, 56, 15, 0, PI * 2); g.fill(); g.fillStyle = '#23201e'; g.beginPath(); g.arc(64, 56, 7, 0, PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(69, 51, 3.5, 0, PI * 2); g.fill();
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildEmotes(n = 4) {
  const pos = new Float32Array(n * 12), corner = new Float32Array(n * 8), size = new Float32Array(n * 4), uv = new Float32Array(n * 8), idx = [];
  for (let i = 0; i < n; i++) {
    corner.set([-0.5, 0, 0.5, 0, 0.5, 1, -0.5, 1], i * 8);
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const geo = new THREE.BufferGeometry();
  const P = new THREE.BufferAttribute(pos, 3), S = new THREE.BufferAttribute(size, 1), U = new THREE.BufferAttribute(uv, 2);
  for (const a of [P, S, U]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', P); geo.setAttribute('corner', new THREE.BufferAttribute(corner, 2)); geo.setAttribute('size', S); geo.setAttribute('uv', U);
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: glyphs() } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec2 corner; attribute float size; varying vec2 vUv;\nvoid main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); mv.xy += corner * size; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv;\nvoid main() { vec4 c = texture2D(map, vUv); if (c.a < 0.05) discard; gl_FragColor = c;\n#include <colorspace_fragment>\n}',
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'ratsq-emotes'; mesh.frustumCulled = false; mesh.renderOrder = 10;
  const slot = Array.from({ length: n }, () => ({ kind: -1, s: 0, t: 0 }));
  const setSize = (i, v) => { size.fill(v, i * 4, i * 4 + 4); S.needsUpdate = true; };
  const SIZE = 3.4;
  return {
    mesh, n,
    show(i, kind, x, y, z, s = 1) {
      if (i < 0 || i >= n) return;
      const k = KINDS.indexOf(kind), e = slot[i];
      if (k < 0) return;
      for (let j = 0; j < 4; j++) { pos[i * 12 + j * 3] = x; pos[i * 12 + j * 3 + 1] = y; pos[i * 12 + j * 3 + 2] = z; }
      P.needsUpdate = true;
      if (k !== e.kind || e.s === 0) {
        const u0 = (k % 5) / 5, u1 = u0 + 0.2, v1 = 1 - Math.floor(k / 5) * 0.5, v0 = v1 - 0.5;
        uv.set([u0 + 0.002, v0 + 0.004, u1 - 0.002, v0 + 0.004, u1 - 0.002, v1 - 0.004, u0 + 0.002, v1 - 0.004], i * 8); U.needsUpdate = true;
        e.kind = k; e.t = 0; setSize(i, 0.01);
      }
      e.s = s * SIZE;
    },
    hide(i) { const e = slot[i]; if (!e || e.s === 0) return; e.s = 0; e.kind = -1; setSize(i, 0); },
    tick(dt) {
      for (let i = 0; i < n; i++) {
        const e = slot[i]; if (!e.s || e.t >= 1) continue;
        e.t = Math.min(1, e.t + dt / 0.2);
        const u = e.t - 1, pop = 1 + 2.7 * u * u * u + 1.7 * u * u;   // ease out, a little overshoot
        setSize(i, e.s * pop);
      }
    },
  };
}

export function buildProps({ low = false } = {}) {
  const group = new THREE.Group(); group.name = 'ratsq-props';
  const cart = buildCart(low); cart.position.set(MINI.CART_PARK.x, 0, MINI.CART_PARK.z);
  const mowe = buildMowe(low); mowe.position.set(MINI.DOCK.x, 0, MINI.DOCK.z);
  const kart = buildKart(low); kart.visible = false;
  const bigBall = new THREE.Mesh(new THREE.SphereGeometry(MINI.GOLF_R, low ? 12 : 16, low ? 9 : 12), new THREE.MeshLambertMaterial({ map: dimpleTexture() }));
  bigBall.name = 'ratsq-bigball'; bigBall.visible = false; bigBall.userData = { shadow: [5, 5] };
  const scope = buildScope(low);
  group.add(cart, mowe, kart, bigBall, scope);

  const balls = createPool(new THREE.IcosahedronGeometry(MINI.BALL_R, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), 40, { tinted: true });
  const wedge = batch();
  wedge.add(prism([[-0.8, -0.55], [0.8, 0], [-0.8, 0.55]], 0.8, 0.05), PAL.cheese, M(0, 0, 0, -H, 0, 0), { vary: 0.05, ao: false });
  for (const [x, z, r] of [[-0.3, 0.1, 0.14], [0.2, -0.05, 0.1]]) wedge.add(disc(r, 7), 0xc9952a, M(x, 0.46, z, -H, 0, 0), { vary: 0, ao: false });
  wedge.add(disc(0.14, 7), 0xc9952a, M(-0.86, 0.05, 0.1, 0, -H, 0), { vary: 0, ao: false });
  const cheese = createPool(wedge.build({ ao: null }), new THREE.MeshLambertMaterial({ vertexColors: true }), 6);
  const star = [];
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.2 : 0.5, a = PI / 2 + i * PI / 5; star.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const stars = createPool(prism(star, 0.16), new THREE.MeshBasicMaterial({ color: 0xffe14a }), 10);
  const drops = createPool(new THREE.OctahedronGeometry(0.3, 0).scale(1, 1.3, 1), new THREE.MeshBasicMaterial({ color: 0xbfe8ff }), 36);
  const emote = buildEmotes(4);
  group.add(balls.mesh, cheese.mesh, stars.mesh, drops.mesh, emote.mesh);
  const emotes = { n: emote.n, show: emote.show, hide: emote.hide };
  return {
    group, movers: [cart, mowe, kart, bigBall], cart, mowe, kart, bigBall, scope, balls, cheese, stars, drops, emotes,
    flush(dt = 0) { balls.flush(); cheese.flush(); stars.flush(); drops.flush(); emote.tick(dt); },
  };
}
