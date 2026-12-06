// The County (venue 4), council round 4 build item 8: the slice, the Yards, Zoning Compliance, drones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launch, advanceBall, mulberry32, MATS, SHOP, nextPrice } from '../web/js/sim.js';
import { MAP, cartBlocked, kerbBlocked } from '../web/js/map.js';
import { SLICE, strayCount, zoning, DRONES_ROW, DRONES, droneCount, droneStep, droneTarget, yardAt } from '../web/js/county.js';
import { Crew } from '../server/crew.mjs';
import county from '../server/venues/county.mjs';
import { MODULES, checkModule } from '../server/venues/index.mjs';
import { createViews } from '../web/js/views/registry.js';
import { readFileSync } from 'node:fs';

function crewAt(venue, extra = {}, mods = [county]) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('CNTY', { venue, day: 5, venueDay: 1, up: { shed: 1 }, ...extra }, { shiftSecs: 120, seed: 11, now: () => clock.t, modules: mods });
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; crew.tick(0.05); } };
  return { crew, clock, run };
}
const rest = (crew, o) => { const b = crew.addBall({ x: 0, y: 0.06, z: 0, vx: 0, vy: 0, vz: 0, kind: 'range', ...o }); b.rest = true; return b; };

test('the module is registered, well-formed, and wired into the views', () => {
  checkModule(county);
  assert.ok(MODULES.includes(county), 'one line in server/venues/index.mjs');
  // views/index.js imports three (not loadable in node): check the registry's source text instead.
  const idx = readFileSync(new URL('../web/js/views/index.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');   // a CRLF checkout too
  assert.ok(idx.includes("\nimport county from './county.js';\n") && idx.includes('\n  county,\n'));
  assert.ok(SHOP.some(i => i.id === 'drones'), 'DRONES_ROW is in the shop');
});

test('2,000 seeded customer shots: 6-10% end in the Yards at the County (fb4-spray; round 7 #6 had 3-7%), and venues 0-3 never slice', () => {
  const shots = venue => {
    const crew = crewAt(venue, {}, [county]).crew;
    const rng = mulberry32(2026), world = { venue };
    let yards = 0, curved = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      const mat = MATS[i % MATS.length];
      let s = { ...launch(mat, rng), kind: 'range' };
      s = crew.mods.pipe('launchMod', s, { mat, kind: 'range', lead: false });
      if (s.curve) { curved++; assert.ok(s.curve >= SLICE.MIN && s.curve <= SLICE.MAX); }
      const b = { ...s, rest: false, acc: 0 };
      for (let k = 0; k < 40 * 60 && !advanceBall(b, 1 / 60, world); k++);
      if (b.x > MAP.KERB_X) yards++;
    }
    return { yards: yards / N, curved: curved / N };
  };
  const c = shots(4);
  assert.ok(c.yards >= 0.06 && c.yards <= 0.1, `yards share ${c.yards}`);
  assert.equal(SLICE.CHANCE, 0.25);
  assert.ok(Math.abs(c.curved - 0.25) < 0.03, `slice share ${c.curved}`);
  for (const v of [0, 1, 2, 3]) assert.equal(shots(v).curved, 0, `venue ${v} has no slice`);
});

test('a ball at x 80 rests (the net is out at 96.5) and a cart at x 66 is blocked; before the County neither', () => {
  const b = { x: 80, y: 0.06, z: -100, vx: 0, vy: 0, vz: 0, kind: 'range', rest: false, acc: 0 };
  assert.ok(advanceBall(b, 1, { venue: 4 }) || b.x === 80);
  assert.equal(b.x, 80);
  assert.equal(cartBlocked(66, -100, { venue: 4 }), true);
  assert.equal(kerbBlocked(66, -100, { venue: 3 }), false);
  assert.equal(yardAt(80, -128), 3); assert.equal(yardAt(70, -40), 1); assert.equal(yardAt(70, -170), 4); assert.equal(yardAt(30, -100), 0);
});

