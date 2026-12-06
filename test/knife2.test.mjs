// fb4-knife2 (owner): two knives. The $60 buy is a plain Standard knife (+17 % run); the Karambit is tier 2, a later and
// pricier buy (+22 %). A save from before the change that owns the knife (up.knife 1, which was the karambit) keeps it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KNIFE, knifeTier, knifeOut, handSpeedMul, handShows, handLine, knifeName } from '../web/js/hand.js';
import { SHOP_BY_ID, VENUE_RULES, perks, nextPrice, tierLock, shopShows } from '../web/js/sim.js';
import { wordCount } from '../web/js/say.js';
import { Crew } from '../server/crew.mjs';

test('knife2: the standard knife runs +17 %, the karambit +22 %, nothing without one', () => {
  assert.equal(handSpeedMul('hands', 1), KNIFE.SPEEDS[1]);
  assert.equal(handSpeedMul('hands', 2), KNIFE.SPEEDS[2]);
  assert.ok(Math.abs(handSpeedMul('hands', 1) - 1.17) < 0.005, 'standard: about +17 %');
  assert.ok(Math.abs(handSpeedMul('hands', 2) - 1.22) < 0.005, 'karambit: about +22 %');
  assert.equal(handSpeedMul('hands', 0), 1); assert.equal(handSpeedMul('gear', 2), 1); assert.equal(handSpeedMul('washer', 2), 1);
  assert.equal(handSpeedMul('hands', true), KNIFE.SPEEDS[1], 'a bare "owns a knife" is the standard one');
  assert.deepEqual([0, 1, 2, 3, true, false, undefined, '2'].map(knifeTier), [0, 1, 2, 2, 1, 0, 0, 2]);
  assert.ok(knifeOut('hands', 2) && knifeOut('hands', 1) && !knifeOut('hands', 0));
});

test('knife2: what a Rat shows and says, by tier', () => {
  assert.equal(handShows('hands', 1), 'knife'); assert.equal(handShows('hands', 2), 'karambit'); assert.equal(handShows('hands', 0), 'none');
  assert.equal(knifeName(1), 'knife'); assert.equal(knifeName(2), 'karambit');
  assert.match(handLine('hands', { knife: 1 }), /^Knife out/); assert.match(handLine('hands', { knife: 2 }), /^Karambit out/);
  for (const knife of [0, 1, 2]) assert.ok(wordCount(handLine('hands', { knife })) <= 8);
});

test('knife2: the shop row: a $60 standard knife at the Muni, then the karambit at Tiered', () => {
  const row = SHOP_BY_ID.knife;
  assert.equal(row.title, 'Knives');
  assert.equal(row.tiers.length, 3);
  const [, std, kar] = row.tiers;
  assert.equal(std.cost, 60); assert.ok(!std.minVenue); assert.match(std.desc, /17%/); assert.doesNotMatch(std.name + std.desc, /karambit|fade/i);
  assert.equal(kar.minVenue, 2); assert.equal(VENUE_RULES[2].name, 'Tiered Entertainment Range');
  assert.ok(kar.cost >= 2000 && kar.cost <= 3000, `karambit $${kar.cost}`); assert.match(kar.desc, /22%/); assert.match(kar.name, /karambit/i);
  assert.ok(shopShows(row, 0, 2), 'the row is on the Muni day 2 shelf');
  assert.equal(nextPrice('knife', {}, 1, 0, 0, 2), 60);
  assert.equal(tierLock(row, 1, 1), 'Tiered Entertainment Range', 'at the Club the karambit waits for Tiered');
  assert.equal(nextPrice('knife', { knife: 1 }, 1, 0, 1), null);
  assert.equal(nextPrice('knife', { knife: 1 }, 1, 0, 2), kar.cost);
  assert.equal(nextPrice('knife', { knife: 1 }, 4, 0, 2), Math.round(kar.cost * 2.2), 'crew-wide: the 4P price');
  assert.equal(nextPrice('knife', { knife: 2 }, 1, 0, 5), null, 'maxed');
  assert.equal(perks({ knife: 1 }).knife, 1); assert.equal(perks({ knife: 2 }).knife, 2); assert.equal(perks({}).knife, 0);
});

const crewOf = save => new Crew('KNIF', save, { shiftSecs: 420, seed: 3, now: () => 1e6 });
test('knife2: a save from before the standard knife keeps its karambit (v5 knife 1 -> 2); new saves buy in order', () => {
  assert.equal(crewOf({ v: 5, venue: 1, day: 7, up: { knife: 1 } }).up.knife, 2, 'an old knife was the karambit');
  assert.equal(crewOf({ v: 5, venue: 1, day: 7, up: {} }).up.knife, undefined, 'no knife: none');
  assert.equal(crewOf({ v: 6, venue: 1, day: 7, up: { knife: 1 } }).up.knife, 1, 'a v6 save: the standard knife');
  assert.equal(crewOf({ v: 6, venue: 2, day: 9, up: { knife: 2 } }).up.knife, 2);
  const c = crewOf({ v: 5, venue: 1, day: 7, up: { knife: 1 } });
  const s = c.toSave(); assert.equal(s.v, 6); assert.equal(crewOf(s).up.knife, 2, 'reloaded: still the karambit (no double step)');
  // a fresh crew: the standard knife first, then the karambit once at Tiered
  const n = crewOf({ v: 6, venue: 2, day: 9, venueDay: 1, cash: 1e6 }), p = n.join('R0'); n.connect(p);
  n.input(p, { a: [{ t: 'buy', id: 'knife' }] }); assert.equal(n.up.knife, 1, 'the first buy is the standard knife');
  n.input(p, { a: [{ t: 'buy', id: 'knife' }] }); assert.equal(n.up.knife, 2, 'the second is the karambit');
  assert.equal(n.perks.knife, 2);
});

test('knife2: either knife knocks a crewmate down', () => {
  for (const knife of [1, 2]) {
    const clock = { t: 1e6 };
    const crew = new Crew('KN' + knife, { venue: 1, day: 7, venueDay: 2, up: { cart: 1, wand: 1, knife } }, { shiftSecs: 420, seed: 3, now: () => clock.t });
    const [a, b] = ['A', 'B'].map(n => { const p = crew.join(n); crew.connect(p); return p; });
    crew.startShift(); for (const m of crew.mats) m.next = 1e9;
    clock.t += 5000; crew.tick(0.05);
    a.hand = 'hands'; a.x = 0; a.z = 0; a.yaw = 0; b.x = 0; b.z = -1;
    assert.equal(crew.knifeSwing(a), true, `tier ${knife}: a swing`); assert.ok(b.down > 0, `tier ${knife}: a knockdown`);
  }
});
