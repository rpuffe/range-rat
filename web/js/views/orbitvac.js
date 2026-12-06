// fb4-orbit: the space vacuum's look and sound (the rules are web/js/orbit.js VAC; the server takes the pieces).
// Owner: "for the orbit, we should have a space vaccuum. so we can pick up the balls in the orbital level".
//   * Yours: a chunky sci-fi nozzle on the camera (in place of the retriever while you float), its ring glowing while it
//     sucks, a cone of pale motes streaming into the mouth, and a kick as each piece pops in.
//   * Your crewmates': the same nozzle, bigger, in their hands while they float (views/orbit.js lifts them to the car).
//   * Every piece taken (the server's {t:'vac'} event) flies from its spot into the nozzle that took it, shrinks, pops.
// Xbox: everything is pooled and built once: one InstancedMesh for the flying pieces, one Points for the motes (only
// drawn while you suck, fewer on Low), shared materials, no allocation per frame, no lights.
import * as THREE from 'three';
import { VAC, LIFT, ORBIT, debrisSpot } from '../orbit.js';

const FLYERS = 12;                                  // pieces in flight at once (EVERY 0.35 s x FLY 0.45 s: two per Rat)
const TIP = new THREE.Vector3(0, 0, -0.36);         // the mouth, in the nozzle's own space
const FP_AT = new THREE.Vector3(0.3, -0.3, -0.62);  // the nozzle on the camera: low right, like the retriever
const MATE_AT = new THREE.Vector3(0.32, 1.1, -0.45); // in a crewmate's hands (their body space, facing -z)
const MATE_SCALE = 1.7;                             // bigger than life, so it reads across the disc
const ease = x => x * x * x;                        // sucked in: slow, then fast
const smooth = x => x * x * (3 - 2 * x);

let MATS = null;
function mats() {
  return MATS ??= {
    body: new THREE.MeshLambertMaterial({ color: 0x3a4250 }),
    trim: new THREE.MeshLambertMaterial({ color: 0xff8a1f, side: THREE.DoubleSide }),
    can: new THREE.MeshLambertMaterial({ color: 0xe8e2c8 }),
    dark: new THREE.MeshBasicMaterial({ color: 0x06080c }),
    hose: new THREE.MeshLambertMaterial({ color: 0x6b717c }),
  };
}

// The nozzle: a gunmetal barrel with orange fins, a flared orange mouth, a dark throat, a glowing ring, a canister at
// the back and a hose. Points down -z. `glow` is its own material (it pulses per owner).
function buildNozzle(low) {
  const M = mats(), seg = low ? 8 : 14, g = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = Math.PI / 2) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
  add(new THREE.CylinderGeometry(0.075, 0.09, 0.42, seg), M.body, 0, 0, -0.02);
  add(new THREE.CylinderGeometry(0.17, 0.085, 0.16, seg, 1, true), M.trim, 0, 0, -0.29);
  add(new THREE.CircleGeometry(0.15, seg), M.dark, 0, 0, -0.3, 0);
  add(new THREE.CylinderGeometry(0.11, 0.11, 0.2, seg), M.can, 0, 0, 0.26);
  for (let i = 0; i < 3; i++) {
    const f = add(new THREE.BoxGeometry(0.02, 0.09, 0.2), M.trim, 0, 0, -0.04, 0);
    f.rotation.z = i * Math.PI * 2 / 3; f.translateY(0.1);
  }
  const glow = new THREE.MeshBasicMaterial({ color: 0x5ff2ff });
  add(new THREE.TorusGeometry(0.1, 0.02, 6, seg), glow, 0, 0, -0.15, 0);
  const hose = add(new THREE.TorusGeometry(0.22, 0.025, 5, seg, Math.PI * 0.75), M.hose, 0.02, -0.2, 0.3, 0);
  hose.rotation.set(0, Math.PI / 2, Math.PI * 0.6);
  for (const m of g.children) { m.castShadow = false; m.frustumCulled = false; }
  g.userData.glow = glow;
  return g;
}
const GLOW_IDLE = new THREE.Color(0x1b5c66), GLOW_ON = new THREE.Color(0x7ff8ff), GLOW_POP = new THREE.Color(0xffffff);

