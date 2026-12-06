// fb4 secrets: the finds at Tiered, the Stadium and the Orbital (story.js FIND_SPOTS, the story lane's find mechanism;
// views/secrets.js draws the props). Each fires once per crew, from its venue on, only for a Rat who gets that close.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIND_BY_ID, findAt, BEAT_BY_ID, MULLIGAN_Y } from '../web/js/story.js';
import { MAP } from '../web/js/map.js';
import { CLOCK_IN, CART } from '../web/js/sim.js';
import { WEIRD } from '../web/js/washrules.js';
import { BELL } from '../web/js/landmarks.js';
import { atRail, SOUV } from '../web/js/stadium.js';
import { inBowl } from '../web/js/tiered.js';
import { ORBIT, LIFT } from '../web/js/orbit.js';
import { ENTRANCE_PATH, GATE, EXIT_POINT } from '../web/js/customers.js';
import { LINE as MATS } from '../web/js/sim.js';
import { WALK_Z, WING_WALK_X } from '../web/js/bays.js';
import { Crew } from '../server/crew.mjs';

const SECRETS = ['find:post', 'find:binos', 'find:mulligan'];
const at = (id, dx = 0, dz = 0) => [{ x: FIND_BY_ID[id].x + dx, z: FIND_BY_ID[id].z + dz }];
const storyEvents = crew => crew.events.filter(e => e.t === 'story').map(e => e.id);
function crewAt(save) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('SCRT', save, { shiftSecs: 60, seed: 3, now: () => clock.t });
  const a = crew.join('A'); crew.connect(a);
  crew.startShift(); crew.revealT = 0; crew.events.length = 0;
  return { crew, a };
}

test('each secret has a one-card find beat at its venue', () => {
  for (const [id, venue] of [['find:post', 2], ['find:binos', 3], ['find:mulligan', 5]]) {
    const b = BEAT_BY_ID[id];
    assert.ok(b && b.trigger.kind === 'find' && b.trigger.venue === venue && b.cards.length === 1, id);
    assert.equal(FIND_BY_ID[id].venue, venue, id);
  }
});

test('findAt: inside the radius only, from its venue through `to`, and never twice', () => {
  for (const id of SECRETS) {
    const s = FIND_BY_ID[id], none = new Set();
    assert.equal(findAt(at(id, s.r * 0.9), s.venue, none), id, `${id}: just inside`);
    assert.equal(findAt(at(id, s.r * 1.1), s.venue, none), null, `${id}: just outside`);
    assert.equal(findAt(at(id), s.venue - 1, none), null, `${id}: not before its venue`);
    assert.equal(findAt(at(id), s.to ?? s.venue, none), id, `${id}: still there at its last venue`);
    assert.equal(findAt(at(id), s.venue, new Set([id])), null, `${id}: seen`);
  }
  // The post and the binoculars stay up the ladder with their props; the mulligan is only the Orbital's.
  assert.equal(findAt(at('find:post'), 4, new Set()), 'find:post');
  assert.equal(findAt(at('find:binos'), 5, new Set()), 'find:binos');
});

test('the post stands under the Tiered deck, clear of its legs, the stairs and the clock-in row', () => {
  const p = FIND_BY_ID['find:post'];
  assert.ok(p.x > -20 && p.x < 20 && p.z > 2 && p.z < 6, 'under the deck (x -20..20, z 2..6)');
  assert.ok(p.z <= MAP.FIELD.zMax, 'a Rat can stand there');
  for (let i = 0; i <= 10; i++) assert.ok(Math.hypot(p.x - (-19.6 + i * 3.92), p.z - 3.9) > 1.5, `clear of deck leg ${i}`);
  assert.ok(p.x > -24.55 + 6 * 0.9 + 3, 'well clear of the stairs');
  for (const x of CLOCK_IN.LATE_XS) assert.ok(Math.abs(x - p.x) > 15, 'nowhere near where Rats clock in');
});

test('the post is off every customer walk: in through the gate, and out from any mat', () => {
  const p = FIND_BY_ID['find:post'];
  const seg = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(p.x - a[0] - t * dx, p.z - a[1] - t * dz); };
  const line = P => Math.min(...P.slice(1).map((b, i) => seg(P[i], b)));
  assert.ok(line(ENTRANCE_PATH) > 1, 'the way in');
  for (const m of MATS) {   // customers.js: the way out walks the walkway (the wing first to WING_WALK_X), then cuts to the gate
    const sx = m.x, out = [[sx, WALK_Z], ...(sx < WING_WALK_X ? [[WING_WALK_X, WALK_Z]] : []), [-3, 5.5], [GATE.x, GATE.z], [EXIT_POINT.x, EXIT_POINT.z]];
    assert.ok(line(out) > 1, `the way out from the mat at x ${sx}: ${line(out).toFixed(2)} m`);
  }
});

