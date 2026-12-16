// The Living World's shared parts (web/js/living/clock.js, toykit.js, toyfolk.js, views/living.js): the clock is the
// same on every seat, an empty pool is not drawn, and a little person stays inside the Xbox budget.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { hash, hash3, pick, slotAt, windAt, livingClock, venueOf, route, along, window4 } from '../web/js/living/clock.js';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const { sculpt, makePool, toyMat, trisOf } = await import('../web/js/living/toykit.js');
const { LOOKS, POSES, folkGeo, makeActor } = await import('../web/js/living/toyfolk.js');
const { default: living } = await import('../web/js/views/living.js');

test('the clock gives every seat the same numbers', () => {
  assert.equal(hash(3, 7), hash(3, 7));
  assert.notEqual(hash(3, 7), hash(7, 3));
  assert.notEqual(hash3(1, 2, 3), hash3(1, 2, 4));
  let lo = 1, hi = 0, sum = 0;
  for (let i = 0; i < 4000; i++) { const v = hash3(i, 11, 5); lo = Math.min(lo, v); hi = Math.max(hi, v); sum += v; }
  assert.ok(lo >= 0 && hi < 1 && Math.abs(sum / 4000 - 0.5) < 0.03, 'spread ' + lo + '..' + hi);
  for (let i = 0; i < 200; i++) { const k = pick(7, i, 3, 1); assert.ok(Number.isInteger(k) && k >= 0 && k < 7); }
});

test('a slot starts once, somewhere in its window, and differs by day', () => {
  const S = { FIRST: 20, EVERY: 60, JITTER: 15, SALT: 9 };
  assert.equal(slotAt(5, 1, S), null, 'nothing before the first slot');
  const a = slotAt(100, 2, S, {}), b = slotAt(100, 2, S, {});
  assert.deepEqual(a, b);
  assert.equal(a.k, 1);
  assert.ok(a.u <= 20 && a.u >= 20 - S.JITTER, 'u ' + a.u);
  const us = new Set(); for (let d = 1; d <= 12; d++) us.add(slotAt(100, d, S, {}).u.toFixed(3));
  assert.ok(us.size > 6, 'other days start at other times');
});

test('the wind is a unit direction with a strength between 0 and 1', () => {
  const w = {};
  for (let t = 0; t < 600; t += 1.7) for (const d of [1, 4, 9]) {
    windAt(t, d, w);
    assert.ok(Math.abs(Math.hypot(w.x, w.z) - 1) < 1e-9);
    assert.ok(w.k >= 0 && w.k <= 1, 'k ' + w.k);
  }
  assert.deepEqual(windAt(33, 2, {}), windAt(33, 2, {}));
});

test('the living clock runs in a shift and the lobby only', () => {
  assert.equal(livingClock({ phase: 'shift', shiftT: 42 }, 7), 42);
  assert.equal(livingClock({ phase: 'lobby' }, 7), 7);
  assert.equal(livingClock({ phase: 'report', shiftT: 300 }, 7), -1);
  assert.equal(venueOf({ venue: 2 }), 2);
  assert.equal(venueOf({ venue: 1, endless: true }), 5);
});

test('a route is walked end to end', () => {
  const R = route([[0, 0], [0, 10], [5, 10]]);
  assert.equal(R.len, 15);
  assert.deepEqual(along(R, 5, {}), { x: 0, z: 5, yaw: 0 });
  const p = along(R, 12, {}); assert.equal(p.x, 2); assert.equal(p.z, 10); assert.ok(Math.abs(p.yaw - Math.PI / 2) < 1e-9);
  assert.equal(along(R, 99, {}).x, 5, 'held at the end');
  assert.equal(window4(0, 1, 2, 3, 4), 0); assert.equal(window4(2.5, 1, 2, 3, 4), 1); assert.equal(window4(5, 1, 2, 3, 4), 0);
});

test('an empty pool is not drawn', () => {
  const p = makePool(sculpt(true).box(1, 1, 1, 0xffffff).geo(), 4);
  p.done();
  assert.equal(p.mesh.visible, false);
  p.put(2, 1, 0, 3, 0.5, 2); p.done();
  assert.equal(p.mesh.visible, true); assert.equal(p.live, 1);
  const m = new THREE.Matrix4(); p.mesh.getMatrixAt(2, m);
  const v = new THREE.Vector3().setFromMatrixPosition(m);
  assert.deepEqual([v.x, v.y, v.z], [1, 0, 3]);
  p.off(2); p.off(2); p.done();
  assert.equal(p.mesh.visible, false); assert.equal(p.live, 0);
  assert.equal(p.mesh.material, toyMat(), 'one shared material');
});

