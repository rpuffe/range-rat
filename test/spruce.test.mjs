// Pacing lane: Spruce up, the visible cash sink (design/fb-pacing.md item 1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHOP, SHOP_BY_ID, nextPrice, priceScale, shopShows, tierLock } from '../web/js/sim.js';
import { SPRUCE, SPRUCE_ROW, spruceTier, hasSpruce, spruceLine, fenceXs, LAMPS, FOUNTAIN } from '../web/js/spruce.js';
import { Crew } from '../server/crew.mjs';

test('the row: five tiers, in the shop, cheaper than a Muni shift at the Muni, never a bill', () => {
  assert.equal(SHOP_BY_ID.spruce, SPRUCE_ROW);
  const t = SPRUCE_ROW.tiers;
  assert.equal(t.length, 6);
  for (let i = 2; i < t.length; i++) assert.ok(t[i].cost > t[i - 1].cost);
  const muni = t.slice(1, 4).reduce((a, x) => a + x.cost, 0);
  assert.ok(Math.round(muni * priceScale(4)) <= 4000, 'all three Muni tiers fit the 4P last-bell surplus (~$4k)');
  assert.equal(spruceTier({ spruce: 9 }), 5); assert.equal(spruceTier({}), 0); assert.ok(hasSpruce({ spruce: 3 }, SPRUCE.FLOWERS));
  assert.ok(!('upkeep' in SPRUCE_ROW) && SPRUCE_ROW.tiers.every(x => !x.upkeep && !x.bill));
});

test('it opens on Muni day 3; the flowers wait a day; the Club tiers wait for the Club; they stay open later', () => {
  assert.equal(shopShows(SPRUCE_ROW, 0, 2), false);
  assert.equal(shopShows(SPRUCE_ROW, 0, 3), true);
  assert.equal(nextPrice('spruce', {}, 1, 0, 0, 3), 100);
  assert.equal(nextPrice('spruce', { spruce: 2 }, 1, 0, 0, 3), null, 'flowers: day 4');
  assert.equal(nextPrice('spruce', { spruce: 2 }, 1, 0, 0, 4), 900);
  assert.ok(tierLock(SPRUCE_ROW, 3, 0, 9));
  assert.equal(nextPrice('spruce', { spruce: 3 }, 4, 0, 1, 9, false, 1), Math.round(4000 * 2.2));
  assert.equal(nextPrice('spruce', { spruce: 4 }, 1, 0, 3, 9), 8000, 'still buyable at a later venue');
  assert.equal(nextPrice('spruce', { spruce: 5 }, 1, 0, 3, 9), null, 'maxed');
});

test('buying it is crew-wide, costs once, and leaves the pay alone', () => {
  const clock = { t: 1_000_000 };
  const crew = new Crew('SPRC', { cash: 5000, venue: 0, day: 3, up: {} }, { shiftSecs: 60, seed: 3, now: () => clock.t });
  const a = crew.join?.('A') ?? null; void a;
  const rat = [...crew.players.values()][0] ?? crew.addPlayer?.('Rat');
  const bv0 = crew.valueNow().bv;
  assert.ok(crew.buy(rat, 'spruce') !== false);
  assert.equal(crew.up.spruce, 1);
  assert.equal(crew.valueNow().bv, bv0, 'cosmetic: the Ball Value does not move');
  const cash = crew.cash;
  clock.t += 5000; for (let i = 0; i < 40; i++) crew.tick(0.05);
  assert.ok(crew.cash >= cash, 'no running cost');
  assert.equal(crew.toSave().up.spruce, 1, 'it saves');
});

test('the fence, the lamps and the fountain sit inside the yard, clear of the gate and the path', () => {
  const xs = fenceXs();
  assert.ok(xs.length > 40 && xs.every(x => !(x > -8 && x < 2) && !(x > 28 && x < 34.5)));
  for (const l of LAMPS) assert.ok(Math.abs(l.x + 3) > 1.5 && l.z > 9.5, 'off the path (x -3), outside the fence');
  assert.ok(Math.hypot(FOUNTAIN.x + 3, FOUNTAIN.z - 15) > FOUNTAIN.r + 2);
  assert.ok(spruceLine(5).split(' ').length <= 8 && spruceLine(0) === '');
});

test('map review R9: both carts park in the fence gap, not on a post, and the rails stop at the gaps', async () => {
  const { CART } = await import('../web/js/sim.js');
  const { FENCE, FENCE_RUNS } = await import('../web/js/spruce.js');
  const xs = fenceXs(), CART_HALF = 1.2;   // a parked cart lies along x (yaw pi/2): 2.4 m long
  for (const p of [CART.PARK, CART.PARK2]) {
    assert.ok(FENCE.gaps.some(([a, b]) => p.x - CART_HALF >= a && p.x + CART_HALF <= b), `cart at x ${p.x} inside a gap`);
    assert.ok(xs.every(x => Math.abs(x - p.x) > CART_HALF), `no post under the cart at x ${p.x}`);
  }
  let sum = 0;
  for (const [x, len] of FENCE_RUNS) {
    sum += len;
    assert.ok(!FENCE.gaps.some(([a, b]) => x - len / 2 < b - 1e-9 && x + len / 2 > a + 1e-9), `run at ${x} crosses a gap`);
  }
  assert.equal(sum + FENCE.gaps.reduce((s, [a, b]) => s + b - a, 0), FENCE.x1 - FENCE.x0, 'runs + gaps = the whole fence');
});
