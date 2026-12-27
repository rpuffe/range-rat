// The Living World's customer personality (living/custbits.js), the crowd hook, and the regulars (living/regulars.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { ENTRANCE_PATH, CUST } from '../web/js/customers.js';
import { BITS, custBit, bitOfSlot, posture, hasPhotoSpot, photoSpot, LAST_SECS } from '../web/js/living/custbits.js';
import { REGULARS, regularsOn, regularAt, selfieFor, SELFIE, EVERY } from '../web/js/living/regroster.js';
import { slotAt } from '../web/js/living/clock.js';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const { buildRegulars } = await import('../web/js/living/regulars.js');
const { createCrowd } = await import('../web/js/crowd.js');

const bit = (cust, t, day = 3, env = {}) => { const o = {}; return custBit(cust, 0, t, day, { left: 500, up: null, venue: 0, x: 0, nbL: 0, nbR: 0, ...env }, o) ? o : null; };
const UP = { spruce: 5, landmark: 1 };

test('a customer\'s bits are deterministic, and differ by day and customer', () => {
  const run = (c, d) => { const a = []; for (let t = 0; t < 600; t += 0.5) { const b = bit(c, t, d); a.push(b && b.id + b.u.toFixed(2)); } return a.join(); };
  assert.equal(run(7, 3), run(7, 3));
  assert.notEqual(run(7, 3), run(7, 4));
  assert.notEqual(run(7, 3), run(8, 3));
  const ids = new Set();
  for (let c = 1; c < 30; c++) for (let t = 0; t < 600; t += 1) { const b = bit(c, t, 2, { up: UP, nbL: 0 }); if (b) ids.add(b.id); }
  for (const id of ['shank', 'cheat', 'celebrate', 'tantrum', 'photo']) assert.ok(ids.has(id), id + ' happens');
});

test('about one bit every 35-70 s, and a customer\'s own bits never overlap', () => {
  const o = {};
  for (let c = 1; c <= 20; c++) {
    let prevEnd = -Infinity, n = 0, prevStart = 0;
    for (let k = 0; k < 40; k++) {
      const b = bitOfSlot(c, 5, k, true, o);
      assert.ok(b.start >= prevEnd, 'no overlap');
      assert.ok(b.dur <= 8 && b.dur === BITS[b.id]);
      if (k > 0) assert.ok(b.start - prevStart >= 33.9 && b.start - prevStart <= 70.1, 'gap ' + (b.start - prevStart));
      prevStart = b.start; prevEnd = b.start + b.dur; n++;
    }
    // custBit agrees with the slot table
    for (let k = 1; k < 6; k++) {
      const s = bitOfSlot(c, 5, k, false, {}), b = bit(c, s.start + 0.1, 5, { nbL: 0 });
      assert.ok(b && b.id === s.id && Math.abs(b.u - 0.1) < 1e-6, 'custBit follows the slot');
    }
  }
  // the one-shot slotAt agrees with the formula
  const s = slotAt(100 + 0, 1, { FIRST: 0, EVERY: 52, JITTER: 18, SALT: 5 }, {});
  assert.ok(s.k === 1);
  // no two bits (laughs included) are ever on at once, by construction: sampled
  for (let c = 1; c <= 12; c++) for (let t = 0; t < 700; t += 0.25) {
    const b = bit(c, t, 4, { nbL: c + 1, nbR: c + 2 });
    if (b && b.id === 'laugh') assert.ok(!bit(c, t, 4, { nbL: 0, nbR: 0 }), 'a laugh never overlays an own bit');
  }
});

test('a neighbour\'s shank or tantrum is answered with a laugh, deterministically', () => {
  let laughs = 0;
  for (let me = 1; me <= 40; me++) {
    const nb = me + 100;
    for (let k = 0; k < 8; k++) {
      const s = bitOfSlot(nb, 6, k, false, {});
      if (s.id !== 'shank' && s.id !== 'tantrum') continue;
      let seen = null;
      for (let t = s.start; t < s.start + s.dur + 5; t += 0.1) {
        const b = bit(me, t, 6, { nbL: nb });
        if (b && b.id === 'laugh') { seen = seen ?? t; assert.equal(b.dir, 1); assert.ok(t > s.start + 1.9, 'after the stumble begins'); assert.deepEqual(b.id, bit(me, t, 6, { nbL: nb }).id); }
        const r = bit(me, t, 6, { nbR: nb }); if (r && r.id === 'laugh') assert.equal(r.dir, -1);
      }
      if (seen !== null) laughs++;
    }
  }
  assert.ok(laughs > 20, 'neighbours do laugh: ' + laughs);
  // a customer with no neighbour never laughs
  for (let t = 0; t < 600; t += 0.5) assert.notEqual(bit(9, t, 6)?.id, 'laugh');
});

