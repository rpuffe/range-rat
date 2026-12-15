// The Stadium's stands and fans (web/js/stands.js): the Xbox budget, where the fans sit, and that a frame writes no matrices.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { SOUV, REQ } from '../web/js/stadium.js';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const { STAND, SECTION_COLS, standGeometry, fanGeometry, fanSpots, fanMaterial, buildFans } = await import('../web/js/stands.js');

const tris = g => g.index.count / 3;

test('a stand and its fans stay inside the Xbox budget', () => {
  assert.ok(tris(standGeometry()) <= 1500, 'stand triangles ' + tris(standGeometry()));
  // Xbox Auto builds the low fan: no more than the 48-triangle egg it replaces.
  assert.ok(tris(fanGeometry(true)) <= 48, 'low fan ' + tris(fanGeometry(true)));
  assert.ok(tris(fanGeometry(false)) <= 90, 'fan ' + tris(fanGeometry(false)));
  assert.equal(STAND.PER, 140, 'as many fans as there were eggs');
});

test('each stand is two draw calls and can be culled off screen', () => {
  const mat = fanMaterial();
  for (const side of [-1, 1]) {
    const im = buildFans(side, true, mat);
    assert.equal(im.count, STAND.PER);
    assert.equal(im.frustumCulled, true);
    assert.ok(im.boundingSphere && im.boundingSphere.radius > 40 && im.boundingSphere.radius < 60);
    assert.equal(im.material, mat, 'one material for both stands');
    assert.equal(im.castShadow, false);
  }
  const g = standGeometry();
  assert.ok(g.boundingSphere && g.boundingBox);
  for (const a of [g.attributes.position, g.attributes.color]) assert.ok(a.array.every(Number.isFinite));
});

test('fans sit on their benches, inside the stand, facing the field, the same every time', () => {
  for (const side of [-1, 1]) {
    const spots = fanSpots(side);
    assert.deepEqual(spots, fanSpots(side));
    for (const f of spots) {
      const x = Math.abs(f.x), t = Math.round((f.y - STAND.SEAT_Y) / STAND.RISE) - 1;
      assert.ok(t >= 0 && t < STAND.TIERS, 'tier ' + t);
      assert.ok(x > STAND.X0 + t * STAND.STEP + 1.2 && x < STAND.X0 + t * STAND.STEP + 2.8, 'on the bench: ' + x);
      assert.ok(Math.sign(f.x) === side && f.z >= STAND.Z0 && f.z <= STAND.Z1);
      assert.ok(Math.abs(Math.sin(f.yaw) + side) < 0.05, 'faces the field');
    }
    assert.ok(new Set(spots.map(f => f.shirt)).size >= 6 && new Set(spots.map(f => f.skin)).size >= 4, 'a mixed crowd');
  }
});

test('the seat colours follow the souvenir rail\'s sections', () => {
  assert.equal(STAND.SEC_Z0, SOUV.RAIL_Z0);
  assert.equal(STAND.SEC_LEN, REQ.LEN);
  assert.equal(STAND.SEC_Z0 + STAND.SECS * STAND.SEC_LEN, SOUV.RAIL_Z1);
  assert.equal(SECTION_COLS.length, STAND.SECS);
});

test('the bob is in the shader: a frame sets two uniforms and writes no matrices', () => {
  const mat = fanMaterial(), sh = { uniforms: {}, vertexShader: '#include <common>\n#include <color_vertex>\n#include <begin_vertex>' };
  mat.onBeforeCompile(sh);
  assert.equal(sh.uniforms.uT, mat.userData.fans.uT);
  assert.equal(sh.uniforms.uBob, mat.userData.fans.uBob);
  for (const s of ['uniform float uBob', 'instanceMatrix[3]', 'aSkin', 'aUp']) assert.ok(sh.vertexShader.includes(s), s);
  const src = readFileSync(new URL('../web/js/venues.js', import.meta.url), 'utf8');
  const tick = src.slice(src.indexOf('function tick(dt, t)'));
  assert.ok(tick.includes('live.fans.uBob.value = live.crowdBob'));
  assert.ok(!/live\.crowd\)[\s\S]{0,200}setMatrixAt/.test(tick), 'no per-frame fan matrices');
  const g = fanGeometry(false), up = g.attributes.aUp.array, tint = g.attributes.aTint.array;
  assert.ok(up.some(v => v > 0.4), 'arms that go up');
  assert.ok(tint.includes(1) && tint.includes(-1) && tint.includes(0), 'shirt, skin and fixed colours');
  assert.ok(fanGeometry(true).attributes.aUp.array.every(v => v === 0), 'the low fan has no arms to raise');
});
