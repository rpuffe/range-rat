// fb2-dive: Gary's Grotto (web/js/cave.js, server/crew.mjs) and the buoyant float.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { POND, inPond } from '../web/js/sim.js';
import { seeded, bedAt, eyeY } from '../web/js/dive.js';
import {
  CAVE, WALL_ARC, chamberR, inChamber, inTunnel, inCave, inCaveOnly, ceilingAt, floorEye, topEye, buoyStep, BUOY,
  stashSize, stashSpots, chestFee, chestName, canOpenChest,
} from '../web/js/cave.js';

test('the cave is off the east side of the pond: the mouth is the pond wall, the floor is the pond bed', () => {
  assert.equal(CAVE.FLOOR, POND.BOTTOM);
  assert.ok(inCave(-4.1, POND.z) && inCaveOnly(-3.9, POND.z), 'the tunnel runs out of the wall');
  assert.ok(!inCaveOnly(-9, POND.z), 'the open pond is not the cave');
  assert.ok(inCave(CAVE.CHAMBER.x, CAVE.CHAMBER.z) && inChamber(CAVE.CHEST.x, CAVE.CHEST.z), 'the chest is in the chamber');
  assert.ok(inChamber(CAVE.PHOTO.x - 0.5, CAVE.PHOTO.z), 'and the photograph is on the wall behind it');
  assert.ok(!inCave(CAVE.CHAMBER.x, CAVE.CHAMBER.z + 20) && !inCave(40, POND.z));
  // tunnel and chamber meet with no gap
  for (let x = -4.2; x <= CAVE.CHAMBER.x; x += 0.25) assert.ok(inCave(x, POND.z), `solid at x=${x}`);
  assert.ok(Math.abs(WALL_ARC.start + WALL_ARC.length - Math.PI * 435 / 180) < 1e-9, 'the wall gap is 30 degrees centred on east');
});

test('the cave sits clear of the creek, the dock and the Deep End', () => {
  const far = (x, z, d) => { for (let i = 0; i < 360; i += 6) { const a = i * Math.PI / 180, r = chamberR(a); const px = CAVE.CHAMBER.x + Math.cos(a) * CAVE.CHAMBER.rx * r, pz = CAVE.CHAMBER.z + Math.sin(a) * CAVE.CHAMBER.rz * r; assert.ok(Math.hypot(px - x, pz - z) > d, `${a}`); } };
  far(POND.DOCK.x, POND.DOCK.z, 8);
  far(-15, -83, 8);
  assert.ok(CAVE.CHAMBER.x + CAVE.CHAMBER.rx * 1.2 < 20 && CAVE.CHAMBER.z - CAVE.CHAMBER.rz * 1.3 > -86, 'well inside the field, off the cart bridge (18, -99)');
});

test('walking over the cave is dry: only a diver who came in underwater is wet there', () => {
  assert.equal(inPond({ x: CAVE.CHAMBER.x, z: CAVE.CHAMBER.z }), false);
  const { crew, step } = makeCrew(); openShift(crew);
  const diver = addPlayer(crew, 'D', POND.x, POND.z), walker = addPlayer(crew, 'W', CAVE.CHAMBER.x, CAVE.CHAMBER.z);
  step(); step();
  assert.ok(diver.diving && !walker.diving, 'the walker on the grass above is not diving');
  diver.x = -2; diver.z = POND.z; step(); step();
  assert.ok(diver.diving, 'swum into the tunnel: still under');
  diver.x = CAVE.CHAMBER.x; diver.z = CAVE.CHAMBER.z; step(); step();
  assert.ok(diver.diving, 'and into the chamber');
  diver.x = 30; diver.z = -60; step(); step();
  assert.ok(!diver.diving, 'out of the water entirely');
});

test('the dome is the air pocket: roof highest over the middle, the eye floats under it', () => {
  assert.ok(ceilingAt(CAVE.CHAMBER.x, CAVE.CHAMBER.z) > ceilingAt(-2, POND.z) + 0.6);
  assert.ok(ceilingAt(CAVE.CHAMBER.x, CAVE.CHAMBER.z) < 0, 'it stays under the ground');
  assert.ok(topEye(CAVE.CHAMBER.x, CAVE.CHAMBER.z) > floorEye(CAVE.CHAMBER.x, CAVE.CHAMBER.z, eyeY) + 1.2, 'room to float');
  assert.ok(topEye(-2, POND.z) > floorEye(-2, POND.z, eyeY) + 0.5, 'and in the tunnel too');
  assert.equal(topEye(POND.x, POND.z), CAVE.SURFACE_EYE);
  assert.equal(floorEye(POND.x + 3, POND.z, eyeY), eyeY(POND.x + 3, POND.z));
});

