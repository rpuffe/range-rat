// fb4-spray: the list of things to spray (web/js/dirtrules.js) and its words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIRT, KIND, markOn, collectDirty, countLabel, inspectLabel, hazardsIn, noteText, noteDue, NOTE, iconOf } from '../web/js/dirtrules.js';
import { FIXTURE_BY_ID } from '../web/js/sim.js';
import { fixtureBuilt } from '../web/js/bays.js';
import { PIP } from '../web/js/bvtext.js';
import { wordCount } from '../web/js/say.js';

const src = (o = {}) => ({ fixtures: {}, built: id => fixtureBuilt(id, 6), fixturePos: FIXTURE_BY_ID, carts: [], weird: [], balls: [], county: false, ...o });

test('hysteresis: marked once the pip turns amber, unmarked only at Spotless', () => {
  assert.equal(markOn(false, PIP.GREEN, DIRT.FIX_ON), false, 'a green pip is not marked');
  assert.equal(markOn(false, PIP.GREEN + 0.01, DIRT.FIX_ON), true);
  assert.equal(markOn(true, 0.2, DIRT.FIX_ON), true, 'half-sprayed stays marked');
  assert.equal(markOn(true, 0.05, DIRT.FIX_ON), false, 'Spotless clears it');
});

test('collectDirty lists the muddy fixtures (built mats only), carts, weird things and County hazards', () => {
  const out = [];
  const s = src({
    fixtures: { sign: 0.5, stand: 0.1, mat0: 0.7, mat8: 0.9 },     // mat8 is not built with 6 mats
    carts: [{ mud: 0.6, x: 30, z: 5 }, { mud: 0.2, x: 32, z: 5 }],
    weird: [{ id: 'gary', x: -15, y: 1, z: 5.8, r: 1, dirt: 1 }, { id: 'gnomes', x: -27, y: 1, z: 5.8, r: 1.4, dirt: 0 }],
    balls: [{ id: 7, x: 10, z: -30, rest: true, kind: 'hazard' }, { id: 8, x: 12, z: -30, rest: true, kind: 'hazwet' }, { id: 9, x: 0, z: -9, rest: true, kind: 'range' }],
  });
  let n = collectDirty(s, new Set(), out);
  assert.deepEqual(out.slice(0, n).map(m => m.key), ['sign', 'mat0', 'cart0', 'gary'], 'no hazards away from the County');
  n = collectDirty({ ...s, county: true }, new Set(), out);
  const got = out.slice(0, n);
  assert.deepEqual(got.map(m => m.key), ['sign', 'mat0', 'cart0', 'gary', 7, 8]);
  assert.equal(got.find(m => m.key === 8).kind, KIND.WET); assert.equal(iconOf(KIND.WET), 1, 'a wet hazard shows the bag arrow');
  assert.equal(got.find(m => m.key === 7).kind, KIND.HAZ); assert.equal(iconOf(KIND.HAZ), 0);
  assert.equal(got.find(m => m.key === 'cart0').cart, 0);
  // the slots are reused, not reallocated
  const first = out[0]; collectDirty(s, new Set(), out); assert.equal(out[0], first);
  // a half-sprayed mat stays on the list while it was marked
  n = collectDirty(src({ fixtures: { mat0: 0.2 } }), new Set(['mat0']), out);
  assert.equal(n, 1);
});

test('collectDirty never passes DIRT.MAX', () => {
  const balls = Array.from({ length: 80 }, (_, i) => ({ id: i, x: i, z: -20, rest: true, kind: 'hazard' }));
  assert.equal(collectDirty(src({ balls, county: true }), new Set(), []), DIRT.MAX);
});

test('the HUD line and the inspection readout', () => {
  assert.equal(countLabel(3), '3 TO SPRAY');
  assert.equal(countLabel(1, true), '1 TO SPRAY · BOOTS');
  assert.equal(countLabel(0, true), 'BOOTS: LOOK DOWN, SPRAY');
  assert.equal(countLabel(0), null);
  assert.equal(inspectLabel(45, 3), 'INSPECTION 0:45 · 3 HAZARDS');
  assert.equal(inspectLabel(61.2, 1), 'INSPECTION 1:02 · 1 HAZARD');
  const balls = [{ x: 0, z: 0, rest: true, kind: 'hazard' }, { x: 3, z: 0, rest: true, kind: 'hazwet' }, { x: 30, z: 0, rest: true, kind: 'hazard' }, { x: 1, z: 0, rest: true, kind: 'range' }];
  assert.equal(hazardsIn({ x: 0, z: 0, r: 10 }, balls), 2);
  assert.equal(hazardsIn(null, balls), 0);
});

test('newly dirty: the words are 8 words or fewer, and the lines are rate-limited', () => {
  for (const t of [NOTE.mat, NOTE.sign, NOTE.stand, NOTE.cart, NOTE.haz, NOTE.many(3), countLabel(12, true), inspectLabel(45, 12)]) assert.ok(wordCount(t) <= 8, t);
  assert.equal(noteText(KIND.FIX, 'mat3'), NOTE.mat);
  assert.equal(noteText(KIND.FIX, 'sign'), NOTE.sign);
  assert.equal(noteText(KIND.HAZ, 5), NOTE.haz);
  assert.equal(noteText(KIND.CART, 'cart0', 2), NOTE.many(2));
  assert.equal(noteText(KIND.WEIRD, 'gary'), null, 'the weird things are dirty from the morning, never news');
  const g = {};
  assert.ok(noteDue(g, 100, false));
  assert.ok(!noteDue(g, 100 + DIRT.NOTE_GAP - 1, false));
  assert.ok(noteDue(g, 100 + DIRT.NOTE_GAP, true));
  assert.ok(!noteDue(g, 100 + DIRT.NOTE_GAP * 2, true), 'hazard lines wait longer');
  assert.ok(noteDue(g, 100 + DIRT.NOTE_GAP * 2, false));
});
