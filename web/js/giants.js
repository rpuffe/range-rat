// The Last Bucket's giant balls, drawn (owner wave 4, design/fb4-finale.md; the rules are giantrules.js).
//   const g = createGiants(scene, { ballTexture });
//   g.lift(balls)          the range's balls float up and fade (one Points cloud, one draw call, ~2.4 s)
//   g.land(x, z, near)     a giant lands: the dust burst and an earthquake shake (near: 0..1, by distance)
//   g.place(no, x, y, z)   where giant `no` is this frame (y: its centre); g.hide(no) when it is nowhere
//   g.tick(dt, calm)       per frame; returns the camera shake (a Vector3; zero when still). calm: reduce motion
// Cheap: four spheres built on the first Last Bucket (one shared white material, Ball No. 1's gold one with its light),
// a dust ring and a puff of points per landing, all freed when they fade.
import * as THREE from 'three';
import { GIANT } from './giantrules.js';

const LIFT_MAX = 600;      // balls lifted at most (the rest just go)
const LIFT_SECS = 2.4;
export const QUAKE = Object.freeze({ SECS: 1.1, AMP: 0.32, HZ: 13, CALM: 0 });   // shake length, metres at the peak, wobble rate; CALM: reduce motion's share

export function createGiants(scene, { ballTexture } = {}) {
  const group = new THREE.Group(); group.name = 'giants'; scene.add(group);
  let meshes = null;
  function build() {
    meshes = [];
    const geo = new THREE.SphereGeometry(GIANT.R, 28, 18);
    const tex = ballTexture?.();
    const gold = new THREE.MeshStandardMaterial({ color: 0xffe08a, map: tex ?? null, emissive: 0xffc04a, emissiveMap: tex ?? null, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.55 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf7f5ee, roughness: 0.45, metalness: 0 });
    for (let i = 0; i < GIANT.MAX; i++) {
      const m = new THREE.Mesh(geo, i === 0 ? gold : white);
      m.name = 'giant-' + (i + 1); m.visible = false; m.castShadow = true; group.add(m);
      meshes.push(m);
    }
    const light = new THREE.PointLight(0xffd878, 5, 12, 2); light.position.y = 0.2; meshes[0].add(light);
  }
  function place(no, x, y, z, spin = 0) {
    if (!meshes) build();
    const m = meshes[no - 1]; if (!m) return;
    m.visible = true; m.position.set(x, y, z); if (spin) m.rotation.y += spin;
  }
  function hide(no) { const m = meshes?.[no - 1]; if (m) m.visible = false; }
  const gold = () => meshes?.[0] ?? null;

  // ---- the lift: the range's balls rise and fade ----
  let lift = null;
  function liftAway(balls) {
    endLift();
    const pts = [];
    for (const b of balls) { if (b.hidden || b.sunk || b.kind === 'one') continue; pts.push(b.x, Math.max(0.06, b.y ?? 0.06), b.z); if (pts.length >= LIFT_MAX * 3) break; }
    if (!pts.length) return 0;
    const n = pts.length / 3, pos = new Float32Array(pts), v = new Float32Array(n);
    for (let i = 0; i < n; i++) v[i] = 1.5 + Math.random() * 3.5;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xfff4d0, size: 0.22, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
    const p = new THREE.Points(g, mat); p.frustumCulled = false; group.add(p);
    lift = { p, v, t: 0 };
    return n;
  }
  function endLift() { if (!lift) return; group.remove(lift.p); lift.p.geometry.dispose(); lift.p.material.dispose(); lift = null; }

  // ---- landing: dust (a ring and a puff) and the quake ----
  const dust = [];
  let quakeT = 0, quakeAmp = 0;
  function land(x, z, near = 1) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 40), new THREE.MeshBasicMaterial({ color: 0xd9c6a3, transparent: true, opacity: 0.85, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.07, z); group.add(ring);
    const n = 40, pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 4;
      pos[i * 3] = x; pos[i * 3 + 1] = 0.15; pos[i * 3 + 2] = z;
      vel[i * 3] = Math.cos(a) * s; vel[i * 3 + 1] = 1 + Math.random() * 2.5; vel[i * 3 + 2] = Math.sin(a) * s;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const puff = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcdb892, size: 0.9, transparent: true, opacity: 0.8, depthWrite: false }));
    puff.frustumCulled = false; group.add(puff);
    dust.push({ ring, puff, vel, t: 0 });
    quakeT = QUAKE.SECS; quakeAmp = Math.max(quakeAmp * (quakeT / QUAKE.SECS), QUAKE.AMP * (0.35 + 0.65 * Math.max(0, Math.min(1, near))));
  }

  const shake = new THREE.Vector3();
  let clock = 0;
  function tick(dt, calm = false) {
    clock += dt;
    if (lift) {
      lift.t += dt;
      const a = lift.p.geometry.attributes.position, k = lift.t / LIFT_SECS;
      for (let i = 0; i < lift.v.length; i++) a.array[i * 3 + 1] += lift.v[i] * dt * (1 + lift.t * 2.2);
      a.needsUpdate = true;
      lift.p.material.opacity = Math.max(0, 1 - k * k);
      lift.p.material.color.setRGB(1, 0.95 - 0.15 * k, 0.8 - 0.4 * k);
      if (k >= 1) endLift();
    }
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i]; d.t += dt; const k = d.t / 1.6;
      d.ring.scale.setScalar(1 + k * 9); d.ring.material.opacity = Math.max(0, 0.85 * (1 - k));
      const a = d.puff.geometry.attributes.position;
      for (let j = 0; j < d.vel.length; j += 3) {
        d.vel[j + 1] -= 3.5 * dt; d.vel[j] *= 1 - 1.8 * dt; d.vel[j + 2] *= 1 - 1.8 * dt;
        a.array[j] += d.vel[j] * dt; a.array[j + 1] = Math.max(0.05, a.array[j + 1] + d.vel[j + 1] * dt); a.array[j + 2] += d.vel[j + 2] * dt;
      }
      a.needsUpdate = true; d.puff.material.opacity = Math.max(0, 0.8 * (1 - k));
      if (k >= 1) { group.remove(d.ring, d.puff); d.ring.geometry.dispose(); d.ring.material.dispose(); d.puff.geometry.dispose(); d.puff.material.dispose(); dust.splice(i, 1); }
    }
    // The quake: two smooth wobbles (no per-frame random jitter: readable on a TV), fading out on a gentle square curve.
    if (quakeT > 0 && !calm) {
      quakeT = Math.max(0, quakeT - dt);
      const f = (quakeT / QUAKE.SECS) ** 2, a = quakeAmp * f, w = clock * QUAKE.HZ * Math.PI * 2;
      shake.set(Math.sin(w) * 0.6 * a, Math.sin(w * 1.37 + 1.1) * a, Math.sin(w * 0.83 + 2.3) * 0.4 * a);
      if (quakeT === 0) quakeAmp = 0;
    } else { if (calm) { quakeT = 0; quakeAmp = 0; } shake.set(0, 0, 0); }
    return shake;
  }
  return { place, hide, gold, lift: liftAway, land, tick, get quaking() { return quakeT > 0; } };
}