test('buoyStep: holding rises with an ease and stops at the top; letting go sinks to the floor', () => {
  const s = { y: -2.25, vy: 0 }, floor = -2.25, top = -0.12;
  let afloat = buoyStep(s, true, 0.05, floor, top);
  assert.ok(s.vy > 0 && s.y > floor && !afloat, 'a gentle start, not a snap');
  const v1 = s.vy; buoyStep(s, true, 0.05, floor, top); assert.ok(s.vy > v1, 'it speeds up');
  let t = 0; while (!afloat && t < 5) { afloat = buoyStep(s, true, 0.05, floor, top); t += 0.05; }
  assert.ok(afloat && t < 2.2 && t > 0.6, `reaches the top in about a second or two (${t.toFixed(2)})`);
  for (let i = 0; i < 40; i++) buoyStep(s, true, 0.05, floor, top);
  assert.ok(s.y <= top + 1e-6, 'never through the surface');
  t = 0; while (s.y > floor + 1e-3 && t < 8) { afloat = buoyStep(s, false, 0.05, floor, top); t += 0.05; }
  assert.ok(s.y <= floor + 1e-3 && !afloat && t < 4, `sinks back (${t.toFixed(2)} s)`);
  assert.ok(BUOY.SINK_MIN >= 0.5);
  // a roof that drops (the tunnel) pulls an afloat eye down to it without a jump of the whole height
  const r = { y: 0.1, vy: 0 }; buoyStep(r, true, 0.016, floor, -1.5);
  assert.ok(r.y < 0.1 && r.y > -1.5);
});

test('the stash scales 1 to 4 and restocks; spots are in the cave and clear of the chest', () => {
  assert.deepEqual([1, 2, 3, 4].map(stashSize), [7, 9, 11, 13]);
  assert.equal(stashSize(0), 7); assert.ok(stashSize(99) <= CAVE.STASH_MAX);
  for (const n of [7, 13]) {
    const sp = stashSpots(seeded(n), n);
    assert.equal(sp.length, n);
    for (const s of sp) { assert.ok(inCave(s.x, s.z), 'in the rock'); assert.ok(Math.hypot(s.x - CAVE.CHEST.x, s.z - CAVE.CHEST.z) >= 1.6, 'not on the chest'); assert.equal(bedAt(s.x, s.z), CAVE.FLOOR); }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(Math.hypot(sp[i].x - sp[j].x, sp[i].z - sp[j].z) >= 0.9, 'balls do not overlap');
  }
  assert.notDeepEqual(stashSpots(seeded(1), 8), stashSpots(seeded(2), 8), 'a new day, new spots');
});

test('chest pay: 100 x BV, the first one ever 2x; the first has the photograph', () => {
  assert.equal(chestFee(2, false), 200); assert.equal(chestFee(2, true), 400); assert.equal(chestFee(-1, false), 0);
  assert.match(chestName(3, true), /photo/i);
  assert.ok(new Set([0, 1, 2, 3, 4, 5].map(d => chestName(d, false))).size > 1, 'it rotates by day');
  const near = { x: CAVE.CHEST.x - 1, z: CAVE.CHEST.z, diving: true, down: 0 };
  assert.ok(canOpenChest(near, { chest: true }));
  assert.ok(!canOpenChest(near, { chest: false }) && !canOpenChest({ ...near, diving: false }, { chest: true }) && !canOpenChest({ ...near, x: 0 }, { chest: true }) && !canOpenChest({ ...near, down: 2 }, { chest: true }));
});

// ---- the server -----------------------------------------------------------------------------------------------
function makeCrew(save = { venue: 1, day: 3 }, seed = 11) {
  if (save?.venue === 1 && save.venueDay == null) save = { ...save, venueDay: 3 };
  const clock = { t: 1_000_000 };
  const crew = new Crew('CAVE', save, { shiftSecs: 600, seed, now: () => clock.t });
  const step = (dt = 0.05) => { clock.t += dt * 1000; crew.tick(dt); };
  return { crew, clock, step };
}
function openShift(crew) { crew.startShift(); for (const m of crew.mats) m.next = 1e9; for (const k of Object.keys(crew.fixtures)) crew.fixtures[k] = 0; crew.flush(); }
function addPlayer(crew, name, x, z) { const p = crew.join(name); crew.connect(p); p.x = x; p.z = z; return p; }
const act = (crew, p, ...a) => crew.input(p, { a });
const cave = crew => [...crew.balls.values()].filter(b => b.cave);

// A diver swims in: the pond, then the tunnel (the stash is laid the first time, each shift).
function swimIn(crew, step, p) { p.x = POND.x; p.z = POND.z; step(); step(); p.x = -2; p.z = POND.z; step(); step(); }