test('no secret stands on another prop: the weird things, the bell, the cart parks, the rock, the tractor', () => {
  const others = [...WEIRD.filter(w => w.venue >= 2), { id: 'bell', ...BELL.POST, r: 1 }, { id: 'park', ...CART.PARK, r: 2 },
    { id: 'park2', ...CART.PARK2, r: 2 }, ...MAP.ROCKS, ...MAP.BOXES.map(b => ({ ...b, r: Math.hypot(b.w, b.d) / 2 }))];
  for (const id of SECRETS) {
    const s = FIND_BY_ID[id];
    for (const o of others) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) > (o.r ?? 1) + 2.5, `${id} is clear of ${o.id}`);
  }
});

test('the binoculars lie inside the left net, past the crowd rail, off the Track and the greens', () => {
  const f = FIND_BY_ID['find:binos'];
  assert.ok(f.x >= MAP.FIELD.xMin && f.x < MAP.FIELD.xMin + 1.5, 'against the left net, inside the field');
  assert.equal(atRail(f.x, f.z), false, 'not where souvenirs are delivered');
  assert.ok(f.z < SOUV.RAIL_Z0 - SOUV.RAIL_R, 'past the rail\'s far end');
  assert.equal(inBowl(f.x, f.z), null);
  const T = MAP.TRACK; assert.ok(((f.x - T.x) / (T.a + T.w)) ** 2 + ((f.z - T.z) / (T.b + T.w)) ** 2 > 1, 'off the Track');
  for (const fl of MAP.FLAGS) assert.ok(Math.hypot(fl.x - f.x, fl.z - f.z) > 20, fl.id);
  for (const b of MAP.BOXES) assert.ok(Math.hypot(b.x - f.x, b.z - f.z) > 10, b.id);
});

test('the mulligan is in reach of the EVA disc, past the debris ring, and out of reach from the ground', () => {
  const m = FIND_BY_ID['find:mulligan'], d = Math.hypot(m.x - LIFT.x, m.z - LIFT.z);
  assert.ok(d < ORBIT.R, 'inside the disc');
  assert.ok(d > 3 + 6 * 1.2, 'past the debris ring\'s outer edge (orbit.js debrisSpot)');
  const nearestField = Math.hypot(m.x - Math.max(MAP.FIELD.xMin, Math.min(MAP.FIELD.xMax, m.x)), m.z - Math.min(MAP.FIELD.zMax, m.z));
  assert.ok(nearestField > m.r + 2, `a walker on the field can't get close (${nearestField.toFixed(1)} m)`);
  assert.ok(Math.abs(MULLIGAN_Y - ORBIT.TOP) < 1.5, 'at the EVA\'s eye line');
});

test('server: the post is found by a Rat walking under the deck at Tiered, once', () => {
  const { crew, a } = crewAt({ v: 5, day: 9, venue: 2, venueDay: 2, story: ['cold', 'arrive:0', 'promo:2', 'arrive:2', 'mid:2'] });
  a.x = -9; a.z = 4.2; crew.tick(0.6);
  assert.deepEqual(storyEvents(crew), ['find:post']);
  crew.events.length = 0; crew.tick(0.6);
  assert.deepEqual(storyEvents(crew), [], 'once');
});

test('server: the binoculars are found at the Stadium, and still at the County', () => {
  const save = { v: 5, day: 12, venue: 3, venueDay: 2, story: ['cold', 'arrive:0', 'promo:3', 'arrive:3', 'mid:3'] };
  const { crew, a } = crewAt(save);
  a.x = -63; a.z = -125.5; crew.tick(0.6);
  assert.deepEqual(storyEvents(crew), ['find:binos']);
  const later = crewAt({ ...save, venue: 4, story: [...save.story, 'promo:4', 'arrive:4', 'mid:4'] });
  later.a.x = -63; later.a.z = -125.5; later.crew.tick(0.6);
  assert.deepEqual(storyEvents(later.crew), ['find:binos'], 'a crew that missed it at the Stadium');
});

test('server: the mulligan is found floating on the EVA, never from the ground', () => {
  const { crew, a } = crewAt({ v: 5, day: 20, venue: 5, venueDay: 2, story: ['cold', 'arrive:0', 'promo:5', 'arrive:5', 'mid:5'] });
  const m = FIND_BY_ID['find:mulligan'];
  a.x = m.x; a.z = MAP.FIELD.zMax; crew.tick(0.6);   // as close as the field allows
  assert.deepEqual(storyEvents(crew), [], 'from the ground: out of reach');
  a.x = LIFT.x; a.z = LIFT.z;
  crew.input(a, { a: [{ t: 'lift' }] });
  for (let i = 0; i < Math.ceil(ORBIT.RIDE / 0.1) + 2; i++) crew.tick(0.1);
  assert.ok(crew.aloft(a), 'floating');
  crew.events.length = 0;
  a.x = m.x; a.z = m.z - 0.5; crew.tick(0.6);
  assert.deepEqual(storyEvents(crew), ['find:mulligan']);
});