test('a little person is one draw inside the budget, in every pose', () => {
  for (const look of Object.values(LOOKS)) for (const pose of Object.keys(POSES)) {
    assert.ok(trisOf(folkGeo(look, pose, false)) <= 1300, 'high ' + pose + ' ' + trisOf(folkGeo(look, pose, false)));
    assert.ok(trisOf(folkGeo(look, pose, true)) <= 600, 'low ' + pose + ' ' + trisOf(folkGeo(look, pose, true)));
  }
  assert.equal(folkGeo(LOOKS.keeper, 'cheer', true), folkGeo(LOOKS.keeper, 'cheer', true), 'a pose is built once');
  const a = makeActor(LOOKS.keeper, true);
  assert.equal(a.mesh.visible, false, 'hidden until placed');
  a.walk(1, 0, 2, 0.3, 0.2); const g0 = a.mesh.geometry;
  a.walk(1, 0, 2.5, 0.3, 0.7); assert.notEqual(a.mesh.geometry, g0, 'the stride flips');
  a.walk(1, 0, 2.5, 0.3, 0.7, { calm: true }); assert.equal(a.mesh.position.y, 0, 'Reduce Motion: no bob');
  assert.equal(a.mesh.geometry, folkGeo(LOOKS.keeper, 'stand', true));
  a.hide(); assert.equal(a.mesh.visible, false);
});

test('the view runs every system on the shared clock and hides them off shift', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  let crew = { phase: 'shift', shiftT: 50, day: 3, venue: 1, up: {} };
  const inst = living.create({ scene, camera, me: { x: 0, z: 0 }, perf: { low: true }, crew: () => crew });
  const groups = scene.children.filter(c => c.name.startsWith('living-'));
  assert.ok(groups.length >= 4, 'each system adds one group');
  inst.tick(0.016, 1);
  assert.ok(groups.every(g => g.visible));
  crew = { ...crew, phase: 'report' };
  inst.tick(0.016, 2);
  assert.ok(groups.every(g => !g.visible), 'nothing is staged on the report card');
  crew = { ...crew, phase: 'shift' };
  inst.show(false); inst.tick(0.016, 3);
  assert.ok(groups.every(g => !g.visible));
});

// Review fixes: the per-frame questions answer from what they already worked out, and a walk builds no pose name.
test('asking the same thing every frame builds nothing new', async () => {
  const { rareToday } = await import('../web/js/living/wildrules.js');
  const { regularsOn } = await import('../web/js/living/regroster.js');
  let day = 1; while (!rareToday(day, 1, 420)) day++;
  assert.equal(rareToday(day, 1, 420), rareToday(day, 1, 420), 'the same visitor object, not a new one');
  assert.notEqual(rareToday(day, 1, 420)?.start, rareToday(day, 1, 300)?.start, 'a different shift length is a different answer');
  assert.ok(Array.isArray(regularsOn(3)));
  const a = makeActor(LOOKS.kid, true);
  for (const [d, run, pose] of [[0.1, false, 'walkA'], [0.5, false, 'walkB'], [0.1, true, 'runA'], [0.8, true, 'runB']]) {
    a.walk(0, 0, 0, 0, d, { run }); assert.equal(a.mesh.geometry, folkGeo(LOOKS.kid, pose, true), pose);
  }
});

test('between moments the library is rehearsed off stage: everything is built, nothing is drawn', async () => {
  const { buildMoments } = await import('../web/js/living/moments.js');
  const { MOMENTS } = await import('../web/js/living/momentrules.js');
  const M = buildMoments({ scene: new THREE.Scene(), low: true, ctx: {} });
  const F = { t: 1, day: 2, venue: 1, dt: 1 / 60, sceneT: 0, calm: false, low: true, cam: new THREE.Vector3(0, 1.7, -2), me: { x: 0, z: -2 }, crew: { phase: 'shift', up: {} }, wind: { x: 0, z: 1, k: 0.4 }, force: null };
  assert.equal(M.warmed, false);
  for (let i = 0; i < MOMENTS.length * 8 + 4; i++) { M.place(F); assert.equal(M.stats().draws, 0, 'a rehearsal is never on screen'); }   // t = 1: before the first slot
  assert.equal(M.warmed, true);
  const built = M.cast.built();
  assert.ok(built > 20, 'the cast is built: ' + built);
  for (const m of MOMENTS) if (m.venues[0] <= 1 && m.venues[1] >= 1) for (const k of [0.2, 0.5, 0.8]) { F.force = { id: m.id, u: m.secs * k }; M.place(F); }
  assert.equal(M.cast.built(), built, 'playing a moment after the rehearsal builds no new prop or actor');
});
