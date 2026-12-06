// Fun council, round 2 (design/council-round2.md): promotion and the venue ladder, Ready Up,
// the ball washer, gear grime, the New Hire Kit, the Corporate PA, the ledger and awards,
// crew records, the Last Bucket and endless mode, the CCTV mark, and the round-2 fixes.
import { test } from 'node:test';
import { ENDCARD_AT, ENDCARD_HOLD } from '../web/js/dayend.js';   // round 14 6.7
import { GIANT } from '../web/js/giantrules.js';   // fb4-finale: one giant per Rat
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { ARRIVE } from '../web/js/story.js';   // fb4 story: the arrival briefing holds the reveal's clock
import { SIM, CART, WASH, FRIES, POND, VENUES, VENUE_RULES, ONE_YEAR, BALLS_OUTSTANDING, WASHER, WASHER_HANDLES,
  atHandle, gearGrimeFactor, venueQuotaF, nextPrice, perks, priceScale, upkeepCeiling } from '../web/js/sim.js';

// A crew on a fake clock. `run(secs)` steps 20 ticks a second.
function makeCrew(save = null, shiftSecs = 600, seed = 11) {
  if (save?.venue === 1 && save.venueDay == null) save = { ...save, venueDay: 3 };   // round 11 (clubdays.js): a Club crew past the stagger unless a test says otherwise
  if (save?.venue === 1 && save.mowe == null) save = { ...save, mowe: { tame: true } };   // council round 11 #1: ...and past MOW-E's fight (a boss day slips Gary)
  const clock = { t: 1_000_000 };
  const crew = new Crew('RND2', save, { shiftSecs, seed, now: () => clock.t });
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; crew.tick(0.05); } };
  return { crew, clock, run };
}
const setMud = (crew, v) => { for (const k of Object.keys(crew.fixtures)) crew.fixtures[k] = v; };
// Start a shift with no customers and a spotless range (Curb 1), so BV is exact.
function openShift(crew, mud = 0) {
  crew.startShift();
  for (const m of crew.mats) m.next = 1e9;
  setMud(crew, mud);
  crew.flush();
}
function addPlayer(crew, name, x = 20, z = 5) {
  const p = crew.join(name);
  crew.connect(p);
  p.x = x; p.z = z;
  return p;
}
const act = (crew, p, ...a) => crew.input(p, { a });
const events = crew => crew.flush().ev;
const restingBall = (crew, x, z, kind) => {
  const b = crew.addBall({ x, y: SIM.BALL_R, z, vx: 0, vy: 0, vz: 0, kind });
  b.rest = true;
  return b;
};
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const STAND = SIM.STAND;
const ST = WASH.STATION;

// A crew at the report screen (day-1 shift, so there is no quota to disturb stamps), names online.
function atReport(save = {}, names = ['A'], shiftSecs = 5) {
  const m = makeCrew({ day: 1, ...save }, shiftSecs);
  const ps = names.map((n, i) => addPlayer(m.crew, n, 20 + i, 5));
  openShift(m.crew);
  m.run(shiftSecs + 1);
  assert.equal(m.crew.phase, 'report');
  m.crew.flush();
  return { ...m, ps };
}

// ---- constants the round-2 rules lean on -------------------------------------------------

test('Hustle is unchanged: +0.25 a ping, capped at x2', () => {
  assert.equal(CART.MULT_STEP, 0.25);
  assert.equal(CART.MAX_MULT, 2);
});

// Owner playtest 3 §1.4 (the one price): the clean kit's 25% is in the Rate, so clean gear is x1 and grime takes off 20%.
test('gearGrimeFactor: 1 - 0.2 x grime/3, clamped to 0..3', () => {
  near(gearGrimeFactor(0), 1);
  near(gearGrimeFactor(1), 1 - 0.2 / 3);
  near(gearGrimeFactor(2), 1 - 0.4 / 3);
  near(gearGrimeFactor(3), 0.8);
  near(gearGrimeFactor(9), 0.8, 1e-9, 'more than three layers is still three');
  assert.equal(gearGrimeFactor(-4), 1, 'negative is clean');
  assert.equal(gearGrimeFactor(undefined), 1, 'no grime recorded is clean');
});

test('perks: the washer tiers, turbo and covered bays', () => {
  assert.deepEqual([0, 1, 2, 3].map(w => perks({ washer: w }).washAuto), [0, 0, 1, 5]);
  assert.deepEqual([0, 1, 2, 3].map(w => perks({ washer: w }).price), [1, 2, 3, 3], 'the industrial tier adds throughput, not Rate');
  assert.deepEqual([0, 1, 2, 3].map(w => perks({ washer: w }).washer), [0, 1, 2, 3]);
  // Owner playtest 3 §5.1: the turbo is the wand row's tier 2; amenities are covered bays only.
  assert.equal(perks({}).washRate, 1);
  assert.equal(perks({ wand: 2 }).washRate, 2);
  assert.equal(perks({}).covered, false);
  assert.equal(perks({ amen: 1 }).covered, true);
});

test('venue-gated shop rows: Club amenities and the industrial washer open at venue 1', () => {
  assert.equal(nextPrice('amen', {}, 1, 0, 0), null, 'not at the Muni');
  assert.equal(nextPrice('amen', {}, 1, 0, 1), 8000);
  assert.equal(nextPrice('amen', { amen: 1 }, 1, 0, 1), null, 'maxed');
  assert.equal(nextPrice('amen', {}, 4, 0, 1), Math.round(8000 * priceScale(4)), 'a crew price');
  assert.equal(nextPrice('washer', { washer: 2 }, 1, 0, 0), null, 'the industrial wash is hidden at the Muni');
  assert.equal(nextPrice('washer', { washer: 2 }, 1, 0, 1), 6000);
  assert.equal(nextPrice('washer', { washer: 1 }, 1, 0, 0), 160, 'the electric tier is still a Muni purchase');
});

test('buying: amenities and the industrial wash are refused at the Muni, bought at the Club', () => {
  const muni = makeCrew({ up: { washer: 2 } }).crew;
  muni.cash = 100000;
  const a = addPlayer(muni, 'A');
  act(muni, a, { t: 'buy', id: 'amen' }, { t: 'buy', id: 'washer' });
  assert.equal(muni.up.amen, undefined);
  assert.equal(muni.up.washer, 2);
  assert.equal(muni.cash, 100000);

  const club = makeCrew({ venue: 1, up: { washer: 2 } }).crew;
  club.cash = 100000;
  const b = addPlayer(club, 'B');
  act(club, b, { t: 'buy', id: 'amen' }, { t: 'buy', id: 'amen' }, { t: 'buy', id: 'washer' });
  assert.equal(club.up.amen, 1, 'one tier');
  assert.equal(club.up.washer, 3);
  assert.equal(club.cash, 100000 - 8000 - 6000);
  assert.equal(club.perks.covered, true);
  assert.equal(club.perks.washAuto, 5);
});

// ---- promotion -----------------------------------------------------------------------

test('promoInfo: the fee scales with the online crew, stamps and ready', () => {
  const { crew } = atReport({ stamps: 3, cash: 10000 }, ['A', 'B', 'C', 'D']);
  // Council round 10 #1: a v4 save with 3 stamps is grandfathered (the card done but the live fee).
  assert.deepEqual(crew.promoInfo(), { next: 'Range Club', fee: 5500, reviews: 3, done: 5, of: 5, ready: true, signed: [] });
  addPlayer(crew, 'E').online = 0;
  assert.equal(crew.promoInfo().fee, 5500, 'an offline Rat does not raise the price');
  assert.equal(crew.snapshot().promo.fee, 5500);
  crew.cash = 5499;
  assert.equal(crew.promoInfo().ready, false, 'short of the fee');
  crew.cash = 10000; crew.goals.done = crew.goals.done.filter(id => id !== 'huddle');
  assert.equal(crew.promoInfo().ready, false, 'a goal still open');
  assert.equal(crew.promoInfo().done, 4);

  const solo = atReport({ stamps: 3, cash: 10000 }).crew;
  assert.equal(solo.promoInfo().fee, 2500, 'solo pays the catalogue fee');
  assert.equal(solo.promoInfo().next, VENUE_RULES[1].name);
});

test('promoInfo is null at the Orbital Range and in endless mode', () => {
  assert.equal(makeCrew({ venue: 5 }).crew.promoInfo(), null);
  assert.equal(makeCrew({ venue: 5, endless: true }).crew.promoInfo(), null);
  assert.equal(makeCrew({ venue: 5 }).crew.snapshot().promo, null);
  assert.ok(makeCrew({ venue: 4 }).crew.promoInfo(), 'there is still the Orbital Range to go');
});

test('sign works only in the report phase, and only when the crew is ready', () => {
  const m = makeCrew({ day: 1, stamps: 3, cash: 10000 }, 600);
  const a = addPlayer(m.crew, 'A');
  openShift(m.crew);
  assert.equal(m.crew.sign(a, true), false, 'mid-shift');
  act(m.crew, a, { t: 'sign', on: true });
  assert.equal(m.crew.venue, 0);
  assert.deepEqual(m.crew.promoInfo().signed, []);

  const r = atReport({ stamps: 2, cash: 10000 });
  assert.equal(r.crew.sign(r.ps[0], true), false, 'two stamps is not enough');
  const r2 = atReport({ stamps: 3, cash: 100 });
  assert.equal(r2.crew.sign(r2.ps[0], true), false, 'nor is a short wallet');
  assert.equal(r2.crew.venue, 0);
  assert.equal(r2.crew.cash, 100);
});

test('every online Rat must sign; unsigning withdraws; an offline Rat does not block', () => {
  const { crew, ps: [a, b, c] } = atReport({ stamps: 3, cash: 10000 }, ['A', 'B', 'C']);
  const off = crew.join('Ghost');          // joined, never connected
  assert.equal(off.online, 0);

  act(crew, a, { t: 'sign', on: true });
  let ev = events(crew).find(e => e.t === 'sign');
  assert.deepEqual({ by: ev.by, on: ev.on, n: ev.n, of: ev.of }, { by: a.id, on: true, n: 1, of: 3 });
  assert.deepEqual(crew.promoInfo().signed, [a.id]);
  assert.equal(crew.snapshot().players.find(p => p.id === a.id).signed, true);
  assert.equal(crew.snapshot().players.find(p => p.id === b.id).signed, false);

  act(crew, b, { t: 'sign', on: true });
  act(crew, a, { t: 'sign', on: false });
  assert.deepEqual(crew.promoInfo().signed, [b.id], 'A unsigned');
  assert.equal(crew.venue, 0);
  act(crew, a, { t: 'sign', on: true });
  assert.equal(crew.venue, 0, 'C has not signed');
  act(crew, c, { t: 'sign', on: true });
  assert.equal(crew.venue, 1, 'all three online Rats signed: the ghost did not matter');
  assert.deepEqual([...crew.signed], [], 'signatures are spent');
});

test('a Rat who drops offline after signing does not block the others', () => {
  const { crew, ps: [a, b] } = atReport({ stamps: 3, cash: 10000 }, ['A', 'B']);
  act(crew, b, { t: 'sign', on: true });
  crew.disconnect(b);
  assert.equal(crew.venue, 0);
  act(crew, a, { t: 'sign', on: true });
  assert.equal(crew.venue, 1, 'solo online now');
});

test('promote(): fee, stamps, venue, write-off, reveal flag, shed, event, save', () => {
  const { crew, ps: [a] } = atReport({ stamps: 3, cash: 3000 });
  assert.equal(crew.outstanding, BALLS_OUTSTANDING);
  crew.flush();
  assert.equal(crew.promote(), true);
  assert.equal(crew.cash, 500, 'minus the $2,500 fee');
  assert.equal(crew.stamps, 0);
  assert.equal(crew.totals.reviews, 3, 'lifetime good days are kept (round 10: reviews)');
  assert.equal(crew.goals, null, 'the Club card prints on its first morning');
  assert.equal(crew.venue, 1);
  assert.equal(crew.venueDay, 0);
  assert.equal(crew.outstanding, BALLS_OUTSTANDING - 1_200_000_000, 'the Club writes off 1.2 billion');
  assert.equal(crew.pendingReveal, 1);
  assert.equal(crew.up.shed, 1, 'the members expect fries: the shed is granted');
  assert.equal(crew.perks.shed, 1);
  assert.equal(crew.title(), VENUE_RULES[1].title);
  const ev = events(crew).find(e => e.t === 'promoted');
  assert.ok(ev);
  assert.equal(ev.venue, 1); assert.equal(ev.fee, 2500); assert.equal(ev.writeOff, 1_200_000_000);

  const save = JSON.parse(JSON.stringify(crew.toSave()));
  assert.equal(save.venue, 1);
  assert.equal(save.pendingReveal, 1);
  assert.equal(save.outstanding, BALLS_OUTSTANDING - 1_200_000_000);
  assert.equal(save.totals.reviews, 3);
  assert.equal(save.up.shed, 1);
  assert.equal(a.name, 'A');
});

