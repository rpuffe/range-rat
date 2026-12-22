// Bug sweep, 2026-12-21: the server core. One test a bug, each from a run that showed it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew, cleanName } from '../server/crew.mjs';
import { seatIsGone, retryMs } from '../web/js/net.js';
import { createPadHolds } from '../web/js/padbind.js';
import { SIM, POND, BAYS } from '../web/js/sim.js';
import { readFileSync } from 'node:fs';
import tourney from '../server/venues/tourney.mjs';
import goldrush from '../server/venues/goldrush.mjs';
import happyhour from '../server/venues/happyhour.mjs';

function mk(save, names = ['A']) {
  const clock = { t: 1e6 };
  const crew = new Crew('TEST', save, { seed: 5, now: () => clock.t });
  const rats = names.map(n => { const p = crew.join(n); crew.connect(p); return p; });
  const run = (secs, each) => { for (let i = 0; i < Math.round(secs * 20); i++) { clock.t += 50; each?.(); crew.tick(0.05); if (i % 2) crew.flush(); } };
  return { crew, clock, rats, run };
}
const reload = crew => JSON.parse(JSON.stringify(crew.toSave()));

test('a Rat whose client keeps sending the same spot goes idle; moving, looking or acting is not idle', () => {
  const { crew, clock, rats: [a, b] } = mk({ day: 5 }, ['A', 'B']);
  crew.startShift();
  const idle = () => crew.huddleIn(b, clock.t);
  b.x = -40; b.z = -100;
  const send = (secs, msg) => { for (let i = 0; i < secs * 15; i++) { clock.t += 1000 / 15; crew.input(b, msg(i)); } };
  crew.input(b, { x: b.x, z: b.z, yaw: 1 });
  assert.equal(idle(), false);
  send(25, () => ({ x: b.x, z: b.z, yaw: 1 }));
  assert.equal(idle(), true, '25 s on one spot, still sending');
  send(1, i => ({ x: b.x + 0.1, z: b.z, yaw: 1 }));
  assert.equal(idle(), false, 'a step');
  send(25, () => ({ x: b.x, z: b.z, yaw: 1 }));
  send(1, i => ({ x: b.x, z: b.z, yaw: 1 + i / 10 }));
  assert.equal(idle(), false, 'a look around');
  assert.ok(a);
});

test('standing still does not bank up a long step for the speed clamp', () => {
  const { crew, clock, rats: [a] } = mk({ day: 5 });
  crew.startShift();
  a.x = 0; a.z = -40;
  for (let i = 0; i < 300; i++) { clock.t += 66; crew.input(a, { x: 0, z: -40 }); }
  clock.t += 66; crew.input(a, { x: 0, z: -90 });
  assert.ok(a.z > -43, `moved to ${a.z} in one message`);
});

function readyToSign() {
  const m = mk({ v: 6, day: 10, venue: 0, venueDay: 9, cash: 1e6, up: {} }, ['A', 'B']);
  m.crew.startShift(); m.run(2);
  for (const r of m.crew.goalRows()) if (r.kind !== 'fee') { m.crew.goals.done.includes(r.id) || m.crew.goals.done.push(r.id); m.crew.goals.n[r.id] = r.need ?? 99; }
  m.crew.promoDay = null; m.crew.endShift();
  assert.equal(m.crew.promoInfo()?.ready, true);
  return m;
}
test('the last unsigned Rat leaving completes the promotion', () => {
  const { crew, rats: [a, b], run } = readyToSign();
  crew.input(a, { a: [{ t: 'sign', on: true }] });
  crew.disconnect(b); run(2);
  assert.equal(crew.venue, 0, 'a dropped stream gets a few seconds');
  run(8);
  assert.equal(crew.venue, 1);
});
test('a blink in the unsigned Rat\'s stream neither starts the day nor signs for them', () => {
  const { crew, rats: [a, b], run } = readyToSign();
  crew.input(a, { a: [{ t: 'sign', on: true }, { t: 'start' }] });
  run(25); crew.disconnect(b); run(0.2); crew.connect(b); run(3);   // past the 20 s Ready timer, which the signatures hold
  assert.equal(crew.phase, 'report'); assert.equal(crew.venue, 0);
  crew.input(b, { a: [{ t: 'sign', on: true }] });
  assert.equal(crew.venue, 1);
});

