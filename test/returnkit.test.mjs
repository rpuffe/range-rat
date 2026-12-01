// Build what's missing #1 (design/models-pilot.md): the returns' landmark kit. Built for real under node: the bare
// 'three' import resolves to the vendored three (web/lib), so these count the actual triangles and parts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

const THREE_URL = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(THREE_URL)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const kit = await import('../web/js/returnkit.js');

const build = (fn) => { const parts = []; const top = fn((g, c, m, mode) => parts.push([g, c, m, mode])); return { parts, top, geo: kit.mergeKit(parts) }; };
const tris = geo => geo.attributes.position.count / 3;

test('the main return\'s kit is one merged mesh inside the budget (≤ 10k triangles), with its sign on both faces', () => {
  const { parts, top, geo } = build(put => kit.hubParts(put));
  assert.ok(tris(geo) > 300 && tris(geo) <= 10000, `${tris(geo)} triangles`);
  assert.equal(parts.filter(p => p[3] === 'sign').length, 2, 'the sign reads from the range and from the hub');
  assert.ok(['position', 'normal', 'color', 'uv'].every(a => geo.attributes[a]), 'vertex colours and uvs: one material, one draw call');
  assert.ok(top > 6.6, `the ball's top (${top.toFixed(2)} m) clears the Board (6.6 m), so it reads from across the range`);
});

test('a field return\'s kit stays in budget and its ball clears the tube', () => {
  const { top, geo } = build(put => kit.fieldParts(put, 44, -130, { W: 0.8, H: 1.5, D: 0.6 }));
  assert.ok(tris(geo) <= 10000, `${tris(geo)} triangles`);
  assert.ok(top > 3.8 + 0.6, `the ball's top (${top.toFixed(2)} m) is above the 3.8 m tube`);
});

test('the funnel keeps the old bucket\'s rim height, so props.js\'s mud lip still sits on it', () => {
  const f = kit.KIT.hub.funnel;
  assert.ok(Math.abs(f.y1 - (1.22 + 0.45 / 2)) < 0.03, `rim at ${f.y1} (the bucket's top was 1.445)`);
  assert.ok(f.r1 >= 0.35, 'at least as wide as the old bucket');
});

test('the kit stays out of the hub\'s pipes and the tube\'s riser', () => {
  const [mx, mz] = kit.KIT.hub.mast;
  // the pipe to the bank leaves the bin's back at local (+0.4, 0.72, +0.62); the field tube drops in at local (+0.6, 1.08, 0)
  assert.ok(Math.hypot(mx - 0.4, mz - 0.62) > 0.8 && Math.hypot(mx - 0.6, mz) > 0.8);
  const [fx, fz] = kit.KIT.field.mast;
  assert.ok(Math.hypot(fx, fz) > 0.6, 'the field mast stands clear of the riser out of the lid');
});

test('the old builds stay one switch away (?classic), and the kit adds no draw calls', () => {
  const main = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /const CLASSIC = new URLSearchParams\(location\.search\)\.has\('classic'\);/);
  assert.match(main, /if \(!CLASSIC\) \{ stand\.add\(createReturnHub\(\)\); bucket\.visible = false;/);
  assert.match(main, /createFieldReturns\(scene, \{ classic: CLASSIC \}\)/);
  const br = readFileSync(new URL('../web/js/ballreturn.js', import.meta.url), 'utf8');
  assert.match(br, /if \(!classic\) fieldParts\(/, 'the field kit goes into the field returns\' one merged mesh');
  assert.equal((br.match(/new THREE\.Mesh\(/g) ?? []).length, 7, 'ballreturn.js makes no new meshes beyond the hub\'s one (the kit merges)');
});
