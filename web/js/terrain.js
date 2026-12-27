// Range Rat: Dimple Creek, the view half (council round 3, section 3). Draws MAP from map.js and nothing else:
// the creek ribbon (dry gravel at the Muni, animated water from the Club), the Plank, the Cart Bridge with
// rails, the Stones, Dimples Rock in its necktie, the Old Tractor, three 6 m flags on ground discs, the Grate,
// the drained pond's CLOSED dressing and its sign. Everything is merged or instanced: about a dozen draw calls.
//
//   const terrain = createTerrain({ scene });         // THREE is imported from 'three' like scenery.js does
//   terrain.setVenue(crew.venue);                     // dry gravel at 0, running water from 1
//   terrain.tick(dt, now / 1000);                     // once per frame (current, flag flutter)
//   terrain.landmarkLabels()                          // [{ id, name, x, y, z }] for CCTV labels and beacons
//
// No top-level side effects: everything is built inside createTerrain().
import * as THREE_NS from 'three';
import { SIGN_BY_ID, yawOf, tagSign } from './signs.js';
import { LOW_WATER } from './lookrules.js';
import { MAP, creekPoint, creekLength, creekProject, inPondArea } from './map.js';
import { CREEK_DIVE } from './dive.js';
import { crossingMarkers, MARKER, MOWER_SHED_BOX, caveMarkers } from './wayfinding.js';   // map review R2, R3, R11: baked into the bridges, the props and the wet rails
import * as TEX from './textures.js';   // the shared textures (preloaded behind the title card)
import { mergeParts } from './boxmerge.js';
import { TARGET, poleParts, pennantGeometry, buildBullseyes } from './targetkit.js';
import { buildCreekDressing } from './creekkit.js';
import { fieldParts } from './fieldkit.js';
import { standParts, twoFaces, paintPond, FACE_OFFSET } from './signkit.js';

