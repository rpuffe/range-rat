import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { perks, stepCart } from '../web/js/sim.js';
import { wordCount } from '../web/js/say.js';
import * as G from '../web/js/garagerules.js';
const { GARAGE } = G;

// ---- the pure rules ---------------------------------------------------------------
test('gas opens late at the Muni, always from the Club, and never for an electric crew', () => {
  assert.equal(G.gasOpen({ venue: 0, day: GARAGE.GAS_FROM_DAY - 1 }), false);
  assert.equal(G.gasOpen({ venue: 0, day: GARAGE.GAS_FROM_DAY }), true);
  assert.equal(G.gasOpen({ venue: 1, day: 1 }), true);
  assert.equal(G.gasOpen({ venue: 1, day: 9, electric: true }), false);
  assert.equal(G.repairOpen({ venue: 0, day: 9 }), false);   // repairs are level 2
  assert.equal(G.repairOpen({ venue: 1, day: 1 }), true);
  assert.equal(G.repairOpen({ venue: 1, day: 1, electric: true }), true);   // the electric shop keeps the repairs
  assert.equal(G.garageOpen({ venue: 0, day: 3 }), false);
  assert.equal(G.garageOpen({ venue: 0, day: 3, electric: true }), false);
});

test('recs #2: a full tank lasts about half a shift of normal driving (a third of one of steady driving); a stopped cart burns nothing', () => {
  const shift = 420;
  let f = 1;
  for (let t = 0; t < shift * 0.25; t += 0.25) f = G.burn(f, 0.25, 9, shift);
  assert.ok(f > 0.1, 'still gas after a quarter of a shift of steady driving');
  for (let t = 0; t < shift * 0.1; t += 0.25) f = G.burn(f, 0.25, 9, shift);
  assert.equal(f, 0, 'dry after 35 % of a shift of steady driving');
  // normal driving: the cart moves about 55 % of the time (fb2-carts). A full tank is gone at about half the shift.
  let g = 1, t = 0;
  for (; g > 0 && t < shift; t += 0.25) g = G.burn(g, 0.25, (t % 20) < 11 ? 9 : 0, shift);
  assert.ok(t > shift * 0.45 && t < shift * 0.65, `normal driving runs a full tank dry at ${(t / shift).toFixed(2)} of the shift`);
  assert.equal(G.burn(0.5, 10, 0.1, shift), 0.5);
});

test('a low tank slows the cart, an empty one stops (a can gets it going)', () => {
  assert.equal(G.fuelSpeed(1), 1);
  assert.equal(G.fuelSpeed(GARAGE.LOW), 1);
  assert.ok(G.fuelSpeed(GARAGE.LOW / 2) < 1 && G.fuelSpeed(GARAGE.LOW / 2) > GARAGE.LIMP);
  assert.equal(G.fuelSpeed(0), 0, 'fb2 carts: empty stops the cart');
  assert.ok(G.fuelSpeed(0.01) >= GARAGE.LIMP, 'it sputters until the last drop');
  assert.equal(G.fuelState(0), 'empty'); assert.equal(G.fuelState(0.1), 'low'); assert.equal(G.fuelState(0.9), 'ok');
  // electric (no gas flag) ignores fuel; a cart with no fuel field is full
  assert.equal(G.cartSpeedMul({ fuel: 0 }, { gas: false, repair: false }), 1);
  assert.equal(G.cartSpeedMul({}, { gas: true, repair: true }), 1);
  assert.equal(G.cartSpeedMul({ fuel: 0, wear: 1 }, { gas: true, repair: true }), 0);
  assert.equal(G.cartSpeedMul({ fuel: 0.01, wear: 1 }, { gas: true, repair: true }), G.fuelSpeed(0.01) * (1 - GARAGE.WEAR_SPEED));
});

