// fb4-robot: GERALD's rules (web/js/robotrules.js) and his row in the shop.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROBOT, ROBOT_ROW, ROBOT_DOCK, robotOwned, freeSide, crankSpot, crankStep, wantsCrank, blockedBy, walkToward, viaWasher, WASHER_R, SPRAY, sprayPick, sprayStand, LINES, lineFor } from '../web/js/robotrules.js';
import { SHOP_BY_ID, WASHER, WASHER_HANDLES, nextPrice, shopShows } from '../web/js/sim.js';
import { tabOf } from '../web/js/shoprules.js';
import { revealFor, REVEAL } from '../web/js/upgradevis.js';
import { Crew } from '../server/crew.mjs';
import robotMod from '../server/venues/robot.mjs';

const words = s => s.trim().split(/\s+/).length;

test('the row: a Stadium machine, priced next to the Autopilot, after a washer', () => {
  assert.equal(SHOP_BY_ID.robot, ROBOT_ROW);
  assert.equal(tabOf('robot'), 'machines');
  const auto = SHOP_BY_ID.cart.tiers[4].cost;
  assert.ok(ROBOT_ROW.tiers[1].cost >= auto, 'as expensive as the self-driving carts');
  assert.equal(nextPrice('robot', { washer: 1 }, 1, 0, 2), null);            // not at Tiered
  assert.equal(nextPrice('robot', { washer: 1 }, 1, 0, 3), ROBOT_ROW.tiers[1].cost);
  assert.equal(nextPrice('robot', { washer: 1 }, 4, 0, 3), Math.round(ROBOT_ROW.tiers[1].cost * 2.2));   // crew-wide, scaled
  assert.equal(shopShows(ROBOT_ROW, 3, Infinity, false, 1, null, { washer: 0 }), false);   // needs a washer to crank
  assert.equal(robotOwned({ robot: 1 }), true);
  assert.equal(robotOwned({}), false);
});

test('his crank is help, not a replacement: a fraction of a Rat, and Rats still add theirs', () => {
  assert.ok(ROBOT.CRANK < WASHER.CRANK_MAX / 2, 'under half a Rat at full spin');
  assert.ok(ROBOT.CRANK < 1, 'slower than a Rat just holding the handle (1 a second)');
  // 10 s of ticks at 20 Hz
  let frac = 0, washed = 0;
  for (let i = 0; i < 200; i++) { const r = crankStep(frac, 0.05); frac = r.frac; washed += r.whole; }
  assert.equal(washed, Math.round(ROBOT.CRANK * 10));
});

test('he takes a free handle and leaves one a Rat is at', () => {
  const now = 10000;
  assert.equal(freeSide(WASHER_HANDLES, [], {}, now), 'R');
  assert.equal(freeSide(WASHER_HANDLES, [WASHER_HANDLES.R], {}, now), 'L');            // a Rat stands at R
  assert.equal(freeSide(WASHER_HANDLES, [], { R: { id: 'p1', at: now - 100 } }, now), 'L');   // a Rat is cranking R
  assert.equal(freeSide(WASHER_HANDLES, [], { R: { id: 'robot', at: now - 100 } }, now), 'R');   // his own crank doesn't count
  assert.equal(freeSide(WASHER_HANDLES, [WASHER_HANDLES.L, WASHER_HANDLES.R], {}, now), null);   // both taken: he waits
  assert.equal(freeSide(WASHER_HANDLES, [], {}, now, 'L'), 'L');                        // he keeps his side
});

test('he stands by his handle facing the washer', () => {
  for (const s of ['L', 'R']) {
    const p = crankSpot(WASHER_HANDLES, WASHER, s);
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), dx = WASHER.x - p.x, dz = WASHER.z - p.z, d = Math.hypot(dx, dz);
    assert.ok((fx * dx + fz * dz) / d > 0.99, `${s}: faces the washer`);
    assert.ok(Math.hypot(p.x - WASHER_HANDLES[s].x, p.z - WASHER_HANDLES[s].z) < WASHER.REACH);
  }
});

test('he walks round the washer, not through it', () => {
  const L = crankSpot(WASHER_HANDLES, WASHER, 'L'), R = crankSpot(WASHER_HANDLES, WASHER, 'R');
  const w = viaWasher(R, L, WASHER);
  assert.notEqual(w, L);
  assert.ok(Math.hypot(w.x - WASHER.x, w.z - WASHER.z) > WASHER_R);
  assert.equal(viaWasher({ x: 40, z: 6 }, R, WASHER), R);   // from the dock side: straight there
});

test('he cranks once a few balls wait, and keeps on until the hopper is empty', () => {
  assert.equal(wantsCrank(0, false), false);
  assert.equal(wantsCrank(ROBOT.CRANK_AT - 1, false), false);
  assert.equal(wantsCrank(ROBOT.CRANK_AT, false), true);
  assert.equal(wantsCrank(1, true), true);
  assert.equal(wantsCrank(0, true), false);
  assert.equal(wantsCrank(50, false, false), false);   // the washer is broken
});

