// Range Rat²: the set. A crawlspace under the cabin floor: packed dirt, a block foundation wall with a copper pipe and
// cobwebs, the floorboards overhead letting thin shafts of daylight through, and on the dirt a strip of mown green felt
// with a miniature driving range built from household objects (set.js has the pieces).
//   buildWorld({ low }) -> { group, update(look), tick(dt, t), setCheese(n), setIncident(days), peekEyes(k), setPower(k) }
//     update(look)     repaint what the crew's state changes (layout.js lookOf): signs, the mini cabin's tier, bunting
//     setCheese(n)     the scoreboard's cheese count (called a few times a minute at most)
//     setIncident(n)   DAYS SINCE LAST MOW-E INCIDENT
//     peekEyes(k)      0..1: the eyes in the even smaller mouse hole
//     setPower(k)      0..1: the string lights' brightness (they brown out while MOW-E is loose)
// Draw calls: the set, its glow, its print (one atlas), the live numbers, the light pools and shafts, the contact
// shadows; and the eyes only while they peek. Look-dependent dressing is folded in and out of the same meshes (kit.js
// showTag), so update(look) never adds a draw. Low drops the clutter, the stitching and some segments.
import * as THREE from 'three';
import { MINI, PAL } from './layout.js';
import { M, batch, showTag, glowTexture, GLOW_UV, box, cyl, plane, torus, ball, rbox, wob, hash, smooth } from './kit.js';
import { createAtlas, createDyn, atlasUv, PLAIN_UV } from './signs.js';
import { C, clubhouse, ballReturn, bank, bays, scoreboard, paperwork, fairway, miniCabin, dock, wallNotes, fairyLights, mushrooms, clutter, HOLE3_EYES } from './set.js';

const H = Math.PI / 2, WZ = -66, CEIL = 63, SILL = 40;
const TC = new THREE.Color(), TD = new THREE.Color();
const mix = (a, b, t) => TC.set(a).lerp(TD.set(b), t).getHex();
const scale = (a, k) => TC.set(a).multiplyScalar(k).getHex();
// The lamp: the set sits in a warm pool and the crawlspace falls away into the dark past it, up the wall too.
const lamp = (x, y, z) => {
  let k = 1.08 - 0.78 * smooth(0.5, 1.7, Math.hypot(x / 78, (z + 10) / 66));
  if (z < WZ + 4) k *= 0.8 - 0.5 * smooth(4, 46, y);
  else if (y > SILL) k *= 0.55;
  return Math.max(0.16, k);
};

