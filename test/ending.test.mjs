// The ending fix pack (council round 5, §2.1: Q1–Q7) and the Ready Up signature hold (Q4).
// Built from the council's repro scripts against the real Crew.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { POND, inPond, SIM } from '../web/js/sim.js';
import { LIFT, ORBIT, debrisSpot, diveTiers } from '../web/js/orbit.js';

function room(save, players = ['A']) {
  let t = 0;
  const c = new Crew('END', save, { now: () => t * 1000, seed: 5 });
  const run = secs => { for (let i = 0; i < Math.round(secs * 10); i++) { t += 0.1; for (const p of c.players.values()) if (p.online > 0) p.seenAt = t * 1000; c.tick(0.1); c.events = []; } };
  const ps = players.map(n => { const p = c.join(n); c.connect(p); return p; });
  return { c, run, ps, clock: () => t, advance: s => { t += s; } };
}
// fb4-finale: the giants are kind 'one' (one per Rat online, giantrules.js); Ball No. 1 is no 1.
const one = c => [...c.balls.values()].find(b => b.kind === 'one' && (b.no ?? 1) === 1) ?? [...c.balls.values()].find(b => b.kind === 'one');
const giants = c => [...c.balls.values()].filter(b => b.kind === 'one');
const landed = c => giants(c).length > 0 && giants(c).every(b => b.rest);
const toStand = p => { p.x = SIM.STAND.x; p.z = SIM.STAND.z; };
const hold = (c, p, on = true) => c.input(p, { a: [{ t: 'hold', on }] });   // Use held (Ⓐ / Space / click)
const done = c => c.lastBucket?.phase === 'done';
// Walk A to every giant on the field in turn (Ball No. 1 among them), pick it up and carry it home to the stand.
// fb4-finale: the huddle opens once every giant is home; a giant in hand is home once its carrier reaches the return.
function carryHome(c, a) {
  const bs = giants(c); assert.ok(bs.length, 'Ball No. 1 is on the field');
  if (a.one) { toStand(a); c.deposit(a); }
  for (const b of bs) { a.x = b.x; a.z = b.z; assert.ok(c.pickup(a, b.id), 'picked up'); toStand(a); c.deposit(a); }
  toStand(a);
}
// ...and bank it: the huddle (council round 6 #5), every online Rat holding Use for 3 s.
function bankOne(c, a, run) {
  carryHome(c, a);
  for (const p of c.online()) hold(c, p);
  run(3.2);
  return done(c);
}

test('Q1: the countdown hitting 1 at the bell starts the Last Bucket next morning, and the sweep keeps Ball No. 1', () => {
  const { c, run, ps: [a] } = room({ day: 30, venue: 5, venueDay: 2, outstanding: 4, up: { cart: 1 } });
  c.readyUp(a); run(1);
  c.shiftT = c.shiftSecs - 0.05; run(0.2);
  assert.equal(c.phase, 'report');
  c.countDebris(1);   // round 11: the bell lands the last debris (orbit.mjs endShift): the countdown hits 1 at the report
  assert.equal(c.outstanding, 1);
  assert.equal(c.lastBucket, null, 'not begun under the report card');
  run(12);
  assert.equal(one(c), undefined, 'no Ball No. 1 lands during the report');
  c.readyUp(a); run(1);
  assert.equal(c.phase, 'shift');
  assert.ok(c.lastBucket && c.lastBucket.phase !== 'done', 'the Last Bucket begins this morning');
  run(20);
  assert.ok(one(c), 'Ball No. 1 came home');
  assert.ok(bankOne(c, a, run), 'banked');
  assert.equal(c.phase, 'report');
  assert.ok(c.report.ending, 'the ending played');
});

test('Q1: the night crew\'s sweep never takes Ball No. 1', () => {
  const { c, run, ps: [a] } = room({ day: 30, venue: 5, venueDay: 2, outstanding: 5 });
  c.readyUp(a); run(1);
  const b = c.addBall({ x: 0, y: SIM.BALL_R, z: -40, vx: 0, vy: 0, vz: 0, kind: 'one' }); b.rest = true;
  c.addBall({ x: 2, y: SIM.BALL_R, z: -40, vx: 0, vy: 0, vz: 0, kind: 'range' });
  c.endShift(); c.startShift();
  assert.ok(c.balls.has(b.id), 'Ball No. 1 kept');
  assert.equal([...c.balls.values()].filter(o => !o.sunk && o.kind !== 'one').length, 0, 'everything else swept');
});

