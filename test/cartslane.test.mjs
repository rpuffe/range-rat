// Carts lane (owner feedback): the second cart at level 2, a cart bridge on each creek branch, the ATV / duck kit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { SHOP_BY_ID, shopShows, nextPrice, perks, stepCart, CART } from '../web/js/sim.js';
import { MAP, cartBlocked, cartAfloat, onBridge, creekPoint, creekLength } from '../web/js/map.js';
import { AMPH, amphShows, bobAt } from '../web/js/cartamph.js';

const DRY = { venue: 0 }, CLUB = { venue: 1, vday: 3 };
const PARK = { x: 31, z: 10 };

// 2 m-grid flood fill of where a cart can drive from the parking spot (the optional `ban` takes a bridge's deck away).
function reach(world, ban = null) {
  const key = (i, j) => i * 1000 + j, seen = new Set(), q = [[Math.round(PARK.x / 2), Math.round(PARK.z / 2)]];
  const blocked = (x, z) => cartBlocked(x, z, world) || (ban && onBridge(x, z, 0.5)?.id === ban);
  seen.add(key(...q[0]));
  while (q.length) {
    const [i, j] = q.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj, k = key(a, b);
      if (seen.has(k) || blocked(a * 2, b * 2)) continue;
      seen.add(k); q.push([a, b]);
    }
  }
  return (x, z) => seen.has(key(Math.round(x / 2), Math.round(z / 2)));
}

test('level 2: the second cart is sold at the Range Club, not the Muni', () => {
  assert.equal(SHOP_BY_ID.cart.tiers[3].name, 'A second cart');
  assert.equal(nextPrice('cart', { cart: 2 }, 1, 0, 0), null, 'not at the Muni');
  assert.ok(nextPrice('cart', { cart: 2 }, 1, 0, 1) > 0, 'the Club sells it');
  assert.ok(nextPrice('cart', { cart: 2 }, 1, 0, 1) < nextPrice('cart', { cart: 1 }, 1, 0, 1) * 20, 'priced for the Club');
  const crew = new Crew('TWO', { venue: 1, day: 6, venueDay: 2, cash: 1e6, up: { cart: 2 } }, { seed: 5 });
  const p = crew.join('A'); crew.connect(p);
  crew.input(p, { a: [{ t: 'buy', id: 'cart' }] });
  assert.equal(crew.up.cart, 3);
  assert.equal(crew.carts.length, 2, 'a fleet of two by level 2');
});

test('bridges: a cart bridge on each branch of the creek, and the cart can use either one alone', () => {
  const cb = MAP.BRIDGES.filter(b => b.cart);
  assert.deepEqual(cb.map(b => b.branch).sort(), ['in', 'out']);
  for (const b of cb) {
    for (let a = -b.len / 2; a <= b.len / 2; a += 0.5) {
      assert.equal(cartBlocked(b.x + -b.uz * a, b.z + b.ux * a, DRY), false, `${b.id} deck a=${a}`);
    }
    assert.equal(cartBlocked(b.x + b.ux * (b.w / 2 + 3), b.z + b.uz * (b.w / 2 + 3), DRY), true, `${b.id}: beside the deck is creek`);
  }
  const back = [[0, -150], [-40, -80], [60, -130], [-50, -160]];   // the far side of the creek and the pond
  for (const ban of ['cart', 'cart2']) {
    const r = reach(DRY, ban);
    for (const [x, z] of back) assert.ok(r(x, z), `with ${ban} closed the back at ${x},${z} is still reachable`);
  }
  const both = reach(DRY, 'cart'), none = (() => { const f = reach(DRY, 'cart2'); return f; })();
  assert.ok(both(-40, -80) && none(60, -130));
});

test('bridges: the foot bridges stay foot bridges', () => {
  assert.equal(cartBlocked(-38, -52, DRY), true);
  assert.equal(cartBlocked(40, -106, DRY), true);
});