test('promote() keeps a better shed, refuses when not ready, and does nothing twice', () => {
  const { crew } = atReport({ stamps: 3, cash: 9000, up: { shed: 3 } });
  assert.equal(crew.promote(), true);
  assert.equal(crew.up.shed, 3, 'a conveyor stays a conveyor');
  assert.equal(crew.promote(), false, 'stamps are spent');
  assert.equal(crew.venue, 1);
  const poor = atReport({ stamps: 3, cash: 10 }).crew;
  assert.equal(poor.promote(), false);
  assert.equal(poor.venue, 0);
  assert.equal(poor.stamps, 3);
});

test('write-offs: each venue takes its bite, never below one year, and Orbital sets 1958 exactly', () => {
  const expect = [[0, 1_200_000_000], [1, 1_500_000_000], [2, 800_000_000], [3, 712_000_000]];
  for (const [venue, off] of expect) {
    const { crew } = atReport({ venue, stamps: 3, cash: 1e9, outstanding: 4_000_000_000 });
    assert.equal(crew.promote(), true, 'venue ' + venue);
    assert.equal(crew.outstanding, 4_000_000_000 - off, 'venue ' + venue);
  }
  const small = atReport({ stamps: 3, cash: 1e9, outstanding: 1000 }).crew;
  small.promote();
  assert.equal(small.outstanding, ONE_YEAR + 1, 'a write-off bigger than what is left stops just above the Orbital floor');
  const orbit = atReport({ venue: 4, stamps: 3, cash: 1e9, outstanding: 123_456_789 }).crew;
  assert.equal(orbit.promote(), true);
  assert.equal(orbit.venue, 5);
  assert.equal(orbit.outstanding, ONE_YEAR, 'whatever was left, 1,958 remain');
  assert.equal(ONE_YEAR, 1958);
});

// fb4 story: the reveal's hold now also covers the arrival briefing (its flyover): the clock waits for every Rat's
// { t: 'arrived' } (ARRIVE.CAP s at most), and never runs before the reveal's own 6 s are out.
test('the morning after: reveal + the venue PA line, and the clock is held for 6 s and the arrival briefing', () => {
  const { crew, run, ps: [a] } = atReport({ stamps: 3, cash: 5000 });
  act(crew, a, { t: 'sign', on: true });
  assert.equal(crew.venue, 1);
  crew.flush();
  act(crew, a, { t: 'start' });                       // solo: ready, so the shift starts at once
  assert.equal(crew.phase, 'shift');
  const ev = events(crew);
  const reveal = ev.find(e => e.t === 'reveal');
  assert.ok(reveal, 'a reveal event');
  assert.equal(reveal.venue, 1);
  assert.equal(reveal.memo, VENUE_RULES[1].memo);
  assert.equal(reveal.title, VENUE_RULES[1].title);
  assert.ok(ev.find(e => e.t === 'pa' && e.id === 'club'), 'the Club line');
  assert.equal(crew.pendingReveal, 0);
  assert.equal(crew.revealT, ARRIVE.CAP, 'held for the arrival briefing');
  assert.equal(crew.snapshot().revealT, ARRIVE.CAP);
  assert.equal(crew.venueDay, 1);
  assert.equal(crew.paused(), true);

  for (const m of crew.mats) m.next = 0.1;             // customers are itching to swing
  run(1);
  act(crew, a, { t: 'arrived' });                      // the Rat skipped the briefing: the reveal's 6 s still run out
  run(4.5);
  assert.equal(crew.shiftT, 0, 'the clock does not advance during the reveal');
  assert.equal(events(crew).filter(e => e.t === 'spawn').length, 0, 'no customer swings either');
  run(1.5);
  assert.equal(crew.revealT, 0);
  assert.ok(crew.shiftT > 0.4 && crew.shiftT < 1.1, `the shift is running again: ${crew.shiftT}`);
  assert.ok(events(crew).filter(e => e.t === 'spawn').length > 0, 'customers resume');
});

test('no reveal without a promotion, and a pending reveal survives a save', () => {
  const m = makeCrew({ day: 2 });
  m.crew.startShift();
  assert.equal(events(m.crew).filter(e => e.t === 'reveal').length, 0);
  assert.equal(m.crew.revealT, 0);

  const { crew } = atReport({ stamps: 3, cash: 5000 });
  crew.promote();
  const back = makeCrew(JSON.parse(JSON.stringify(crew.toSave()))).crew;
  assert.equal(back.pendingReveal, 1);
  assert.equal(back.venue, 1);
  back.startShift();
  assert.equal(events(back).filter(e => e.t === 'reveal').length, 1);
  assert.equal(back.revealT, ARRIVE.CAP, 'the reveal, and the arrival briefing (fb4 story)');
});

test('every later venue has its reveal line', () => {
  for (const v of [2, 3, 4, 5]) {
    const { crew } = makeCrew({ venue: v, pendingReveal: v, day: 9 });
    crew.startShift();
    const ev = events(crew);
    assert.ok(ev.find(e => e.t === 'reveal' && e.venue === v), 'reveal ' + v);
    // Council round 12, 4c: the Stadium's reveal plays no PA (the newsreel card says it); the others still do.
    if (v === 3) assert.ok(!ev.some(e => e.t === 'pa' && (e.id === 'stadium' || e.id == null)), 'no Stadium reveal PA');
    else assert.ok(ev.find(e => e.t === 'pa' && e.id === VENUE_RULES[v].pa), 'pa ' + VENUE_RULES[v].pa);
  }
});

test('at the Club: Rate is x5, and it multiplies with the washer', () => {
  assert.equal(makeCrew().crew.valueNow().rate, 1.25, 'the one price: x the clean kit 1.25');
  assert.equal(makeCrew({ venue: 1 }).crew.valueNow().rate, 6.25);
  assert.equal(makeCrew({ venue: 1, up: { washer: 2 } }).crew.valueNow().rate, 18.75);
  assert.equal(VENUES[1].rate, 5);
});

// A customer swing, forced: mat 0 fires on the next tick.
const swing = crew => { crew.mats[0].next = 0; crew.tick(0.05); };

test('fries are eaten every 8 swings at the Muni and (council round 10) at the Club too', () => {
  const eaten = (venue, swings) => {
    const { crew } = makeCrew({ venue, up: { shed: 1 }, fries: 20 }, 100000);
    openShift(crew);
    const stock = [];
    for (let i = 0; i < swings; i++) { swing(crew); stock.push(crew.fries); }
    return stock;
  };
  const muni = eaten(0, 17);
  assert.equal(muni[6], 20, '7 swings: nothing yet');
  assert.equal(muni[7], 19, 'the 8th swing');
  assert.equal(muni[14], 19);
  assert.equal(muni[15], 18, 'then 8 more');
  assert.equal(VENUE_RULES[0].eatEvery, undefined, 'the Muni uses FRIES.EAT_EVERY');
  assert.equal(FRIES.EAT_EVERY, 8);

  const club = eaten(1, 16);
  assert.equal(club[7], 19, 'the 8th swing');
  assert.equal(club[14], 19);
  assert.equal(club[15], 18, 'then every 8 (council round 10 #2: was 5)');
  assert.equal(VENUE_RULES[1].eatEvery, 8);
});

test('Gary adds a kitchen stop at the Club, and it passes with fries at 50% or more', () => {
  const muni = makeCrew().crew, club = makeCrew({ venue: 1 }).crew;
  assert.deepEqual(muni.garyStops().map(s => s.id), ['sign', 'mats', 'cart', 'stand']);
  assert.deepEqual(club.garyStops().map(s => s.id), ['sign', 'mats', 'cart', 'kitchen', 'stand']);
  const k = club.garyStops().find(s => s.id === 'kitchen');
  assert.equal(k.x, FRIES.SHED.x);
  club.fries = FRIES.MAX * 0.5;
  assert.equal(club.inspect('kitchen'), true);
  club.fries = FRIES.MAX * 0.5 - 1;
  assert.equal(club.inspect('kitchen'), false);
  club.fries = FRIES.MAX;
  assert.equal(club.inspect('kitchen'), true);
});

test('Gary visits the kitchen on his round and a thin fryer counts as a fail', () => {
  const { crew, run } = makeCrew({ venue: 1, day: 4, up: { shed: 1 }, fries: 4, voiced: ['welcome'] }, 600);
  openShift(crew);
  run(0.1);                      // the reveal flag is not set (no promotion), so the clock runs
  crew.shiftT = 600 * 0.43;
  run(160);
  const ev = events(crew);
  const checks = ev.filter(e => e.t === 'check');
  assert.deepEqual(checks.map(c => c.stop), ['sign', 'mats', 'kitchen', 'stand'], 'no cart, so no cart stop');
  assert.equal(checks.find(c => c.stop === 'kitchen').ok, false);
  const verdict = ev.find(e => e.t === 'verdict');
  assert.ok(verdict);
  assert.equal(verdict.fails, 1, 'only the kitchen failed');
  assert.ok(verdict.gained >= 1, 'one fail is still a commendation');
});

test('the turbo nozzle reaches further, covered bays halve scuffs', () => {
  const reachAt = up => {
    const { crew } = makeCrew({ up, venue: 1 });
    openShift(crew);
    const a = addPlayer(crew, 'A', ST.x, ST.z);
    assert.equal(act(crew, a, { t: 'wand' }).denied.length, 0);
    assert.equal(a.wand, true);
    const o = { x: ST.x + 9.5, z: ST.z };
    crew.fixtures.mat0 = 0.9;
    // a mat 9.5 m away (the mat's own radius is added to the reach)
    const f = { x: o.x, z: o.z };
    crew.cart = null;
    return Math.hypot(f.x - a.x, f.z - a.z) <= crew.perks.washReach + 1.5;
  };
  assert.equal(reachAt({}), false);
  assert.equal(reachAt({ wand: 2 }), true);

  const scuff = up => { const { crew } = makeCrew({ venue: 1, up }, 100000); openShift(crew); swing(crew); return crew.fixtures.mat0; };
  near(scuff({}), 0.006);
  near(scuff({ amen: 1 }), 0.003);
});

// ---- the quota is judged on Upkeep -------------------------------------------------------

test('a mid-shift purchase cannot buy the quota (judged on Upkeep, not dollars)', () => {
  const { crew, run } = makeCrew({ day: 2 }, 5);
  openShift(crew, 1);                                  // filthy: Upkeep 1.0 against a 1.3 ask
  crew.bank(10, 'x');
  crew.cash = 1000;
  const a = addPlayer(crew, 'A');
  act(crew, a, { t: 'buy', id: 'washer' });            // Rate 1.25 -> 2.5: BV doubles, Upkeep does not
  assert.equal(crew.valueNow().bv, 2.5);
  assert.equal(crew.quotaTarget(), 3.25, 'the line moved with the Rate');
  run(6);
  assert.equal(crew.report.quota.hit, false);
  assert.equal(crew.report.quota.bv, 2.5);
  assert.equal(crew.report.quota.target, 3.25);
  assert.equal(crew.stamps, 0);
});

test('hit = deposited > 0 and bv / rate >= 1 + q', () => {
  const { crew, run } = makeCrew({ day: 2, up: { washer: 1 } }, 5);
  openShift(crew, 0);                                  // Upkeep 1.5 vs 1.3, at Rate 2.5
  crew.bank(1, 'x');
  run(6);
  assert.equal(crew.report.quota.hit, true);
  assert.equal(crew.report.quota.target, 3.25);
  assert.equal(crew.report.quota.bv, 3.75);
});

