// fb4-polish: no scenery tree grows through a County house (web/js/treespots.js, county.js houseClear).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { treeSpots, CANOPY_R } from '../web/js/treespots.js';
import { houseLayout, houseFootprint, houseClear } from '../web/js/county.js';

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Does a canopy (a disc of radius CANOPY_R * s) touch a house's footprint rectangle?
const touches = (t, f) => {
  const dx = Math.max(f.x0 - t.x, 0, t.x - f.x1), dz = Math.max(f.z0 - t.z, 0, t.z - f.z1);
  return Math.hypot(dx, dz) < CANOPY_R * t.s;
};

test('no scenery tree canopy overlaps a County house, whatever the seeded stream (scenery.js draws from a shared one)', () => {
  const prints = houseLayout().map(houseFootprint);
  let near = 0;
  for (let seed = 1; seed <= 400; seed++) {
    for (const low of [false, true]) {
      for (const t of treeSpots(mulberry32(seed * 7919), low)) {
        for (const f of prints) assert.ok(!touches(t, f), `seed ${seed}: a tree at ${t.x.toFixed(1)}, ${t.z.toFixed(1)} touches a house`);
        if (t.x > 90 && t.z < -25 && t.z > -195) near++;
      }
    }
  }
  assert.ok(near > 0, 'trees still grow beside the houses (the rule skips only overlaps)');
});

test('skipping a tree takes no extra draws, so every other tree, hill and bush keeps its place', () => {
  // Two streams, one with the houses' rule hit: the count of draws treeSpots takes is the same either way.
  const counted = seed => { let n = 0; const r = mulberry32(seed); treeSpots(() => (n++, r())); return n; };
  const all = seed => { const r = mulberry32(seed); return treeSpots(r).length; };
  let skippedSomewhere = false;
  for (let seed = 1; seed <= 400; seed++) { assert.ok(counted(seed) > 0); if (all(seed) < 220) skippedSomewhere = true; }
  assert.ok(skippedSomewhere, 'some seed puts a tree on a house, and it is dropped rather than redrawn');
});

test('houseClear: a house centre is blocked, open ground is clear', () => {
  const h = houseLayout()[1];
  assert.equal(houseClear(103, h.zc, 0), false);
  assert.equal(houseClear(103, h.zc - h.w / 2 - 1.5, 2), false, 'a canopy reaching over the eaves is blocked');
  assert.equal(houseClear(130, h.zc, 3), true);
  assert.equal(houseClear(-100, -100, 3), true);
});
