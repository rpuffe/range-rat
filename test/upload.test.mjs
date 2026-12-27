import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { uploadFirst } from '../web/js/upload.js';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');

test('only the entries in use are sent to the graphics card, and nothing when none are', () => {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(16 * 100), 16), v = a.version;
  uploadFirst(a, 0); assert.equal(a.version, v);
  uploadFirst(a, 3); assert.ok(a.version > v); assert.deepEqual(a.updateRanges, [{ start: 0, count: 48 }]);
  uploadFirst(a, 500); assert.deepEqual(a.updateRanges, [{ start: 0, count: 1600 }]);
  assert.doesNotThrow(() => uploadFirst(null, 4));
});
