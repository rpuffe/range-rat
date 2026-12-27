// Shop and menu words that state a fact about the rules: they must stay true when the rules move.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOP } from '../web/js/sim.js';
import { keyRows, padMap, storeHint } from '../web/js/bindings.js';
import { Crew } from '../server/crew.mjs';

const tier = (id, i) => SHOP.find(r => r.id === id).tiers[i];

test('the washer row quotes no dollar price: a ball pays differently at every venue', () => {
  for (const t of SHOP.find(r => r.id === 'washer').tiers) assert.doesNotMatch(t.desc, /\$\d/, t.name);
});

test('the fry conveyor makes the two baskets every 3 s its description promises', () => {
  assert.match(tier('shed', 3).desc, /^Two baskets every 3 s/);
  const clock = { t: 1 };
  const crew = new Crew('FRY', { venue: 1, day: 6, venueDay: 2, up: { shed: 3 } }, { shiftSecs: 600, seed: 3, now: () => clock.t });
  crew.join('A'); crew.startShift();
  let baskets = 0; crew.addFries = n => { baskets += n; };
  for (let i = 0; i < 300; i++) { clock.t += 100; crew.tick(0.1); }
  assert.ok(Math.abs(baskets - 20) <= 2, `${baskets} baskets in 30 s`);
});

test('the controls card lists the cart sprint for the pad and the keyboard', () => {
  assert.ok(JSON.stringify(keyRows('cart')).includes('Sprint'));
  assert.ok(JSON.stringify(padMap('cart')).includes('Sprint'));
});

test('no hint calls the shop a store, and the keyboard page names no trigger', () => {
  for (const d of ['pad', 'key']) assert.doesNotMatch(storeHint(d), /store/);
  assert.doesNotMatch(JSON.stringify(keyRows('garage')), /\bLT\b|\bRT\b/);
});
