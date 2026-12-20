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
  assert.deepEqual(w.r.map(r => r[0]).slice(0, 2), ['bank', 'hose']);
  assert.equal(w.r.length, 3);
  assert.equal(m.rows().bank.need, 28, 'solo, day 1');
  assert.ok(w.r.every(r => r[1] === 0 && r[3] === 0));
  assert.ok(w.r[2][4] >= 1, 'an open optional row says what it pays');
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

test('an optional job pays the moment it is done: the figure the HUD showed, once, with one job event', () => {
  const m = makeWith('bigbank', { day: 3, cash: 0 });
  const want = m.rows().bigbank.pay;
  assert.equal(want, Math.max(1, Math.round(payFor('bigbank', m.crew.valueNow().bv, 0, 1))));
  m.crew.bank(300, m.p.id);   // enough for the big haul, well short of the goal card's own bank goal
  const cash = m.crew.cash;
  m.run(0.05);
  const opt = m.jobEvents().filter(e => !e.req);
  assert.equal(opt.length, 1);
  assert.equal(opt[0].id, 'bigbank');
  assert.equal(opt[0].pay, want);
  assert.equal(Math.round((m.crew.cash - cash) * 100), want * 100, 'the crew cash rose by exactly the pay');
  assert.equal(m.crew.stats.jobCash, want);
  assert.deepEqual([m.rows().bigbank.done, m.rows().bigbank.pay], [true, want]);
  m.run(2);
  assert.equal(m.jobEvents().filter(e => e.id === 'bigbank').length, 1, 'once');
  assert.equal(Math.round((m.crew.cash - cash) * 100), want * 100);
});

test('a finished optional explore job is remembered', () => {
  const m = makeWith('oddity');
  m.crew.stats.weird = 1;   // the yard's thing is clean (washables.mjs counts it)
  m.run(0.1);
  assert.equal(m.rows().oddity.done, true);
  assert.deepEqual(m.crew.toSave().mods.jobs.seen, ['oddity']);
  assert.equal(m.jobEvents().filter(e => e.id === 'oddity').length, 1);
});

test('a TARGET counts even when its event is flushed before the module ticks again', () => {
  const m = makeWith('target', { venue: 2, venueDay: 3, cash: 0 });
  for (let i = 0; i < 4; i++) { m.run(0.05); if (i % 2) m.crew.flush(); }
  m.crew.stats.targets = 1; m.crew.events.push({ t: 'target' });   // tiered.mjs, from onRest: after the modules' tick
  m.crew.flush();                                                   // the server sends and clears the events
  m.run(0.05);
  assert.equal(m.rows().target.done, true);
});

test('hired help and autopilot carts do not finish the bank, big haul or cart jobs for a standing Rat', () => {
  for (const id of ['bigbank', 'cart']) {
    const m = makeWith(id, { venue: 3, venueDay: 3, cash: 0, up: { cart: 1 } });
    m.crew.bank(5000, 'night', 'helper');
    m.crew.stats.carted += 5000; m.crew.stats.picked += 5000;   // what stadium.mjs adds for every autopilot scoop
    m.run(0.2);
    assert.deepEqual([m.rows().bank.have, m.rows().bank.done, m.rows()[id].have, m.rows()[id].done], [0, false, 0, false], id);
    assert.equal(m.crew.stats.jobCash ?? 0, 0, 'and nothing was paid');
    m.p.shift.carted = (m.p.shift.carted ?? 0) + 5000;   // crew.mjs keeps a driver's own scoops here
    m.run(0.1);
    assert.deepEqual([m.rows().bank.done, m.rows()[id].done], [true, true], id);
  }
});