test('Q1: a lost Ball No. 1 is sent again while the Last Bucket is active (the clock can\'t hold for ever)', () => {
  const { c, run, ps: [a] } = room({ day: 30, venue: 5, venueDay: 2, outstanding: 2 });
  c.readyUp(a); run(1);
  a.pocket = 1; a.pocketW = 1; toStand(a); c.deposit(a); c.countDebris(1); run(12);
  const b = one(c); assert.ok(b);
  c.balls.delete(b.id);                         // any future lost-ball path
  run(1);
  assert.ok(one(c) && one(c).y > 5 && !one(c).rest, 'fb4-finale: self-healed: it is falling again');
  run(20);
  assert.ok(one(c)?.rest, 'it fell again');
  assert.equal(c.lastBucket.phase, 'down');
  assert.ok(bankOne(c, a, run));
});

test('Q2: a Rat on the EVA when the Last Bucket begins is brought down, and the huddle completes', () => {
  const { c, run, ps: [a, b] } = room({ day: 30, venue: 5, venueDay: 2, outstanding: 3, mods: { orbit: { d: [1, 2, 3], n: 4 } } }, ['A', 'B']);
  c.readyUp(a); run(1);
  assert.equal(c.phase, 'shift');
  b.x = LIFT.x + 0.8; b.z = LIFT.z; c.input(b, { a: [{ t: 'lift' }] }); run(ORBIT.RIDE + 1);
  const st = c.mods.state('orbit');
  assert.equal(st.riders.get(b.id)?.ph, 'out');
  st.riders.get(b.id).bag.push(7);              // a piece of debris in the bag: it lands with them
  a.pocket = 5; a.pocketW = 5; toStand(a); c.deposit(a); c.countDebris(1);   // the last balls: Ball No. 1 begins
  assert.ok(c.lastBucket);
  run(ORBIT.RIDE + 1);
  assert.equal(st.riders.has(b.id), false, 'B landed within the ride time');
  assert.equal(b.pocket, 1, 'the bag came home');
  for (let i = 0; i < 30 && !landed(c); i++) run(1);   // fb4-finale: both giants down (one per Rat)
  toStand(b);
  assert.ok(bankOne(c, a, run), 'the huddle completes');
});

test('Q3: Ball No. 1\'s payout stays out of the crew record (the endless pace target)', () => {
  const { c, run, ps: [a] } = room({ day: 30, venue: 5, venueDay: 2, outstanding: 2, records: { cash: 1000, banked: 1, day: 3 } });
  c.readyUp(a); run(1);
  a.pocket = 1; a.pocketW = 1; toStand(a); c.deposit(a); c.countDebris(1); run(15);
  const before = c.stats.cash;
  const bv = c.valueNow().bv;
  assert.ok(bankOne(c, a, run));
  assert.ok(c.endless);
  assert.ok(c.stats.cash > before + 1000 * bv, 'the day did pay Ball No. 1');
  assert.ok(c.records.cash < 1000 * bv, `record ${c.records.cash} excludes the payout`);
  assert.equal(c.records.cash, Math.max(1000, before), 'the record is the day\'s takings without Ball No. 1');
});

test('Q6: Ball No. 1 dropped in the pond lands on the dock instead (knockdown and leaving)', () => {
  const { c, run, ps: [a, b] } = room({ day: 30, venue: 5, venueDay: 2, outstanding: 5 }, ['A', 'B']);
  c.readyUp(a); run(1);
  a.one = true; a.x = POND.x; a.z = POND.z; assert.ok(inPond(a));
  c.knockDown(a);
  let ball = one(c);
  assert.ok(ball && !inPond(ball), 'knocked flat in the pond: Ball No. 1 is on the shore');
  c.balls.delete(ball.id);
  b.one = true; b.x = POND.x + 1; b.z = POND.z; c.removePlayer(b);
  ball = one(c);
  assert.ok(ball && !inPond(ball), 'left in the pond: Ball No. 1 is on the shore');
  a.down = 0; a.x = ball.x; a.z = ball.z; run(0.2);
  assert.equal(a.diving, false);
  assert.ok(c.pickup(a, ball.id), 'and anyone can pick it up');
});

