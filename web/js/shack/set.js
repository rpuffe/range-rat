// The Rat Shack's room, as geometry. THREE but no DOM, so node can build it and count it (test/shack-set.test.mjs).
//
// Two geometries come back, however much the crew owns:
//   solid   every wall, floor tile, chair, locker and trophy, merged, vertex-coloured, with the room's lighting BAKED
//           into the colours (bake, below). It is drawn with an unlit material: no lights, no shadow maps.
//   signs   every painted face (the atlas: shack/atlas.js), baked the same way so paper sits in the room's light;
//           the bright ones (the window, the neon, the arcade screen) are left unbaked.
// Plus `at`: where the few moving things go (the fridge door, the TV picture, the darts board, the green).
// Rebuilt only when the look or the book changes (stage.js compares keys). Low graphics: fewer sides, no small props.
import * as THREE from 'three';
import { ROOM, WALL, DOOR, AT, lockerZ, levelOf } from './rules.js';
import { uvOf } from './atlas.js';
import { CABINET_SLOTS } from './history.js';
import { PUTT } from './games.js';
import { TROPHIES } from '../trophyrules.js';

const C = {
  cream: 0xfbf1dc, red: 0xe04e37, teal: 0x1d7f6b, gold: 0xf3b63a, stone: 0xdccfb6,
  ply: 0xb99a6a, plyDark: 0x8f744c, wood: 0x8a6a48, woodDark: 0x5e4630, mahog: 0x5c2f20, steel: 0x9aa3a8, steelDark: 0x5f676c,
  white: 0xf3efe6, black: 0x26221f, concrete: 0x8f8c86, rust: 0xa0603a, crate: 0x6f8fb0, card: 0xc9a877, leather: 0x6b3a26,
  green: 0x4f9a4a, leaf: 0x3f8a45, leafDark: 0x2f6d3a, dead: 0x8a7a4a, pot: 0xb5553a, velvet: 0x9b1c2e, brass: 0xd8a838, water: 0x3aa7c9,
  glass: 0xbfe3ea, bulb: 0xfff0c2, tube: 0xeaffef, neonRed: 0xff5a4a, neonPink: 0xff7ad0, screen: 0x15181c, marble: 0xefeae2,
};
const HW = ROOM.W / 2, HL = ROOM.L / 2, H = ROOM.H;
const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), N3 = new THREE.Matrix3(), COL = new THREE.Color();

// Accumulates primitives into one indexed, vertex-coloured geometry. glow: left out of the bake.
class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.uv = []; this.glow = []; this.idx = []; }
  get verts() { return this.pos.length / 3; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, glow = false, sx = 1, sy = 1, sz = 1) {
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), SC.set(sx, sy, sz)); N3.getNormalMatrix(M); COL.set(color);
    const P = geo.attributes.position, Nn = geo.attributes.normal, U = geo.attributes.uv, base = this.verts;
    for (let i = 0; i < P.count; i++) {
      V.fromBufferAttribute(P, i).applyMatrix4(M); this.pos.push(V.x, V.y, V.z);
      V.fromBufferAttribute(Nn, i).applyMatrix3(N3).normalize(); this.nor.push(V.x, V.y, V.z);
      this.col.push(COL.r, COL.g, COL.b); this.uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); this.glow.push(glow ? 1 : 0);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.idx.push(geo.index.getX(i) + base); else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
    geo.dispose();
    return this;
  }
  box(w, h, d, c, x, y, z, ry = 0, rx = 0, rz = 0, glow = false) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz, glow); }
  cyl(rt, rb, h, seg, c, x, y, z, rx = 0, ry = 0, rz = 0, glow = false) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, rx, ry, rz, glow); }
  ball(r, seg, c, x, y, z, glow = false, sx = 1, sy = 1, sz = 1) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)), c, x, y, z, 0, 0, 0, glow, sx, sy, sz); }
  // A flat grid of separate cells (o: a corner; u, v: the edge vectors; the normal is u × v), one colour per cell.
  grid(o, u, v, nu, nv, colorFn) {
    const n = new THREE.Vector3().crossVectors(new THREE.Vector3(...u), new THREE.Vector3(...v)).normalize();
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const base = this.verts; COL.set(colorFn(i, j));
      for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) {
        const fa = a / nu, fb = b / nv;
        this.pos.push(o[0] + u[0] * fa + v[0] * fb, o[1] + u[1] * fa + v[1] * fb, o[2] + u[2] * fa + v[2] * fb);
        this.nor.push(n.x, n.y, n.z); this.col.push(COL.r, COL.g, COL.b); this.uv.push(0, 0); this.glow.push(0);
      }
      this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return this;
  }
  // A painted quad (w × h, centred, its face turned by ry from +z) mapped to an atlas rectangle.
  quad(key, w, h, x, y, z, ry = 0, rx = 0, glow = false, uv = uvOf(key)) {
    const g = new THREE.PlaneGeometry(w, h), U = g.attributes.uv;
    for (let i = 0; i < U.count; i++) U.setXY(i, uv.u0 + (uv.u1 - uv.u0) * U.getX(i), uv.v0 + (uv.v1 - uv.v0) * U.getY(i));
    return this.add(g, 0xffffff, x, y, z, rx, ry, 0, glow);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.verts > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    return g;
  }
}

// ---------------------------------------------------------------- the light, baked
// lamps: [{ x, y, z, c: [r, g, b], i (strength), r (reach, m) }]. Each vertex: a soft ambient that falls toward the
// corners and the floor, plus every lamp by distance and facing. One pass at build time; nothing per frame.
export function lampsOf(look) {
  const t = levelOf(look.own, 'lights'), out = [];
  const warm = [1.0, 0.8, 0.52], tube = [0.82, 0.95, 0.88];
  if (t === 0) out.push({ x: 0, y: H - 0.15, z: 0.4, c: tube, i: 0.85, r: 6.5 });
  else for (const p of AT.LAMPS) out.push({ x: p.x, y: H - 0.55, z: p.z, c: warm, i: t === 2 && p.z === 0 ? 1.25 : 0.78, r: t === 2 && p.z === 0 ? 6 : 4.4 });
  out.push({ x: WALL.W + 0.5, y: 1.6, z: (AT.WINDOW.z0 + AT.WINDOW.z1) / 2, c: [0.78, 0.9, 1.0], i: 0.55, r: 3.6 });   // daylight in the window
  if (look.own.has('neon1')) out.push({ x: WALL.W + 0.4, y: 2.5, z: 0.2, c: [1.0, 0.3, 0.25], i: 0.45, r: 2.6 });
  if (look.own.has('neon2')) out.push({ x: AT.DARTS.x, y: 2.5, z: WALL.S + 0.4, c: [1.0, 0.45, 0.8], i: 0.45, r: 2.6 });
  if (look.own.has('arcade1')) out.push({ x: AT.ARCADE.x + 0.5, y: 1.4, z: AT.ARCADE.z + 0.5, c: [0.45, 0.6, 1.0], i: 0.4, r: 2.0 });
  if (look.own.has('tank1')) out.push({ x: AT.TANK.x, y: 1.3, z: AT.TANK.z, c: [0.4, 0.85, 1.0], i: 0.4, r: 2.2 });
  out.push({ x: AT.FRIDGE.x + 0.6, y: 1.6, z: WALL.N - 1.0, c: [0.85, 0.9, 1.0], i: 0.22, r: 2.0 });   // the vending machine's front
  return out;
}
export function bake(b, lamps, amb = 0.34) {
  const n = b.verts, P = b.pos, Nn = b.nor, Cc = b.col;
  for (let i = 0; i < n; i++) {
    if (b.glow[i]) continue;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = Nn[i * 3], ny = Nn[i * 3 + 1], nz = Nn[i * 3 + 2];
    const k = amb * (0.82 + 0.18 * ny) * (0.8 + 0.2 * Math.min(1, y / 0.5));
    let r = k * 1.0, g = k * 0.95, bl = k * 0.9;
    for (const L of lamps) {
      const dx = L.x - x, dy = L.y - y, dz = L.z - z, d = Math.hypot(dx, dy, dz) || 1e-3;
      const facing = Math.max(0.22, (nx * dx + ny * dy + nz * dz) / d), w = L.i * facing / (1 + (d / L.r) * (d / L.r) * 2.2);
      r += L.c[0] * w; g += L.c[1] * w; bl += L.c[2] * w;
    }
    Cc[i * 3] = Math.min(1, Cc[i * 3] * r); Cc[i * 3 + 1] = Math.min(1, Cc[i * 3 + 1] * g); Cc[i * 3 + 2] = Math.min(1, Cc[i * 3 + 2] * bl);
  }
}