test('the pump: flow is capped by elapsed time, the green doubles it, four Rats fill four times as fast', () => {
  assert.ok(Math.abs(G.gasFlow(1, 0, 1) - 1 / GARAGE.FILL_SECS) < 1e-9);
  assert.ok(Math.abs(G.gasFlow(1, 1, 1) - GARAGE.SWEET_X / GARAGE.FILL_SECS) < 1e-9);
  assert.ok(G.gasFlow(60, 60, 0.1) <= (GARAGE.GAS_SLACK + 0.1) * GARAGE.SWEET_X / GARAGE.FILL_SECS + 1e-9);   // a lying report is capped
  assert.equal(G.gasFlow(-5, 3, 1), 0);
  assert.equal(G.gasFlow(NaN, NaN, NaN), 0);
  assert.ok(G.perfectFill({ amt: 0.5, sweet: 0.4 }));
  assert.ok(!G.perfectFill({ amt: 0.5, sweet: 0.1 }));
  assert.ok(!G.perfectFill({ amt: 0.1, sweet: 0.1 }));   // topping off a nearly full tank is not a perfect fill
});

test('wear: crashes only count at speed, a run-over always, repairs clamp at zero', () => {
  assert.equal(G.addWear(0, 'crash', 2), 0);
  assert.equal(G.addWear(0, 'crash', 9), GARAGE.CRASH_WEAR);
  assert.equal(G.addWear(0.98, 'shove'), 1);
  assert.equal(G.addWear(0, 'runover'), GARAGE.RUNOVER_WEAR);
  assert.ok(G.wearSpeed(1) > 0.6);   // rattly, never broken
  assert.equal(G.repairTurn({ wear: 0.5 }, 0, 'bogus'), null);
  assert.equal(G.repairTurn({ wear: 0.5 }, 9, 'good'), null, 'no such spot');
  assert.equal(G.repairTurn({ wear: 0 }, 0, 'good'), null, 'a sound cart has no spots');
});

test('jobs: what a cart needs at the shop', () => {
  const w = { venue: 1, day: 1 };
  assert.deepEqual(G.jobsFor({ fuel: 1, wear: 0 }, w), { gas: false, fix: false });
  assert.deepEqual(G.jobsFor({ fuel: 0.4, wear: 0.3 }, w), { gas: true, fix: true });
  assert.deepEqual(G.jobsFor({ fuel: 0.4, wear: 0.3 }, { ...w, electric: true }), { gas: false, fix: true });
  assert.deepEqual(G.jobsFor({ fuel: 0.4, wear: 0.3 }, { venue: 0, day: 3 }), { gas: false, fix: false });
});

test('every centre line is 8 words or fewer', () => {
  for (const [k, s] of Object.entries(G.GARAGE_LINES)) assert.ok(wordCount(s) <= 8, k);
});

test('the driver\'s tank prompt: a dry cart says get out and fill a can (it cannot drive to the pump)', () => {
  // wave 3 run lane: a dry cart read "Low on gas · 0% · fill up at the shed pump" while the toast said fill a can
  assert.equal(G.tankPrompt(1, 'F'), null);
  assert.equal(G.tankPrompt(GARAGE.LOW, 'F'), null);
  assert.equal(G.tankPrompt(GARAGE.LOW - 0.05, 'F'), 'Low on gas · 20% · fill up at the shed pump');
  const dry = G.tankPrompt(0, 'LB');
  assert.match(dry, /LB out, fill a can/);
  assert.doesNotMatch(dry, /pump/);
  assert.ok(wordCount(dry) <= 8, dry);
  assert.equal(G.tankPrompt(0.001, 'F'), G.tankPrompt(0, 'F'), 'the stall threshold (stalled() / fuelState) is dry too');
});

test('perks: up.electric is the crew-wide flag', () => {
  assert.equal(perks({}).electric, false);
  assert.equal(perks({ electric: 1 }).electric, true);
});