test('the Club quota: q = (ceiling - 1) x venueQuotaF(venueDay)', () => {
  const f = [1, 2, 3, 4, 5, 6, 7, 8, 50].map(venueQuotaF);
  for (let i = 1; i < 8; i++) assert.ok(f[i] >= f[i - 1], 'never falls as days pass');
  assert.ok(f[0] > 0 && f[0] < f[4], 'starts below where it ends up');
  near(f[5] - f[4], 0.025, 0.0251);
  assert.equal(f[8], Math.max(...f), 'capped');
  assert.ok(f[8] <= 0.8);

  const { crew } = makeCrew({ venue: 1, venueDay: 0, up: { shed: 1 }, day: 1 });
  assert.equal(crew.ceiling(), 2, 'Curb + Fries (round 11: the pond fills on Club day 2)');
  assert.equal(upkeepCeiling({ pond: 1, fries: 1 }), 2.5);
  crew.startShift();
  near(crew.quota.q, 1.0 * venueQuotaF(1));             // day 1 at the venue
  assert.equal(crew.venueDay, 1);
  near(crew.quotaTarget(), 6.25 * (1 + 1.0 * venueQuotaF(1)), 0.011);
  const memo = events(crew).find(e => e.t === 'memo');
  assert.equal(memo.target, 35, "owner playtest 3 §1.1: the Club's venue day 1 reads 35%");
  assert.equal(memo.text, 'Today: 35% clean by the bell.');   // council round 10: "clean" everywhere

  const d3 = makeCrew({ venue: 1, venueDay: 2, stamps: 2, up: { shed: 1 }, day: 4 }).crew;
  d3.startShift();
  assert.equal(d3.venueDay, 3);
  near(d3.quota.q, 1.5 * venueQuotaF(3));

  // A crew that keeps missing is not pushed out of reach (playtest): day 6 with one stamp gets the 2-stamp target.
  const behind = makeCrew({ venue: 1, venueDay: 5, stamps: 1, up: { shed: 1 }, day: 8 }).crew;
  behind.startShift();
  near(behind.quota.q, 1.5 * venueQuotaF(2));
  const done = makeCrew({ venue: 1, venueDay: 5, stamps: 3, up: { shed: 1 }, day: 8 }).crew;
  done.startShift();
  near(done.quota.q, 1.5 * venueQuotaF(6), 1e-9);
});

test('the Muni quota is unchanged by venues: quotaQ(day, ceiling)', () => {
  const c = makeCrew({ day: 3 }).crew; c.startShift();
  assert.deepEqual(c.quota, { q: 0.3 });     // round 6 #1: the 0.3 floor
});

test('at the Club: a tidy crew hits the quota, a muddy one misses', () => {
  const tidy = makeCrew({ venue: 1, up: { shed: 1 }, fries: 20, day: 1 }, 5);
  openShift(tidy.crew, 0);
  tidy.crew.bank(10, 'x');
  tidy.run(6);
  assert.equal(tidy.crew.report.quota.hit, true, 'Upkeep 2.5 vs the ask');
  assert.equal(tidy.crew.stamps, 1);
  near(tidy.crew.report.quota.target, 6.25 * (1 + 1.5 * venueQuotaF(1)), 0.011);

  const messy = makeCrew({ venue: 1, up: { shed: 1 }, fries: 0, day: 1 }, 5);
  openShift(messy.crew, 1);
  messy.crew.bank(10, 'x');
  messy.run(6);
  assert.equal(messy.crew.report.quota.hit, false, 'Upkeep 1.5 is below the ask');
});

// ---- Ready Up --------------------------------------------------------------------------------

test('Ready Up: opening the range from the lobby is instant', () => {
  const { crew } = makeCrew();
  const a = addPlayer(crew, 'A'); addPlayer(crew, 'B');
  assert.equal(crew.phase, 'lobby');
  act(crew, a, { t: 'start' });
  assert.equal(crew.phase, 'shift');
});

test('Ready Up: the next shift starts when everyone online is ready', () => {
  const { crew, ps: [a, b, c] } = atReport({}, ['A', 'B', 'C']);
  crew.join('Ghost');                                  // offline: does not count
  act(crew, a, { t: 'start' });
  let ev = events(crew).find(e => e.t === 'ready');
  assert.equal(ev.n, 1); assert.equal(ev.of, 3);
  assert.equal(crew.snapshot().players.find(p => p.id === a.id).ready, true);
  assert.equal(crew.phase, 'report');
  act(crew, b, { t: 'start' });
  assert.equal(crew.phase, 'report');
  act(crew, c, { t: 'start' });
  assert.equal(crew.phase, 'shift');
  assert.equal(crew.day, 2);
  assert.equal(crew.ready.size, 0, 'cleared for the next report');
});

test('Ready Up: 20 s after the first Rat is ready the shift starts anyway', () => {
  const { crew, run, ps: [a] } = atReport({}, ['A', 'B']);
  act(crew, a, { t: 'start' });
  act(crew, a, { t: 'start' });                        // pressing twice does not matter
  run(19);
  assert.equal(crew.phase, 'report', 'B is still reading');
  run(1.5);
  assert.equal(crew.phase, 'shift');
  assert.equal(crew.day, 2);
});

test('Ready Up: nobody ready, nobody is pushed', () => {
  const { crew, run } = atReport({}, ['A', 'B']);
  run(60);
  assert.equal(crew.phase, 'report');
});

test('Ready Up: pressing start mid-shift does nothing', () => {
  const { crew } = makeCrew();
  const a = addPlayer(crew, 'A');
  openShift(crew);
  const t = crew.shiftT, day = crew.day;
  act(crew, a, { t: 'start' });
  assert.equal(crew.phase, 'shift');
  assert.equal(crew.day, day);
  assert.equal(crew.shiftT, t);
});

// ---- the ball washer --------------------------------------------------------------------------

const washerCrew = (tier = 1, shiftSecs = 600, extra = {}) => {
  const m = makeCrew({ up: { washer: tier }, ...extra }, shiftSecs);
  openShift(m.crew);
  const a = addPlayer(m.crew, 'A', WASHER_HANDLES.L.x, WASHER_HANDLES.L.z);
  return { ...m, a };
};
const crank = (crew, p, side, turns) => crew.input(p, { a: [{ t: 'crank', side, turns }] });

test('the washer station geometry: a handle each side, reach 1.8 m', () => {
  assert.equal(WASHER.REACH, 1.8);
  assert.equal(WASHER.CRANK_MAX, 2.5);
  assert.ok(atHandle({ x: WASHER_HANDLES.L.x, z: WASHER_HANDLES.L.z }, 'L'));
  assert.ok(!atHandle({ x: WASHER_HANDLES.L.x, z: WASHER_HANDLES.L.z }, 'R'));
  assert.ok(!atHandle({ x: 30, z: 6 }, 'L'));
});

test('banking with a washer pays the muddy price now and parks the premium in the hopper', () => {
  const { crew } = washerCrew(1);
  crew.bank(10, 'x');                                  // BV 3.75 (Rate 2.5, Upkeep 1.5): $37.50 in all
  assert.equal(crew.cash, 18.75, 'muddy: full / price (2)');
  assert.equal(crew.hopper.n, 10);
  assert.equal(crew.hopper.credit, 18.75);
  assert.equal(crew.stats.cash, 18.75);
  assert.equal(crew.stats.deposited, 10);
  const ev = events(crew).find(e => e.t === 'cash');
  assert.equal(ev.cash, 18.75); assert.equal(ev.credit, 18.75); assert.equal(ev.n, 10);
});

test('no washer: pay in full, no hopper', () => {
  const { crew } = makeCrew();
  openShift(crew);
  crew.bank(10, 'x');
  assert.equal(crew.cash, 18.8);
  assert.deepEqual(crew.hopper, { n: 0, credit: 0, frac: 0 });
  assert.equal(events(crew).find(e => e.t === 'cash').credit, 0);
  assert.equal(crew.snapshot().washer, null);
});

test('the one price (round 11): grime never cuts one carrier\'s price; caked boots lower everyone\'s Clean % instead', () => {
  const { crew, a } = washerCrew(1);
  a.grime = 0;
  crew.bank(4, a.id, null, 4);                         // 4 x 3.75 x 1 = 15, muddy 7.5
  assert.equal(crew.cash, 7.5);
  assert.equal(crew.hopper.credit, 7.5);
  const v0 = crew.valueNow().bv;
  a.grime = 3;
  const v3 = crew.valueNow().bv;
  assert.ok(v3 < v0, 'caked boots: the Clean % (and so BV) falls for the whole crew');
  crew.bank(4, a.id, null, 4);                         // caked: the Board's (lower) price, no extra cut
  crew.bank(4, 'h0', 'helper', 4);                     // a teenager pays the very same price
  const ev = crew.flush().ev.filter(e => e.t === 'cash');
  assert.equal(ev.at(-1).cash, ev.at(-2).cash, 'the caked Rat and the helper are paid alike');
});

test('washBalls pays credit x washed / n and shrinks both', () => {
  const { crew, a } = washerCrew(1);
  crew.bank(10, 'x');
  assert.equal(crew.washBalls(4, a.id), 4);
  assert.equal(crew.cash, 26.25, '18.75 + 18.75 x 4/10');
  assert.equal(crew.hopper.n, 6);
  assert.equal(crew.hopper.credit, 11.25);
  assert.equal(crew.stats.scrubbed, 4);
  assert.equal(a.shift.scrubbed, 4);
  assert.equal(crew.washBalls(50, a.id), 6, 'cannot wash more than the hopper holds');
  assert.equal(crew.cash, 37.5, 'the whole $37.50');
  assert.equal(crew.hopper.n, 0);
  assert.equal(crew.hopper.credit, 0);
  assert.equal(crew.washBalls(1, a.id), 0, 'nothing left to wash');
});

test('crank validation: tier, side, reach, turns, and a Rat who is down', () => {
  const { crew, a } = washerCrew(1);
  crew.bank(20, 'x');
  assert.equal(crew.crank(a, 'L', 0.5), true);
  assert.equal(crew.crank(a, 'R', 0.5), false, 'the right handle is 2.8 m away');
  assert.equal(crew.crank(a, 'X', 0.5), false, 'no such handle');
  assert.equal(crew.crank(a, undefined, 0.5), false);
  assert.equal(crew.crank(a, 'L', 0), false);
  assert.equal(crew.crank(a, 'L', -1), false);
  assert.equal(crew.crank(a, 'L', NaN), false);
  assert.equal(crew.crank(a, 'L', 'lots'), false);
  a.x = 30; a.z = 6;
  assert.equal(crew.crank(a, 'L', 0.5), false, 'out of reach');
  a.x = WASHER_HANDLES.R.x; a.z = WASHER_HANDLES.R.z;
  assert.equal(crew.crank(a, 'R', 0.5), true);
  a.down = 1;
  assert.equal(crew.crank(a, 'R', 0.5), false, 'flat on your back');
  a.down = 0;
  const none = washerCrew(0);
  assert.equal(none.crew.crank(none.a, 'L', 1), false, 'no washer bought');
});

test('crank: honest cranking at 2.5 turns a second washes a ball a turn', () => {
  const { crew, clock, a } = washerCrew(1);
  crew.bank(12, 'x');                                  // credit 22.5
  const before = crew.cash;
  for (let i = 0; i < 16; i++) { clock.t += 250; crank(crew, a, 'L', 0.625); }
  assert.equal(crew.hopper.n, 2, '10 turns, 10 balls');
  assert.equal(crew.cash - before, 18.75, '22.5 x 10/12');
  assert.equal(a.shift.scrubbed, 10);
});

test('crank: a greedy client is clamped to CRANK_MAX x dt (plus the little slack)', () => {
  const { crew, clock, a } = washerCrew(1);
  crew.bank(100, 'x');
  for (let i = 0; i < 16; i++) { clock.t += 250; crank(crew, a, 'L', 100); }   // 4 s of "100 turns"
  const washed = 100 - crew.hopper.n;
  assert.ok(washed >= 10, `an honest 4 s is worth 10 (got ${washed})`);
  assert.ok(washed <= WASHER.CRANK_MAX * 4 + 16 * 0.15 + 1e-9, `4 s of cranking washed ${washed} balls`);
});

test('crank: a client that floods the endpoint with no time passing washes nothing', () => {
  const { crew, clock, a } = washerCrew(1);
  crew.bank(100, 'x');
  clock.t += 250; crank(crew, a, 'L', 0.5);            // the legitimate first call
  const before = crew.hopper.n;
  for (let i = 0; i < 100; i++) crank(crew, a, 'L', 1);   // 100 messages in the same millisecond
  const washed = before - crew.hopper.n;
  assert.ok(washed <= 1, `REAL BUG: 100 crank messages in 0 ms washed ${washed} balls; the server is meant to clamp to CRANK_MAX x dt, and dt is 0 (each call gets the +0.15 slack)`);
});

test('crank: two Rats, one at each handle, add up', () => {
  const { crew, clock, a } = washerCrew(1);
  const b = addPlayer(crew, 'B', WASHER_HANDLES.R.x, WASHER_HANDLES.R.z);
  crew.bank(40, 'x');
  for (let i = 0; i < 8; i++) { clock.t += 250; crank(crew, a, 'L', 0.625); crank(crew, b, 'R', 0.625); }
  assert.equal(a.shift.scrubbed, 5);
  assert.equal(b.shift.scrubbed, 5);
  assert.equal(crew.hopper.n, 30, '5 each over 2 s: two handles, double the throughput');
});

