// Pacing lane: the Rat Cabin's toys (cabin.js), in RAT CORNER (layout lane): a paved plaza east of the snack shed.
// fb4-cabin (owner wave 4): the cabin itself, at the plaza's east end, and it grows a step with every tier (cabinLook).
// Perf (Xbox Edge): the cabin is ONE merged vertex-coloured mesh (plus one for its lit window and bulbs, and the tier-4
// sign), rebuilt only when lookKey changes (its tier, a touch from another upgrade, or the graphics tier); nothing in it
// moves, so it costs nothing per frame. Low graphics drops the small stuff (plank seams, half the bulbs and flowers).
// Every toy's still parts are one merged mesh too; only what moves (the thrown hat, the mascot, the flag's cloth) is its
// own mesh. The plaza floor and the signed arch are two more draw calls, shown once anything on the corner is owned.
import * as THREE from 'three';
import { CABIN, TOYS, CORNER, SHACK, cabinTier, cabinLook, lookKey, toyAt, promptFor, TUNES, TUNE_STEP, nextTune, mascotLine, HAT_COLOURS, FLAG, cabinLine } from '../cabin.js';
import { mergeKit } from '../returnkit.js';
import { spruceTier, SPRUCE } from '../spruce.js';
import { tagSign } from '../signs.js';
import { shelfOf, shelfKey, SHELF_FROM_TIER } from '../trophyrules.js';   // wave 4 (trophy lane): the trophy shelf in the window
import { trophyShelfParts } from './trophyshelf.js';

const EU = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const T = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), ONE);
const FLAGS = [0xe0463a, 0xf2c230, 0x3a8fd9, 0x57b560, 0xffffff, 0xd96bb0];
const C = {
  wood: 0x8a7458, woodDark: 0x5e4c39, patch: 0xa88f66, floor: 0x9c8160, door: 0x5b3f2a, paint: 0x2f6e4a, white: 0xf1ede2,
  tarp: 0x3a6fb0, tyre: 0x232323, tin: 0x8f9aa0, rust: 0xa0603a, pipe: 0x3a3a3a, bucket: 0xe6e3da, canvas: 0x2f7d4a,
  pane: 0xffd98a, bulbs: [0xffe9a8, 0xffb36b, 0xfff4d6],
};

