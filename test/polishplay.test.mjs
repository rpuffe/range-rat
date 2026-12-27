// Rough edges a pad playtest found: aiming at a bay, and a creek diver at the bell.
import test from 'node:test';
import assert from 'node:assert/strict';
import { aimTurn, newStickSwing, stepStickSwing } from '../web/js/pad.js';
import { Crew } from '../server/crew.mjs';

test('at a bay a sideways stick aims and never starts the swing; a pull back swings and never aims', () => {
  assert.ok(aimTurn(1, 0) > 0 && aimTurn(-1, 0) < 0);
  assert.ok(aimTurn(0.8, 0.2) > 0);
  assert.equal(stepStickSwing(newStickSwing(), { x: 1, y: 0 }, 0), null);
  assert.equal(aimTurn(0.3, 0.9), 0);
  assert.equal(aimTurn(0.4, 0.4), 0);
  assert.equal(aimTurn(0.1, 0), 0);
  assert.equal(stepStickSwing(newStickSwing(), { x: 0.3, y: 0.9 }, 0).type, 'begin');
});

test('the bell brings a Rat in the creek up, with the bag kept', () => {
  const clock = { t: 1 };
  const crew = new Crew('BELL', { venue: 1, day: 8, venueDay: 3 }, { shiftSecs: 60, seed: 3, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p); crew.startShift();
  Object.assign(p, { creekDiving: true, diving: true, creekT: 2, bag: 3 });
  crew.endShift();
  assert.equal(crew.phase, 'report');
  assert.deepEqual([p.creekDiving, p.diving, p.creekT, p.bag], [false, false, 0, 3]);
});
