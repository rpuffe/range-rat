// fb2-armour: what a hit costs, for every source of hits (armourrules.js), and that the shop text and the server agree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMOUR, armourHit, armourOf } from '../web/js/armourrules.js';
import { SHOP_BY_ID, SIM, perks, shopShows } from '../web/js/sim.js';
import { Crew } from '../server/crew.mjs';

test('bare: every ball goes, a full knockdown', () => {
  const h = armourHit({ carried: 60 });
  assert.deepEqual([h.kind, h.lose, h.keep, h.downSecs, h.saved], ['bare', 60, 0, ARMOUR.KNOCK_SECS, false]);
});

test('hard hat: 60 balls keeps 30, odd counts keep the extra one, a single ball is kept', () => {
  assert.equal(armourHit({ carried: 60, hat: true }).keep, 30);
  assert.equal(armourHit({ carried: 25, hat: true }).lose, 12);
  assert.equal(armourHit({ carried: 25, hat: true }).keep, 13);
  assert.equal(armourHit({ carried: 1, hat: true }).keep, 1);
  assert.equal(armourHit({ carried: 0, hat: true }).lose, 0);
  assert.equal(armourHit({ carried: 60, hat: true }).downSecs, ARMOUR.HAT_SECS);
});

test('mattress: the first hit does nothing, a hit inside the window costs a quarter, then it recharges', () => {
  const a = armourHit({ carried: 60, hat: true, mattress: true, now: 100 });
  assert.deepEqual([a.kind, a.saved, a.lose, a.keep, a.downSecs, a.lastSaveT], ['boing', true, 0, 60, 0, 100]);
  const same = armourHit({ carried: 60, hat: true, mattress: true, lastSaveT: 100, now: 100.5 });
  assert.equal(same.quiet, true); assert.equal(same.saved, true);   // the cart still on top of you
  const second = armourHit({ carried: 60, hat: true, mattress: true, lastSaveT: 100, now: 105 });
  assert.deepEqual([second.kind, second.lose, second.keep], ['mattress', 15, 45]);
  const later = armourHit({ carried: 60, hat: true, mattress: true, lastSaveT: 100, now: 100 + ARMOUR.MATTRESS_CD });
  assert.equal(later.kind, 'boing');
});

test('a mattress without hats does nothing, and only the hat row shows the mattress after the hats are bought', () => {
  assert.deepEqual(armourOf({ mattress: 1 }), { hat: false, mattress: false, suit: false });
  assert.deepEqual(armourOf({ hardhat: 1, mattress: 1 }), { hat: true, mattress: true, suit: false });
  const row = SHOP_BY_ID.mattress;
  assert.ok(!shopShows(row, 1, 5, false, 4, 3, {}));
  assert.ok(shopShows(row, 1, 5, false, 4, 3, { hardhat: 1 }));
  assert.ok(!shopShows(row, 0, 9, false, 4, 3, { hardhat: 1 }));   // Club on
  assert.deepEqual(perks({ hardhat: 1, mattress: 1 }).armour, { hat: true, mattress: true, suit: false });
});

test('the shop text names the real numbers', () => {
  const hat = SHOP_BY_ID.hardhat.tiers[1].desc, mat = SHOP_BY_ID.mattress.tiers[1].desc;
  assert.match(hat, /at most half/); assert.match(hat, /60 carried keeps 30/); assert.match(hat, new RegExp(`${SIM.HARDHAT_SECS} s`));
  assert.match(mat, new RegExp(`every ${ARMOUR.MATTRESS_CD} s`)); assert.match(mat, /25%/);
  assert.ok(SHOP_BY_ID.mattress.tiers[1].cost > 0);
});

function crewWith(up, pocket) {
  let t = 1_000_000;
  const c = new Crew('ARM', null, { now: () => t });
  c.up = { ...up }; c.applyUpgrades();
  const p = { id: 'r1', name: 'Rat', x: 0, z: 0, pocket, pocketW: pocket, down: 0, shift: { knockdowns: 0 }, grime: 0 };
  c.players.set(p.id, p);
  return { c, p, tick: s => { t += s * 1000; } };
}

test('Crew.knockDown (every hit source): hat keeps half the pocket, mattress BOINGs then takes a quarter', () => {
  const hat = crewWith({ hardhat: 1 }, 60);
  hat.c.knockDown(hat.p, 'knife');
  assert.equal(hat.p.pocket, 30); assert.equal(hat.p.down, SIM.HARDHAT_SECS); assert.equal(hat.c.balls.size, 30);

  const bare = crewWith({}, 60);
  bare.c.knockDown(bare.p);
  assert.equal(bare.p.pocket, 0); assert.equal(bare.p.down, SIM.KNOCK_SECS);

  const m = crewWith({ hardhat: 1, mattress: 1 }, 60);
  const k0 = m.c.stats.knockdowns;
  m.c.knockDown(m.p, 'cart');
  assert.equal(m.p.pocket, 60); assert.equal(m.p.down, 0); assert.equal(m.c.stats.knockdowns, k0);
  assert.equal(m.c.events.filter(e => e.t === 'knock').at(-1).armour, 'boing');
  m.tick(5);
  m.c.knockDown(m.p);
  assert.equal(m.p.pocket, 45); assert.equal(m.p.down, SIM.HARDHAT_SECS);
  assert.equal(m.c.events.filter(e => e.t === 'knock').at(-1).lost, 15);
});

// ---- fb2-knight: suits of armour
const S = { hat: true, mattress: true, suit: true };

