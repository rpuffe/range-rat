// The first-person knife (fb4-tools, owner wave 4): a karambit (karambit.js), original and authored in code, with the
// wave 2 "Fade" canvas gradient (violet at the hilt through magenta, orange and gold to cyan at the tip) that slowly
// shimmers; a dark slim grip and finger ring. Held reverse-grip on the left (the right hand holds the retriever or
// bucket): the ring round the index finger on top of the fist, the claw curving down and out from the bottom of it.
//   swing()    a hooked slash: the fist rakes across and the claw hooks down and back (KNIFE.ANIM).
//   inspect()  the twirl: two spins round the finger ring (INSPECT.SECS). It plays when the knife comes out and after
//              INSPECT.IDLE s standing still with it out. Transforms only; a swing or putting the knife away cuts it.
// Cost while shown: three meshes, two shared materials, no per-frame allocation.
import * as THREE from 'three';
import { KNIFE } from './hand.js';
import { KARAMBIT, karambitGeometry, bladeT } from './karambit.js';

const FADE = ['#5b2bd6', '#d8239a', '#ff7a1a', '#ffd23f', '#2de2e6'];
export const INSPECT = { SECS: 1.1, SPINS: 2, IDLE: 8 };
const SCALE = 1.25;   // the frame is real-size; up close to the camera it reads at about this
const ease = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;

export function createKnifeView(camera) {
  const g = new THREE.Group(); g.visible = false; g.name = 'knife'; g.scale.setScalar(SCALE);
  const pivot = new THREE.Group(); pivot.position.set(KARAMBIT.RING.x, KARAMBIT.RING.y, 0); g.add(pivot);   // the finger
  const body = new THREE.Group(); body.position.set(-KARAMBIT.RING.x, -KARAMBIT.RING.y, 0); pivot.add(body);
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 128;
  const c = cv.getContext('2d');
  const grad = c.createLinearGradient(0, 128, 0, 0);
  FADE.forEach((col, i) => grad.addColorStop(i / (FADE.length - 1), col));
  c.fillStyle = grad; c.fillRect(0, 0, 16, 128);
  c.fillStyle = 'rgba(255,255,255,0.22)';   // the fade's fine diagonal grain
  for (let y = 0; y < 128; y += 8) c.fillRect(0, y, 16, 2);
  const tex = new THREE.CanvasTexture(cv);
  const bladeMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
  const dark = new THREE.MeshBasicMaterial({ color: 0x1b1b22 });
  const geo = karambitGeometry();
  const p = geo.blade.attributes.position, uv = geo.blade.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5, bladeT(p.getX(i), p.getY(i)));   // the gradient runs hilt -> tip along the claw
  const parts = [new THREE.Mesh(geo.blade, bladeMat), new THREE.Mesh(geo.grip, dark), new THREE.Mesh(geo.ring, dark)];
  for (const m of parts) { m.frustumCulled = false; body.add(m); }
  g.frustumCulled = false;
  camera.add(g);
  let t = -1, it = -1, shown = false, idleT = 0, lx = 0, lz = 0;
  return {
    group: g,
    swing() { t = 0; it = -1; idleT = 0; },
    inspect() { if (t < 0) { it = 0; idleT = 0; } },
    get swinging() { return t >= 0; },
    get inspecting() { return it >= 0; },
    // visible: is the knife the hand item right now. time: seconds (any clock) for the shimmer.
    update(dt, visible, time = 0) {
      if (visible !== shown) { shown = visible; g.visible = visible; }
      if (!visible) { t = -1; it = -1; idleT = 0; return; }
      if (t >= 0) { t += dt; if (t >= KNIFE.ANIM) t = -1; }
      if (it >= 0) { it += dt; if (it >= INSPECT.SECS) it = -1; }
      // standing still (the camera has not moved) with the knife out for INSPECT.IDLE s: twirl it
      const moved = Math.abs(camera.position.x - lx) + Math.abs(camera.position.z - lz) > 0.002;
      lx = camera.position.x; lz = camera.position.z;
      idleT = moved || t >= 0 || it >= 0 ? 0 : idleT + dt;
      if (idleT >= INSPECT.IDLE) { it = 0; idleT = 0; }
      const k = t >= 0 ? Math.sin(Math.min(1, t / KNIFE.ANIM) * Math.PI) : 0;          // the slash, out and back
      const h = t >= 0 ? Math.sin(Math.min(1, t / KNIFE.ANIM) * Math.PI * 2) : 0;      // its hook: down, then back up
      const u = it >= 0 ? it / INSPECT.SECS : 0, lift = it >= 0 ? Math.sin(u * Math.PI) : 0;
      const idle = Math.sin(time * 1.7) * 0.012;
      // the twirl drops the fist a little and pushes it out, so the claw's circle round the ring stays low on screen
      g.position.set(-0.26 + 0.4 * k + 0.03 * lift, -0.15 + idle - 0.06 * h - 0.07 * lift, -0.52 - 0.1 * k - 0.08 * lift);
      g.rotation.set(0.2 + 0.5 * k, Math.PI - 0.45 - 0.6 * k, 0.15 - 1.4 * k + 0.6 * h);
      pivot.rotation.z = it >= 0 ? -Math.PI * 2 * INSPECT.SPINS * ease(u) : 0;   // round the finger ring
      tex.offset.y = Math.sin(time * 0.9) * 0.07;   // the shimmer
    },
  };
}