// The cabin's parts for a look: [solid parts, glowing parts]. World coordinates; the front wall is SHACK.x0 (faces -x).
function cabinParts(L, low) {
  const S = SHACK, P = S.PORCH, W = S.z1 - S.z0, D = S.x1 - S.x0, xc = (S.x0 + S.x1) / 2, zc = (S.z0 + S.z1) / 2, H = S.H;
  const parts = [], glow = [];
  const box = (w, h, d, c, x, y, z, rx = 0, ry = 0, rz = 0, into = parts) => into.push([new THREE.BoxGeometry(w, h, d), c, T(x, y, z, rx, ry, rz)]);
  const zbox = (z0, z1, y0, y1, c, x = S.x0 + 0.06, t = 0.12) => { if (z1 > z0 && y1 > y0) box(t, y1 - y0, z1 - z0, c, x, (y0 + y1) / 2, (z0 + z1) / 2); };
  const porchH = L.porch ? P.h : 0;

  if (L.tarp) {   // tier 0: a tarp lean-to on two poles, and the bucket under it
    for (const z of [3.0, 6.0]) parts.push([new THREE.CylinderGeometry(0.05, 0.06, 2.0, 6), C.woodDark, T(60.5, 1.0, z)]);
    box(2.97, 0.03, 3.6, C.tarp, 61.75, 1.2, zc, 0, 0, -Math.atan2(1.6, 2.5));
    parts.push([new THREE.CylinderGeometry(0.25, 0.2, 0.42, 12), C.bucket, T(61.1, 0.21, zc)]);   // upturned: the wide end down
    return [parts, glow];
  }
  // The bucket stays, out front (a seat by the door; by the bench once there is one).
  const bz = L.bench ? 5.25 : 5.75, bx = L.bench ? 60.0 : 59.45;
  parts.push([new THREE.CylinderGeometry(0.25, 0.2, 0.42, 12), C.bucket, T(bx, porchH + 0.21, bz)]);
  if (L.walls) {
    box(D + 0.2, 0.22, W + 0.2, C.floor, xc, 0.11, zc);                                         // the floor slab
    box(0.12, H, W, C.wood, S.x1 - 0.06, H / 2, zc);                                            // back
    for (const z of [S.z0 + 0.06, S.z1 - 0.06]) box(D, H, 0.12, C.wood, xc, H / 2, z);          // sides
    const Dr = S.DOOR, Wn = S.WINDOW;                                                          // the front, round its door (and window)
    zbox(S.z0, Dr.z0, 0, H, C.wood); zbox(Dr.z0, Dr.z1, Dr.h, H, C.wood);
    if (L.window) { zbox(Dr.z1, Wn.z0, 0, H, C.wood); zbox(Wn.z0, Wn.z1, 0, Wn.y0, C.wood); zbox(Wn.z0, Wn.z1, Wn.y1, H, C.wood); zbox(Wn.z1, S.z1, 0, H, C.wood); }
    else zbox(Dr.z1, S.z1, 0, H, C.wood);
    box(0.05, Dr.h, Dr.z1 - Dr.z0, L.shutters ? C.paint : C.door, S.x0 + 0.04, Dr.h / 2, (Dr.z0 + Dr.z1) / 2);   // the door
    parts.push([new THREE.SphereGeometry(0.045, 6, 4), 0xc9a13a, T(S.x0 - 0.02, 1.0, Dr.z1 - 0.12)]);
    if (!low) {   // shabby: plank seams down the front and sides, and one odd board nailed on crooked
      for (let z = S.z0 + 0.45; z < S.z1 - 0.2; z += 0.5) if ((z < Dr.z0 - 0.05 || z > Dr.z1 + 0.05) && !(L.window && z > Wn.z0 - 0.05 && z < Wn.z1 + 0.05)) box(0.02, H, 0.03, C.woodDark, S.x0 - 0.005, H / 2, z);
      for (let x = S.x0 + 0.5; x < S.x1 - 0.2; x += 0.5) for (const z of [S.z0 - 0.005, S.z1 + 0.005]) box(0.03, H, 0.02, C.woodDark, x, H / 2, z);
      box(0.03, 0.22, 1.1, C.patch, S.x0 - 0.02, 0.7, 6.4, 0.18, 0, 0);
    }
    if (L.trim) for (const x of [S.x0 - 0.01, S.x1 + 0.01]) for (const z of [S.z0 - 0.01, S.z1 + 0.01]) box(0.14, H, 0.14, C.white, x, H / 2, z);
  }
  if (L.tarpRoof) {   // tier 1: the old tarp, tied on as a roof, two tyres holding it down
    box(D + 0.5, 0.04, W + 0.5, C.tarp, xc, H + 0.08, zc, 0, 0, 0.07);
    for (const [x, z] of [[61.2, 3.2], [62.4, 5.9]]) parts.push([new THREE.TorusGeometry(0.28, 0.1, 6, low ? 8 : 12), C.tyre, T(x, H + 0.2 - (x - xc) * 0.07, z, Math.PI / 2)]);
  }
  if (L.roof) {       // tier 2: a pitched tin roof (ridge along z), gables, a rust patch, a stovepipe
    const span = D / 2 + 0.35, rise = 1.0, len = Math.hypot(span, rise), a = Math.atan2(rise, span);
    box(len, 0.06, W + 0.5, C.tin, xc - span / 2, H + rise / 2, zc, 0, 0, a);
    box(len, 0.06, W + 0.5, C.tin, xc + span / 2, H + rise / 2, zc, 0, 0, -a);
    box(0.7, 0.07, 0.9, C.rust, xc - span * 0.62, H + rise * 0.38, 5.8, 0, 0, a);
    const tri = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, rise)]);
    for (const z of [S.z0, S.z1 - 0.12]) parts.push([new THREE.ExtrudeGeometry(tri, { depth: 0.12, bevelEnabled: false }), C.wood, T(xc, H, z)]);
    parts.push([new THREE.CylinderGeometry(0.09, 0.09, 1.1, 8), C.pipe, T(xc + 0.9, H + 0.95, S.z0 + 1.1)]);
    parts.push([new THREE.ConeGeometry(0.18, 0.16, 8), C.pipe, T(xc + 0.9, H + 1.55, S.z0 + 1.1)]);
  }
  if (L.window) {     // the lit window: a warm pane (it glows: the second mesh), a cross, a frame and a sill
    const Wn = S.WINDOW, wz = (Wn.z0 + Wn.z1) / 2, ww = Wn.z1 - Wn.z0, wh = Wn.y1 - Wn.y0, wy = (Wn.y0 + Wn.y1) / 2, fc = L.trim ? C.white : C.woodDark;
    box(0.03, wh, ww, C.pane, S.x0 + 0.06, wy, wz, 0, 0, 0, glow);
    box(0.04, wh, 0.05, fc, S.x0 + 0.02, wy, wz); box(0.04, 0.05, ww, fc, S.x0 + 0.02, wy, wz);
    for (const y of [Wn.y0, Wn.y1]) box(0.06, 0.08, ww + 0.16, fc, S.x0 - 0.01, y, wz);
    for (const z of [Wn.z0, Wn.z1]) box(0.06, wh + 0.16, 0.08, fc, S.x0 - 0.01, wy, z);
    box(0.2, 0.05, ww + 0.24, fc, S.x0 - 0.1, Wn.y0 - 0.06, wz);
    if (L.shutters) for (const z of [Wn.z0 - 0.33, Wn.z1 + 0.33]) box(0.05, wh + 0.1, 0.5, C.paint, S.x0 - 0.04, wy, z);
    if (L.windowBox) {
      box(0.26, 0.2, ww + 0.1, C.woodDark, S.x0 - 0.16, Wn.y0 - 0.2, wz);
      const n = low ? 4 : 8;
      for (let i = 0; i < n; i++) parts.push([new THREE.SphereGeometry(0.08, 6, 4), FLAGS[i % FLAGS.length], T(S.x0 - 0.16 + (i % 2 ? 0.05 : -0.05), Wn.y0 - 0.05, Wn.z0 + (i + 0.5) * ww / n)]);
    }
  }
  if (L.porch) {      // tier 3: the porch, its steps, posts, roof (tin, or green canvas with the covered bays), rail and bench
    const px = (P.x0 + S.x0) / 2, pd = S.x0 - P.x0, dz = (S.DOOR.z0 + S.DOOR.z1) / 2;
    box(pd, P.h, W, C.floor, px, P.h / 2, zc);
    box(0.36, P.h / 2, 1.0, C.floor, P.x0 - 0.18, P.h / 4, dz);
    const edgeY = H - 0.38, run = pd + 0.2, ra = Math.atan2(H - edgeY, run);
    for (const z of [S.z0 + 0.1, S.z1 - 0.1]) box(0.12, edgeY - P.h, 0.12, C.woodDark, P.x0 + 0.1, P.h + (edgeY - P.h) / 2, z);
    box(Math.hypot(run, H - edgeY), 0.05, W + 0.3, L.canvas ? C.canvas : C.tin, S.x0 - run / 2, (H + edgeY) / 2 + 0.03, zc, 0, 0, ra);
    if (L.canvas) for (let z = S.z0 + 0.15; z < S.z1; z += 0.7) box(Math.hypot(run, H - edgeY), 0.055, 0.3, C.white, S.x0 - run / 2, (H + edgeY) / 2 + 0.035, z, 0, 0, ra);
    const railZ0 = S.WINDOW.z1 + 0.6;   // a rail along the north end of the porch (the hat stand stands behind it)
    box(0.07, 0.07, S.z1 - railZ0, C.woodDark, P.x0 + 0.06, P.h + 0.8, (railZ0 + S.z1) / 2);
    for (let z = railZ0; z <= S.z1 - 0.1; z += low ? 0.8 : 0.4) box(0.05, 0.8, 0.05, C.woodDark, P.x0 + 0.06, P.h + 0.4, z);
    box(0.4, 0.06, 1.1, C.wood, S.x0 - 0.28, P.h + 0.42, 6.05);   // the bench, against the wall
    for (const z of [5.6, 6.5]) box(0.36, 0.42, 0.06, C.woodDark, S.x0 - 0.28, P.h + 0.21, z);
  }
  if (L.lights) {     // string lights, sagging along the porch roof's edge (they glow; no real lights)
    const edgeY = H - 0.38, step = low ? 0.7 : 0.35, spans = [[S.z0 + 0.1, zc], [zc, S.z1 - 0.1]];
    let i = 0;
    for (const [a, b] of spans) for (let z = a + step / 2; z < b; z += step) {
      const f = (z - a) / (b - a);
      box(0.09, 0.12, 0.09, C.bulbs[i++ % C.bulbs.length], P.x0 - 0.12, edgeY - 0.12 - 0.2 * Math.sin(Math.PI * f), z, 0, 0, 0, glow);
    }
  }
  if (L.bunting) {    // Spruce up's bunting, along the top of the front wall
    const n = low ? 8 : 16;
    for (let i = 0; i < n; i++) parts.push([new THREE.ConeGeometry(0.12, 0.26, 3), FLAGS[i % FLAGS.length], T(S.x0 - 0.08, H - 0.2, S.z0 + (i + 0.5) * W / n, Math.PI, 0, 0)]);
  }
  if (L.deck) {       // tier 4: a railed deck along the south wall (the flag pole stands on it)
    const z0 = S.DECK.z0, dw = S.z0 - z0, dx0 = P.x0, len = S.x1 - dx0;
    box(len, P.h, dw, C.floor, dx0 + len / 2, P.h / 2, z0 + dw / 2);
    box(len, 0.07, 0.07, C.woodDark, dx0 + len / 2, P.h + 0.8, z0 + 0.05);
    for (let x = dx0 + 0.1; x <= S.x1; x += low ? 0.9 : 0.45) box(0.05, 0.8, 0.05, C.woodDark, x, P.h + 0.4, z0 + 0.05);
  }
  if (L.sign) {       // the board's frame (the painted face is its own mesh: views/cabin.js signMesh)
    box(0.08, 0.7, 2.8, C.woodDark, P.x0 + 0.12, H + 0.12, zc);
    for (const z of [zc - 1.1, zc + 1.1]) box(0.08, 0.5, 0.08, C.woodDark, P.x0 + 0.12, H - 0.35, z);
  }
  return [parts, glow];
}

