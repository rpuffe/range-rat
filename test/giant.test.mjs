// fb4-finale (design/fb4-finale.md): the Last Bucket's giant balls (giantrules.js) and the finale cinematic's shots
// (finalerules.js), pure; then the server's carry against the real Crew.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GIANT, DROP_SPOTS, giantCount, giantDrops, fallSecs, slowVy, carryMul, missingNos, allHome, lostNos, homeSpot, giantPhase, giantLine } from '../web/js/giantrules.js';
import { FINALE, FINALE_MAX, CAPS, capOk, boughtStops, tourOrder, finaleShots, finaleSecs, shotAt, shotPose, skipPressed } from '../web/js/finalerules.js';
import { SIM, POND, WASHER, inPond, advanceBall } from '../web/js/sim.js';
import { surfaceAt } from '../web/js/map.js';
import { ENDCARD_AT } from '../web/js/dayend.js';
import { Crew } from '../server/crew.mjs';

const words = s => s.replace(/<[^>]+>/g, '').split(/\s+/).filter(w => w && w !== '·' && w !== '→').length;

test('one giant per Rat online, 1 to 4', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map(giantCount), [1, 1, 2, 3, 4, 4, 4]);
  for (const n of [1, 2, 3, 4]) {
    const d = giantDrops(n, () => 0.5);
    assert.equal(d.length, n);
    assert.deepEqual(d.map(x => x.no), Array.from({ length: n }, (_, i) => i + 1), 'numbered from Ball No. 1');
  }
});

test('they land on dry fairway in front of the mats, apart, never in the pond or the creek', () => {
  for (const r of [0, 0.5, 0.999]) for (const d of giantDrops(4, () => r)) {
    assert.ok(!inPond(d), `${d.no} not in the pond`);
    assert.equal(surfaceAt(d.x, d.z, { venue: 5 }), 'fairway', `${d.no} on the fairway`);
    assert.ok(d.z < -15 && d.z > -50 && Math.abs(d.x) < 45, `${d.no} in front of the mats`);
  }
  const d = giantDrops(4, () => 0.5);
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(Math.hypot(d[i].x - d[j].x, d[i].z - d[j].z) > 10, 'apart');
  assert.equal(DROP_SPOTS.length, GIANT.MAX);
});

test('the slow fall: a terminal speed, ~10 s from the top, the landings STAGGER s apart, Ball No. 1 first', () => {
  const d = giantDrops(4, () => 0.5), t = d.map(x => fallSecs(x.y));
  assert.ok(t[0] > 8 && t[0] < 14, `Ball No. 1 falls for ${t[0].toFixed(1)} s`);
  for (let i = 1; i < 4; i++) assert.ok(Math.abs(t[i] - t[i - 1] - GIANT.STAGGER) < 1e-9);
  assert.equal(slowVy(-20, 5.5), -5.5); assert.equal(slowVy(-2, 5.5), -2);
  // sim.js runs it: a ball with `slow` set falls at the cap and stops dead on landing (no bounce).
  const b = { x: 0, y: GIANT.DROP_Y, z: -40, vx: 0, vy: 0, vz: 0, kind: 'one', slow: GIANT.FALL_V };
  let secs = 0, rest = false;
  while (!rest && secs < 30) { rest = advanceBall(b, 0.1, { venue: 5 }) === true; secs += 0.1; }
  assert.ok(rest, 'it lands');
  assert.ok(Math.abs(secs - fallSecs(GIANT.DROP_Y)) < 0.5, `in ${secs.toFixed(1)} s`);
  assert.equal(b.vy, 0); assert.equal(b.y, SIM.BALL_R);
});

test('the carry: heavy (a bit slower), and home is a ring round the return', () => {
  assert.equal(carryMul(false), 1); assert.equal(carryMul(0), 1);
  assert.equal(carryMul(1), GIANT.CARRY); assert.equal(carryMul(3), GIANT.CARRY);
  assert.ok(GIANT.CARRY >= 0.6 && GIANT.CARRY < 0.9);
  const spots = [1, 2, 3, 4].map(n => homeSpot(n));
  for (const s of spots) assert.ok(Math.abs(Math.hypot(s.x - SIM.STAND.x, s.z - SIM.STAND.z) - GIANT.HOME_R) < 1e-9);
  assert.ok(spots[0].z < SIM.STAND.z - 2, 'Ball No. 1 on the field side, facing the range');
  for (const s of spots) assert.ok(Math.hypot(s.x - WASHER.x, s.z - WASHER.z) > 2.5, 'clear of the washer');
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z) > 3 * GIANT.R, 'apart');
});

