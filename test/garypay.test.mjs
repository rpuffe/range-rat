// Gary's review in cash (web/js/garypay.js, server/venues/garypay.mjs): the grades, the pay, the fine and its floor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { MODULES } from '../server/venues/index.mjs';
import { rewardFor } from '../web/js/goals.js';
import { GRADES, gradeOf, reviewCash, reviewLine, paysToday, cappedFine } from '../web/js/garypay.js';

test('fewer failed stops never pays less, a clean review pays and a bad one fines', () => {
  const cash = [0, 1, 2, 3, 4].map(f => reviewCash(f, 2, 1, 4));
  for (let i = 1; i < cash.length; i++) assert.ok(cash[i] < cash[i - 1], `fails ${i}`);
  assert.equal(cash[0], Math.round(rewardFor(2, 1, 4) * 1.5 * 100) / 100);
  assert.equal(cash[2], 0, 'two fails: nothing either way');
  assert.ok(cash[4] < 0 && -cash[4] < cash[0], 'the worst fine is smaller than the best pay');
  assert.equal(gradeOf(9), GRADES.at(-1), 'more fails than stops reads as the worst grade');
  assert.equal(gradeOf(undefined), GRADES[0]);
  assert.ok(reviewCash(0, 2, 0, 1) < reviewCash(0, 2, 0, 6), 'a bigger crew is paid more');
});

test('the line names the grade and the money', () => {
  assert.equal(reviewLine(0, 120), 'Spotless review! Gary pays +$120');
  assert.equal(reviewLine(3, -12.5), 'Poor review. Gary fines you $12.50', 'a fine cut short says its cents: the words match the cash');
  for (const f of [0, 1, 3, 4]) for (const bv of [0.37, 1.13, 4.95]) assert.ok(Number.isInteger(reviewCash(f, bv, 0, 1)), 'whole dollars');
  assert.equal(reviewLine(4, -40), 'Terrible review. Gary fines you $40');
  assert.equal(reviewLine(2, 0), 'Gary shrugged. No bonus, no fine.');
  assert.equal(reviewLine(4, 0), 'Terrible review. Nothing left to fine.');
});

function make(cash, save = {}) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('GARY', { day: 5, cash, ...save }, { shiftSecs: 600, seed: 7, now: () => clock.t });
  const p = crew.join('Pat'); crew.connect(p);
  crew.startShift();
  for (const m of crew.mats) m.next = 1e9;
  crew.flush();
  // Gary's walkthrough as crew.mjs leaves it at the verdict: done, with the stand checked. `fails` counts the stand too.
  const verdict = (fails, earned = 1000) => {
    crew.stats.cash = earned;
    crew.gary = { phase: 'done', x: 26, z: 10, yaw: 0, t: 0, stop: 4, pause: 0, stalls: 0, fails: Math.max(0, fails - 1), checks: [{ stop: 'stand', ok: fails === 0 }] };
    crew.events.push({ t: 'verdict', fails }); crew.flush();   // the event itself is gone before the module looks
    clock.t += 50; crew.tick(0.05);
  };
  return { crew, verdict };
}

test('the server pays a clean verdict once and says so', () => {
  assert.ok(MODULES.some(m => m.id === 'garypay'));
  const { crew, verdict } = make(500);
  const want = reviewCash(0, crew.valueNow().bv, crew.venue, 1);
  verdict(0);
  assert.equal(crew.cash, Math.round((500 + want) * 100) / 100);
  crew.tick(0.05);
  assert.equal(crew.events.filter(e => e.t === 'garypay').length, 1, 'one event, however many ticks see him done');
  assert.deepEqual(crew.snapshot().mods.garypay, { f: 0, c: Math.round(want) });
  assert.deepEqual(crew.toSave().mods.garypay, { day: crew.day });
});

test('a bad verdict is a fine that never takes the crew below zero, nor more than the shift has earned', () => {
  const rich = make(500);
  rich.verdict(4);
  assert.ok(rich.crew.cash < 500 && rich.crew.cash > 400, 'a small fine');
  const broke = make(1);
  broke.verdict(4);
  assert.equal(broke.crew.cash, 0);
  assert.equal(broke.crew.events.find(e => e.t === 'garypay').cash, -1);
  const early = make(500);
  early.verdict(4, 3);   // the shift has earned $3 so far
  assert.equal(early.crew.cash, 497);
  assert.ok(early.crew.stats.cash >= 0, 'the report never shows a shift income below zero');
  const mid = make(500);
  mid.verdict(2);
  assert.equal(mid.crew.cash, 500);
});

test('his cash is paid at most once in two days, and not again when a day is played over', () => {
  assert.deepEqual([paysToday(5, 0), paysToday(5, 5), paysToday(6, 5), paysToday(7, 5)], [true, false, false, true]);
  assert.equal(cappedFine(-40, 10), -10);
  assert.equal(cappedFine(-40, -5), 0);
  assert.equal(cappedFine(60, 0), 60);
  const again = make(500, { mods: { garypay: { day: 5 } } });   // paid earlier today, then the server restarted
  again.verdict(0);
  assert.equal(again.crew.cash, 500);
  assert.deepEqual(again.crew.snapshot().mods.garypay, { f: 0, c: 0, soon: 1 });
  assert.equal(reviewLine(0, 0, true), 'Gary was just here. No cash this time.');
  const nextDay = make(500, { mods: { garypay: { day: 4 } } });
  nextDay.verdict(0);
  assert.equal(nextDay.crew.cash, 500, 'back the very next day: no cash');
  const later = make(500, { mods: { garypay: { day: 3 } } });
  later.verdict(0);
  assert.ok(later.crew.cash > 500);
  for (const junk of [null, 7, { day: 'x' }, { day: -2 }]) { const j = make(500, { mods: { garypay: junk } }); j.verdict(0); assert.ok(j.crew.cash > 500); }
});