test('Q5: a cart or Gary can\'t run over a Rat floating on the EVA (a Rat on the grass there still goes flying)', () => {
  const { c, run, ps: [a, b, g] } = room({ day: 30, venue: 5, venueDay: 2, outstanding: 50, up: { cart: 1 } }, ['A', 'B', 'G']);
  c.readyUp(a); run(1);
  b.x = LIFT.x + 0.8; b.z = LIFT.z; c.input(b, { a: [{ t: 'lift' }] }); run(ORBIT.RIDE + 1);
  assert.equal(c.mods.state('orbit').riders.get(b.id)?.ph, 'out');
  // The cart: drive A through the rider's ground spot.
  assert.ok(c.board(Object.assign(a, { x: c.carts[0].x, z: c.carts[0].z })));
  b.x = LIFT.x + 6; b.z = LIFT.z + 6;           // floating out in the disc, over open grass
  const cart = c.carts[0]; cart.x = b.x - 2; cart.z = b.z; cart.movedAt = c.now() - 200;
  g.x = b.x; g.z = b.z; g.down = 0;             // the control: G stands on the grass under B
  c.driveTo(a, { x: b.x, z: b.z, yaw: 0 }, c.now());
  assert.ok(g.down > 0, 'the cart did run over the spot');
  assert.equal(b.down, 0, 'the cart passed underneath');
  // Gary: drives straight through.
  c.gary = { phase: 'drive', pause: 0, stop: 0, x: b.x - 0.5, z: b.z, yaw: 0, fails: 0, checks: [] };
  c.garyStops = () => [{ id: 'sign', x: b.x + 10, z: b.z }];
  g.down = 0; g.x = b.x; g.z = b.z;
  c.stepGary(0.1);
  assert.ok(g.down > 0, 'Gary did run over the spot');
  assert.equal(b.down, 0, 'Gary passed underneath');
  assert.equal(c.mods.state('orbit').riders.get(b.id)?.ph, 'out', 'still floating');
});

test('Q7: a Rat who leaves with a treasure puts it back in the Deep End', () => {
  const { c, run, ps: [a, b] } = room({ day: 30, venue: 2, venueDay: 2 }, ['A', 'B']);
  c.readyUp(a); run(1);
  c.treasure = null; b.treasure = 'keys';
  c.removePlayer(b);
  assert.ok(c.treasure && c.treasure.id === 'keys', 'the treasure is back down there');
});

test('Q4: Ready Up holds while a promotion waits on signatures, then the promotion goes through', () => {
  const { c, run, ps: [a, b] } = room({ day: 10, venue: 1, venueDay: 3, stamps: 10, cash: 1e9 }, ['A', 'B']);
  c.readyUp(a); run(1);
  c.endShift();
  assert.ok(c.promoInfo().ready, 'a promotion is ready');
  c.readyUp(a);                                  // A mashes "Clock in"
  run(25);
  assert.equal(c.phase, 'report', 'the 20 s timer holds for the signatures');
  assert.deepEqual(c.awaitingSignatures(), { n: 0, of: 2 });
  assert.ok(c.sign(a, true)); run(1);
  assert.equal(c.phase, 'report');
  assert.ok(c.sign(b, true));
  assert.equal(c.venue, 2, 'promoted');
  run(0.5);
  assert.equal(c.phase, 'shift', 'and the held timer lets the shift start');
});

test('Q4: without a promotion, the 20 s Ready Up timer still starts the shift', () => {
  const { c, run, ps: [a] } = room({ day: 10, venue: 1, venueDay: 3, stamps: 0 }, ['A', 'B']);
  c.readyUp(a); run(1);
  c.endShift();
  c.readyUp(a); run(21);
  assert.equal(c.phase, 'shift');
});