export function buildWorld({ low = false } = {}) {
  const group = new THREE.Group(); group.name = 'ratsq-world';
  const main = batch(), glow = batch(), print = batch(), live = batch(), light = batch(), shade = batch();
  const flatQuad = (w, d, sx = 1, sz = 1) => plane(w, d, sx, sz).rotateX(-H);
  const k = {
    low, seg: (hi, lo) => (low ? lo : hi),
    part: (g, c, m, o) => main.add(g, c, m, o),
    lit: (g, c, m, o = {}) => glow.add(g, c, m, { vary: 0, ao: false, ...o }),
    quad: (id, w, h, m, o = {}) => print.add(o.geo ?? plane(w, h), 0xffffff, m, { vary: 0.025, ao: false, ...o, uv: o.uv ?? atlasUv(id) }),
    live: (uv, w, h, m) => live.add(plane(w, h), 0xffffff, m, { vary: 0, ao: false, uv }),
    pool: (x, z, w, d, c, ry = 0, o = {}) => light.add(flatQuad(w, d), c, M(x, 0.07, z, 0, ry, 0), { vary: 0, ao: false, uv: GLOW_UV.dot, ...o }),
    wallGlow: (x, y, w, h, c) => light.add(plane(w, h), c, M(x, y, WZ + 0.15), { vary: 0, ao: false, uv: GLOW_UV.dot }),
    blob: (x, z, w, d, ry = 0) => shade.add(flatQuad(w, d), 0x000000, M(x, 0.05, z, 0, ry, 0), { vary: 0, ao: false, uv: GLOW_UV.dot }),
  };

  // ---------------------------------------------------------------- the dirt: lumpy past the set, dark at the edges
  {
    const g = flatQuad(440, 300, low ? 24 : 40, low ? 16 : 28); g.translate(0, 0, -10);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x / 82, (z > WZ + 2 ? z / 70 : 0));
      p.setY(i, z < WZ ? 0 : smooth(1.25, 2.0, r) * (2.5 + 2.5 * wob(x * 0.09, 1, z * 0.09)));
    }
    g.computeVertexNormals();
    main.add(g, (x, y, z) => {
      let c = mix(PAL.dirt, PAL.dirtDark, 0.5 + 0.5 * wob(x * 0.27, 0, z * 0.27));
      c = mix(c, 0x8a6a48, 0.35 * Math.max(0, wob(z * 0.09 + 3, 0, x * 0.11)));
      if (hash(Math.round(x * 1.3), 0, Math.round(z * 1.3)) > 0.86) c = mix(c, 0xb89a76, 0.45);   // grit
      const F = MINI.FELT, edge = Math.max(F.x0 - x, x - F.x1, F.z0 - z, z - F.z1);
      return scale(c, 0.9 * (edge > 0 && edge < 2.2 ? 0.72 + 0.28 * edge / 2.2 : 1));
    }, null, { ao: false, vary: 0.1 });
  }
  // pebbles and crumbs in the dirt
  if (!low) for (let i = 0; i < 30; i++) {
    const a = hash(i, 1, 9) * Math.PI * 2, r = 70 + hash(i, 3, 2) * 50, x = Math.cos(a) * r * 1.05, z = Math.max(WZ + 3, Math.sin(a) * r * 0.8), s = 0.35 + hash(i, 6, 6) * 0.6;
    if (Math.abs(x) < 50 && z > MINI.FELT.z0 - 4) continue;
    main.add(new THREE.IcosahedronGeometry(s, 0), mix(0x9a8068, 0x6a5240, hash(i, 2, 2)), M(x, s * 0.35, z, hash(i, 1, 1) * 3, hash(i, 2, 1) * 3, 0, 1, 0.6, 1), { vary: 0.1 });
  }

  // ---------------------------------------------------------------- the felt: mown stripes along z, a stitched hem
  {
    const F = MINI.FELT, bands = 7, bw = (F.x1 - F.x0) / bands, fd = F.z1 - F.z0, cz = (F.z0 + F.z1) / 2;
    for (let i = 0; i < bands; i++) {
      const base = i % 2 ? PAL.feltDark : PAL.felt;
      main.add(flatQuad(bw, fd, 2, low ? 8 : 20), (x, y, z) => scale(base, 0.94 + 0.08 * smooth(F.z0, F.z1, z)), M(F.x0 + (i + 0.5) * bw, 0.03, cz), { ao: false, vary: 0.06 });
    }
    const hem = 0.9, hc = scale(PAL.feltDark, 0.78);
    for (const [x, z, w, d] of [[0, F.z0 + hem / 2, F.x1 - F.x0, hem], [0, F.z1 - hem / 2, F.x1 - F.x0, hem], [F.x0 + hem / 2, cz, hem, fd], [F.x1 - hem / 2, cz, hem, fd]])
      main.add(flatQuad(w, d), hc, M(x + (w < 2 ? 0 : (F.x0 + F.x1) / 2), 0.034, z), { ao: false, vary: 0.05 });
    if (!low) {
      const step = 1.7, ins = hem + 0.35;
      for (let x = F.x0 + ins; x <= F.x1 - ins; x += step) for (const z of [F.z0 + ins, F.z1 - ins]) main.add(flatQuad(0.9, 0.14), 0xf3e6bf, M(x, 0.038, z), { ao: false, vary: 0.03 });
      for (let z = F.z0 + ins + step; z <= F.z1 - ins - step; z += step) for (const x of [F.x0 + ins, F.x1 - ins]) main.add(flatQuad(0.14, 0.9), 0xf3e6bf, M(x, 0.038, z), { ao: false, vary: 0.03 });
    }
  }

  // ---------------------------------------------------------------- the foundation wall, the sill, the floor above
  {
    main.add(plane(440, SILL), 0x64554a, M(0, SILL / 2, WZ - 0.5), { ao: false });
    for (let row = 0; row < 2; row++) for (let x = -220 + (row ? 20 : 0); x < 220; x += 40) {
      const g = low ? box(39, 19, 6) : rbox(39, 19, 6, 0.9, 1);
      main.add(g, mix(0x7c6c5c, 0x6a5b4e, hash(x, row, 4)), M(x, 10 + row * 20, WZ - 3), { vary: 0.1, ao: false });
    }
    const grain = c => (x, y, z) => scale(c, 0.9 + 0.1 * Math.sin(y * 3.1 + z * 2.3 + Math.sin(x * 0.05) * 4));
    main.add(box(440, 3.5, 13, low ? 12 : 30, 2, 1), grain(0x8a6440), M(0, SILL + 1.75, WZ - 4), { ao: false });
    main.add(box(440, CEIL - SILL - 3.5, 4, low ? 12 : 30, 3, 1), grain(0x6e4e32), M(0, (CEIL + SILL + 3.5) / 2, WZ - 8), { ao: false });
    // overhead: boards and joists face down only, so from above (the usual view) they are culled and cost nothing
    for (let z = WZ - 8, i = 0; z < 110; z += 10.2, i++) main.add(plane(440, 9.5).rotateX(H), scale(0x5e432b, 0.85 + 0.3 * hash(i, 3, 3)), M(0, CEIL, z + 4.75), { ao: false });
    glow.add(plane(440, 180).rotateX(H), 0xfff0c8, M(0, CEIL + 0.6, 20), { vary: 0, ao: false });
    for (let x = -200; x <= 200; x += 40) main.add(plane(4.5, 180).rotateX(H), 0x7a5636, M(x, SILL + 3.5, WZ + 82), { ao: false });
    // the copper pipe, its brackets, a red valve, and the drop to the ground
    const pz = WZ + 2.2, py = 30;
    main.add(cyl(1.1, 1.1, 300, 10, false, low ? 4 : 10), (x, y, z) => scale(mix(0xd8844a, 0x9a5226, 0.5 + 0.5 * wob(x * 0.2, y, z)), 0.85 + 0.25 * smooth(-0.6, 1, (y - py) / 1.1)), M(-68, py, pz, 0, 0, H), { ao: false, vary: 0.02 });
    main.add(torus(3, 1.1, 8, 8, H), 0xc8743a, M(82, py - 3, pz, 0, 0, 0), { ao: false });
    main.add(cyl(1.1, 1.1, py - 3, 10), 0xb8683a, M(85, (py - 3) / 2, pz), { ao: false });
    for (let x = -170; x < 82; x += 42) main.add(box(0.8, 3, 2.4), C.steel, M(x, py, pz - 0.5), { ao: false });
    const vx = 30;
    main.add(cyl(0.35, 0.35, 2.4, 6), C.steel, M(vx, py, pz + 1.6, H), { ao: false });
    main.add(torus(1.5, 0.24, 5, 14), PAL.red, M(vx, py, pz + 2.8), { ao: false });
    for (let i = 0; i < 4; i++) main.add(box(2.8, 0.25, 0.25), PAL.red, M(vx, py, pz + 2.8, 0, 0, i * Math.PI / 4 + 0.4), { ao: false });
    // cobwebs where the sill meets the wall, and their spider
    for (const [cx, span] of [[-74, 10], [64, 8]]) {
      const cy = SILL, cz = WZ + 0.6, n = 9, rads = [];
      for (let i = 0; i < n; i++) rads.push(Math.PI + 0.12 + i * (Math.PI - 0.24) / (n - 1));
      const strand = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0); light.add(plane(L, 0.08), 0x302e2a, M((x0 + x1) / 2, (y0 + y1) / 2, cz, 0, 0, Math.atan2(y1 - y0, x1 - x0)), { vary: 0, ao: false, uv: GLOW_UV.solid }); };
      for (const a of rads) strand(cx, cy, cx + Math.cos(a) * span, cy + Math.sin(a) * span * 0.9);
      for (let r = 2; r <= span; r += 2.2) for (let i = 0; i < n - 1; i++) { const a = rads[i], b = rads[i + 1], s = r * (0.9 + 0.1 * hash(r, i, 1)); strand(cx + Math.cos(a) * s, cy + Math.sin(a) * s * 0.9, cx + Math.cos(b) * s, cy + Math.sin(b) * s * 0.9); }
    }
    light.add(plane(0.06, 9), 0x302e2a, M(64, SILL - 9.5, WZ + 0.7), { vary: 0, ao: false, uv: GLOW_UV.solid });
    main.add(ball(0.55, 6, 5), PAL.black, M(64, SILL - 14.2, WZ + 0.9), { ao: false });
    main.add(ball(0.75, 6, 5), PAL.black, M(64, SILL - 15.2, WZ + 0.9), { ao: false });
    for (let i = 0; i < 8; i++) main.add(box(1.4, 0.1, 0.1), PAL.black, M(64 + (i < 4 ? -0.6 : 0.6), SILL - 14.4 + (i % 4) * 0.3 - 0.4, WZ + 0.9, 0, 0, (i < 4 ? 1 : -1) * (0.5 - (i % 4) * 0.3)), { ao: false });
  }

  // ---------------------------------------------------------------- daylight through the floorboards
  {
    const shafts = low ? [[-12, -16, 7], [50, 36, 5]] : [[-12, -16, 7], [24, 10, 5], [50, 36, 5], [-36, 38, 6]];
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
    for (const [x, z, w] of shafts) {
      const a = new THREE.Vector3(x - 9, CEIL, z - 4), b = new THREE.Vector3(x, 0, z), len = a.distanceTo(b);
      Y.subVectors(a, b).normalize(); X.crossVectors(Y, up).normalize(); Z.crossVectors(X, Y);
      for (const [bx, bz] of [[X, Z], [Z, X.clone().negate()]]) {
        const m = new THREE.Matrix4().makeBasis(bx, Y, bz).setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
        light.add(plane(w, len), 0x24221c, m, { vary: 0, ao: false, uv: GLOW_UV.beam });
      }
      k.pool(x + 0.6, z + 0.3, w * 2.2, w * 1.6, 0x4a4636, 0.2);
    }
    // the centre of the set sits in a warm pool, like a diorama under a lamp
    k.pool(4, 2, 150, 120, 0x22170a); k.pool(-30, -40, 60, 40, 0x24180a); k.pool(26, -36, 50, 30, 0x1e1408);
  }

  // ---------------------------------------------------------------- the range
  clubhouse(k); ballReturn(k); bank(k); bays(k); scoreboard(k); paperwork(k); fairway(k); miniCabin(k); dock(k);
  wallNotes(k, WZ); fairyLights(k); mushrooms(k);
  if (!low) clutter(k);
  // the telescope's cork stands at MINI.SCOPE (props.js): its shadow and the knot hole's daylight are ours
  k.blob(MINI.SCOPE.x, MINI.SCOPE.z, 5, 5);

  // ---------------------------------------------------------------- the meshes
  const glowTex = glowTexture(), atlas = createAtlas(), dyn = createDyn();
  const mats = {
    main: new THREE.MeshLambertMaterial({ vertexColors: true }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    print: new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas.texture }),
    live: new THREE.MeshBasicMaterial({ map: dyn.texture }),
    light: new THREE.MeshBasicMaterial({ vertexColors: true, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false }),
    shade: new THREE.MeshBasicMaterial({ vertexColors: true, map: glowTex, transparent: true, depthWrite: false, opacity: 0.5 }),
  };
  const mesh = (b, mat, name, o = {}) => { const m = new THREE.Mesh(b.build(o), mat); m.name = 'ratsq-' + name; m.matrixAutoUpdate = false; group.add(m); return m; };
  const meshes = {
    main: mesh(main, mats.main, 'set', { light: lamp }), glow: mesh(glow, mats.glow, 'glow', { ao: null }), print: mesh(print, mats.print, 'print', { uv: PLAIN_UV, light: lamp }),
    live: mesh(live, mats.live, 'live', { uv: [0, 0] }), shade: mesh(shade, mats.shade, 'shade', { uv: [0, 0], ao: null }), light: mesh(light, mats.light, 'light', { uv: [0, 0], ao: null }),
  };
  meshes.shade.renderOrder = 1; meshes.light.renderOrder = 2;

  // the eyes in the even smaller hole: two pale glints and their pupils, shown only while they peek
  const eyeB = batch();
  for (const s of [-1, 1]) { eyeB.add(ball(0.17, 7, 5), 0xfff3c0, M(0, 0, s * 0.27, 0, 0, 0, 0.6, 1, 1), { vary: 0, ao: false }); eyeB.add(ball(0.08, 5, 3), 0x120b06, M(0.08, 0.02, s * 0.27), { vary: 0, ao: false }); }
  const eyes = new THREE.Mesh(eyeB.build({ ao: null }), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0 }));
  eyes.name = 'ratsq-eyes'; eyes.position.set(...HOLE3_EYES); eyes.visible = false; eyes.renderOrder = 3; group.add(eyes);

  const TAGS = { c0: L => L.cabin === 0, c1: L => L.cabin >= 1, c1only: L => L.cabin === 1, c2: L => L.cabin >= 2, c3: L => L.cabin >= 3, c4: L => L.cabin >= 4, flowers: L => L.flowers, bunting: L => L.bunting };
  let power = 1, calm = false;
  const glowBase = mats.glow.color.clone(), lightBase = mats.light.color.clone();
  const lightUp = k2 => { mats.glow.color.copy(glowBase).multiplyScalar(0.3 + 0.7 * k2); mats.light.color.copy(lightBase).multiplyScalar(0.45 + 0.55 * k2); };

  return {
    group,
    update(look) {
      calm = !!look.calm;
      atlas.paint(look);
      for (const m of Object.values(meshes)) for (const [tag, on] of Object.entries(TAGS)) showTag(m.geometry, tag, on(look));
    },
    tick(dt, t) {
      if (calm) return;
      lightUp(power * (0.95 + 0.05 * Math.sin(t * 5.3) * Math.sin(t * 2.1 + 1)));
    },
    setCheese: n => dyn.setCheese(n),
    setIncident: n => dyn.setIncident(n),
    peekEyes(kk) { const v = Math.max(0, Math.min(1, kk)); eyes.visible = v > 0.01; eyes.scale.set(1, 0.15 + 0.85 * v, 1); eyes.material.opacity = v; },
    setPower(kk) { power = Math.max(0, Math.min(1, kk)); lightUp(power); },
  };
}
