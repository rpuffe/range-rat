// Dimples Rock and the Old Tractor (web/js/fieldkit.js): the Xbox budget, and that each toy fills the shape a ball meets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const { fieldParts } = await import('../web/js/fieldkit.js');
const { mergeParts } = await import('../web/js/boxmerge.js');
const { MAP } = await import('../web/js/map.js');

const tris = g => g.index.count / 3;
const boxOf = part => { const g = mergeParts([part]); g.computeBoundingBox(); return g.boundingBox; };

test('the rock and the tractor are inside the Xbox budget', () => {
  const hi = tris(mergeParts(fieldParts(false))), lo = tris(mergeParts(fieldParts(true)));
  assert.ok(hi <= 2900, 'high ' + hi); assert.ok(lo <= 1650, 'low ' + lo);
});

test('each toy fills its obstacle in map.js: not much smaller, and nothing a ball could pass through', () => {
  const rock = MAP.ROCKS[0], t = MAP.BOXES[0];
  for (const low of [false, true]) {
    const [r, k] = fieldParts(low).map(boxOf);
    assert.ok(Math.abs(r.max.x - rock.x - rock.r) < 0.1 && Math.abs(rock.x - r.min.x - rock.r) < 0.1, 'the rock is as wide as its circle');
    assert.ok(Math.abs(r.max.y - rock.h) < 0.1 && r.min.y > -0.1, 'and as tall');
    assert.ok(Math.abs(k.max.x - t.x - t.w / 2) < 0.2 && Math.abs(t.x - t.w / 2 - k.min.x) < 0.2, 'the tractor is as long as its box');
    assert.ok(Math.abs(k.max.z - t.z - t.d / 2) < 0.1 && Math.abs(k.max.y - t.h) < 0.15, 'as wide and as tall');
  }
});