test('Zoning Compliance = 1 - strays / 30, recomputed every half second, graded only at the County', () => {
  assert.equal(zoning(0), 1); assert.equal(zoning(15), 0.5); assert.equal(zoning(99), 0);
  const { crew, run } = crewAt(4);
  const p = crew.join('Pat'); crew.connect(p);
  crew.startShift();
  crew.revealT = 0;
  for (let i = 0; i < 6; i++) rest(crew, { x: 70 + i, z: -50 - i });
  rest(crew, { x: 20, z: -60 });                 // on the range: not a stray
  rest(crew, { x: 80, z: -90, kind: 'one' });    // Ball No. 1 is nobody's stray
  assert.equal(strayCount(crew.balls.values()), 6);
  crew.mods.call('tick', 0.6);
  assert.equal(crew.mods.state('county').strays, 6);
  assert.equal(crew.mods.kpi(), 0.8);
  assert.equal(crew.snapshot().mods.county.strays, 6);
  assert.equal(crewAt(3).crew.mods.kpi(), null, 'the County module is asleep at the Stadium');
  assert.ok(run);
});

test('drone row: two then four, $1.2M then $3M base, from the County only', () => {
  assert.equal(DRONES_ROW.tiers[1].cost, 1200000); assert.equal(DRONES_ROW.tiers[2].cost, 3000000);
  assert.equal(droneCount({}), 0); assert.equal(droneCount({ drones: 1 }), 2); assert.equal(droneCount({ drones: 2 }), 4);
  assert.equal(nextPrice('drones', {}, 1, 0, 3), null);
  assert.equal(nextPrice('drones', {}, 1, 0, 4), 1200000);
});

test('drones take strays first, are never knocked down, and bank at the stand', () => {
  const { crew } = crewAt(4, { up: { shed: 1, drones: 1 } });
  const p = crew.join('Pat'); crew.connect(p);
  crew.startShift();
  const near = rest(crew, { x: 30, z: -10 }), stray = rest(crew, { x: 80, z: -120 });
  const st = crew.mods.state('county');
  crew.mods.call('tick', 0.05);
  assert.equal(st.drones.length, 2);
  assert.ok(st.drones.some(d => d.target === stray.id), 'a drone is after the stray');
  assert.ok(st.drones.some(d => d.target === near.id), 'the other takes the nearest ball');
  assert.ok(!crew.helpers.some(h => h.id.startsWith('dr')) && ![...crew.players.keys()].some(k => String(k).startsWith('dr')), 'not knockable people');
  const cash0 = crew.cash, helped0 = crew.stats.helped;
  for (let i = 0; i < 20 * 60 && crew.stats.helped < helped0 + 2; i++) crew.mods.call('tick', 0.05);
  assert.ok(!crew.balls.has(stray.id) && !crew.balls.has(near.id), 'both picked');
  assert.ok(crew.cash > cash0 && crew.stats.helped >= helped0 + 2, 'banked at the stand');
});

test('drone pure rules: 10 m/s, y 6 cruise, dips to y 1 to grab, strays beat nearer balls', () => {
  const d = { x: 0, y: 6, z: 0, yaw: 0 };
  droneStep(d, { x: 100, z: 0 }, 1);
  assert.ok(Math.abs(d.x - DRONES.SPEED) < 1e-9 && d.y === 6);
  let there = false;
  for (let i = 0; i < 2000 && !there; i++) there = droneStep(d, { x: 20, z: 0, grab: true }, 0.05);
  assert.ok(there && d.y <= DRONES.GRAB_Y + 0.05);
  const balls = [{ id: 1, x: 2, z: 0, rest: true, kind: 'range' }, { id: 2, x: 90, z: -100, rest: true, kind: 'range' }, { id: 3, x: 3, z: 0, rest: true, kind: 'one' }];
  assert.equal(droneTarget({ x: 0, z: 0 }, balls).id, 2, 'the stray first');
  assert.equal(droneTarget({ x: 0, z: 0 }, balls, new Set([2])).id, 1, 'then the nearest ball, never No. 1');
});

