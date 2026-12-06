// fb4 chest lane: "Skill Check: Sleight of Paw" on Gary's chest (web/js/checkrules.js, design/fb4-chest.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../web/js/checkrules.js';
import { seeded } from '../web/js/dive.js';

// Play a check to the end the way the server does: tick every 0.1 s; the opener rolls (and uses Inspiration) after `delay`
// seconds of each wait (Infinity: never presses, the timeouts do it). Returns the check, the time it paid and how often it paid.
function play(chk, rng, { delay = 0.5, skipAt = null } = {}) {
  let t = chk.at, paid = 0, paidAt = null, waitFrom = null;
  for (let i = 0; i < 2000; i++) {
    t = +(t + 0.1).toFixed(2);
    if (skipAt != null && t >= skipAt) { R.checkAct(chk, 'skip', chk.by, t, rng); skipAt = null; }
    if (chk.phase === 'ready' || chk.phase === 'fail') { waitFrom ??= t; if (t - waitFrom >= delay) { R.checkAct(chk, 'roll', chk.by, t, rng); waitFrom = null; } } else waitFrom = null;
    const r = R.checkTick(chk, t, rng);
    if (r === 'won') { paid++; paidAt = t; chk.paid = true; }
    if (r === 'done') return { chk, paid, paidAt, end: t };
  }
  throw new Error('the check never ended');
}

test('every card is 8 words or fewer, the party is five fixed parody characters, cheers too', () => {
  assert.equal(R.PARTY.length, 5);
  for (const c of R.PARTY) assert.ok(R.cardWords(c) <= 8, `${c.name}: ${R.cardWords(c)} words`);
  assert.ok(R.cardWords({ name: 'Rat Two', ...R.CHEER }) <= 8);
  assert.deepEqual(new Set(R.PARTY.map(c => c.name)).size, 5);
});

test('the first chest of the run follows the script: five cards, the first roll fails, Inspiration passes', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rng = seeded(seed), chk = R.newCheck({ by: 'a', first: true, rng, now: 10 });
    assert.ok(chk.dc >= 15 && chk.dc <= 18);
    assert.equal(chk.party.length, 5);
    const { paid, chk: c } = play(chk, rng);
    assert.equal(paid, 1, 'pays exactly once');
    assert.equal(c.rolls.length, 2);
    const [a, b] = c.rolls;
    assert.equal(a.pass, false); assert.ok(a.d === 1 || a.total === c.dc - 1, `a near miss or a nat 1: ${JSON.stringify(a)} vs ${c.dc}`);
    assert.equal(b.pass, true); assert.equal(b.d, 20, 'on the first chest, Inspiration is the nat 20');
  }
});

test('the opener cannot skip the first chest; a mate can cheer once, up to three cheers, and they add to the roll', () => {
  const rng = seeded(7), chk = R.newCheck({ by: 'a', first: true, rng, now: 0 });
  assert.equal(R.checkAct(chk, 'skip', 'a', 1, rng), false);
  assert.equal(R.checkAct(chk, 'cheer', 'a', 1, rng), false, 'the opener rolls, not cheers');
  const m0 = R.checkMods(chk);
  assert.ok(R.checkAct(chk, 'cheer', 'b', 1, rng, 'Bea'));
  assert.equal(R.checkAct(chk, 'cheer', 'b', 1, rng), false, 'once each');
  R.checkAct(chk, 'cheer', 'c', 1, rng); R.checkAct(chk, 'cheer', 'd', 1, rng);
  assert.equal(R.checkAct(chk, 'cheer', 'e', 1, rng), false, 'three at most');
  assert.equal(R.checkMods(chk), m0 + 3);
  assert.equal(R.checkAct(chk, 'roll', 'a', 1, rng), false, 'no roll while the party is still lining up');
  assert.equal(R.checkAct(chk, 'roll', 'b', 30, rng), false, 'only the opener rolls');
});

test('later chests: three rotating cards, shorter, honest first roll, Inspiration after a fail, the opener may skip', () => {
  const firstLen = R.partySecs(R.newCheck({ by: 'a', first: true, rng: seeded(1) }));
  let passedFirstTry = 0, n = 0;
  const lineups = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    const rng = seeded(seed), chk = R.newCheck({ by: 'a', first: false, opened: seed, rng, now: 0 });
    assert.equal(chk.party.length, 3);
    lineups.add(chk.party.map(c => c.id).join());
    assert.ok(R.partySecs(chk) < firstLen / 1.5, 'shorter');
    const { paid, chk: c } = play(chk, rng);
    assert.equal(paid, 1);
    assert.equal(c.rolls.at(-1).pass, true, 'always opens');
    assert.ok(c.rolls.length <= 2);
    if (c.rolls.length === 1) passedFirstTry++;
    else assert.ok(c.rolls[1].d === 20 || c.rolls[1].total >= c.dc + 2, 'Inspiration: a nat 20 or a clear pass');
    n++;
  }
  assert.ok(passedFirstTry > n * 0.2 && passedFirstTry < n * 0.9, `the first roll is a real roll: ${passedFirstTry}/${n}`);
  assert.equal(lineups.size, 5, 'the line-up rotates');
  const rng = seeded(3), chk = R.newCheck({ by: 'a', first: false, opened: 1, rng, now: 0 });
  const { paid, end } = play(chk, rng, { skipAt: 0.5 });
  assert.equal(paid, 1); assert.ok(chk.skipped); assert.ok(end < R.CHECK.WON + 1, 'a skip is quick');
});

test('nobody waits forever: an opener who never presses still opens the chest by the timeouts', () => {
  for (const first of [true, false]) {
    const rng = seeded(11), chk = R.newCheck({ by: 'a', first, rng, now: 0 });
    const { paid, end } = play(chk, rng, { delay: Infinity });
    assert.equal(paid, 1);
    assert.ok(end < R.partySecs(chk) + 2 * (R.CHECK.WAIT + R.CHECK.ROLL) + R.CHECK.WON + 1);
  }
});

test('the wire carries what a rejoining Rat needs to pick the beat up', () => {
  const rng = seeded(5), chk = R.newCheck({ by: 'a', first: true, rng, now: 100 });
  const w = R.checkWire(chk, 102.5);
  assert.equal(w.phase, 'party'); assert.equal(w.t, 2.5); assert.equal(w.party.length, 5); assert.equal(w.dc, chk.dc);
  assert.equal(R.checkWire(null, 0), null);
});
