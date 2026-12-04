// Range Rat: Gary's Grotto, drawn (fb2-dive). Everything is built once, from the numbers in cave.js:
//   * the rock shell (floor, walls, roof with its dome) is ONE merged vertex-coloured mesh with the crystals' light baked into
//     its colours (no lights, no lightmaps);
//   * the crystals are ONE unlit mesh (fog off, so they read as beacons down the tunnel) plus ONE additive Points halo;
//   * a sign over the mouth, Gary's photograph, a sunken golf cart on the pond bed by the mouth, and the chest (closed/open).
// Per frame it does nothing but one opacity wobble (cave.tick) and only while you are under; the group is hidden from above.
// All materials are MeshBasicMaterial: cheap on the Xbox and on Low. `low` thins the crystals and drops the boulders.
import * as THREE from 'three';
import { CAVE, ceilingAt, inCave, chamberR } from './cave.js';
import { PD_POND } from './dive.js';

const TAU = Math.PI * 2;
const seeded = seed => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash2 = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// A tiny geometry accumulator: transforms primitives into one non-indexed, vertex-coloured buffer, shading each face by its
// normal (a baked "sun" from above) so a basic material still reads as solid.
class Acc {
  constructor() { this.pos = []; this.col = []; this.c = new THREE.Color(); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); }
  add(geo, hex, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], flat = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    this.e.set(r[0], r[1], r[2]); this.q.setFromEuler(this.e); this.v.set(p[0], p[1], p[2]); this.s.set(s[0], s[1], s[2]);
    this.m.compose(this.v, this.q, this.s); g.applyMatrix4(this.m); g.computeVertexNormals();
    const P = g.attributes.position.array, N = g.attributes.normal.array; this.c.set(hex);
    for (let i = 0; i < P.length; i += 3) {
      const k = flat * (0.55 + 0.45 * Math.max(0, N[i + 1] * 0.8 + N[i] * 0.3 + N[i + 2] * 0.2)) + (1 - flat);
      this.pos.push(P[i], P[i + 1], P[i + 2]); this.col.push(this.c.r * k, this.c.g * k, this.c.b * k);
    }
    g.dispose(); geo.dispose();
  }
  // a raw quad (4 corners, counter-clockwise seen from the front) with per-corner colours
  quad(a, b, c, d, ca, cb, cc, cd) {
    for (const [p, q] of [[a, ca], [b, cb], [c, cc], [a, ca], [c, cc], [d, cd]]) { this.pos.push(p[0], p[1], p[2]); this.col.push(q[0], q[1], q[2]); }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createCave(scene, { low = false, seed = 1987 } = {}) {
  const rand = seeded(seed), keep = [];
  const own = o => { keep.push(o); return o; };
  const group = new THREE.Group(); group.name = 'cave'; group.visible = false; scene.add(group);
  const C = CAVE, T = C.TUNNEL, FLOOR = C.FLOOR - 0.07;

  // ---- the crystals (positions first: the rock's colours are lit by them) ----------------------------------------------
  const PAL = [0x39f0d0, 0xff5fd0, 0xffc24a, 0x6aa8ff, 0x8dff6a];
  const clusters = [];   // { x, y, z, nx, ny, nz, col }
  const ring = (n, r0, r1) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rand() * 0.5, r = chamberR(a) * (r0 + (r1 - r0) * rand()); clusters.push({ x: C.CHAMBER.x + Math.cos(a) * C.CHAMBER.rx * r, z: C.CHAMBER.z + Math.sin(a) * C.CHAMBER.rz * r, kind: 'floor' }); } };
  ring(low ? 4 : 6, 0.86, 0.96);                                         // growing up from the floor along the rim
  for (let i = 0; i < (low ? 3 : 5); i++) { const a = rand() * TAU, r = 0.15 + 0.5 * rand(); clusters.push({ x: C.CHAMBER.x + Math.cos(a) * C.CHAMBER.rx * r, z: C.CHAMBER.z + Math.sin(a) * C.CHAMBER.rz * r, kind: 'roof' }); }   // hanging from the dome
  clusters.push({ x: T.x0 + 1.2, z: T.z + T.hw - 0.25, kind: 'floor' }, { x: T.x0 + 3.4, z: T.z - T.hw + 0.25, kind: 'roof' });   // down the tunnel: you see these from the mouth
  clusters.push({ x: C.CHEST.x - 0.9, z: C.CHEST.z + 1.5, kind: 'floor' }, { x: C.CHEST.x - 0.9, z: C.CHEST.z - 1.5, kind: 'floor' });   // a pair either side of the chest
  clusters.forEach((c, i) => { c.col = PAL[i % PAL.length]; c.y = c.kind === 'roof' ? ceilingAt(c.x, c.z) - 0.04 : FLOOR + 0.04; });
  const lights = clusters.map(c => ({ x: c.x, y: c.kind === 'roof' ? c.y - 0.6 : c.y + 0.6, z: c.z, c: new THREE.Color(c.col) }));
  const glowAt = (x, y, z, out) => {   // the baked light: a soft pool of each crystal's colour
    let r = 0, g = 0, b = 0;
    for (const L of lights) { const d2 = (x - L.x) ** 2 + (y - L.y) ** 2 + (z - L.z) ** 2, k = 1.0 / (1 + d2 * 0.8); r += L.c.r * k; g += L.c.g * k; b += L.c.b * k; }
    out[0] = r; out[1] = g; out[2] = b; return out;
  };

  // ---- the rock shell ------------------------------------------------------------------------------------------------------
  const CELL = 0.5, X0 = T.x0, Z0 = C.CHAMBER.z - C.CHAMBER.rz * 1.3, NX = Math.ceil((C.CHAMBER.x + C.CHAMBER.rx * 1.2 - X0) / CELL), NZ = Math.ceil(C.CHAMBER.rz * 2.6 / CELL);
  const inside = (i, k) => i >= 0 && k >= 0 && i < NX && k < NZ && inCave(X0 + (i + 0.5) * CELL, Z0 + (k + 0.5) * CELL);
  const jit = (i, k) => [(hash2(i, k) - 0.5) * 0.3, (hash2(k + 77, i) - 0.5) * 0.3];
  const corner = (i, k) => { const j = (i === 0 ? [0, jit(i, k)[1] * 0] : jit(i, k)); return [X0 + i * CELL + j[0], Z0 + k * CELL + j[1]]; };
  const shell = new Acc(), lit = [0, 0, 0], rock = new THREE.Color();
  const shade = (x, y, z, base, k) => {
    glowAt(x, y, z, lit); rock.setHex(base);
    const n = 0.8 + 0.4 * hash2(Math.round(x * 3), Math.round(z * 3) + Math.round(y * 5));
    return [Math.min(0.9, rock.r * n * k + lit[0] * 0.26), Math.min(0.9, rock.g * n * k + lit[1] * 0.26), Math.min(0.9, rock.b * n * k + lit[2] * 0.26)];
  };
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
    if (!inside(i, k)) continue;
    const c00 = corner(i, k), c10 = corner(i + 1, k), c11 = corner(i + 1, k + 1), c01 = corner(i, k + 1);
    const ys = c => ceilingAt(c[0], c[1]);
    const F = c => [c[0], FLOOR, c[1]], R = c => [c[0], ys(c), c[1]];
    // floor (faces up) and roof (faces down)
    shell.quad(F(c00), F(c01), F(c11), F(c10), shade(c00[0], FLOOR, c00[1], 0x35322a, 1), shade(c01[0], FLOOR, c01[1], 0x35322a, 1), shade(c11[0], FLOOR, c11[1], 0x35322a, 1), shade(c10[0], FLOOR, c10[1], 0x35322a, 1));
    shell.quad(R(c00), R(c10), R(c11), R(c01), shade(c00[0], ys(c00), c00[1], 0x1d2a36, 0.8), shade(c10[0], ys(c10), c10[1], 0x1d2a36, 0.8), shade(c11[0], ys(c11), c11[1], 0x1d2a36, 0.8), shade(c01[0], ys(c01), c01[1], 0x1d2a36, 0.8));
    // walls where the neighbour is rock (the west edge of the first column is the open mouth)
    const wall = (a, b, ok) => { if (!ok) return;
      shell.quad(F(a), F(b), R(b), R(a), shade(a[0], FLOOR, a[1], 0x2e3a3c, 1), shade(b[0], FLOOR, b[1], 0x2e3a3c, 1), shade(b[0], ys(b), b[1], 0x24323a, 1), shade(a[0], ys(a), a[1], 0x24323a, 1)); };
    wall(c00, c10, !inside(i, k - 1));   // -z side: faces +z (counter-clockwise from inside)
    wall(c11, c01, !inside(i, k + 1));   // +z side: faces -z
    wall(c01, c00, !inside(i - 1, k) && i > 0);   // -x side (not the mouth)
    wall(c10, c11, !inside(i + 1, k));   // +x side
  }
  // boulders and stalagmites along the rim (not on Low)
  const flatGeos = [];
  if (!low) for (let n = 0; n < 16; n++) {
    const a = rand() * TAU, r = chamberR(a) * (0.9 + rand() * 0.06), x = C.CHAMBER.x + Math.cos(a) * C.CHAMBER.rx * r, z = C.CHAMBER.z + Math.sin(a) * C.CHAMBER.rz * r;
    if (Math.hypot(x - C.CHEST.x, z - C.CHEST.z) < 1.8) continue;
    const s = 0.35 + rand() * 0.5;
    shell.add(new THREE.IcosahedronGeometry(1, 0), 0x3a4440, [x, FLOOR + s * 0.3, z], [rand() * 3, rand() * 3, rand() * 3], [s, s * 0.7, s * 0.9]);
    flatGeos.push(1);
  }
  if (!low) for (let n = 0; n < 7; n++) {   // stalactites off the dome
    const a = rand() * TAU, r = 0.2 + rand() * 0.7, x = C.CHAMBER.x + Math.cos(a) * C.CHAMBER.rx * r, z = C.CHAMBER.z + Math.sin(a) * C.CHAMBER.rz * r, h = 0.5 + rand() * 0.8;
    shell.add(new THREE.ConeGeometry(0.16 + rand() * 0.12, h, 5), 0x2c3944, [x, ceilingAt(x, z) - h / 2 + 0.05, z], [Math.PI, 0, 0]);
  }
  // the mouth's lintel: closes the wall above the roof where the pond's wall has a gap, so you never see through to the sky
  { const zA = T.z - T.hw - 0.1, zB = T.z + T.hw + 0.1, y0 = CAVE.CEIL, y1 = 0.2, x = PD_POND.x + PD_POND.r * Math.cos(Math.PI / 12) - 0.02, col = [0.17, 0.14, 0.1];
    shell.quad([x, y0, zA], [x, y0, zB], [x, y1, zB], [x, y1, zA], col, col, col, col);
    shell.quad([x, y0, zB], [x, y0, zA], [x, y1, zA], [x, y1, zB], col, col, col, col); }
  const rockMat = own(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const shellMesh = new THREE.Mesh(own(shell.build()), rockMat); group.add(shellMesh);

  // ---- crystals (unlit, fog off) and their halos ------------------------------------------------------------------------
  const cr = new Acc();
  for (const c of clusters) {
    const up = c.kind === 'roof' ? -1 : 1, n = low ? 2 : 3 + ((c.x * 7 | 0) & 1);
    for (let j = 0; j < n; j++) {
      const h = 0.4 + rand() * 0.75, w = 0.07 + rand() * 0.07, lean = (rand() - 0.5) * 0.7, ox = (rand() - 0.5) * 0.3, oz = (rand() - 0.5) * 0.3;
      cr.add(new THREE.ConeGeometry(w, h, 5), c.col, [c.x + ox, c.y + up * h / 2, c.z + oz], [up < 0 ? Math.PI + lean : lean, rand() * 3, (rand() - 0.5) * 0.5], [1, 1, 1], 0.85);
    }
  }
  const crystalMat = own(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  const crystals = new THREE.Mesh(own(cr.build()), crystalMat); group.add(crystals);

  const haloScale = { value: 400 };   // innerHeight / 2, set when you are under (see tick)
  const halo = (pts, size, opacity) => {
    const g = new THREE.BufferGeometry(), P = [], Cc = [], tc = new THREE.Color();
    for (const p of pts) { P.push(p.x, p.y, p.z); tc.setHex(p.col); Cc.push(tc.r, tc.g, tc.b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
    const tex = own(canvasTex(64, 64, (x, w, h) => { const gr = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }));
    // A soft additive sprite whose on-screen size is clamped (a crystal an arm's length away must not fill the screen).
    const m = own(new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, uSize: { value: size }, uOpacity: { value: opacity }, uScale: haloScale },
      vertexShader: 'attribute vec3 color; varying vec3 vC; uniform float uSize, uScale; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uSize * uScale / max(0.1, -mv.z), 6.0, 150.0); vC = color; }',
      fragmentShader: 'uniform sampler2D map; uniform float uOpacity; varying vec3 vC; void main(){ float a = texture2D(map, gl_PointCoord).a * uOpacity; gl_FragColor = vec4(vC, a); }',
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    const o = new THREE.Points(own(g), m); o.renderOrder = 3; return o;
  };
  const halos = halo(clusters.map(c => ({ x: c.x, y: c.y + (c.kind === 'roof' ? -0.45 : 0.45), z: c.z, col: c.col })), 2.6, 0.7);
  group.add(halos);

  // ---- the sign over the mouth, and Gary's photograph ----------------------------------------------------------------------
  const mouthX = PD_POND.x + PD_POND.r - 0.05;
  const signTex = own(canvasTex(256, 64, (x, w, h) => {
    x.fillStyle = '#4a3a22'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9a85a'; x.lineWidth = 3; x.strokeRect(3, 3, w - 6, h - 6);
    x.fillStyle = '#ffe9a8'; x.font = 'bold 27px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText("GARY'S GROTTO", w / 2, 33);
    x.fillStyle = '#c9a85a'; x.font = '15px system-ui, sans-serif'; x.fillText('STAFF ONLY. NOT A CAVE.', w / 2, 54);
  }));
  const sign = new THREE.Mesh(own(new THREE.PlaneGeometry(2.6, 0.65)), own(new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })));
  sign.position.set(mouthX - 0.3, CAVE.CEIL + 0.62, T.z); sign.rotation.y = -Math.PI / 2; group.add(sign);

  const photoTex = own(canvasTex(128, 96, (x, w, h) => {
    x.fillStyle = '#5a4630'; x.fillRect(0, 0, w, h); x.fillStyle = '#d9c79c'; x.fillRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#7fb0c8'; x.fillRect(10, 10, w - 20, 44);                                   // the sky
    x.fillStyle = '#6a9a55'; x.fillRect(10, 54, w - 20, 26);                                   // the grass
    x.fillStyle = '#3c3228'; x.fillRect(58, 36, 12, 28);                                       // a young Gary
    x.fillStyle = '#e8c9a0'; x.beginPath(); x.arc(64, 30, 8, 0, TAU); x.fill();
    x.fillStyle = '#222'; x.fillRect(57, 31, 14, 3);                                           // the moustache
    x.strokeStyle = '#2a8cc8'; x.lineWidth = 3; x.beginPath(); x.moveTo(56, 26); x.lineTo(72, 26); x.moveTo(72, 26); x.lineTo(78, 18); x.stroke();   // snorkel
    x.fillStyle = '#4a3a22'; x.font = 'bold 9px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('GARY, 1987', w / 2, 90);
  }));
  const photo = new THREE.Mesh(own(new THREE.PlaneGeometry(1.1, 0.83)), own(new THREE.MeshBasicMaterial({ map: photoTex, side: THREE.DoubleSide })));
  photo.position.set(CAVE.PHOTO.x, CAVE.FLOOR + 1.35, CAVE.PHOTO.z); photo.rotation.y = -Math.PI / 2; group.add(photo);

  // ---- the sunken golf cart by the mouth ---------------------------------------------------------------------------------------
  const cartAcc = new Acc(), cx = -6.4, cz = -81.6, cy = FLOOR + 0.02, tilt = 0.28;
  { const A = (g, col, p, r) => cartAcc.add(g, col, p, r ?? [0, 0, 0]);
    A(new THREE.BoxGeometry(1.15, 0.12, 2.3), 0x3f6b4a, [0, 0.3, 0]);                       // the floor
    A(new THREE.BoxGeometry(1.1, 0.5, 0.2), 0x3f6b4a, [0, 0.55, 1.15]);                     // the nose
    A(new THREE.BoxGeometry(1.0, 0.18, 0.55), 0xd8d2bc, [0, 0.52, -0.2]);                   // the seat
    A(new THREE.BoxGeometry(1.0, 0.45, 0.14), 0xd8d2bc, [0, 0.8, -0.5]);                    // its back
    A(new THREE.BoxGeometry(1.25, 0.06, 1.9), 0x2d4e38, [0, 1.62, 0.1]);                    // the roof
    for (const sx of [-0.55, 0.55]) for (const sz of [-0.75, 0.85]) A(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 5), 0x9aa09a, [sx, 0.95, sz]);   // its posts
    for (const sx of [-0.62, 0.62]) for (const sz of [-0.8, 0.8]) A(new THREE.CylinderGeometry(0.27, 0.27, 0.18, 10), 0x222a2a, [sx, 0.27, sz], [0, 0, Math.PI / 2]);   // the wheels
    A(new THREE.CylinderGeometry(0.16, 0.13, 0.9, 7), 0x2a3a6a, [0.0, 0.85, -0.95], [0.25, 0, 0]);   // the bag
    for (let i = 0; i < 4; i++) A(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4), 0xbdbdbd, [-0.08 + i * 0.055, 1.42, -1.04], [0.25, 0, (i - 1.5) * 0.12]);   // clubs
  }
  const cartGeo = cartAcc.build();
  const cart = new THREE.Mesh(own(cartGeo), own(new THREE.MeshBasicMaterial({ vertexColors: true })));
  cart.position.set(cx, cy, cz); cart.rotation.set(0.05, 0.9, tilt); group.add(cart);

  // ---- the chest ---------------------------------------------------------------------------------------------------------------
  const chestAcc = (open) => {
    const a = new Acc(), wood = 0x7a4b24, band = 0xd9a93a;
    a.add(new THREE.BoxGeometry(1.0, 0.42, 0.62), wood, [0, 0.21, 0]);
    for (const dx of [-0.34, 0.34]) a.add(new THREE.BoxGeometry(0.09, 0.44, 0.66), band, [dx, 0.21, 0]);
    if (!open) { a.add(new THREE.BoxGeometry(1.0, 0.18, 0.62), wood, [0, 0.51, 0]); for (const dx of [-0.34, 0.34]) a.add(new THREE.BoxGeometry(0.09, 0.2, 0.66), band, [dx, 0.51, 0]); a.add(new THREE.BoxGeometry(0.12, 0.14, 0.05), band, [0, 0.45, 0.33]); }
    else { a.add(new THREE.BoxGeometry(1.0, 0.1, 0.62), wood, [0, 0.9, -0.45], [-1.15, 0, 0]); a.add(new THREE.BoxGeometry(0.9, 0.04, 0.5), 0x2a1a0c, [0, 0.4, 0]); }
    return a.build();
  };
  const chestMat = own(new THREE.MeshBasicMaterial({ vertexColors: true }));
  const chestShut = new THREE.Mesh(own(chestAcc(false)), chestMat), chestOpen = new THREE.Mesh(own(chestAcc(true)), chestMat);
  for (const m of [chestShut, chestOpen]) { m.position.set(C.CHEST.x, FLOOR + 0.02, C.CHEST.z); m.rotation.y = -Math.PI / 2; group.add(m); }
  const chestHalo = halo([{ x: C.CHEST.x, y: FLOOR + 0.55, z: C.CHEST.z, col: 0xffd36a }], 2.2, 0.8);
  group.add(chestHalo);
  chestOpen.visible = false;

  // ---- the public API --------------------------------------------------------------------------------------------------------------
  let underNow = false, ready = false;
  // `on`: the pond is open (the cave exists); `under`: the eye is under water. Only then does the group draw.
  const apply = () => { group.visible = ready && underNow; };
  return {
    group,
    setUnder(u) { underNow = !!u; apply(); },
    setOpen(on) { ready = !!on; apply(); },
    // chest: true = it still holds today's pay; false = already opened this shift
    setChest(avail) { chestShut.visible = !!avail; chestHalo.visible = !!avail; chestOpen.visible = !avail; },
    tick(t) {
      if (!group.visible) return;
      if (typeof innerHeight === 'number') haloScale.value = innerHeight * 0.5;
      halos.material.uniforms.uOpacity.value = 0.62 + 0.14 * Math.sin(t * 1.6); chestHalo.material.uniforms.uOpacity.value = 0.7 + 0.2 * Math.sin(t * 2.7);
    },
    dispose() { scene.remove(group); for (const o of keep) o.dispose?.(); },
  };
}
