// The crowd: the client's view of the customer lifecycle (see customers.js).
// It never decides anything. Each snapshot hands it the per-mat states; every
// frame it places each customer from custPos(state, t0, t) and drives a people.js
// figure: walk with a bucket, grab it at the stand, set it down, swing when the mat
// fires a ball, sulk on a refusal, walk out.
//
// Budget: at most `maxFull` full people.js figures (rank(): near, on my level, ahead of me), the rest are
// low-poly golfers, all of them ONE instanced draw (wave 2 perf lane: they were a draw call each). Nothing casts a shadow. Full figures animate every frame within
// `nearM` metres of the camera and every third frame beyond.
//
//   const crowd = createCrowd({ scene, people: { buildPerson, animatePerson, SWING_IMPACT, SWING_SECS } });
//   crowd.sync(snap.mats, snap.ct);          // on every snapshot (cheap)
//   crowd.update(dt, camera);                // every frame
//   crowd.onMatShot(i);                      // when a ball leaves mat i
//   crowd.stage(n);                          // the finale: n regulars swinging, snapshots ignored; stage(0) ends it
//   crowd.clear();                           // new shift / phase reset

import * as THREE from 'three';
import { distantGolfer, golferMaterial } from './pocketmuni.js';
import { seedColors } from './people.js';
import { bagForLook } from './baykit.js';
import { custPos, CUST } from './customers.js';
import { uploadFirst } from './upload.js';

const LOOKS = 64;        // different customers
const RANK = { EVERY: 0.2, STICK: 5, HEIGHT: 4, BEHIND: 14 };   // s between passes; metres: a full figure's hold on its place, a metre of height, the far side of the camera
const TURN = 7;          // rad/s a figure may turn
const STRIDE = { RAD_M: 4.1, SWING: 0.48, CALM: 0.3 };   // the simple golfer's walk: phase per metre, so the feet keep up with the ground; the legs' swing (rad), and with Reduce Motion
const CHASE = 3;         // m/s a figure may close on its deterministic spot (absorbs snapshot jitter)