test('ATV / duck kit: a crew-wide shop row that appears once the crew owns a cart', () => {
  const row = SHOP_BY_ID.amph;
  assert.equal(shopShows(row, 1, 5, false, 1, 3, {}), false, 'no cart, no row');
  assert.equal(shopShows(row, 1, 5, false, 1, 3, { cart: 1 }), true);
  assert.equal(shopShows(row, 0, 5, false, 1, null, { cart: 1 }), false, 'the Club and up');
  assert.equal(nextPrice('amph', {}, 1, 0, 1, 5, false, 3), null);
  const atv = nextPrice('amph', { cart: 1 }, 1, 0, 1, 5, false, 3), cost2 = nextPrice('amph', { cart: 1 }, 4, 0, 1, 5, false, 3);
  assert.ok(atv > 0 && cost2 > atv, 'scales with the crew');
  assert.equal(perks({ amph: 1 }).amph, 1);
  assert.equal(perks({ amph: 2 }).amph, 2);
  assert.equal(perks({}).amph, 0);
  assert.equal(nextPrice('amph', { cart: 1, amph: 1 }, 1, 0, 1, 5, false, 1), null, 'duck floats wait for the pond (Club day 2)');
  assert.ok(nextPrice('amph', { cart: 1, amph: 1 }, 1, 0, 1, 5, false, 2) > atv);
});

test('ATV tyres drive the creek, duck floats drive the pond, nothing else changes', () => {
  const c = creekPoint('out', 8), pond = { x: MAP.POND.x, z: MAP.POND.z };
  assert.equal(cartBlocked(c.x, c.z, CLUB), true);
  assert.equal(cartBlocked(c.x, c.z, { ...CLUB, amph: 1 }), false, 'ATV: the creek');
  assert.equal(cartBlocked(pond.x, pond.z, { ...CLUB, amph: 1 }), true, 'ATV: not the pond');
  assert.equal(cartBlocked(pond.x, pond.z, { ...CLUB, amph: 2 }), false, 'duck: the pond');
  assert.equal(cartBlocked(c.x, c.z, { ...CLUB, amph: 2 }), false);
  for (const w of [{ ...CLUB, amph: 2 }]) {
    assert.equal(cartBlocked(34, -150, w), true, 'the Rock still stops it');
    assert.equal(cartBlocked(-48, -128, w), true, 'the Tractor too');
    assert.equal(cartBlocked(0, -191, w), true, 'and the nets');
  }
  // a duck cart reaches the whole back from the parking spot with both bridges shut
  const r = reach({ ...CLUB, amph: 2 }, 'cart');
  assert.ok(r(pond.x, pond.z + 20) && r(0, -150));
});

test('afloat: a kit cart paddles at 60% on the creek and the pond, full speed on a bridge or dry land', () => {
  const w = { ...CLUB, amph: 2 }, c = creekPoint('out', 8);
  assert.equal(cartAfloat(c.x, c.z, w), true);
  assert.equal(cartAfloat(MAP.POND.x, MAP.POND.z, w), true);
  assert.equal(cartAfloat(0, -20, w), false);
  const br = MAP.BRIDGES.find(b => b.cart);
  assert.equal(cartAfloat(br.x, br.z, w), false, 'the deck is dry');
  assert.equal(cartAfloat(c.x, c.z, CLUB), false, 'no kit, nothing afloat');
  const dry = { x: 0, z: -20, yaw: 0, v: 0 }, wet = { x: c.x, z: c.z, yaw: 0, v: 0 };
  for (let i = 0; i < 200; i++) { stepCart(dry, 1, 0, 0.02, 10, w); stepCart(wet, 1, 0, 0.02, 10, w); wet.z = c.z; wet.x = c.x; }
  assert.ok(Math.abs(wet.v - 10 * CART.WATER_MUL) < 1e-6, `afloat top speed ${wet.v}`);
  assert.ok(Math.abs(dry.v - 10) < 1e-6);
});

