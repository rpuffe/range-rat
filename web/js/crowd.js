// The crowd: the client's view of the customer lifecycle (see customers.js).
// It never decides anything. Each snapshot hands it the per-mat states; every
// frame it places each customer from custPos(state, t0, t) and drives a people.js
// figure: walk with a bucket, grab it at the stand, set it down, swing when the mat
// fires a ball, sulk on a refusal, walk out.
//
// Budget: at most `maxFull` full people.js figures (the nearest ones), the rest are
// low-poly golfers, all of them ONE instanced draw (wave 2 perf lane: they were a draw call each). Nothing casts a shadow. Full figures animate every frame within
// `nearM` metres of the camera and every third frame beyond.
//
//   const crowd = createCrowd({ scene, people: { buildPerson, animatePerson, SWING_IMPACT, SWING_SECS } });
//   crowd.sync(snap.mats, snap.ct);          // on every snapshot (cheap)
//   crowd.update(dt, camera);                // every frame
//   crowd.onMatShot(i);                      // when a ball leaves mat i
//   crowd.clear();                           // new shift / phase reset

import * as THREE from 'three';
import { distantGolfer } from './pocketmuni.js';
import { bagForLook } from './baykit.js';
import { custPos, CUST } from './customers.js';

const PASTELS = [0xf2b6c0, 0xb8d8f0, 0xc9e4b5, 0xf5dfa0, 0xd5c3ec, 0xf4c7a4, 0xa9dcd6, 0xe3e3e3];
const TURN = 7;          // rad/s a figure may turn
const CHASE = 3;         // m/s a figure may close on its deterministic spot (absorbs snapshot jitter)

export function createCrowd({ scene, people, shade, maxFull: maxFull0 = 14, nearM: nearM0 = 50, farM = 180 }) {
  let maxFull = maxFull0, nearM = nearM0;               // setBudget() lowers them live (perf.js: Xbox / Graphics Low / Auto)
  const { buildPerson, animatePerson, SWING_IMPACT, SWING_SECS } = people;
  const release = p => { root.remove(p.root); people.releasePerson?.(p); };   // recs #8: its looks' geometry may be evicted once nobody holds it
  const root = new THREE.Group(); root.name = 'crowd'; scene.add(root);
  const figs = new Map();                              // cust id -> figure
  let t = 0, synced = false, frame = 0, rankT = 0;
  let bitsFn = null;                                     // living/regulars.js: (f, t) -> null | { mode, k, yaw, lean, roll, hop, speed } (a customer's little bit)
  const EACH = { cust: 0, mat: 0, st: '', x: 0, y: 0, z: 0, yaw: 0, look: 0, full: false };
  const liteGeo = distantGolfer();
  const LITE_MAX = 128;
  const lites = new THREE.InstancedMesh(liteGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), LITE_MAX);
  lites.name = 'crowd-lites'; lites.count = 0; lites.frustumCulled = false; lites.castShadow = false; lites.receiveShadow = false;
  root.add(lites);
  const liteCols = PASTELS.map(c => new THREE.Color(c));
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0);
  // A lite is a slot in the instanced golfers: { visible }, placed each frame by update().
  const makeLite = () => ({ visible: false });
  function makeFull(f) {
    const p = buildPerson({ seed: 'c' + (f.look % 64), pocket: true });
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
      f = { cust, mat, st, t0, look, hold, x: 0, y: 0, z: 0, yaw: 0, carry: false, k: -1, shot: -99, acc: 0, speed: 0, lite: null, person: null, placed: false, d: 0, mug: 0 };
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

  // A provider that throws is dropped: the customers carry on as before.
  function askBit(f) { try { return bitsFn(f, t); } catch (e) { console.warn('[crowd] bits', e); bitsFn = null; return null; } }

  function onMatShot(i) {
    for (const f of figs.values()) if (f.mat === i && f.st === 'playing') { f.k = SWING_IMPACT * 0.8; f.shot = t; }   // a real swing always cancels a bit
  }

  // nearest maxFull get a full figure (a little hysteresis so the same two don't swap every pass)
  function rank(cam) {
    const list = [...figs.values()];
    for (const f of list) f.d = Math.hypot(f.x - cam.position.x, f.z - cam.position.z);
    list.sort((a, b) => (a.d - (a.person ? 6 : 0)) - (b.d - (b.person ? 6 : 0)));
    list.forEach((f, n) => {
      const full = n < maxFull;
      if (full && !f.person) { f.person = makeFull(f); f.placed = false; if (f.lite) f.lite.visible = false; }
      else if (!full && f.person) { release(f.person); f.person = null; }
      if (!full && !f.lite) f.lite = makeLite(f);
    });
  }

  function update(dt, camera, reduceMotion = false) {
    dt = Math.min(dt, 0.1); t += dt; frame++;
    if ((rankT -= dt) <= 0) { rankT = 0.4; if (camera) rank(camera); }
    let nLite = 0;
    for (const f of figs.values()) {                         // drop() deletes only the current entry: safe while iterating
      if (!f.person && !f.lite) f.lite = makeLite(f);        // before the first rank pass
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
      f.carry = c.carry;

      const dCam = camera ? Math.hypot(f.x - camera.position.x, f.z - camera.position.z) : 0;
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
        _p.set(f.x, f.y + (f.speed > 0.35 ? 0.03 * Math.abs(Math.sin(t * 7 + f.cust)) : 0) + (bit ? bit.hop : 0), f.z);
        lites.setMatrixAt(nLite, _m.compose(_p, _q.setFromAxisAngle(_up, f.yaw + (bit ? bit.yaw : 0)), _s));
        lites.setColorAt(nLite++, liteCols[f.look % liteCols.length]);
      }
    }
    lites.count = nLite;
    lites.instanceMatrix.needsUpdate = true;
    if (lites.instanceColor) lites.instanceColor.needsUpdate = true;
  }

  function clear() { for (const f of [...figs.values()]) drop(f); synced = false; }
  return {
    sync, update, onMatShot, clear, root,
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
