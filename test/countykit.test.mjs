// The County's back yards, houses and drones (web/js/countykit.js, views/countyhouses.js): the Xbox budget, and that the
// scenery stays where the yards' own rules put it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const { LAWN, GATE, POOL_ART, DRONE, crate, lawnGeometry, yardParts, droneGeometry, rotorGeometry, basketGeometry } = await import('../web/js/countykit.js');
const { houseParts } = await import('../web/js/views/countyhouses.js');
const { mergeParts } = await import('../web/js/boxmerge.js');
const { MAP } = await import('../web/js/map.js');
const { HOUSE } = await import('../web/js/county.js');

const Y = MAP.YARDS, tris = g => (g.index?.count ?? g.attributes.position.count) / 3;
const points = function* (g) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) yield [P.getX(i), P.getY(i), P.getZ(i)]; };

test('the yards and houses are two meshes inside the Xbox budget', () => {
  const cost = low => tris(lawnGeometry(Y, low)) + tris(mergeParts([...yardParts(Y, low), ...houseParts(low)]));
  assert.ok(cost(false) <= 8200, 'high ' + cost(false)); assert.ok(cost(true) <= 4500, 'low ' + cost(true));
});

test('a drone is three draws and stays cheap', () => {
  const cost = low => tris(droneGeometry(low)) + DRONE.ROTORS.length * tris(rotorGeometry(low)) + tris(basketGeometry(low));
  assert.ok(cost(false) <= 1000, 'high ' + cost(false)); assert.ok(cost(true) <= 600, 'low ' + cost(true));
});

test('the lawns cover the yards once: flat, facing up, no gap and no overlap to flicker', () => {
  for (const low of [false, true]) {
    const g = lawnGeometry(Y, low), p = [...points(g)]; let area = 0;
    for (let i = 0; i < p.length; i += 3) {
      const [a, b, c] = [p[i], p[i + 1], p[i + 2]], up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      assert.ok(up > 0, 'faces up'); area += up / 2;
    }
    assert.ok(p.every(q => Math.abs(q[1] - LAWN.Y) < 1e-6 && q[0] >= Y.xMin && q[0] <= Y.xMax && q[2] >= Y.zMin && q[2] <= Y.zMax));
    assert.ok(Math.abs(area - (Y.xMax - Y.xMin) * (Y.zMax - Y.zMin)) < 0.1, 'area ' + area);
  }
});

test('every fence keeps its gate open, and nothing in the yards reaches the net', () => {
  const mid = (Y.xMin + Y.xMax) / 2;
  for (const low of [false, true]) {
    for (const [x, y, z] of points(mergeParts(yardParts(Y, low)))) {
      assert.ok(x < Y.NET_X, 'short of the net');
      if (y > 0.3 && Y.FENCES.some(f => Math.abs(z - f) < 0.3)) assert.ok(Math.abs(x - mid) > GATE / 2 - 0.2, 'the gate is open at ' + x);
    }
    for (const [x] of points(mergeParts(houseParts(low)))) assert.ok(x >= Y.NET_X + HOUSE.PORCH_GAP - 0.01, 'a house clear of the net: ' + x);
  }
});

test('the pool is as wide as the rules say and its water sits inside the rim', () => {
  const near = [...points(mergeParts(yardParts(Y, true)))].filter(([x, , z]) => Math.hypot(x - Y.POOL.x, z - Y.POOL.z) < Y.POOL.r + 0.3);
  const reach = Math.max(...near.map(([x, , z]) => Math.hypot(x - Y.POOL.x, z - Y.POOL.z)));
  assert.ok(Math.abs(reach - Y.POOL.r) < 0.02, 'reach ' + reach);
  assert.ok(POOL_ART.WATER > POOL_ART.TUBE && POOL_ART.WATER < 2 * POOL_ART.TUBE);
});

test('mergeParts keeps a geometry\u2019s own colours unless the part names one', () => {
  const two = mergeParts([crate(1, 1, 1, 'T', 0xff0000), crate(1, 1, 1, 'D', 0x0000ff)]);
  const kept = mergeParts([{ g: two.clone() }]).attributes.color.array, painted = mergeParts([{ g: two.clone(), color: 0x00ff00 }]).attributes.color;
  assert.deepEqual([...kept], [...two.attributes.color.array]);
  for (let i = 0; i < painted.count; i++) assert.deepEqual([painted.getX(i), painted.getY(i), painted.getZ(i)], [0, 1, 0]);
});