test('snapshot.washer: the hopper, the auto rate, and who is cranking which handle', () => {
  assert.equal(makeCrew().crew.snapshot().washer, null);
  const { crew, clock, a } = washerCrew(1);
  const b = addPlayer(crew, 'B', WASHER_HANDLES.R.x, WASHER_HANDLES.R.z);
  crew.bank(10, 'x');
  let w = crew.snapshot().washer;
  assert.deepEqual(w, { n: 10, credit: 18.75, auto: 0, L: null, R: null, rateL: 0, rateR: 0 });
  clock.t += 250; crank(crew, a, 'L', 0.625);
  w = crew.snapshot().washer;
  assert.equal(w.L, a.id); assert.equal(w.R, null);
  near(w.rateL, 2.5, 0.01);
  clock.t += 250; crank(crew, b, 'R', 0.3);
  w = crew.snapshot().washer;
  assert.equal(w.R, b.id);
  assert.ok(w.rateR > 0 && w.rateR < w.rateL);
  clock.t += 500;
  w = crew.snapshot().washer;
  assert.equal(w.L, null, 'a handle nobody has turned for half a second is free');
  assert.equal(w.R, null);
  assert.equal(w.rateL, 0);
  assert.deepEqual([2, 3].map(t => washerCrew(t).crew.snapshot().washer.auto), [1, 5]);
});

test('washed events batch what each Rat cranked', () => {
  const { crew, clock, run, a } = washerCrew(1);
  crew.bank(10, 'x');
  for (let i = 0; i < 4; i++) { clock.t += 250; crank(crew, a, 'L', 0.625); }
  run(0.6);
  const ev = events(crew).filter(e => e.t === 'washed');
  assert.ok(ev.length >= 1);
  assert.equal(ev.reduce((n, e) => n + e.n, 0), 2, '2.5 turns: two whole balls');
  assert.equal(ev[0].by, a.id);
  assert.ok(ev[0].cash > 0);
  assert.equal(ev.at(-1).left, 8);
});

test('the electric washer cleans a ball a second on its own, and pays for each', () => {
  const { crew, run } = washerCrew(2);
  crew.bank(10, 'x');                                  // BV 5.63, $56.30: muddy 18.77, credit 37.53
  assert.equal(crew.cash, 18.77);
  run(5.5);
  assert.equal(crew.hopper.n, 5);
  near(crew.cash, 18.77 + 37.53 * 5 / 10, 0.011);
  const ev = events(crew).filter(e => e.t === 'washed');
  assert.ok(ev.length > 0 && ev.every(e => e.by === 'machine'));
  assert.equal(crew.stats.scrubbed, 5);
});

test('the industrial wash cleans five a second', () => {
  const { crew, run } = washerCrew(3, 600, { venue: 1 });
  crew.bank(40, 'x');
  const credit = crew.hopper.credit, before = crew.cash;
  run(2.5);
  const washed = 40 - crew.hopper.n;
  assert.ok(washed >= 11 && washed <= 13, `5 a second for 2.5 s (got ${washed})`);
  near(crew.cash - before, credit * washed / 40, 0.02);
});

test('the auto washer rests between shifts and with an empty hopper', () => {
  const { crew, run } = washerCrew(2, 5);
  run(6);
  assert.equal(crew.phase, 'report');
  crew.hopper = { n: 5, credit: 10, frac: 0 };
  const cash = crew.cash;
  run(3);
  assert.equal(crew.hopper.n, 5, 'the machine works shifts, not report screens');
  assert.equal(crew.cash, cash);
});

test('at the bell: half of what is left is washed at half pay, the rest is lost', () => {
  const { crew, run, a } = washerCrew(1, 5);
  crew.bank(10, 'x');
  crew.washBalls(2, a.id);                             // n 8, credit 15, cash 22.5
  assert.equal(crew.cash, 22.5);
  run(6);
  assert.equal(crew.phase, 'report');
  assert.equal(crew.report.unwashed, 4);
  assert.equal(crew.report.lostPremium, 11.25, 'of $15 waiting, $3.75 was paid');
  assert.equal(crew.cash, 26.25, '22.5 + the night crew\'s $3.75');
  assert.equal(crew.report.cash, 26.25);
  assert.equal(crew.stats.unwashed, 4);
  assert.deepEqual(crew.hopper, { n: 0, credit: 0, frac: 0 });
  assert.equal(crew.totals.unwashed, 4);
  assert.equal(crew.totals.lostPremium, 11.25);
});

test('the bell split with an odd hopper rounds the washed half down', () => {
  const { crew } = washerCrew(1);
  crew.hopper = { n: 7, credit: 7, frac: 0 };
  crew.endShift();
  assert.equal(crew.report.unwashed, 4);
  assert.equal(crew.report.lostPremium, 5.25);
  assert.equal(crew.cash, 1.75);
});

test('an empty hopper at the bell reports nothing unwashed', () => {
  const { crew, run } = washerCrew(1, 5);
  run(6);
  assert.equal(crew.report.unwashed, 0);
  assert.equal(crew.report.lostPremium, 0);
});

test('a new shift starts with an empty hopper', () => {
  const { crew } = washerCrew(1);
  crew.hopper = { n: 9, credit: 9, frac: 0.5 };
  crew.phase = 'report';
  crew.startShift();
  assert.deepEqual(crew.hopper, { n: 0, credit: 0, frac: 0 });
});

test('cart and helper loads go through the hopper too', () => {
  const { crew, run } = makeCrew({ up: { washer: 1, cart: 1 } }, 600);
  openShift(crew);
  crew.cart.load = 4; crew.cart.loadW = 4; crew.cart.mud = 0;
  crew.cart.x = STAND.x + 2; crew.cart.z = STAND.z + 2;
  run(1.75);   // the hopper tips for 1.5 s (owner playtest 3 §5.3)
  assert.equal(crew.hopper.n, 4);
  assert.equal(crew.cash, 7.5, '4 x 3 x 1.25 = 15, half now');
  assert.equal(crew.hopper.credit, 7.5);
});

// ---- gear grime ------------------------------------------------------------------------------

test('grime resets to 0 at the start of every shift', () => {
  const { crew } = makeCrew({ day: 2 }, 5);
  const a = addPlayer(crew, 'A');
  a.grime = 3;
  crew.startShift();
  assert.equal(a.grime, 0);
});

test('a knockdown adds a layer of grime, capped at 3, with a grime event', () => {
  const { crew } = makeCrew();
  openShift(crew);
  const a = addPlayer(crew, 'A', 0, 0);
  for (let i = 1; i <= 5; i++) { a.down = 0; crew.knockDown(a); assert.equal(a.grime, Math.min(i, 3)); }
  const ev = events(crew).filter(e => e.t === 'grime');
  assert.deepEqual(ev.map(e => e.v), [1, 2, 3], 'no event when nothing changed');
  assert.equal(crew.snapshot().players[0].grime, 3);
  const h = makeCrew({ up: { helpers: 1 } }).crew;
  openShift(h);
  h.knockDown(h.helpers[0]);
  assert.equal(h.helpers[0].grime, undefined, 'helpers do not get dirty');
});

test('picking up balls never adds grime: only knockdowns do (council round 3)', () => {
  const { crew } = makeCrew();
  openShift(crew);
  const a = addPlayer(crew, 'A', 30, 30);
  for (let i = 0; i < 60; i++) { a.pocket = 0; act(crew, a, { t: 'pickup', ball: restingBall(crew, a.x, a.z).id }); }
  assert.equal(a.grime, 0);
});

test('round 11: grime never cuts a Rat\'s own pay; it lowers the crew\'s Clean % (bootsMud); helpers stay x1', () => {
  const pay = grime => {
    const { crew } = makeCrew();
    openShift(crew);
    const a = addPlayer(crew, 'A', STAND.x, STAND.z);
    a.grime = grime; a.pocket = 1; a.pocketW = 1;
    const bv = crew.valueNow().bv;
    act(crew, a, { t: 'deposit' });
    return { cash: crew.cash, bv, ev: events(crew).find(e => e.t === 'cash') };
  };
  for (const g of [0, 1, 2, 3]) assert.equal(pay(g).cash, pay(g).bv, 'one ball at the Board price, whatever the boots');
  assert.equal(pay(0).cash, 1.88, 'BV 1.88 (1.25 x 1.5) with clean boots');
  assert.ok(pay(3).bv < pay(1).bv && pay(1).bv < pay(0).bv, 'the dirtier the crew, the lower the Clean %');
  assert.equal(pay(0).ev.clean, true);
  assert.equal(pay(2).ev.clean, false);
  const { crew } = makeCrew();
  openShift(crew);
  crew.bank(2, 'h0', 'helper', 2);
  assert.equal(crew.cash, 3.76, 'a helper pays the full price (the one price)');
  assert.equal(events(crew).find(e => e.t === 'cash').clean, undefined);
});

test('Hose a Friend: a layer per 0.5 s on target, a shove away from the sprayer, a hosed event', () => {
  const { crew, clock } = makeCrew();
  openShift(crew);
  const a = addPlayer(crew, 'A', ST.x, ST.z), b = addPlayer(crew, 'B', ST.x + 4, ST.z);
  b.grime = 3;
  assert.equal(act(crew, a, { t: 'wand' }).denied.length, 0);
  assert.equal(a.wand, true);
  crew.flush();
  for (let i = 0; i < 3; i++) {
    clock.t += 500;
    assert.equal(crew.wash(a, 0.5, 'p:' + b.id), true);
    assert.equal(b.grime, 2 - i, `layer ${i + 1}`);
  }
  const ev = events(crew);
  assert.deepEqual(ev.filter(e => e.t === 'grime').map(e => e.v), [2, 1, 0]);
  const hosed = ev.filter(e => e.t === 'hosed');
  assert.equal(hosed.length, 3);
  assert.equal(hosed[0].id, b.id); assert.equal(hosed[0].by, a.id);
  near(hosed[0].dx, 0.5); near(hosed[0].dz, 0, 1e-9);
  assert.equal(a.shift.hosed, 3);
  clock.t += 500; crew.wash(a, 0.5, 'p:' + b.id);
  assert.equal(a.shift.hosed, 3, 'a clean friend earns nothing');
  assert.equal(b.grime, 0);
});

test('Hose a Friend: short bursts add up, and the rules hold', () => {
  const { crew, clock } = makeCrew();
  openShift(crew);
  const a = addPlayer(crew, 'A', ST.x, ST.z), b = addPlayer(crew, 'B', ST.x + 4, ST.z);
  b.grime = 2;
  assert.equal(crew.wash(a, 0.3, 'p:' + b.id), false, 'no wand yet');
  act(crew, a, { t: 'wand' });
  clock.t += 200; crew.wash(a, 0.2, 'p:' + b.id);
  assert.equal(b.grime, 2, '0.2 s is not a layer');
  clock.t += 200; crew.wash(a, 0.2, 'p:' + b.id);
  assert.equal(b.grime, 2);
  clock.t += 200; crew.wash(a, 0.2, 'p:' + b.id);
  assert.equal(b.grime, 1, '0.6 s of spray');
  assert.equal(crew.wash(a, 0.5, 'p:' + a.id), false, 'you cannot hose yourself');
  assert.equal(crew.wash(a, 0.5, 'p:nobody'), false);
  b.x = ST.x + 12;
  clock.t += 500;
  assert.equal(crew.wash(a, 0.5, 'p:' + b.id), false, 'out of range');
  assert.equal(b.grime, 1);
});

test('the turbo nozzle stretches the hose to 9 m', () => {
  const hosedAt = (up, d) => {
    const { crew, clock } = makeCrew({ venue: 1, up });
    openShift(crew);
    const a = addPlayer(crew, 'A', ST.x, ST.z), b = addPlayer(crew, 'B', ST.x + d, ST.z);
    b.grime = 1;
    act(crew, a, { t: 'wand' });
    clock.t += 500;
    return crew.wash(a, 0.5, 'p:' + b.id);
  };
  assert.equal(hosedAt({}, 9), false);
  assert.equal(hosedAt({ wand: 2 }, 9), true);
  assert.equal(hosedAt({}, 8), true, 'within the standard 7 m + 1.5');
});

