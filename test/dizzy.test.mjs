// fb4-dizzy: a golf ball that floors you leaves you dizzy for DIZZY.SECS once you are back up (server-owned, in the
// snapshot mates get); a re-hit restarts it; armour that keeps you standing gives none; other hit sources give none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DIZZY, dizzyK, noSprint, speedMul, weave, sway, steerWobble } from '../web/js/dizzyrules.js';
import { ARMOUR } from '../web/js/armourrules.js';
import { Crew } from '../server/crew.mjs';

// A crew on a fake clock with two Rats joined and connected; run(s) runs the REAL Crew.tick in 50 ms steps.
function crewWith(up = {}) {
  const clock = { t: 1_000_000 };
  const c = new Crew('DIZ', null, { shiftSecs: 600, seed: 7, now: () => clock.t });
  c.up = { ...up }; c.applyUpgrades();
  const p = c.join('Rat'), q = c.join('Mate'); c.connect(p); c.connect(q);
  const run = secs => { for (let i = 0; i < Math.round(secs * 20); i++) { clock.t += 50; for (const o of c.players.values()) o.seenAt = clock.t; c.tick(0.05); } };
  return { c, p, q, run, tick: s => { clock.t += s * 1000; } };
}
const snapOf = (c, id) => c.snapshot().players.find(o => o.id === id);

test('the duration is 15-20 s, the strength holds then fades smoothly to 0', () => {
  assert.ok(DIZZY.SECS >= 15 && DIZZY.SECS <= 20);
  assert.equal(dizzyK(DIZZY.SECS), 1); assert.equal(dizzyK(DIZZY.SECS - DIZZY.HOLD), 1);
  assert.equal(dizzyK(0), 0); assert.equal(dizzyK(undefined), 0);
  let prev = 1;
  for (let s = DIZZY.SECS; s >= 0; s -= 0.25) { const k = dizzyK(s); assert.ok(k <= prev + 1e-9 && prev - k < 0.06, `smooth at ${s}`); prev = k; }
  assert.ok(dizzyK(0.5) < 0.02);   // nearly gone at the end
  assert.ok(noSprint(DIZZY.SECS) && noSprint(DIZZY.SECS - DIZZY.NO_SPRINT + 0.1) && !noSprint(DIZZY.SECS - DIZZY.NO_SPRINT - 0.1));
  assert.ok(speedMul(1) >= 0.8 && speedMul(0) === 1);
});

test('the wobble stays playable: a forward push stays mostly forward, nothing while standing still', () => {
  const o = { fx: 0, fz: 0 };
  for (let t = 0; t < 30; t += 0.05) {
    weave(0, -1, 1, t, o);
    assert.ok(o.fz < -0.85, `still walking forward at t ${t.toFixed(2)} (${o.fz.toFixed(2)})`);   // never more than ~30 degrees off
    assert.ok(Math.abs(sway(1, t, {}).roll) <= 0.06);   // ~3.4 degrees of roll at most
    assert.ok(Math.abs(steerWobble(1, t)) <= 0.3);
  }
  weave(0, 0, 1, 3, o); assert.deepEqual(o, { fx: 0, fz: 0 });
  weave(0.3, -0.7, 0, 3, o); assert.deepEqual(o, { fx: 0.3, fz: -0.7 });
});

test('a golf-ball knockdown: dizzy for DIZZY.SECS after standing up, then clear', () => {
  const { c, p, run } = crewWith();
  c.knockDown(p);
  assert.equal(p.down, ARMOUR.KNOCK_SECS); assert.equal(p.dizzy, DIZZY.SECS);
  run(ARMOUR.KNOCK_SECS);   // on the grass: the dizzy clock waits
  assert.equal(p.down, 0); assert.equal(p.dizzy, DIZZY.SECS);
  run(DIZZY.SECS - 1);
  assert.ok(Math.abs(p.dizzy - 1) < 1e-6, `1 s left (${p.dizzy})`);
  run(1.5);
  assert.equal(p.dizzy, 0);
  assert.equal(snapOf(c, p.id).dizzy, undefined);
});

test('a re-hit while dizzy restarts the timer, never stacks', () => {
  const { c, p, run } = crewWith();
  c.knockDown(p); run(ARMOUR.KNOCK_SECS + 10);
  assert.ok(p.dizzy < DIZZY.SECS - 9);
  c.knockDown(p);
  assert.equal(p.dizzy, DIZZY.SECS);
  c.knockDown(p);   // twice in a row: still the one SECS
  assert.equal(p.dizzy, DIZZY.SECS);
});

test('armour: a hard hat still floors you, so still dizzy; a BOING, a CLANG or a suit hit keeps you standing and clear', () => {
  const hat = crewWith({ hardhat: 1 });
  hat.c.knockDown(hat.p);
  assert.equal(hat.p.down, ARMOUR.HAT_SECS); assert.equal(hat.p.dizzy, DIZZY.SECS);
  const mat = crewWith({ hardhat: 1, mattress: 1 });
  const h = mat.c.knockDown(mat.p);
  assert.equal(h.kind, 'boing'); assert.ok(!(mat.p.dizzy > 0));
  const suit = crewWith({ hardhat: 1, mattress: 1, suit: 1 });
  assert.equal(suit.c.knockDown(suit.p).kind, 'clang'); assert.ok(!(suit.p.dizzy > 0));
  suit.tick(2);
  assert.equal(suit.c.knockDown(suit.p).kind, 'suit'); assert.ok(!(suit.p.dizzy > 0));   // inside the window: balls lost, still standing
});

test('only a golf ball: the knife, the cart, Gary and MOW-E knock you down without the stars', () => {
  for (const by of ['knife', 'cart', 'gary', 'mower']) {
    const { c, p } = crewWith();
    c.knockDown(p, by);
    assert.ok(p.down > 0, by); assert.ok(!(p.dizzy > 0), `${by}: not dizzy`);
  }
});

test('mates see it: the snapshot carries the seconds left for the dizzy Rat only', () => {
  const { c, p, q, run } = crewWith();
  c.knockDown(p); run(ARMOUR.KNOCK_SECS + 2);
  const s = snapOf(c, p.id);
  assert.ok(Math.abs(s.dizzy - (DIZZY.SECS - 2)) < 0.11, `${s.dizzy}`);
  assert.equal(snapOf(c, q.id).dizzy, undefined);
});
