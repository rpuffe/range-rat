// Golf Ball Slots: the machine's model (web/js/slots/kit.js). Its budgets, that the drums match the rules' strip, and
// that the view costs nothing until a Rat comes near.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const { buildSlots, reelGeo, cabinetGeo, leverGeo, bulbsGeo, signsGeo, REEL, KIT } = await import('../web/js/slots/kit.js');
const { trisOf } = await import('../web/js/living/toykit.js');
const { STOPS, SLOTS } = await import('../web/js/slots/rules.js');
const { MAP } = await import('../web/js/map.js');

test('the machine is six draw calls at most, with no lights and no shadows', () => {
  for (const low of [false, true]) {
    const k = buildSlots(low, { textures: false });
    let meshes = 0, lights = 0; const mats = new Set();
    k.group.traverse(o => { if (o.isMesh) { meshes++; mats.add(o.material); assert.equal(o.castShadow, false); assert.ok(!o.material.transparent, 'nothing to sort'); } if (o.isLight) lights++; });
    assert.equal(meshes, 6); assert.equal(k.draws, 6); assert.equal(lights, 0);
    assert.equal(mats.size, 5, 'the cabinet and the lever share the toy material');
    assert.equal(k.prize.visible, false, 'the gold balls are hidden until a win: five draws at rest');
    assert.equal(k.group.parent, null, 'the view adds it to the scene');
  }
});

test('the triangle budgets: under 3,000 on High and 1,200 on Xbox Auto, gold balls and all', () => {
  const sum = k => Object.values(k.tris).reduce((a, b) => a + b, 0);
  const hi = sum(buildSlots(false, { textures: false })), lo = sum(buildSlots(true, { textures: false }));
  assert.ok(hi <= 3000, `High: ${hi}`);
  assert.ok(lo <= 1200, `Low: ${lo}`);
  assert.ok(lo < hi);
  for (const make of [cabinetGeo, leverGeo, bulbsGeo]) assert.ok(trisOf(make(true)) <= trisOf(make(false)));
  assert.equal(trisOf(signsGeo()), 4);
  assert.equal(buildSlots(true, { textures: false }).cabinet.geometry, buildSlots(true, { textures: false }).cabinet.geometry, 'a second build shares the geometry');
});

test('a drum has one flat face a stop, each mapped to its own cell of the strip', () => {
  const g = reelGeo(), pos = g.attributes.position, uv = g.attributes.uv;
  assert.equal(trisOf(g), STOPS * 2);
  for (let i = 0; i < STOPS; i++) {
    let y = 0, z = 0, v = 0;
    for (let c = 0; c < 4; c++) { y += pos.getY(i * 4 + c) / 4; z += pos.getZ(i * 4 + c) / 4; v += uv.getY(i * 4 + c) / 4; }
    assert.ok(Math.abs(Math.atan2(y, z) - (i <= STOPS / 2 ? i : i - STOPS) * REEL.STEP) < 1e-6, `face ${i} sits at stop ${i}`);
    assert.ok(Math.abs(Math.hypot(y, z) - REEL.R) < 1e-6);
    assert.ok(Math.abs(v - (1 - (i + 0.5) / STOPS)) < 1e-6, 'cell i of the canvas, top down');
  }
  assert.ok(Math.abs(REEL.STEP * STOPS - Math.PI * 2) < 1e-9);
});

test('the cabinet stands on the ground, fits in front of the fence and holds its drums', () => {
  const g = cabinetGeo(false); g.computeBoundingBox();
  const b = g.boundingBox;
  assert.ok(Math.abs(b.min.y) < 1e-6);
  assert.ok(b.max.z < MAP.FIELD.zMax + 1 - SLOTS.z + 0.6 && -b.min.z < 0.8, 'its back clears the fence line');
  assert.ok(b.max.z < SLOTS.REACH - 0.8, 'a Rat in reach stands in front of it, not in it');
  assert.ok(b.max.z < SLOTS.SOLID.front && b.max.x < SLOTS.SOLID.hx && -b.min.x < SLOTS.SOLID.hx, 'the solid footprint covers the whole cabinet');
  assert.ok(SLOTS.SOLID.front < SLOTS.REACH - 0.5, 'and the lever is in reach from outside it');
  assert.ok(KIT.D / 2 > REEL.R && REEL.Y - REEL.R > 0.9, 'the drums are inside the housing');
});

test('the view builds nothing up front, and tick is one distance check away from the machine', () => {
  const view = readFileSync(new URL('../web/js/views/slots.js', import.meta.url), 'utf8');
  assert.ok(/import\('\.\.\/slots\/kit\.js'\)/.test(view), 'the model is a dynamic import');
  assert.ok(!/^import .*(kit\.js|from 'three')/m.test(view), 'never a static one, and no three in the view');
  assert.ok(/if \(!kit && dist < SLOTS\.LOAD\) load\(\);/.test(view));
  assert.ok(SLOTS.LOAD < SLOTS.SHOW && SLOTS.WATCH < SLOTS.LOAD && SLOTS.REACH < SLOTS.WATCH);
  const kit = readFileSync(new URL('../web/js/slots/kit.js', import.meta.url), 'utf8');
  assert.ok(!/Light\(|castShadow = true|transparent: true/.test(kit));
});