const TAU = Math.PI * 2;
const seeded = seed => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export function createTerrain({ scene, THREE = THREE_NS, low = false } = {}) {
  const rnd = seeded(1962);
  const R = (a, b) => a + (b - a) * rnd();
  const { HW } = MAP.CREEK;
  const root = new THREE.Group();
  root.name = 'terrain';
  const dry = new THREE.Group(); dry.name = 'terrain-dry';     // the Muni: gravel, the mud flat, the sign
  const wet = new THREE.Group(); wet.name = 'terrain-wet';     // the Club and up: the water is on
  // The closed pond (mud flat, CLOSED tape, sign) is its own group: the creek runs from the Club's first day, but the pond
  // fills on Club day 2 (clubdays.js). Hidden with `dry`, the pond was bare grass for that day.
  const pondDry = new THREE.Group(); pondDry.name = 'pond-closed';
  root.add(dry, wet, pondDry);
  scene?.add(root);
  let venue = 0;

  const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
  const decal = f => ({ polygonOffset: true, polygonOffsetFactor: -Math.min(f, 2), polygonOffsetUnits: -f });
  const flatCircle = (r, seg = 24) => new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2);

  // ---- Bake: many primitives -> one vertex-coloured, flat-shaded mesh --------------------------------------
  class Bake {
    constructor() { this.pos = []; this.nor = []; this.col = []; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color(); }
    add(geo, hex, p, r, s, base) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      this.e.set(r?.[0] || 0, r?.[1] || 0, r?.[2] || 0); this.q.setFromEuler(this.e);
      this.v.set(p?.[0] || 0, p?.[1] || 0, p?.[2] || 0); this.s.set(s?.[0] ?? 1, s?.[1] ?? 1, s?.[2] ?? 1);
      this.m.compose(this.v, this.q, this.s);
      if (base) this.m.premultiply(base);
      g.applyMatrix4(this.m);
      this.c.set(hex);
      const P = g.attributes.position.array, N = g.attributes.normal.array;
      for (let i = 0; i < P.length; i++) { this.pos.push(P[i]); this.nor.push(N[i]); }
      for (let i = 0; i < P.length / 3; i++) this.col.push(this.c.r, this.c.g, this.c.b);
      g.dispose();
      return this;
    }
    box(w, h, d, hex, p, r, base) { return this.add(new THREE.BoxGeometry(w, h, d), hex, p, r, null, base); }
    cyl(rt, rb, h, seg, hex, p, r, base) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), hex, p, r, null, base); }
    build(extra) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...extra }));
      m.frustumCulled = false;
      return m;
    }
  }
  const frame = (x, z, yaw) => new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));

  // ---- the creek ribbon -------------------------------------------------------------------------------------
  // A strip along a branch's centreline, offset by hw each side. Tangents are averaged at the joints so it bends
  // without gaps; uv.v runs with distance (4 m a repeat) for the flowing-water texture.
  // `strips` cuts it into bands side by side: [left, right] edges as shares of hw, coloured by colorFn's last argument.
  function ribbon(hw, y, colorFn, strips = [[1, -1]], sway = 0) {
    const pos = [], uv = [], col = [], idx = [];
    for (const branch of ['in', 'out']) {
      const len = creekLength(branch), base = pos.length / 3;
      const ss = new Set([0, len]);
      for (let s = 2; s < len; s += 2) ss.add(+s.toFixed(3));
      const pts = branch === 'in' ? MAP.CREEK.IN : MAP.CREEK.OUT;
      let acc = 0;
      for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); ss.add(+acc.toFixed(3)); }   // exact joints
      const list = [...ss].sort((a, b) => a - b).filter((s, i, arr) => i === 0 || s - arr[i - 1] > 0.05);
      list.forEach((s, k) => {
        const p = creekPoint(branch, s), a = creekPoint(branch, s - 0.02), b = creekPoint(branch, s + 0.02);
        let tx = a.dx + b.dx, tz = a.dz + b.dz; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const nx = -tz, nz = tx, miter = 1 / Math.max(0.55, Math.abs(nx * -p.dz + nz * p.dx));
        const w = hw * Math.min(1.6, miter);
        strips.forEach((edges, j) => {
          const c = colorFn(s, k, branch, j);
          for (const e of edges) { const o = w * (Math.abs(e) < 1 ? e + sway * Math.sin(s * 0.7) : e); pos.push(p.x + nx * o, y, p.z + nz * o); uv.push((1 - e) / 2, s / 4); col.push(c.r, c.g, c.b); }
          if (k > 0) { const i1 = base + (k * strips.length + j) * 2, i0 = i1 - strips.length * 2; idx.push(i0, i1, i0 + 1, i0 + 1, i1, i1 + 1); }
        });
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // winding: make sure the face normal points up
    if (g.attributes.normal.array[1] < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
    return g;
  }
  const tint = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

  // banks: a dirt verge, wetter and darker once the water is on
  const bankMat = TEX.mat('dirt', 0x9c8e6c, { world: 1.2, mode: 'top', vertexColors: true, ...decal(2) });
  const bank = new THREE.Mesh(ribbon(HW + 1.1, 0.02, (s, k) => tint(0xffffff, 0.92 + 0.08 * ((k * 7) % 3) / 2)), bankMat);
  bank.name = 'creek-bank'; bank.frustumCulled = false;
  root.add(bank);
  root.add(buildCreekDressing(low));   // stones on the banks, reeds, the foot plank's boards: one mesh (creekkit.js)

  // the dry bed: flat sand, with a few chunky stones lying in it
  {
    const parts = [{ g: ribbon(HW, 0.03, (s, k, b, j) => tint(j === 1 ? 0xcfae74 : 0xe8d29c, 0.96 + 0.04 * (((k * 5) % 4) / 3)), [[1, 0.45], [0.45, -0.4], [-0.4, -1]], 0.18) }];
    const hues = [0xdccfb6, 0xc4b698, 0xa9a08c, 0xe9dfc9, 0x9a917f];
    for (const branch of ['in', 'out']) {
      const len = creekLength(branch);
      for (let i = 0; i < 70; i++) {
        const s = R(0, len), p = creekPoint(branch, s), off = R(-1, 1) * (HW - 0.2);
        const x = p.x - p.dz * off, z = p.z + p.dx * off;
        if (inPondArea(x, z, 0.8)) continue;
        const r = R(0.07, 0.22), color = hues[(rnd() * hues.length) | 0], rx = R(0, 3) * 0.1, ry = R(0, TAU), rz = R(0, 3) * 0.1, wide = R(0.8, 1.3);
        // Every stone still draws its numbers, so the seeded scenery after this keeps its places.
        if (i % 3 === 0) parts.push({ g: new THREE.IcosahedronGeometry(1, 0).scale(r + 0.14, 0.05 + r * 0.45, (r + 0.14) * wide), color, x, y: 0.05, z, rx, ry, rz });
      }
    }
    const bed = new THREE.Mesh(mergeParts(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...decal(3) }));
    bed.name = 'creek-bed'; bed.frustumCulled = false; dry.add(bed);
  }

  // the running water: a streaky texture scrolled along the flow at the creek's own DRIFT speed
  let flowTex = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#4dbbd2'; g.fillRect(0, 0, 64, 128);
    const r2 = seeded(77);
    for (let i = 0; i < 26; i++) {
      const x = r2() * 64, y = r2() * 128, h = 10 + r2() * 26;
      g.fillStyle = `rgba(255,255,255,${0.18 + r2() * 0.22})`;
      g.fillRect(x, y, 2 + r2() * 3, h);
      g.fillRect(x, y - 128, 2 + r2() * 3, h);   // wraps cleanly
    }
    flowTex = new THREE.CanvasTexture(c);
    flowTex.wrapS = flowTex.wrapT = THREE.RepeatWrapping;
    flowTex.colorSpace = THREE.SRGBColorSpace;
  }
  // Owner: the river was brown on Low. There it is unlit (Basic) so no light, shadow or sunset tint can turn it; the streak texture is the sheen.
  const waterMat = low
    ? new THREE.MeshBasicMaterial({ color: 0xffffff, map: flowTex, transparent: true, opacity: LOW_WATER.CREEK_OPACITY, ...decal(5) })
    : new THREE.MeshLambertMaterial({ color: 0xffffff, map: flowTex, transparent: true, opacity: 0.84, emissive: 0x0c2a38, ...decal(5) });
  if (!flowTex) waterMat.color.set(low ? LOW_WATER.CREEK : 0x4f9fc0);
  const water = new THREE.Mesh(ribbon(HW, 0.05, () => new THREE.Color(1, 1, 1)), waterMat);
  water.name = 'creek-water'; water.frustumCulled = false;
  waterMat.side = THREE.DoubleSide; waterMat.forceSinglePass = true;   // council round 10 #5: seen from below by a creek diver
  wet.add(water);
  // Council round 10 #5: the creek's trench, for divers. A bed strip at CREEK_DIVE.BED plus two walls from the grass
  // down to it, one geometry, ONE mesh (+1 draw call). From above the ground plane hides it; from below (back-face
  // culled) the walls, the bed and the DoubleSide water enclose the view. The bed takes the flow texture, scrolled.
  {
    const pos = [], uv = [], col = [], idx = [], BED = CREEK_DIVE.BED;
    const quad = (a, b, c, d, ca, cb) => {   // a-b along the top/near edge, c-d the far edge, s-ordered
      const i = pos.length / 3;
      for (const [p, u, cc] of [[a, 0, ca], [b, 0, ca], [c, 1, cb], [d, 1, cb]]) { pos.push(p[0], p[1], p[2]); uv.push(u, p[3] / 4); col.push(cc.r, cc.g, cc.b); }
      idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
    };
    const bedC = new THREE.Color(0x6a9a8c), wallTop = new THREE.Color(0x5a4a30), wallBot = new THREE.Color(0x40503f);
    for (const branch of ['in', 'out']) {
      const len = creekLength(branch); let prev = null;
      for (let s = 0; s <= len + 1e-6; s += Math.min(2, Math.max(0.05, len - s) || 2)) {
        const p = creekPoint(branch, s), w = HW - 0.02;
        const L = [p.x - p.dz * w, p.z + p.dx * w], Rr = [p.x + p.dz * w, p.z - p.dx * w];
        const cur = { L, R: Rr, s, pond: inPondArea(p.x, p.z) };
        if (prev && !cur.pond && !prev.pond) {
          quad([prev.L[0], BED, prev.L[1], prev.s], [cur.L[0], BED, cur.L[1], cur.s], [prev.R[0], BED, prev.R[1], prev.s], [cur.R[0], BED, cur.R[1], cur.s], bedC, bedC);
          for (const k of ['L', 'R']) quad([prev[k][0], 0.0, prev[k][1], prev.s], [cur[k][0], 0.0, cur[k][1], cur.s], [prev[k][0], BED, prev[k][1], prev.s], [cur[k][0], BED, cur[k][1], cur.s], wallTop, wallBot);
        }
        prev = cur;
        if (s >= len) break;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const trench = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: flowTex, side: THREE.DoubleSide }));
    trench.name = 'creek-trench'; trench.frustumCulled = false;
    wet.add(trench);
  }
  // foam where the inflow meets the pond: a pale ring on the Delta, the diver's pile, drawn on the water and not the banks
  {
    const { x, z, r } = MAP.DELTA, g = new THREE.RingGeometry(r - 0.25, r, 40).rotateX(-Math.PI / 2), P = g.attributes.position;
    const onWater = i => { const px = P.getX(i) + x, pz = P.getZ(i) + z; return Math.hypot(px - MAP.POND.x, pz - MAP.POND.z) < MAP.POND.r - 0.1 || creekProject(px, pz).d < HW - 0.05; };
    const ix = [...g.index.array], keep = []; for (let i = 0; i < ix.length; i += 3) if (ix.slice(i, i + 3).every(onWater)) keep.push(...ix.slice(i, i + 3));
    g.setIndex(keep);
    const ring = new THREE.Mesh(g,
      new THREE.MeshBasicMaterial({ color: 0xeaf6fa, transparent: true, opacity: 0.4, depthWrite: false, ...decal(6) }));
    ring.position.set(MAP.DELTA.x, 0.07, MAP.DELTA.z); ring.name = 'delta-ring';
    wet.add(ring);
  }

  // ---- the drained pond (Muni): a mud flat behind CLOSED tape, and its sign ----------------------------------
  {
    const { x, z, r } = MAP.POND;
    const mud = new THREE.Mesh(flatCircle(r, 32), TEX.mat('dirt', 0x5b4630, { world: 1, mode: 'top', ...decal(5) })); mud.position.set(x, 0.05, z); pondDry.add(mud);
    const dark = new THREE.Mesh(flatCircle(r * 0.55, 20), TEX.mat('dirt', 0x4b3a26, { world: 1, mode: 'top', ...decal(6) })); dark.position.set(x - 0.6, 0.055, z + 0.4); pondDry.add(dark);
    const crack = new THREE.Mesh(new THREE.RingGeometry(r * 0.78, r * 0.84, 28).rotateX(-Math.PI / 2), lambert(0x6e5a3e, decal(6))); crack.position.set(x, 0.056, z); pondDry.add(crack);
    // tape: posts on a ring with a yellow band between them
    const b = new Bake(), n = 14, tr = r + 0.8;
    const chord = 2 * tr * Math.sin(Math.PI / n);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, a2 = ((i + 0.5) / n) * TAU;
      b.cyl(0.05, 0.06, 1.1, 5, 0xd9d4c4, [x + Math.cos(a) * tr, 0.55, z + Math.sin(a) * tr]);
      b.box(chord, 0.1, 0.02, 0xf2c230, [x + Math.cos(a2) * tr * Math.cos(Math.PI / n), 0.95, z + Math.sin(a2) * tr * Math.cos(Math.PI / n)], [0, -a2 + Math.PI / 2, 0]);
      b.box(chord, 0.1, 0.02, 0xf2c230, [x + Math.cos(a2) * tr * Math.cos(Math.PI / n), 0.7, z + Math.sin(a2) * tr * Math.cos(Math.PI / n)], [0, -a2 + Math.PI / 2, 0]);
    }
    const tape = b.build(); tape.name = 'closed-tape'; pondDry.add(tape);
    // the FHI sign: "POND" over "CLOSED FOR SYNERGY", read from both shores
    const [l1, l2] = MAP.SIGN.text.split(' · ');
    let tex = null;
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas'); c.width = 512; c.height = 256;
      const g = c.getContext('2d');
      paintPond(g, l1, l2);
      TEX.signFinish(g, 512, 256, { screws: false });
      tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    }
    const sign = new THREE.Group(); sign.name = 'pond-sign';
    const face = new THREE.Mesh(twoFaces(3.6, 1.8), new THREE.MeshLambertMaterial({ map: tex, color: tex ? 0xffffff : 0xfbf1dc, ...FACE_OFFSET })); face.position.y = 2.1;
    sign.add(face, new THREE.Mesh(mergeParts(standParts({ w: 3.6, h: 1.8, y: 2.1, low })), new THREE.MeshLambertMaterial({ vertexColors: true })));
    tagSign(face, 'pond'); sign.rotation.y = yawOf(SIGN_BY_ID.pond.normal);   // faces the mats (+z)
    sign.position.set(MAP.SIGN.x, 0, MAP.SIGN.z);
    pondDry.add(sign);
  }

  // ---- bridges --------------------------------------------------------------------------------------------------
  // Local frame: X along the span (across the creek), Z across the deck (along the creek), +Y up.
  const deckHi = 0xa07a4c, deckLo = 0x8b6b45, beam = 0x5d4a35;
  const railsDry = new Bake(), railsWet = new Bake(), fixed = new Bake();
  for (const br of MAP.BRIDGES) {
    const f = frame(br.x, br.z, br.yaw);
    if (br.id === 'plank') {
      fixed.box(br.len, 0.1, br.w, deckLo, [0, 0.16, 0], null, f);
      fixed.box(br.len * 0.96, 0.03, br.w * 0.7, deckHi, [0, 0.225, 0], null, f);   // a worn strip down the middle
      for (const sx of [-1, 1]) fixed.box(0.5, 0.16, br.w + 0.2, beam, [sx * (br.len / 2 - 0.1), 0.08, 0], null, f);
      for (const sz of [-1, 1]) fixed.box(br.len, 0.08, 0.1, beam, [0, 0.1, sz * (br.w / 2 - 0.1)], null, f);   // stringers
    } else if (br.cart) {
      const boards = 12, bw = br.w / boards;
      for (let i = 0; i < boards; i++) fixed.box(br.len, 0.14, bw - 0.03, i % 2 ? deckLo : deckHi, [0, 0.2, -br.w / 2 + bw * (i + 0.5)], null, f);
      for (const sz of [-1, 0, 1]) fixed.box(br.len, 0.2, 0.22, beam, [0, 0.05, sz * (br.w / 2 - 0.2)], null, f);   // beams under the deck
      for (const sx of [-1, 1]) fixed.box(1.5, 0.1, br.w, deckLo, [sx * (br.len / 2 + 0.45), 0.1, 0], [0, 0, -sx * 0.2], f);   // ramps down to the bank
      // rails run the length of the span on both edges: weathered wood at the Muni, painted at the Club
      for (const sz of [-1, 1]) {
        const z = sz * (br.w / 2 - 0.12);
        for (let i = 0; i <= 4; i++) {
          const x = -br.len / 2 + 0.2 + i * (br.len - 0.4) / 4;
          railsDry.box(0.14, 0.95, 0.14, 0x6b5a45, [x, 0.66, z], null, f);
          railsWet.box(0.14, 0.95, 0.14, 0xf2efe6, [x, 0.66, z], null, f);
          railsWet.box(0.17, 0.08, 0.17, 0xd9382b, [x, 1.16, z], null, f);
        }
        railsDry.box(br.len, 0.1, 0.1, 0x7a6850, [0, 1.08, z], null, f); railsDry.box(br.len, 0.08, 0.08, 0x7a6850, [0, 0.72, z], null, f);
        railsWet.box(br.len, 0.1, 0.1, 0xf2efe6, [0, 1.08, z], null, f); railsWet.box(br.len, 0.08, 0.08, 0xd9382b, [0, 0.72, z], null, f);
      }
    } else {   // the Stones: seven flat stones, a stride apart, not quite in a line
      const n = 7, geo = new THREE.CylinderGeometry(1, 1.15, 1, 7);
      for (let i = 0; i < n; i++) {
        const x = -br.len / 2 + 0.45 + i * (br.len - 0.9) / (n - 1), r = R(0.38, 0.52), z = R(-0.25, 0.25);
        fixed.add(geo, [0x8a8a85, 0x9a9a92, 0x777771][i % 3], [x, 0.1, z], [0, R(0, TAU), 0], [r, 0.2, r], f);
      }
    }
  }
  // Map review R2 (wayfinding.js): striped gateposts with a pennant at every crossing, so the crossings read from the yard.
  // Cart bridges: red and white, an orange pennant; foot crossings: shorter, blue and white, a white pennant. Baked here.
  for (const m of crossingMarkers()) {
    const cart = m.kind === 'cart', bands = cart ? 5 : 4, bh = m.h / bands, P = MARKER.PENNANT;
    for (let i = 0; i < bands; i++) fixed.cyl(0.09, 0.1, bh, 6, i % 2 ? (cart ? 0xd9382b : 0x2f6fc4) : 0xf4f1e8, [m.x, bh * (i + 0.5), m.z]);
    fixed.add(new THREE.SphereGeometry(0.14, 6, 4), 0xe6b422, [m.x, m.h + 0.08, m.z]);
    const ax = Math.cos(m.yaw), az = -Math.sin(m.yaw);   // the pennant flies along the span (local +X), off the pole
    fixed.box(P.W, P.H, 0.03, cart ? 0xf28a1b : 0xf4f1e8, [m.x + ax * (P.W / 2 + 0.08), m.h - P.H / 2 - 0.1, m.z + az * (P.W / 2 + 0.08)], [0, m.yaw, 0]);
  }
  // Map review R11 (wayfinding.js): two teal posts on the bank either side of the grotto's mouth, pennants pointing out over
  // the water at it. In the wet rails, so they come with the water (the Club on).
  for (const m of caveMarkers()) {
    const bh = m.h / 4;
    for (let i = 0; i < 4; i++) railsWet.cyl(0.09, 0.1, bh, 6, i % 2 ? 0x1f8a8a : 0xf4f1e8, [m.x, bh * (i + 0.5), m.z]);
    railsWet.add(new THREE.SphereGeometry(0.14, 6, 4), 0xe6b422, [m.x, m.h + 0.08, m.z]);
    railsWet.box(1.0, 0.55, 0.03, 0xffe9a8, [m.x - 0.58, m.h - 0.38, m.z], null);   // flies west, over the pond
  }
  const bridgeMesh = fixed.build(); bridgeMesh.name = 'bridges'; root.add(bridgeMesh);
  const rd = railsDry.build(); rd.name = 'rails-dry'; dry.add(rd);
  const rw = railsWet.build(); rw.name = 'rails-wet'; wet.add(rw);

  // ---- Dimples Rock, in its necktie; the Old Tractor (fieldkit.js); MOW-E's shed: one mesh ---------------------------
  const props = fieldParts(low);
  {
    // Map review R3 (wayfinding.js MOWER_SHED_BOX): MOW-E's shed, open to the east, where mower.js hangs its rattling
    // door. Walls, a roof with an overhang, a concrete floor, and a hazard stripe over the doorway. Baked here.
    const S = MOWER_SHED_BOX, D = S.DOOR, cx = (S.x0 + S.x1) / 2, cz = (S.z0 + S.z1) / 2, W = S.x1 - S.x0, L = S.z1 - S.z0, T = 0.15;
    const box = (w, h, d, color, [x, y, z], [rx, ry, rz] = [0, 0, 0]) => props.push({ w, h, d, color, x, y, z, rx, ry, rz });
    const wall = 0x6f7f6a, trim = 0xe8e2d0, roof = 0x8a5a38;
    const dz0 = MAP.MOWER_SHED.z - D.W / 2, dz1 = MAP.MOWER_SHED.z + D.W / 2;
    box(W + 0.4, 0.08, L + 0.4, 0x8d8f96, [cx, 0.04, cz]);                                   // the floor slab
    box(T, S.H, L, wall, [S.x0 + T / 2, S.H / 2, cz]);                                      // the back wall (west)
    for (const z of [S.z0 + T / 2, S.z1 - T / 2]) box(W, S.H, T, wall, [cx, S.H / 2, z]);  // the side walls
    box(T, S.H, dz0 - S.z0, wall, [S.x1 - T / 2, S.H / 2, (S.z0 + dz0) / 2]);              // the front, either side of the door
    box(T, S.H, S.z1 - dz1, wall, [S.x1 - T / 2, S.H / 2, (dz1 + S.z1) / 2]);
    box(T, S.H - D.H, D.W, wall, [S.x1 - T / 2, (S.H + D.H) / 2, MAP.MOWER_SHED.z]);       // over the door
    for (let i = 0; i < 6; i++) box(0.04, 0.22, D.W / 6, i % 2 ? 0x1c1a18 : 0xf2c230, [S.x1 + 0.03, D.H + 0.14, dz0 + D.W / 6 * (i + 0.5)]);
    for (const z of [dz0, dz1]) box(0.12, D.H, 0.12, trim, [S.x1 + 0.02, D.H / 2, z]);      // the door posts
    box(W + 0.8, 0.12, L + 0.8, roof, [cx, S.H + 0.06, cz], [0, 0, -0.08]);                 // the roof, falling to the east
  }
  const propMesh = new THREE.Mesh(mergeParts(props), new THREE.MeshLambertMaterial({ vertexColors: true })); propMesh.frustumCulled = false; propMesh.name = 'rock-and-tractor'; root.add(propMesh);

  // ---- the three flags (targetkit.js): striped 6 m poles, pennants that flutter, a bullseye painted on each green --
  const FLAG_COL = TARGET.COL;
  const flagMeshes = [];
  {
    const parts = [];
    for (const f of MAP.FLAGS) {
      parts.push(...poleParts(f, low));
      const c = FLAG_COL[f.id];
      const pen = new THREE.Mesh(pennantGeometry(), new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, emissive: new THREE.Color(c).multiplyScalar(0.25) }));
      pen.position.set(f.x + TARGET.POLE_R, 0, f.z); pen.userData.ph = R(0, TAU); pen.name = `flag-${f.id}`;
      root.add(pen); flagMeshes.push(pen);
    }
    root.add(buildBullseyes(low));   // one mesh for all three greens (they were nine discs)
    const m = new THREE.Mesh(mergeParts(parts), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a2319 }));
    m.frustumCulled = false; m.name = 'flag-poles'; root.add(m); flagMeshes.poles = m;
  }
  // Council round 10 #6: Tiered's pin stands at the green's centre, so the landmark flag hides (the discs stay).
  const setFlags = on => { for (const p of flagMeshes) p.visible = !!on; if (flagMeshes.poles) flagMeshes.poles.visible = !!on; };

  // ---- the Grate: a headwall and bars across the outflow's end, on a concrete apron (the cart's pile) -------------------
  {
    const G = MAP.GRATE, b = new Bake(), hw = HW + 0.4;
    const apron = new THREE.Mesh(flatCircle(G.r + 0.4, 20), TEX.mat('concrete', 0x8d8a82, { world: 1.5, mode: 'top', bump: 1, ...decal(5) }));
    apron.position.set(G.x - 0.4, 0.034, G.z); apron.name = 'grate-apron'; root.add(apron);
    b.box(0.7, 1.5, hw * 2 + 1.4, 0x7c7a74, [64.0, 0.75, G.z]);                     // the headwall, in front of the net
    for (let i = 0; i < 9; i++) b.cyl(0.04, 0.04, 1.1, 5, 0x3a3f44, [63.5, 0.55, G.z - hw + 0.1 + i * (hw * 2 - 0.2) / 8]);
    b.box(0.1, 0.1, hw * 2, 0x3a3f44, [63.5, 1.1, G.z]); b.box(0.1, 0.08, hw * 2, 0x3a3f44, [63.5, 0.3, G.z]);
    for (const sz of [-1, 1]) b.box(0.9, 1.2, 0.5, 0x7c7a74, [63.9, 0.6, G.z + sz * (hw + 0.7)]);
    const m = b.build(); m.name = 'grate'; root.add(m);
  }

  // ---- venue switch, per-frame, labels ---------------------------------------------------------------------------------
  function setVenue(v) {
    venue = v | 0;
    const isWet = venue >= 1;
    dry.visible = !isWet; wet.visible = isWet;
    bankMat.color.set(isWet ? 0x6e5f40 : 0x9c8e6c).multiplyScalar(TEX.lift(bankMat.userData.rrTex));   // lifted for its dirt texture
  }
  // Low's unlit water follows the evening (lookrules.js waterLight).
  const setLight = v => { if (low && waterMat.color.r !== v) waterMat.color.setScalar(v); };
  function tick(dt, t = 0) {
    if (flowTex && wet.visible) flowTex.offset.y -= dt * MAP.CREEK.DRIFT / 4;   // 4 m per texture repeat, at the real current
    for (const p of flagMeshes) p.rotation.y = 0.28 * Math.sin(t * 2.2 + p.userData.ph) + 0.12 * Math.sin(t * 5.1 + p.userData.ph * 2);
  }
  function landmarkLabels() {
    return MAP.LANDMARKS.filter(l => (l.minVenue ?? 0) <= venue).map(l => ({ id: l.id, name: l.name, x: l.x, y: l.y, z: l.z }));
  }
  setVenue(0);

  const setPond = open => { pondDry.visible = !open; };
  return { setVenue, setPond, setLight, tick, landmarkLabels, setFlags, root, meshes: [root], get venue() { return venue; }, groups: { dry, wet, pondDry } };
}
