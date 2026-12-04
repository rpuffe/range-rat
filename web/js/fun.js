// Wave 3, the fun lane (design/fb3-fun.md): the feel wins that funrules.js decides, drawn and played here.
// main.js owns four calls: fun.event(e) for every server event, fun.pick() on your own hand pickup, fun.hop(ev) with the
// jump's 'launch' / 'land', and fun.tick(dt, st) once a frame after the camera is placed.
//
// Perf (Xbox first): one pooled THREE.Points of gold coins (FUN.HAUL.MAX points, one draw call only while coins fly, no
// allocation after creation, half the coins on Low); the goal's confetti is the shared pool (confetti.js); the view's
// width rebuilds the projection only while it is changing; no DOM at all. Sounds are short Web Audio one-shots (sfx.js).
import * as THREE from 'three';
import { FUN, fovKick, easeFov, hopDip, haulCoins, buyChime, gearSound, stepSqueak, gate } from './funrules.js';
import { stepSweep } from './sweep.js';
import { SHOP_BY_ID, SIM } from './sim.js';
import { confettiCount } from './confetti.js';

const COIN = { G: 11, BOUNCE: 0.35, FLOOR: 0.04, SIZE: 0.24, LIFE: 2.2, SPEED: 2.4, UP: 8.5 };

function createCoins(scene, max = FUN.HAUL.MAX) {
  const pos = new Float32Array(max * 3), vel = new Float32Array(max * 3), life = new Float32Array(max);
  for (let i = 0; i < max; i++) pos[i * 3 + 1] = -999;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffd23f, size: COIN.SIZE, sizeAttenuation: true, depthWrite: false }));
  pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 5; pts.name = 'funCoins';
  scene.add(pts);
  let head = 0, alive = 0;
  function burst(x, y, z, n) {
    for (let j = 0; j < Math.min(n, max); j++) {
      const i = head; head = (head + 1) % max;
      if (life[i] <= 0) alive++;
      const a = Math.random() * Math.PI * 2, s = COIN.SPEED * (0.3 + Math.random() * 0.7);
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      vel[i * 3] = Math.cos(a) * s; vel[i * 3 + 1] = COIN.UP * (0.7 + Math.random() * 0.5); vel[i * 3 + 2] = Math.sin(a) * s;
      life[i] = COIN.LIFE * (0.8 + Math.random() * 0.2);
    }
    pts.visible = alive > 0;
    geo.attributes.position.needsUpdate = true;
  }
  function tick(dt) {
    if (alive <= 0) return;
    const d = Math.min(0.05, dt);
    for (let i = 0; i < max; i++) {
      if (life[i] <= 0) continue;
      life[i] -= d;
      if (life[i] <= 0) { pos[i * 3 + 1] = -999; alive--; continue; }
      vel[i * 3 + 1] -= COIN.G * d;
      pos[i * 3] += vel[i * 3] * d; pos[i * 3 + 1] += vel[i * 3 + 1] * d; pos[i * 3 + 2] += vel[i * 3 + 2] * d;
      if (pos[i * 3 + 1] < COIN.FLOOR) { pos[i * 3 + 1] = COIN.FLOOR; vel[i * 3 + 1] = -vel[i * 3 + 1] * COIN.BOUNCE; vel[i * 3] *= 0.6; vel[i * 3 + 2] *= 0.6; }
    }
    pts.visible = alive > 0;
    geo.attributes.position.needsUpdate = true;
  }
  return { burst, tick, points: pts, get alive() { return alive; } };
}

