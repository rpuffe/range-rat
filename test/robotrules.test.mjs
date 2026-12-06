// fb4-robot: GERALD's rules (web/js/robotrules.js) and his row in the shop.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROBOT, ROBOT_ROW, ROBOT_DOCK, robotOwned, freeSide, crankSpot, crankStep, wantsCrank, blockedBy, walkToward, viaWasher, WASHER_R, SPRAY, sprayPick, sprayStand, LINES, lineFor, robotSpotless } from '../web/js/robotrules.js';
import { SHOP_BY_ID, WASHER, WASHER_HANDLES, nextPrice, shopShows } from '../web/js/sim.js';
import { tabOf } from '../web/js/shoprules.js';
import { revealFor, REVEAL } from '../web/js/upgradevis.js';
import { Crew } from '../server/crew.mjs';
import washablesMod from '../server/venues/washables.mjs';
import robotMod from '../server/venues/robot.mjs';
import stadiumMod from '../server/venues/stadium.mjs';
import { collectDirty } from '../web/js/dirtrules.js';
import { SIM } from '../web/js/sim.js';
import { CART_HOSE } from '../web/js/robotrules.js';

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
  let aside = false, there = false, minD = Infinity, side = 0;
  for (let i = 0; i < 300 && !there; i++) {
    const res = walkToward(b, { x: 0, z: -10 }, 0.1, [rat]);
    if (res === 'aside') aside = true; there = res === 'there';
    minD = Math.min(minD, Math.hypot(b.x - rat.x, b.z - rat.z));
    if (Math.abs(b.z - rat.z) < 0.3) side = b.x;
  }
  assert.ok(aside && there, 'he walks round a Rat who stays put, and gets there');
  assert.ok(minD > ROBOT.OVERLAP, 'never through them');
  for (const rx of [0.4, -0.4]) {                       // a Rat a little to one side: he passes on the other
    const c = { x: 0, z: 0, yaw: 0, waitT: 0 }, q = { x: rx, z: -1.2 };
    let px = null;
    for (let i = 0; i < 300; i++) { if (walkToward(c, { x: 0, z: -10 }, 0.1, [q]) === 'there') break; if (px == null && Math.abs(c.z - q.z) < 0.2) px = c.x; }
    assert.ok(px != null && Math.sign(px - q.x) === -Math.sign(rx), `passes away from a Rat at x ${rx} (${px})`);
  }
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
  const crew = new Crew('ROBO', { venue: 3, day: 9, venueDay: 1, up: { shed: 1, ...up } }, { shiftSecs: 400, seed: 5, now: () => clock.t, modules: [washablesMod, robotMod] });
  const p = crew.join('Pat'); crew.connect(p);
  crew.startShift();
  p.x = -30; p.z = 5;   // out of the way
  const clean = () => { for (const k of Object.keys(crew.fixtures)) crew.fixtures[k] = 0; for (const c of crew.carts) c.mud = 0; const w = crew.mods.state('washables'); if (w) for (const k of Object.keys(w.dirt)) w.dirt[k] = 0; };
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; crew.tick(0.05); } };
  return { crew, p, run, clean, st: crew.mods.state('robot'), clock };
}

test('on a crew: he cranks the hopper at his rate, pays like a crank, then lingers and goes home', () => {
  const { crew, run, st, clean } = robotCrew();
  clean();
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

test('on a crew: with the hopper empty he walks the yard spraying THE dirty list (dirtrules), most worthwhile first', () => {
  const { crew, run, st, clean } = robotCrew();
  clean();
  crew.fixtures.mat3 = 0.9;                               // one muddy mat
  const spotless = [];
  const push = crew.events.push.bind(crew.events); crew.events.push = (...e) => { for (const x of e) if (x.t === 'spotless') spotless.push(x); return push(...e); };
  run(1);
  assert.equal(st.target?.key, 'mat3');
  run(40);
  assert.ok(crew.fixtures.mat3 < 0.05, 'he hosed it Spotless (customers scuff it again after)');
  assert.ok(spotless.some(e => e.by === 'robot' && e.target === 'mat3'), 'the Spotless is his');
  assert.ok(st.z > 0 || st.target?.key !== 'mat3', 'from behind the mat line');
});

// fb4 answers (owner): Gerald leaves the weird things to the Rats (they are the crew's finds, and their tip is the Rats').
// The fb4-robot lane had him washing them (SPRAY.WORTH.weird 0.8) as an open question; this was that test, flipped.
test('on a crew: he leaves the weird things to the Rats; nothing while MOW-E is a live boss', () => {
  const { crew, run, st, clean } = robotCrew();
  clean();
  const w = crew.mods.state('washables');
  crew.mower = { kind: 'boss', phase: 'hunt', x: 0, z: -50, gunk: 1 };
  run(3);
  assert.equal(st.job, null, 'the boss fight is the crew own');
  crew.mower = null;
  const id = Object.keys(w.dirt).find(k => k === 'scoreboard');
  w.dirt[id] = 1;
  run(120);
  assert.equal(w.dirt[id], 1, 'the scoreboard is still filthy: a Rat washes it');
  assert.equal(st.job, null, 'he idles rather than take it');
});

// fb4 answers (owner, QA question 2): Gerald hoses dirty WayMow carts while they are parked at the ball return. With him
// bought a muddy WayMow cart no longer rinses itself there at once; it waits (CART_HOSE.WAIT s at most) and he hoses it,
// so its spray mark and the HUD count drop as he cleans it. A harvesting cart this filthy drives home to him.
function wayCrew(up = { washer: 1, robot: 1, cart: 4 }) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('WAYG', { venue: 3, day: 9, venueDay: 1, up: { shed: 1, ...up } }, { shiftSecs: 400, seed: 5, now: () => clock.t, modules: [stadiumMod, robotMod] });
  const p = crew.join('Pat'); crew.connect(p);
  crew.startShift();
  p.x = -30; p.z = 5;
  for (const k of Object.keys(crew.fixtures)) crew.fixtures[k] = 0;
  for (const c of crew.carts) c.mud = 0;
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; crew.tick(0.05); } };
  const spotless = [];
  const push = crew.events.push.bind(crew.events); crew.events.push = (...e) => { for (const x of e) if (x.t === 'spotless') spotless.push(x); return push(...e); };
  return { crew, p, run, spotless, st: crew.mods.state('robot') };
}
const marked = crew => collectDirty({ fixtures: {}, carts: crew.carts.slice(0, 1) }, new Set(), []);   // cart0's mark (cart1 laps and muddies)