test('the trigger: the huddle opens only when every giant is home', () => {
  assert.equal(allHome({ need: 3, home: [1, 2] }), false);
  assert.equal(allHome({ need: 3, home: [3, 1, 2] }), true);
  assert.equal(allHome({ need: 1, home: [1] }), true);
  assert.equal(allHome(null), false);
  assert.deepEqual(missingNos(4, [2, 4]), [1, 3]);
  assert.deepEqual(lostNos({ need: 4, home: [2] }, [1], [4]), [3], 'No. 3 is nowhere: send it again');
  assert.deepEqual(lostNos({ need: 2, home: [] }, [1, 2], []), []);
  assert.equal(giantPhase({ need: 2, home: [1] }, 1), 'carried');
  assert.equal(giantPhase({ need: 2, home: [1] }, 0), 'down');
  assert.equal(giantPhase({ need: 2, home: [1, 2] }, 0), 'huddle');
});

test('the banner: ≤ 8 words, counts the balls home and says what to do', () => {
  assert.equal(giantLine({ need: 4, home: [1] }, {}, 2), 'BALLS HOME · <b>1/4</b> · GRAB ONE');
  assert.equal(giantLine({ need: 4, home: [1] }, { one: 3 }, 1), 'BALL NO. 3 → THE RETURN · <b>1/4</b>');
  assert.equal(giantLine({ need: 4, home: [1, 2] }, {}, 0), 'BALLS HOME · <b>2/4</b>');
  assert.equal(giantLine({ need: 1, home: [] }, { one: 1 }, 0), 'BALL NO. 1 → THE RETURN', 'solo: the old line');
  for (const l of [giantLine({ need: 4, home: [] }, {}, 4), giantLine({ need: 4, home: [] }, { one: 1 }, 3)]) assert.ok(words(l) <= 8, l);
});

// ---- the server: the clear, one giant per Rat, the carry, home, the huddle ---------------------------------------
function room(n, extra = {}) {
  let t = 0;
  const c = new Crew('GNT', { day: 30, venue: 5, venueDay: 2, outstanding: 2, ...extra }, { now: () => t * 1000, seed: 9 });
  const ps = Array.from({ length: n }, (_, i) => { const p = c.join('R' + i); c.connect(p); return p; });
  const run = secs => { for (let i = 0; i < Math.round(secs * 10); i++) { t += 0.1; for (const p of c.players.values()) if (p.online > 0) p.seenAt = t * 1000; c.tick(0.1); c.events = []; } };
  for (const p of ps) c.readyUp(p);
  run(1);
  return { c, ps, run, now: () => t };
}
const giants = c => [...c.balls.values()].filter(b => b.kind === 'one');
const begin = ({ c, ps: [a] }) => { a.pocket = 1; a.pocketW = 1; a.x = SIM.STAND.x; a.z = SIM.STAND.z; c.deposit(a); c.countDebris(1); };