test('the drones are announced once', () => {
  const { crew, run } = crewAt(4, { up: { shed: 1, drones: 1 } });
  const p = crew.join('Pat'); crew.connect(p); crew.startShift(); run(2);
  assert.equal(crew.events.filter(e => e.t === 'pa' && e.id === 'drones').length, 1);
});

test('the view file declares id county at venue 4 and the registry runs a view lazily', () => {
  const src = readFileSync(new URL('../web/js/views/county.js', import.meta.url), 'utf8');
  assert.ok(src.includes("id: 'county',") && src.includes('venue: 4,'));
  let made = 0;
  const v = createViews({}, [{ id: 'county', venue: 4, create() { made++; return {}; } }]);
  v.onSnapshot({ venue: 3 }); assert.equal(made, 0);
  v.onSnapshot({ venue: 4 }); assert.equal(made, 1);
});

// ---- round 7 #6: teenagers stay off the lawns -------------------------------------------------------------------------
test('round 7 #6: a teenager with only a stray in range leaves it; a drone takes it; before the County they still do lawns', () => {
  const { crew, run } = crewAt(4, { up: { shed: 1, helpers: 1 } });
  const p = crew.join('Pat'); crew.connect(p); p.x = 0; p.z = 30;
  crew.startShift(); crew.revealT = 0;
  for (const b of [...crew.balls.values()]) crew.balls.delete(b.id);
  const stray = rest(crew, { x: 80, z: -60 });
  const h = crew.helpers[0]; h.x = 70; h.z = -60;
  crew.stepHelpers(0.05);
  assert.equal(h.target, null, 'the teenager won\'t go past the kerb');
  run(5);
  assert.ok(crew.balls.has(stray.id), 'the stray is still there');
  const st = crew.mods.state('county');
  assert.equal(st.drones.length, 0);
  // a drone does take it
  const d = crewAt(4, { up: { shed: 1, drones: 1 } }).crew;
  const q = d.join('Q'); d.connect(q); d.startShift();
  for (const b of [...d.balls.values()]) d.balls.delete(b.id);
  const s2 = rest(d, { x: 80, z: -60 });
  d.mods.call('tick', 0.05);
  assert.ok(d.mods.state('county').drones.some(x => x.target === s2.id));
  // the Stadium (venue 3) has no kerb rule: a teenager still takes a ball out there
  const s = crewAt(3, { up: { shed: 1, helpers: 1 } }).crew;
  const r = s.join('R'); s.connect(r); s.startShift(); s.revealT = 0;
  for (const b of [...s.balls.values()]) s.balls.delete(b.id);
  const far = rest(s, { x: 80, z: -60 });
  s.helpers[0].x = 70; s.helpers[0].z = -60;
  s.stepHelpers(0.05);
  assert.equal(s.helpers[0].target, far.id);
});

test('round 7 #6: a seeded 4P County shift with four teenagers and no Yards visit ends with 16 or more strays', () => {
  const clock = { t: 1_000_000 };
  const crew = new Crew('CNT4', { day: 27, venue: 4, venueDay: 2, stamps: 1, up: { shed: 3, washer: 3, cart: 2, helpers: 4, ads: 3, amen: 2 } }, { seed: 2, now: () => clock.t });
  for (let i = 0; i < 4; i++) { const p = crew.join('R' + i); crew.connect(p); p.x = 27 + i; p.z = 9; }
  crew.startShift();
  while (crew.phase === 'shift' && crew.shiftT < crew.shiftSecs - 0.1) {
    clock.t += 50; crew.basket.n = 12;                 // owner playtest 3 §3.3: the basket stays stocked
    for (const p of crew.players.values()) { p.seenAt = clock.t; p.movedAt = clock.t; }
    crew.tick(0.05);
  }
  // Round 11: nobody tends Zoning here, so the van tows (strays first): count what it took too.
  const st = crew.mods.state('county'), strays = st.strays + st.towed;
  assert.ok(strays >= 16, `strays at the bell ${st.strays} + towed ${st.towed}`);
});