test('the washer job counts only what a Rat cranks, and is not dealt once a motor or GERALD does the washing', () => {
  const m = makeWith('wash', { up: { washer: 1 } });
  m.crew.hopper.n = 500; m.crew.hopper.credit = 50;
  m.crew.washBalls(200, 'machine'); m.crew.washBalls(100, 'robot');
  m.run(0.1);
  assert.deepEqual([m.rows().wash.have, m.rows().wash.done], [0, false]);
  m.crew.washBalls(m.rows().wash.need, m.p.id);
  m.run(0.1);
  assert.equal(m.rows().wash.done, true);
  for (const up of [{ washer: 2 }, { washer: 3 }, { washer: 1, robot: 1 }, {}])
    for (let day = 2; day < 30; day++) assert.ok(!('wash' in make({ day, up }).rows()), JSON.stringify(up));
});

test('a day played again after a restart does not pay the same optional job twice', () => {
  const a = makeWith('swing', { cash: 0 });
  const day = a.crew.day;
  a.crew.stats.swings = 99; a.run(0.1);
  const paid = a.rows().swing.pay, cash = a.crew.cash;
  assert.ok(paid > 0 && cash >= paid);
  const save = JSON.parse(JSON.stringify(a.crew.toSave()));
  assert.deepEqual(save.mods.jobs.paid, { day: day, ids: { swing: paid } });
  const b = make({ ...save, day: day });   // the same day again, with the cash it had
  assert.deepEqual([b.rows().swing.done, b.rows().swing.pay], [true, paid], 'it comes back done and paid');
  b.crew.stats.swings = 99; b.run(1);
  assert.equal(b.crew.cash, cash);
  assert.equal(b.jobEvents().filter(e => e.id === 'swing').length, 0);
  const c = make({ ...save, day: day + 1 });
  assert.equal(c.crew.toSave().mods?.jobs?.paid, undefined, 'a new day starts clean');
});

function finishRequired(m) {
  m.crew.bank(1000, m.p.id);
  m.p.shift.hosed = 99;
  m.run(0.1);
}

test('the bell counts the required jobs and names a miss; nothing carries to tomorrow', () => {
  const m = make();
  finishRequired(m);
  m.crew.endShift();
  let w = m.wire();
  assert.deepEqual([w.end.rd, w.end.rn, w.end.miss], [2, 2, []]);
  assert.equal(w.r.length, 3, 'the finished rows stay for the report');
  m.crew.startShift();
  assert.equal(m.wire().end, undefined);
  const cash = m.crew.cash;
  m.crew.bank(1000, m.p.id); m.run(0.1);   // the hose is not done
  const banked = m.crew.cash;
  m.crew.endShift();
  w = m.wire();
  assert.deepEqual([w.end.rd, w.end.rn], [1, 2]);
  assert.deepEqual(w.end.miss, ['hose']);
  assert.ok(banked > cash && m.crew.cash >= banked, 'a miss takes no cash');
  assert.equal(m.crew.toSave().mods?.jobs, undefined, 'nothing seen is not saved');
});

test('a streak an older build saved is dropped and changes no pay', () => {
  const m = make({ ...{ day: 3 }, mods: { jobs: { streak: 2, seen: [] } } });
  const pay = m.rows().oddity.pay, bv = m.crew.valueNow().bv;
  assert.equal(pay, Math.max(1, Math.round(payFor('oddity', bv, 0, 1))));
  assert.equal(m.crew.toSave().mods?.jobs, undefined);
});

test('the deal is held for the shift: a late joiner does not change today\'s counts', () => {
  const m = make();
  const need = m.rows().bank.need;
  const q = m.crew.join('Quinn'); m.crew.connect(q);
  m.run(1);
  assert.equal(m.rows().bank.need, need);
});

test('a save without a jobs key loads and plays', () => {
  const m = make({ day: 4, cash: 50 });
  assert.ok(m.wire().r.length > 0);
  assert.equal(m.crew.toSave().mods?.jobs, undefined, 'and saves without one until something is earned');
});

test('a save keeps the jobs it has seen', () => {
  const saved = { day: 5, cash: 10, mods: { jobs: { seen: ['shack', 'oddity'] } } };
  const m = make(saved);
  const out = m.crew.toSave().mods.jobs;
  assert.deepEqual(out, { seen: ['shack', 'oddity'] });
  assert.deepEqual(cleanSave(JSON.parse(JSON.stringify(out))).seen, out.seen);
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