export function createCrowd({ scene, people, shade, maxFull: maxFull0 = 14, nearM: nearM0 = 50, farM = 180 }) {
  let maxFull = maxFull0, nearM = nearM0;               // setBudget() lowers them live (perf.js: Xbox / Graphics Low / Auto)
  const { buildPerson, animatePerson, SWING_IMPACT, SWING_SECS } = people;
  const release = p => { root.remove(p.root); people.releasePerson?.(p); };   // recs #8: its looks' geometry may be evicted once nobody holds it
  const root = new THREE.Group(); root.name = 'crowd'; scene.add(root);
  const figs = new Map();                              // cust id -> figure
  let t = 0, synced = false, frame = 0, rankT = 0, staged = 0, swung = 0;
  let bitsFn = null;                                     // living/regulars.js: (f, t) -> null | { mode, k, yaw, lean, roll, hop, speed } (a customer's little bit)
  const EACH = { cust: 0, mat: 0, st: '', x: 0, y: 0, z: 0, yaw: 0, look: 0, full: false };
  const liteGeo = distantGolfer();
  const LITE_MAX = 128;
  const lites = new THREE.InstancedMesh(liteGeo, golferMaterial(), LITE_MAX);
  lites.name = 'crowd-lites'; lites.count = 0; lites.frustumCulled = false; lites.castShadow = false; lites.receiveShadow = false;
  const perLite = (name, n = 3) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(LITE_MAX * n), n); liteGeo.setAttribute(name, a); return a; };
  const pose = perLite('aPose'), skins = perLite('aSkin'), pants = perLite('aPants'), hats = perLite('aHat');
  lites.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(LITE_MAX * 3), 3);
  root.add(lites);
  const looks = Array.from({ length: LOOKS }, (_, i) => { const c = seedColors('c' + i), of = h => new THREE.Color(h); return { shirt: of(c.shirt), pants: of(c.pants), skin: of(c.skin), head: of(c.head), hat: c.hat ? 1 : 0 }; });
  const worn = new Int8Array(LITE_MAX).fill(-1);          // the look each slot is painted in
  function dress(i, look) {
    if (worn[i] === look) return;
    const c = looks[worn[i] = look];
    c.shirt.toArray(lites.instanceColor.array, i * 3); c.skin.toArray(skins.array, i * 3); c.pants.toArray(pants.array, i * 3); c.head.toArray(hats.array, i * 3);
    lites.instanceColor.needsUpdate = skins.needsUpdate = pants.needsUpdate = hats.needsUpdate = true;
  }
  // The simple golfer's swing, in radians: the club is at the top when the ball leaves (onMatShot), as on the full figure.
  function liteSwing(s) {
    if (s < 0 || s > 1.1) return 0;
    if (s < 0.12) return 2 * s / 0.12;
    if (s < 0.3) return 2 - 4.2 * (s - 0.12) / 0.18;
    return s < 0.6 ? -2.2 : -2.2 * (1.1 - s) / 0.5;
  }
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0);
  // A lite is a slot in the instanced golfers: { visible }, placed each frame by update().
  const makeLite = () => ({ visible: false });
  function makeFull(f) {
    const p = buildPerson({ seed: 'c' + (f.look % LOOKS) });
    p.setClub(f.st === 'playing', f.look % 2 ? 'iron' : 'driver');
    // Reuse the bay bag on the walk in and out, in place of the loose club.
    const bag = p.parts.bag;
    bag.geometry = bagForLook(f.look);
    bag.position.set(0.23,-0.31,-0.29);
    bag.scale.setScalar(0.87);
    bag.rotation.set(-0.18,Math.PI,-0.37);
    p.setCarry(f.carry ? 'bucket' : 'none');
    p.root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    p.root.rotation.order = 'YXZ';   // a bit's lean tips the figure about its own axis, whichever way it has turned
    p.root.visible = false; root.add(p.root); return p;
  }
  function upsert(cust, mat, st, t0, look, hold) {
    let f = figs.get(cust);
    if (!f) {
      f = { cust, mat, st, t0, look, hold, x: 0, y: 0, z: 0, yaw: 0, carry: false, k: -1, shot: -99, acc: 0, speed: 0, lite: null, person: null, placed: false, d: 0, pick: false, address: st === 'playing' ? 1 : 0, mug: 0, step: cust };
      figs.set(cust, f);
    } else { f.mat = mat; f.st = st; f.t0 = t0; f.hold = hold; }
    return f;
  }
  function drop(f) {
    f.lite = null;
    if (f.person) { release(f.person); f.person = null; }
    figs.delete(f.cust);
  }

  // Per snapshot: mats[i] = { cust, st, t0, look, inc: {cust, look, t0} | null }, serverT = the shared clock.
  function sync(mats, serverT) {
    if (staged) return;
    if (!synced || Math.abs(serverT - t) > 0.75) { t = serverT; synced = true; } else t += (serverT - t) * 0.25;
    const seen = new Set();
    mats.forEach((w, i) => {
      if (!w) return;
      const taken = w.st === 'playing' || w.st === 'sulk';
      // Council round 10 #3: an upper-bay drinker who fell off the deck is gone at once (views/deck.js plays the fall).
      if (w.st === 'fell') { const f = figs.get(w.cust); if (f) drop(f); }
      else if (w.cust && w.st && w.st !== 'empty') { const f = upsert(w.cust, i, w.st, w.t0, w.look, false); f.mug = w.mug | 0; seen.add(w.cust); }
      if (w.inc) { upsert(w.inc.cust, i, 'arrive', w.inc.t0, w.inc.look, taken).wb = !!w.inc.wb; seen.add(w.inc.cust); }
    });
    for (const f of [...figs.values()]) {
      if (!figs.has(f.cust) || seen.has(f.cust) || f.st === 'leave') continue;
      if (f.st === 'arrive' && f.wb) { f.st = 'leave'; f.t0 = t; f.basket = true; }   // owner playtest 3 §3.3: no bucket, walk out
      else if (f.st === 'arrive') drop(f);               // the mat closed on them
      else { f.st = 'leave'; f.t0 = t; }                 // vanished from the wire mid-play: walk out
    }
  }

  // The finale's regulars: a customer on each of the first n mats, swinging in turn, whatever the server says (the range
  // has closed by then). stage(0) sends them home and the snapshots take over again.
  function stage(n) {
    clear(); staged = n; rankT = 0;
    for (let i = 0; i < n; i++) upsert(-1 - i, i, 'playing', t - CUST.SETUP, i * 7 + 3, false);
  }

  // A provider that throws is dropped: the customers carry on as before.
  function askBit(f) { try { return bitsFn(f, t); } catch (e) { console.warn('[crowd] bits', e); bitsFn = null; return null; } }

  function onMatShot(i) {
    for (const f of figs.values()) if (f.mat === i && f.st === 'playing') { f.k = SWING_IMPACT * 0.8; f.shot = t; }   // a real swing always cancels a bit
  }

  // The maxFull customers who show most get a full figure: near, on my level and in front of the camera. One who has a
  // figure keeps it until another is clearly better placed.
  const at = new THREE.Vector3(), ahead = new THREE.Vector3();   // my eye and the way it looks, on the range (a headset's camera sits inside its rig)
  function rank(cam) {
    cam.getWorldDirection(ahead);
    for (const f of figs.values()) {
      const x = f.x - at.x, y = (f.y + 1.2 - at.y) * RANK.HEIGHT, z = f.z - at.z;
      const facing = (x * ahead.x + z * ahead.z) / Math.max(0.1, Math.hypot(x, z));   // 1 ahead, 0 beside me, -1 behind
      f.d = Math.hypot(x, y, z) + RANK.BEHIND * Math.min(1, Math.max(0, 0.5 - facing) * 2) - (f.person ? RANK.STICK : 0);
      f.pick = false;
    }
    for (let n = 0; n < maxFull; n++) {
      let best = null;
      for (const f of figs.values()) if (!f.pick && (!best || f.d < best.d)) best = f;
      if (!best) break;
      best.pick = true;
    }
    // One figure changes hands a pass, so a quick turn never builds four people in one frame. The first ones come at once.
    let first = true;
    for (const f of figs.values()) if (f.person) first = false;
    do {
      let on = null, off = null;
      for (const f of figs.values()) {
        if (f.pick && !f.person && (!on || f.d < on.d)) on = f;
        if (!f.pick && f.person && (!off || f.d > off.d)) off = f;
      }
      if (off) { release(off.person); off.person = null; off.address = off.st === 'playing' ? 1 : 0; off.lite ??= makeLite(); }
      if (!on) break;
      on.person = makeFull(on); on.placed = false; if (on.lite) on.lite.visible = false;
    } while (first);
  }

  function update(dt, camera, reduceMotion = false) {
    dt = Math.min(dt, 0.1); t += dt; frame++;
    if (camera) camera.getWorldPosition(at);
    if ((rankT -= dt) <= 0) { rankT = RANK.EVERY; if (camera) rank(camera); }
    const turn = Math.floor(t / 0.35);
    if (staged && turn !== swung) onMatShot(Math.floor((swung = turn) * 0.618 % 1 * staged));
    let nLite = 0;
    for (const f of figs.values()) {                         // drop() deletes only the current entry: safe while iterating
      if (!f.person && !f.lite) f.lite = makeLite();        // before the first rank pass
      const dx = f.person ? f.person.ball.x : CUST.PLAY_DX;
      const c = custPos(f, t, { dx });
      if (c.done) { drop(f); continue; }
      if (!f.placed) { f.x = c.x; f.z = c.z; f.yaw = c.yaw; f.placed = true; f.speed = 0; }
      const ex = c.x - f.x, ez = c.z - f.z, dist = Math.hypot(ex, ez);
      let moved = 0;
      f.y = c.y ?? 0;   // the upper bays stand on the deck (y 3) and climb its stairs
      if (dist > 6) { f.x = c.x; f.z = c.z; }
      else if (dist > 1e-4) { moved = Math.min(dist, CHASE * dt); f.x += ex / dist * moved; f.z += ez / dist * moved; }
      const wantYaw = moved > 1e-3 && c.act !== 'play' && c.act !== 'set' && c.act !== 'sulk' ? Math.atan2(-ex, -ez) : c.yaw;
      const dy = Math.atan2(Math.sin(wantYaw - f.yaw), Math.cos(wantYaw - f.yaw));
      f.yaw += Math.sign(dy) * Math.min(Math.abs(dy), TURN * dt);
      f.speed += (moved / Math.max(dt, 1e-3) - f.speed) * Math.min(1, dt * 8);
      f.step += moved * STRIDE.RAD_M;
      f.carry = c.carry;

      const dCam = camera ? Math.hypot(f.x - at.x, f.z - at.z) : 0;
      const show = dCam < farM;
      const bit = bitsFn && (c.act === 'play' || c.act === 'set') && !(f.person ? f.k >= 0 : t - f.shot < SWING_SECS) ? askBit(f) : null;
      if (show && dCam < 65) shade?.person(f.x, f.z, f.y + 0.04, 1);
      if (f.person) {
        const p = f.person;
        p.root.visible = show;
        if (!show) continue;
        p.root.position.set(f.x, f.y + (bit ? bit.hop : 0), f.z); p.root.rotation.y = f.yaw + (bit ? bit.yaw : 0); p.root.rotation.x = bit ? -bit.lean : 0;
        // Round 10 #3: a drinker sways, 0.2 rad x min(1, mugs / 3) (the snapshot's per-seat mugs).
        p.root.rotation.z = f.mug > 0 ? Math.sin(t * 1.7 + f.cust) * 0.2 * Math.min(1, f.mug / 3) + (bit ? bit.roll : 0) : (bit ? bit.roll : 0);
        if (p.club !== (f.st === 'playing')) p.setClub(f.st === 'playing');
        if (f.carry !== (p.carry === 'bucket')) p.setCarry(f.carry ? 'bucket' : 'none');
        f.acc += dt;
        if (dCam > nearM && (frame + f.cust) % 3) continue;      // far: every third frame
        const adt = f.acc; f.acc = 0;
        let state;
        if (c.act === 'sulk') state = { mode: 'sulk' };
        else if (f.speed > 0.35) state = { mode: 'walk', speed: Math.min(f.speed, 2.2) };
        else if (c.act === 'set' || c.act === 'play') {
          if (f.k >= 0) { f.k += adt / SWING_SECS; if (f.k >= 1) f.k = -1; }
          state = f.k >= 0 ? { mode: 'swing', k: Math.min(1, f.k) } : { mode: 'address' };
        } else state = { mode: 'idle' };
        if (f.st !== 'playing') f.k = -1;
        if (bit?.mode && state.mode === 'address') state = bit;   // a bit never overrides a swing, a walk or a sulk
        state.reduceMotion = reduceMotion;
        animatePerson(p, adt, state);
        p.parts.bag.visible = !p.club;
      } else if (f.lite) {
        f.lite.visible = show;
        if (!show || nLite >= LITE_MAX) continue;
        _p.set(f.x, f.y + (bit ? bit.hop : 0), f.z);
        const golfing = f.speed < 0.35 && (c.act === 'set' || c.act === 'play') && (!bit?.mode || bit.mode === 'address' || bit.mode === 'swing'), look = f.look % LOOKS;
        f.address += Math.sign(golfing - f.address) * Math.min(Math.abs(golfing - f.address), dt * 3);
        if (golfing && t - f.shot < 1.1) f.address = 1;   // a shot cuts a bit short: until they face the ball, the club's angle would swing the legs
        const stride = Math.sin(f.step) * Math.min(1, f.speed) * (reduceMotion ? STRIDE.CALM : STRIDE.SWING);
        pose.setXYZ(nLite, f.address, golfing ? liteSwing(t - f.shot) : stride, looks[look].hat + (f.st === 'playing' ? 0 : 2));
        lites.setMatrixAt(nLite, _m.compose(_p, _q.setFromAxisAngle(_up, f.yaw - f.address * Math.PI / 2 + (bit ? bit.yaw : 0)), _s));   // side-on to the ball
        dress(nLite++, look);
      }
    }
    lites.count = nLite;
    uploadFirst(lites.instanceMatrix, nLite);
    uploadFirst(pose, nLite);
  }

  function clear() { for (const f of [...figs.values()]) drop(f); synced = false; }
  return {
    sync, update, onMatShot, stage, clear, root,
    setBits(fn) { bitsFn = fn || null; },
    each(fn) { for (const f of figs.values()) { EACH.cust = f.cust; EACH.mat = f.mat; EACH.st = f.st; EACH.x = f.x; EACH.y = f.y; EACH.z = f.z; EACH.yaw = f.yaw; EACH.look = f.look; EACH.full = !!f.person; fn(EACH); } },
    setBudget(b = {}) { if (Number.isFinite(b.maxFull)) maxFull = Math.max(0, b.maxFull | 0); if (Number.isFinite(b.nearM)) nearM = Math.max(1, b.nearM); },
    get size() { return figs.size; },
    stats() { let full = 0; for (const f of figs.values()) if (f.person) full++; return { figs: figs.size, full, lite: figs.size - full }; },
    // who is at mat i right now ({cust, st, ...} or null); handy for PA lines or Gary
    at(i) { for (const f of figs.values()) if (f.mat === i && (f.st === 'playing' || f.st === 'sulk')) return f; return null; },
    get time() { return t; },
  };
}
