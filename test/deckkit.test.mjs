// The Upper Deck's structure and the bay dividers (web/js/deckkit.js): the Xbox budget and the shape the game relies on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const { DECK_ART, DIVIDER, deckGeometry, dividerGeometry, buildDividers } = await import('../web/js/deckkit.js');

const tris = g => g.index.count / 3;

test('the deck is one mesh inside the Xbox budget, on the old footprint', () => {
  const g = deckGeometry(), b = g.boundingBox;
  assert.ok(tris(g) <= 2150, 'deck triangles ' + tris(g));
  assert.ok(g.boundingSphere, 'culled when off screen');
  assert.ok(Math.abs(b.max.y - DECK_ART.WALL_TOP) < 1e-6, 'the wall keeps its height: ' + b.max.y);
  assert.ok(Math.abs(b.min.y) < 1e-6 && b.max.x <= 20.2 && b.max.z <= 6.35, 'nothing sticks out past the wall');
  // The stairs still start at x -25 and reach the floor's height at its left end.
  assert.ok(Math.abs(b.min.x - (DECK_ART.STAIR_X0 - DECK_ART.STEP / 2 - 0.05)) < 0.3, 'stairs start ' + b.min.x);
  assert.equal(DECK_ART.STEPS * DECK_ART.RISE, DECK_ART.Y);
});

test('the deck has a painted ceiling right under its floor, over all of it', () => {
  const P = deckGeometry().attributes.position, N = deckGeometry().attributes.normal, under = DECK_ART.Y - 0.31;
  let x0 = 99, x1 = -99, z0 = 99, z1 = -99;
  for (let i = 0; i < P.count; i++) {
    if (N.getY(i) > -0.99 || Math.abs(P.getY(i) - under) > 0.004) continue;
    x0 = Math.min(x0, P.getX(i)); x1 = Math.max(x1, P.getX(i)); z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i));
  }
  for (const [got, want] of [[x0, DECK_ART.X0], [x1, DECK_ART.X1], [z0, DECK_ART.Z0], [z1, DECK_ART.Z1]]) assert.ok(Math.abs(got - want) < 0.01, `${got} is ${want}`);
});

test('nothing solid crosses a bay opening between the rail and the beam', () => {
  // The loungers hit out through x -20..20 between the posts: no vertex in an opening, from the low rail to the beam.
  const P = deckGeometry().attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (z > 2.6 || z < 1.9 || y < DECK_ART.Y + 0.6 || y > DECK_ART.BEAM_Y - 0.2) continue;
    const off = Math.abs(((x + 20) % 4 + 4) % 4), d = Math.min(off, 4 - off);
    assert.ok(d < 0.2, `a vertex in a bay opening at ${x.toFixed(2)}, ${y.toFixed(2)}`);
  }
});

test('the dividers are one instanced draw, the size of the white sheets they replace', () => {
  const g = dividerGeometry(); g.computeBoundingBox();
  assert.ok(tris(g) <= 60, 'divider ' + tris(g));
  assert.ok(Math.abs(g.boundingBox.max.y - DIVIDER.H) < 1e-6 && Math.abs(g.boundingBox.max.z - DIVIDER.LEN / 2) < 1e-6);
  const im = buildDividers([[-20, 1], [-16, 1], [-12, 1]], new THREE.MeshLambertMaterial({ vertexColors: true }));
  assert.ok(im.isInstancedMesh); assert.equal(im.count, 3);
  im.count = 2; assert.equal(im.count, 2, 'venues.js shows as many as bays are built');
  const src = readFileSync(new URL('../web/js/venues.js', import.meta.url), 'utf8');
  assert.match(src, /dvm\.count = /);
  assert.doesNotMatch(src, /TEX\.mat\('concrete'/, 'no raw concrete left on the deck');
});

test('the beer line starts on the kitchen roof and ends on the deck, and the mugs ride it from end to end', async () => {
  const { LINE, lineGeometry, flightAt } = await import('../web/js/views/deck.js');
  const { kitchenFront } = await import('../web/js/pocketmuni.js');
  const { FRIES } = await import('../web/js/sim.js');
  const down = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3(LINE.FROM.x, 20, LINE.FROM.z);
  const hits = (g, x = 0, z = 0) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.position.set(x, 0, z); m.updateMatrixWorld(true); return new THREE.Raycaster(from, down).intersectObject(m).map(h => h.point.y); };
  const roof = Math.max(...hits(kitchenFront().geometry, FRIES.SHED.x, FRIES.SHED.z + 2.25));   // where main.js puts the kitchen
  const line = hits(lineGeometry());
  assert.ok(Math.min(...line) <= roof && Math.max(...line) >= LINE.FROM.y, `the post runs from the roof (${roof}) to the cable`);
  const A = DECK_ART;
  assert.ok(Math.abs(LINE.TO.x - A.X1) <= 0.17 && Math.abs(LINE.TO.z - A.RAIL_Z) <= 0.17 && LINE.TO.y > A.Y && LINE.TO.y < A.BEAM_Y, 'on the corner post');
  const { x, y, z } = flightAt(0, 0, 0);
  assert.deepEqual({ x, y, z }, LINE.FROM);
  for (let s = 0, p = flightAt(0, 5, 0); s < 5; s += 0.01) { const q = flightAt(s, 5, 0); assert.ok(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 0.4, 'no jump at ' + s); p = q; }
});

test('the weird things under the Upper Deck stand midway between its legs', async () => {
  const { WEIRD } = await import('../web/js/washrules.js');
  const p = deckGeometry(true).attributes.position, legs = [];
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.01 && Math.abs(p.getZ(i) - 3.9) < 0.3) legs.push(p.getX(i));
  assert.ok(legs.length > 0);
  const under = WEIRD.filter(w => w.venue >= 2 && w.x > -20);
  assert.equal(under.length, 5);
  for (const w of under) assert.ok(Math.min(...legs.map(x => Math.abs(x - w.x))) > 1.5, `${w.id} at x ${w.x} is behind a leg`);
});

test('a Rat on foot is kept out of the stairs, and only the stairs', async () => {
  const { offStairs } = await import('../web/js/deckkit.js');
  const at = (x, z) => { const p = { x, z }; return [offStairs(p), p]; };
  for (const [x, z] of [[-24.9, 4], [-22, 2.6], [-22, 5.4], [-21, 4]]) {
    const [moved, p] = at(x, z);
    assert.ok(moved, `${x}, ${z} is on the stairs`);
    assert.equal(offStairs(p), false, 'moved right out');
    assert.ok(Math.hypot(p.x - x, p.z - z) < 1.9, 'to the nearest side');
  }
  for (const [x, z] of [[-22, 1.5], [-22, 6.2], [-26, 4], [-18, 4], [0, 4]]) assert.equal(at(x, z)[0], false, `${x}, ${z} is open ground`);
});