export default {
  id: 'cabin',
  venue: 0,
  create(ctx) {
    const root = new THREE.Group(); root.name = 'cabin'; ctx.scene.add(root);
    const MAT = new THREE.MeshLambertMaterial({ vertexColors: true }), GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
    const kit = parts => new THREE.Mesh(mergeKit(parts), MAT);
    const built = new Map();
    const at = kind => { const g = new THREE.Group(); g.position.set(TOYS[kind].x, 0, TOYS[kind].z); g.rotation.y = TOYS[kind].yaw; return g; };   // its front (+z) faces the way in
    const st = { hat: -1, hatN: 0, tune: 0, note: -1, noteT: 0, wob: -1, lines: 0, flag: 0, flagTo: 0 };
    let hatMesh = null, mascot = null, flagCloth = null;

    const make = {
      [CABIN.HATS]() {
        const g = at(CABIN.HATS);
        const parts = [[new THREE.CylinderGeometry(0.05, 0.08, 1.9, 6), 0x5a4636, T(0, 0.95, 0)]];
        for (let i = 0; i < 4; i++) {            // four pegs, a hat on each
          const a = i * Math.PI / 2;
          parts.push([new THREE.ConeGeometry(0.2, 0.3, 8), HAT_COLOURS[i], T(Math.cos(a) * 0.3, 1.7 + (i % 2) * 0.1, Math.sin(a) * 0.3)]);
        }
        g.add(kit(parts));
        hatMesh = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.34, 8), new THREE.MeshLambertMaterial({ color: HAT_COLOURS[0] })); hatMesh.visible = false; g.add(hatMesh);
        return g;
      },
      [CABIN.RADIO]() {
        const g = at(CABIN.RADIO);
        g.add(kit([
          [new THREE.BoxGeometry(0.9, 0.6, 0.6), 0x8a6a3c, T(0, 0.3, 0)],
          [new THREE.BoxGeometry(0.6, 0.35, 0.22), 0x2d3340, T(0, 0.78, 0)],
          [new THREE.CircleGeometry(0.09, 10), 0xffd36b, T(0.15, 0.78, 0.115)],     // the dial, on the front
          [new THREE.CylinderGeometry(0.01, 0.01, 0.7, 4), 0xcccccc, T(-0.2, 1.2, 0, 0, 0, 0.3)],
        ]));
        return g;
      },
      [CABIN.MASCOT]() {
        const g = at(CABIN.MASCOT);
        const parts = [
          [new THREE.CapsuleGeometry(0.45, 0.7, 4, 10), 0xb98a4e, T(0, 0.95, 0)],
          [new THREE.SphereGeometry(0.42, 12, 10), 0xb98a4e, T(0, 1.9, 0)],
          [new THREE.BoxGeometry(0.14, 0.14, 0.04), 0xffffff, T(0, 1.75, 0.41)],
          [new THREE.SphereGeometry(0.08, 6, 5), 0x5a2f2a, T(0, 1.86, 0.4)],
        ];
        for (const sx of [-1, 1]) {
          parts.push([new THREE.SphereGeometry(0.12, 8, 6), 0xb98a4e, T(sx * 0.3, 2.28, 0)]);
          parts.push([new THREE.SphereGeometry(0.07, 6, 5), 0x111111, T(sx * 0.15, 1.98, 0.37)]);
          parts.push([new THREE.CapsuleGeometry(0.1, 0.45, 3, 6), 0xb98a4e, T(sx * 0.58, 1.1, 0, 0, 0, sx * 0.35)]);
        }
        mascot = kit(parts); g.add(mascot);     // one mesh: the wobble turns the whole gopher
        return g;
      },
      [CABIN.FLAG]() {
        const g = at(CABIN.FLAG);
        g.add(kit([
          [new THREE.CylinderGeometry(0.05, 0.08, FLAG.TOP + 0.3, 6), 0xe9e6dc, T(0, (FLAG.TOP + 0.3) / 2, 0)],
          [new THREE.SphereGeometry(0.1, 6, 5), 0xc9a13a, T(0, FLAG.TOP + 0.35, 0)],
        ]));
        flagCloth = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), new THREE.MeshLambertMaterial({ color: 0x2f9e55, side: THREE.DoubleSide }));
        flagCloth.position.set(0.65, FLAG.BOTTOM, 0); g.add(flagCloth);
        st.flag = 0; st.flagTo = 0;
        return g;
      },
    };

    // The plaza and its arch, built once. The floor is one merged mesh (plaza + the path in from the shed's yard + the arch's
    // posts); the sign is one plane. Hidden until something on the corner is owned.
    let corner = null;
    const buildCorner = () => {
      const P = CORNER.PLAZA, A = CORNER.ARCH, PA = CORNER.PATH;
      const floor = kit([
        [new THREE.BoxGeometry(P.x1 - P.x0, 0.04, P.z1 - P.z0), 0xb9b2a0, T((P.x0 + P.x1) / 2, 0.02, (P.z0 + P.z1) / 2)],
        [new THREE.BoxGeometry(P.x0 - PA.x0 + 0.2, 0.04, PA.z1 - PA.z0), 0xb9b2a0, T((PA.x0 + P.x0) / 2 + 0.1, 0.02, (PA.z0 + PA.z1) / 2)],
        [new THREE.BoxGeometry(0.3, A.H, 0.3), 0x2f5d3a, T(A.x, A.H / 2, A.z - A.W / 2)],
        [new THREE.BoxGeometry(0.3, A.H, 0.3), 0x2f5d3a, T(A.x, A.H / 2, A.z + A.W / 2)],
        [new THREE.BoxGeometry(0.2, 0.9, A.W + 0.3), 0x23472c, T(A.x + 0.05, A.H - 0.1, A.z)],   // the board's backing
      ]);
      floor.receiveShadow = true;
      const sign = signPlane(A.W, 0.8, 512, 128, g => {
        g.fillStyle = '#23472c'; g.fillRect(0, 0, 512, 128);
        g.strokeStyle = '#f3ecd2'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112);
        g.fillStyle = '#f3ecd2'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = 'bold 64px system-ui, sans-serif'; g.fillText('RAT CORNER', 256, 52);
        g.font = '600 26px system-ui, sans-serif'; g.fillText('Come and play', 256, 100);
      });
      sign.position.set(A.x - 0.06, A.H - 0.1, A.z);   // its face points west, at the shed
      tagSign(sign, 'corner.sign');
      const grp = new THREE.Group(); grp.name = 'rat-corner'; grp.add(floor, sign); root.add(grp);
      return grp;
    };
    // A canvas sign, its face turned to -x (west, down the plaza).
    function signPlane(w, h, cw, ch, paint) {
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      paint(cv.getContext('2d'));
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
      m.rotation.y = -Math.PI / 2;
      return m;
    }

    // The cabin: rebuilt only when its look changes.
    const shack = new THREE.Group(); shack.name = 'rat-cabin'; root.add(shack);
    let solid = null, lit = null, cabinSign = null, key = '';
    // s: the snapshot (its trophies and day); the shelf is merged into the cabin's solid mesh (no extra draw call).
    const rebuild = (t, up, s) => {
      const low = !!ctx.perf?.low, shelf = t >= SHELF_FROM_TIER ? shelfOf(s?.trophies, s?.day ?? 0) : [], k = lookKey(t, up, low) + shelfKey(shelf, low);
      if (k === key) return;
      key = k;
      for (const m of [solid, lit]) if (m) { shack.remove(m); m.geometry.dispose(); }
      solid = lit = null;
      const L = cabinLook(t, up), [parts, glow] = cabinParts(L, low);
      if (L.window) parts.push(...trophyShelfParts(shelf, low));
      solid = new THREE.Mesh(mergeKit(parts), MAT); solid.castShadow = true; solid.receiveShadow = true; shack.add(solid);
      if (glow.length) { lit = new THREE.Mesh(mergeKit(glow), GLOW); shack.add(lit); }
      if (L.sign && !cabinSign) {
        cabinSign = signPlane(2.6, 0.6, 512, 118, g => {
          g.fillStyle = '#6b2f24'; g.fillRect(0, 0, 512, 118);
          g.strokeStyle = '#f3d38a'; g.lineWidth = 6; g.strokeRect(7, 7, 498, 104);
          g.fillStyle = '#f3d38a'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = 'bold 58px system-ui, sans-serif'; g.fillText('RAT CABIN', 256, 48);
          g.font = '600 22px system-ui, sans-serif'; g.fillText('Staff only. Mostly.', 256, 95);
        });
        cabinSign.position.set(SHACK.PORCH.x0 + 0.07, SHACK.H + 0.12, (SHACK.z0 + SHACK.z1) / 2);
        tagSign(cabinSign, 'cabin.sign');
        shack.add(cabinSign);
      }
      if (cabinSign) cabinSign.visible = L.sign;
    };

    let tier = 0, spr = 0, on = true;
    const apply = () => {
      for (let k = 1; k <= CABIN.FLAG; k++) {
        if (tier >= k && !built.has(k)) { const g = make[k](); root.add(g); built.set(k, g); }
        const g = built.get(k); if (g) g.visible = on && tier >= k;
      }
      const want = tier >= 1 || spr >= SPRUCE.FOUNTAIN;
      if (want && !corner) corner = buildCorner();
      if (corner) corner.visible = on && want;
      shack.visible = on;
    };
    const play = kind => {
      if (kind === CABIN.HATS) { st.hat = 0; st.hatN++; hatMesh.material.color.setHex(HAT_COLOURS[st.hatN % HAT_COLOURS.length]); hatMesh.visible = true; ctx.SFX?.bell?.(880); }
      else if (kind === CABIN.RADIO) { st.tune = nextTune(st.tune); st.note = 0; st.noteT = 0; }
      else if (kind === CABIN.MASCOT) { st.wob = 0; ctx.SFX?.bell?.(660); ctx.feed?.(mascotLine(st.lines++), '#e8c27a'); }
      else if (kind === CABIN.FLAG) { st.flagTo = st.flagTo > 0.5 ? 0 : 1; ctx.SFX?.bell?.(440); }
    };
    { const s = ctx.crew?.(), up = s?.up; tier = cabinTier(up); spr = spruceTier(up); rebuild(tier, up, s); apply(); }
    return {
      show(v) { on = v; apply(); },
      onSnapshot(s) {
        const up = s?.up ?? ctx.crew?.()?.up, t = cabinTier(up), sp = spruceTier(up);
        rebuild(t, up, s ?? ctx.crew?.());   // a string compare unless the look (or the trophy shelf) changed
        if (t !== tier || sp !== spr) { tier = t; spr = sp; apply(); }
      },
      onEvent(e) { if (e.t === 'buy' && e.id === 'cabin') { ctx.SFX?.jackpot?.(); ctx.feed?.(cabinLine(e.level), '#e8c27a'); } },
      prompt(btn, ibtn) { const k = toyAt(ctx.me, tier); return k ? promptFor(k, ibtn) : null; },   // fb4 controls: a toy is a fixed thing (Ⓧ / E)
      interact() { const k = toyAt(ctx.me, tier); if (!k) return false; play(k); return true; },
      tick(dt) {
        if (st.hat >= 0 && hatMesh) {
          st.hat += dt; const u = st.hat / 1.1;
          if (u >= 1) { st.hat = -1; hatMesh.visible = false; }
          else { hatMesh.position.set(0.1 * Math.sin(u * 6), 1.9 + 3.2 * Math.sin(Math.PI * u), 0); hatMesh.rotation.z = u * 12; }
        }
        if (st.note >= 0) {
          st.noteT -= dt;
          if (st.noteT <= 0) { const tune = TUNES[st.tune]; if (st.note >= tune.length) st.note = -1; else { ctx.SFX?.bell?.(tune[st.note++]); st.noteT = TUNE_STEP; } }
        }
        if (st.wob >= 0 && mascot) {
          st.wob += dt; mascot.rotation.z = Math.sin(st.wob * 18) * 0.25 * Math.max(0, 1 - st.wob / 1.2); mascot.position.y = Math.abs(Math.sin(st.wob * 9)) * 0.25 * Math.max(0, 1 - st.wob / 1.2);
          if (st.wob > 1.2) { st.wob = -1; mascot.rotation.z = 0; mascot.position.y = 0; }
        }
        if (flagCloth && st.flag !== st.flagTo) {
          st.flag += Math.sign(st.flagTo - st.flag) * dt / FLAG.UP; if (Math.abs(st.flag - st.flagTo) < dt / FLAG.UP) st.flag = st.flagTo;
          flagCloth.position.y = FLAG.BOTTOM + (FLAG.TOP - 0.4 - FLAG.BOTTOM) * st.flag;
        }
      },
    };
  },
};