test('playtest: the Rat who carries Ball No. 1 is credited, and an idle Rat cannot stall the huddle', () => {
  const { c, run, ps: [a, b] } = room({ day: 30, venue: 5, venueDay: 2, outstanding: 2 }, ['A', 'B']);
  c.readyUp(a); c.readyUp(b); run(1);
  a.pocket = 1; a.pocketW = 1; toStand(a); c.deposit(a); c.countDebris(1);   // round 11: only debris counts down here
  for (let i = 0; i < 60 && !landed(c); i++) run(1);
  b.x = -40; b.z = -100; b.movedAt = c.now();        // B is away and just moved: the huddle waits
  assert.equal(bankOne(c, a, run), false, 'B is not at the stand yet');
  b.movedAt = c.now() - 61_000;                       // B has not moved for a minute: counted present
  run(3.2);
  assert.ok(done(c), 'an idle Rat no longer stalls the ending (and counts as holding)');
  assert.equal(a.shift.banked >= 1, true, 'the carrier banked it');
  assert.ok(a.shift.cash > 0, 'and gets the payout on the end card');
});

// ---- the huddle beat (council round 6 #5): written before the code, the softlock cases first ----------------------
// A crew whose Ball No. 1 has landed and is in A's hands at the stand, every Rat at the stand and freshly moved.
function huddleRoom(names = ['A', 'B']) {
  const r = room({ day: 30, venue: 5, venueDay: 2, outstanding: 2 }, names);
  const { c, run, ps } = r;
  for (const p of ps) c.readyUp(p);
  run(1);
  const [a] = ps;
  a.pocket = 1; a.pocketW = 1; toStand(a); c.deposit(a); c.countDebris(1);   // round 11: only debris counts down here
  for (let i = 0; i < 60 && !landed(c); i++) run(1);
  carryHome(c, a);
  for (const p of ps) { toStand(p); p.movedAt = c.now(); }
  run(0.1);
  assert.equal(c.lastBucket.phase, 'huddle', 'the carrier at the stand starts the huddle');
  return r;
}
const snapLB = c => c.snapshot().lastBucket;

test('huddle: no bank before 3.0 s of everyone holding (the bucket button alone does nothing)', () => {
  const { c, run, ps: [a, b] } = huddleRoom();
  c.deposit(a);
  assert.ok(!done(c), 'a deposit does not bank it any more');
  hold(c, a); run(3.5);
  assert.ok(!done(c), 'B is not holding');
  assert.equal(snapLB(c).sweep, 0);
  hold(c, b); run(2.8);
  assert.ok(!done(c), 'not before 3 s');
  assert.ok(snapLB(c).sweep > 2.5, 'the sweep is filling');
  assert.deepEqual([...snapLB(c).held].sort(), [a.id, b.id].sort());
  run(0.3);
  assert.ok(done(c), 'banked at 3 s');
  assert.equal(c.phase, 'report');
  assert.ok(a.shift.cash > 0, 'the carrier is credited');
});

test('huddle: a release at 2.9 s resets the sweep', () => {
  const { c, run, ps: [a, b] } = huddleRoom();
  hold(c, a); hold(c, b); run(2.9);
  hold(c, b, false); run(0.1);
  assert.equal(snapLB(c).sweep, 0, 'reset');
  hold(c, b); run(2.9);
  assert.ok(!done(c), 'a fresh 3 s');
  run(0.2);
  assert.ok(done(c));
});

test('huddle: walking out of the ring mid-sweep resets it too', () => {
  const { c, run, ps: [a, b] } = huddleRoom();
  hold(c, a); hold(c, b); run(2);
  b.x = SIM.STAND.x + 12; b.movedAt = c.now(); run(0.1);
  assert.equal(snapLB(c).sweep, 0);
  assert.ok(!snapLB(c).in.includes(b.id), 'B\'s slot is empty');
  toStand(b); run(3.1);
  assert.ok(done(c), 'still holding when they come back');
});

test('huddle: an idle (AFK) Rat counts as present and holding', () => {
  const { c, run, ps: [a, b] } = huddleRoom();
  b.x = -40; b.z = -100; b.movedAt = c.now() - 61_000;   // AFK across the field for a minute
  hold(c, a); run(3.1);
  assert.ok(done(c));
});