// ---- the server --------------------------------------------------------------------
function makeCrew(save) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('GAR', save, { shiftSecs: 420, seed: 5, now: () => clock.t });
  for (const k of Object.keys(crew.fixtures)) crew.fixtures[k] = 0;
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; crew.tick(0.05); } };
  const p = crew.join('Ann'); crew.connect(p);
  crew.startShift(); for (const m of crew.mats) m.next = 1e9; crew.flush();
  return { crew, clock, run, p };
}
const act = (crew, p, ...a) => crew.input(p, { a });
function driveTo(crew, p, run, x, z, step = 2) {
  for (let i = 0; i < 400; i++) {
    const c = crew.cart, d = Math.hypot(x - c.x, z - c.z);
    if (d < 0.05) return;
    const k = Math.min(1, step / d);
    run(0.25);
    crew.input(p, { cart: { x: c.x + (x - c.x) * k, z: c.z + (z - c.z) * k, yaw: c.yaw } });
  }
}

test('the Muni, early: no gas, no repairs, no garage in the snapshot', () => {
  const { crew, p } = makeCrew({ up: { cart: 1 }, day: 3 });
  assert.equal(crew.snapshot().garage.open, false);
  p.x = crew.cart.x; p.z = crew.cart.z; act(crew, p, { t: 'board' });
  assert.equal(crew.cart.fuel ?? 1, 1);
});

test('the Club: driving burns gas, the pump fills it, a perfect fill turbos the cart', () => {
  const { crew, p, run } = makeCrew({ up: { cart: 1 }, venue: 1, day: 8, venueDay: 1 });
  assert.equal(crew.snapshot().garage.gas, true);
  p.x = crew.cart.x; p.z = crew.cart.z; act(crew, p, { t: 'board' });
  driveTo(crew, p, run, 20, 10);
  assert.ok(crew.cart.fuel < 1, 'driving burned gas');
  crew.cart.fuel = 0.3; const burned = 0.3;
  // not at the pump yet: refused
  assert.equal(crew.gasInput(p, { cart: 0, secs: 1, sweet: 1 }), false);
  driveTo(crew, p, run, GARAGE.AT.x + 1, GARAGE.AT.z + 3);
  run(0.5);
  assert.equal(crew.gasInput(p, { cart: 0, secs: 0.5, sweet: 0.5 }), true);
  assert.ok(crew.cart.fuel > burned);
  // a lying report is capped
  const before = crew.cart.fuel; run(0.25);
  crew.gasInput(p, { cart: 0, secs: 99, sweet: 99 });
  assert.ok(crew.cart.fuel - before <= GARAGE.GAS_MAX_SECS * GARAGE.SWEET_X / GARAGE.FILL_SECS + 1e-9);
  // pump to full: it clicks off and the event says whether it was perfect
  let boost = crew.cart.boostT;
  for (let i = 0; i < 40 && crew.cart.fuel < 1; i++) { run(1); crew.gasInput(p, { cart: 0, secs: 1, sweet: 1 }); }
  boost = Math.max(boost, crew.cart.boostT);
  assert.equal(crew.cart.fuel, 1);
  assert.ok(boost >= GARAGE.PERFECT_BOOST - 1, 'a perfect fill turbos the cart');
});

test('an empty tank stops the cart dead; a pour gets it going', () => {
  const dash = fuel => {
    const { crew, p, run } = makeCrew({ up: { cart: 1 }, venue: 1, day: 8, venueDay: 1 });
    p.x = crew.cart.x; p.z = crew.cart.z; act(crew, p, { t: 'board' });
    crew.cart.fuel = fuel;
    const x0 = crew.cart.x;
    for (let i = 0; i < 8; i++) { run(0.25); crew.input(p, { cart: { x: crew.cart.x - 8, z: crew.cart.z, yaw: crew.cart.yaw } }); crew.cart.fuel = fuel; }
    return x0 - crew.cart.x;
  };
  const full = dash(1), empty = dash(0), poured = dash(G.pour(0));
  assert.ok(full > 8, 'a full tank drives (' + full.toFixed(1) + ' m)');
  assert.ok(empty < 0.01, 'an empty cart does not move (' + empty.toFixed(2) + ' m)');
  assert.ok(poured > 8, 'a pour gets it going again');
});

