// Pacing lane: the Rat Cabin's toys (cabin.js), now in RAT CORNER (layout lane): a paved plaza east of the snack shed.
// Perf (Xbox Edge): every toy's still parts are ONE merged vertex-coloured mesh (the old build was ~35 little meshes, one
// draw call each); only what moves (the thrown hat, the mascot, the flag's cloth) is its own mesh. Built lazily per tier.
// The plaza floor and the signed arch are two more draw calls, built once, shown once anything on the corner is owned
// (a toy, or the Spruce-up fountain that stands in the middle).
import * as THREE from 'three';
import { CABIN, TOYS, CORNER, cabinTier, toyAt, promptFor, TUNES, TUNE_STEP, nextTune, mascotLine, HAT_COLOURS, FLAG, cabinLine } from '../cabin.js';
import { mergeKit } from '../returnkit.js';
import { spruceTier, SPRUCE } from '../spruce.js';
import { tagSign } from '../signs.js';

const M4 = new THREE.Matrix4(), EU = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const T = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), ONE);
const kit = parts => new THREE.Mesh(mergeKit(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));

export default {
  id: 'cabin',
  venue: 0,
  create(ctx) {
    const root = new THREE.Group(); root.name = 'cabin'; ctx.scene.add(root);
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
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
      const g = cv.getContext('2d');
      g.fillStyle = '#23472c'; g.fillRect(0, 0, 512, 128);
      g.strokeStyle = '#f3ecd2'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112);
      g.fillStyle = '#f3ecd2'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 64px system-ui, sans-serif'; g.fillText('RAT CORNER', 256, 52);
      g.font = '600 26px system-ui, sans-serif'; g.fillText('Come and play', 256, 100);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(A.W, 0.8), new THREE.MeshBasicMaterial({ map: tex }));
      sign.position.set(A.x - 0.06, A.H - 0.1, A.z); sign.rotation.y = -Math.PI / 2;   // its face points west, at the shed
      tagSign(sign, 'corner.sign');
      const grp = new THREE.Group(); grp.name = 'rat-corner'; grp.add(floor, sign); root.add(grp);
      return grp;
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
    };
    const play = kind => {
      if (kind === CABIN.HATS) { st.hat = 0; st.hatN++; hatMesh.material.color.setHex(HAT_COLOURS[st.hatN % HAT_COLOURS.length]); hatMesh.visible = true; ctx.SFX?.bell?.(880); }
      else if (kind === CABIN.RADIO) { st.tune = nextTune(st.tune); st.note = 0; st.noteT = 0; }
      else if (kind === CABIN.MASCOT) { st.wob = 0; ctx.SFX?.bell?.(660); ctx.feed?.(mascotLine(st.lines++), '#e8c27a'); }
      else if (kind === CABIN.FLAG) { st.flagTo = st.flagTo > 0.5 ? 0 : 1; ctx.SFX?.bell?.(440); }
    };
    return {
      show(v) { on = v; apply(); },
      onSnapshot(s) { const up = s?.up ?? ctx.crew?.()?.up, t = cabinTier(up), sp = spruceTier(up); if (t !== tier || sp !== spr) { tier = t; spr = sp; apply(); } },
      onEvent(e) { if (e.t === 'buy' && e.id === 'cabin') { ctx.SFX?.jackpot?.(); ctx.feed?.(cabinLine(e.level), '#e8c27a'); } },
      prompt(btn) { const k = toyAt(ctx.me, tier); return k ? promptFor(k, btn) : null; },
      use() { const k = toyAt(ctx.me, tier); if (!k) return false; play(k); return true; },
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
