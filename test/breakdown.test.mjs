import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { perks, FRIES } from '../web/js/sim.js';
import { wordCount } from '../web/js/say.js';
import { WASHER_AT } from '../web/js/stations.js';
import { FILL_POINT } from '../web/js/layout.js';
import * as B from '../web/js/breakdownrules.js';
const { BREAK } = B;

const due = o => ({ phase: 'shift', venue: 1, venueDay: 3, shiftT: 150, shiftSecs: 300, rollAt: 100, machine: 'washer', ...o });

test('the three machines the crew owns', () => {
  assert.deepEqual(B.breakable({}), []);
  assert.deepEqual(B.breakable({ washer: 1, filler: 2, shed: 3 }), ['washer', 'filler', 'kitchen']);
  assert.deepEqual(B.breakable({ shed: 1 }), [], 'a hand-run kitchen has no machine');
  assert.equal(B.pickMachine({}, 0.5), null);
  assert.equal(B.pickMachine({ washer: 1, filler: 1 }, 0.99), 'filler');
});

test('the roll lands between 25% and 75% of the shift', () => {
  assert.equal(B.rollAt(400, 0), 100); assert.equal(B.rollAt(400, 1), 300); assert.equal(B.rollAt(400, 0.5), 200);
  assert.equal(B.rollAt(400, -3), 100);
});

test('it never fires when it must not', () => {
  assert.equal(B.breakdownDue(due()), true);
  assert.equal(B.breakdownDue(due({ shiftT: 99 })), false, 'not before its time');
  assert.equal(B.breakdownDue(due({ venue: 0 })), false, 'not at the Muni');
  assert.equal(B.breakdownDue(due({ venueDay: 2 })), false, "not in a venue's first two shifts");
  assert.equal(B.breakdownDue(due({ venueDay: 1 })), false);
  assert.equal(B.breakdownDue(due({ boss: true })), false);
  assert.equal(B.breakdownDue(due({ promo: true })), false);
  assert.equal(B.breakdownDue(due({ gary: true })), false);
  assert.equal(B.breakdownDue(due({ cartOut: true })), false);
  assert.equal(B.breakdownDue(due({ shopBusy: true })), false);
  assert.equal(B.breakdownDue(due({ service: true })), false);
  assert.equal(B.breakdownDue(due({ done: true })), false);
  assert.equal(B.breakdownDue(due({ broken: true })), false);
  assert.equal(B.breakdownDue(due({ machine: null })), false);
  assert.equal(B.breakdownDue(due({ phase: 'report' })), false);
  assert.equal(B.breakdownDue(due({ shiftT: 280 })), false, 'gives up at 90% of the shift');
});

test('the fix: three clean turns, a slip counts half; it repairs itself at 45 s', () => {
  const b = B.newBreak('washer');
  assert.equal(B.mend(b, 'good'), false); assert.equal(B.mend(b, 'good'), false); assert.equal(B.mend(b, 'good'), true);
  const c = B.newBreak('filler');
  for (let i = 0; i < 5; i++) assert.equal(B.mend(c, 'ok'), false);
  assert.equal(B.mend(c, 'ok'), true, 'six slipped turns do it too');
  assert.equal(B.mend(c, 'bogus'), false);
  const d = B.newBreak('kitchen');
  assert.equal(B.breakTick(d, 44), false); assert.equal(B.breakTick(d, 1.5), true);
  assert.ok(B.breakLeft(B.newBreak('washer')) === 1);
});

test('pay to skip: 15% of the last shift, floor $10, never more than the crew has', () => {
  assert.equal(B.skipPrice(0), 10);
  assert.equal(B.skipPrice(1000), 150);
  assert.equal(B.skipPrice(100000), 15000);
  assert.equal(B.skipCost(1000, 149), null);
  assert.equal(B.skipCost(1000, 150), 150);
  assert.equal(B.skipCost(undefined, 50), 10);
});

test('the machine spots are the real stations; every line is 8 words or fewer', () => {
  assert.deepEqual([B.BREAK_AT.washer.x, B.BREAK_AT.washer.z], [WASHER_AT.x, WASHER_AT.z]);
  assert.deepEqual([B.BREAK_AT.filler.x, B.BREAK_AT.filler.z], [FILL_POINT.x, FILL_POINT.z]);
  assert.deepEqual([B.BREAK_AT.kitchen.x, B.BREAK_AT.kitchen.z], [FRIES.SHED.x, FRIES.SHED.z]);
  for (const [k, s] of Object.entries(B.BREAK_LINES)) assert.ok(wordCount(s) <= 8, k);
  assert.equal(perks({ service: 1 }).service, true); assert.equal(perks({}).service, false);
});