test('electric carts burn no gas and refuse the pump; the shop still repairs', () => {
  const { crew, p, run } = makeCrew({ up: { cart: 1, electric: 1 }, venue: 1, day: 8, venueDay: 1 });
  const snap = crew.snapshot();
  assert.equal(snap.garage.gas, false); assert.equal(snap.garage.repair, true); assert.equal(snap.garage.electric, true);
  p.x = crew.cart.x; p.z = crew.cart.z; act(crew, p, { t: 'board' });
  driveTo(crew, p, run, 20, 10);
  assert.equal(crew.cart.fuel ?? 1, 1);
  driveTo(crew, p, run, GARAGE.AT.x + 1, GARAGE.AT.z + 3);
  crew.cart.fuel = 0.3;
  assert.equal(crew.gasInput(p, { cart: 0, secs: 1, sweet: 0 }), false);
});

// Wave 3 run lane: drive the cart the way the client does (sim.js stepCart, which bounces off and never enters a blocked
// cell) and report its pose ten times a second. Ramming the pond at speed used to leave the cart like new.
function ramWithClientModel(crew, p, run, tx, tz, secs) {
  const c = crew.cart, P = { x: c.x, z: c.z, yaw: Math.atan2(-(tx - c.x), -(tz - c.z)), v: 0 };
  for (let i = 0; i < secs * 20; i++) {
    stepCart(P, 1, 0, 0.05, crew.perks.cartSpeed, crew.world());
    if (i % 2) crew.input(p, { cart: { x: P.x, z: P.z, yaw: P.yaw } });
    run(0.05);
  }
  return P;
}
test('crashes: a real driver ramming the pond dents the cart once per hit; braking hard in the open does not', () => {
  assert.equal(G.bounced(GARAGE.CRASH_SPEED + 2, 0.2, true), true);
  assert.equal(G.bounced(GARAGE.CRASH_SPEED - 0.5, 0, true), false, 'too slow');
  assert.equal(G.bounced(GARAGE.CRASH_SPEED + 2, 0.2, false), false, 'nothing ahead: just braking');
  assert.equal(G.bounced(8, 6, true), false, 'still moving');
  const { crew, p, run } = makeCrew({ up: { cart: 1 }, venue: 1, day: 8, venueDay: 1 });
  p.x = crew.cart.x; p.z = crew.cart.z; act(crew, p, { t: 'board' });
  const seen = []; const flush = crew.flush.bind(crew); crew.flush = (...a) => { seen.push(...crew.events); return flush(...a); };
  ramWithClientModel(crew, p, run, -12, -78, 25);   // from the cart park, straight at the pond (no duck kit: it blocks)
  assert.equal(crew.cart.wear, GARAGE.CRASH_WEAR, 'one hit, one dent: pushing on against the shore is not more crashes');
  assert.equal(seen.filter(e => e.t === 'crash').length + crew.events.filter(e => e.t === 'crash').length, 1);
  // open field: full speed, then the brakes
  const fresh = makeCrew({ up: { cart: 1 }, venue: 1, day: 8, venueDay: 1 });
  fresh.p.x = fresh.crew.cart.x; fresh.p.z = fresh.crew.cart.z; act(fresh.crew, fresh.p, { t: 'board' });
  const P = ramWithClientModel(fresh.crew, fresh.p, fresh.run, 20, -40, 4);
  for (let i = 0; i < 40; i++) { stepCart(P, -1, 0, 0.05, fresh.crew.perks.cartSpeed, fresh.crew.world()); if (i % 2) fresh.crew.input(fresh.p, { cart: { x: P.x, z: P.z, yaw: P.yaw } }); fresh.run(0.05); }
  assert.equal(fresh.crew.cart.wear ?? 0, 0);
});

