// The pressure washer's nozzles (web/js/nozzlekit.js): one small cached mesh a tier of the wand row.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const { nozzleGeometry, nozzleParts } = await import('../web/js/nozzlekit.js');
const { NOZZLE } = await import('../web/js/upgradevis.js');
const { SHOP } = await import('../web/js/sim.js');

const tris = g => g.index.count / 3;

test('a nozzle for every tier of the wand row, each its own shape, each under 400 triangles', () => {
  const n = SHOP.find(i => i.id === 'wand').tiers.length;
  assert.equal(NOZZLE.length, n);
  const sizes = new Set();
  for (let t = 0; t < n; t++) {
    const g = nozzleGeometry(t);
    assert.ok(tris(g) <= 400, `tier ${t}: ${tris(g)}`);
    assert.ok(g.attributes.color && g.boundingSphere);
    sizes.add(tris(g) + ':' + g.boundingBox.min.y.toFixed(3));
    assert.equal(nozzleGeometry(t), g, 'built once');
    assert.equal(nozzleParts(t)[0].g.parameters.height, 0.035, 'the collar is the old nozzle, where the lance ends');
  }
  assert.equal(sizes.size, n, 'no two tiers look alike');
  assert.equal(nozzleGeometry(99), nozzleGeometry(n - 1)); assert.equal(nozzleGeometry(-1), nozzleGeometry(0));
});

test('the muzzle points down the barrel, and only the foam cannon carries a bottle', () => {
  for (let t = 0; t < NOZZLE.length; t++) {
    const b = nozzleGeometry(t).boundingBox;
    assert.ok(b.min.y < -0.03 && b.min.y > -0.16, `tier ${t} reaches ${b.min.y}: forward, and not far past the spray's tip`);
    assert.ok(b.max.y <= 0.06, 'nothing back along the lance');
    assert.equal(b.max.z > 0.15, t === 3, 'a bottle hangs under tier 3 only');
  }
  assert.ok(nozzleGeometry(1).boundingBox.max.x > nozzleGeometry(0).boundingBox.max.x * 1.5, 'the fan is wide');
  assert.ok(nozzleGeometry(2).boundingBox.min.y < nozzleGeometry(1).boundingBox.min.y, 'the turbo is long');
});

test('props.js swaps the geometry on a tier change and nothing else', () => {
  const src = readFileSync(new URL('../web/js/props.js', import.meta.url), 'utf8');
  assert.match(src, /wand\.nozzle\.geometry = nozzleGeometry\(wand\.nozzleTier\)/);
  assert.doesNotMatch(src, /wand\.nozzle\.scale\.set/);
});
