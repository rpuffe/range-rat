// fb4-auto: WayMow, the self-driving carts' parody brand (web/js/waymow.js, server/venues/stadium.mjs). Every line it
// says has to be true: it does stop for anyone on foot, and the feed / PA line fires only when it does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTO, newAuto, stepAutopilot, waitingFor, waitLineName } from '../web/js/autopilot.js';
import { PA_LINES } from '../web/js/pa.js';
import { SHOP, SIM } from '../web/js/sim.js';
import { Crew } from '../server/crew.mjs';
import stadium from '../server/venues/stadium.mjs';

test('the row is sold as WayMow, and its words match what the carts do', () => {
  const row = SHOP.find(r => r.id === 'cart'), t = row.tiers.find(x => x.name === 'WayMow');
  assert.ok(t, 'tier 4 is WayMow');
  assert.match(t.desc, /thickest balls/);
  assert.match(t.desc, /stop for anyone on foot/);
  assert.match(t.desc, /lap the Ping Track/);
  assert.ok(PA_LINES.waymow.caption.split(/\s+/).length <= 8, 'the PA card: 8 words or fewer');
});

test('a cart that stops for someone on foot says who', () => {
  const c = { x: 10, z: -20, yaw: 0, load: 0, tipT: 0 }, pat = { name: 'Pat', x: 11, z: -20 };
  const r = stepAutopilot(c, newAuto(), { dt: 0.05, t: 0, world: { venue: 3 }, speed: 11, cap: 300, balls: [], people: [pat], stand: SIM.STAND, reach: 5, underReels: () => false });
  assert.equal(r.moved, 0);
  assert.equal(r.waitFor, pat);
  assert.equal(waitingFor(c, [{ x: 40, z: 40 }]), null);
});

test('the Stadium: a driving WayMow cart that stops for a Rat puts one feed line out, and the PA says it once ever', () => {
  const clock = { t: 1_000_000 };
  const crew = new Crew('WAYM', { venue: 3, day: 9, venueDay: 1, up: { shed: 1, cart: 4 } }, { shiftSecs: 300, seed: 5, now: () => clock.t, modules: [stadium] });
  const p = crew.join('Pat'); crew.connect(p);
  crew.startShift();
  p.x = -60; p.z = 30;
  for (let i = 0; i < 30; i++) { const b = crew.addBall({ x: -25 + (i % 6), y: 0.06, z: -45 - Math.floor(i / 6), vx: 0, vy: 0, vz: 0, kind: 'range' }); b.rest = true; }
  const run = n => { for (let i = 0; i < n; i++) { clock.t += 50; crew.tick(0.05); } };
  run(20);
  const c = crew.carts.find(o => o.v > 0) ?? crew.carts[0];
  assert.ok(c.v > 0, `it is driving (${crew.carts.map(o => [o.x.toFixed(1), o.z.toFixed(1), o.v, o.auto]).join(' | ')})`);
  const said = () => crew.events.filter(e => e.t === 'waymow');
  crew.paAt = -Infinity; crew.paShift = 0;   // the PA's own spacing (the morning's welcome) aside
  p.x = c.x; p.z = c.z;   // step in front of it
  run(2);
  assert.equal(said().length, 1);
  assert.equal(said()[0].name, 'Pat');
  assert.ok(crew.events.some(e => e.t === 'pa' && e.id === 'waymow'));
  p.x = -60; p.z = 30; run(20);
  p.x = c.x; p.z = c.z; run(2);
  assert.equal(said().length, 1, `one line per cart per ${AUTO.WAIT_EVERY} s`);
  assert.equal(crew.events.filter(e => e.t === 'pa' && e.id === 'waymow').length, 1, 'the PA once');
});

// fb4-polish (owner): "A WayMow cart waits politely for <name>." names players only, never the hired teenagers.
test('the WayMow line names a player, never hired help (the cart still stops for both)', () => {
  const clock = { t: 1_000_000 };
  const crew = new Crew('WAYH', { venue: 3, day: 9, venueDay: 1, up: { shed: 1, cart: 4 } }, { shiftSecs: 300, seed: 5, now: () => clock.t, modules: [stadium] });
  const p = crew.join('Pat'); crew.connect(p);
  const teen = { id: 'h0', name: 'Kyle', helper: true, x: 0, z: 0 };
  assert.equal(waitLineName(p, crew.players), 'Pat');
  assert.equal(waitLineName(teen, crew.players), null, 'a teenager is not named');
  assert.equal(waitLineName({ ...p }, crew.players), null, 'only the crew\'s own player objects');
  assert.equal(waitLineName(null, crew.players), null);
  // In play: a driving cart stops for a helper and the feed line carries no name.
  crew.startShift();
  p.x = -60; p.z = 30;
  for (let i = 0; i < 30; i++) { const b = crew.addBall({ x: -25 + (i % 6), y: 0.06, z: -45 - Math.floor(i / 6), vx: 0, vy: 0, vz: 0, kind: 'range' }); b.rest = true; }
  const run = n => { for (let i = 0; i < n; i++) { clock.t += 50; crew.tick(0.05); } };
  run(20);
  const c = crew.carts.find(o => o.v > 0) ?? crew.carts[0];
  assert.ok(c.v > 0, 'it is driving');
  const h = { ...teen, x: c.x, z: c.z, down: 0, pocket: 0, target: null, yaw: 0 };
  crew.helpers.push(h);
  const at = { x: c.x, z: c.z };
  run(1);
  const said = crew.events.filter(e => e.t === 'waymow');
  assert.equal(said.length, 1, 'it stopped and said so');
  assert.equal(said[0].name, null, 'no teenager named');
  assert.ok(Math.hypot(c.x - at.x, c.z - at.z) < 0.05, 'the cart still waits for the helper');
});