test('repairs: crashes and run-overs wear the cart, the wrench clears it, rate-limited', () => {
  const { crew, p, run } = makeCrew({ up: { cart: 1 }, venue: 1, day: 8, venueDay: 1 });
  p.x = crew.cart.x; p.z = crew.cart.z; act(crew, p, { t: 'board' });
  crew.wearCart(crew.cart, 'runover');
  assert.equal(crew.cart.wear, GARAGE.RUNOVER_WEAR);
  assert.equal(crew.snapshot().carts[0].wear, GARAGE.RUNOVER_WEAR);
  crew.cart.wear = 0.3;
  driveTo(crew, p, run, GARAGE.AT.x + 1, GARAGE.AT.z + 3);
  run(1);
  assert.equal(crew.fixInput(p, { cart: 0, spot: 0, q: 'good' }), true);
  assert.ok(Math.abs(crew.cart.wear - 0.3 * (1 - 1 / 6)) < 1e-3, 'two spots, three steps each: one step is a sixth');
  assert.deepEqual(crew.snapshot().carts[0].rep.prog, [1, 0], 'the job rides on the snapshot');
  assert.equal(crew.fixInput(p, { cart: 0, spot: 0, q: 'good' }), false, 'rate limited');
  run(0.5);
  assert.equal(crew.fixInput(p, { cart: 0, spot: 0, q: 'nonsense' }), false);
  assert.equal(crew.fixInput(p, { cart: 0, q: 'good' }), false, 'no spot');
  for (let i = 0; i < 20 && crew.cart.wear > 0; i++) { run(0.5); crew.fixInput(p, { cart: 0, spot: G.spotDone(crew.cart.rep, 0) ? 1 : 0, q: 'good' }); }
  assert.equal(crew.cart.wear, 0);
  assert.ok(crew.events.some(e => e.t === 'fixed'));
});