test('on a crew: a muddy WayMow cart tipping at the return waits there, and Gerald hoses it clean (the mark drops)', () => {
  const { crew, run, spotless, st } = wayCrew();
  const c = crew.carts[0];
  Object.assign(c, { x: SIM.STAND.x + 3.5, z: SIM.STAND.z + 1, mud: 1, load: 6 });
  run(0.2);
  assert.ok(c.tipT > 0, 'it tips its balls');
  assert.ok(c.mud > 0.9, 'it does not rinse itself: Gerald is coming');
  assert.equal(marked(crew), 1, 'one cart marked TO SPRAY');
  const at = { x: c.x, z: c.z };
  let gerald = false, moved = 0;
  for (let i = 0; i < 600 && c.mud > 0.05; i++) { moved = Math.max(moved, Math.hypot(c.x - at.x, c.z - at.z)); run(0.05); gerald ||= st.target?.key === 'cart0'; }
  assert.ok(gerald, 'he went for it');
  assert.ok(c.mud <= 0.05, `he hosed it clean (mud ${c.mud.toFixed(2)})`);
  assert.ok(moved < 0.05, `it stayed parked while he hosed it (${moved.toFixed(2)} m)`);
  assert.ok(spotless.some(e => e.by === 'robot' && e.target === 'cart'), 'the Spotless is his');
  assert.equal(marked(crew), 0, 'the mark is gone');
});

test('on a crew: without Gerald a WayMow cart still rinses itself at the return at once', () => {
  const { crew, run } = wayCrew({ washer: 1, cart: 4 });
  const c = crew.carts[0];
  Object.assign(c, { x: SIM.STAND.x + 3.5, z: SIM.STAND.z + 1, mud: 1, load: 6 });
  run(0.2);
  assert.equal(c.mud, 0);
});

test('on a crew: a filthy harvesting WayMow cart drives home to Gerald; a clean one keeps harvesting', () => {
  const far = (up, mud) => {
    const { crew, run } = wayCrew(up);
    for (let i = 0; i < 30; i++) { const b = crew.addBall({ x: -25 + (i % 6), y: 0.06, z: -45 - Math.floor(i / 6), vx: 0, vy: 0, vz: 0, kind: 'range' }); b.rest = true; }
    const c = crew.carts[0]; Object.assign(c, { x: -10, z: -30, mud, load: 0 });
    const d0 = Math.hypot(c.x - SIM.STAND.x, c.z - SIM.STAND.z);
    run(6);
    return d0 - Math.hypot(c.x - SIM.STAND.x, c.z - SIM.STAND.z);
  };
  assert.ok(far({ washer: 1, robot: 1, cart: 4 }, CART_HOSE.HOME_AT + 0.05) > 5, 'filthy, with Gerald: home');
  assert.ok(far({ washer: 1, cart: 4 }, CART_HOSE.HOME_AT + 0.05) < 0, 'without Gerald it harvests on, muddy');
});


test('on a crew: crank beats spray, and a Rat spraying a thing has it', () => {
  const { crew, run, st, clean, p } = robotCrew();
  clean();
  crew.fixtures.sign = 0.9;
  p.wand = true; p.x = 14; p.z = 8;                       // a Rat at the sign, spraying
  const keep = () => { p.washAt = crew.now(); };
  for (let i = 0; i < 40; i++) { keep(); run(0.05); }
  assert.notEqual(st.target?.key, 'sign');
  crew.hopper.n = 20; crew.hopper.credit = 20;
  run(3);
  assert.equal(st.job, 'crank');
});

test('his Spotless lines name the thing in plain words, 8 words or fewer', () => {
  assert.equal(robotSpotless('mat3'), 'Gerald hosed mat 4. Spotless.');
  assert.equal(robotSpotless('cart1'), 'Gerald hosed a cart. Spotless.');
  assert.equal(robotSpotless('stand'), 'Gerald hosed the ball return. Spotless.');
  for (const t of ['mat12', 'cart', 'sign', 'stand']) assert.ok(words(robotSpotless(t)) <= 8);
});