export function createVacuum({ scene, camera, SFX, low = false }) {
  // ---- your nozzle, on the camera
  const fp = buildNozzle(low); fp.position.copy(FP_AT); fp.rotation.set(0.05, -0.1, 0); fp.visible = false;
  camera.add(fp);
  let kick = 0, run = 0, sucking = false, rush = 0;
  const loop = SFX?.vacLoop?.() ?? null;

  // ---- the motes: a cone of pale specks rushing into your mouth while you suck
  const NM = low ? 14 : 36;
  const mpos = new Float32Array(NM * 3), mu = new Float32Array(NM), ma = new Float32Array(NM), mr = new Float32Array(NM);
  for (let i = 0; i < NM; i++) { mu[i] = i / NM; ma[i] = (i * 2.39996) % (Math.PI * 2); mr[i] = 0.25 + 0.75 * ((i * 0.618) % 1); }
  const mgeo = new THREE.BufferGeometry(); mgeo.setAttribute('position', new THREE.BufferAttribute(mpos, 3));
  const motes = new THREE.Points(mgeo, new THREE.PointsMaterial({ color: 0xcff8ff, size: low ? 4 : 3, sizeAttenuation: false, transparent: true,
    opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  motes.frustumCulled = false; motes.visible = false; scene.add(motes);

  // ---- the flying pieces
  const fly = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, low ? 8 : 12, low ? 6 : 8),
    new THREE.MeshLambertMaterial({ color: 0xf4f4f0, emissive: 0x3a3a34 }), FLYERS);
  fly.count = 0; fly.frustumCulled = false; scene.add(fly);
  const flyers = Array.from({ length: FLYERS }, () => ({ on: false, who: null, t: 0, x: 0, y: 0, z: 0, spin: 0 }));

  // ---- crewmates' nozzles, pooled by id
  const mates = new Map();   // id -> { n: nozzle group, body }

  const T = { a: new THREE.Vector3(), b: new THREE.Vector3(), f: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3(),
    m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), e: new THREE.Euler() };
  const tipOf = (who, out) => {
    if (who === 'me') return fp.localToWorld(out.copy(TIP));
    const m = mates.get(who);
    if (m?.n.visible) return m.n.localToWorld(out.copy(TIP));
    return null;
  };

  return {
    fp,
    // Is a nozzle drawn for this owner? (views/orbit.js: mine while I float; a mate's while they float)
    setMine(on) { fp.visible = on; if (!on) { sucking = false; run = 0; } },
    setMate(id, body, on, open) {
      let m = mates.get(id);
      if (!m && !on) return;
      if (!m) { m = { n: buildNozzle(true), body: null }; m.n.scale.setScalar(MATE_SCALE); m.n.position.copy(MATE_AT); mates.set(id, m); }
      if (m.body !== body) { m.n.parent?.remove(m.n); body?.add(m.n); m.body = body; }
      m.n.visible = on;
      m.n.userData.glow.color.copy(open ? GLOW_ON : GLOW_IDLE);
    },
    dropMate(id) { const m = mates.get(id); if (m) { m.n.parent?.remove(m.n); mates.delete(id); } },
    setSucking(on) { if (on && !sucking) run = 0; sucking = on; },

    // The server took a piece: it flies from its spot into the nozzle of `who` ('me' or a mate id).
    onTaken(deb, who) {
      const f = flyers.find(x => !x.on) ?? flyers.reduce((a, b) => (a.t > b.t ? a : b));
      const s = debrisSpot(deb);
      f.on = true; f.who = who; f.t = 0; f.x = LIFT.x + s.x; f.y = ORBIT.TOP + s.y; f.z = LIFT.z + s.z; f.spin = deb;
    },

    tick(dt, t) {
      // your nozzle: the ring, the kick, the hum
      if (fp.visible) {
        kick = Math.max(0, kick - dt * 6);
        const pulse = sucking ? 0.75 + 0.25 * Math.sin(t * 22) : 0;
        fp.userData.glow.color.copy(GLOW_IDLE).lerp(GLOW_ON, pulse).lerp(GLOW_POP, Math.min(1, kick));
        fp.position.set(FP_AT.x + (sucking ? Math.sin(t * 41) * 0.004 : 0), FP_AT.y + (sucking ? Math.sin(t * 37) * 0.004 : 0), FP_AT.z + kick * 0.05);
      }
      rush = Math.max(0, rush - dt * 2);
      loop?.set(fp.visible && sucking ? 1 : 0, Math.min(1, rush));

      // the motes: from the far end of the cone to the mouth
      const showMotes = fp.visible && sucking;
      motes.visible = showMotes;
      if (showMotes) {
        tipOf('me', T.a);
        camera.getWorldDirection(T.f); T.r.crossVectors(T.f, camera.up).normalize(); T.u.crossVectors(T.r, T.f);
        const tanH = Math.tan(VAC.HALF);
        for (let i = 0; i < NM; i++) {
          mu[i] += dt * (1.6 + mr[i] * 0.8); if (mu[i] >= 1) mu[i] -= 1;
          const k = ease(mu[i]), far = VAC.REACH * (0.35 + 0.65 * mr[i]), side = far * tanH * mr[i];
          const sx = Math.cos(ma[i] + t * 1.5) * side, sy = Math.sin(ma[i] + t * 1.5) * side * 0.6;
          const ox = T.a.x + T.f.x * far + T.r.x * sx + T.u.x * sy, oy = T.a.y + T.f.y * far + T.r.y * sx + T.u.y * sy, oz = T.a.z + T.f.z * far + T.r.z * sx + T.u.z * sy;
          mpos[i * 3] = ox + (T.a.x - ox) * k; mpos[i * 3 + 1] = oy + (T.a.y - oy) * k; mpos[i * 3 + 2] = oz + (T.a.z - oz) * k;
        }
        mgeo.attributes.position.needsUpdate = true;
        motes.material.opacity = 0.7;
      }

      // the flying pieces
      let n = 0;
      for (const f of flyers) {
        if (!f.on) continue;
        f.t += dt;
        const to = tipOf(f.who, T.b);
        const u = Math.min(1, f.t / VAC.FLY);
        if (!to || u >= 1) {
          f.on = false;
          if (to && f.who === 'me') { kick = 1; rush = Math.min(1.5, rush + 0.5); SFX?.vacPop?.(run++); }
          continue;
        }
        const k = ease(u), wob = Math.sin(u * Math.PI) * 0.25;
        T.a.set(f.x + (to.x - f.x) * k + Math.sin(t * 9 + f.spin) * wob, f.y + (to.y - f.y) * k + Math.cos(t * 9 + f.spin) * wob, f.z + (to.z - f.z) * k);
        T.e.set(t * 7 + f.spin, t * 5, 0); T.q.setFromEuler(T.e);
        T.s.setScalar(1 - 0.7 * smooth(u));
        fly.setMatrixAt(n++, T.m.compose(T.a, T.q, T.s));
      }
      fly.count = n;
      if (n) fly.instanceMatrix.needsUpdate = true;
    },
  };
}