// opts: { scene, camera, confetti (sharedConfetti), SFX, meId(), crew(), low(), reduceMotion(), at: the return {x, z} }
export function createFun({ scene, camera, confetti, SFX, meId, crew, low, reduceMotion, at = SIM.STAND }) {
  const coins = createCoins(scene);
  const fwd = new THREE.Vector3();
  const haulGate = {}, gearGate = {}, dashGate = {}, sweepSt = { n: 0, last: null }, squeakSt = { walk: 0, last: null };
  let fovApplied = 0, fovNow = 0, landT = -1, wasSprint = false;
  const kickIn = { sprinting: false, moving: false, shoes: 0, driving: false, turbo: false, reduceMotion: false };   // reused: no per-frame object
  const clock = () => performance.now() / 1000;

  function event(e) {
    if (e.t === 'buy') {
      const item = SHOP_BY_ID[e.id], top = !!item && e.level >= item.tiers.length - 1;
      SFX.till?.(buyChime({ level: e.level, top, mine: e.by === meId() }));
    } else if (e.t === 'goal') {
      camera.getWorldDirection(fwd);
      const p = camera.position;
      confetti?.burst(p.x + fwd.x * 4, p.y + 0.9, p.z + fwd.z * 4, { n: confettiCount(low() ? FUN.GOAL.LOW_N : FUN.GOAL.N, low(), FUN.GOAL.LOW_N), secs: 2.4, speed: 5, up: 1.5 });
    } else if (e.t === 'cash') {
      const n = haulCoins(e.n, e.kind, low());
      if (n > 0 && gate(haulGate, clock(), FUN.HAUL.GAP)) coins.burst(at.x, 1.8, at.z, n);
    }
  }

  // Your own hand pickup (not a dive grab): the gear's sound below the sweep's blip.
  function pick() {
    const now = clock(), n = stepSweep(sweepSt, now);
    const s = gearSound(crew()?.up?.gear, n, SFX.SWEEP_SOUND?.FROM ?? 5);
    if (!s || !gate(gearGate, now, FUN.GEAR.GAP)) return;
    if (s === 'click') SFX.tubeClick?.(); else SFX.plunk?.();
  }

  function hop(ev) {
    if (ev === 'land') { landT = 0; SFX.land?.(); }
  }

  // st: { x, z, foot, sprinting, driving, turbo, block } (foot: walking on dry land, up and playing; block: CCTV, the reveal or the Deck Cam owns the camera this frame).
  // Moving is read from how far you went (any input: keys, stick, a push).
  let lastX = null, lastZ = null;
  function tick(dt, st) {
    coins.tick(dt);
    const moved = lastX == null || dt <= 0 ? 0 : Math.hypot(st.x - lastX, st.z - lastZ) / dt;
    lastX = st.x; lastZ = st.z;
    st.moving = moved > 0.6 && moved < 40;   // 40 m/s: a teleport (a respawn, the dock), not a walk
    const now = clock(), shoes = crew()?.up?.shoes ?? 0;
    // The dash and the squeak, on foot only.
    const sprint = st.foot && !st.driving && st.sprinting && st.moving;
    if (sprint && !wasSprint && gate(dashGate, now, 1.2)) SFX.dash?.(shoes);
    wasSprint = sprint;
    if (st.foot && !st.driving && stepSqueak(squeakSt, !!st.moving, shoes, now, dt)) SFX.squeak?.();
    else if (!st.foot) squeakSt.walk = 0;
    // The landing's dip (the camera was placed this frame, so this is an offset, not a drift).
    if (landT >= 0) { landT += dt; if (!st.driving) camera.position.y -= hopDip(landT); if (landT > FUN.HOP.SECS) landT = -1; }
    // The view's width.
    if (st.block) return;
    kickIn.sprinting = !!st.sprinting; kickIn.moving = !!st.moving; kickIn.shoes = shoes; kickIn.driving = !!st.driving; kickIn.turbo = !!st.turbo; kickIn.reduceMotion = !!reduceMotion();
    fovNow = easeFov(fovNow, fovKick(kickIn), dt);
    if (Math.abs(fovNow - fovApplied) >= FUN.FOV.EPS || (fovNow === 0 && fovApplied !== 0)) {
      camera.fov += fovNow - fovApplied; fovApplied = fovNow;
      camera.updateProjectionMatrix();
    }
  }

  const api = { event, pick, hop, tick, coins, get fov() { return fovApplied; } };
  if (/[?&]debug\b/.test(globalThis.location?.search ?? '')) globalThis.__rrFun = api;   // ?debug: headless checks drive it (design/fb3-fun.md)
  return api;
}
