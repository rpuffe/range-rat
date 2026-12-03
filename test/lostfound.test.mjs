// Pacing lane: the Club's lost-and-found (design/fb-pacing.md item 3), built on the Gold Rush's machinery.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { RETURN } from '../web/js/layout.js';
import { LOST, lostDay, lostTimes, lostSpots, lostN, lostSecs, lostRow, LOST_ALERT, LOST_BANK_LINE } from '../web/js/goldrush.js';
import { clearSpot } from '../web/js/tourney.js';
import { eventCall } from '../scripts/bots/calls.mjs';
import { wordCount } from '../web/js/say.js';

test('lostDay: every Club day but 2 (the Gold Rush); never endless, boss, Gary or Promotion Day; not the Muni, not Tiered', () => {
  for (const vd of [1, 3, 4, 5]) assert.equal(lostDay({ venue: 1, venueDay: vd }), true, 'Club day ' + vd);
  assert.equal(lostDay({ venue: 1, venueDay: 2 }), false, 'Club day 2');
  for (const v of [0, 2, 3]) assert.equal(lostDay({ venue: v, venueDay: 4 }), false, 'venue ' + v);
  for (const k of ['endless', 'promo', 'boss', 'gary']) assert.equal(lostDay({ venue: 1, venueDay: 4, [k]: true }), false, k);
});

test('lostTimes: two visits on a full shift (60, 195), kept clear of the deals; none on a short test shift', () => {
  assert.deepEqual(lostTimes(420), [60, 195]);
  assert.deepEqual(lostTimes(420, [200]), [60, 180], 'a deal at 200: the second moves 20 s ahead of it');
  assert.deepEqual(lostTimes(60), []);
  assert.ok(LOST.AT.every((a, i) => i === 0 || a > LOST.AT[i - 1] + LOST.SECS), 'a visit is over before the next');
});

test('lostSpots: one ball solo and at 2P, two from 3P; pure; on the field and clear', () => {
  assert.deepEqual([1, 2, 3, 4].map(lostN), [1, 1, 2, 2]);
  assert.deepEqual([1, 4].map(lostSecs), [60, 50]);
  for (const n of [1, 2, 3, 4]) for (const k of [0, 1]) {
    const s = lostSpots(9, 4, n, k);
    assert.equal(s.length, lostN(n));
    assert.deepEqual(s, lostSpots(9, 4, n, k), 'pure');
    for (const o of s) assert.ok(clearSpot(o.x, o.z));
  }
  assert.notDeepEqual(lostSpots(9, 4, 4, 0), lostSpots(9, 4, 4, 1), 'the two visits are in different places');
});

test('words: the alert is a handful, the report row says what happened', () => {
  assert.ok(wordCount(LOST_ALERT) <= 8, LOST_ALERT);
  assert.ok(LOST_BANK_LINE.length < 40);
  assert.deepEqual(lostRow({ n: 2, got: 2, cash: 130.4 }), { text: 'Lost and found: 2 of 2 · +$130', cash: 130 });
  assert.match(lostRow({ n: 1, got: 0 }).text, /^Lost and found: 0 of 1/);
  assert.equal(lostRow({ n: 0 }), null);
});

function lostCrew(save, n = 1) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('LOST', save, { seed: 7, now: () => clock.t });
  const rats = [];
  for (let i = 0; i < n; i++) { const p = crew.join('R' + i); crew.connect(p); rats.push(p); }
  crew.startShift();
  const ev = [];
  const run = (fn = () => {}) => {
    for (let i = 0; i < 430 * 20 && crew.phase === 'shift'; i++) {
      clock.t += 50; crew.tick(0.05);
      for (const e of crew.events) if (e.t === 'rush') ev.push({ ...e, at: crew.shiftT });
      fn(crew, rats);
      crew.events = [];
    }
  };
  return { crew, rats, ev, run };
}

test('in a crew: Club day 4 gets two visits; each is a call; nobody goes, Site 13 takes them; no sweep line', () => {
  const { crew, ev, run } = lostCrew({ day: 9, venue: 1, venueDay: 3, mowe: { tame: true }, garyDay: 30, up: { shed: 1 } }, 1);
  const st = crew.mods.state('goldrush');
  assert.equal(st.which, null, 'not a rush day');
  assert.deepEqual(st.lost.map(w => w.at), [60, 195]);
  run();
  const drops = ev.filter(e => e.phase === 'drop');
  assert.equal(drops.length, 2);
  assert.ok(drops.every(d => d.lost && d.n === 1));
  assert.deepEqual(eventCall(drops[0]), ['lost', 1]);
  assert.ok(Math.abs(drops[0].at - 60) < 0.1 && Math.abs(drops[1].at - 195) < 0.1);
  assert.equal(ev.filter(e => e.phase === 'claim').length, 2);
  assert.ok(!ev.some(e => e.phase === 'sweep'));
  assert.match(crew.report.rows.find(r => /Lost and found/.test(r.text)).text, /0 of 2/);
});

test('in a crew: a Rat who finds it banks a tip (a gold ball) at a return; a solo crew has a 60 s clock and is never stopped', () => {
  const { crew, rats, ev, run } = lostCrew({ day: 9, venue: 1, venueDay: 3, mowe: { tame: true }, garyDay: 30, up: { shed: 1 } }, 1);
  const p = rats[0];
  run(c => {
    const st = c.mods.state('goldrush');
    for (const e of st.balls) {
      const b = c.balls.get(e.id);
      if (e.st === 'out' && b?.rest) { p.x = b.x; p.z = b.z; c.pickup(p, b.id); }
    }
    if (st.held[p.id] > 0 && !st.balls.some(e => e.st === 'out' || e.st === 'air')) { p.x = RETURN.x; p.z = RETURN.z; }
  });
  const banks = ev.filter(e => e.phase === 'bank');
  assert.equal(banks.length, 2);
  assert.ok(banks.every(b => b.lost && b.cash > 0));
  assert.ok(ev.filter(e => e.phase === 'drop').every(d => d.secs === 60));
  assert.match(crew.report.rows.find(r => /Lost and found/.test(r.text)).text, /^Lost and found: 2 of 2 · \+\$/);
});

test('in a crew: none on Club day 2 (the Gold Rush), a Gary day, or the Muni', () => {
  assert.deepEqual(lostCrew({ day: 8, venue: 1, venueDay: 1, up: { shed: 1 } }, 4).crew.mods.state('goldrush').lost, [], 'Club day 2');
  assert.deepEqual(lostCrew({ day: 9, venue: 1, venueDay: 3, garyDay: 9, mowe: { tame: true }, up: { shed: 1 } }, 4).crew.mods.state('goldrush').lost, [], 'Gary');
  assert.deepEqual(lostCrew({ day: 4, venue: 0, venueDay: 3 }, 4).crew.mods.state('goldrush').lost, []);
});
