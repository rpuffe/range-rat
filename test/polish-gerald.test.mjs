// fb4-polish: Gerald (fb4-robot) animates on the Xbox's Low tier up close, and WayMow carts stop for him without naming him.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { robotAnimates, ROBOT_ANIM_M } from '../web/js/robotrules.js';
import { Crew } from '../server/crew.mjs';
import stadium from '../server/venues/stadium.mjs';
import robot from '../server/venues/robot.mjs';

test('Gerald animates in full within 20 m on Low (the Xbox) and 40 m on High; position only past that', () => {
  assert.deepEqual({ ...ROBOT_ANIM_M }, { high: 40, low: 20 });
  assert.equal(robotAnimates(5 ** 2, true), true, 'near on Low: animated (it used to be position only)');
  assert.equal(robotAnimates(19.9 ** 2, true), true);
  assert.equal(robotAnimates(20.1 ** 2, true), false);
  assert.equal(robotAnimates(39.9 ** 2, false), true);
  assert.equal(robotAnimates(40.1 ** 2, false), false);
});

test('a driving WayMow cart stops for Gerald, and its feed line names nobody', () => {
  const clock = { t: 1_000_000 };
  const crew = new Crew('GERW', { venue: 3, day: 9, venueDay: 1, up: { shed: 1, cart: 4, robot: 1 } }, { shiftSecs: 300, seed: 5, now: () => clock.t, modules: [stadium, robot] });
  const p = crew.join('Pat'); crew.connect(p);
  crew.startShift();
  p.x = -60; p.z = 30;
  for (let i = 0; i < 30; i++) { const b = crew.addBall({ x: -25 + (i % 6), y: 0.06, z: -45 - Math.floor(i / 6), vx: 0, vy: 0, vz: 0, kind: 'range' }); b.rest = true; }
  const run = n => { for (let i = 0; i < n; i++) { clock.t += 50; crew.tick(0.05); } };
  run(20);
  const c = crew.carts.find(o => o.v > 0) ?? crew.carts[0];
  assert.ok(c.v > 0, 'it is driving');
  const g = crew.mods.state('robot');
  assert.ok(g, 'Gerald is on the books');
  const at = { x: c.x, z: c.z };
  crew.events.length = 0;
  for (let i = 0; i < 4; i++) { g.x = c.x; g.z = c.z; run(1); }   // Gerald steps in front of it (and keeps standing there)
  assert.ok(Math.hypot(c.x - at.x, c.z - at.z) < 0.05, `the cart waits for him (${at.x},${at.z} -> ${c.x},${c.z})`);
  const said = crew.events.filter(e => e.t === 'waymow');
  assert.equal(said.filter(e => e.cart === crew.carts.indexOf(c)).length, 1, 'one polite line for this cart');
  for (const e of said) assert.equal(e.name, null, 'the line never names Gerald');
});

test('a crew without Gerald: his idle state on the books stops no cart', () => {
  const clock = { t: 1_000_000 };
  const crew = new Crew('GERX', { venue: 3, day: 9, venueDay: 1, up: { shed: 1, cart: 4 } }, { shiftSecs: 300, seed: 5, now: () => clock.t, modules: [stadium, robot] });
  const p = crew.join('Pat'); crew.connect(p);
  crew.startShift();
  p.x = -60; p.z = 30;
  for (let i = 0; i < 30; i++) { const b = crew.addBall({ x: -25 + (i % 6), y: 0.06, z: -45 - Math.floor(i / 6), vx: 0, vy: 0, vz: 0, kind: 'range' }); b.rest = true; }
  const run = n => { for (let i = 0; i < n; i++) { clock.t += 50; crew.tick(0.05); } };
  run(20);
  const c = crew.carts.find(o => o.v > 0) ?? crew.carts[0], g = crew.mods.state('robot');
  assert.ok(g && c.v > 0);
  const at = { x: c.x, z: c.z };
  for (let i = 0; i < 4; i++) { g.x = c.x; g.z = c.z; run(1); }
  assert.ok(Math.hypot(c.x - at.x, c.z - at.z) > 0.05, 'an unbought Gerald is not there to wait for');
});
