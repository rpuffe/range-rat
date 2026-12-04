// The perf lane (design/fb2-perf.md): static scenery merges into one draw per look (staticmerge.js / mergekey.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matKey, attrKey } from '../web/js/mergekey.js';

const col = hex => ({ getHexString: () => hex });
const lam = (o = {}) => ({ type: 'MeshLambertMaterial', color: col('f2efe6'), emissive: col('000000'), map: null, transparent: false, opacity: 1, side: 0,
  vertexColors: false, alphaTest: 0, polygonOffset: false, depthWrite: true, depthTest: true, wireframe: false, fog: true, uuid: Math.random() + '', ...o });

test('two materials that look the same share a merge key; any visible difference splits them', () => {
  assert.equal(matKey(lam()), matKey(lam()));
  assert.notEqual(matKey(lam()), matKey(lam({ color: col('2f5da8') })));
  assert.notEqual(matKey(lam()), matKey(lam({ transparent: true, opacity: 0.9 })));
  assert.notEqual(matKey(lam()), matKey(lam({ type: 'MeshBasicMaterial' })));
  assert.notEqual(matKey(lam()), matKey(lam({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  assert.notEqual(matKey(lam()), matKey(lam({ map: { uuid: 't1' } })));
  const patched = lam(); patched.onBeforeCompile = () => {};
  assert.notEqual(matKey(patched), matKey(lam()), 'a material with its own shader patch never merges with another');
  assert.equal(matKey(null), null);
});

test('geometries merge only with the same attribute set and indexing', () => {
  const g = (idx, ...names) => ({ index: idx ? {} : null, attributes: Object.fromEntries(names.map(n => [n, {}])) });
  assert.equal(attrKey(g(1, 'position', 'normal', 'uv')), attrKey(g(1, 'uv', 'normal', 'position')));
  assert.notEqual(attrKey(g(1, 'position', 'normal', 'uv')), attrKey(g(0, 'position', 'normal', 'uv')));
  assert.notEqual(attrKey(g(1, 'position', 'normal', 'uv')), attrKey(g(1, 'position', 'normal')));
});

test('the County yards are built into a statics group and merged; the moving parts stay on root', () => {
  const src = readFileSync(new URL('../web/js/views/county.js', import.meta.url), 'utf8');
  assert.match(src, /mergeStatic\(statics\)/);
  for (const moving of ['root.add(van)', 'root.add(fhi.root)', 'root.add(patch)', 'root.add(beam)', 'root.add(e.g)']) assert.ok(src.includes(moving), moving);
  assert.ok(!/root\.add\(fence\(/.test(src) && /statics\.add\(fence\(/.test(src));
});
