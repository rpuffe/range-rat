// Shift jobs on the real Crew (server/venues/jobs.mjs): the deal, the counters, the pay, the bell, the save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { MODULES } from '../server/venues/index.mjs';
import { FRIES } from '../web/js/sim.js';
import { payFor, cleanSave } from '../web/js/jobs.js';

const CLUB = { venue: 1, day: 6, venueDay: 1, up: { shed: 1 } };
function make(save = null, { names = ['Pat'] } = {}) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('JOBS', save, { shiftSecs: 600, seed: 7, now: () => clock.t });
  const rats = names.map(n => { const p = crew.join(n); crew.connect(p); return p; });
  crew.startShift();
  for (const m of crew.mats) m.next = 1e9;   // no customers: only what the test does moves the counters
  crew.flush();
  const run = secs => { for (let i = 0; i < Math.round(secs * 20); i++) { clock.t += 50; crew.tick(0.05); } };
  const wire = () => crew.snapshot().mods.jobs;
  const rows = () => Object.fromEntries(wire().r.map(([id, have, need, done, pay]) => [id, { have, need, done: !!done, pay }]));
  const jobEvents = () => crew.events.filter(e => e.t === 'job');
  return { crew, rats, p: rats[0], clock, run, wire, rows, jobEvents };
}
// A crew whose deal includes the job: the same crew, tried on later days (the deal is a hash of the key and the day).
function makeWith(id, save, opt) {
  for (let day = 2; day < 40; day++) {
    const m = make({ ...save, day }, opt);
    if (id in m.rows()) return m;
  }
  assert.fail(`no day dealt ${id}`);
}

test('the jobs module is on the production list', () => {
  assert.ok(MODULES.some(m => m.id === 'jobs'));
});

test('a shift deals its rows: the bank and the hose, and one optional job on day 1', () => {
  const m = make();
  const w = m.wire();
  assert.equal(w.k, 0);
  assert.deepEqual(w.r.map(r => r[0]).slice(0, 2), ['bank', 'hose']);
  assert.equal(w.r.length, 3);
  assert.equal(m.rows().bank.need, 28, 'solo, day 1');
  assert.ok(w.r.every(r => r[1] === 0 && r[3] === 0));
  assert.ok(m.rows().oddity.pay >= 1, 'an open optional row says what it would pay');
});

test('there are no jobs at the Orbital', () => {
  const m = make({ venue: 5, day: 8, venueDay: 3 });
  assert.equal(m.crew.snapshot().mods.jobs, undefined);
});

test('banking balls completes the bank job, once, and a required job pays nothing', () => {
  const m = make();
  const cash0 = m.crew.cash;
  m.crew.bank(10, m.p.id);
  m.run(0.1);
  assert.deepEqual([m.rows().bank.have, m.rows().bank.done], [10, false]);
  const before = m.crew.cash;
  m.crew.bank(40, m.p.id);
  m.run(0.1);
  assert.equal(m.rows().bank.done, true);
  assert.equal(m.rows().bank.have, 28, 'the count stops at the need');
  const ev = m.jobEvents().filter(e => e.id === 'bank');
  assert.equal(ev.length, 1);
  assert.deepEqual([ev[0].req, ev[0].pay, ev[0].need], [true, 0, 28]);
  m.run(1);
  assert.equal(m.jobEvents().filter(e => e.id === 'bank').length, 1, 'no second event');
  assert.ok(m.crew.cash > cash0 && m.crew.cash - before < 1000, 'only the balls paid');
});

test('a serve of fries counts, a burnt one does not', () => {
  const m = makeWith('fries', CLUB);
  m.p.x = FRIES.SHED.x; m.p.z = FRIES.SHED.z;
  const need = m.rows().fries.need;
  const serve = quality => { m.clock.t += 5000; m.crew.input(m.p, { a: [{ t: 'serve', item: 'fries', quality }] }); m.run(0.1); };
  serve('burnt');
  assert.equal(m.rows().fries.have, 0);
  serve('good');
  assert.equal(m.rows().fries.have, 1);
  for (let i = 1; i < need; i++) serve('perfect');
  assert.equal(m.rows().fries.done, true);
  assert.equal(m.jobEvents().filter(e => e.id === 'fries' && e.req).length, 1);
});

test('an optional job pays the moment it is done: exactly payFor, once, with one job event', () => {
  const m = makeWith('bigbank', { day: 3, cash: 0 });
  m.crew.bank(300, m.p.id);   // enough for the big haul, well short of the goal card's own bank goal
  const cash = m.crew.cash, bv = m.crew.valueNow().bv;
  m.run(0.05);
  const opt = m.jobEvents().filter(e => !e.req);
  assert.equal(opt.length, 1);
  assert.equal(opt[0].id, 'bigbank');
  const want = payFor('bigbank', bv, 0, 1, 0);
  assert.ok(want > 0);
  assert.equal(opt[0].pay, want);
  assert.equal(Math.round((m.crew.cash - cash) * 100), Math.round(want * 100), 'the crew cash rose by exactly the pay');
  assert.equal(m.crew.stats.jobCash, want);
  assert.equal(m.rows().bigbank.done, true);
  assert.equal(m.rows().bigbank.pay, Math.max(1, Math.round(want)), 'the wire shows what was paid');
  m.run(2);
  assert.equal(m.jobEvents().filter(e => e.id === 'bigbank').length, 1, 'once');
  assert.equal(Math.round((m.crew.cash - cash) * 100), Math.round(want * 100));
});

