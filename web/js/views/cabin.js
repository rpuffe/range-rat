// Pacing lane: the Rat Cabin's toys (cabin.js). Built lazily per tier, one InstancedMesh or a few boxes each; the only
// per-frame work is a toy that is mid-play (a hat in the air, a tune, a wobble, a flag on the move).
import * as THREE from 'three';
import { CABIN, TOYS, cabinTier, toyAt, promptFor, TUNES, TUNE_STEP, nextTune, mascotLine, HAT_COLOURS, FLAG, cabinLine } from '../cabin.js';

export default {
  id: 'cabin',
  venue: 0,
  create(ctx) {
    const root = new THREE.Group(); root.name = 'cabin'; ctx.scene.add(root);
    const lam = (c, extra) => new THREE.MeshLambertMaterial({ color: c, ...extra });
    const built = new Map();
    const at = (kind, y = 0) => { const g = new THREE.Group(); g.position.set(TOYS[kind].x, y, TOYS[kind].z); return g; };
    const st = { hat: -1, hatN: 0, tune: 0, note: -1, noteT: 0, wob: -1, lines: 0, flag: 0, flagTo: 0, mouth: 0 };
    let hatMesh = null, mascot = null, flagCloth = null;

    const make = {
      [CABIN.HATS]() {
        const g = at(CABIN.HATS);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.9, 6), lam(0x5a4636)); post.position.y = 0.95; g.add(post);
        for (let i = 0; i < 4; i++) {            // four pegs, a hat on each
          const a = i * Math.PI / 2, hat = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.3, 8), lam(HAT_COLOURS[i]));
          hat.position.set(Math.cos(a) * 0.3, 1.7 + (i % 2) * 0.1, Math.sin(a) * 0.3); g.add(hat);
        }
        hatMesh = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.34, 8), lam(HAT_COLOURS[0])); hatMesh.visible = false; g.add(hatMesh);
        return g;
      },
      [CABIN.RADIO]() {
        const g = at(CABIN.RADIO);
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.6), lam(0x8a6a3c)); crate.position.y = 0.3; g.add(crate);
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.22), lam(0x2d3340)); body.position.set(0, 0.78, 0); g.add(body);
        const dial = new THREE.Mesh(new THREE.CircleGeometry(0.09, 10), new THREE.MeshBasicMaterial({ color: 0xffd36b })); dial.position.set(0.15, 0.78, 0.115); g.add(dial);
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.7, 4), lam(0xcccccc)); ant.position.set(-0.2, 1.2, 0); ant.rotation.z = 0.3; g.add(ant);
        return g;
      },
      [CABIN.MASCOT]() {
        const g = at(CABIN.MASCOT); mascot = new THREE.Group(); g.add(mascot);
        const fur = lam(0xb98a4e);
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.7, 4, 10), fur); body.position.y = 0.95; mascot.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), fur); head.position.y = 1.9; mascot.add(head);
        for (const sx of [-1, 1]) {
          const ear = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), fur); ear.position.set(sx * 0.3, 2.28, 0); mascot.add(ear);
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshBasicMaterial({ color: 0x111111 })); eye.position.set(sx * 0.15, 1.98, 0.37); mascot.add(eye);
          const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.45, 3, 6), fur); arm.position.set(sx * 0.58, 1.1, 0); arm.rotation.z = sx * 0.35; mascot.add(arm);
        }
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.04), lam(0xffffff)); tooth.position.set(0, 1.75, 0.41); mascot.add(tooth);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), lam(0x5a2f2a)); nose.position.set(0, 1.86, 0.4); mascot.add(nose);
        return g;
      },
      [CABIN.FLAG]() {
        const g = at(CABIN.FLAG);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, FLAG.TOP + 0.3, 6), lam(0xe9e6dc)); pole.position.y = (FLAG.TOP + 0.3) / 2; g.add(pole);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), lam(0xc9a13a)); knob.position.y = FLAG.TOP + 0.35; g.add(knob);
        flagCloth = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), new THREE.MeshLambertMaterial({ color: 0x2f9e55, side: THREE.DoubleSide }));
        flagCloth.position.set(0.65, FLAG.BOTTOM, 0); g.add(flagCloth);
        st.flag = 0; st.flagTo = 0;
        return g;
      },
    };

    let tier = 0, on = true;
    const apply = () => {
      for (let k = 1; k <= CABIN.FLAG; k++) {
        if (tier >= k && !built.has(k)) { const g = make[k](); root.add(g); built.set(k, g); }
        const g = built.get(k); if (g) g.visible = on && tier >= k;
      }
    };
    const play = kind => {
      if (kind === CABIN.HATS) { st.hat = 0; st.hatN++; hatMesh.material.color.setHex(HAT_COLOURS[st.hatN % HAT_COLOURS.length]); hatMesh.visible = true; ctx.SFX?.bell?.(880); }
      else if (kind === CABIN.RADIO) { st.tune = nextTune(st.tune); st.note = 0; st.noteT = 0; }
      else if (kind === CABIN.MASCOT) { st.wob = 0; ctx.SFX?.bell?.(660); ctx.feed?.(mascotLine(st.lines++), '#e8c27a'); }
      else if (kind === CABIN.FLAG) { st.flagTo = st.flagTo > 0.5 ? 0 : 1; ctx.SFX?.bell?.(440); }
    };
    return {
      show(v) { on = v; apply(); },
      onSnapshot(s) { const t = cabinTier(s?.up ?? ctx.crew?.()?.up); if (t !== tier) { tier = t; apply(); } },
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