test('photos need a showy upgrade, and aim at it', () => {
  assert.ok(!hasPhotoSpot(null) && !hasPhotoSpot({ spruce: 2 }) && hasPhotoSpot({ spruce: 3 }) && hasPhotoSpot({ landmark: 1 }));
  for (let c = 1; c < 60; c++) for (let t = 0; t < 400; t += 0.5) assert.notEqual(bit(c, t, 3, { up: { spruce: 2 } })?.id, 'photo');
  let n = 0;
  for (let c = 1; c < 60 && !n; c++) for (let t = 0; t < 400; t += 0.5) { const b = bit(c, t, 3, { up: UP, x: -10 }); if (b?.id === 'photo') { n++; assert.ok(Number.isFinite(b.tx) && b.tz > 5); break; } }
  assert.ok(n, 'a photo happens');
  const p = photoSpot({ spruce: 5 }, 54, -2, {}); assert.ok(Math.hypot(p.x - 55, p.z - 4.6) < 0.01);
});

test('nothing plays in the last 10 s of a shift', () => {
  for (let c = 1; c < 20; c++) for (let t = 0; t < 600; t += 0.5) {
    const open = bit(c, t, 2, { left: 100, nbL: c + 1 });
    if (open) assert.equal(bit(c, t, 2, { left: LAST_SECS - 0.1, nbL: c + 1 }), null);
  }
});

test('postures are finite, spin only when motion is allowed, and calm holds still', () => {
  const rec = {};
  for (const id of Object.keys(BITS)) for (const calm of [false, true]) for (let u = 0; u <= BITS[id]; u += 0.05) {
    posture({ id, u, dur: BITS[id], k: u / BITS[id], dir: 1, tx: 20, tz: 8, kind: 2 }, calm, rec, 0, -2);
    for (const k of ['k', 'yaw', 'lean', 'roll', 'hop', 'phone', 'flash']) assert.ok(Number.isFinite(rec[k]), id + k);
    if (calm) assert.ok(rec.hop === 0 && rec.flash === 0 && Math.abs(rec.roll) < 1e-9 && (id !== 'shank' || Math.abs(rec.yaw) < 1.5), id + ' calm');
  }
  posture({ id: 'shank', u: 2.7 }, false, rec); assert.ok(Math.abs(rec.yaw) > 2, 'the shank spins all the way round');
  posture({ id: 'shank', u: 5.6 }, false, rec); assert.ok(Math.abs(rec.yaw) < 1e-6 && Math.abs(rec.roll) < 1e-6, 'and comes back to square');
  posture({ id: 'cheat', u: 1 }, false, rec); assert.ok(rec.yaw > 0.5); posture({ id: 'cheat', u: 2 }, false, rec); assert.ok(rec.yaw < -0.5);
});

// ---- regulars -------------------------------------------------------------------------------------------------
test('which regulars are in is deterministic, at most two, and each comes back within 10 days', () => {
  assert.ok(REGULARS.length >= 5 && EVERY <= 10);
  for (const r of REGULARS) assert.ok(r.id && r.name && r.blurb && r.venues.length === 2);
  let days = 0;
  for (let d = 1; d <= 140; d++) {
    const a = regularsOn(d); assert.deepEqual(a.map(r => r.id), regularsOn(d).map(r => r.id));
    assert.ok(a.length <= 2); if (a.length) days++;
  }
  assert.ok(days / 140 > 0.4 && days / 140 < 0.65, 'about one day in two: ' + days / 140);
  for (const r of REGULARS) for (let d = 1; d <= 100; d++) assert.ok([...Array(10).keys()].some(k => regularsOn(d + k).includes(r)), r.id + ' within 10 days');
  assert.ok(regularAt(REGULARS.find(r => r.id === 'influencer'), 1) && !regularAt(REGULARS.find(r => r.id === 'influencer'), 0));
});

