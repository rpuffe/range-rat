// Rough edges a pad playtest found: aiming at a bay, and a creek diver at the bell.
import test from 'node:test';
import assert from 'node:assert/strict';
import { aimTurn, newStickSwing, stepStickSwing } from '../web/js/pad.js';
import { Crew } from '../server/crew.mjs';
import { creekPoint } from '../web/js/map.js';

test('at a bay a sideways stick aims and never starts the swing; a pull back swings and never aims', () => {
  assert.ok(aimTurn(1, 0) > 0 && aimTurn(-1, 0) < 0);
  assert.ok(aimTurn(0.8, 0.2) > 0);
  for (const y of [-0.3, 0, 0.1, 0.3]) {   // a thumb never pushes dead level
    assert.equal(stepStickSwing(newStickSwing(), { x: 0.95, y }, 0), null);
    assert.ok(aimTurn(0.95, y) > 0);
  }
  assert.equal(aimTurn(0.3, 0.9), 0);
  assert.equal(aimTurn(0.4, 0.4), 0);
  assert.equal(aimTurn(0.1, 0), 0);
  assert.equal(stepStickSwing(newStickSwing(), { x: 0.3, y: 0.9 }, 0).type, 'begin');
});

test('the bell brings a Rat in the creek up for good, with their balls kept', () => {
  const clock = { t: 1 };
  const crew = new Crew('BELL', { venue: 1, day: 8, venueDay: 3 }, { shiftSecs: 600, seed: 3, now: () => clock.t });
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; crew.tick(0.05); } };
  const p = crew.join('A'); crew.connect(p); crew.startShift();
  const c = creekPoint('out', 20);
  p.x = c.x; p.z = c.z; run(3);
  assert.equal(p.creekDiving, true, 'under before the bell');
  Object.assign(p, { bag: 3, bagW: 3, bagKinds: ['range', 'range', 'range'] });
  crew.endShift();
  assert.deepEqual([crew.phase, p.creekDiving, p.diving], ['report', false, false]);
  run(5);   // still standing in the water, with no way to walk out of it
  assert.deepEqual([p.creekDiving, p.diving, p.bag + p.pocket], [false, false, 3]);
});