for (const n of [1, 2, 3, 4]) test(`server, ${n} Rat${n > 1 ? 's' : ''}: the range clears, ${n} giant${n > 1 ? 's' : ''} fall, each carried home, then the huddle banks it`, () => {
  const r = room(n), { c, ps, run } = r;
  for (let i = 0; i < 30; i++) c.addBall({ x: i - 15, y: SIM.BALL_R, z: -30, vx: 0, vy: 0, vz: 0, kind: 'range' });
  c.events = [];
  begin(r);
  assert.ok(c.events.some(e => e.t === 'lastbucket' && e.phase === 'clear'), 'the clear is announced first');
  assert.ok(c.events.filter(e => e.t === 'gone' && e.lift).length >= 30, 'every range ball lifts away');
  assert.equal([...c.balls.values()].filter(b => !b.sunk && b.kind !== 'one').length, 0, 'the range is clear');
  assert.equal(c.lastBucket.need, n);
  for (let i = 0; i < 40 && !(giants(c).length === n && giants(c).every(b => b.rest)); i++) run(1);
  const gs = giants(c);
  assert.equal(gs.length, n, `${n} giants down`);
  assert.deepEqual(gs.map(b => b.no).sort(), Array.from({ length: n }, (_, i) => i + 1));
  assert.ok(c.paused(), 'the clock holds through the carry');
  ps.forEach((p, i) => { const b = gs[i]; p.x = b.x; p.z = b.z; assert.ok(c.pickup(p, b.id), 'each Rat picks up one'); assert.equal(p.one, b.no); });
  assert.equal(c.pickup(ps[0], gs[0].id), false, 'one at a time');
  ps.forEach((p, i) => { if (i === n - 1) return; p.x = SIM.STAND.x; p.z = SIM.STAND.z; p.movedAt = r.now() * 1000; });
  run(0.2);
  assert.equal(c.lastBucket.home.length, n - 1);
  assert.equal(c.lastBucket.phase, 'carried', 'the last Rat is still carrying');
  assert.ok(n === 1 || c.lastBucket.phase !== 'huddle', 'not before the last one is home');
  const last = ps[n - 1]; last.x = SIM.STAND.x; last.z = SIM.STAND.z; last.movedAt = r.now() * 1000;
  run(0.2);
  assert.equal(c.lastBucket.phase, 'huddle', 'every giant home: the huddle opens');
  for (const p of ps) c.input(p, { a: [{ t: 'hold', on: true }] });
  run(3.3);
  assert.equal(c.lastBucket.phase, 'done', 'banked');
  assert.ok(c.endless);
  assert.ok(ps[0].shift.banked >= 1, 'Ball No. 1\'s bringer is credited');
});

test('server: a Rat who leaves mid-carry drops their giant; anyone carries it home', () => {
  const r = room(2), { c, ps: [a, b], run } = r;
  begin(r);
  for (let i = 0; i < 40 && !(giants(c).length === 2 && giants(c).every(x => x.rest)); i++) run(1);
  const [g1, g2] = giants(c).sort((x, y) => x.no - y.no);
  b.x = g2.x; b.z = g2.z; assert.ok(c.pickup(b, g2.id));
  c.removePlayer(b);
  const dropped = giants(c).find(x => x.no === 2);
  assert.ok(dropped, 'No. 2 is back on the field');
  for (const g of [g1, dropped]) { a.x = g.x; a.z = g.z; assert.ok(c.pickup(a, g.id)); a.x = SIM.STAND.x; a.z = SIM.STAND.z; run(0.2); }
  assert.equal(c.lastBucket.phase, 'huddle', 'A brought both home');
  c.input(a, { a: [{ t: 'hold', on: true }] }); run(3.3);
  assert.equal(c.lastBucket.phase, 'done');
});

// ---- the cinematic ---------------------------------------------------------------------------------------------
const W = { venue: 5, endless: true, nMats: 16, pondOpen: true };
test('the cinematic: deed, Rats, crowd, a stop per bought thing on the range, then the gold ball; 30-60 s', () => {
  const up = { gear: 3, washer: 3, filler: 2, shed: 3, returns: 2, pond: 2, gutters: 1, tether: 1, build: 3, ads: 2, amen: 1, helpers: 3 };
  const shots = finaleShots({ up, w: W, helpers: [{ x: 10, z: -20 }] });
  assert.deepEqual(shots.slice(0, 4).map(s => s.id), ['deed', 'rats', 'crowd', 'teens']);
  assert.equal(shots.at(-1).id, 'gold');
  const stops = shots.filter(s => s.id.startsWith('stop:'));
  assert.equal(stops.length, FINALE.MAX_STOPS, 'capped');
  const secs = finaleSecs(shots);
  assert.ok(secs >= 30 && secs <= 60, `${secs} s`);
  assert.ok(secs <= FINALE_MAX + 1e-9 && FINALE_MAX <= 60);
  for (const s of shots) assert.ok(capOk(s.cap), `"${s.cap}" ≤ 8 words`);
  assert.equal(shots[3].cap, CAPS.teens);
  assert.equal(finaleShots({ up: {}, w: W }).find(s => s.id === 'teens'), undefined, 'no teenagers hired: no shot of them');
  // Spread out: the shot looks at the bunch, not the empty middle between them (the first video framed bare grass).
  const spread = finaleShots({ up: {}, w: W, helpers: [{ x: 0, z: -30 }, { x: 2, z: -31 }, { x: 70, z: -90 }] }).find(s => s.id === 'teens');
  assert.ok(Math.hypot(spread.look[0] - 1, spread.look[2] + 30.5) < 0.01, 'looks at the two together');
  const few = finaleShots({ up: {}, w: W });
  assert.equal(few.filter(s => s.id.startsWith('stop:')).length, 0, 'nothing bought: no tour');
  assert.ok(finaleSecs(few) >= 20);
});