test('a finished optional explore job is remembered, and the next day it is no longer forced', () => {
  const m = make();
  assert.ok('oddity' in m.rows());
  m.crew.events.push({ t: 'washed', id: 'gary', by: m.p.id, tip: 3 });   // the yard's thing is clean (washables.mjs)
  m.run(0.1);
  assert.equal(m.rows().oddity.done, true);
  assert.deepEqual(m.crew.toSave().mods.jobs.seen, ['oddity']);
  assert.equal(m.jobEvents().filter(e => e.id === 'oddity').length, 1);
});

test('a hopper wash with no item is not a weird thing', () => {
  const m = make();
  m.crew.events.push({ t: 'washed', by: m.p.id, n: 5 });
  m.run(0.1);
  assert.equal(m.rows().oddity.done, false);
});

function finishRequired(m) {
  m.crew.bank(1000, m.p.id);
  m.p.shift.hosed = 99;
  m.run(0.1);
}

test('the bell with every required job done raises the streak; a miss resets it', () => {
  const m = make();
  finishRequired(m);
  m.crew.endShift();
  let w = m.wire();
  assert.deepEqual([w.end.rd, w.end.rn, w.end.st], [2, 2, 1]);
  assert.equal(w.r.length, 3, 'the finished rows stay for the report');
  assert.equal(m.crew.toSave().mods.jobs.streak, 1);
  m.crew.startShift();
  assert.equal(m.wire().k, 1, 'tomorrow pays at the streak');
  assert.equal(m.wire().end, undefined);
  finishRequired(m); m.crew.endShift();
  assert.equal(m.wire().end.st, 2);
  m.crew.startShift();
  m.crew.bank(1000, m.p.id); m.run(0.1);   // the hose is not done
  m.crew.endShift();
  w = m.wire();
  assert.deepEqual([w.end.rd, w.end.rn, w.end.st], [1, 2, 0]);
  assert.deepEqual(w.end.miss, ['hose']);
  assert.equal(m.crew.toSave().mods?.jobs, undefined, 'a streak of nothing and nothing seen is not saved');
});

test('the streak raises tomorrow\'s optional pay by ten percent a day', () => {
  const m = make({ ...{ day: 3 }, mods: { jobs: { streak: 2, seen: [] } } });
  const pay = m.rows().oddity.pay, bv = m.crew.valueNow().bv;
  assert.equal(m.wire().k, 2);
  assert.equal(pay, Math.max(1, Math.round(payFor('oddity', bv, 0, 1, 2))));
  assert.ok(Math.abs(payFor('oddity', bv, 0, 1, 2) - payFor('oddity', bv, 0, 1, 0) * 1.2) < 0.011, 'twenty percent more than with no streak');
});

test('the deal is held for the shift: a late joiner does not change today\'s counts', () => {
  const m = make();
  const need = m.rows().bank.need;
  const q = m.crew.join('Quinn'); m.crew.connect(q);
  m.run(1);
  assert.equal(m.rows().bank.need, need);
});

test('a save without a jobs key loads and plays with no streak', () => {
  const m = make({ day: 4, cash: 50 });
  assert.equal(m.wire().k, 0);
  assert.equal(m.crew.toSave().mods?.jobs, undefined, 'and saves without one until something is earned');
});

test('a save keeps its streak and the jobs it has seen', () => {
  const saved = { day: 5, cash: 10, mods: { jobs: { streak: 3, seen: ['shack', 'oddity'] } } };
  const m = make(saved);
  assert.equal(m.wire().k, 3);
  const out = m.crew.toSave().mods.jobs;
  assert.deepEqual(out, { streak: 3, seen: ['shack', 'oddity'] });
  assert.deepEqual(cleanSave(JSON.parse(JSON.stringify(out))), out);
  const again = make({ ...saved, mods: { jobs: out } });
  assert.deepEqual(again.crew.toSave().mods.jobs, out);
});

test('a crew that earned nothing saves exactly as it did before the module', () => {
  const m = make({ day: 4, cash: 50 });
  m.run(5); m.crew.endShift();
  assert.equal(Object.hasOwn(m.crew.toSave().mods ?? {}, 'jobs'), false);
  const bare = new Crew('JOBS', { day: 4, cash: 50 }, { shiftSecs: 600, seed: 7, modules: MODULES.filter(x => x.id !== 'jobs') });
  const had = new Crew('JOBS', { day: 4, cash: 50 }, { shiftSecs: 600, seed: 7 });
  assert.deepEqual(JSON.parse(JSON.stringify(had.toSave().mods ?? null)), JSON.parse(JSON.stringify(bare.toSave().mods ?? null)));
});
