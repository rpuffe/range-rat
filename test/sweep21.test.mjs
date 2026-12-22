// Bug sweep, 2026-12-21: the server core. One test a bug, each from a run that showed it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew, cleanName } from '../server/crew.mjs';
import { SIM, POND } from '../web/js/sim.js';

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
  run(5); crew.disconnect(b); run(0.2); crew.connect(b); run(3);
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