// Wave 3 run lane (scripts/flows.mjs dent): the garage card's own float sum once said LIKE NEW (the card shut) while the
// server stored 0.02 (still DENTED). fb4 games: the card and the server both count with repairTurn, for every wear, every
// mix of clean and sloppy steps and any spot order; LIKE NEW (0) comes exactly when the last spot is done.
test('the garage card and the server agree on every step, and on the one that makes a cart LIKE NEW', async () => {
  const { crew, p, run, clock } = makeCrew({ up: { cart: 1 }, venue: 1, day: 8, venueDay: 1 });
  p.x = crew.cart.x; p.z = crew.cart.z; act(crew, p, { t: 'board' });
  driveTo(crew, p, run, GARAGE.AT.x + 1, GARAGE.AT.z + 3);
  const seqs = [['ok'], ['good'], ['ok', 'good'], ['good', 'ok', 'ok']];
  for (let w100 = 2; w100 <= 100; w100++) for (const seq of seqs) {
    crew.cart.wear = w100 / 100; crew.cart.rep = null;
    let card = { wear: crew.cart.wear };
    for (let i = 0; i < 80 && card.wear > 0; i++) {
      const q = seq[i % seq.length], job = G.jobFor(card), spot = job.prog.findIndex((_, k) => !G.spotDone(job, k));
      clock.t += (GARAGE.FIX_GAP + 0.05) * 1000; assert.equal(crew.fixInput(p, { cart: 0, spot, q }), true);   // the clock only: the shift never runs out
      const r = G.repairTurn(card, spot, q); card = { wear: r.wear, rep: r.job };   // what garage.js shows
      assert.equal(card.wear, crew.cart.wear, `wear ${w100 / 100}, ${seq}: step ${i + 1}`);
      assert.equal(card.wear === 0, G.jobDone(r.job), 'LIKE NEW exactly when every spot is done');
      if (card.wear > 0) assert.ok(card.wear >= GARAGE.WEAR_MIN, 'DENTED until then');
    }
    assert.equal(crew.cart.wear, 0);
  }
  const src = (await import('node:fs')).readFileSync(new URL('../web/js/garage.js', import.meta.url), 'utf8');
  assert.match(src, /repairTurn\(/, 'the card counts with the shared rule');
});

test('repair jobs: one spot per quarter of wear, a mix of kinds, two Rats share one job', () => {
  assert.deepEqual([0, 0.01, 0.02, 0.25, 0.26, 0.5, 0.75, 1].map(G.spotCount), [0, 0, 1, 1, 2, 2, 3, 4]);
  assert.deepEqual(new Set(G.spotKinds(1)), new Set(G.SPOT_KINDS), 'a beat-up cart has a dent, a bolt and a tire');
  for (let w = 2; w <= 100; w++) assert.deepEqual(G.spotKinds(w / 100), G.spotKinds(w / 100), 'the same every time');
  // a step drops the wear a little: never to LIKE NEW early
  const r = G.repairTurn({ wear: 1 }, 2, 'good');
  assert.ok(r.wear < 1 && r.wear > 0.9); assert.deepEqual(r.job.prog, [0, 0, 1, 0]);
  // a crash since: the job no longer matches the cart and starts again
  assert.deepEqual(G.jobFor({ wear: 0.6, rep: r.job }).prog, [0, 0, 0]);
  assert.equal(G.jobFor({ wear: r.wear, rep: r.job }), r.job);
  // two Rats on the server, each on a spot, alternating
  const { crew, run } = makeCrew({ up: { cart: 1 }, venue: 1, day: 8, venueDay: 1 });
  const b = crew.join('Bea'); crew.connect(b);
  const ann = [...crew.players.values()][0];
  crew.cart.x = GARAGE.AT.x + 1; crew.cart.z = GARAGE.AT.z + 3; crew.cart.wear = 0.5;
  for (const r of [ann, b]) { r.x = GARAGE.AT.x; r.z = GARAGE.AT.z - 1; }
  run(0.2);
  for (let i = 0; i < 3; i++) { run(0.35); assert.equal(crew.fixInput(ann, { cart: 0, spot: 0, q: 'good' }), true); assert.equal(crew.fixInput(b, { cart: 0, spot: 1, q: 'good' }), true); }
  assert.equal(crew.cart.wear, 0, 'two Rats, three steps each: fixed');
  assert.ok(crew.events.some(e => e.t === 'fixed'));
});

test('the Muni never wears carts', () => {
  const { crew, p } = makeCrew({ up: { cart: 1 }, day: 7 });
  p.x = crew.cart.x; p.z = crew.cart.z; act(crew, p, { t: 'board' });
  crew.wearCart(crew.cart, 'shove');
  assert.equal(crew.cart.wear ?? 0, 0);
});

test('a new shift tops the tank up to the morning minimum, no further', () => {
  const { crew } = makeCrew({ up: { cart: 1 }, venue: 1, day: 8, venueDay: 1 });
  crew.cart.fuel = 0.1;
  crew.phase = 'report'; crew.startShift();
  assert.equal(crew.cart.fuel, GARAGE.MORNING_MIN);
  crew.cart.fuel = 0.9; crew.phase = 'report'; crew.startShift();
  assert.equal(crew.cart.fuel, 0.9, 'a fuller tank carries over');
});

// ---- fb2 carts: the gas can, once-a-day gas, the on-cart buckets ---------------------------------
test('recs #2: a full tank is about a third of a shift of steady driving (half a day of normal driving), and the buckets are coarse', () => {
  assert.ok(GARAGE.BURN_SHIFT >= 0.25 && GARAGE.BURN_SHIFT <= 0.35, 'owner: the pump and the gas can come into play');
  assert.ok(GARAGE.MORNING_MIN >= 0.5 && GARAGE.MORNING_MIN < 1, 'a morning never starts on fumes, nor always full');
  assert.equal(G.morningFuel(0.1), GARAGE.MORNING_MIN); assert.equal(G.morningFuel(0.95), 0.95); assert.equal(G.morningFuel(undefined), 1);
  assert.deepEqual([0, 0.1, 0.4, 0.7, 1].map(G.fuelBucket), [0, 1, 2, 3, 4]);
  assert.deepEqual([0, 0.1, 0.3, 0.5, 0.9].map(G.wearBucket), [0, 1, 2, 3, 4]);
  assert.equal(G.stalled({ fuel: 0 }, { venue: 1 }), true);
  assert.equal(G.stalled({ fuel: 0 }, { venue: 1, electric: true }), false, 'electric carts never stall');
  assert.equal(G.stalled({}, { venue: 1 }), false);
});

test('the gas can: fill it at the pump while a cart is dry, carry it, pour it, drive on', () => {
  const { crew, p, run } = makeCrew({ up: { cart: 1 }, venue: 1, day: 8, venueDay: 1 });
  const c = crew.cart;
  // no dry cart: the pump offers no can
  p.x = GARAGE.AT.x; p.z = GARAGE.AT.z - 1; run(0.5);
  assert.equal(crew.canInput(p, { secs: 1, sweet: 0 }), false);
  c.fuel = 0; c.x = 20; c.z = 4;
  run(0.5);
  assert.equal(crew.canInput(p, { secs: 0.4, sweet: 0 }), true, 'a dry cart: the can is on offer');
  for (let i = 0; i < 20 && !p.can; i++) { run(0.5); crew.canInput(p, { secs: 0.5, sweet: 0.5 }); }
  assert.equal(p.can, true);
  assert.ok(crew.events.some(e => e.t === 'canned'));
  assert.equal(crew.snapshot().players[0].can, 1);
  // too far to pour
  assert.equal(crew.pourInput(p), false);
  p.x = c.x + 1; p.z = c.z;
  assert.equal(crew.pourInput(p), true);
  assert.equal(p.can, false);
  assert.equal(c.fuel, GARAGE.POUR);
  assert.equal(crew.pourInput(p), false, 'the can is empty now');
  // and the cart goes: a dry one did not
  c.fuel = 0; const x0 = c.x; p.x = c.x; p.z = c.z; act(crew, p, { t: 'board' });
  run(0.25); crew.input(p, { cart: { x: c.x - 6, z: c.z, yaw: c.yaw } });
  assert.equal(c.x, x0, 'out of gas: it does not move');
});

test('a Rat cannot fill a second can or fill one from the cart', () => {
  const { crew, p, run } = makeCrew({ up: { cart: 1 }, venue: 1, day: 8, venueDay: 1 });
  crew.cart.fuel = 0; crew.cart.x = 20; crew.cart.z = 4;
  p.x = GARAGE.AT.x; p.z = GARAGE.AT.z - 1; p.can = true; run(0.5);
  assert.equal(crew.canInput(p, { secs: 1, sweet: 1 }), false);
});

test('electric crews have no cans and never stall', () => {
  const { crew, p, run } = makeCrew({ up: { cart: 1, electric: 1 }, venue: 1, day: 8, venueDay: 1 });
  crew.cart.fuel = 0; p.x = GARAGE.AT.x; p.z = GARAGE.AT.z - 1; run(0.5);
  assert.equal(crew.canInput(p, { secs: 1, sweet: 1 }), false);
  assert.equal(G.stalled(crew.cart, crew.garageWorld()), false);
});

test('fixing a cart makes it shiny: the mud goes too', () => {
  const { crew, p, run } = makeCrew({ up: { cart: 1 }, venue: 1, day: 8, venueDay: 1 });
  p.x = crew.cart.x; p.z = crew.cart.z; act(crew, p, { t: 'board' });
  crew.cart.wear = 0.05; crew.cart.mud = 0.8;
  driveTo(crew, p, run, GARAGE.AT.x + 1, GARAGE.AT.z + 3);
  for (let i = 0; i < 10 && crew.cart.wear > 0; i++) { run(0.5); crew.fixInput(p, { cart: 0, spot: 0, q: 'good' }); }
  assert.equal(crew.cart.wear, 0); assert.equal(crew.cart.mud, 0);
});

// Cart care (cartcare.js): the shop opens for the driver still in the seat, so the server must take the reports from there.
test('the driver, seated in a cart stopped in the service spot, runs the repair and the pump; a driver elsewhere cannot', async () => {
  const { DRIVEUP, inSpot } = await import('../web/js/cartcare.js');
  const { crew, p, run } = makeCrew({ up: { cart: 1 }, venue: 1, day: 8, venueDay: 1 });
  p.x = crew.cart.x; p.z = crew.cart.z; act(crew, p, { t: 'board' });
  driveTo(crew, p, run, GARAGE.AT.x, GARAGE.AT.z - 25);
  crew.cart.wear = 0.3; crew.cart.fuel = 0.3;
  assert.equal(crew.fixInput(p, { cart: 0, spot: 0, q: 'good' }), false, 'out in the field: no repair');
  assert.equal(crew.gasInput(p, { cart: 0, secs: 0.5, sweet: 0.5 }), false, 'out in the field: no pump');
  driveTo(crew, p, run, GARAGE.AT.x - DRIVEUP.R + 0.5, GARAGE.AT.z - 0.5);
  run(0.5);
  assert.ok(inSpot(crew.cart.x, crew.cart.z) && crew.driving(p), 'stopped in the spot, still in the seat');
  assert.equal(G.atPump(p), false, 'and not within a walker\'s reach of the pump: it is the seat that counts');
  const fuel = crew.cart.fuel;
  assert.equal(crew.gasInput(p, { cart: 0, secs: 0.5, sweet: 0.5 }), true);
  assert.ok(crew.cart.fuel > fuel);
  assert.equal(crew.fixInput(p, { cart: 0, spot: 0, q: 'good' }), true);
  for (let i = 0; i < 20 && crew.cart.wear > 0; i++) { run(0.5); crew.fixInput(p, { cart: 0, spot: G.spotDone(crew.cart.rep, 0) ? 1 : 0, q: 'good' }); }
  assert.equal(crew.cart.wear, 0, 'repaired from the seat');
  assert.equal(crew.driving(p), true, 'and still in it');
});

// Owner feedback: the cart sprints (sim.js CART.SPRINT). The server must not rubber-band a sprinting driver.
test('the server keeps up with a sprinting driver', async () => {
  const { CART } = await import('../web/js/sim.js');
  const { crew, p, run } = makeCrew({ up: { cart: 1 }, day: 3 });
  p.x = crew.cart.x; p.z = crew.cart.z; act(crew, p, { t: 'board' });
  const c = crew.cart, P = { x: c.x, z: c.z, yaw: Math.PI / 2, v: crew.perks.cartSpeed }, vmax = crew.perks.cartSpeed * CART.SPRINT;   // west, down the open yard
  for (let i = 0; i < CART.SPRINT_SECS * 20; i++) {
    stepCart(P, 1, 0, 0.05, vmax, crew.world(), CART.SPRINT_ACCEL);
    if (i % 2) crew.input(p, { cart: { x: P.x, z: P.z, yaw: P.yaw } });
    run(0.05);
  }
  assert.ok(Math.abs(c.x - P.x) < 1.5 && Math.abs(c.z - P.z) < 0.5, `the server's cart is ${Math.hypot(c.x - P.x, c.z - P.z).toFixed(2)} m behind`);
  assert.ok(Math.hypot(P.x - CART.PARK.x, P.z - CART.PARK.z) > crew.perks.cartSpeed * CART.SPRINT_SECS * 1.2, 'and it went further than top speed allows');
});
