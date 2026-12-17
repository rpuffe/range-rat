// Dimple Creek's dressing (web/js/creekkit.js): the Xbox budget, and that it is scenery that stays out of the way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const { DRESS, dressingSpots, dressingParts, buildCreekDressing, nearBridge } = await import('../web/js/creekkit.js');
const { mergeParts } = await import('../web/js/boxmerge.js');
const { MAP, creekProject, inPondArea } = await import('../web/js/map.js');

const tris = g => g.index.count / 3;

test('the dressing is one mesh inside the Xbox budget', () => {
  const hi = mergeParts(dressingParts(false)), lo = mergeParts(dressingParts(true));
  assert.ok(tris(hi) <= 2100, 'high ' + tris(hi)); assert.ok(tris(lo) <= 1150, 'low ' + tris(lo));
  const m = buildCreekDressing();
  assert.ok(m.isMesh && !m.isInstancedMesh && m.material.vertexColors && !m.material.transparent);
  assert.ok(m.geometry.boundingSphere, 'culled when off screen');
  assert.match(readFileSync(new URL('../web/js/terrain.js', import.meta.url), 'utf8'), /root\.add\(buildCreekDressing\(low\)\)/);
});

test('every client sees the same creek', () => {
  assert.deepEqual(dressingSpots(), dressingSpots());
  assert.ok(dressingSpots(true).length < dressingSpots(false).length);
});

test('stones and reeds sit on the banks: out of the water, off the bridges, out of the pond', () => {
  const spots = dressingSpots();
  assert.ok(spots.filter(s => s.kind === 'stone').length >= 40 && spots.some(s => s.kind === 'reed'));
  for (const s of spots) {
    const d = creekProject(s.x, s.z).d;
    assert.ok(d >= MAP.CREEK.HW + 0.2, `out of the water (${s.kind} at ${d.toFixed(2)})`);
    assert.ok(d <= MAP.CREEK.HW + 1.1 + 0.3, 'on the bank, not the fairway');
    assert.ok(!nearBridge(s.x, s.z), 'off the bridges');
    assert.ok(!inPondArea(s.x, s.z, 1.6), 'out of the pond');
  }
  for (const b of MAP.BRIDGES) assert.ok(nearBridge(b.x, b.z, 0));
});

test('the stones are low, and the plank keeps its walking surface', () => {
  const stones = dressingSpots().filter(s => s.kind === 'stone');
  const P = dressingParts().slice(0, 0), all = dressingParts();
  let k = 0;
  for (const p of all) {
    if (p.g?.type === 'IcosahedronGeometry') { k++; p.g.computeBoundingBox(); assert.ok(p.y + p.g.boundingBox.max.y <= DRESS.STONE_H + 1e-6, 'a stone ' + (p.y + p.g.boundingBox.max.y)); }
  }
  assert.equal(k, stones.length); assert.equal(P.length, 0);
  // The plank's boards and kerbs: thin, on the deck (y 0.21), no higher than a kerb.
  const plank = all.filter(p => p.w);
  assert.ok(plank.length >= 10);
  for (const p of plank) assert.ok(p.y + p.h / 2 <= 0.36 && p.y - p.h / 2 >= 0.2, 'on the deck');
});