test('the tour: only what this crew owns and what stands on the range, each named as the shop names it', () => {
  const st = boughtStops({ washer: 3, shed: 0, gear: 3 }, W);
  assert.deepEqual(st.map(s => s.id), ['washer'], 'the gear is on the Rats (the orbit shows it); nothing unowned');
  assert.equal(st[0].name, 'Industrial ball wash');
  const order = tourOrder([{ at: { x: 50, z: 0 } }, { at: { x: 1, z: 0 } }, { at: { x: 20, z: 0 } }].map((s, i) => ({ ...s, id: i })), { x: 0, z: 0 });
  assert.deepEqual(order.map(s => s.id), [1, 2, 0], 'nearest next');
});

test('the camera path: every shot\'s pose is finite, eased, and the gold shot ends close on Ball No. 1', () => {
  const shots = finaleShots({ up: { washer: 3, pond: 2 }, w: W });
  for (const s of shots) for (const k of [0, 0.5, 1]) { const p = shotPose(s, k); assert.ok([...p.pos, ...p.look].every(Number.isFinite), s.id); }
  const g = shots.at(-1), end = shotPose(g, 1), h = homeSpot(1);
  assert.ok(Math.hypot(end.pos[0] - h.x, end.pos[2] - h.z) < 1.5, 'pushed in to within 1.5 m');
  const at = shotAt(shots, 0.1); assert.equal(at.shot.id, 'deed');
  assert.equal(shotAt(shots, finaleSecs(shots) + 0.1), null, 'over');
  assert.equal(shotAt(shots, FINALE.DEED + 0.01).shot.id, 'rats');
});

test('the skip: any new press after the grace; a button held from before must be let go first', () => {
  assert.equal(skipPressed(0.5, ['k:Space']), false, 'the grace');
  assert.equal(skipPressed(1.5, ['k:Space']), true);
  assert.equal(skipPressed(1.5, ['p0:0'], new Set(['p0:0'])), false, 'still held from the note');
  assert.equal(skipPressed(1.5, ['p0:0', 'p0:3'], new Set(['p0:0'])), true);
  assert.equal(skipPressed(5, []), false);
});

test('the end card\'s Ready hold covers the longest cinematic', () => {
  assert.ok(ENDCARD_AT > FINALE_MAX);
  assert.ok(POND && SIM.STAND);
});

// fb4-qa (cross-lane: the giants against the hand slots): a giant is held in both hands, so while you carry one the slot
// stays on collection. Y / Q, 1 / 2 / 3 and the wheel do nothing: no karambit (or its x1.17 run) with a giant in your arms.
// fb4-knife2: both knife tiers (1 the standard knife, 2 the karambit).
for (const knife of [1, 2]) test(`server: carrying a giant locks the hand slot on collection (knife tier ${knife})`, () => {
  const r = room(1, { up: { knife } }), { c, ps: [a], run } = r;
  assert.equal(c.perks.knife, knife, 'the crew owns knives');
  begin(r);
  for (let i = 0; i < 40 && !(giants(c).length === 1 && giants(c)[0].rest); i++) run(1);
  const [g] = giants(c);
  a.x = g.x; a.z = g.z; assert.ok(c.pickup(a, g.id)); assert.equal(a.hand, 'gear');
  for (const act of [{ t: 'hand', dir: 1 }, { t: 'hand', dir: -1 }, { t: 'hand', to: 'hands' }, { t: 'hand', to: 'washer' }, { t: 'wand' }]) {
    c.input(a, { a: [act] });
    assert.equal(a.hand, 'gear', 'no slot change while carrying: ' + JSON.stringify(act));
  }
  assert.equal(c.knifeSwing(a), false, 'and so no swing');
  a.x = SIM.STAND.x; a.z = SIM.STAND.z; a.movedAt = r.now() * 1000; run(0.2);
  assert.ok(!a.one, 'home');
  c.input(a, { a: [{ t: 'hand', to: 'hands' }] });
  assert.equal(a.hand, 'hands', 'hands free again: the knife comes out');
});