// ---------------------------------------------------------------- surfaces
const hash = (i, j, s = 0) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const tint = (hex, k) => COL.set(hex).multiplyScalar(k).getHex();
const FLOORS = {
  concrete: (i, j) => tint(C.concrete, 0.9 + 0.14 * hash(i, j) - (hash(i, j, 3) > 0.93 ? 0.22 : 0)),
  check: (i, j) => ((i + j) % 2 ? tint(C.cream, 0.96) : C.teal),
  turf: (i, j) => tint(j % 2 ? 0x57a552 : C.green, 0.95 + 0.08 * hash(i, j)),
  wood: (i, j) => tint([0x9a6a3c, 0x8a5c32, 0xa67644, 0x7e5430][Math.floor(hash(i, Math.floor((j + i * 3) / 4)) * 4)], 0.96 + 0.06 * hash(i, j, 2)),
  marble: (i, j, nu, nv) => (i === 0 || j === 0 || i === nu - 1 || j === nv - 1 ? C.brass : tint(C.marble, hash(i, j) > 0.8 ? 0.86 : 0.96 + 0.04 * hash(i, j, 5))),
};
// A wall's cell colour by height band (y0: the cell's foot, m).
const WALLS = {
  plywood: (i, j, y) => tint(C.ply, 0.9 + 0.12 * hash(i * 3, j) - (hash(i, j, 9) > 0.94 ? 0.18 : 0)),
  cream: (i, j, y) => (y < 0.95 ? C.teal : C.cream),
  red: (i, j, y) => (y < 0.95 ? C.cream : 0xb8402e),
  panel: (i, j, y) => tint(C.mahog, (y < 0.95 ? 0.86 : 1.0) * (i % 2 ? 1.0 : 1.06)),
  gold: (i, j, y) => (y < 0.95 ? C.velvet : tint(C.brass, (i + j) % 2 ? 1.0 : 0.84)),
};

function shell(b, look) {
  const nx = 12, nz = 23, ny = 5, floor = FLOORS[look.pick.floor] ?? FLOORS.concrete, wall = WALLS[look.pick.wall] ?? WALLS.plywood;
  b.grid([-HW, 0, HL], [ROOM.W, 0, 0], [0, 0, -ROOM.L], nx, nz, (i, j) => floor(i, j, nx, nz));
  b.grid([-HW, H, -HL], [ROOM.W, 0, 0], [0, 0, ROOM.L], 6, 12, (i, j) => tint(look.pick.wall === 'panel' || look.pick.wall === 'gold' ? 0xe9dcc0 : 0xd9cfbd, 0.94 + 0.06 * hash(i, j, 4)));
  const wy = j => j * H / ny;
  b.grid([-HW, 0, HL], [0, 0, -ROOM.L], [0, H, 0], nz, ny, (i, j) => wall(i, j, wy(j)));          // west (faces +x)
  b.grid([HW, 0, -HL], [0, 0, ROOM.L], [0, H, 0], nz, ny, (i, j) => wall(i + 7, j, wy(j)));       // east (faces -x)
  b.grid([-HW, 0, -HL], [ROOM.W, 0, 0], [0, H, 0], nx, ny, (i, j) => wall(i + 3, j, wy(j)));      // south (faces +z)
  b.grid([HW, 0, HL], [-ROOM.W, 0, 0], [0, H, 0], nx, ny, (i, j) => wall(i + 11, j, wy(j)));      // north (faces -z)
  const trim = { plywood: C.plyDark, cream: C.white, red: C.white, panel: C.brass, gold: C.velvet }[look.pick.wall] ?? C.plyDark;
  for (const z of [-HL + 0.04, HL - 0.04]) { b.box(ROOM.W, 0.12, 0.05, trim, 0, 0.06, z); if (look.pick.wall !== 'plywood') b.box(ROOM.W, 0.06, 0.05, trim, 0, 0.98, z); }
  for (const x of [-HW + 0.04, HW - 0.04]) { b.box(0.05, 0.12, ROOM.L, trim, x, 0.06, 0); if (look.pick.wall !== 'plywood') b.box(0.05, 0.06, ROOM.L, trim, x, 0.98, 0); }
  if (look.pick.wall === 'plywood' && !look.low) for (let z = -HL + 1.2; z < HL; z += 1.2) for (const x of [-HW + 0.012, HW - 0.012]) {
    const Wn = AT.WINDOW, spans = x < 0 && z > Wn.z0 - 0.1 && z < Wn.z1 + 0.1 ? [[0, Wn.y0], [Wn.y1, H]] : [[0, H]];   // not across the window
    for (const [y0, y1] of spans) b.box(0.02, y1 - y0, 0.03, C.plyDark, x, (y0 + y1) / 2, z);
  }
  for (const z of [-4.6, -1.5, 1.6, 4.7]) b.box(ROOM.W, 0.16, 0.14, C.woodDark, 0, H - 0.08, z);   // ceiling beams
}

