// Gary's review in cash (web/js/garypay.js, server/venues/garypay.mjs): the grades, the pay, the fine and its floor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { MODULES } from '../server/venues/index.mjs';
import { rewardFor } from '../web/js/goals.js';
import { GRADES, gradeOf, reviewCash, reviewLine } from '../web/js/garypay.js';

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
  assert.equal(reviewLine(0, 120.4), 'Spotless review! Gary pays +$120');
  assert.equal(reviewLine(4, -40), 'Terrible review. Gary fines you $40');
  assert.equal(reviewLine(2, 0), 'Gary shrugged. No bonus, no fine.');
  assert.equal(reviewLine(4, 0), 'Terrible review. Nothing left to fine.');
});

function make(cash) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('GARY', { day: 5, cash }, { shiftSecs: 600, seed: 7, now: () => clock.t });
  const p = crew.join('Pat'); crew.connect(p);
  crew.startShift();
  for (const m of crew.mats) m.next = 1e9;
  crew.flush();
  const verdict = fails => { crew.events.push({ t: 'verdict', fails }); clock.t += 50; crew.tick(0.05); };
  return { crew, verdict };
}

test('the server pays a clean verdict once and says so', () => {
  assert.ok(MODULES.some(m => m.id === 'garypay'));
  const { crew, verdict } = make(500);
  const want = reviewCash(0, crew.valueNow().bv, crew.venue, 1);
  verdict(0);
  assert.equal(crew.cash, Math.round((500 + want) * 100) / 100);
  crew.tick(0.05);
  assert.equal(crew.events.filter(e => e.t === 'garypay').length, 1, 'one event, however many ticks see the verdict');
  assert.deepEqual(crew.snapshot().mods.garypay, { f: 0, c: Math.round(want) });
  assert.equal(crew.toSave().mods?.garypay, undefined, 'nothing is saved');
});

test('a bad verdict is a fine that never takes the crew below zero', () => {
  const rich = make(500);
  rich.verdict(4);
  assert.ok(rich.crew.cash < 500 && rich.crew.cash > 400, 'a small fine');
  const broke = make(1);
  broke.verdict(4);
  assert.equal(broke.crew.cash, 0);
  assert.equal(broke.crew.events.find(e => e.t === 'garypay').cash, -1);
  const mid = make(500);
  mid.verdict(2);
  assert.equal(mid.crew.cash, 500);
});