test('each shift the first diver in lays the cave stash: more with a bigger crew, topped up not doubled, and not counted as pond clutter', () => {
  const { crew, step } = makeCrew();
  const a = addPlayer(crew, 'A', 0, 0); addPlayer(crew, 'B', 0, 0);
  openShift(crew);
  assert.equal(cave(crew).length, 0, 'nothing until someone swims in (a crew that never does pays nothing for it)');
  assert.equal(crew.cave.chest, true, 'the chest is full');
  swimIn(crew, step, a);
  assert.equal(cave(crew).length, stashSize(2));
  for (const b of cave(crew)) { assert.ok(b.sunk && b.rest && inCave(b.x, b.z)); assert.equal(b.y, CAVE.FLOOR); }
  assert.equal(crew.sunkCount(), 0, 'the pond is not any murkier');
  assert.equal(crew.snapshot?.().pond?.cave?.chest ?? crew.cave.chest, true);
  step(); step(); assert.equal(cave(crew).length, stashSize(2), 'laid once');
  const first = cave(crew).length; a.diving = false; crew.endShift(); crew.phase = 'report'; crew.startShift();
  assert.equal(cave(crew).length, first, 'unpicked balls stay');
  a.x = 0; a.z = 0; swimIn(crew, step, a);
  assert.equal(cave(crew).length, first, 'and a new shift tops up; nothing doubles');
  const one = makeCrew(); const s1 = addPlayer(one.crew, 'S', 0, 0); openShift(one.crew); swimIn(one.crew, one.step, s1);
  assert.equal(cave(one.crew).length, stashSize(1));
  const four = makeCrew(); const f = ['A', 'B', 'C', 'D'].map(n => addPlayer(four.crew, n, 0, 0)); openShift(four.crew); swimIn(four.crew, four.step, f[0]);
  assert.equal(cave(four.crew).length, stashSize(4));
});

test('no cave before the pond fills (Muni)', () => {
  const { crew } = makeCrew({ venue: 0, day: 3 }); addPlayer(crew, 'A', 0, 0); openShift(crew);
  assert.equal(cave(crew).length, 0); assert.equal(crew.cave.chest, false);
});

test('a diver picks up a cave ball into the bag, like any sunk ball', () => {
  const { crew, step } = makeCrew(); const d = addPlayer(crew, 'D', POND.x, POND.z); openShift(crew); swimIn(crew, step, d);
  const b = cave(crew)[0]; d.x = b.x; d.z = b.z; d.diving = true; d.afloat = false;
  assert.equal(crew.pondPickup(d, b.id), true); assert.equal(d.bag, 1);
  d.afloat = true; const c = cave(crew)[0];
  assert.equal(crew.pondPickup(d, c.id), false, 'floating at the top: dive down to grab');
});

test('the chest pays the whole crew once a shift, the first one 2x, and only a diver beside it can open it', () => {
  const { crew, step } = makeCrew({ venue: 1, day: 3, cash: 0 }); const a = addPlayer(crew, 'A', POND.x, POND.z), b = addPlayer(crew, 'B', POND.x, POND.z); openShift(crew); step(); step();
  a.x = CAVE.CHEST.x - 1; a.z = CAVE.CHEST.z; a.diving = true;
  const far = crew.cash; act(crew, b, { t: 'chest' }); assert.equal(crew.cash, far, 'a Rat across the pond cannot');
  crew.flush();
  const before = crew.cash; act(crew, a, { t: 'chest' });
  const bv = crew.valueNow().bv, fee = chestFee(bv, true);
  assert.equal(crew.cash, Math.round((before + fee) * 100) / 100, 'the wallet got the first chest at 2x');
  const ev = crew.flush().ev.find(e => e.t === 'chest');
  assert.ok(ev && ev.first && ev.by === a.id && ev.fee === fee && /photo/i.test(ev.name));
  assert.equal(crew.caveChests, 1); assert.equal(crew.cave.chest, false);
  const again = crew.cash; act(crew, a, { t: 'chest' }); assert.equal(crew.cash, again, 'once a shift');
  assert.ok(Math.abs(a.shift.cash + b.shift.cash - fee) < 0.02 && Math.abs(a.shift.cash - b.shift.cash) < 0.02, 'the night shows everyone their share');
  // tomorrow
  a.diving = false; crew.endShift(); crew.phase = 'report'; crew.startShift();
  assert.equal(crew.cave.chest, true, 'back again next shift');
  a.x = CAVE.CHEST.x - 1; a.z = CAVE.CHEST.z; a.diving = true;
  const b4 = crew.cash; act(crew, a, { t: 'chest' });
  assert.equal(crew.cash, Math.round((b4 + chestFee(crew.valueNow().bv, false)) * 100) / 100, 'the second pays 1x');
  assert.equal(crew.save?.().caveChests ?? crew.caveChests, 2);
});

test('fb2 qa: every chest toast ("<name>: $X for the crew", main.js) is 8 words or fewer (one centre text)', () => {
  for (const first of [true, false]) for (let d = 0; d < 6; d++) {
    const line = `${chestName(d, first)}: $10,976 for the crew`;
    assert.ok(line.split(/\s+/).length <= 8, line);
  }
});
