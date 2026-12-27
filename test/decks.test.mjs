// The boards under a spot (decks.js): what a ball, a Rat or a cart is drawn standing on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deckY, DECK } from '../web/js/decks.js';
import { MAP, onBridge } from '../web/js/map.js';
import { POND } from '../web/js/sim.js';

const across = (b, m, side = 0) => ({ x: b.x - b.uz * m + b.ux * side, z: b.z + b.ux * m + b.uz * side });   // m metres along the span

test('every bridge lifts what is on it, and the grass beside it does not', () => {
  for (const b of MAP.BRIDGES.filter(b => b.id !== 'stones')) {
    for (const m of [-b.len / 2 + 0.1, 0, b.len / 2 - 0.1]) { const p = across(b, m); assert.ok(onBridge(p.x, p.z)); assert.equal(deckY(p.x, p.z), b.cart ? DECK.CART : DECK.PLANK); }
    const off = across(b, 0, b.w / 2 + 0.2), far = across(b, b.len / 2 + 2);
    assert.equal(deckY(off.x, off.z), 0); assert.equal(deckY(far.x, far.z), 0);
  }
  assert.equal(deckY(0, -20), 0); assert.equal(deckY(0, -60), 0);
});

test('a cart climbs the ramps without a jump', () => {
  for (const b of MAP.BRIDGES.filter(b => b.cart)) {
    let last = 0;
    for (let m = -b.len / 2 - 2; m <= b.len / 2 + 2; m += 0.05) { const p = across(b, m), y = deckY(p.x, p.z); assert.ok(Math.abs(y - last) < 0.02, `${b.id} at ${m.toFixed(2)}`); last = y; }
    assert.equal(last, 0);
  }
});

test('the jetty is there only once the pond is open', () => {
  assert.equal(deckY(POND.DOCK.x, POND.DOCK.z), 0);
  assert.equal(deckY(POND.DOCK.x, POND.DOCK.z, true), DECK.JETTY);
});