test('a restart mid-shift replays the same venue day and sends one teenager', () => {
  let m = mk({ v: 6, day: 2, venue: 0, venueDay: 1, up: {} });
  m.crew.startShift(); m.run(1);
  assert.equal(m.crew.up.helpers, 1);
  for (let i = 0; i < 3; i++) { m = mk(reload(m.crew)); m.crew.startShift(); m.run(1); }
  assert.equal(m.crew.up.helpers, 1); assert.equal(m.crew.venueDay, 2);
  m = mk({ v: 6, day: 9, venue: 1, venueDay: 0, up: { shed: 1, gear: 2 } });
  m.crew.startShift(); m.run(1);
  for (let i = 0; i < 3; i++) { m = mk(reload(m.crew)); m.crew.startShift(); m.run(1); }
  assert.equal(m.crew.venueDay, 1); assert.equal(m.crew.pondOpen(), false);
  m.crew.endShift();
  assert.equal(reload(m.crew).venueDay, 1, 'a finished shift keeps its day');
});

test('a diver at the bell has the bag in the pocket next morning', () => {
  const { crew, rats: [a], run } = mk({ v: 6, day: 20, venue: 2, venueDay: 4, cash: 1e5, pondSunk: 30, mowe: { tame: true }, up: { gear: 3, shed: 1 } });
  crew.startShift(); crew.revealT = 0; run(2);
  a.x = POND.x; a.z = POND.z; run(0.2);
  const b = [...crew.balls.values()].find(q => q.sunk); a.x = b.x; a.z = b.z;
  assert.ok(crew.pondPickup(a, b.id));
  const bag = a.bag, pocket = a.pocket;
  crew.endShift(); run(1); crew.startShift(); run(0.2);
  assert.equal(a.bag, 0); assert.equal(a.pocket, pocket + bag);
});

test('names: object keys are dressed up, and two unnamed Rats differ', () => {
  for (const n of ['constructor', '__proto__', 'toString', 'propertyIsEnumerable']) assert.equal(cleanName(n) in {}, false, n);
  assert.equal(cleanName('Ann'), 'Ann');
  const { crew, rats: [a] } = mk({ day: 3, cash: 1e6 }, ['constructor']);
  assert.ok(crew.buy(a, 'shoes') !== false); assert.equal(crew.up.shoes, 1);
  const r = crew.join(''); crew.join(''); crew.removePlayer(r); crew.join('');
  const names = [...crew.players.values()].map(p => p.name);
  assert.equal(new Set(names).size, names.length, names.join());
});

test('a dropped stream counts as activity, so an idle tab gets the full time to come back', () => {
  const { crew, clock, rats: [a] } = mk({ day: 3 });
  clock.t += 11 * 60_000; crew.disconnect(a);
  assert.equal(crew.lastActive, clock.t);
});

// ---- where features meet ----
import { UFO } from '../web/js/uforules.js';
import { stopsFor } from '../web/js/slots/rules.js';

test('jobs: what a Rat did still counts after they leave', () => {
  const { crew, rats: [a, b], run } = mk({ day: 4 }, ['Ann', 'Bob']);
  crew.startShift();
  const st = crew.mods.state('jobs');
  st.live.rows = [{ id: 'bank', req: true, need: 72, have: 0, done: false, paid: 0 }];
  b.shift.banked += 30; run(0.1);
  crew.removePlayer(b); a.shift.banked += 20; run(0.1);
  assert.equal(st.live.rows[0].have, 50);
});