const distSeg = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz, u = L ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L)) : 0; return Math.hypot(px - a[0] - u * dx, pz - a[1] - u * dz); };
test('regular spots are outside the tee line box and off the customers\' path', () => {
  const spots = [];
  for (const r of REGULARS) { for (let i = 0; i < r.pts.length; i++) { spots.push([r.id, ...r.pts[i]]); if (i && !r.hops) for (let u = 0.1; u < 1; u += 0.1) spots.push([r.id, r.pts[i - 1][0] + (r.pts[i][0] - r.pts[i - 1][0]) * u, r.pts[i - 1][1] + (r.pts[i][1] - r.pts[i - 1][1]) * u]); } }
  for (const s of Object.values(SELFIE)) spots.push(['selfie', s.x, s.z]);
  for (const [id, x, z] of spots) {
    assert.ok(!(Math.abs(x) < 50 && z > -4 && z < 2), id + ' is in the tee box');
    for (let i = 1; i < ENTRANCE_PATH.length; i++) assert.ok(distSeg(x, z, ENTRANCE_PATH[i - 1], ENTRANCE_PATH[i]) > 2, id + ' is on the path at ' + x + ',' + z);
    assert.ok(!(x > 49 && x < 64.5 && z > 0 && z < 9 && id !== 'selfie' && id !== 'influencer'), id + ' in the corner plaza');
  }
  assert.equal(selfieFor({ spruce: 2 }, { spruce: 3 }), 3); assert.equal(selfieFor({ spruce: 3 }, { spruce: 3 }), 0); assert.equal(selfieFor({ spruce: 0 }, { spruce: 5 }), 5);
});

const frame = (o = {}) => ({ t: 100, day: 4, venue: 1, dt: 0.016, sceneT: 0, calm: false, low: false, cam: { x: 0, z: 0 }, me: { x: 0, z: 20 }, crew: { phase: 'shift', shiftT: 100, shiftSecs: 600, up: { spruce: 5 }, players: [] }, wind: { x: 0, z: 1, k: 0.3 }, force: null, ...o });
const mkCrowd = () => { let fn = null; return { setBits(f) { fn = f; }, each() {}, time: 100, get fn() { return fn; } }; };

test('regulars + bit props: draws and triangles stay in budget, 0 when nobody is in', () => {
  for (const low of [false, true]) {
    const crowd = mkCrowd(), sys = buildRegulars({ scene: new THREE.Group(), low, ctx: { crowd } });
    let worst = { draws: 0, tris: 0 };
    for (let day = 1; day <= 14; day++) for (const venue of [0, 1, 3]) {
      const F = frame({ day, venue, low, t: 500, crew: { phase: 'shift', shiftT: 500, shiftSecs: 600, up: { spruce: 5 }, players: [] } });
      for (let i = 0; i < 3; i++) { F.t += 0.5; sys.place(F); }
      const s = sys.stats();
      if (!regularsOn(day).some(r => regularAt(r, venue))) assert.equal(s.draws, 0, 'day ' + day + ' is empty');
      if (s.draws > worst.draws) worst.draws = s.draws; if (s.tris > worst.tris) worst.tris = s.tris;
      assert.ok(s.in.length <= 2);
    }
    // the worst moment: both regulars of a pair in, every bit prop on
    assert.ok(worst.draws <= 4, 'regulars alone <= 4 draws: ' + worst.draws);
    assert.ok(worst.tris <= (low ? 2000 : 4200), (low ? 'low' : 'high') + ' tris ' + worst.tris);
    assert.ok(worst.draws + 2 <= 6, 'with the two bit-prop pools: 6 draws');
  }
});

