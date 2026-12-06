// fb4-auto: "go where the balls are, don't bunch up" (web/js/spread.js), and the autopilot carts that use it
// (web/js/autopilot.js, server/venues/stadium.mjs). design/fb4-auto.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPREAD, ballAreas, areaScore, pickArea, nearestIn, spreadPick, cachedAreas } from '../web/js/spread.js';
import { AUTO, newAuto, stepAutopilot, lapSpacing, trackPoint, trackTh, canScoop } from '../web/js/autopilot.js';
import { SIM, underReels } from '../web/js/sim.js';
import { Crew } from '../server/crew.mjs';
import stadium from '../server/venues/stadium.mjs';

let id = 0;
const ball = (x, z, o = {}) => ({ id: ++id, x, z, y: 0.06, rest: true, kind: 'range', ...o });
const patch = (cx, cz, n) => Array.from({ length: n }, (_, i) => ball(cx + (i % 5) * 0.8, cz + Math.floor(i / 5) * 0.8));
const yes = () => true;

test('areas: a cell block counts its balls (a splitter is 3) and centres on them', () => {
  const balls = [...patch(10, -40, 10), ball(11, -41, { kind: 'splitter' })];
  const areas = ballAreas(balls, yes);
  const best = areas.reduce((a, b) => (b.n > a.n ? b : a));
  assert.equal(best.n, 13);
  assert.ok(Math.abs(best.x - 11.5) < 1.5 && Math.abs(best.z - -40.5) < 1.5, `centre ${best.x.toFixed(1)}, ${best.z.toFixed(1)}`);
  assert.equal(ballAreas(balls, b => b.kind !== 'splitter').reduce((a, b) => Math.max(a, b.n), 0), 10, 'ok() filters');
});

test('scoring: a thick patch a bit further beats a lone ball next door; a far one needs to be a lot thicker', () => {
  const from = { x: 0, z: 0 };
  const lone = [ball(3, -3)], thick = patch(0, -40, 15);
  assert.ok(pickArea(from, ballAreas([...lone, ...thick], yes)).n >= 15, 'the patch of 15 at 40 m');
  const far = patch(0, -200, 6);
  assert.ok(pickArea(from, ballAreas([...lone, ...patch(0, -30, 4), ...far], yes)).z > -60, '6 balls at 200 m lose to 4 at 30 m');
  assert.ok(areaScore(from, { n: 10, x: 0, z: -10 }) > areaScore(from, { n: 10, x: 0, z: -50 }));
});

test('claims: an area within CLAIM_R of another actor\'s claim is taken; nothing unclaimed left is null', () => {
  const a = patch(0, -40, 20), b = patch(60, -40, 8);
  const areas = ballAreas([...a, ...b], yes);
  const first = pickArea({ x: 0, z: 0 }, areas);
  assert.ok(first.x < 30);
  const second = pickArea({ x: 0, z: 0 }, areas, { claims: [first] });
  assert.ok(second && second.x > 50, 'the second actor goes to the other patch');
  assert.ok(Math.hypot(second.x - first.x, second.z - first.z) >= SPREAD.CLAIM_R);
  assert.equal(pickArea({ x: 0, z: 0 }, areas, { claims: [first, second] }), null, 'both patches claimed: nothing');
});

test('spreadPick: it sweeps its own patch ball by ball, then re-plans once the patch is empty', () => {
  const a = patch(0, -40, 6), far = patch(70, -40, 3);
  let balls = [...a, ...far];
  const me = { x: 0, z: -30 }, mem = {};
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    const b = spreadPick(me, mem, balls, yes, { areas: ballAreas(balls, yes), t: i });
    assert.ok(a.includes(b), 'still in the first patch');
    seen.add(b.id); balls = balls.filter(o => o !== b);
  }
  assert.equal(seen.size, 6);
  const stale = ballAreas([...a, ...far], yes);   // a cached grid that still lists the swept patch
  const next = spreadPick(me, mem, balls, yes, { areas: stale, t: 6 });
  assert.ok(far.includes(next), 'the swept patch is skipped, the next one picked');
  assert.ok(mem.areaSkip.size >= 1);
  assert.equal(nearestIn(me, balls, yes, { x: 500, z: 500 }), null);
});

test('cachedAreas: rebuilt at most every REGRID s', () => {
  const cache = {}, balls = patch(0, -40, 3);
  const a1 = cachedAreas(cache, 0, balls, yes);
  balls.push(...patch(50, -50, 3));
  assert.equal(cachedAreas(cache, SPREAD.REGRID / 2, balls, yes), a1);
  assert.notEqual(cachedAreas(cache, SPREAD.REGRID, balls, yes), a1);
});