test('the wand on yourself (look down): a layer per 1.5 s; the spigot is gone', () => {
  const { crew, clock } = makeCrew();
  openShift(crew);
  const a = addPlayer(crew, 'A', ST.x, ST.z);
  a.grime = 2;
  clock.t += 500;
  assert.equal(crew.wash(a, 0.5, 'self'), false, 'no wand, no hose');
  act(crew, a, { t: 'wand' });
  const hose = () => { clock.t += 500; return crew.wash(a, 0.5, 'self'); };
  hose(); hose();
  assert.equal(a.grime, 2, '1 s');
  hose();
  assert.equal(a.grime, 1, '1.5 s');
  hose(); hose(); hose();
  assert.equal(a.grime, 0, '3 s in all');
  assert.equal(hose(), false, 'nothing left to hose');
  assert.equal(typeof crew.rinse, 'undefined', 'the spigot was merged into the wand');
});

// ---- the New Hire Kit --------------------------------------------------------------------------

// Owner playtest 3 §5.2: carrying gear is the crew's, so a new hire wears the crew tier (the Club's floor is a bucket).
test('New Hire Kit: a new name wears the crew gear; at the Club that is at least a range bucket', () => {
  const { crew } = makeCrew({ day: 2, up: { gear: 1 } });
  assert.equal(crew.join('Newbie').gear, 1);
  assert.equal(events(crew).filter(e => e.t === 'kit').length, 0, 'no kit event: nothing personal to hand out');
  const club = makeCrew({ day: 5, venue: 1 }).crew;
  assert.equal(club.join('Newbie').gear, 2);
  const day1 = makeCrew().crew;
  assert.equal(day1.join('Early').gear, 0);
});

// ---- the Corporate PA --------------------------------------------------------------------------

const paIds = crew => events(crew).filter(e => e.t === 'pa').map(e => e.id);

test('PA: a once line plays once and is remembered', () => {
  const { crew, clock } = makeCrew();
  assert.equal(crew.pa('cart', { once: true }), true);
  assert.deepEqual(paIds(crew), ['cart']);
  assert.ok(crew.voiced.has('cart'));
  clock.t += 60_000;
  assert.equal(crew.pa('cart', { once: true }), false);
  assert.deepEqual(paIds(crew), []);
});

test('PA: at most 3 ordinary lines a shift, 20 s apart; the next shift resets the count', () => {
  const { crew, clock } = makeCrew({ day: 2, voiced: ['welcome'] });
  crew.startShift();
  clock.t += 25_000;
  crew.flush();
  assert.equal(crew.pa('record'), true);
  assert.equal(crew.pa('jackpot'), false, 'inside the 20 s gap: dropped, not queued');
  clock.t += 19_000;
  assert.equal(crew.pa('jackpot'), false);
  clock.t += 2_000;
  assert.equal(crew.pa('jackpot'), true);
  clock.t += 21_000;
  assert.equal(crew.pa('huddle'), true);
  clock.t += 21_000;
  assert.equal(crew.pa('record'), false, 'a fourth in one shift');
  assert.deepEqual(paIds(crew), ['record', 'jackpot', 'huddle']);
  crew.phase = 'report'; crew.startShift();
  crew.flush();
  clock.t += 21_000;
  assert.equal(crew.pa('record'), true, 'a new shift, a new allowance');
});

test('PA: big lines (venue reveals, one, last, endless) bypass the cap and the gap', () => {
  const { crew } = makeCrew({ day: 2, voiced: ['welcome'] });
  crew.startShift();
  crew.flush();
  assert.equal(crew.pa('record'), true);
  for (const id of ['club', 'tiered', 'county', 'orbital', 'one', 'last', 'endless']) {
    assert.equal(crew.pa(id), true, id);
  }
  assert.equal(crew.paShift, 1, 'big lines do not count');
  assert.equal(crew.pa('jackpot'), false, 'the ordinary gap still applies from the record line');
  assert.equal(paIds(crew).length, 8);
});

test('PA: a repeatable line with a chance is thinned after its first time', () => {
  const { crew, clock } = makeCrew();
  crew.rng = () => 0.9;
  assert.equal(crew.pa('huddle', { chance: 1 / 3 }), true, 'the first time always plays');
  clock.t += 30_000;
  assert.equal(crew.pa('huddle', { chance: 1 / 3 }), false, 'then 1 in 3');
  crew.rng = () => 0.1;
  assert.equal(crew.pa('huddle', { chance: 1 / 3 }), true);
});

test('PA: the first shift ever welcomes the crew, once; voiced is saved and restored', () => {
  const { crew } = makeCrew();
  crew.startShift();
  assert.deepEqual(paIds(crew), ['welcome']);
  const save = JSON.parse(JSON.stringify(crew.toSave()));
  assert.ok(save.voiced.includes('welcome'));
  const { crew: back } = makeCrew(save);
  assert.ok(back.voiced.has('welcome'));
  back.startShift();
  assert.deepEqual(paIds(back), [], 'the welcome is once per crew, ever');
  assert.deepEqual(makeCrew({ voiced: 'junk' }).crew.toSave().voiced, []);
  assert.deepEqual(makeCrew({ voiced: [1, 'ok', null] }).crew.toSave().voiced, ['ok']);
});

test('PA: a debut fires its event once, and no kind PA (council round 11 #3: the memo tells it; glow keeps its line)', () => {
  const { crew } = makeCrew({ day: 3, voiced: ['welcome'] });
  openShift(crew);
  crew.rng = () => 0.001;                              // pickKind: a gold ball
  swing(crew);
  let ev = events(crew);
  assert.ok(ev.find(e => e.t === 'debut' && e.kind === 'gold'));
  assert.ok(!ev.find(e => e.t === 'pa' && e.id === 'gold'), 'the gold line is cut');
  crew.mats[0].next = 0; crew.tick(0.05);
  ev = events(crew);
  assert.equal(ev.filter(e => e.t === 'debut').length, 0);
  assert.equal(ev.filter(e => e.t === 'pa').length, 0);
});

test('PA: the glow line plays at the first Last Call', () => {
  const { crew } = makeCrew({ day: 2, voiced: ['welcome'] }, 600);
  openShift(crew);
  crew.shiftT = 460;   // round 11: in Last Call (T-2:30), before the cleanup (T-2:00)
  swing(crew);
  const ev = events(crew);
  assert.ok(ev.find(e => e.t === 'debut' && e.kind === 'glow'));
  assert.ok(ev.find(e => e.t === 'pa' && e.id === 'glow'));
});

test('PA: the first cart purchase speaks, once', () => {
  const { crew } = makeCrew({ voiced: ['welcome'], day: 3 });
  openShift(crew);
  crew.cash = 5000;
  const a = addPlayer(crew, 'A');
  act(crew, a, { t: 'buy', id: 'cart' });
  assert.deepEqual(paIds(crew), ['cart']);
  act(crew, a, { t: 'buy', id: 'cart' });              // the wide reels
  assert.deepEqual(paIds(crew), []);
});

test('PA: Gary\'s first warning speaks once', () => {
  const { crew, run } = makeCrew({ day: 4, voiced: ['welcome'] }, 600);
  openShift(crew);
  crew.shiftT = 600 * 0.43;
  run(0.1);
  const ev = events(crew);
  assert.ok(ev.find(e => e.t === 'gary' && e.phase === 'warn'));
  assert.ok(ev.find(e => e.t === 'pa' && e.id === 'gary'));
  assert.ok(crew.voiced.has('gary'));
});

test('PA: the CCTV line plays the first time anyone opens the monitors at the Club', () => {
  const muni = makeCrew({ voiced: ['welcome'] }).crew;
  openShift(muni);
  act(muni, addPlayer(muni, 'A'), { t: 'cctv' });
  assert.deepEqual(paIds(muni), [], 'no cameras at the Muni');
  const { crew } = makeCrew({ venue: 1, voiced: ['welcome'] });
  openShift(crew);
  const a = addPlayer(crew, 'A');
  act(crew, a, { t: 'cctv' });
  assert.deepEqual(paIds(crew), ['cctv']);
  act(crew, a, { t: 'cctv' });
  assert.deepEqual(paIds(crew), []);
});

// ---- the ledger and awards -----------------------------------------------------------------------

function ledgerCrew(n, stats = []) {
  const m = makeCrew({ day: 1 }, 5);
  const ps = Array.from({ length: n }, (_, i) => addPlayer(m.crew, 'R' + i, 20 + i, 5));
  openShift(m.crew);
  stats.forEach((s, i) => Object.assign(ps[i].shift, s));
  m.run(6);
  assert.equal(m.crew.phase, 'report');
  return { ...m, ps, ledger: m.crew.report.ledger };
}

test('ledger: one entry per online Rat, with the shift stats and an award', () => {
  const m = makeCrew({ day: 1 }, 5);
  const a = addPlayer(m.crew, 'A', STAND.x, STAND.z), b = addPlayer(m.crew, 'B');
  m.crew.join('Ghost');                                // offline: not in the ledger
  openShift(m.crew);
  a.x = STAND.x; a.z = STAND.z;   // clocked in at the yard; walk to the stand
  a.pocket = 4; a.pocketW = 4;
  act(m.crew, a, { t: 'deposit' });
  m.crew.knockDown(b);
  m.run(6);
  const l = m.crew.report.ledger;
  assert.equal(l.length, 2);
  const la = l.find(e => e.id === a.id), lb = l.find(e => e.id === b.id);
  assert.equal(la.name, 'A'); assert.equal(la.color, a.color);
  assert.equal(la.banked, 4);
  assert.equal(la.cash, 7.52, '4 x 1.88 x 1');
  assert.equal(lb.knockdowns, 1);
  for (const k of ['dived', 'cooked', 'scrubbed', 'hosed', 'pings']) assert.equal(typeof la[k], 'number', k);
  assert.equal(la.award, 'Employee of the Shift', 'the most banked');
  assert.equal(lb.award, 'Most Horizontal Associate');
});

test('awards: each Rat gets at most one, the higher stat wins, the rest are Present', () => {
  const { ledger } = ledgerCrew(6, [
    { banked: 50, knockdowns: 9, dived: 9 },           // A: would win everything; keeps the first
    { banked: 10, knockdowns: 4 },                     // B: Most Horizontal (A is taken)
    { banked: 5, dived: 2 },                           // C: Department of Wet
    { banked: 4, cooked: 6 },                          // D: Fry Laureate
    { banked: 3, scrubbed: 12 },                       // E: Crank Operator
    { banked: 2, hosed: 3 },                           // F: Hydration Officer
  ]);
  assert.deepEqual(ledger.map(e => e.award), ['Employee of the Shift', 'Most Horizontal Associate', 'Department of Wet',
    'Fry Laureate', 'Crank Operator of the Shift', 'Hydration Officer']);
  assert.equal(new Set(ledger.map(e => e.award)).size, 6, 'no award twice');
});

test('awards: the higher stat wins a shared award; unmatched Rats are Present', () => {
  const { ledger } = ledgerCrew(4, [{ banked: 1, knockdowns: 2 }, { banked: 9, knockdowns: 3 }, { banked: 2, knockdowns: 5 }, {}]);
  assert.equal(ledger[1].award, 'Employee of the Shift');
  assert.equal(ledger[2].award, 'Most Horizontal Associate', '5 beats 2');
  assert.equal(ledger[0].award, 'Present', 'knocked flat twice but outranked');
  assert.equal(ledger[3].award, 'Present');
});

test('awards: Enthusiasm goes to the most pings; Employee of the Shift needs > 0 banked (round 14 #4e)', () => {
  const { ledger } = ledgerCrew(3, [{ pings: 1 }, { pings: 4 }, {}]);
  assert.equal(ledger.filter(e => e.award === 'Employee of the Shift').length, 0, 'not on a shift nobody banked a ball (A #7)');
  assert.ok(ledger.some(e => e.award === 'Enthusiasm (Noted)'));
  assert.equal(ledger[1].award, 'Enthusiasm (Noted)');
  const solo = ledgerCrew(1).ledger;
  assert.equal(solo.length, 1);
  assert.equal(solo[0].award, 'Present', 'a $0 solo shift: no Employee of the Shift');
  assert.equal(ledgerCrew(1, [{ banked: 1 }]).ledger[0].award, 'Employee of the Shift');
});

test('the report carries the venue, title and promotion info', () => {
  const { crew } = atReport({ stamps: 3, cash: 9000 });
  assert.equal(crew.report.venue, 0);
  assert.equal(crew.report.title, 'Range Rat');
  assert.equal(crew.report.promo.ready, true);
  assert.equal(crew.report.promo.next, 'Range Club');
  assert.match(crew.report.tomorrow, /Tomorrow/);
});

// ---- crew records --------------------------------------------------------------------------------