test('jobs: a cart or an oddity hosed clean counts for "Hose N things clean", and not for the ledger badge', () => {
  const { crew, clock, rats: [a], run } = mk({ day: 12, venue: 1, venueDay: 4, mowe: { pack: true }, up: { cart: 1, shed: 1 } });
  crew.startShift(); crew.revealT = 0;
  const st = crew.mods.state('jobs');
  st.live.rows = [{ id: 'hose', req: true, need: 3, have: 0, done: false, paid: 0 }];
  const cart = crew.carts[0]; cart.mud = 0.06; a.x = cart.x + 1; a.z = cart.z; a.wand = true; a.hand = 'washer';
  for (let i = 0; i < 20 && cart.mud > 0; i++) { clock.t += 200; crew.wash(a, 0.2, 'cart'); }
  assert.equal(cart.mud, 0); assert.equal(a.shift.hosed, 0);
  run(0.1);
  assert.equal(st.live.rows[0].have, 1);
});

test('no breakdown while members\' balls are out or the saucer has a visit', () => {
  const { crew } = mk({ day: 14, venue: 1, venueDay: 5, up: { washer: 1, shed: 1 } });
  crew.startShift(); crew.revealT = 0;
  crew.garyDay = 99; crew.bossToday = () => false; crew.promoDay = null;
  const due = () => { crew.bd = null; crew.bdDone = false; crew.bdRollAt = 0; crew.shiftT = 60; crew.bdPick = 0; crew.stepBreakdown(0.05); return !!crew.bd; };
  const t = crew.mods.state('tourney'), u = crew.mods.state('ufo');
  assert.equal(due(), true, 'the control');
  t.balls = [{ id: 'x', f: 0, j: 0, st: 'out', left: 9 }]; assert.equal(due(), false); t.balls = [];
  t.held = { a: 1 }; assert.equal(due(), false); t.held = {};
  u.visit = { ph: 'claim' }; assert.equal(due(), false); u.visit = null;
  assert.equal(due(), true);
});

test('the whistle is not offered while the beaten boss is still on the grass', () => {
  const { crew } = mk({ day: 20, venue: 1, venueDay: 6, mowe: { tame: true } });
  crew.startShift(); crew.bossToday = () => false;
  assert.equal(crew.whistleState(), 1);
  crew.mower = { kind: 'boss', phase: 'done' };
  assert.equal(crew.whistleState(), 0);
});

test('"fix now" costs the same after a restart', () => {
  const m = mk({ day: 12, venue: 1, venueDay: 4, cash: 1e6 });
  m.crew.startShift(); m.crew.stats.cash = 80_000; m.crew.endShift();
  const last = m.crew.stats.cash;
  const night = mk(reload(m.crew)); night.crew.startShift();
  assert.equal(night.crew.lastShiftCash, last, 'loaded from the report');
  const mid = mk(reload(night.crew)); mid.crew.startShift();
  assert.equal(mid.crew.lastShiftCash, last, 'loaded from mid-shift');
  mid.crew.stats.cash = 5; mid.crew.endShift(); const now = mid.crew.stats.cash; mid.crew.startShift();
  assert.equal(mid.crew.lastShiftCash, now);
});

test('slots: a restart mid-spin gives the stake back, once', () => {
  const m = mk({ day: 12, venue: 1, venueDay: 4, cash: 1000 });
  m.crew.startShift();
  const st = m.crew.mods.state('slots');
  m.crew.cash = 950; st.n = 1; st.spin = { by: m.rats[0].id, name: 'A', i: 0, stake: 50, stops: stopsFor('jackpot'), t: 0, dur: 3 };
  const again = mk(reload(m.crew));
  assert.equal(again.crew.cash, 1000);
  assert.equal(mk(reload(again.crew)).crew.cash, 1000);
});

