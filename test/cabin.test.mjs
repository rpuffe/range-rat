// Pacing lane: the Rat Cabin's silly toys (design/fb-pacing.md item 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHOP_BY_ID, nextPrice, priceScale, shopShows, tierLock } from '../web/js/sim.js';
import { CABIN, CABIN_ROW, cabinTier, hasCabin, TOYS, TOY_R, CORNER, SHACK, LOOK_TIERS, cabinLook, lookKey, toyAt, promptFor, TUNES, nextTune, mascotLine, MASCOT_LINES, cabinLine } from '../web/js/cabin.js';
import { FOUNTAIN, LAMPS, BEDS } from '../web/js/spruce.js';
import { MAP } from '../web/js/map.js';
import { FRIES, SIM, CART } from '../web/js/sim.js';
import { FENCE } from '../web/js/spruce.js';
import { visOf } from '../web/js/upgradevis.js';
import { wordCount } from '../web/js/say.js';
import { Crew } from '../server/crew.mjs';

test('the row: four tiers, in the shop, one-off prices, nothing that pays or bills', () => {
  assert.equal(SHOP_BY_ID.cabin, CABIN_ROW);
  const t = CABIN_ROW.tiers;
  assert.equal(t.length, 5);
  for (let i = 2; i < t.length; i++) assert.ok(t[i].cost > t[i - 1].cost);
  assert.equal(cabinTier({ cabin: 9 }), 4); assert.equal(cabinTier({}), 0); assert.ok(hasCabin({ cabin: 2 }, CABIN.RADIO));
  assert.ok(t.every(x => !x.upkeep && !x.bill && !x.pay));
});

test('Muni day 3 (the hat stand, the radio), day 4 (the mascot), the Club (the flag pole); 4P prices x2.2', () => {
  assert.equal(shopShows(CABIN_ROW, 0, 2), false);
  assert.equal(shopShows(CABIN_ROW, 0, 3), true);
  assert.equal(nextPrice('cabin', {}, 4, 0, 0, 3), Math.round(120 * priceScale(4)));
  assert.equal(nextPrice('cabin', { cabin: 2 }, 1, 0, 0, 3), null, 'mascot: day 4');
  assert.equal(nextPrice('cabin', { cabin: 2 }, 1, 0, 0, 4), 800);
  assert.ok(tierLock(CABIN_ROW, 3, 0, 9), 'the flag pole waits for the Club');
  assert.equal(nextPrice('cabin', { cabin: 3 }, 1, 0, 1, 9), 2500);
  const muni = CABIN_ROW.tiers.slice(1, 4).reduce((a, x) => a + x.cost, 0);
  assert.ok(Math.round(muni * priceScale(4)) <= 3000, 'the Muni tiers stay small next to the Muni surplus');
});

test('RAT CORNER: the toys stand outside the cabin, apart, facing the way in; the fountain between the arch and the cabin', () => {
  const pts = Object.values(TOYS), P = CORNER.PLAZA;
  for (const a of pts) {
    assert.ok(a.x > P.x0 && a.x < P.x1 && a.z > P.z0 && a.z < P.z1 && a.z < 9.5, 'inside the paving and the fence');
    assert.ok(a.x > FRIES.SHED.x + 6, 'on the far side of the kitchen');
    assert.ok(a.x < MAP.FIELD.xMax - 1, 'inside the right net');
    assert.ok(!(a.x > SHACK.x0 && a.x < SHACK.x1 && a.z > SHACK.z0 && a.z < SHACK.z1), 'outside the cabin, where you can reach it');
    for (const b of pts) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2.5, 'toys are a stride and a half apart (the nearest one wins the button)');
    // its front (local +z, rotated by yaw) points out of the plaza, toward the arch it is approached through
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), toArch = { x: CORNER.ARCH.x - a.x, z: CORNER.ARCH.z - a.z }, d = Math.hypot(toArch.x, toArch.z);
    assert.ok((fx * toArch.x + fz * toArch.z) / d > 0.5, 'faces the way in');
  }
  for (const l of LAMPS) assert.ok(l.z > 9.5);
  for (const x of BEDS) assert.ok(Math.abs(x - TOYS[4].x) > 2.5 || Math.abs(8.4 - TOYS[4].z) > 1);
  assert.ok(Math.hypot(FOUNTAIN.x - CORNER.x, FOUNTAIN.z - CORNER.z) < 0.01, 'the fountain is the plaza centrepiece');
  assert.ok(CORNER.ARCH.x < FOUNTAIN.x - FOUNTAIN.r && FOUNTAIN.x + FOUNTAIN.r + 1 < SHACK.PORCH.x0, 'arch, fountain, then a walkway, then the porch');
  for (const a of pts) assert.ok(Math.hypot(FOUNTAIN.x - a.x, FOUNTAIN.z - a.z) > FOUNTAIN.r + 1.2, 'the toys clear the fountain');
});

test('the cabin stands inside the corner, clear of the nets, the fence beds, the return, the carts and Gary', () => {
  const S = SHACK, x0 = S.PORCH.x0 - 0.4, x1 = S.x1 + 0.35, z0 = S.DECK.z0, z1 = S.z1 + 0.3;   // footprint with steps and eaves
  assert.ok(x0 > CORNER.PLAZA.x0 && x1 < MAP.NETS.side, 'on the plaza, short of the right net');
  assert.ok(z0 >= CORNER.PLAZA.z0 && z1 < FENCE.z - 1.1 - 0.45, 'clear of the fence and its flower beds');
  for (const p of [SIM.STAND, CART.PARK, CART.PARK2, FRIES.SHED]) assert.ok(p.x < x0 - 10, 'nowhere near the return, the carts or the kitchen');
  assert.ok(S.DOOR.z1 < S.WINDOW.z0 && S.WINDOW.z1 < S.z1 && S.DOOR.z0 > S.z0, 'the door and window fit the front wall');
});

