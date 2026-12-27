// Tiered's Last Call rule over whole seeded 4P shifts. In a file of its own because it is the slowest check in the suite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import tiered from '../server/venues/tiered.mjs';
import { MAP } from '../web/js/map.js';

const [A] = MAP.BOWLS;
// The real rule over a whole seeded 4P shift (late gear, gutters): one TARGET at T-15 saves the stamp; one at T-50
// leaves the rush time to fill the cups again (council8/tiered3.mjs, now against the real rule).
function rushShift(seed, shotAt) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('RUSH', { day: 20, venue: 2, venueDay: 2, stamps: 1, up: { shed: 3, washer: 3, cart: 2, helpers: 4, ads: 3, amen: 2, gutters: 1 } }, { seed, now: () => clock.t });
  for (let i = 0; i < 4; i++) { const r = crew.join('R' + i); crew.connect(r); r.x = 27 + i; r.z = 9; }
  crew.startShift();
  const shooter = [...crew.players.values()][0];
  const st = crew.mods.state('tiered');
  let shot = shotAt == null;
  const end = crew.shiftSecs - 0.1;
  while (crew.phase === 'shift' && crew.shiftT < end) {
    clock.t += 50; crew.basket.n = 12;                 // owner playtest 3 §3.3: someone keeps the basket stocked
    for (const r of crew.players.values()) { r.seenAt = clock.t; r.movedAt = clock.t; }
    if (!shot && crew.shiftT >= crew.shiftSecs - shotAt) {
      shot = true;
      const b = { id: 9_000_000 + seed, x: A.x, y: 0.06, z: A.z, vx: 0, vy: 0, vz: 0, rest: true, kind: 'range', by: shooter.id };
      crew.balls.set(b.id, b); tiered.onRest(crew, st, b);
    }
    crew.tick(0.05);
  }
  return crew.mods.kpi();                              // what the review reads (owner playtest 3 §2: the T-60 gauge)
}

// Round 11: the bowls are read at Last Call (T-2:30), a buzzer-beater after the T-3:00 rally (it was the last customer
// out at T-60). Measured: a TARGET at T-2:32 passes 6/6; none fails; one at T-2:20 is too late to change the stamp.
test('round 11: seeded 4P shifts: a TARGET at T-152 passes seeds 1-6, none fails, one at T-140 changes nothing', () => {
  const none = [1, 2, 3].map(s => rushShift(s, null));
  for (const s of [1, 2, 3, 4, 5, 6]) assert.ok(rushShift(s, 152) >= 0.5, 'seed ' + s + ' T-152');
  none.forEach((k, i) => assert.ok(k < 0.5, 'seed ' + (i + 1) + ' with no TARGET fails'));
  for (const s of [1, 2, 3]) assert.equal(rushShift(s, 140), none[s - 1], 'seed ' + s + ': a TARGET after 2:30 is not read');
  // Council round 10 #3: this crew never picks, so with the upper bays its field sits at MAX_BALLS through the rush and
  // the cups refill slowly: T-75 now passes here. The rush's teeth are measured with a crew that picks (council10
  // upper.mjs, PICK=2: no TARGET 2/6, T-75 5/6, T-65 6/6 at CUP_FULL 42). Here: an earlier TARGET leaves fuller cups.
  const early = [1, 2, 3].filter(s => rushShift(s, 180) >= 0.5).length;
  assert.ok(early >= 1, 'a TARGET at T-180 can still pass: ' + early + ' of 3');
});