test('huddle: a Rat who joins mid-sweep adds a slot and resets it', () => {
  const { c, run, ps: [a, b] } = huddleRoom();
  hold(c, a); hold(c, b); run(2);
  const n = c.join('Late'); c.connect(n); n.movedAt = c.now();
  run(0.1);
  assert.equal(snapLB(c).slots.length, 3, 'a third slot');
  assert.equal(snapLB(c).sweep, 0, 'reset');
  run(3);
  assert.ok(!done(c), 'the newcomer has to hold too');
  toStand(n); hold(c, n); run(3.1);
  assert.ok(done(c));
});

test('huddle: a Rat who leaves mid-sweep removes their slot (and an offline Rat never blocks)', () => {
  const { c, run, ps: [a, b, d] } = huddleRoom(['A', 'B', 'D']);
  hold(c, a); hold(c, b); run(2);
  assert.equal(snapLB(c).sweep, 0, 'D is not holding');
  c.removePlayer(d); run(0.1);
  assert.equal(snapLB(c).slots.length, 2, 'D\'s slot is gone');
  run(3.1);
  assert.ok(done(c));
});

test('huddle: a Rat who disconnects mid-sweep frees the ring as well', () => {
  const { c, run, ps: [a, b, d] } = huddleRoom(['A', 'B', 'D']);
  hold(c, a); hold(c, b); hold(c, d); run(2);
  c.disconnect(d); run(0.1);
  assert.equal(snapLB(c).slots.length, 2);
  assert.ok(snapLB(c).sweep < 0.5, 'the ring changed: the sweep starts again');
  run(3.1);
  assert.ok(done(c));
});

// fb4-finale: nobody carries a giant in the huddle (every one is home), so these are about the carry now.
test('carry: a ball hitting a carrier drops their giant at their feet and the phase goes back to down; picking it up resumes', () => {
  const r = room({ day: 30, venue: 5, venueDay: 2, outstanding: 2 }, ['A', 'B']);
  const { c, run, ps: [a, b] } = r;
  c.readyUp(a); c.readyUp(b); run(1);
  a.pocket = 1; a.pocketW = 1; toStand(a); c.deposit(a); c.countDebris(1);
  for (let i = 0; i < 60 && !landed(c); i++) run(1);
  const g = one(c); a.x = g.x; a.z = g.z; assert.ok(c.pickup(a, g.id)); run(0.1);
  assert.equal(c.lastBucket.phase, 'carried');
  assert.equal(a.one, 1, 'A has Ball No. 1');
  c.addBall({ x: a.x - 3, y: 1, z: a.z, vx: 30, vy: 0, vz: 0, kind: 'range', by: b.id });
  run(0.3);
  assert.ok(a.down > 0, 'the carrier was hit');
  assert.equal(a.one, false);
  assert.equal(c.lastBucket.phase, 'down');
  const ball = one(c); assert.ok(ball && Math.hypot(ball.x - a.x, ball.z - a.z) < 1, 'Ball No. 1 lies at their feet');
  assert.equal(ball.no, 1, 'still Ball No. 1');
  b.x = ball.x; b.z = ball.z; assert.ok(c.pickup(b, ball.id), 'anyone may pick it up'); run(0.1);
  assert.equal(c.lastBucket.phase, 'carried');
  toStand(b); run(0.1);
  assert.deepEqual(c.lastBucket.home, [1], 'walking it to the return puts it home');
  assert.equal(c.lastBucket.oneBy, b.id, 'and B gets the credit for Ball No. 1');
  assert.equal(c.lastBucket.phase, 'down', 'one giant is still out there');
});

test('huddle: a Rat walking out of the ring mid-sweep resets it; going offline frees their slot', () => {
  const { c, run, ps: [a, b] } = huddleRoom();
  hold(c, a); hold(c, b); run(1);
  a.x = SIM.STAND.x + 20; a.movedAt = c.now(); run(0.1);
  assert.equal(c.lastBucket.phase, 'huddle', 'every giant is still home: the huddle stays open');
  assert.equal(snapLB(c).sweep, 0, 'the sweep starts again');
  run(4);
  assert.ok(!done(c));
  c.disconnect(a); run(3.2);
  assert.ok(done(c), 'an offline Rat has no slot: B banks it');
});

