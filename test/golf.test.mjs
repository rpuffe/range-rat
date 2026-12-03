// fb-golf: free range swings + accuracy pay (web/js/golfrules.js, server/crew.mjs swing/rangeShot).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOLF, nearestFlag, shotPay, poolFor, label, venueRate } from '../web/js/golfrules.js';
import { MAP } from '../web/js/map.js';
import { Crew } from '../server/crew.mjs';
import { swingLaunch, advanceBall, BAYS } from '../web/js/sim.js';

const A = MAP.BOWLS[0];

test('closeness: 1 on the flag, falling to 0 at REACH radii; the nearest flag wins', () => {
  assert.equal(nearestFlag(A.x, A.z).close, 1);
  assert.equal(nearestFlag(A.x, A.z).bowl.id, 'A');
  assert.ok(Math.abs(nearestFlag(A.x + A.r * GOLF.REACH, A.z).close) < 1e-9 || nearestFlag(A.x + A.r * GOLF.REACH, A.z).bowl.id !== 'A');
  const near = nearestFlag(A.x + 2, A.z).close, far = nearestFlag(A.x + 5, A.z).close;
  assert.ok(near > far);
  assert.equal(label(1), 'Pin high!'); assert.equal(label(0.6), 'Close!'); assert.equal(label(0.3), 'Near');
});

test('pay scales with closeness and venue, and a miss pays nothing', () => {
  const p = c => shotPay({ close: c, venue: 0, other: 5000 });
  assert.ok(p(1) > p(0.6) && p(0.6) > p(0.3));
  assert.equal(p(0.1), 0);
  assert.ok(shotPay({ close: 1, venue: 2, other: 5000 }) > p(1) * 10, 'scales with the venue rate');
  assert.equal(venueRate(2), 25);
});

test('the pool: never exceeded however many shots, at any venue, and diminishing', () => {
  for (const venue of [0, 1, 2, 3, 4, 5]) for (const other of [0, 350, 4700, 120000]) {
    let earned = 0, last = Infinity, n = 0;
    for (let i = 0; i < 400; i++) {
      const pay = shotPay({ close: 1, venue, other, earned });
      assert.ok(pay <= last + 1e-9, 'each shot pays no more than the one before');
      last = pay; earned += pay; n++;
    }
    const pool = poolFor(venue, other);
    assert.ok(earned <= pool + 1e-9, `v${venue} other ${other}: ${earned} <= ${pool}`);
    // about <= 10% of the shift once there is a normal income, and at most the floor when there is none
    if (other >= 4000 * venueRate(venue)) assert.ok(earned <= 0.1 * other, `v${venue}: ${earned} is under 10% of ${other}`);
  }
});

function setup(n, venue = 0) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('GOLF', { venue, day: 3, venueDay: 3, up: {}, cash: 1000 }, { shiftSecs: 300, seed: 4, now: () => clock.t });
  const rats = [];
  for (let i = 0; i < n; i++) { const p = crew.join('G' + i); crew.connect(p); rats.push(p); }
  crew.startShift();
  for (const m of crew.mats) m.next = 1e9;
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; for (const p of rats) { p.seenAt = clock.t; p.movedAt = clock.t; } crew.tick(0.05); } };
  return { crew, rats, run };
}
// the bot's search: a shot from bay 0 that rests inside bowl A
function idealShot(crew) {
  const bay = BAYS[0], world = crew.world();
  let best = null;
  for (let pw = 0.3; pw <= 1.0; pw += 0.01) for (const pitch of [0.05, 0.15, 0.25, 0.35, 0.45]) {
    const yaw = Math.atan2(-(A.x - bay.x), -(A.z - (bay.z - 0.4)));
    const b = { ...swingLaunch(bay, yaw, pitch, pw), rest: false, curve: 0 };
    for (let t = 0; t < 12 && !b.rest; t += 0.05) if (advanceBall(b, 0.05, world) === 'drift') break;
    const d = b.rest ? Math.hypot(b.x - A.x, b.z - A.z) : 1e9;
    if (!best || d < best.d) best = { d, yaw, pitch, power: pw };
  }
  return best;
}

test('server: empty-handed at a crew bay you swing a free ball: no pocket, no ball left, a float and cash', () => {
  const { crew, rats, run } = setup(1);
  const p = rats[0], shot = idealShot(crew);
  assert.ok(shot.d < A.r, 'the search found a shot into the green');
  Object.assign(p, { x: BAYS[0].x, z: BAYS[0].z, pocket: 0 });
  const cash0 = crew.cash, other = () => crew.stats.cash;
  assert.equal(crew.swing(p, shot), true, 'swings with nothing in the pocket');
  assert.equal(p.pocket, 0);
  run(15);
  assert.equal([...crew.balls.values()].filter(b => b.free).length, 0, 'the range ball is gone where it landed');
  const e = crew.events.find(x => x.t === 'accuracy');
  assert.ok(e && e.cash >= 1 && e.by === p.id && /!$|Near/.test(e.label), JSON.stringify(e));
  assert.equal(crew.cash - cash0, e.cash);
  assert.equal(crew.stats.deposited, 0, 'nothing was banked: the ball economy is untouched');
  assert.ok(other() >= e.cash);
});

test('server: carrying balls you hit those (a real ball that stays and pays nothing for accuracy)', () => {
  const { crew, rats, run } = setup(1);
  const p = rats[0], shot = idealShot(crew);
  Object.assign(p, { x: BAYS[0].x, z: BAYS[0].z, pocket: 2, pocketW: 2 });
  assert.equal(crew.swing(p, shot), true);
  assert.equal(p.pocket, 1);
  run(15);
  assert.equal(crew.events.find(x => x.t === 'accuracy'), undefined);
  assert.ok([...crew.balls.values()].some(b => b.by === p.id && !b.free), 'a real ball is on the range to collect');
});

for (const n of [1, 2, 3, 4]) {
  test(`server ${n}P: ideal accuracy all shift stays inside the pool (and the pool is no bigger with more Rats)`, () => {
    const { crew, rats, run } = setup(n);
    const shot = idealShot(crew);
    for (const p of rats) Object.assign(p, { x: BAYS[0].x, z: BAYS[0].z, pocket: 0 });
    let swings = 0;
    for (let s = 0; s < 300; s += 1) {
      for (const [i, p] of rats.entries()) { p.x = BAYS[0].x + [0, 0.6, -0.6, 0.3][i]; p.z = BAYS[0].z + 1.0; p.down = 0; if (crew.swing(p, shot)) swings++; }
      run(1);
    }
    const acc = crew.stats.accuracy, other = crew.stats.cash - acc;
    assert.ok(swings >= 100 * n / 2, 'the Rats really did swing a lot: ' + swings);
    assert.ok(acc > 0, 'it did pay');
    assert.ok(acc <= poolFor(0, other) + 1e-9, `${acc} <= pool ${poolFor(0, other)}`);
    assert.ok(acc <= GOLF.FLOOR * 1 + GOLF.FRAC * other + 1e-9);
  });
}