test('lapSpacing: the leader runs, a cart closing in slows, one right behind waits, half a lap apart both run', () => {
  assert.equal(lapSpacing(0, []), 1);
  assert.equal(lapSpacing(0, [Math.PI]), 1, 'half a lap apart');
  assert.equal(lapSpacing(Math.PI, [0]), 1);
  assert.equal(lapSpacing(0.3, [0]), 1, 'the one ahead (the other is behind it) runs');
  const slow = lapSpacing(0, [1]);
  assert.ok(slow > 0 && slow < 1, `closing in: x${slow.toFixed(2)}`);
  assert.equal(lapSpacing(0, [0.1]), 0, 'nose to tail: it waits');
});

// ---- the autopilot carts -------------------------------------------------------------------------------------------
const W3 = { venue: 3 };
const ctx = (over = {}) => ({ dt: 0.05, t: 0, world: W3, speed: 11, mul: () => 1, cap: 300, balls: [], people: [], stand: SIM.STAND,
  reach: SIM.STAND_REACH + 2, underReels: (c, b) => underReels(c, b, 4.2), ...over });

test('a harvesting cart heads for the thick patch, not the nearest lone ball', () => {
  const lone = ball(22, -6), thick = patch(-10, -40, 25);
  const c = { x: 20, z: -5, yaw: 0, load: 0, tipT: 0 }, a = newAuto();
  assert.equal(a.mode, 'harvest', 'harvest is the default');
  stepAutopilot(c, a, ctx({ balls: [lone, ...thick] }));
  assert.ok(thick.some(b => b.id === a.target), 'its first target is in the patch');
});

test('two harvesting carts claim different patches and never trail each other', () => {
  const p1 = patch(-20, -40, 20), p2 = patch(30, -45, 18);
  let balls = [...p1, ...p2];
  const carts = [{ x: 20, z: -5, yaw: 0, load: 0, tipT: 0 }, { x: 22, z: -5, yaw: 0, load: 0, tipT: 0 }];
  const autos = [newAuto(), newAuto()];
  let minGap = Infinity;
  for (let i = 0; i < 20 * 20; i++) {
    carts.forEach((c, k) => {
      const claims = autos.filter((_, j) => j !== k).map(o => o.area).filter(Boolean);
      const r = stepAutopilot(c, autos[k], ctx({ t: i * 0.05, balls, claims }));
      for (const b of r.scooped) { balls = balls.filter(o => o !== b); c.load++; }
    });
    if (autos[0].area && autos[1].area) assert.ok(Math.hypot(autos[0].area.x - autos[1].area.x, autos[0].area.z - autos[1].area.z) >= SPREAD.CLAIM_R, 'different patches');
    if (i > 40 && autos[0].area && autos[1].area) minGap = Math.min(minGap, Math.hypot(carts[0].x - carts[1].x, carts[0].z - carts[1].z));
  }
  assert.ok(minGap > 12, `never nose to tail while both harvest (closest ${minGap.toFixed(1)} m; they meet again at the return to tip)`);
  assert.ok(balls.length < 10, `${38 - balls.length} of 38 scooped`);
});

test('it still skips a ball it can\'t drive to (across the creek)', () => {
  const far = ball(-40, -100);   // across the creek
  const c = { x: 20, z: -5, yaw: 0, load: 0, tipT: 0 }, a = newAuto();
  stepAutopilot(c, a, ctx({ balls: [far] }));
  assert.equal(a.target, null);
  assert.ok(a.skip.get(far.id) > 0, 'skipped');
  assert.ok(canScoop(far) && !canScoop({ ...far, kind: 'square' }));
});

test('two lapping carts that start nose to tail spread out round the Track', () => {
  const p = trackPoint(0), q = trackPoint(0.15);
  const carts = [{ x: p.x, z: p.z, yaw: 0, load: 0, tipT: 0 }, { x: q.x, z: q.z, yaw: 0, load: 0, tipT: 0 }];
  const autos = [newAuto('lap'), newAuto('lap')];
  const TAU = 2 * Math.PI;
  for (let i = 0; i < 20 * 90; i++) carts.forEach((c, k) => {
    const o = carts[1 - k];
    stepAutopilot(c, autos[k], ctx({ t: i * 0.05, mul: () => 1.3, lappers: [trackTh(o.x, o.z)] }));
  });
  const g = ((trackTh(carts[1].x, carts[1].z) - trackTh(carts[0].x, carts[0].z)) % TAU + TAU) % TAU;
  assert.ok(g > 2.4 && g < TAU - 2.4, `about half a lap apart after 90 s (${g.toFixed(2)} rad)`);
});

