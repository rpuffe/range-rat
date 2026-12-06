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

test('rev #3: a crew promoted past the Club untamed has the backpack at once, not only after a reload', () => {
  const c = new Crew('REV3', { venue: 1, day: 5, venueDay: 1, up: { cart: 1 } }, { shiftSecs: 420, seed: 3 });
  const p = c.join('A'); c.connect(p);
  assert.equal(c.pack, false);
  c.phase = 'report'; c.promoInfo = () => ({ ready: true, fee: 0 });
  assert.equal(c.promote(), true);
  assert.equal(c.venue, 2);
  assert.equal(c.pack, true, 'the constructor rule (venue 2+ always has it) holds in the session too');
  const again = new Crew('REV3', JSON.parse(JSON.stringify(c.toSave())), { shiftSecs: 420, seed: 3 });
  assert.equal(again.pack, true);
});

// A mattress or suit hit leaves the Rat standing, so the cart's 20 Hz loop met them again every packet: one knock, but
// runOver and the cart's wear went up seven times (fb2-armour + the carts lane's wear).
function cartThrough(up) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('REV4', { up: { cart: 1, ...up }, venue: 1, day: 8, venueDay: 1 }, { shiftSecs: 420, seed: 5, now: () => clock.t });
  for (const k of Object.keys(crew.fixtures)) crew.fixtures[k] = 0;
  const a = crew.join('Ann'); crew.connect(a); const b = crew.join('Bob'); crew.connect(b);
  crew.startShift(); for (const m of crew.mats) m.next = 1e9;
  crew.helpers.length = 0;
  a.x = crew.cart.x; a.z = crew.cart.z; crew.input(a, { a: [{ t: 'board' }] });
  const c = crew.cart; c.fuel = 1;
  const z = c.z; b.x = c.x + 6; b.z = z; b.pocket = 0;
  for (let i = 0; i < 60; i++) {
    clock.t += 50; crew.tick(0.05);
    crew.input(a, { cart: { x: c.x + (i < 30 ? 0.2 : 0.06), z, yaw: c.yaw } });
  }
  return { wear: c.wear ?? 0, runOver: crew.stats.runOver };
}

test('rev #4: a cart through a standing mattress or suit wearer counts and wears once per real knockdown, not per packet', () => {
  const bare = cartThrough({});
  assert.equal(bare.runOver, 1);
  for (const up of [{ hardhat: 1, mattress: 1 }, { hardhat: 1, mattress: 1, suit: 1 }]) {
    const r = cartThrough(up);
    assert.ok(r.runOver <= 1, `${JSON.stringify(up)}: runOver ${r.runOver}`);
    assert.ok(r.wear <= bare.wear + 1e-9, `${JSON.stringify(up)}: wear ${r.wear} vs ${bare.wear}`);
  }
});

test('rev #5: Float up held as you enter the pond is kept until the server ducks you under (it was dropped: air drained under "Catching your breath")', async () => {
  const { POND } = await import('../web/js/sim.js');
  const clock = { t: 1_000_000 };
  const crew = new Crew('REV5', { venue: 1, day: 3, venueDay: 3 }, { shiftSecs: 600, seed: 11, now: () => clock.t });
  const step = (dt = 0.05) => { clock.t += dt * 1000; crew.tick(dt); };
  crew.startShift(); for (const m of crew.mats) m.next = 1e9;
  const p = crew.join('D'); crew.connect(p); p.x = POND.x; p.z = POND.z + POND.r + 0.3; p.movedAt = clock.t; step(); step();
  assert.equal(p.diving, false);
  clock.t += 100;
  crew.input(p, { x: POND.x, z: POND.z + POND.r - 0.5, a: [{ t: 'float', on: true }] });   // the client's eye starts at the top: float on, same message
  const air = p.air;
  for (let i = 0; i < 40; i++) step();
  assert.equal(p.diving, true);
  assert.equal(p.afloat, true);
  assert.ok(p.air >= air, `air ${air} -> ${p.air}`);
  crew.input(p, { a: [{ t: 'float', on: false }] });
  assert.equal(p.afloat, false, 'letting go still sinks you');
});

test('rev #6: the knife swings from one place, pressAct, after every other Use (a pad RT pick-up, crank or pump was also a swing)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  const calls = [...src.matchAll(/(?<!function )\bknifeSlash\b/g)].map(m => m.index);
  assert.equal(calls.length, 1, 'one call site');
  // fb4 controls: the knife is the 'slash' entry of the one use table, after every fixed thing and the swing (actpick.js).
  assert.ok(calls[0] > src.indexOf('const ACTS = {'), 'in the use table');
  const { USE } = await import('../web/js/actpick.js');
  for (const first of ['fill', 'pour', 'can', 'crank', 'swing']) assert.ok(USE.indexOf(first) < USE.indexOf('slash'), `${first} is handled before the swing`);
  assert.ok(!/fromPad\s*&&\s*canSlash/.test(src), 'the pad is not excluded from the guarded swing');
});
