// The Visitors' models (web/js/ufokit.js): the budgets, and that the view costs nothing until a visit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const { saucerGeo, beamGeo, deskGeo, adjusterGeo, buildUfo, SAUCER } = await import('../web/js/ufokit.js');
const { trisOf } = await import('../web/js/living/toykit.js');
const { UFO } = await import('../web/js/uforules.js');

const BUDGET = { saucer: [1000, 520], beam: [50, 32], desk: [900, 720], adjuster: [950, 520] };   // triangles: [High, Low (Xbox Auto)]

test('every model is inside its triangle budget on both tiers', () => {
  for (const [name, make] of [['saucer', saucerGeo], ['beam', beamGeo], ['desk', deskGeo], ['adjuster', adjusterGeo]]) {
    const hi = trisOf(make(false)), lo = trisOf(make(true));
    assert.ok(hi <= BUDGET[name][0], `${name} High: ${hi} > ${BUDGET[name][0]}`);
    assert.ok(lo <= BUDGET[name][1], `${name} Low: ${lo} > ${BUDGET[name][1]}`);
    assert.ok(lo <= hi, `${name}: Low is never heavier`);
  }
});

test('the whole visit is five draw calls and under 1,800 triangles on Xbox Auto', () => {
  const k = buildUfo(true);
  let meshes = 0; k.group.traverse(o => { if (o.isMesh) meshes++; });
  assert.equal(meshes, 5); assert.equal(k.draws, 5);
  const total = Object.values(k.tris).reduce((a, b) => a + b, 0);
  assert.ok(total <= 1800, `${total} triangles`);
  const mats = new Set(); k.group.traverse(o => { if (o.isMesh) mats.add(o.material); });
  assert.equal(mats.size, 3, 'the shared toy material, the beam and the shadow');
  let lights = 0; k.group.traverse(o => { if (o.isLight) lights++; if (o.isMesh) assert.equal(o.castShadow, false); });
  assert.equal(lights, 0, 'no lights, no shadow maps');
});

test('everything starts hidden, and nothing is in a scene until the view adds it', () => {
  const k = buildUfo(false);
  assert.equal(k.group.parent, null);
  for (const m of [k.saucer, k.beam, k.shadow, k.desk]) assert.equal(m.visible, false);
  assert.equal(buildUfo(false).saucer.geometry, k.saucer.geometry, 'a second build shares the geometry');
});

test('the models fit the rules: the beam is a unit tall, the saucer hangs above its rider, the desk fits the reach', () => {
  const b = beamGeo(); b.computeBoundingBox();
  assert.ok(Math.abs(b.boundingBox.max.y) < 1e-6 && Math.abs(b.boundingBox.min.y + 1) < 1e-6, 'scale.y is its length');
  assert.ok(UFO.HANG > SAUCER.BELLY + 1.7, 'a Rat hangs clear of the hull');
  const d = deskGeo(); d.computeBoundingBox();
  assert.ok(Math.max(Math.abs(d.boundingBox.min.x), d.boundingBox.max.x, d.boundingBox.max.z) < UFO.TABLE.r + 0.5, 'the whole desk is within reach of its prompt');
  assert.ok(UFO.DROP.z - UFO.TABLE.z > d.boundingBox.max.z + 1, 'the Rat is set down clear of the ropes');
});

test('the view builds nothing up front and main.js does not know the Visitors exist', () => {
  const view = readFileSync(new URL('../web/js/views/ufo.js', import.meta.url), 'utf8');
  assert.ok(/import\('\.\.\/ufokit\.js'\)/.test(view), 'the models are a dynamic import');
  assert.ok(!/^import .*ufokit/m.test(view), 'never a static one');
  assert.ok(/if \(!v\) \{[^}]*return; \}/.test(view), 'tick returns at once with no visit');
  const main = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.ok(!/\bufo/i.test(main));
  const crew = readFileSync(new URL('../server/crew.mjs', import.meta.url), 'utf8');
  assert.ok(!/\bufo/i.test(crew));
});