test('the Stadium: a crew\'s two autopilot carts harvest by default, from different patches', () => {
  const clock = { t: 1_000_000 };
  const crew = new Crew('SPRD', { venue: 3, day: 9, venueDay: 1, up: { shed: 1, cart: 4 } }, { shiftSecs: 300, seed: 5, now: () => clock.t, modules: [stadium] });
  const p = crew.join('Pat'); crew.connect(p);
  crew.startShift();
  p.x = -60; p.z = 30;
  const rest = (x, z) => { const b = crew.addBall({ x, y: 0.06, z, vx: 0, vy: 0, vz: 0, kind: 'range' }); b.rest = true; };
  for (let i = 0; i < 20; i++) rest(-25 + (i % 5), -45 - Math.floor(i / 5));
  for (let i = 0; i < 20; i++) rest(30 + (i % 5), -50 - Math.floor(i / 5));
  for (let i = 0; i < 20; i++) { clock.t += 50; crew.tick(0.05); }
  const st = crew.mods.state('stadium');
  assert.deepEqual(crew.carts.map(c => c.auto), ['harvest', 'harvest']);
  const [a, b] = st.auto.map(o => o.area);
  assert.ok(a && b, 'both carts have a patch');
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 40, 'one patch each');
  assert.deepEqual(crew.snapshot().mods.stadium.auto, ['harvest', 'harvest']);
});

// ---- item 3: the drones and the teenagers ----------------------------------------------------------------------------
const twoPatches = crew => {
  const rest = (x, z) => { const b = crew.addBall({ x, y: 0.06, z, vx: 0, vy: 0, vz: 0, kind: 'range' }); b.rest = true; return b; };
  const a = [], b = [];
  for (let i = 0; i < 15; i++) a.push(rest(-25 + (i % 5), -45 - Math.floor(i / 5)));
  for (let i = 0; i < 15; i++) b.push(rest(25 + (i % 5), -60 - Math.floor(i / 5)));
  return [a, b];
};
const apart = (p, q) => Math.hypot(p.x - q.x, p.z - q.z) >= SPREAD.CLAIM_R;

test('drones (no zone, no strays): each takes its own patch', async () => {
  const { default: county } = await import('../server/venues/county.mjs');
  const clock = { t: 1_000_000 };
  const crew = new Crew('DRSP', { venue: 4, day: 12, venueDay: 1, up: { shed: 1, drones: 1 } }, { shiftSecs: 300, seed: 3, now: () => clock.t, modules: [county] });
  const p = crew.join('Pat'); crew.connect(p); crew.startShift(); p.x = -60; p.z = 30;
  for (const b of [...crew.balls.values()]) crew.balls.delete(b.id);
  const [pa, pb] = twoPatches(crew);
  crew.mods.call('tick', 0.05);
  const st = crew.mods.state('county');
  assert.equal(st.drones.length, 2);
  const [d0, d1] = st.drones;
  assert.ok(d0.area && d1.area && apart(d0.area, d1.area), 'two patches');
  const inA = id => pa.some(b => b.id === id), inB = id => pb.some(b => b.id === id);
  assert.ok((inA(d0.target) && inB(d1.target)) || (inB(d0.target) && inA(d1.target)), 'one drone per patch');
});

test('teenagers: each takes its own patch when there are enough of them', () => {
  const clock = { t: 1_000_000 };
  const crew = new Crew('TNSP', { venue: 1, day: 5, venueDay: 1, up: { shed: 1, helpers: 2 } }, { shiftSecs: 300, seed: 3, now: () => clock.t });
  const p = crew.join('Pat'); crew.connect(p); crew.startShift(); p.x = -60; p.z = 30;
  for (const b of [...crew.balls.values()]) crew.balls.delete(b.id);
  twoPatches(crew);
  crew.stepHelpers(0.05);
  const hs = crew.helpers.filter(h => h.area);
  assert.ok(hs.length >= 2, `${crew.helpers.length} teenagers, ${hs.length} with a patch`);
  for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) assert.ok(apart(hs[i].area, hs[j].area), 'no two on one patch');
});

test('a harvesting cart with no patch of its own cruises the Track (it never sits idle)', () => {
  const c = { x: 20, z: -5, yaw: 0, load: 0, tipT: 0 }, a = newAuto();
  const only = patch(-20, -40, 10);
  let moved = 0;
  for (let i = 0; i < 40; i++) moved += stepAutopilot(c, a, ctx({ t: i * 0.05, balls: only, claims: [{ x: -18, z: -39 }] })).moved;
  assert.equal(a.target, null, 'the only patch is the other cart\'s');
  assert.ok(moved > 5, `it drives (${moved.toFixed(1)} m in 2 s)`);
});