test('suit: the first hit CLANGs, a hit inside the window costs a tenth with no fall, then it recharges', () => {
  const a = armourHit({ carried: 60, ...S, now: 100 });
  assert.deepEqual([a.kind, a.saved, a.lose, a.keep, a.downSecs, a.lastSaveT], ['clang', true, 0, 60, 0, 100]);
  const same = armourHit({ carried: 60, ...S, lastSaveT: 100, now: 100.5 });
  assert.equal(same.quiet, true); assert.equal(same.saved, true);
  const second = armourHit({ carried: 60, ...S, lastSaveT: 100, now: 104 });
  assert.deepEqual([second.kind, second.saved, second.lose, second.keep, second.downSecs], ['suit', false, 6, 54, ARMOUR.SUIT_SECS]);
  assert.equal(second.downSecs, 0);
  assert.equal(second.lastHitT, 104);
  const cartStill = armourHit({ carried: 54, ...S, lastSaveT: 100, lastHitT: 104, now: 104.5 });
  assert.equal(cartStill.quiet, true); assert.equal(cartStill.lose, 0);
  assert.equal(armourHit({ carried: 60, ...S, lastSaveT: 100, now: 100 + ARMOUR.SUIT_CD }).kind, 'clang');
  assert.equal(armourHit({ carried: 9, ...S, lastSaveT: 100, now: 104 }).lose, 0);   // a tenth of 9 rounds down
});

test('suit is better than a mattress, which is better than a hat, and a hit is never meaningless', () => {
  const at = (arm, carried, lastSaveT, now) => armourHit({ carried, ...arm, lastSaveT, now });
  assert.ok(ARMOUR.SUIT_LOSS < ARMOUR.MATTRESS_LOSS && ARMOUR.MATTRESS_LOSS < ARMOUR.HAT_LOSS);
  assert.ok(ARMOUR.SUIT_CD < ARMOUR.MATTRESS_CD);   // the suit saves more often than the mattress
  assert.ok(at(S, 100, 0, 3).lose > 0);              // 100 balls still lose some inside the window
});

test('suit needs the mattress (and the hats): armourOf and the shop gating', () => {
  assert.deepEqual(armourOf({ suit: 1 }), { hat: false, mattress: false, suit: false });
  assert.deepEqual(armourOf({ hardhat: 1, suit: 1 }), { hat: true, mattress: false, suit: false });
  assert.deepEqual(armourOf({ hardhat: 1, mattress: 1, suit: 1 }), { hat: true, mattress: true, suit: true });
  assert.deepEqual(perks({ hardhat: 1, mattress: 1, suit: 1 }).armour, { hat: true, mattress: true, suit: true });
  const row = SHOP_BY_ID.suit;
  assert.ok(row);
  assert.ok(!shopShows(row, 2, 5, false, 4, 3, { hardhat: 1 }));
  assert.ok(shopShows(row, 2, 5, false, 4, 3, { hardhat: 1, mattress: 1 }));
  assert.ok(!shopShows(row, 1, 5, false, 4, 3, { hardhat: 1, mattress: 1 }));   // Tiered on
  assert.ok(row.tiers[1].cost > SHOP_BY_ID.mattress.tiers[1].cost);
});

test('the suit shop text names the real numbers', () => {
  const d = SHOP_BY_ID.suit.tiers[1].desc;
  assert.match(d, new RegExp(`every ${ARMOUR.SUIT_CD} s`)); assert.match(d, new RegExp(`${Math.round(ARMOUR.SUIT_LOSS * 100)}%`));
  assert.match(d, /on your feet/); assert.equal(ARMOUR.SUIT_SECS, 0); assert.match(d, /CLANG/);
});

test('Crew.knockDown with a suit: CLANG, then a tenth lost with no knockdown, no stat, and a cart gets no second hit', () => {
  const m = crewWith({ hardhat: 1, mattress: 1, suit: 1 }, 60);
  const k0 = m.c.stats.knockdowns;
  m.c.knockDown(m.p, 'cart');
  assert.equal(m.p.pocket, 60); assert.equal(m.p.down, 0);
  assert.equal(m.c.events.filter(e => e.t === 'knock').at(-1).armour, 'clang');
  m.tick(4);
  m.c.knockDown(m.p, 'knife');
  assert.equal(m.p.pocket, 54); assert.equal(m.p.down, 0); assert.equal(m.c.stats.knockdowns, k0);
  const ev = m.c.events.filter(e => e.t === 'knock').at(-1);
  assert.deepEqual([ev.armour, ev.lost], ['suit', 6]); assert.equal(m.c.balls.size, 6);
  m.tick(0.5);
  m.c.knockDown(m.p, 'cart');   // the same cart, still on top of you
  assert.equal(m.p.pocket, 54); assert.equal(m.c.balls.size, 6);
  m.tick(8);
  m.c.knockDown(m.p);
  assert.equal(m.c.events.filter(e => e.t === 'knock').at(-1).armour, 'clang');
  // the mattress alone is unchanged
  const mat = crewWith({ hardhat: 1, mattress: 1 }, 60);
  mat.c.knockDown(mat.p); assert.equal(mat.c.events.filter(e => e.t === 'knock').at(-1).armour, 'boing');
});

test('the snapshot reports each free save countdown using the server clock', () => {
  for (const suit of [0, 1]) {
    const { c, p, tick } = crewWith({ hardhat: 1, mattress: 1, suit }, 20);
    Object.assign(p, { yaw: 0, online: 1, air: 0, hand: 'gear' });
    const secs = () => c.snapshot().players[0].saveSecs;
    const cd = suit ? ARMOUR.SUIT_CD : ARMOUR.MATTRESS_CD;
    assert.equal(secs(), 0);
    c.knockDown(p);
    assert.equal(secs(), cd);
    tick(cd - 0.2);
    assert.equal(secs(), 1);
    tick(0.2);
    assert.equal(secs(), 0);
  }
});