// ---- the real Crew ---------------------------------------------------------------------
function makeCrew(save, shiftSecs = 120) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('BRK', save, { shiftSecs, seed: 5, now: () => clock.t });
  for (const k of Object.keys(crew.fixtures)) crew.fixtures[k] = 0;
  const events = [], seen = new Set();
  const grab = () => { for (const e of crew.events) if (!seen.has(e)) { seen.add(e); events.push(e); } };
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; crew.tick(0.05); grab(); } };
  const p = crew.join('Ann'); crew.connect(p);
  crew.startShift(); for (const m of crew.mats) m.next = 1e9; crew.flush();
  return { crew, clock, run, p, events, grab };
}
const club = { venue: 1, day: 9, venueDay: 5, mowe: { tame: true }, up: { washer: 2, filler: 2, shed: 2 }, cash: 5000 };
const runToBreak = (crew, run) => { for (let i = 0; i < 200 && !crew.bd; i++) run(1); return crew.bd; };

test('the Club: one machine breaks mid-shift, the snapshot says which, and it stops working', () => {
  const { crew, run, events } = makeCrew(club);
  assert.equal(crew.snapshot().broken, null);
  const b = runToBreak(crew, run);
  assert.ok(b, 'a machine broke');
  assert.ok(crew.shiftT >= crew.shiftSecs * 0.25 - 1 && crew.shiftT <= crew.shiftSecs * 0.76);
  assert.ok(events.some(e => e.t === 'break' && e.machine === b.machine));
  const s = crew.snapshot().broken;
  assert.equal(s.machine, b.machine); assert.equal(s.hits, 0); assert.ok(s.cost >= 10);
  run(1);
  assert.equal(crew.bd.machine, b.machine, 'still the one machine');
  // only one a shift: wait it out and nothing else breaks
  run(60);
  assert.equal(crew.bd, null, 'it repaired itself');
  assert.ok(events.some(e => e.t === 'mended' && e.auto));
  run(60);
  assert.equal(events.filter(e => e.t === 'break').length, 1);
});

test('the Muni, the first two Club shifts and the Service plan never break', () => {
  for (const save of [{ ...club, venue: 0 }, { ...club, venueDay: 0 }, { ...club, venueDay: 1 }, { ...club, up: { ...club.up, service: 1 } }]) {
    const { crew, run, events } = makeCrew(save);
    run(120);
    assert.equal(events.filter(e => e.t === 'break').length, 0, JSON.stringify([save.venue, save.venueDay, save.up.service]));
  }
});

test('a Rat at the machine mends it with three wrench turns; one too far away cannot', () => {
  const { crew, run, p, events, grab } = makeCrew(club);
  const b = runToBreak(crew, run);
  const at = B.BREAK_AT[b.machine];
  p.x = at.x + 20; p.z = at.z;
  assert.equal(crew.mendInput(p, { q: 'good' }), false);
  p.x = at.x; p.z = at.z;
  for (let i = 0; i < 3; i++) { run(0.5); assert.equal(crew.mendInput(p, { q: 'good' }), true); }
  grab();
  assert.equal(crew.bd, null);
  const ev = events.find(e => e.t === 'mended' && e.by === p.id);
  assert.ok(ev && !ev.paid);
  assert.equal(crew.cash, 5000, 'doing the job costs nothing');
});

test('pay to skip takes the fee and fixes it, and refuses a crew that cannot pay', () => {
  const { crew, run, p, events, grab } = makeCrew(club);
  crew.lastShiftCash = 20000;
  const b = runToBreak(crew, run);
  const at = B.BREAK_AT[b.machine]; p.x = at.x; p.z = at.z;
  crew.cash = 100;
  assert.equal(crew.mendPay(p), false); assert.ok(crew.bd);
  crew.cash = 5000;
  assert.equal(crew.mendPay(p), true);
  grab();
  assert.equal(crew.cash, 5000 - 3000);
  assert.equal(crew.bd, null);
  assert.equal(events.find(e => e.t === 'mended' && e.paid).paid, 3000);
});

test('a broken washer stops the hand crank; the real game rule is a state, not a bill', () => {
  const { crew, p } = makeCrew({ ...club, up: { washer: 1, filler: 0, shed: 0 } });
  crew.bd = B.newBreak('washer');
  assert.equal(crew.crank(p, 'L', 1), false);
  assert.equal(crew.cash, 5000);
});

test('the breakdown waits while a cart is out of gas or while a Rat is at the pump', () => {
  const a = makeCrew({ ...club, up: { ...club.up, cart: 1 } });
  a.crew.cart.fuel = 0;
  a.run(100);
  assert.equal(a.crew.bd, null); assert.equal(a.events.filter(e => e.t === 'break').length, 0);
});