test('every tier makes the cabin more elaborate: it gains parts and only swaps the tarp for better', () => {
  const swapped = { tarp: 'walls', tarpRoof: 'roof', tyres: 'roof' };   // a part a tier retires, and what replaces it
  let prev = null;
  for (let t = 0; t <= 4; t++) {
    const L = cabinLook(t), on = Object.keys(L).filter(k => L[k]);
    if (prev) {
      const pOn = Object.keys(prev).filter(k => prev[k]);
      assert.ok(on.filter(k => !prev[k]).length >= 2, `tier ${t} adds at least two parts`);
      for (const k of pOn) if (!L[k]) assert.ok(L[swapped[k]], `tier ${t} drops ${k} only for ${swapped[k]}`);
    }
    prev = L;
  }
  assert.equal(cabinLook(0).tarp && cabinLook(0).bucket, true, 'tier 0: a tarp and a bucket (the shop says so)');
  for (const k of Object.keys(LOOK_TIERS)) assert.ok([0, 1, 2, 3, 4].some(t => cabinLook(t)[k]), k);
});

test('other upgrades leave touches on the cabin, only once the part they hang on exists', () => {
  assert.equal(cabinLook(0, { spruce: 5, amen: 1 }).trim, false, 'no walls, no trim');
  assert.equal(cabinLook(1, { spruce: 1 }).trim, true);
  assert.equal(cabinLook(1, { spruce: 2 }).bunting, true);
  assert.equal(cabinLook(1, { spruce: 3 }).windowBox, false, 'no window yet');
  assert.equal(cabinLook(2, { spruce: 3 }).windowBox, true);
  assert.equal(cabinLook(2, { amen: 1 }).canvas, false, 'no porch yet');
  assert.equal(cabinLook(3, { amen: 1 }).canvas, true);
  assert.notEqual(lookKey(3, {}, false), lookKey(3, { amen: 1 }, false));
  assert.notEqual(lookKey(3, {}, false), lookKey(3, {}, true), 'Low graphics builds the simpler cabin');
  assert.equal(lookKey(3, { gear: 2, cash: 5 }, false), lookKey(3, {}, false), 'unrelated upgrades never rebuild it');
});

test('every shop line names what that tier visibly adds', () => {
  const words = { 1: ['walls', 'hat'], 2: ['roof', 'window', 'radio'], 3: ['porch', 'lights', 'Dimples'], 4: ['deck', 'sign', 'flag'] };
  for (const [t, ws] of Object.entries(words)) {
    const L = cabinLook(+t), desc = CABIN_ROW.tiers[t].desc.toLowerCase(), look = visOf('cabin', +t).look.toLowerCase();
    for (const w of ws) { assert.ok(desc.includes(w.toLowerCase()), `tier ${t} desc: ${w}`); assert.ok(look.includes(w.toLowerCase()), `tier ${t} vis: ${w}`); }
    assert.ok({ 1: L.walls, 2: L.roof && L.window, 3: L.porch && L.lights, 4: L.deck && L.sign }[t], `tier ${t}: the look has it`);
  }
  assert.match(CABIN_ROW.tiers[0].desc, /tarp and a bucket/);
});

test('toyAt: the nearest owned toy within reach, else nothing; prompts are short', () => {
  assert.equal(toyAt({ x: TOYS[1].x, z: TOYS[1].z }, 4), CABIN.HATS);
  assert.equal(toyAt({ x: TOYS[3].x + 0.5, z: TOYS[3].z }, 4), CABIN.MASCOT);
  assert.equal(toyAt({ x: TOYS[3].x, z: TOYS[3].z }, 2), 0, 'not bought yet');
  assert.equal(toyAt({ x: 20, z: 0 }, 4), 0); assert.equal(toyAt(null, 4), 0);
  for (const k of [1, 2, 3, 4]) { const p = promptFor(k, 'A'); assert.ok(p.startsWith('A:') && wordCount(p) <= 8, p); }
});

test('the radio never plays the same tune twice running; the mascot has lines; every line is short', () => {
  let n = 0; for (let i = 0; i < 20; i++) { const m = nextTune(n); assert.notEqual(m, n); n = m; }
  assert.ok(TUNES.every(t => t.length >= 5));
  assert.equal(mascotLine(0), MASCOT_LINES[0]); assert.equal(mascotLine(MASCOT_LINES.length), MASCOT_LINES[0]);
  for (const l of [...MASCOT_LINES, ...[1, 2, 3, 4].map(cabinLine)]) assert.ok(wordCount(l) <= 9, l);
});

test('buying a toy is crew-wide, costs once, and leaves the pay alone', () => {
  const clock = { t: 1_000_000 };
  const crew = new Crew('CABN', { cash: 5000, venue: 0, day: 3, up: {} }, { shiftSecs: 60, seed: 3, now: () => clock.t });
  const rat = crew.join('R'); crew.connect(rat);
  const bv0 = crew.valueNow().bv;
  assert.ok(crew.buy(rat, 'cabin'));
  assert.equal(crew.up.cabin, 1);
  assert.equal(crew.valueNow().bv, bv0);
  assert.equal(crew.toSave().up.cabin, 1);
});