function frontWall(b, s, look) {
  const W = WALL.W, Wn = AT.WINDOW, wz = (Wn.z0 + Wn.z1) / 2, ww = Wn.z1 - Wn.z0, wh = Wn.y1 - Wn.y0, wy = (Wn.y0 + Wn.y1) / 2, fc = look.pick.wall === 'plywood' ? C.woodDark : C.white;
  // The door: a plank leaf, a brass knob, a mat. The window: the painted view, a frame and a cross.
  b.box(0.06, DOOR.h, DOOR.w, look.tier >= 4 ? 0x2f6e4a : 0x5b3f2a, W + 0.03, DOOR.h / 2, DOOR.z);
  b.box(0.1, DOOR.h + 0.12, 0.1, fc, W + 0.05, DOOR.h / 2 + 0.06, DOOR.z - DOOR.w / 2 - 0.05); b.box(0.1, DOOR.h + 0.12, 0.1, fc, W + 0.05, DOOR.h / 2 + 0.06, DOOR.z + DOOR.w / 2 + 0.05);
  b.box(0.1, 0.1, DOOR.w + 0.3, fc, W + 0.05, DOOR.h + 0.07, DOOR.z);
  b.ball(0.05, 8, C.brass, W + 0.1, 1.0, DOOR.z + DOOR.w / 2 - 0.14);
  b.box(0.7, 0.02, 0.9, look.own.has('rope1') ? C.velvet : 0x6b5a3a, W + 0.5, 0.01, DOOR.z);
  s.quad('door', 0.8, 0.3, W + 0.07, 1.6, DOOR.z, Math.PI / 2);
  s.quad('view', ww, wh, W + 0.02, wy, wz, Math.PI / 2, 0, true);
  b.box(0.06, wh, 0.05, fc, W + 0.05, wy, wz); b.box(0.06, 0.05, ww, fc, W + 0.05, wy, wz);
  for (const y of [Wn.y0, Wn.y1]) b.box(0.1, 0.1, ww + 0.2, fc, W + 0.05, y, wz);
  for (const z of [Wn.z0, Wn.z1]) b.box(0.1, wh + 0.2, 0.1, fc, W + 0.05, wy, z);
  b.box(0.24, 0.05, ww + 0.3, fc, W + 0.12, Wn.y0 - 0.07, wz);
  // The notice board, between the door and the window.
  const B = AT.BOARD;
  b.box(0.05, B.h + 0.12, B.w + 0.12, C.woodDark, W + 0.025, B.y, B.z);
  s.quad('board', B.w, B.h, W + 0.056, B.y, B.z, Math.PI / 2);
  // Neon: a board of tubes over the window, and OPEN-ISH over the door.
  if (look.own.has('neon1')) { b.box(0.05, 0.56, 2.2, C.black, W + 0.03, 2.5, wz); s.quad('neon1', 2.1, 0.52, W + 0.06, 2.5, wz, Math.PI / 2, 0, true); }
  if (look.own.has('neon2')) { b.box(0.05, 0.42, 1.06, C.black, W + 0.03, 2.5, DOOR.z); s.quad('neon3', 1.0, 0.375, W + 0.06, 2.5, DOOR.z, Math.PI / 2, 0, true); }
  else if (!look.own.has('neon1')) { b.box(0.03, 0.5, 0.03, C.black, W + 0.03, 2.55, Wn.z1 + 0.35); b.ball(0.035, 6, C.rust, W + 0.04, 2.28, Wn.z1 + 0.35); }   // a wire, waiting
  // The light switch by the door.
  b.box(0.03, 0.14, 0.09, C.white, W + 0.02, 1.3, DOOR.z + 1.0);
}

function tv(b, s, look, at) {
  const t = levelOf(look.own, 'tv'), W = WALL.W, z = AT.TV.z;
  if (t === 0) {   // a small CRT on a milk crate, rabbit ears
    b.box(0.5, 0.46, 0.5, C.crate, W + 0.42, 0.23, z, 0.12);
    b.box(0.5, 0.44, 0.58, 0x4a4540, W + 0.42, 0.69, z, 0.12);
    b.box(0.02, 0.34, 0.44, C.screen, W + 0.675, 0.7, z + 0.02, 0.12);
    for (const k of [-1, 1]) b.cyl(0.008, 0.008, 0.5, 4, C.steel, W + 0.4, 1.12, z + k * 0.12, k * 0.45);
    at.tv = { w: 0.42, h: 0.32, x: W + 0.69, y: 0.7, z: z + 0.02, ry: Math.PI / 2 + 0.12 };
    return;
  }
  const w = t === 1 ? 1.5 : 3.3, h = t === 1 ? 0.85 : 1.86, y = t === 1 ? AT.TV.y : 1.55;
  b.box(0.07, h + 0.08, w + 0.08, C.black, W + 0.04, y, z);
  b.box(0.02, h, w, C.screen, W + 0.085, y, z);
  if (t === 2) { b.box(0.3, 0.06, 0.5, C.black, W + 0.2, 0.03, z - 1.2); b.box(0.3, 0.06, 0.5, C.black, W + 0.2, 0.03, z + 1.2); b.box(0.05, y - h / 2, 0.08, C.black, W + 0.1, (y - h / 2) / 2, z - 1.2); b.box(0.05, y - h / 2, 0.08, C.black, W + 0.1, (y - h / 2) / 2, z + 1.2); }
  at.tv = { w, h, x: W + 0.1, y, z, ry: Math.PI / 2 };
}

