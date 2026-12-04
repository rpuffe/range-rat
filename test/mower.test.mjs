import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRIES_MENU, FRIES_YIELD, menuFor, yieldFor, garyEats, garyHungry } from '../web/js/menu.js';
// Recs #6: the old daily lane pass (council round 3, BOSS.ON = 0) was deleted with its tests (its lanes, rake, knockdown,
// cart honk, snapshot and Board line); MOW-E's boss and tame pet are tested in boss.test.mjs and washer.test.mjs.

test('menu by venue: Muni fries, Club + hot dog, Tiered + beer', () => {
  assert.deepEqual(FRIES_MENU, [['fries'], ['fries', 'hotdog'], ['fries', 'hotdog', 'beer']]);
  assert.deepEqual(menuFor(0), ['fries']); assert.deepEqual(menuFor(7), ['fries', 'hotdog', 'beer']);
});

test('yields: fries 3 (+1 one peel)/2/0, beer 2/1/0, hot dog 0 (council round 10: it FEDs instead)', () => {
  assert.equal(yieldFor('fries', 'perfect'), 3);
  assert.equal(yieldFor('fries', 'perfect', true), 4);
  assert.equal(yieldFor('fries', 'good', true), 2);
  assert.equal(yieldFor('hotdog', 'perfect', true), 0);
  assert.equal(yieldFor('hotdog', 'good'), 0);
  assert.equal(yieldFor('beer', 'good'), 1);
  for (const it of Object.keys(FRIES_YIELD)) assert.equal(yieldFor(it, 'burnt'), 0);
  assert.equal(yieldFor('nope', 'perfect'), 0);
});

test('Gary eats one: a hot dog while he is on site and before his kitchen stop', () => {
  const g = { phase: 'warn', checks: [] };
  assert.deepEqual(garyEats(g, 'hotdog', 'perfect'), { fed: true, take: 1 });
  assert.equal(garyEats(g, 'fries', 'perfect').fed, false);
  assert.equal(garyEats(g, 'hotdog', 'burnt').fed, false);
  assert.equal(garyEats({ ...g, phase: 'drive' }, 'hotdog', 'good').fed, true);
  assert.equal(garyEats({ ...g, fed: true }, 'hotdog', 'good').fed, false);
  assert.equal(garyEats({ ...g, phase: 'done' }, 'hotdog', 'good').fed, false);
  assert.equal(garyEats({ ...g, checks: [{ stop: 'kitchen', ok: false }] }, 'hotdog', 'good').fed, false);
  assert.equal(garyHungry(null), false);
});
