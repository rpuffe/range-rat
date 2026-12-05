// Wave 3 rev lane (design/fb3-rev.md): bugs found reviewing the last two waves' diff.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_LINES } from '../web/js/mowe.js';
import { Crew } from '../server/crew.mjs';

test('rev #1: a saved MOW-E memo comes back on load, is told once, and leaves the save (30eed48 had commented it out)', () => {
  const crew = new Crew('REV1', { venue: 1, day: 8, venueDay: 3, mowe: { tame: true, beat: true, memo: BOSS_LINES.regards } }, { shiftSecs: 420, seed: 3 });
  assert.equal(crew.moweMemo, BOSS_LINES.regards, 'the win memo survives a reload');
  assert.equal(crew.moweSt.memo, undefined, 'the memo lives on the crew, not in the MOW-E state');
  assert.equal(crew.toSave().mowe.memo, BOSS_LINES.regards, 'saved again before the morning reads it');
  const p = crew.join('A'); crew.connect(p);
  crew.startShift();
  assert.equal(crew.toSave().mowe.memo, undefined, 'one morning only: it does not stick in every later save');
});

test('rev #2: a Rat MOW-E flattens counts as run over again (30eed48 had pushed the ++ into a comment)', () => {
  const clock = { t: 1e6 };
  const crew = new Crew('REV2', { venue: 1, day: 7, venueDay: 2, up: { cart: 1, wand: 1 } }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p);
  crew.startShift();
  crew.shiftT = 126; crew.tick(0.05);
  const m = crew.mower;
  assert.equal(m?.kind, 'boss');
  m.phase = 'hunt'; m.mode = 'charge'; m.mt = 0; m.run = 0; m.cd = 50; m.cspeed = 0.1; m.ft = 0; m.immune = {};
  clock.t += 50; crew.tick(0.05);   // the charge clamps it into its box first
  p.x = m.x; p.z = m.z; p.down = 0;
  const before = crew.stats.runOver;
  clock.t += 50; crew.tick(0.05);
  assert.ok(p.down > 0, 'the charge knocked the Rat down');
  assert.equal(crew.stats.runOver, before + 1);
  assert.equal(p.shift.mowed, 1);
});
