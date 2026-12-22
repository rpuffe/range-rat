// The car park (web/js/lotkit.js), the Mower Shed's dressing (shedkit.js) and the stairs' panels (deckkit.js): the Xbox
// budget, and that none of it stands where somebody walks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const { LOT, CARS, carParts, lotGeometry, lotPaintGeometry } = await import('../web/js/lotkit.js');
const { SHED_ART, shedGeometry } = await import('../web/js/shedkit.js');
const { DECK_ART, deckGeometry } = await import('../web/js/deckkit.js');
const { lettering } = await import('../web/js/toyparts.js');
const { MOWER_SHED_BOX } = await import('../web/js/wayfinding.js');
const { MAP } = await import('../web/js/map.js');
const { DUSK, walkRoute, walkAt } = await import('../web/js/dusk.js');
const { mergeParts } = await import('../web/js/boxmerge.js');

const tris = g => g.index.count / 3;
const points = function* (g) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) yield [P.getX(i), P.getY(i), P.getZ(i)]; };
// The middles of the triangles too, so a big flat face cannot hide between its corners.
const spots = function* (g) {
  yield* points(g);
  const P = g.attributes.position, I = g.index;
  for (let i = 0; i < I.count; i += 3) { const v = [0, 1, 2].map(k => I.getX(i + k)); yield ['getX', 'getY', 'getZ'].map(f => v.reduce((a, j) => a + P[f](j), 0) / 3); }
};

test('the car park and the shed are inside the Xbox budget, and Low is much cheaper', () => {
  for (const [name, build, hi, lo] of [['lot', lotGeometry, 6000, 2100], ['paint', lotPaintGeometry, 170, 130], ['shed', shedGeometry, 3000, 1500]]) {
    const a = build(false), b = build(true);
    assert.ok(tris(a) <= hi, `${name} High ${tris(a)}`); assert.ok(tris(b) <= lo, `${name} Low ${tris(b)}`);
    assert.ok(tris(b) < tris(a), name); assert.ok(a.boundingSphere && b.boundingSphere, name + ' is culled when off screen');
    for (const p of points(a)) assert.ok(p.every(Number.isFinite), name);
  }
  assert.ok(tris(deckGeometry(true)) < tris(deckGeometry(false)));
});

test('scenery.js spends three draws where the lines, bodies, cabins and wheels were four', () => {
  const src = readFileSync(new URL('../web/js/scenery.js', import.meta.url), 'utf8');
  for (const f of ['lotPaintGeometry(', 'lotGeometry(', 'shedGeometry(']) assert.equal(src.split(f).length - 1, 1, f);
  assert.doesNotMatch(src, /instM\(/);
  const pull = re => +(src.match(re)?.[1] ?? 0);
  const lines = pull(/mesh\(lotPaintGeometry\(lowDetail\).*decalOpts\((\d)\)/), asphalt = pull(/TEX\.mat\('asphalt'.*decalOpts\((\d)\)/);
  assert.ok(asphalt > 0 && lines > asphalt, `the lines (${lines}) are pulled further forward than the asphalt (${asphalt}), or it draws over them`);
});

test('every car is in its own bay, on the tarmac, and faces the way it is parked', () => {
  assert.equal(CARS.length, 6);
  for (const c of CARS) {
    assert.equal(Math.abs((c.x + 24) % LOT.BAY), 0, 'the middle of a bay');
    const g = mergeParts(carParts(c)); g.computeBoundingBox(); const b = g.boundingBox;
    assert.ok(b.min.y > -0.05 && b.min.y < 0.02, 'wheels on the ground: ' + b.min.y);
    assert.ok(b.max.x < LOT.BAY / 2 - 0.2 && b.min.x > -LOT.BAY / 2 + 0.2, 'inside its lines');
    const z = c.z + (c.yaw ? -1 : 1) * b.max.z;   // the nose
    assert.ok(z > LOT.Z0 + 0.5 && z < LOT.Z1 - 0.5, 'short of the kerb: ' + z);
  }
});

test('nothing stands on the way to the cars at the end of the day, or on the customers\' path', () => {
  const g = lotGeometry(), tall = [...spots(g)].filter(p => p[1] > 0.16), way = [];
  for (let n = 0; n < 6; n++) { const r = walkRoute({ x: 0, z: 5 }, n); for (let d = 0; ; d += 0.25) { const w = walkAt(r, d); way.push([w.x, w.z]); if (w.done) break; } }
  for (let x = -12; x <= -3; x += 0.25) way.push([x, 31]); for (let z = 31; z <= 35.5; z += 0.25) way.push([-12, z]);   // scenery.js ENTRANCE.path
  assert.deepEqual(DUSK.ROUTE.at(-1), [LOT.GATE_X, 31]);
  for (const [x, z] of way) for (const p of tall) if (Math.hypot(p[0] - x, p[2] - z) <= 0.6) assert.fail(`${p.map(v => v.toFixed(2))} is in the way at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  // The kerb is open at the walkway too.
  for (const p of spots(g)) assert.ok(!(Math.abs(p[0] - LOT.GATE_X) < 1.2 && p[2] < 31), 'a kerb across the path');
});

test('the shed keeps its footprint at head height, hides the old lid and leaves the doorway and MOW-E\'s floor clear', () => {
  for (const low of [false, true]) {
    const S = MOWER_SHED_BOX, g = shedGeometry(low), D = S.DOOR, b = g.boundingBox;
    for (const [x, y, z] of spots(g)) {
      if (y < 2) assert.ok(x > S.x0 - 0.4 && x < S.x1 + 0.4 && z > S.z0 - 0.4 && z < S.z1 + 0.4, `${x}, ${y}, ${z} sticks out past the slab`);
      if (y < D.H && y > 0.1 && x > S.x1 - 1) assert.ok(Math.abs(z - MAP.MOWER_SHED.z) > D.W / 2 - 0.01 || x < S.x1 - 1, `${x}, ${y}, ${z} is in the doorway`);
      if (y < 2.3) assert.ok(Math.hypot(x - MAP.MOWER_SHED.x, z - MAP.MOWER_SHED.z) > 1.8, `${x}, ${y}, ${z} is in MOW-E's way`);
    }
    // terrain.js's lid: 0.4 m past the walls, tilted 0.08.
    assert.ok(b.min.x < S.x0 - 0.42 && b.max.x > S.x1 + 0.42 && b.min.z < S.z0 - 0.42 && b.max.z > S.z1 + 0.42);
    assert.ok(SHED_ART.BAND < S.H - 0.25 && SHED_ART.EAVE > S.H + 0.4);
    assert.ok(b.min.x > MAP.FIELD.xMin, 'inside the left net');
  }
});

test('the stairs are no wider than they were: the panels stay inside the treads\' overhang', () => {
  const A = DECK_ART, half = A.STAIR_D / 2 + 0.04 + 1e-4;
  for (const [x, y, z] of points(deckGeometry())) if (x < A.X0 - 0.1 && y < A.Y) assert.ok(Math.abs(z - A.STAIR_Z) <= half, `${x}, ${y}, ${z}`);
});

test('the block letters read left to right and stay on their board', () => {
  const p = lettering('MOWER SHED', 0.5, 0); p.g.computeBoundingBox();
  assert.ok(Math.abs(p.g.boundingBox.max.x + p.g.boundingBox.min.x) < 1e-6 && Math.abs(p.g.boundingBox.max.y - 0.25) < 1e-6);
  assert.throws(() => lettering('?', 1, 0));
});