test('he waits for someone in front of him, not beside or behind', () => {
  const r = { x: 0, z: 0, yaw: 0 };   // facing -z
  assert.ok(blockedBy(r, [{ x: 0, z: -1 }]));
  assert.equal(blockedBy(r, [{ x: 0, z: 1 }]), null);
  assert.equal(blockedBy(r, [{ x: 1.5, z: 0 }]), null);
  assert.equal(blockedBy(r, [{ x: 0, z: -3 }]), null);
  assert.equal(blockedBy(r, [{ x: 0, z: -0.3 }]), null);   // standing in him: he walks off
});

test('walking: there, blocked, then a step aside', () => {
  const r = { x: 0, z: 0, yaw: 0 };
  let res;
  for (let i = 0; i < 100 && res !== 'there'; i++) res = walkToward(r, { x: 0, z: -4 }, 0.1, []);
  assert.equal(res, 'there');
  assert.ok(Math.abs(r.z + 4) < 0.4);
  const b = { x: 0, z: 0, yaw: 0, waitT: 0 }, rat = { x: 0, z: -1 };
  assert.equal(walkToward(b, { x: 0, z: -10 }, 0.1, [rat]), 'wait');
  assert.equal(b.z, 0);
  let aside = false;
  for (let i = 0; i < 50; i++) if (walkToward(b, { x: 0, z: -10 }, 0.1, [rat]) === 'aside') aside = true;
  assert.ok(aside, 'he steps round a Rat who stays put');
});

test('his words are short and the reveal lands on his dock', () => {
  for (const l of Object.values(LINES).flat()) assert.ok(words(l) <= 8, l);
  assert.ok(lineFor('crank', 3));
  assert.ok(words(ROBOT_ROW.tiers[1].name) <= 8);
  const r = revealFor('robot', 1, { venue: 3 });
  assert.ok(r && words(r.line) <= REVEAL.WORDS);
  assert.equal(r.at.x, ROBOT_DOCK.x);
});

test('the spray round: the yard only, the most worthwhile, not what a Rat is spraying', () => {
  const r = { x: 30, z: 6 };
  const slots = [
    { key: 'cart0', kind: 'cart', x: 31, z: 10, r: 1.9 },
    { key: 'mat3', kind: 'fix', x: -6, z: 0, r: 1.1 },
    { key: 'trophy', kind: 'weird', x: -42, z: 6, r: 1 },
    { key: 'far', kind: 'cart', x: 0, z: -100, r: 1.9 },
    { key: 7, kind: 'haz', x: 29, z: 5, r: 0.6 },   // County hazards are the Rats' job
  ];
  assert.equal(sprayPick(r, slots, slots.length), 0);                    // the cart right by him
  assert.equal(sprayPick({ x: 0, z: 2 }, slots, slots.length), 1);       // near the mats: the mat
  assert.equal(sprayPick(r, slots, slots.length, new Set(['cart0'])), 1);   // a Rat has the cart
  assert.equal(sprayPick(r, slots, 0), -1);
  assert.equal(sprayPick(r, [slots[3], slots[4]], 2), -1);               // nothing in the yard he does
  const st = sprayStand({ x: -6, z: -20 }, slots[1]);
  assert.ok(st.z > 0, 'a mat from behind the line');
  assert.ok(Math.abs(Math.hypot(st.x - slots[1].x, st.z - slots[1].z) - (SPRAY.STAND + 0.55)) < 1e-9);
  assert.ok(SPRAY.RATE < 1, 'a modest rate: under one Rat');
});

// ---- on a real crew (server/venues/robot.mjs) ----------------------------------------------------------------------------
function robotCrew(up = { washer: 1, robot: 1 }) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('ROBO', { venue: 3, day: 9, venueDay: 1, up: { shed: 1, ...up } }, { shiftSecs: 400, seed: 5, now: () => clock.t, modules: [robotMod] });
  const p = crew.join('Pat'); crew.connect(p);
  crew.startShift();
  p.x = -30; p.z = 5;   // out of the way
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; crew.tick(0.05); } };
  return { crew, p, run, st: crew.mods.state('robot'), clock };
}

test('on a crew: he cranks the hopper at his rate, pays like a crank, then lingers and goes home', () => {
  const { crew, run, st } = robotCrew();
  crew.hopper.n = 20; crew.hopper.credit = 20;
  const cash0 = crew.cash;
  run(4);                                      // the walk over (about 2 s)
  assert.equal(st.mode, 'crank');
  const n0 = crew.hopper.n;
  run(10);
  assert.equal(n0 - crew.hopper.n, Math.round(ROBOT.CRANK * 10), 'his rate');
  assert.ok(crew.cash > cash0, 'the washed balls paid');
  assert.equal(crew.snapshot().washer[st.side], 'robot', 'his handle spins on every screen');
  run(30);
  assert.equal(crew.hopper.n, 0);
  assert.equal(st.mode, 'idle');
  run(ROBOT.LINGER + 6);
  assert.ok(Math.hypot(st.x - ROBOT_DOCK.x, st.z - ROBOT_DOCK.z) < 0.5, 'home to his dock');
});

test('on a crew: not owned, nothing; the snapshot is null', () => {
  const { crew, run } = robotCrew({ washer: 1 });
  crew.hopper.n = 20; crew.hopper.credit = 20;
  run(10);
  assert.equal(crew.hopper.n, 20);
  assert.equal(crew.snapshot().mods?.robot ?? null, null);
});