test('huddle: solo banks after 3 s of holding alone', () => {
  const { c, run, ps: [a] } = huddleRoom(['A']);
  hold(c, a); run(2.9);
  assert.ok(!done(c));
  run(0.2);
  assert.ok(done(c));
  assert.ok(c.endless);
});

test('huddle: the self-heal still recovers a lost ball', () => {
  const { c, run, ps: [a] } = room({ day: 30, venue: 5, venueDay: 2, outstanding: 2 });
  c.readyUp(a); run(1);
  a.pocket = 1; a.pocketW = 1; toStand(a); c.deposit(a); c.countDebris(1);
  for (let i = 0; i < 60 && !landed(c); i++) run(1);
  const g = one(c); a.x = g.x; a.z = g.z; assert.ok(c.pickup(a, g.id)); run(0.1);
  a.one = false;                                  // any future lost-ball path
  run(0.2);
  assert.ok(one(c) && one(c).y > 5, 'fb4-finale: self-healed: Ball No. 1 falls again');
  run(20);
  assert.ok(one(c)?.rest, 'it fell again');
  assert.ok(bankOne(c, a, run), 'and the huddle banks it');
});

// ---- round 7 #5: clear the sky (Ball No. 1 won't fall through more than ORBIT.SKY_CLEAR pieces of debris) ----------
const ids = n => Array.from({ length: n }, (_, i) => i);
function skyRoom(debris = 30, extra = {}, players = ['A']) {
  const r = room({ day: 30, venue: 5, venueDay: 2, outstanding: 1, mods: { orbit: { d: ids(debris), n: debris } }, ...extra }, players);
  r.c.readyUp(r.ps[0]); r.run(1);
  return { ...r, st: r.c.mods.state('orbit') };
}
const clearTo = (st, n) => { for (const id of [...st.debris].slice(n)) st.debris.delete(id); };

test('sky: at 1 outstanding with 30 debris the phase is sky, the clock runs, no orbit shots, and the tether winches', () => {
  const { c, run, st } = skyRoom(30, { up: { tether: 1 } });
  assert.equal(c.lastBucket?.phase, 'sky');
  assert.equal(c.paused(), false);
  assert.equal(c.working(), true);
  assert.equal(c.snapshot().lastBucket.debris, st.debris.size);
  const t0 = c.shiftT, orbited = c.stats.orbited ?? 0, before = st.debris.size;
  run(60);
  assert.ok(c.shiftT > t0 + 50, 'the clock ran');
  assert.equal(c.stats.orbited ?? 0, orbited, 'no orbit shots while the Last Bucket is on');
  assert.ok(st.debris.size <= before - 6, 'the tether winched');
  assert.equal(one(c), undefined, 'Ball No. 1 has not fallen yet');
});

test('sky: the ball falls once debris is at 15 or fewer (16 holds it)', () => {
  const { c, run, st, ps: [a] } = skyRoom(30);
  clearTo(st, 16); run(5);
  assert.equal(c.lastBucket.phase, 'sky');
  clearTo(st, 15); run(0.2);
  assert.equal(c.lastBucket.phase, 'falling');
  assert.equal(c.paused(), true, 'the clock holds again for the fall');
  run(20);
  assert.ok(one(c), 'Ball No. 1 came home');
  assert.ok(bankOne(c, a, run), 'and the huddle banks it');
});

test('sky: a clear sky at 1 outstanding drops the ball at once (the tether crew never sees the gate)', () => {
  const { c } = skyRoom(15);
  assert.equal(c.lastBucket.phase, 'falling');
});

test('playthrough 3 #3: the sky at the bell holds the clock; cleared inside the hold, the finale runs on to the bank', () => {
  const { c, run, st, ps: [a] } = skyRoom(30);
  c.shiftT = c.shiftSecs - 0.05; run(30);
  assert.equal(c.phase, 'shift', 'the bell waits on the sky');
  assert.equal(c.shiftT, c.shiftSecs, 'the clock holds at 0:00');
  assert.equal(c.working(), true, 'the Lift and the tether still work');
  clearTo(st, 15); run(0.2);
  assert.equal(c.lastBucket.phase, 'falling');
  run(20);
  assert.equal(c.phase, 'shift', 'no bell while Ball No. 1 comes home');
  assert.ok(bankOne(c, a, run), 'the huddle banks it');
  assert.ok(c.report?.ending, 'the ending, not a morning');
});