test('the crowd hook: nothing set changes nothing; a provider poses, never moves, and a swing wins', () => {
  const calls = [], made = [];
  const people = {
    buildPerson: () => { const p = { root: new THREE.Group(), ball: { x: 0.6 }, carry: 'none', club: false, parts: { bag: new THREE.Mesh() }, setClub(on) { p.club = !!on; }, setCarry(c) { p.carry = c; } }; made.push(p); return p; },
    animatePerson: (p, dt, st) => calls.push(st.mode + ':' + (st.k ?? '')),
    SWING_IMPACT: 0.55, SWING_SECS: 1.6,
  };
  const mats = [{ cust: 5, st: 'playing', t0: 0, look: 1 }];
  const cam = new THREE.PerspectiveCamera(); cam.position.set(0, 1.65, 30);
  const drive = (setup, n = 80) => {
    const crowd = createCrowd({ scene: new THREE.Group(), people, maxFull: 2 }); crowd.sync(mats, 20); setup?.(crowd);
    const out = []; calls.length = 0;
    for (let i = 0; i < n; i++) { crowd.update(0.05, cam); const p = made.at(-1); out.push([p.root.position.x, p.root.position.y, p.root.position.z, p.root.rotation.y, p.root.rotation.x, p.root.rotation.z].join()); }
    return { crowd, out, modes: [...calls] };
  };
  const base = drive(null), plain = drive(c => c.setBits(null));
  assert.deepEqual(base.out, plain.out); assert.ok(base.modes.every(m => m.startsWith('address')), 'plain customers address the ball');
  const rec = { mode: 'cheer', k: 0, yaw: 1, lean: 0.2, roll: 0.1, hop: 0.3, speed: 0 };
  let seen = 0;
  const hooked = drive(c => c.setBits(() => { seen++; return rec; }));
  assert.ok(seen > 0 && hooked.modes.every(m => m.startsWith('cheer')));
  const last = hooked.out.at(-1).split(',').map(Number), p0 = base.out.at(-1).split(',').map(Number);
  assert.ok(Math.abs(last[3] - p0[3] - 1) < 1e-9 && Math.abs(last[1] - p0[1] - 0.3) < 1e-9 && last[0] === p0[0] && last[2] === p0[2], 'yaw and hop are offsets; the place is the same');
  // a real swing: the hook is not asked while the swing plays, and the swing is what is drawn
  let asked = 0, c2;
  drive(c => { c2 = c; c.setBits(() => { asked++; return rec; }); }, 1);
  calls.length = 0; asked = 0; c2.onMatShot(0); c2.update(0.05, cam);
  assert.equal(asked, 0, 'no bit during a swing'); assert.ok(calls.at(-1).startsWith('swing'));
  // afterwards the yaw has not accumulated
  const again = drive(c => c.setBits(() => (seen++, rec))).crowd; again.setBits(null); again.update(0.05, cam);
  assert.ok(Math.abs(made.at(-1).root.rotation.y - p0[3]) < 1e-9, 'the offset never reaches f.yaw');
});

test('the provider: a swing cuts a bit short, suppressed outside shifts and at the end, same record every call', () => {
  const crowd = mkCrowd(), sys = buildRegulars({ scene: new THREE.Group(), low: false, ctx: { crowd } });
  const F = frame({ crew: { phase: 'shift', shiftT: 100, shiftSecs: 600, up: { spruce: 5, landmark: 1 }, players: [] } });
  // find a customer mid-bit
  let hit = null;
  for (let c = 1; c < 80 && !hit; c++) for (let t = 30; t < 400; t += 0.25) { const b = bit(c, t, F.day, { up: F.crew.up, venue: 1, x: 0 }); if (b && (b.id === 'shank' || b.id === 'celebrate') && b.u > 0.5) { hit = { c, t }; break; } }
  assert.ok(hit);
  const f = { cust: hit.c, mat: 0, x: 0, y: 0, z: -2, yaw: 0, t0: 0, shot: -99, d: 10 };
  crowd.time = hit.t; F.t = hit.t; sys.place(F);
  const r1 = crowd.fn(f, hit.t); assert.ok(r1); assert.equal(crowd.fn(f, hit.t + 0.05), r1, 'a reused record');
  f.shot = hit.t - 0.1; assert.equal(crowd.fn(f, hit.t), null, 'a real swing cancels it');
  f.shot = -99; F.crew.shiftT = 595; sys.place(F); assert.equal(crowd.fn(f, hit.t), null, 'quiet at the end');
  F.crew.shiftT = 100; F.crew.phase = 'lobby'; sys.place(F); assert.equal(crowd.fn(f, hit.t), null, 'only in shifts');
});