test('a record shift from day 3 sets report.record, saves records (no PA: it landed on the bell stamp, playtest round 2)', () => {
  const { crew, run } = makeCrew({ day: 3, voiced: ['welcome', 'gary'] }, 5);   // (a 5 s shift would otherwise have Gary warn and use the PA gap)
  openShift(crew);
  crew.bank(10, 'x');
  run(6);
  assert.deepEqual(crew.report.record, { cash: 18.8, was: 0 });
  const { curve, ...rec } = crew.records;   // round 7 #9: the record keeps its own 14-point pace curve
  assert.deepEqual(rec, { cash: 18.8, banked: 10, day: 3 });
  assert.equal(curve.length, 14); assert.equal(curve[13], 18.8);
  assert.ok(!events(crew).find(e => e.t === 'pa' && e.id === 'record'), 'the report line says it, not a PA over the stamp');
  const save = JSON.parse(JSON.stringify(crew.toSave()));
  assert.deepEqual(save.records, { cash: 18.8, banked: 10, day: 3, curve });
  assert.deepEqual(makeCrew(save).crew.records, save.records);
  assert.deepEqual(crew.snapshot().records, save.records);
});

test('records: a better shift beats it, a worse one does not, days 1 and 2 never count', () => {
  const early = makeCrew({ day: 2 }, 5);
  openShift(early.crew); early.crew.bank(10, 'x'); early.run(6);
  assert.equal(early.crew.report.record, null);
  assert.equal(early.crew.records.cash, 0);

  const { crew, run } = makeCrew({ day: 3, voiced: ['welcome', 'gary'], records: { cash: 18.8, banked: 10, day: 2 } }, 5);
  openShift(crew); crew.bank(10, 'x'); run(6);
  assert.equal(crew.report.record, null, 'equal is not a record');
  crew.phase = 'report';
  openShift(crew); crew.bank(20, 'x'); run(6);
  assert.deepEqual(crew.report.record, { cash: 37.6, was: 18.8 });
  assert.equal(crew.records.banked, 20);
  assert.equal(crew.records.day, 4);
});

test('the record PA (round 7 #3): none on a review day, one in endless', () => {
  const review = makeCrew({ day: 4, voiced: ['welcome', 'gary'] }, 5);
  openShift(review.crew); review.crew.bank(10, 'x'); review.run(6);
  assert.ok(review.crew.report.record, 'a record shift');
  assert.ok(!events(review.crew).find(e => e.t === 'pa' && e.id === 'record'), 'no PA over the stamp on a review day');
  const endless = makeCrew({ day: 9, venue: 5, endless: true, outstanding: 1, voiced: ['welcome', 'gary', 'endless'], records: { cash: 0, owner: { cash: 1 } } }, 5);   // council round 11 #6: the Owners' book is open
  openShift(endless.crew); endless.crew.bank(10, 'x'); endless.run(6);
  assert.ok(endless.crew.report.record, 'a record shift');
  assert.equal(events(endless.crew).filter(e => e.t === 'pa' && e.id === 'record').length, 1, 'endless: the record is the game');
});

test('records: junk in a save is cleaned', () => {
  const { crew } = makeCrew({ records: { cash: 'x', banked: -5, day: NaN } });
  assert.deepEqual(crew.records, { cash: 0, banked: 0, day: 0 });
  assert.deepEqual(makeCrew({}).crew.records, { cash: 0, banked: 0, day: 0 });
});

// ---- the Last Bucket and endless mode -----------------------------------------------------------

function lastBucketCrew(extra = {}) {
  const m = makeCrew({ venue: 5, outstanding: 10, day: 5, voiced: ['welcome'], ...extra }, 600);
  openShift(m.crew);
  const a = addPlayer(m.crew, 'A', STAND.x, STAND.z), b = addPlayer(m.crew, 'B', STAND.x + 3, STAND.z);
  m.crew.flush();
  return { ...m, a, b };
}
// Bring Ball No. 1 home: bank down to 1, wait for the fall and the rest. fb4-finale: one giant falls per Rat; the
// other Rats' giants are taken as already home, so these tests are about Ball No. 1's carry and the huddle.
const oneBall = crew => [...crew.balls.values()].find(b => b.kind === 'one' && (b.no ?? 1) === 1);
function landTheBall({ crew, run }) {
  crew.countDebris(1);   // round 11: at the Orbital only debris counts down (10 a piece)
  run(3.2);
  run(20);
  for (const g of [...crew.balls.values()]) if (g.kind === 'one' && g.no > 1) { crew.balls.delete(g.id); crew.lastBucket.home.push(g.no); }
  const b = oneBall(crew);
  assert.ok(b && b.rest, 'Ball No. 1 has landed');
  return b;
}

test('Last Bucket: debris brought down at the Orbital Range stops at 1 and begins the moment', () => {
  const { crew, run } = lastBucketCrew({ outstanding: 5 });
  crew.bank(100, 'x');
  assert.equal(crew.outstanding, 5, 'round 11: ground balls at the Orbital never left Earth: they do not count');
  crew.countDebris(10);
  assert.equal(crew.outstanding, 1, 'clamped at one');
  assert.equal(crew.stats.deposited, 100, 'every ball still counted');
  assert.equal(crew.lastBucket.phase, 'falling');
  const ev = events(crew);
  assert.ok(ev.find(e => e.t === 'lastbucket' && e.phase === 'falling'));
  assert.ok(ev.find(e => e.t === 'pa' && e.id === 'one'));
  assert.equal(crew.paused(), true);
  assert.equal(crew.snapshot().lastBucket.phase, 'falling');
  const t0 = crew.shiftT;
  run(2);
  assert.equal(crew.shiftT, t0, 'the sun is paused');
  crew.countDebris(1);
  assert.equal(crew.outstanding, 1, 'it only starts once');
  assert.equal(events(crew).filter(e => e.t === 'lastbucket').length, 0);
});

test('Last Bucket: it starts the same way from 1,958 and from a reloaded save at 1', () => {
  const orbit = atReport({ venue: 4, stamps: 3, cash: 1e9, outstanding: 5e8 }).crew;
  orbit.promote();
  assert.equal(orbit.outstanding, 1958);
  orbit.phase = 'shift';
  orbit.countDebris(196);   // round 11: 196 pieces x 10 (4P)
  assert.equal(orbit.outstanding, 1);
  assert.equal(orbit.lastBucket.phase, 'falling');

  const back = makeCrew({ venue: 5, outstanding: 1, day: 5 }).crew;
  openShift(back);
  // (council round 5, Q1) a restart mid-moment picks the moment up at the morning, not on the next ball
  assert.equal(back.lastBucket.phase, 'falling', 'a restart mid-moment picks the moment up at the morning');
  back.countDebris(1);
  assert.equal(back.lastBucket.phase, 'falling', 'and the next piece changes nothing');
});

test('Last Bucket: not before the Orbital Range', () => {
  const { crew } = makeCrew({ venue: 4, outstanding: 10, day: 5 });
  openShift(crew);
  crew.bank(10, 'x');
  assert.equal(crew.lastBucket, null);
  assert.equal(crew.outstanding, 0);
  assert.ok(!crew.paused());
});

// fb4-finale: the range clears, then one giant per Rat online falls slowly from high up and stops dead in front of the mats.
test('Last Bucket: mats stop, the range clears, and one giant per Rat falls slowly (Ball No. 1 first)', () => {
  const m = lastBucketCrew();
  const { crew, run } = m;
  crew.countDebris(1);
  assert.ok(events(crew).find(e => e.t === 'lastbucket' && e.phase === 'clear'), 'the range clears first');
  crew.flush();
  crew.mats[0].next = 0;
  run(GIANT.CLEAR_SECS - 0.3);
  assert.equal(events(crew).filter(e => e.t === 'spawn').length, 0, 'nothing yet');
  run(0.5);
  const spawn = events(crew).filter(e => e.t === 'spawn');
  assert.equal(spawn.length, 2, 'two Rats online: two giants (a customer swing did not sneak in)');
  assert.deepEqual(spawn.map(e => [e.kind, e.no]), [['one', 1], ['one', 2]]);
  assert.ok(spawn.every(e => e.y >= GIANT.DROP_Y && e.slow === GIANT.FALL_V));
  assert.equal(crew.lastBucket.phase, 'down');
  const ball = oneBall(crew);
  run(2.5);
  assert.ok(ball.y < GIANT.DROP_Y && ball.vy >= -GIANT.FALL_V - 1e-9, `slowly: y ${ball.y.toFixed(1)} vy ${ball.vy.toFixed(1)}`);
  run(12);
  assert.equal(ball.rest, true);
  assert.ok(ball.z < -15 && ball.z > -60, `landed ${ball.z.toFixed(0)} m out`);
  assert.ok(!(Math.hypot(ball.x - POND.x, ball.z - POND.z) < POND.r), 'not in the pond');
  assert.ok(events(crew).find(e => e.t === 'rest' && e.one === true && e.no === 1));
  assert.equal(events(crew).filter(e => e.t === 'spawn').length, 0, 'the range stayed quiet');
  assert.equal(crew.shiftT, 0, 'the whole time the clock was held');
});

test('Last Bucket: only a hand picks it up, outside the pocket', () => {
  const m = lastBucketCrew();
  const { crew, a, b } = m;
  const ball = landTheBall(m);
  a.x = ball.x; a.z = ball.z; a.pocket = 25; a.pocketW = 25;   // a full bucket
  crew.flush();
  assert.deepEqual(act(crew, a, { t: 'pickup', ball: ball.id }).denied, []);
  assert.equal(a.one, 1, 'fb4-finale: the giant number');
  assert.equal(a.pocket, 25, 'the pocket is untouched');
  assert.equal(crew.balls.has(ball.id), false);
  assert.equal(crew.lastBucket.phase, 'carried');
  assert.equal(crew.lastBucket.by, a.id);
  assert.equal(crew.snapshot().players.find(p => p.id === a.id).one, 1);
  assert.ok(events(crew).find(e => e.t === 'lastbucket' && e.phase === 'carried' && e.by === a.id));
  assert.equal(b.one, false);
});

test('Last Bucket: the cart, the jackpot and helpers all skip it', () => {
  const { crew, run } = makeCrew({ venue: 5, outstanding: 10, day: 5, up: { cart: 1, helpers: 1 } });
  openShift(crew);
  const a = addPlayer(crew, 'A', CART.PARK.x - 1, CART.PARK.z);
  act(crew, a, { t: 'board' });
  const c = crew.cart, rx = c.x - Math.sin(c.yaw) * CART.REEL_AHEAD, rz = c.z - Math.cos(c.yaw) * CART.REEL_AHEAD;
  const one = restingBall(crew, rx, rz, 'one');
  assert.deepEqual(act(crew, a, { t: 'pickup', ball: one.id, cart: true }).denied, [one.id], 'the reels will not take it');
  assert.equal(c.load, 0);

  // jackpot hoover
  const other = restingBall(crew, c.x + 2, c.z + 2, 'range');
  crew.rng = () => 0.1;                                 // a jackpot
  crew.ping({ id: 99999, by: a.id, vx: 1, vy: 1, vz: 1 });
  assert.equal(crew.balls.has(other.id), false, 'the jackpot scooped the range ball');
  assert.equal(crew.balls.has(one.id), true, 'but not Ball No. 1');
  assert.equal(c.load, 1);

  // helpers
  crew.balls.delete(other.id);
  const h = crew.helpers[0];
  one.x = h.x + 1; one.z = h.z;
  const far = restingBall(crew, 60, 25, 'range');
  run(20);
  assert.equal(crew.balls.has(one.id), true, 'the helper left it alone');
  assert.equal(crew.balls.has(far.id), false, 'while the ordinary ball was collected');
});

test('Last Bucket: the carrier cannot board the cart, and a knockdown drops it', () => {
  const m = lastBucketCrew({ up: { cart: 1 } });
  const { crew, a, b } = m;
  const ball = landTheBall(m);
  a.x = ball.x; a.z = ball.z;
  act(crew, a, { t: 'pickup', ball: ball.id });
  assert.equal(a.one, 1);
  a.x = CART.PARK.x - 1; a.z = CART.PARK.z;
  assert.equal(crew.board(a), false, 'both hands are full');

  a.pocket = 2; a.pocketW = 2;
  crew.flush();
  crew.knockDown(a, 'test');
  assert.equal(a.one, false);
  const dropped = oneBall(crew);
  assert.ok(dropped && dropped.kind === 'one' && dropped.rest, 'it drops at the feet and does not fly');
  assert.ok(Math.hypot(dropped.x - a.x, dropped.z - a.z) < 1);
  assert.equal(crew.lastBucket.phase, 'down');
  assert.equal(a.grime, 1);
  assert.ok(events(crew).find(e => e.t === 'rest' && e.one === true));

  b.x = dropped.x; b.z = dropped.z;                     // a crewmate scoops it up
  assert.deepEqual(act(crew, b, { t: 'pickup', ball: dropped.id }).denied, []);
  assert.equal(b.one, 1);
  assert.equal(crew.lastBucket.by, b.id);
});

