// Seeing double (web/js/concussrules.js, Crew.knockDown): one golf-ball knockdown in two, for CONCUSS.SECS on your feet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { CONCUSS, concussRoll, concusses, doubleK, ghostAt } from '../web/js/concussrules.js';
import { ARMOUR } from '../web/js/armourrules.js';

function make(seed = 3) {
  const clock = { t: 1_000_000 }, c = new Crew('CON', null, { shiftSecs: 600, seed, now: () => clock.t });
  const p = c.join('Ann'); c.connect(p); c.startShift(); for (const m of c.mats) m.next = 1e9; c.flush();
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; c.tick(0.05); } };
  return { c, p, run };
}

test('the draw is fair and repeatable: about half, and the same seed gives the same hits', () => {
  let n = 0; for (let i = 1; i <= 4000; i++) if (concusses(77, i)) n++;
  assert.ok(n > 1850 && n < 2150, `${n} of 4000`);
  assert.equal(concussRoll(5, 9), concussRoll(5, 9));
  assert.notEqual(concussRoll(5, 9), concussRoll(6, 9));
});

test('a golf-ball knockdown concusses about half the time; the timer runs once you are up, and the snapshot carries it', () => {
  const { c, p, run } = make();
  let hits = 0, doubles = 0, seenInSnap = false;
  for (let i = 0; i < 40; i++) {
    c.knockDown(p); hits++;
    if (p.double > 0) {
      doubles++;
      assert.equal(p.double, CONCUSS.SECS);
      run(ARMOUR.KNOCK_SECS - 0.5); assert.equal(p.double, CONCUSS.SECS, 'it waits while you are down');
      run(1.5);
      const me = c.snapshot().players.find(q => q.id === p.id);
      if (me.double > 0 && me.double < CONCUSS.SECS) seenInSnap = true;
    }
    run(ARMOUR.KNOCK_SECS + CONCUSS.SECS + 2); assert.ok(!(p.double > 0), 'and clears');
    assert.equal(c.snapshot().players.find(q => q.id === p.id).double, undefined, 'no field when clear');
  }
  assert.ok(doubles >= 12 && doubles <= 28, `${doubles} of ${hits}`);
  assert.ok(seenInSnap);
});

test('only a golf ball does it: not the cart, not MOW-E, not Gary', () => {
  for (const by of ['cart', 'mower', 'gary']) {
    const { c, p, run } = make(11);
    for (let i = 0; i < 12; i++) { c.knockDown(p, by); assert.ok(!(p.double > 0), by); run(ARMOUR.KNOCK_SECS + 20); }
  }
});

test('the second image: full strength, an eased fade, a small shift, and still under Reduce Motion', () => {
  assert.equal(doubleK(0), 0); assert.equal(doubleK(CONCUSS.SECS), 1); assert.equal(doubleK(CONCUSS.FADE), 1);
  assert.ok(doubleK(1) > 0 && doubleK(1) < doubleK(2));
  const g = {};
  for (let t = 0; t < 30; t += 0.37) { ghostAt(1, t, false, g); assert.ok(g.x >= CONCUSS.SHIFT * 0.49 && g.x <= CONCUSS.SHIFT + 1e-9 && Math.abs(g.y) <= CONCUSS.SHIFT * 0.25 + 1e-9); assert.equal(g.a, CONCUSS.GHOST); }
  const a = ghostAt(1, 1, true, {}), b = ghostAt(1, 9, true, {});
  assert.deepEqual(a, b);
  assert.deepEqual(ghostAt(0, 3, false, {}), { x: 0, y: 0, a: 0 });
});