test('sky: the hold is capped at 90 s (nobody rides): a normal report, and the next morning reopens the gate', () => {
  const { c, run, ps: [a] } = skyRoom(30);
  c.shiftT = c.shiftSecs - 0.05; run(89);
  assert.equal(c.phase, 'shift', 'still holding at 89 s');
  run(1.5);
  assert.equal(c.phase, 'report', 'the cap rings the bell');
  assert.equal(c.report.quota, null, 'no review at the Orbital');
  assert.ok(!c.report.ending);
  assert.equal(c.outstanding, 1);
  run(12); c.readyUp(a); run(1);
  assert.equal(c.phase, 'shift');
  assert.equal(c.lastBucket?.phase, 'sky', 'the gate reopens (debris is saved)');
  const save = c.toSave();
  const c2 = new Crew('END2', save, { now: () => 0, seed: 5 });
  c2.startShift();
  assert.equal(c2.lastBucket?.phase, 'sky', 'and from a reload too');
});

test('sky: a rider aloft is not sent down; when the sky clears they ride down', () => {
  const { c, run, st, ps: [a] } = skyRoom(30);
  a.x = LIFT.x + 0.8; a.z = LIFT.z; c.input(a, { a: [{ t: 'lift' }] });   // solo, no gear: the Lift still takes you
  run(ORBIT.RIDE + 1);
  assert.equal(st.riders.get(a.id)?.ph, 'out');
  run(5);
  assert.equal(st.riders.get(a.id)?.ph, 'out', 'still up during sky');
  clearTo(st, 15); run(0.2);
  assert.equal(c.lastBucket.phase, 'falling');
  assert.equal(st.riders.get(a.id)?.ph, 'down', 'riding down as the ball falls');
  run(ORBIT.RIDE + 1);
  assert.equal(st.riders.has(a.id), false);
});

test('round 8 #4: everyone up the Lift: four Rats on masks clear the sky and Ball No. 1 falls', () => {
  const { c, run, st, ps } = skyRoom(30, {}, ['A', 'B', 'C', 'D']);
  assert.equal(c.lastBucket?.phase, 'sky');
  let t = 0, most = 0, low = Infinity;
  while (c.lastBucket?.phase === 'sky' && t < 120) {
    for (const p of ps) {         // a simple bot: ride up, drift toward the nearest piece with the vacuum on, ride down when full
      const r = st.riders.get(p.id);
      if (!r) { p.x = LIFT.x + 0.8; p.z = LIFT.z; c.input(p, { a: [{ t: 'lift' }] }); continue; }
      if (r.ph !== 'out') continue;
      if (r.bag.length >= diveTiers(p.dive).bag || !st.debris.size) { c.input(p, { a: [{ t: 'ridedown' }] }); continue; }
      let best = null, bd = Infinity;
      for (const id of st.debris) { const d = debrisSpot(id), dd = Math.hypot(LIFT.x + d.x - p.x, LIFT.z + d.z - p.z); if (dd < bd) { bd = dd; best = d; } }
      p.yaw = Math.atan2(-(LIFT.x + best.x - p.x), -(LIFT.z + best.z - p.z)); c.input(p, { a: [{ t: 'vac', on: true }] });   // fb4-orbit: the vacuum
      if (bd > 2.2) { const k = Math.min(0.5, bd) / bd; p.x += (LIFT.x + best.x - p.x) * k; p.z += (LIFT.z + best.z - p.z) * k; }   // (kept the old grab's walk-up: the test is the sky gate, not the reach)
    }
    most = Math.max(most, [...st.riders.values()].filter(r => r.ph === 'out').length);
    for (const r of st.riders.values()) if (r.ph === 'out') low = Math.min(low, r.air);
    run(0.1); t += 0.1;
  }
  assert.equal(most, 4, 'all four were up at once');
  assert.ok(low > 0.5, `nobody ran short of air (lowest ${low.toFixed(1)} s)`);
  assert.equal(c.lastBucket.phase, 'falling', `the sky cleared in ${t.toFixed(0)} s`);
  assert.ok(t <= 60, `4P on masks: under a minute (${t.toFixed(0)} s)`);
  run(20);
  assert.ok(one(c), 'Ball No. 1 came home');
});