test('Last Bucket: banking it needs every online Rat within 8 m of the stand', () => {
  const m = lastBucketCrew();
  const { crew, a, b } = m;
  const ball = landTheBall(m);
  a.x = ball.x; a.z = ball.z;
  act(crew, a, { t: 'pickup', ball: ball.id });
  crew.join('Ghost');                                   // offline Rats never block
  a.x = STAND.x; a.z = STAND.z;
  b.x = 80; b.z = STAND.z; b.movedAt = crew.now();    // (moving: an idle Rat counts as present after 20 s, round 7 #10.2)
  crew.flush();
  const cash = crew.cash;
  act(crew, a, { t: 'deposit' });
  // fb4-finale: at the return the giant goes home; every giant home opens the huddle, and the huddle needs everyone.
  assert.equal(a.one, false, 'home');
  m.run(0.1);
  assert.equal(crew.lastBucket.phase, 'huddle');
  act(crew, a, { t: 'hold', on: true }); act(crew, b, { t: 'hold', on: true }); m.run(3.2);
  assert.equal(crew.lastBucket.phase, 'huddle', 'refused: B is 80 m out');
  assert.equal(crew.cash, cash);
  assert.equal(crew.endless, false);
  assert.equal(crew.phase, 'shift');

  b.x = STAND.x + 8.5; b.movedAt = crew.now();
  m.run(3.2);
  assert.equal(crew.lastBucket.phase, 'huddle', '8.5 m is too far');
  b.x = STAND.x + 7.9; b.movedAt = crew.now();
  const bv = crew.valueNow().bv;
  m.run(3.2);                                     // both still holding: the sweep fills
  assert.equal(crew.lastBucket.phase, 'done');
  near(crew.cash - cash, 1958 * bv, 0.01);
});

test('Last Bucket: banking it ends the world: outstanding 0, endless, the last line, the ending report', () => {
  const m = lastBucketCrew();
  const { crew, a, b } = m;
  const ball = landTheBall(m);
  a.x = ball.x; a.z = ball.z;
  act(crew, a, { t: 'pickup', ball: ball.id });
  a.x = STAND.x; a.z = STAND.z; b.x = STAND.x + 2;
  crew.flush();
  act(crew, a, { t: 'hold', on: true }); act(crew, b, { t: 'hold', on: true }); m.run(3.2);   // the huddle (round 6 #5)
  assert.equal(crew.outstanding, 0);
  assert.equal(crew.endless, true);
  assert.equal(crew.phase, 'report');
  assert.equal(crew.paused(), false);
  const ev = events(crew);
  const banked = ev.find(e => e.t === 'lastbucket' && e.phase === 'banked');
  assert.ok(banked && banked.by === a.id && banked.cash > 0);
  assert.ok(ev.find(e => e.t === 'pa' && e.id === 'last'));
  const r = crew.report.ending;
  assert.ok(r, 'report.ending');
  assert.equal(r.days, 5);
  assert.equal(r.banked, 1, 'Ball No. 1 (round 11: the debris that brought the count down was not banked here)');
  assert.equal(r.commendations, crew.commendations);
  assert.equal(typeof r.quotas, 'number');
  assert.equal(crew.report.quota, null, 'no performance review on the last day');
  assert.equal(crew.title(), 'Owner');
  assert.equal(crew.snapshot().title, 'Owner');
  assert.equal(crew.promoInfo(), null);

  const save = JSON.parse(JSON.stringify(crew.toSave()));
  assert.equal(save.endless, true);
  assert.equal(save.outstanding, 0);
  assert.equal(save.venue, 5);
  const back = makeCrew(save).crew;
  assert.equal(back.endless, true);
  assert.equal(back.title(), 'Owner');
});

test('Endless mode: a reveal, no quota, no Gary, and the first customer ball sets Balls Outstanding to 1', () => {
  const m = lastBucketCrew();
  const { crew, run, a, b } = m;
  const ball = landTheBall(m);
  a.x = ball.x; a.z = ball.z;
  act(crew, a, { t: 'pickup', ball: ball.id });
  a.x = STAND.x; a.z = STAND.z; b.x = STAND.x + 2;
  act(crew, a, { t: 'hold', on: true }); act(crew, b, { t: 'hold', on: true }); m.run(3.2);   // the huddle (round 6 #5)
  crew.flush();

  m.run(ENDCARD_AT + ENDCARD_HOLD + 0.5); crew.flush();   // round 14 6.7: the ending report's Ready waits for the end card
  act(crew, a, { t: 'start' }); act(crew, b, { t: 'start' });
  assert.equal(crew.phase, 'shift');
  let ev = events(crew);
  const reveal = ev.find(e => e.t === 'reveal');
  assert.ok(reveal && reveal.title === 'Owner');
  assert.ok(ev.find(e => e.t === 'pa' && e.id === 'endless'), 'playthrough 4 C4: the PA card plays with the reveal (no memo card on top)');
  const memo = ev.find(e => e.t === 'memo');
  assert.equal(memo.target, null);
  assert.equal(crew.quota, null);
  assert.equal(crew.snapshot().quota, null);
  assert.equal(crew.outstanding, 0, 'nothing out there yet');
  for (const m of crew.mats) m.next = 1e9;
  run(14.5);                                            // the reveal (council round 11: the epilogue holds the clock 14 s)
  setMud(crew, 0); run(2);                              // the morning mud kept the early birds waiting: hose it, they step on
  crew.flush();
  swing(crew);
  ev = events(crew);
  assert.equal(crew.outstanding, 1);
  assert.ok(!ev.find(e => e.t === 'pa' && e.id === 'endless'), 'it already played at the reveal');
  swing(crew);
  assert.equal(crew.outstanding, 2, 'a live count from here');
  assert.equal(paIds(crew).includes('endless'), false, 'once');
  crew.bank(5, 'x');
  assert.equal(crew.outstanding, 0, 'banking takes it down to zero, not one');
  assert.equal(crew.lastBucket.phase, 'done', 'and nothing starts a second Last Bucket');

  crew.shiftT = 600 * 0.45;
  run(1);
  assert.equal(crew.gary, null, 'Gary does not come');
  crew.shiftT = 599.99;
  run(0.5);
  assert.equal(crew.phase, 'report');
  assert.equal(crew.report.quota, null);
  assert.equal(crew.stamps, 0);
  assert.match(crew.report.tomorrow, /never ends/);
});

// ---- CCTV ---------------------------------------------------------------------------------------

test('CCTV mark: only from the Club, validated, and rate-limited per Rat', () => {
  const muni = makeCrew().crew;
  openShift(muni);
  const m0 = addPlayer(muni, 'A');
  act(muni, m0, { t: 'mark', x: 10, z: -50 });
  assert.equal(events(muni).filter(e => e.t === 'mark').length, 0, 'no cameras at the Muni');

  const { crew, clock } = makeCrew({ venue: 1 });
  openShift(crew);
  const a = addPlayer(crew, 'A'), b = addPlayer(crew, 'B');
  act(crew, a, { t: 'mark', x: 10.123, z: -50.987 });
  const ev = events(crew).filter(e => e.t === 'mark');
  assert.equal(ev.length, 1);
  assert.deepEqual({ by: ev[0].by, x: ev[0].x, z: ev[0].z, color: ev[0].color }, { by: a.id, x: 10.1, z: -51, color: a.color });
  act(crew, a, { t: 'mark', x: 20, z: -60 });
  assert.equal(events(crew).filter(e => e.t === 'mark').length, 0, 'inside the 2 s cooldown');
  act(crew, b, { t: 'mark', x: 20, z: -60 });
  assert.equal(events(crew).filter(e => e.t === 'mark').length, 1, 'the cooldown is per Rat');
  clock.t += 2100;
  act(crew, a, { t: 'mark', x: 20, z: -60 });
  assert.equal(events(crew).filter(e => e.t === 'mark').length, 1);
  clock.t += 2100;
  act(crew, a, { t: 'mark', x: NaN, z: 3 }, { t: 'mark', x: 'a', z: 3 }, { t: 'mark' });
  assert.equal(events(crew).filter(e => e.t === 'mark').length, 0, 'junk coordinates');
});

// ---- the round-2 fixes ---------------------------------------------------------------------------

test('save v2: venue, venueDay, outstanding, pendingReveal, endless, records and voiced round-trip', () => {
  const save = { venue: 3, venueDay: 4, outstanding: 123456, pendingReveal: 3, endless: false,
    records: { cash: 99.5, banked: 40, day: 12 }, voiced: ['welcome', 'cart'], debuts: ['gold'], day: 20 };
  const crew = makeCrew(save).crew;
  const back = JSON.parse(JSON.stringify(crew.toSave()));
  assert.equal(back.v, 6, 'v3 adds diveByName and lostFound; v4 (owner playtest 3) the crew gear and the wand row; v5 (round 10) the goal card; v6 (fb4-knife2) the two-tier knife row');
  assert.equal(back.venue, 3);
  assert.equal(back.venueDay, 4);
  assert.equal(back.outstanding, 123456);
  assert.equal(back.pendingReveal, 3);
  assert.equal(back.endless, false);
  assert.deepEqual(back.records, { cash: 99.5, banked: 40, day: 12 });
  assert.deepEqual(back.voiced, ['welcome', 'cart']);
  assert.deepEqual(back.debuts, ['gold']);
});

test('save: junk is cleaned', () => {
  const crew = makeCrew({ venue: 99, venueDay: -3, outstanding: 'lots', pendingReveal: 'x', endless: 'yes', voiced: [] }).crew;
  assert.equal(crew.venue, 5);
  assert.equal(crew.venueDay, 0);
  assert.equal(crew.outstanding, BALLS_OUTSTANDING);
  assert.equal(crew.pendingReveal, 0, 'REAL BUG (minor): a junk truthy pendingReveal ("x") becomes venue 1 via int(..., 1, 5) and plays a spurious Club reveal');
  assert.equal(makeCrew({ venue: -2 }).crew.venue, 0);
  assert.equal(makeCrew({ outstanding: -5 }).crew.outstanding, 0);
});

test('Balls Outstanding is a stored field: old saves derive it, bank() decrements it', () => {
  const old = makeCrew({ totals: { deposited: 1000 } }).crew;
  assert.equal(old.outstanding, BALLS_OUTSTANDING - 1000);
  const stored = makeCrew({ totals: { deposited: 1000 }, outstanding: 777 }).crew;
  assert.equal(stored.outstanding, 777, 'a stored count wins');
  assert.equal(makeCrew({ outstanding: 0 }).crew.outstanding, 0, 'zero is a real value');
  openShift(stored);
  stored.bank(7, 'x');
  assert.equal(stored.outstanding, 770);
  assert.equal(stored.snapshot().outstanding, 770);
  stored.endShift();
  assert.equal(stored.snapshot().outstanding, 770, 'the report does not subtract today twice');
  assert.equal(stored.toSave().outstanding, 770);
  assert.equal(makeCrew({ outstanding: 3, venue: 1 }).crew.outstanding, 3);
  const floor = makeCrew({ outstanding: 3, venue: 1 }).crew; openShift(floor); floor.bank(10, 'x');
  assert.equal(floor.outstanding, 0, 'below the Orbital Range it just counts down');
});

test('the pond opens with the Club: lead balls and saved sunk balls only from venue 1', () => {
  const muni = makeCrew({ pondSunk: 5 }).crew;
  assert.equal(muni.sunkCount(), 0);
  assert.equal(muni.snapshot().pond.unlocked, false);
  const club = makeCrew({ pondSunk: 5, venue: 1 }).crew;
  assert.equal(club.sunkCount(), 5);
  assert.equal(club.snapshot().pond.unlocked, true);
  near(club.valueNow().pond, 1 - 5 / POND.CLEAR_AT);
  assert.equal(POND.FROM_VENUE, 1);

  const kindAt = venue => {
    const { crew } = makeCrew({ venue, day: 1, voiced: ['welcome'] });
    openShift(crew);
    crew.rng = () => 0.01;                              // under LEAD_CHANCE
    swing(crew);
    return events(crew).find(e => e.t === 'spawn').kind;
  };
  assert.equal(kindAt(1), 'lead');
  assert.notEqual(kindAt(0), 'lead', 'no lead balls at the Muni, even on a lucky roll');
});