function seating(b, look) {
  const t = levelOf(look.own, 'seat'), T = AT.TABLE, seg = look.low ? 8 : 14;
  if (t >= 1) b.cyl(1.9, 1.9, 0.015, look.low ? 12 : 24, t === 2 ? C.velvet : tint(C.gold, 0.8), T.x, 0.008, T.z);   // a rug, no floor's colour
  if (t === 0) {   // a card table on three good legs, and whatever was lying around
    b.box(0.9, 0.04, 0.9, 0x4d6b52, T.x, 0.7, T.z, 0.08);
    for (const [dx, dz] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38]]) b.box(0.04, 0.7, 0.04, C.steelDark, T.x + dx, 0.35, T.z + dz);
    b.box(0.05, 0.72, 0.05, C.steelDark, T.x + 0.36, 0.35, T.z + 0.38, 0, 0.1, 0.12);
    b.box(0.42, 0.4, 0.42, C.crate, T.x - 0.95, 0.2, T.z, 0.2);                                   // a milk crate
    b.cyl(0.22, 0.18, 0.42, seg, C.white, T.x + 0.95, 0.21, T.z);                                 // the upturned bucket
    b.cyl(0.25, 0.25, 0.2, seg, C.black, T.x, 0.1, T.z - 0.95).cyl(0.23, 0.23, 0.2, seg, 0x35302c, T.x + 0.02, 0.3, T.z - 0.93);   // a tyre stack
    b.box(0.4, 0.42, 0.34, C.card, T.x, 0.21, T.z + 0.95, -0.15);                                 // a cardboard box
  } else if (t === 1) {   // a real table, four chairs, two of which match
    b.cyl(0.62, 0.62, 0.05, look.low ? 10 : 18, C.wood, T.x, 0.74, T.z); b.cyl(0.06, 0.2, 0.72, 8, C.woodDark, T.x, 0.36, T.z);
    const cols = [C.red, C.red, C.teal, C.gold];
    [[-0.95, 0, Math.PI / 2], [0.95, 0, -Math.PI / 2], [0, -0.95, 0], [0, 0.95, Math.PI]].forEach(([dx, dz, ry], i) => chair(b, T.x + dx, T.z + dz, ry, cols[i], i === 3));
  } else {   // leather club chairs and a low table with a cut-glass ashtray full of tees
    b.cyl(0.6, 0.6, 0.06, look.low ? 10 : 18, C.mahog, T.x, 0.5, T.z); b.cyl(0.1, 0.32, 0.47, 8, C.brass, T.x, 0.235, T.z);
    [[-0.95, 0, Math.PI / 2], [0.95, 0, -Math.PI / 2], [0, -0.95, 0], [0, 0.95, Math.PI]].forEach(([dx, dz, ry]) => club(b, T.x + dx, T.z + dz, ry));
  }
  if (!look.low) { b.cyl(0.05, 0.04, 0.11, 8, C.white, T.x + 0.18, (t === 2 ? 0.53 : t === 1 ? 0.765 : 0.72) + 0.055, T.z - 0.1); b.box(0.2, 0.012, 0.28, C.white, T.x - 0.15, (t === 2 ? 0.53 : t === 1 ? 0.765 : 0.72) + 0.008, T.z + 0.12, 0.4); }
  // The changing bench in front of the lockers.
  const Bn = AT.BENCH;
  b.box(0.36, 0.06, Bn.len, t === 2 ? C.mahog : C.wood, Bn.x, 0.45, Bn.z);
  for (const k of [-1, 1]) b.box(0.3, 0.42, 0.06, C.steelDark, Bn.x, 0.21, Bn.z + k * (Bn.len / 2 - 0.2));
}
function chair(b, x, z, ry, c, odd) {
  const s = Math.sin(ry), co = Math.cos(ry);
  b.box(0.42, 0.05, 0.42, c, x, 0.45, z, ry);
  b.box(0.42, odd ? 0.3 : 0.45, 0.05, c, x - s * 0.19, odd ? 0.68 : 0.72, z - co * 0.19, ry);
  for (const [dx, dz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) b.box(0.035, 0.45, 0.035, C.steelDark, x + dx * co + dz * s, 0.225, z - dx * s + dz * co, ry);
}
function club(b, x, z, ry) {
  const s = Math.sin(ry), co = Math.cos(ry), L = C.leather;
  b.box(0.72, 0.32, 0.7, L, x, 0.26, z, ry);
  b.box(0.72, 0.5, 0.16, L, x - s * 0.3, 0.62, z - co * 0.3, ry);
  for (const k of [-1, 1]) b.box(0.14, 0.26, 0.66, L, x + k * co * 0.33, 0.52, z - k * s * 0.33, ry);
  b.box(0.5, 0.08, 0.46, 0x7d4630, x + s * 0.04, 0.45, z + co * 0.04, ry);
}

function bathroom(b, s, look) {
  const St = AT.STALL, N = WALL.N, W = WALL.W, gold = look.own.has('toilet1'), pc = look.pick.wall === 'plywood' ? C.ply : C.stone;
  b.box(0.1, 2.2, N - St.z0, pc, St.x1, 1.1, (St.z0 + N) / 2);                                  // the side partition
  b.box(St.doorX0 - W, 2.2, 0.1, pc, (W + St.doorX0) / 2, 1.1, St.z0);                          // the front, either side of its door
  b.box(St.x1 - St.doorX1, 2.2, 0.1, pc, (St.doorX1 + St.x1) / 2, 1.1, St.z0);
  b.box(St.doorX1 - St.doorX0, 0.25, 0.1, pc, (St.doorX0 + St.doorX1) / 2, 2.075, St.z0);
  b.box(0.05, 1.6, 0.8, gold ? C.brass : 0x7a8f6a, St.doorX0 - 0.02, 1.0, St.z0 - 0.42, 0.25);   // the stall door, stuck open
  s.quad('bath', 0.62, 0.62, St.x1 + 0.056, 1.6, (St.z0 + N) / 2 - 0.25, Math.PI / 2);          // the sign, on the partition, facing the room
  // The throne.
  const T = AT.TOILET, c = gold ? C.brass : C.white, seg = look.low ? 8 : 14;
  b.cyl(0.2, 0.14, 0.38, seg, c, T.x, 0.19, T.z - 0.02); b.cyl(0.24, 0.2, 0.06, seg, gold ? 0xffe08a : 0xe9e4d8, T.x, 0.41, T.z - 0.02);
  b.box(0.46, 0.38, 0.18, c, T.x, 0.6, T.z + 0.3); b.box(0.5, 0.04, 0.22, gold ? 0xffe08a : 0xe9e4d8, T.x, 0.81, T.z + 0.3);
  b.box(0.08, 0.03, 0.03, C.steel, T.x - 0.26, 0.74, T.z + 0.26);
  if (gold && !look.low) { b.box(0.9, 0.012, 0.7, C.velvet, T.x, 0.006, T.z - 0.5); for (const k of [-1, 1]) b.cyl(0.02, 0.02, 0.9, 6, C.brass, T.x + k * 0.5, 0.45, T.z - 0.9).ball(0.04, 6, C.brass, T.x + k * 0.5, 0.92, T.z - 0.9); }
  else if (!gold) { b.cyl(0.06, 0.06, 0.12, 8, C.white, W + 0.12, 0.8, T.z, 0, 0, Math.PI / 2); b.cyl(0.03, 0.05, 0.5, 6, C.wood, T.x + 0.5, 0.25, N - 0.2, 0, 0, 0.15).cyl(0.1, 0.12, 0.08, 8, C.rust, T.x + 0.46, 0.04, N - 0.2); }   // one roll, one plunger
}

function kitchen(b, s, look, at) {
  const N = WALL.N, K = AT.COUNTER, kx = (K.x0 + K.x1) / 2, kw = K.x1 - K.x0, nice = look.pick.wall === 'panel' || look.pick.wall === 'gold';
  b.box(kw, 0.86, K.d, nice ? C.mahog : C.teal, kx, 0.43, N - K.d / 2); b.box(kw + 0.06, 0.05, K.d + 0.04, nice ? C.marble : C.stone, kx, 0.885, N - K.d / 2 - 0.02);
  b.box(0.5, 0.02, 0.36, C.steel, K.x0 + 0.45, 0.915, N - 0.3); b.cyl(0.015, 0.015, 0.22, 6, C.steel, K.x0 + 0.45, 1.02, N - 0.1);                 // the sink
  b.box(0.46, 0.28, 0.34, C.white, K.x0 + 1.15, 1.05, N - 0.24); b.box(0.3, 0.18, 0.02, C.screen, K.x0 + 1.1, 1.05, N - 0.415);                   // the microwave
  if (!look.low) { b.cyl(0.09, 0.11, 0.26, 8, C.black, K.x1 - 0.75, 1.04, N - 0.25); b.cyl(0.07, 0.07, 0.14, 8, C.glass, K.x1 - 0.75, 0.98, N - 0.38); }   // the coffee machine
  // The service bell: a base here; the dome is the stage's (it bounces).
  b.cyl(0.07, 0.08, 0.02, 10, C.black, AT.BELL.x, 0.92, AT.BELL.z);
  at.bell = { x: AT.BELL.x, y: 0.93, z: AT.BELL.z };
  // The fridge: the cabinet and its insides are here; the door is the stage's (it opens).
  const F = AT.FRIDGE, fancy = look.own.has('fridge1'), fw = fancy ? 0.95 : 0.6, fh = fancy ? 1.95 : 0.95, fd = 0.62, fc = fancy ? C.steel : 0xd9d2c0;
  const fz = N - fd / 2 - 0.02, y0 = fancy ? 0 : 0.5;
  if (!fancy) b.box(0.7, 0.5, 0.6, C.crate, F.x, 0.25, fz);                                       // the mini fridge sits on a crate
  b.box(fw, fh, 0.04, fc, F.x, y0 + fh / 2, fz + fd / 2 - 0.02); b.box(fw, 0.04, fd, fc, F.x, y0 + fh - 0.02, fz); b.box(fw, 0.04, fd, fc, F.x, y0 + 0.02, fz);
  for (const k of [-1, 1]) b.box(0.04, fh, fd, fc, F.x + k * (fw / 2 - 0.02), y0 + fh / 2, fz);
  b.box(fw - 0.1, fh - 0.1, 0.02, 0xf4fbff, F.x, y0 + fh / 2, fz + fd / 2 - 0.05, 0, 0, 0, true);                                               // the lit back
  for (let k = 1; k <= (fancy ? 3 : 1); k++) b.box(fw - 0.1, 0.02, fd - 0.12, C.glass, F.x, y0 + k * fh / (fancy ? 4 : 2), fz);
  if (fancy) { for (let i = 0; i < (look.low ? 4 : 9); i++) b.ball(0.055, 6, C.white, F.x - 0.3 + (i % 5) * 0.15, y0 + fh / 4 + 0.07 + Math.floor(i / 5) * fh / 4, fz - 0.05); }
  else { b.box(0.22, 0.12, 0.16, C.card, F.x - 0.08, y0 + 0.1, fz); b.ball(0.035, 6, C.white, F.x + 0.16, y0 + fh / 2 + 0.05, fz, false, 1, 1.25, 1); }   // Gary's lunch, one egg
  at.fridge = { x: F.x - fw / 2, y: y0, z: fz - fd / 2, w: fw, h: fh, c: fc, fancy };            // the hinge edge, at the front
  // The vending machine.
  const Vd = AT.VEND;
  b.box(1.0, 1.9, 0.7, C.red, Vd.x, 0.95, N - 0.37); b.box(0.9, 0.2, 0.06, C.black, Vd.x, 0.28, N - 0.73);
  s.quad('vend', 0.9, 1.5, Vd.x, 1.12, N - 0.724, Math.PI, 0, true);
  // A small lit gap in the baseboard, by the corner. Never named, never explained.
  b.box(0.02, 0.17, 0.15, 0x140d08, WALL.E - 0.045, AT.HOLE.y, AT.HOLE.z); b.box(0.015, 0.1, 0.1, 0xffc86a, WALL.E - 0.06, AT.HOLE.y - 0.02, AT.HOLE.z, 0, 0, 0, true);
}

// A locker's little things, on top of it. ids: history.js DECOR.
function decor(b, id, x, y, z, low) {
  if (id === 'star') b.add(new THREE.OctahedronGeometry(0.07), C.gold, x, y + 0.08, z, 0, 0.4, 0).box(0.06, 0.02, 0.06, C.woodDark, x, y + 0.01, z);
  else if (id === 'piggy') { b.ball(0.07, 8, 0xf2a0b0, x, y + 0.08, z, false, 1.3, 1, 1); if (!low) b.box(0.03, 0.04, 0.03, 0xf2a0b0, x, y + 0.02, z - 0.04).box(0.03, 0.04, 0.03, 0xf2a0b0, x, y + 0.02, z + 0.04); }
  else if (id === 'plaster') b.box(0.12, 0.07, 0.09, C.white, x, y + 0.035, z, 0.3).box(0.125, 0.02, 0.03, C.red, x, y + 0.05, z, 0.3);
  else if (id === 'duck') b.ball(0.055, 8, C.gold, x, y + 0.05, z, false, 1.2, 0.9, 1).ball(0.035, 6, C.gold, x - 0.05, y + 0.11, z).box(0.03, 0.012, 0.03, C.red, x - 0.09, y + 0.105, z);
  else if (id === 'fries') { b.box(0.08, 0.09, 0.05, C.red, x, y + 0.045, z, 0.2); if (!low) for (let i = 0; i < 4; i++) b.box(0.012, 0.07, 0.012, C.gold, x - 0.03 + i * 0.018, y + 0.11, z, 0, 0, (i - 1.5) * 0.12); }
  else if (id === 'sponge') b.box(0.12, 0.05, 0.08, C.gold, x, y + 0.025, z, 0.5).box(0.12, 0.015, 0.08, C.leaf, x, y + 0.057, z, 0.5);
  else if (id === 'mower') b.box(0.14, 0.06, 0.1, C.red, x, y + 0.05, z).box(0.06, 0.04, 0.08, C.black, x + 0.02, y + 0.1, z).cyl(0.025, 0.025, 0.12, 6, C.black, x - 0.04, y + 0.025, z, Math.PI / 2);
  else if (id === 'calendar') b.box(0.02, 0.14, 0.12, C.white, x, y + 0.07, z, 0, 0, 0.2).box(0.022, 0.035, 0.12, C.red, x - 0.012, y + 0.125, z, 0, 0, 0.2);
  else if (id === 'dart') b.ball(0.04, 8, C.white, x, y + 0.04, z).cyl(0.006, 0.006, 0.1, 4, C.red, x, y + 0.1, z);
  else if (id === 'flag') b.cyl(0.006, 0.006, 0.26, 4, C.white, x, y + 0.13, z).box(0.09, 0.06, 0.006, C.red, x + 0.045, y + 0.22, z).cyl(0.03, 0.03, 0.012, 8, C.leaf, x, y + 0.006, z);
}
function lockers(b, s, look, cards) {
  const L = AT.LOCKERS, Ex = WALL.E, x = Ex - L.d / 2;
  for (let i = 0; i < L.n; i++) {
    const z = lockerZ(i), card = cards?.[i], c = card?.color ? parseInt(card.color.slice(1), 16) : 0x7f8a8e;
    b.box(L.d, 1.95, L.w - 0.03, card ? C.steel : C.steelDark, x, 0.975, z);
    b.box(0.03, 1.9, L.w - 0.07, card ? c : 0x6f777a, Ex - L.d - 0.012, 0.975, z);                   // the door, in the Rat's colour
    if (card) s.quad(`locker${i}`, L.w - 0.17, (L.w - 0.17) * 448 / 176, Ex - L.d - 0.03, 1.12, z, -Math.PI / 2);
    b.box(0.03, 0.1, 0.03, C.black, Ex - L.d - 0.035, 0.38, z + L.w / 2 - 0.1);                      // the handle
    (card?.decor ?? []).slice(0, look.low ? 3 : 6).forEach((id, k) => decor(b, id, x - 0.12 + (k % 2) * 0.22, 1.95, z - 0.2 + Math.floor(k / 2) * 0.2, look.low));
    if (card?.hat) b.ball(0.13, look.low ? 6 : 10, C.gold, x + 0.08, 2.0, z, false, 1, 0.75, 1);       // the hard hat, on top at the back
  }
}

// A cabinet piece: local base at (x, y, z), about 0.25 m tall. shape: history.js MILESTONES.
function piece(b, shape, c, x, y, z, low) {
  const seg = low ? 6 : 10, base = () => b.box(0.14, 0.035, 0.14, C.woodDark, x, y + 0.0175, z);
  if (shape === 'cup') { base(); b.cyl(0.012, 0.012, 0.06, 6, C.brass, x, y + 0.065, z).cyl(0.07, 0.03, 0.1, seg, c, x, y + 0.145, z); if (!low) for (const k of [-1, 1]) b.box(0.012, 0.06, 0.012, C.brass, x, y + 0.15, z + k * 0.08); }
  else if (shape === 'plaque') { b.box(0.03, 0.2, 0.18, C.woodDark, x, y + 0.1, z, 0, 0, 0.12).box(0.012, 0.13, 0.13, c, x - 0.022, y + 0.105, z, 0, 0, 0.12); }
  else if (shape === 'statue') { base(); b.cyl(0.03, 0.04, 0.12, seg, c, x, y + 0.095, z).ball(0.035, seg, C.brass, x, y + 0.19, z); if (!low) b.box(0.016, 0.09, 0.016, c, x, y + 0.2, z + 0.05, 0, -0.3, 0); }
  else if (shape === 'ball') { base(); b.cyl(0.012, 0.03, 0.05, 6, C.brass, x, y + 0.06, z).ball(0.07, seg + 2, c, x, y + 0.15, z); }
  else if (shape === 'bag') { b.ball(0.085, seg, c, x, y + 0.08, z, false, 1, 0.95, 1).cyl(0.03, 0.045, 0.05, 6, c, x, y + 0.175, z).box(0.09, 0.012, 0.012, C.brass, x, y + 0.155, z); }
  else if (shape === 'mower') { b.box(0.2, 0.07, 0.14, c, x, y + 0.075, z).box(0.08, 0.05, 0.1, C.black, x + 0.03, y + 0.135, z); for (const k of [-1, 1]) b.cyl(0.035, 0.035, 0.02, 8, C.black, x - 0.06, y + 0.035, z + k * 0.08, Math.PI / 2).cyl(0.025, 0.025, 0.02, 8, C.black, x + 0.07, y + 0.025, z + k * 0.08, Math.PI / 2); }
  else if (shape === 'flag') { base(); b.cyl(0.008, 0.008, 0.24, 4, C.white, x, y + 0.155, z).box(0.012, 0.07, 0.11, c, x, y + 0.235, z + 0.055); }
  else if (shape === 'deed') { b.box(0.02, 0.2, 0.16, C.woodDark, x, y + 0.1, z, 0, 0, 0.12).box(0.01, 0.16, 0.12, C.cream, x - 0.018, y + 0.1, z, 0, 0, 0.12).cyl(0.022, 0.022, 0.012, 8, C.red, x - 0.03, y + 0.05, z + 0.03, 0, 0, Math.PI / 2 + 0.12); }
  else if (shape === 'duck') { b.ball(0.065, seg, c, x, y + 0.06, z, false, 1.2, 0.9, 1).ball(0.042, seg, c, x - 0.06, y + 0.13, z).box(0.035, 0.014, 0.035, C.red, x - 0.105, y + 0.125, z); }
  else if (shape === 'chest') { b.box(0.14, 0.09, 0.2, c, x, y + 0.045, z).cyl(0.07, 0.07, 0.2, seg, c, x, y + 0.09, z, Math.PI / 2).box(0.02, 0.05, 0.04, C.brass, x - 0.075, y + 0.085, z); }
  else if (shape === 'star') { base(); b.add(new THREE.OctahedronGeometry(0.08), c, x, y + 0.14, z, 0, 0.5, 0); }
  else if (shape === 'cone') { b.box(0.16, 0.015, 0.16, c, x, y + 0.0075, z).cyl(0.012, 0.065, 0.22, seg, c, x, y + 0.125, z).cyl(0.04, 0.05, 0.04, seg, C.white, x, y + 0.12, z); }
  else if (shape === 'tyre') { b.add(new THREE.TorusGeometry(0.075, 0.035, 6, low ? 8 : 12), c, x, y + 0.11, z, 0, Math.PI / 2, 0); b.box(0.06, 0.02, 0.14, C.woodDark, x, y + 0.01, z); }
  else if (shape === 'mud') { b.ball(0.07, seg, 0xe9e4d8, x, y + 0.07, z).ball(0.05, 6, c, x - 0.03, y + 0.09, z + 0.02, false, 1, 0.6, 1).ball(0.035, 6, c, x - 0.045, y + 0.05, z - 0.03, false, 1, 0.7, 1); }
}
export const cabinetSlot = i => {
  const Cb = AT.CABINET, per = 7, row = Math.floor(i / per), col = i % per;
  return { x: WALL.E - Cb.d / 2 - 0.02, y: 1.82 - row * 0.45, z: Cb.z0 + (col + 0.5) * (Cb.z1 - Cb.z0) / per, row, col };
};
function cabinet(b, s, look, items, badges) {
  const Cb = AT.CABINET, Ex = WALL.E, zc = (Cb.z0 + Cb.z1) / 2, len = Cb.z1 - Cb.z0, wood = look.pick.wall === 'panel' ? C.brass : C.woodDark;
  b.box(Cb.d, 0.42, len, wood, Ex - Cb.d / 2, 0.21, zc); b.box(Cb.d + 0.06, 0.06, len + 0.08, wood, Ex - Cb.d / 2 - 0.03, Cb.h + 0.03, zc);
  b.box(0.03, Cb.h - 0.42, len, 0x3a2f28, Ex - 0.015, 0.42 + (Cb.h - 0.42) / 2, zc);
  for (const z of [Cb.z0, Cb.z1]) b.box(Cb.d, Cb.h, 0.05, wood, Ex - Cb.d / 2, Cb.h / 2, z);
  const rows = Math.max(1, Math.min(4, Math.ceil((items.length || 1) / 7)));
  for (let r = 0; r < 4; r++) {
    const y = 1.82 - r * 0.45;
    b.box(Cb.d - 0.04, 0.03, len - 0.06, wood, Ex - Cb.d / 2, y - 0.015, zc);
    if (r < rows && items.length) s.quad(`shelf${r}`, len - 0.06, (len - 0.06) * 72 / 1280, Ex - Cb.d - 0.006, y - 0.11, zc, -Math.PI / 2);
  }
  items.slice(0, CABINET_SLOTS).forEach((it, i) => { const p = cabinetSlot(i); piece(b, it.shape, it.c, p.x, p.y, p.z, look.low); });
  // The end-of-day trophies the crew has won (trophyrules.js), along the top.
  badges.slice(0, 10).forEach((id, i) => { const t = TROPHIES[id]; if (t) piece(b, t.shape, t.c, Ex - Cb.d / 2, Cb.h + 0.06, Cb.z0 + 0.2 + i * (len - 0.4) / 9, look.low); });
}

function workbench(b, s, look) {
  const Wk = AT.WORK, Ex = WALL.E, zc = (Wk.z0 + Wk.z1) / 2, len = Wk.z1 - Wk.z0;
  b.box(Wk.d, 0.06, len, C.wood, Ex - Wk.d / 2, 0.9, zc);
  for (const z of [Wk.z0 + 0.08, Wk.z1 - 0.08]) for (const x of [Ex - 0.08, Ex - Wk.d + 0.08]) b.box(0.07, 0.87, 0.07, C.woodDark, x, 0.435, z);
  b.box(Wk.d - 0.1, 0.03, len - 0.2, C.woodDark, Ex - Wk.d / 2, 0.3, zc);
  b.box(0.03, 0.9, len, 0xc8b48a, Ex - 0.015, 1.55, zc);                                           // pegboard
  s.quad('floors', 0.68, 0.595, Ex - 0.035, 1.55, Wk.z0 + 0.5, -Math.PI / 2);
  s.quad('walls', 0.68, 0.595, Ex - 0.035, 1.55, Wk.z1 - 0.5, -Math.PI / 2);
  b.box(0.16, 0.2, 0.16, C.steel, Ex - 0.3, 1.03, zc + 0.05); b.cyl(0.07, 0.07, 0.16, 8, C.red, Ex - 0.35, 1.01, Wk.z0 + 0.25); b.cyl(0.07, 0.07, 0.16, 8, C.teal, Ex - 0.22, 1.01, Wk.z1 - 0.3);   // a vice and paint tins
  if (!look.low) { b.box(0.28, 0.2, 0.2, C.red, Ex - 0.35, 0.42, zc - 0.4); b.box(0.04, 0.02, 0.3, C.steel, Ex - 0.45, 0.94, zc - 0.35, 0.5); b.cyl(0.02, 0.02, 0.22, 6, C.gold, Ex - 0.4, 0.95, zc + 0.5, 0, 0.3, Math.PI / 2); }
}

function games(b, s, look, at) {
  const S = WALL.S, D = AT.DARTS, G = AT.GREEN;
  b.box(D.r * 2 + 0.12, D.r * 2 + 0.12, 0.04, C.woodDark, D.x, D.y, S + 0.03);
  s.quad('darts', D.r * 2, D.r * 2, D.x, D.y, S + 0.056, 0);
  b.box(0.9, 0.012, 0.06, C.white, D.x, 0.006, D.oche);                                             // the line you throw from
  b.cyl(0.16, 0.13, 0.26, 8, C.steelDark, D.x + 0.75, 0.13, S + 0.3); for (let i = 0; i < (look.low ? 2 : 5); i++) b.ball(0.045, 6, C.white, D.x + 0.72 + (i % 3) * 0.04, 0.27 + Math.floor(i / 3) * 0.05, S + 0.28 + (i % 2) * 0.05);
  s.quad('score', 0.9, 0.6, D.x - 1.25, 1.6, S + 0.03, 0);
  at.darts = { x: D.x, y: D.y, z: S + 0.075, r: D.r };
  // The putting green: a strip of turf on a board, a cup, a flag, a raised lip to stop a hot one.
  const gz = (G.z0 + G.z1) / 2, gw = G.x1 - G.x0, gd = G.z1 - G.z0;
  b.box(gw + 0.1, 0.05, gd + 0.1, C.woodDark, (G.x0 + G.x1) / 2, 0.025, gz);
  b.grid([G.x0, 0.052, G.z1], [gw, 0, 0], [0, 0, -gd], 8, 2, (i, j) => tint(i % 2 ? 0x4fa04c : 0x58ab54, 1));
  b.cyl(0.07, 0.07, 0.006, 12, C.black, G.cup, 0.056, gz); b.cyl(0.006, 0.006, 0.5, 4, C.white, G.cup, 0.3, gz + 0.02).box(0.14, 0.09, 0.006, C.red, G.cup + 0.07, 0.5, gz + 0.02);
  b.box(0.05, 0.08, gd + 0.1, C.woodDark, G.x1 + 0.03, 0.09, gz);
  b.box(0.3, 0.012, 0.2, C.black, G.tee, 0.058, gz);                                                // the mat you putt from
  // The power ruler beside the mat: the needle is the stage's; the gold band is the power that holes it.
  const R = { x0: G.tee - 0.35, len: 1.0, z: G.z1 + 0.16 }, p0 = (G.cup - G.tee) / PUTT.REACH, p1 = (G.cup - G.tee + PUTT.DROP) / PUTT.REACH;
  b.box(R.len, 0.03, 0.1, C.white, R.x0 + R.len / 2, 0.015, R.z); b.box((p1 - p0) * R.len, 0.032, 0.1, C.gold, R.x0 + (p0 + p1) / 2 * R.len, 0.016, R.z);
  at.green = { x0: G.tee, x1: G.x1, cup: G.cup, y: 0.052 + 0.0214, z: gz, ruler: R };
  // The photo wall.
  const P = AT.PHOTOS, pw = (P.x1 - P.x0) / 3;
  for (let i = 0; i < 6; i++) {
    const x = P.x0 + (i % 3 + 0.5) * pw, y = P.y + (i < 3 ? 0.36 : -0.36), tilt = (hash(i, 7) - 0.5) * 0.08;
    b.box(pw - 0.12, 0.62, 0.03, i % 2 ? C.woodDark : C.black, x, y, S + 0.02, 0, 0, tilt);
    s.quad(`photo${i}`, pw - 0.2, (pw - 0.2) * 208 / 256, x, y, S + 0.04, 0, 0, false);
  }
  s.quad('poster', 0.6, 0.8, WALL.W + 0.03, 1.55, -5.85, Math.PI / 2);
  s.quad('incident', 0.6, 0.8, WALL.E - 0.03, 1.65, 5.35, -Math.PI / 2);
  if (look.own.has('neon2')) { b.box(1.9, 0.5, 0.05, C.black, D.x + 0.15, 2.5, S + 0.03); s.quad('neon2', 1.8, 0.45, D.x + 0.15, 2.5, S + 0.06, 0, 0, true); }
}

// A cardboard sign on a stick: "FUTURE SITE OF SOMETHING NICE".
function site(b, s, x, z, ry) {
  b.box(0.04, 0.9, 0.04, C.wood, x, 0.45, z); b.box(0.74, 0.42, 0.02, C.card, x, 1.0, z, ry);
  s.quad('site', 0.7, 0.39, x + Math.sin(ry) * 0.012, 1.0, z + Math.cos(ry) * 0.012, ry);
}
function extras(b, s, look, at) {
  const own = look.own, seg = look.low ? 6 : 10;
  // The arcade cabinet, or the cardboard promise of one.
  const A = AT.ARCADE;
  if (own.has('arcade1')) {
    const sn = Math.sin(A.ry), cs = Math.cos(A.ry);
    b.box(0.75, 1.75, 0.75, 0x2b2f6b, A.x, 0.875, A.z, A.ry); b.box(0.78, 0.3, 0.8, C.gold, A.x, 1.9, A.z, A.ry);
    b.box(0.7, 0.08, 0.3, C.black, A.x + sn * 0.42, 0.95, A.z + cs * 0.42, A.ry, -0.2); b.ball(0.035, 6, C.red, A.x + sn * 0.45, 1.03, A.z + cs * 0.45);
    s.quad('arcade', 0.6, 0.76, A.x + sn * 0.381, 1.355, A.z + cs * 0.381, A.ry, 0, true);
  } else site(b, s, A.x + 0.2, A.z + 0.2, A.ry);
  // Plants: the dead fern is always there.
  const pl = levelOf(own, 'plants'), P = AT.PLANTS;
  const pot = (x, z, r = 0.16) => b.cyl(r, r * 0.75, r * 1.5, seg, C.pot, x, r * 0.75, z);
  pot(P[0].x, P[0].z); for (let i = 0; i < (look.low ? 3 : 6); i++) b.box(0.02, 0.4, 0.05, C.dead, P[0].x, 0.4, P[0].z, i * 1.05, 0, 0.55);
  if (pl >= 1) { pot(P[1].x, P[1].z, 0.2); b.ball(0.32, seg, C.leaf, P[1].x, 0.72, P[1].z, false, 1, 1.15, 1); b.ball(0.2, seg, C.leafDark, P[1].x - 0.12, 0.98, P[1].z + 0.1);
    b.cyl(0.1, 0.07, 0.12, seg, C.pot, AT.COUNTER.x1 - 0.2, 0.97, WALL.N - 0.2); b.ball(0.12, seg, C.leaf, AT.COUNTER.x1 - 0.2, 1.12, WALL.N - 0.2); }
  if (pl >= 2) {
    pot(P[2].x, P[2].z, 0.22); b.cyl(0.04, 0.06, 1.5, 6, 0x7a5a3a, P[2].x, 1.05, P[2].z);
    for (let i = 0; i < (look.low ? 5 : 9); i++) { const a = i * 0.72, lo = i % 2; b.box(0.62, 0.03, 0.24, lo ? C.leafDark : C.leaf, P[2].x + 0.27 * Math.cos(a), 1.84 - lo * 0.14, P[2].z - 0.27 * Math.sin(a), a, 0, lo ? -0.75 : -0.4); }
    for (const z of [AT.WINDOW.z0 - 0.45, AT.WINDOW.z1 + 0.45]) { b.cyl(0.006, 0.006, 0.5, 4, C.black, WALL.W + 0.3, ROOM.H - 0.25, z); b.cyl(0.13, 0.09, 0.14, seg, C.pot, WALL.W + 0.3, ROOM.H - 0.55, z); b.ball(0.2, seg, C.leaf, WALL.W + 0.3, ROOM.H - 0.5, z, false, 1, 0.7, 1); b.box(0.03, 0.5, 0.05, C.leafDark, WALL.W + 0.36, ROOM.H - 0.82, z + 0.06, 0, 0, 0.1); }
  }
  // Lights: a bare tube, then shaded lamps and string lights, then the chandelier.
  const lt = levelOf(own, 'lights');
  if (lt === 0) { b.box(0.12, 0.05, 1.3, C.steelDark, 0, H - 0.03, 0.4); b.box(0.05, 0.04, 1.2, C.tube, 0, H - 0.075, 0.4, 0, 0, 0, true); }
  else {
    for (const p of AT.LAMPS) {
      const chand = lt === 2 && p.z === 0;
      b.cyl(0.006, 0.006, chand ? 0.3 : 0.4, 4, C.black, p.x, H - (chand ? 0.15 : 0.2), p.z);
      if (chand) { b.cyl(0.5, 0.5, 0.03, look.low ? 10 : 16, C.brass, p.x, H - 0.3, p.z); const n = look.low ? 10 : 22; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = 0.2 + 0.28 * (i % 2); b.ball(0.055, 6, C.bulb, p.x + Math.cos(a) * r, H - 0.42 - 0.12 * (i % 3), p.z + Math.sin(a) * r, true); } }
      else { b.cyl(0.12, 0.3, 0.2, look.low ? 8 : 12, lt === 2 ? C.brass : C.red, p.x, H - 0.5, p.z); b.ball(0.07, 6, C.bulb, p.x, H - 0.58, p.z, true); }
    }
    const n = look.low ? 10 : 20;   // string lights along the north beam
    for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; b.box(0.05, 0.07, 0.05, [C.bulb, 0xffb36b, 0xfff4d6][i % 3], -HW + 0.3 + f * (ROOM.W - 0.6), H - 0.28 - 0.14 * Math.sin(Math.PI * ((f * 3) % 1)), 4.62, 0, 0, 0, true); }
  }
  // The velvet rope and the red carpet in from the door.
  if (own.has('rope1')) {
    const R = AT.ROPE; b.box(R.x1 - R.x0, 0.014, 1.2, C.velvet, (R.x0 + R.x1) / 2, 0.007, DOOR.z);
    for (const k of [-1, 1]) { for (const x of [R.x0 + 0.9, R.x1 - 0.1]) { b.cyl(0.025, 0.025, 0.95, 6, C.brass, x, 0.475, DOOR.z + k * 0.75); b.cyl(0.1, 0.12, 0.03, seg, C.brass, x, 0.015, DOOR.z + k * 0.75); b.ball(0.045, 6, C.brass, x, 0.97, DOOR.z + k * 0.75); }
      b.box(R.x1 - R.x0 - 1.0, 0.05, 0.05, C.velvet, (R.x0 + R.x1) / 2 + 0.4, 0.82, DOOR.z + k * 0.75); }
  } else site(b, s, AT.ROPE.sign.x, AT.ROPE.sign.z, -Math.PI / 2 + 0.3);   // facing whoever walks in
  // The aquarium: a cabinet, glass, gravel; the fish are the stage's.
  const T = AT.TANK;
  if (own.has('tank1')) {
    b.box(T.len, 0.7, T.d, C.mahog, T.x, 0.35, T.z); b.box(T.len, 0.06, T.d, C.black, T.x, 1.43, T.z); b.box(T.len - 0.04, 0.06, T.d - 0.04, 0xd9c79a, T.x, 0.73, T.z);
    b.box(T.len - 0.02, 0.64, 0.015, C.water, T.x, 1.08, T.z, 0, 0, 0, true); for (const k of [-1, 1]) b.box(0.03, 0.7, T.d, C.black, T.x + k * (T.len / 2 - 0.015), 1.05, T.z);
    if (!look.low) { b.box(0.03, 0.4, 0.04, C.leaf, T.x - 0.6, 0.95, T.z + 0.1, 0, 0, 0.1); b.box(0.03, 0.3, 0.04, C.leafDark, T.x + 0.5, 0.9, T.z - 0.1, 0, 0, -0.15); b.box(0.16, 0.12, 0.12, C.stone, T.x + 0.1, 0.82, T.z); }
    at.tank = { x: T.x, y: 1.08, z: T.z, len: T.len - 0.2, d: T.d - 0.2 };
  }
  // The solid gold bucket, on a pedestal, under glass (no glass: it is a game about budgets).
  const Gd = AT.GOLD;
  if (own.has('gold1')) { b.box(0.5, 0.9, 0.5, C.marble, Gd.x, 0.45, Gd.z); b.box(0.56, 0.05, 0.56, C.brass, Gd.x, 0.925, Gd.z); b.cyl(0.19, 0.14, 0.3, look.low ? 8 : 14, 0xffd24a, Gd.x, 1.1, Gd.z, 0, 0, 0, true); b.add(new THREE.TorusGeometry(0.17, 0.012, 4, look.low ? 6 : 10, Math.PI), C.brass, Gd.x, 1.25, Gd.z, 0, 0, 0); }
  else if (look.tier >= 4) site(b, s, Gd.x, Gd.z, 0.5);
}

// The whole room. look: rules.js lookOf; data: { cards (lockerCard per locker, or null), cabinet (history.js
// cabinetOf), badges (the won end-of-day trophy ids) }. -> { solid, signs, at, tris }
export function buildSet(look, data = {}) {
  const b = new Builder(), s = new Builder(), at = {};
  shell(b, look);
  frontWall(b, s, look);
  tv(b, s, look, at);
  seating(b, look);
  bathroom(b, s, look);
  kitchen(b, s, look, at);
  lockers(b, s, look, data.cards ?? []);
  cabinet(b, s, look, data.cabinet ?? [], data.badges ?? []);
  workbench(b, s, look);
  games(b, s, look, at);
  extras(b, s, look, at);
  const lamps = lampsOf(look);
  bake(b, lamps); bake(s, lamps, 0.46);
  const solid = b.build(), signs = s.build();
  return { solid, signs, at, tris: (solid.index.count + signs.index.count) / 3 };
}