test('notice: standing behind a customer for two seconds earns a glance, at most once every 30 s', () => {
  const crowd = mkCrowd(), sys = buildRegulars({ scene: new THREE.Group(), low: false, ctx: { crowd } });
  const F = frame({ me: { x: 0.5, z: 1.5 }, crew: { phase: 'shift', shiftT: 100, shiftSecs: 600, up: null, players: [] } });
  const f = { cust: 901, mat: 0, x: 0, y: 0, z: -2, yaw: 0, t0: 0, shot: -99, d: 10 };
  let first = null, starts = 0, was = false, t = 20;
  for (; t < 120; t += 0.05) {
    crowd.time = t; sys.place(F);
    const r = crowd.fn(f, t);
    const own = bit(901, t, F.day, { up: null, venue: 1, x: 0 }), on = !!r && !own && (r.yaw !== 0 || r.mode); if (on && !was) { starts++; first ??= t; } was = on;
  }
  assert.ok(first !== null && first - 20 >= 1.9 && first - 20 < 3.5, 'glances after about 2 s: ' + first);
  assert.ok(starts >= 2 && starts <= 4, 'about once per 30 s: ' + starts);
});

test('a simple golfer walks when they move, in step with the ground, and stands still when they stop', () => {
  const people = { buildPerson: () => assert.fail('no full figures here'), animatePerson() {}, SWING_IMPACT: 0.4, SWING_SECS: 1.2 };
  const mat = (st, t0) => [{ cust: 7, st, t0, look: 3, inc: null }];
  const walk = calm => {
    const scene = new THREE.Scene(), crowd = createCrowd({ scene, people, maxFull: 0 }), camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 2, 12); camera.updateMatrixWorld(true);
    const pose = scene.getObjectByName('crowd-lites').geometry.attributes.aPose;
    const run = secs => { const a = []; for (let i = 0; i < secs * 60; i++) { crowd.update(1 / 60, camera, calm); a.push({ angle: pose.getY(0), bag: pose.getZ(0) >= 1.5 }); } return a; };
    crowd.sync(mat('playing', 90), 100); run(1);
    const still = run(1);
    crowd.sync(mat('leave', 102), 102); run(1);
    return { still, moving: run(3) };
  };
  const full = walk(false), calm = walk(true), peak = r => Math.max(...r.map(p => p.angle)), low = r => Math.min(...r.map(p => p.angle));
  assert.ok(full.still.every(p => p.angle === 0 && !p.bag), 'at the mat: no stride, no bag');
  assert.ok(peak(full.moving) > 0.3 && low(full.moving) < -0.3, 'both legs swing');
  const steps = full.moving.filter((p, i, a) => i && Math.sign(p.angle) !== Math.sign(a[i - 1].angle)).length;
  assert.ok(steps >= 4 && steps <= 7, 'about 1.7 steps a second: ' + steps);
  assert.ok(full.moving.every(p => p.bag), 'the bag goes home with them');
  assert.ok(peak(calm.moving) > 0.15 && peak(calm.moving) < peak(full.moving), 'Reduce Motion: smaller steps, still steps');
});

test('a shot that cuts a bit short swings the club, never the legs', () => {
  const people = { buildPerson: () => assert.fail('no full figures here'), animatePerson() {}, SWING_IMPACT: 0.4, SWING_SECS: 1.2 };
  const scene = new THREE.Scene(), crowd = createCrowd({ scene, people, maxFull: 0 }), camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2, 12); camera.updateMatrixWorld(true);
  const pose = scene.getObjectByName('crowd-lites').geometry.attributes.aPose;
  crowd.sync([{ cust: 7, st: 'playing', t0: 90, look: 3, inc: null }], 100);
  let bit = { yaw: 0, hop: 0, mode: 'idle' }; crowd.setBits(() => bit);
  for (let i = 0; i < 90; i++) crowd.update(1 / 60, camera, false);
  assert.equal(pose.getX(0), 0, 'the bit has turned them from the ball');
  bit = null; crowd.onMatShot(0);
  for (let i = 0; i < 60; i++) {
    crowd.update(1 / 60, camera, false);
    if (Math.abs(pose.getY(0)) > 0.5) assert.equal(pose.getX(0), 1, 'the angle is the club\'s: ' + pose.getY(0));
  }
});