test('splitters through the cart, the jackpot and helpers load as 3', () => {
  const { crew, run } = makeCrew({ up: { cart: 1, helpers: 1 } });
  openShift(crew);
  const a = addPlayer(crew, 'A', CART.PARK.x - 1, CART.PARK.z);
  act(crew, a, { t: 'board' });
  const c = crew.cart, r = { x: c.x - Math.sin(c.yaw) * CART.REEL_AHEAD, z: c.z - Math.cos(c.yaw) * CART.REEL_AHEAD };
  assert.deepEqual(act(crew, a, { t: 'pickup', ball: restingBall(crew, r.x, r.z, 'splitter').id, cart: true }).denied, []);
  assert.equal(c.load, 3);
  assert.equal(c.loadW, 3);
  assert.equal(crew.stats.picked, 3);
  assert.equal(crew.stats.carted, 3);

  crew.rng = () => 0.1;                                 // jackpot
  restingBall(crew, c.x + 2, c.z + 2, 'splitter');
  crew.ping({ id: 99999, by: a.id, vx: 1, vy: 1, vz: 1 });
  assert.equal(c.load, 6);
  assert.equal(c.loadW, 6);
  const jack = events(crew).find(e => e.t === 'ping' && e.prize === 'jackpot');
  assert.equal(jack.n, 3);

  const h = crew.helpers[0];
  const s = restingBall(crew, 60, 25, 'splitter');
  h.x = 60; h.z = 25;
  run(0.5);
  assert.equal(crew.balls.has(s.id), false);
  assert.equal(h.pocket, 3);
  assert.equal(h.pocketW, 3);
});

test('a banked splitter counts as 3 balls', () => {
  const { crew } = makeCrew({ up: { cart: 1 } });
  openShift(crew);
  crew.cart.load = 3; crew.cart.loadW = 3; crew.cart.mud = 0;
  crew.cart.x = STAND.x + 2; crew.cart.z = STAND.z + 2;
  for (let i = 0; i < 32; i++) crew.tick(0.05);   // the hopper tips for 1.5 s (owner playtest 3 §5.3)
  assert.equal(crew.stats.deposited, 3);
  assert.equal(crew.outstanding, BALLS_OUTSTANDING - 3);
  assert.equal(crew.cash, 5.61, '3 x BV 1.87 (the one price), a spotless cart x1');
});

test('a diver surfacing with a bag keeps the kinds\' weights', () => {
  const { crew, run } = makeCrew({ venue: 1, day: 3 });
  openShift(crew);
  const a = addPlayer(crew, 'A', POND.x, POND.z);
  run(0.1);
  assert.equal(a.diving, true);
  crew.sinkNew('lead', a); crew.sinkNew('gold', a);
  const ids = [...crew.balls.values()].filter(b => b.sunk).map(b => b.id);
  const sunkBefore = ids.length;
  for (const id of ids) { const b = crew.balls.get(id); a.x = b.x; a.z = b.z; act(crew, a, { t: 'pickup', ball: id, pond: true }); }   // lead and gold roll into the Deep End
  assert.equal(a.bag, sunkBefore);
  assert.deepEqual(a.bagKinds.slice().sort(), ['gold', 'lead']);
  a.x = POND.DOCK.x; a.z = POND.DOCK.z + 4;
  run(0.1);
  assert.equal(a.diving, false);
  assert.equal(a.pocket, 2);
  assert.equal(a.pocketW, 13, 'lead x3 + gold x10');
  assert.deepEqual(a.bagKinds, []);
});

test('a gasping diver\'s bag re-sinks with its original kinds', () => {
  const { crew, run } = makeCrew({ venue: 1, day: 3 });
  openShift(crew);
  const a = addPlayer(crew, 'A', POND.x, POND.z);
  run(0.1);
  crew.sinkNew('lead', a); crew.sinkNew('gold', a); crew.sinkNew('lead', a);
  for (const b of [...crew.balls.values()].filter(b => b.sunk)) { a.x = b.x; a.z = b.z; act(crew, a, { t: 'pickup', ball: b.id, pond: true }); }
  assert.equal(a.bag, 3);
  assert.deepEqual(a.bagKinds.slice().sort(), ['gold', 'lead', 'lead']);
  assert.equal(crew.sunkCount(), 0);
  crew.flush();
  a.air = 0.01;
  run(0.1);
  assert.equal(a.diving, false);
  assert.ok(events(crew).find(e => e.t === 'gasp'));
  assert.equal(a.bag, 0);
  assert.deepEqual(a.bagKinds, []);
  const kinds = [...crew.balls.values()].filter(b => b.sunk).map(b => b.kind).sort();
  assert.deepEqual(kinds, ['gold', 'lead', 'lead'], 'lead stays lead and gold stays gold');
});

test('a splitter fished out of the pond is worth three (council round 2, section 1.2 item 4 lists pondPickup)', () => {
  const { crew, run } = makeCrew({ venue: 1, day: 8 });
  openShift(crew);
  const a = addPlayer(crew, 'A', POND.x, POND.z);
  run(0.1);
  crew.sinkNew('splitter', a);
  const b = [...crew.balls.values()].find(x => x.sunk);
  act(crew, a, { t: 'pickup', ball: b.id, pond: true });
  assert.equal(a.bag, 3, 'REAL BUG: pondPickup() still banks a splitter as one ball of weight 1; the council doc lists pondPickup() among the paths that must load 3');
  assert.equal(a.bagW, 3);
});

test('prices scale with the Rats who are online, not everyone in the grace window', () => {
  const { crew } = makeCrew();
  const a = addPlayer(crew, 'A');
  crew.join('B'); crew.join('C');                       // dropped a moment ago: still in the roster
  assert.equal(crew.players.size, 3);
  assert.equal(crew.onlineCount(), 1);
  crew.cash = 1000;
  const flushed = events(crew);
  assert.ok(flushed);
  act(crew, a, { t: 'buy', id: 'helpers' });
  const ev = events(crew).find(e => e.t === 'buy');
  assert.equal(ev.price, 60, 'one Rat online: the solo price, not x1.8');
  assert.equal(crew.cash, 940);
  assert.equal(crew.promoInfo().fee, 2500);
});

// ---- council round 4, build item 1: Gary counts only the mats in play --------------------
test('Gary\'s mats check ignores mats that are not in play (solo uses 6 of 10)', () => {
  const { crew } = (() => { const clock = { t: 1_000_000 }; return { crew: new Crew('GARYM', null, { shiftSecs: 600, seed: 5, now: () => clock.t }) }; })();
  const p = crew.join('Solo'); crew.connect(p);
  for (const k of Object.keys(crew.fixtures)) crew.fixtures[k] = 0;
  assert.equal(crew.inspect('mats'), true);
  for (let i = 6; i < 10; i++) crew.fixtures['mat' + i] = 1;            // four filthy mats nobody plays
  assert.equal(crew.inspect('mats'), true, 'mats 6-9 are not counted solo');
  for (let i = 0; i < 2; i++) crew.fixtures['mat' + i] = 1;             // 2 of 6 active are filthy: 4/6 < 0.8
  assert.equal(crew.inspect('mats'), false);
});

// ---- round 4 item 12: the endless target (record pace) --------------------------------------------
test('Endless target: snapshot.pace is record pace in endless, null otherwise, and scales with shiftT', () => {
  const e = makeCrew({ venue: 5, endless: true, day: 9, records: { cash: 400, banked: 10, day: 4, yesterday: { cash: 400 } } }, 600);   // council round 11 #6: the race is yesterday
  openShift(e.crew);
  assert.equal(e.crew.snapshot().quota, null);
  e.crew.shiftT = 0;
  assert.equal(e.crew.snapshot().pace.now, 0);
  assert.equal(e.crew.snapshot().pace.record, 400);
  e.crew.shiftT = 150;
  near(e.crew.snapshot().pace.now, 100);
  e.crew.shiftT = 300;
  near(e.crew.snapshot().pace.now, 200);
  e.crew.stats.cash = 55;
  assert.equal(e.crew.snapshot().pace.cash, 55);
  const plain = makeCrew({ venue: 5, day: 9, outstanding: 10, records: { cash: 400, banked: 10, day: 4 } }, 600);
  openShift(plain.crew);
  assert.equal(plain.crew.snapshot().pace, null, 'not endless');
  const noRec = makeCrew({ venue: 5, endless: true, day: 9 }, 600);
  openShift(noRec.crew);
  assert.equal(noRec.crew.snapshot().pace, null, 'no record yet');
});

test('round 6 #5: the Gary huddle flag is unchanged by the ring (no hold needed, holding alone is not enough)', () => {
  const verdictWith = (place, holdIt) => {
    const { crew } = makeCrew({ day: 5, voiced: ['welcome'] });
    openShift(crew);
    const a = addPlayer(crew, 'A', STAND.x, STAND.z), b = addPlayer(crew, 'B', STAND.x + 3, STAND.z);
    place(a, b);
    if (holdIt) { act(crew, a, { t: 'hold', on: true }); act(crew, b, { t: 'hold', on: true }); }
    crew.gary = { phase: 'drive', t: 0, pause: 0, stop: 0, x: 26, z: 10, yaw: 0, fails: 0, checks: [] };
    crew.garyStops = () => [{ id: 'stand', x: 26, z: 10 }];
    crew.flush();
    assert.equal(crew.snapshot().gary.to, 'stand', 'the snapshot says where he is headed (the Board countdown)');
    // fb-gary: he honks until the crew is in (or the timeout), speaks, then gives the verdict
    let v = null;
    for (let i = 0; i < 700 && !v; i++) { crew.stepGary(0.1); v = events(crew).find(e => e.t === 'verdict'); }
    return v;
  };
  assert.equal(verdictWith(() => {}, false).huddle, true, 'all within 8 m: a huddle, nobody held anything');
  assert.equal(verdictWith((a, b) => { b.x = STAND.x + 20; }, true).huddle, false, 'holding Use away from the stand does not count');
  assert.equal(verdictWith(() => {}, true).huddle, true);
});

// ---- council round 13 #7b (builder 3): Gary in the Lift, on one clock -------------------------------------------------
import { newReveal, revealStep, revealStory as revealStoryR, cueReady as cueReadyR, REVEAL_SHOT as RS } from '../web/js/revealclock.js';
import { createStoryCard as createStoryCard13 } from '../web/js/storycard.js';
import { MAP as MAP13 } from '../web/js/map.js';
test('13 #7b: at 1 fps and at 60 fps, "Gary rides the Lift" is up while the camera is within 30 m of the Lift', () => {
  // round2.js's poses: the player's view at clock-in, the reveal pose (20, 6, 22), the Lift shot (LIFT + (12, ~5, 9)).
  const FROM = { x: 29.4, z: 4 }, POSE = { x: 20, z: 22 }, SHOT = { x: MAP13.LIFT.x + 12, z: MAP13.LIFT.z + 9 };
  const lerp = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });
  for (const fps of [1, 60]) {
    let t = 0;
    const r = newReveal(5, 0);
    const card = createStoryCard13({ sayer: null, now: () => t, tick: 0, cueReady: cue => cueReadyR(r, cue, t), onStory: d => revealStoryR(r, d) });
    card.add('promo:5');
    let seen = null, done = false;
    for (let f = 0; f < 40 * fps && !done; f++) {
      t = f / fps;
      const { w, s } = revealStep(r, t);
      card.step();
      const cam = lerp(FROM, lerp(POSE, SHOT, s), w);
      if (card.card?.line?.startsWith('Gary rides the Lift')) seen ??= Math.hypot(cam.x - MAP13.LIFT.x, cam.z - MAP13.LIFT.z);
      done = !card.up && seen != null;
    }
    assert.ok(seen != null, `${fps} fps: card 2 played`);
    assert.ok(seen <= 30, `${fps} fps: the camera is ${seen.toFixed(1)} m from the Lift during card 2`);
  }
});
test('13 #7b: a cued card waits for its pose, at most CUE_WAIT s; with no reveal it never waits', () => {
  let t = 0, ready = false;
  const card = createStoryCard13({ sayer: null, now: () => t, tick: 0, cueReady: () => ready });
  card.add('promo:5'); card.step();
  assert.equal(card.card.line, 'I always wanted to see it.');
  t = 4.05; card.step();
  assert.equal(card.card, null, 'card 2 waits on the lift cue'); assert.equal(card.waiting, true);
  t = 4.05 + RS.CUE_WAIT + 0.01; card.step();
  assert.match(card.card.line, /^Gary rides the Lift/, 'shown after CUE_WAIT whatever');
  assert.equal(cueReadyR(null, 'lift'), true);
});
