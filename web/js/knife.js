// The first-person knife (fb4-tools, owner wave 4), in its photo skin (knifeskin.js, fb4-skin). fb4-knife2: two tiers,
// each with its own model and motions; update()'s `knife` says which is out (hand.js knifeTier).
//   tier 2, the karambit (karambit.js): the Fade over a steel-plate photo on the blade, leather on the grip and ring.
//     Held reverse-grip on the left: the ring round the index finger on top of the fist, the claw curving down and out.
//     swing()    a hooked slash: the fist rakes across and the claw hooks down and back (KNIFE.ANIM).
//     inspect()  the twirl: two spins round the finger ring (INSPECT.SECS).
//   tier 1, the standard knife (stdknife.js): plain steel on the same plate photo, a leather grip. Held forward-grip on
//     the left, the blade up and leaning forward.
//     swing()    a straight stab: the fist punches forward and back, the blade levelled at the target.
//     inspect()  the look-over: the knife comes up and in, turns over to show its other face, and goes back (STD_INSPECT).
// The inspect plays when the knife comes out and after INSPECT.IDLE s standing still with it out. Transforms only; a
// swing or putting the knife away cuts it.
// Cost while shown: two meshes, the two shared skin materials, no per-frame allocation. The model not out is hidden (the
// standard knife's meshes are built the first time it is shown).
import * as THREE from 'three';
import { KNIFE, knifeTier } from './hand.js';
import { KARAMBIT } from './karambit.js';
import { skinnedKarambit, skinnedStdKnife } from './knifeskin.js';

export const INSPECT = { SECS: 1.1, SPINS: 2, IDLE: 8 };
export const STD_INSPECT = { SECS: 1.5 };
const SCALE = 1.25;   // the frame is real-size; up close to the camera it reads at about this
const ease = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;

export function createKnifeView(camera) {
  const g = new THREE.Group(); g.visible = false; g.name = 'knife'; g.scale.setScalar(SCALE);
  // the karambit: spun round its finger ring by the pivot
  const pivot = new THREE.Group(); pivot.position.set(KARAMBIT.RING.x, KARAMBIT.RING.y, 0); g.add(pivot);   // the finger
  const body = new THREE.Group(); body.position.set(-KARAMBIT.RING.x, -KARAMBIT.RING.y, 0); pivot.add(body);
  const kar = skinnedKarambit(); body.add(kar);
  for (const m of kar.children) m.frustumCulled = false;
  // the standard knife: turned over about its own long axis (y) by `turn`
  const turn = new THREE.Group(); turn.visible = false; g.add(turn);
  let std = null;
  g.frustumCulled = false;
  camera.add(g);
  let t = -1, it = -1, shown = false, idleT = 0, lx = 0, lz = 0, tier = 2;
  const secs = () => (tier >= 2 ? INSPECT.SECS : STD_INSPECT.SECS);
  function setTier(k) {
    tier = k;
    if (k < 2 && !std) { std = skinnedStdKnife(); for (const m of std.children) m.frustumCulled = false; turn.add(std); }
    pivot.visible = k >= 2; turn.visible = k < 2;
  }
  return {
    group: g,
    swing() { t = 0; it = -1; idleT = 0; },
    inspect() { if (t < 0) { it = 0; idleT = 0; } },
    get swinging() { return t >= 0; },
    get inspecting() { return it >= 0; },
    get tier() { return tier; },
    // visible: is the knife the hand item right now. time: seconds (any clock) for the idle bob. knife: the crew's tier.
    update(dt, visible, time = 0, knife = 2) {
      if (visible !== shown) { shown = visible; g.visible = visible; }
      if (!visible) { t = -1; it = -1; idleT = 0; return; }
      const want = Math.max(1, knifeTier(knife));
      if (want !== tier || (want < 2 && !std)) setTier(want);
      if (t >= 0) { t += dt; if (t >= KNIFE.ANIM) t = -1; }
      if (it >= 0) { it += dt; if (it >= secs()) it = -1; }
      // standing still (the camera has not moved) with the knife out for INSPECT.IDLE s: inspect it
      const moved = Math.abs(camera.position.x - lx) + Math.abs(camera.position.z - lz) > 0.002;
      lx = camera.position.x; lz = camera.position.z;
      idleT = moved || t >= 0 || it >= 0 ? 0 : idleT + dt;
      if (idleT >= INSPECT.IDLE) { it = 0; idleT = 0; }
      const s = t >= 0 ? Math.min(1, t / KNIFE.ANIM) : 0, k = t >= 0 ? Math.sin(s * Math.PI) : 0;   // the swing, out and back
      const u = it >= 0 ? it / secs() : 0, lift = it >= 0 ? Math.sin(u * Math.PI) : 0;
      const idle = Math.sin(time * 1.7) * 0.012;
      if (tier >= 2) {
        const h = t >= 0 ? Math.sin(s * Math.PI * 2) : 0;      // the slash's hook: down, then back up
        // the twirl drops the fist a little and pushes it out, so the claw's circle round the ring stays low on screen
        g.position.set(-0.26 + 0.4 * k + 0.03 * lift, -0.15 + idle - 0.06 * h - 0.07 * lift, -0.52 - 0.1 * k - 0.08 * lift);
        g.rotation.set(0.2 + 0.5 * k, Math.PI - 0.45 - 0.6 * k, 0.15 - 1.4 * k + 0.6 * h);
        pivot.rotation.z = it >= 0 ? -Math.PI * 2 * INSPECT.SPINS * ease(u) : 0;   // round the finger ring
      } else {
        // the stab: forward along the view and a little in, the blade tipped level; the look-over: up and in, more
        // upright, and a half turn over about the blade, out and back
        g.position.set(-0.24 + 0.12 * k + 0.1 * lift, -0.22 + idle + 0.03 * k + 0.07 * lift, -0.5 - 0.22 * k);
        g.rotation.set(-0.55 - 0.95 * k + 0.3 * lift, 0.35 - 0.2 * k + 0.5 * lift, -0.3 + 0.15 * k);
        turn.rotation.y = it >= 0 ? Math.PI * Math.sin(Math.PI * ease(u)) : 0;
      }
    },
  };
}