test('the Visitors: a claimant back in a new seat can still file', () => {
  const { crew, clock, rats: [a, b], run } = mk({ day: 6 }, ['Ann', 'Bob']);
  crew.startShift();
  const st = crew.mods.state('ufo');
  st.visit = { ph: 'claim', t: 1, id: a.id, ox: 0, oz: 0, no: 417, claim: { by: a.id, no: 417, filed: false, m: 0, wit: [], paid: null, x: 0, z: 0, t: 0 } };
  run(0.1); crew.removePlayer(a); run(1);
  const back = crew.join('Ann'); crew.connect(back); run(0.1);
  assert.equal(st.visit.claim.by, back.id);
  back.x = UFO.TABLE.x; back.z = UFO.TABLE.z + 1.5; clock.t += 1000;
  crew.input(back, { a: [{ t: 'ufo', k: 'file' }] });
  assert.equal(st.visit.claim.filed, true);
  assert.ok(b);
});

test('MOW-E hitting a Rat whose armour holds is not a run-over', () => {
  const hit = up => {
    const { crew, rats: [a] } = mk({ day: 16, venue: 1, venueDay: 3, up });
    crew.startShift(); crew.revealT = 0;
    let falls = 0;
    const real = crew.knockDown.bind(crew);
    crew.knockDown = (...args) => { const r = real(...args); if (r.downSecs > 0) falls++; return r; };
    crew.moweStart(); for (let i = 0; i < 20 * 90 && crew.mower?.kind === 'boss'; i++) { a.x = crew.mower.x; a.z = crew.mower.z; crew.stepBossFight(0.05); a.down = 0; }
    return { falls, ran: crew.stats.runOver, mowed: a.shift.mowed };
  };
  for (const up of [{}, { hardhat: 1, mattress: 1, suit: 1 }]) { const r = hit(up); assert.equal(r.ran, r.falls); assert.equal(r.mowed, r.falls); }
  assert.ok(hit({}).falls > 0, 'the control: he does flatten a bare Rat');
});