test('sky: the self-heal never sends Ball No. 1 while the sky holds', () => {
  const { c, run } = skyRoom(40);
  run(30);
  assert.equal(c.lastBucket.phase, 'sky');
  assert.equal(one(c), undefined);
});

// ---- round 7 #10.2: the huddle waits less for a missing Rat ----------------------------------------------------------
// fb4-finale: the carry (nobody carries in the huddle now: every giant is home first).
function carryRoom() {
  const r = room({ day: 30, venue: 5, venueDay: 2, outstanding: 2 }, ['A', 'B']);
  const { c, run, ps: [a, b] } = r;
  c.readyUp(a); c.readyUp(b); run(1);
  a.pocket = 1; a.pocketW = 1; toStand(a); c.deposit(a); c.countDebris(1);
  for (let i = 0; i < 60 && !landed(c); i++) run(1);
  const g = one(c); a.x = g.x; a.z = g.z; assert.ok(c.pickup(a, g.id)); a.x += 3; run(0.1);
  return r;
}
test('10.2: an offline carrier drops Ball No. 1 where they stood after 5 s; another Rat picks it up and banks it', () => {
  const { c, run, ps: [a, b] } = carryRoom();
  const at = { x: a.x, z: a.z };
  c.disconnect(a); run(4.8);
  assert.ok(a.one, 'still carrying inside the grace');
  run(0.4);
  assert.equal(a.one, false, 'dropped after 5 s');
  assert.equal(c.lastBucket.phase, 'down');
  const ball = one(c);
  assert.ok(ball && Math.hypot(ball.x - at.x, ball.z - at.z) < 0.01, 'where they stood');
  carryHome(c, b); b.movedAt = c.now(); run(0.1);
  assert.equal(c.lastBucket.phase, 'huddle', 'B carried both home: the huddle opens');
  hold(c, b); run(3.2);
  assert.ok(done(c), 'B banks it (A is offline: no slot)');
  assert.ok(b.shift.banked >= 1, 'B brought Ball No. 1 home: B gets the credit');
});

test('10.2: a reconnect inside 5 s keeps the ball', () => {
  const { c, run, ps: [a] } = carryRoom();
  c.disconnect(a); run(3);
  c.connect(a); run(5);
  assert.ok(a.one, 'still carrying');
  assert.equal(giants(c).length, 1, 'only the other giant is on the field');
});

test('10.2: a Rat idle for 20 s counts as present and holding (19 s does not)', () => {
  const { c, run, ps: [a, b] } = huddleRoom();
  b.x = -40; b.z = -100; b.movedAt = c.now() - 19_000;
  hold(c, a); run(0.5);
  assert.equal(c.snapshot().lastBucket.held.includes(b.id), false);
  run(1.0);                                           // now 20.5 s idle
  assert.ok(c.snapshot().lastBucket.held.includes(b.id) || done(c));
  run(3.1);
  assert.ok(done(c));
});

test('the ending: a Rat whose line dropped a moment ago is still watching, so the others cannot start the day over them', () => {
  const end = players => { const r = room({ day: 30, venue: 5, venueDay: 2, outstanding: 0, up: { cart: 1 } }, players); r.c.readyUp(r.ps[0]); r.run(1); r.c.endShift(true); return r; };
  let { c, run, ps: [a, b] } = end(['A', 'B']);
  assert.ok(c.endingHeld(), 'the end card has not had its time yet');
  c.disconnect(b); c.readyUp(a); run(1);
  assert.equal(c.phase, 'report', 'B dropped a second ago');
  c.connect(b); run(1);
  assert.equal(c.phase, 'report', 'B is back and has not pressed');
  c.readyUp(b);
  assert.equal(c.phase, 'shift', 'both pressed');

  ({ c, run, ps: [a, b] } = end(['A', 'B']));
  c.disconnect(b); c.readyUp(a); run(12);
  assert.equal(c.phase, 'shift', 'B really left: A is not kept waiting');
});