test('the server lets a driven kit cart cross the creek, and a plain one stops at the bank', () => {
  for (const [amph, crosses] of [[0, false], [1, true]]) {
    const crew = new Crew('AMPH', { venue: 1, day: 6, venueDay: 2, cash: 0, up: { cart: 2, amph } }, { seed: 5 });
    const p = crew.join('A'); crew.connect(p);
    const cart = crew.carts[0]; cart.driver = p.id; cart.movedAt = 0;
    const s = creekPoint('out', 8);
    // a point 5 m either side of the creek at s
    const nx = -s.dz, nz = s.dx;
    cart.x = s.x + nx * 5; cart.z = s.z + nz * 5;
    for (let k = 0; k < 40; k++) crew.driveTo(p, { x: s.x - nx * 5, z: s.z - nz * 5, yaw: 0 }, (k + 1) * 100);
    const side = (cart.x - s.x) * nx + (cart.z - s.z) * nz;
    assert.equal(side < 0, crosses, `amph ${amph}: side ${side.toFixed(2)}`);
  }
});

test('the kit look: tyres from level 1, floats and the duck from level 2, bobbing only afloat', () => {
  assert.equal(amphShows(0, 'tyres'), false); assert.equal(amphShows(1, 'tyres'), true);
  assert.equal(amphShows(1, 'floats'), false); assert.equal(amphShows(2, 'floats'), true); assert.equal(amphShows(2, 'duck'), true);
  assert.equal(bobAt(0.3, false), 0);
  assert.ok(Math.abs(bobAt(0.1, true)) <= AMPH.BOB.amp + 1e-9 && bobAt(0.1, true) !== 0);
});

// Owner feedback: "the golf cart should have sprint, short but a sprint, to make it faster than sprinting".
test('the cart sprints: a short burst that outruns any Rat on foot, and never stacks with a ping boost', async () => {
  const { SPRINT, sprintSecs, cartBurst } = await import('../web/js/sim.js');
  const foot = perks({ shoes: 3 }).walk * SPRINT.SPEED;                       // carbon spikes, sprinting
  for (const tier of [1, 2]) assert.ok(perks({ cart: tier }).cartSpeed * CART.SPRINT > foot, `cart tier ${tier} beats ${foot.toFixed(1)} m/s`);
  assert.ok(perks({ cart: 1 }).cartSpeed < foot, 'without it the first cart is slower than a sprint (why it was asked for)');
  assert.ok(CART.SPRINT_SECS <= sprintSecs(1), 'short');
  assert.equal(cartBurst(false, false), 1); assert.equal(cartBurst(false, true), CART.SPRINT);
  assert.equal(cartBurst(true, true), CART.BOOST); assert.equal(cartBurst(true, false), CART.BOOST);
  // Driven for the length of the bar from top speed, the sprint covers more ground and gets there at once.
  const w = {}, vmax = perks({ cart: 1 }).cartSpeed, a = { x: 0, z: -40, yaw: 0, v: vmax }, b = { ...a };
  for (let t = 0; t < CART.SPRINT_SECS; t += 0.02) { stepCart(a, 1, 0, 0.02, vmax, w); stepCart(b, 1, 0, 0.02, vmax * CART.SPRINT, w, CART.SPRINT_ACCEL); }
  assert.ok(Math.abs(b.v - vmax * CART.SPRINT) < 1e-6 && a.v === vmax);
  assert.ok(a.z - b.z > 8, `the sprint gains ${(a.z - b.z).toFixed(1)} m`);
});

// Owner feedback: "cart should have sharper turning radius" and "make the braking faster".
test('the cart turns inside five metres at top speed and stops from it in about four', () => {
  const w = {}, vmax = perks({ cart: 1 }).cartSpeed;
  assert.ok(vmax / CART.TURN <= 5, `radius ${(vmax / CART.TURN).toFixed(1)} m`);
  const c = { x: 0, z: -40, yaw: 0, v: vmax }; let t = 0;
  while (c.v > 0.3 && t < 5) { stepCart(c, -1, 0, 0.02, vmax, w); t += 0.02; }
  assert.ok(t < 0.5, `braked in ${t.toFixed(2)} s`);
  assert.ok(-40 - c.z < 4, `in ${(-40 - c.z).toFixed(1)} m`);
  const d = { x: 0, z: -40, yaw: 0, v: vmax }; t = 0;
  while (d.v > 0 && t < 5) { stepCart(d, 0, 0, 0.02, vmax, w); t += 0.02; }
  assert.ok(t < 2 && t > 1, `coasts to a stop in ${t.toFixed(2)} s`);
});