test('no two handlers in the event list share a name: the second one would never run', () => {
  const src = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  const at = src.indexOf('switch (e.t) {'); assert.ok(at > 0);
  const body = src.slice(at, src.indexOf('\nfunction ', at));
  const names = [...body.matchAll(/^ {4}((?:case '[^']+':\s*)+)/gm)].flatMap(m => [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]));
  assert.ok(names.length > 60, `${names.length} handlers found`);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});

// What a client draws, built only from what the server sends.
const drawn = (list, crew) => { for (const e of crew.flush().ev) { if (e.t === 'spawn') list.add(e.id); else if (e.t === 'gone') list.delete(e.id); } return list; };

test('balls MOW-E dropped that nobody picked up leave every screen at the bell', () => {
  const { crew } = mk({ day: 7, venue: 1, venueDay: 2 });
  crew.startShift(); const list = drawn(new Set(), crew);
  for (let i = 0; i < 5; i++) crew.addBall({ x: i, y: 0, z: -40, vx: 0, vy: 0, vz: 0, kind: 'range', mul: 2, mowe: true });
  drawn(list, crew); crew.moweBell(); drawn(list, crew);
  assert.deepEqual([...list].filter(id => !crew.balls.has(id)), []);
});

for (const [name, mod] of [['tourney', tourney], ['goldrush', goldrush], ['happyhour', happyhour]]) {
  test(`${name}: a ball still out at the bell leaves every screen`, () => {
    for (const venue of [0, 1, 2, 3, 4, 5]) {
      const { crew } = mk({ day: 12, venue, venueDay: 2 });
      crew.startShift(); const list = drawn(new Set(), crew);
      const b = crew.addBall({ x: 0, y: 0, z: -40, vx: 0, vy: 0, vz: 0, kind: 'range' });
      drawn(list, crew);
      mod.endShift(crew, { balls: [{ id: b.id, st: 'out', x: 0, z: -40 }], held: {}, claimed: 0, lapsed: 0 });
      drawn(list, crew);
      assert.equal(list.has(b.id), crew.balls.has(b.id), `venue ${venue}`);
    }
  });
}

test('a swing with no room left on the range keeps the ball in the pocket', () => {
  const { crew, clock, rats: [a] } = mk({ day: 5 });
  crew.startShift(); crew.phase = 'shift';
  a.x = BAYS[0].x; a.z = BAYS[0].z; a.pocket = 4; a.pocketW = 4; a.swungAt = 0; clock.t += 5000;
  while (crew.addBall({ x: 0, y: 0, z: -40, vx: 0, vy: 0, vz: 0, kind: 'range' }));
  assert.equal(crew.swing(a, { yaw: 0, pitch: 0.5, power: 1 }), false);
  assert.equal(a.pocket, 4);
  crew.balls.delete([...crew.balls.keys()][0]);
  assert.equal(crew.swing(a, { yaw: 0, pitch: 0.5, power: 1 }), true);
  assert.equal(a.pocket, 3);
});

test('a drop ends only on the game\'s own answer: a deploy\'s errors keep trying', () => {
  const e = (status, message) => Object.assign(new Error(message), { status });
  assert.equal(seatIsGone(e(404, 'No crew with that code.')), true);
  assert.equal(seatIsGone(e(409, 'That crew is full (6 max).')), true);
  for (const x of [e(503, 'HTTP 503'), e(502, 'HTTP 502'), e(500, 'HTTP 500'), e(404, 'HTTP 404'), new TypeError('Failed to fetch')]) assert.equal(seatIsGone(x), false, x.message);
  assert.ok(retryMs(0) >= 1000 && retryMs(500) <= 5000);
});

test('a pad hold ends when the button comes up under a card, or the pad is gone', () => {
  const log = [], h = createPadHolds({ 7: () => log.push('rt'), 2: () => log.push('x') });
  const down = (...b) => ({ down: Object.fromEntries(b.map(i => [i, true])) });
  h.step(down()); assert.deepEqual(log, [], 'nothing started, nothing ends');
  h.start(7); h.start(2); h.step(down(7, 2)); assert.deepEqual(log, []);
  h.step(down(2)); h.step(down(2)); assert.deepEqual(log, ['rt'], 'once');
  h.step(null); assert.deepEqual(log, ['rt', 'x']);
});

test('a crew whose streams all drop is not promoted, whoever signed', () => {
  const { crew, rats: [a, b], run } = readyToSign();
  crew.input(a, { a: [{ t: 'sign', on: true }] });
  crew.disconnect(a); crew.disconnect(b);
  const cash = crew.cash;
  run(20);
  assert.deepEqual([crew.venue, crew.cash], [0, cash], 'B never agreed');
});

test('a signature survives a blink while a mate signs and takes it back', () => {
  const { crew, rats: [a, b], run } = readyToSign();
  crew.input(a, { a: [{ t: 'sign', on: true }] });
  crew.disconnect(a); run(1);
  b.online || crew.connect(b);
  crew.input(b, { a: [{ t: 'sign', on: false }] });
  assert.ok(crew.signed.has(a.id), 'still signed');
  crew.connect(a); run(1);
  crew.input(b, { a: [{ t: 'sign', on: true }] }); run(1);
  assert.equal(crew.venue, 1);
});

test('the ending needs somebody holding: a crew that stands still does not bank Ball No. 1', () => {
  const { crew, clock, rats: [a, b] } = mk({ day: 60, venue: 5 }, ['A', 'B']);
  crew.startShift();
  const lb = { phase: 'huddle', oneBy: a.id, by: a.id, home: [1], need: 1, sweep: 0, key: null };
  let banked = 0; crew.depositOne = () => { banked++; };
  clock.t += 60000;   // both idle: each counts as in the ring and held
  for (let i = 0; i < 200; i++) crew.stepHuddle(lb, 0.05);
  assert.equal(lb.held.length, 2); assert.equal(banked, 0);
  b.holding = true;
  for (let i = 0; i < 70; i++) crew.stepHuddle(lb, 0.05);
  assert.ok(banked > 0, 'one holds, the idle one does not stall it');
});
