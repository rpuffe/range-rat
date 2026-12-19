// The Living World's breeze (web/js/living/breeze*.js): the same traffic on every seat, the road clear of the clubhouse, the
// Xbox budget, and that a frame writes no matrices for the shader-driven pools.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const R = await import('../web/js/living/breezerules.js');
const { windAt } = await import('../web/js/living/clock.js');
const { buildBreeze } = await import('../web/js/living/breeze.js');

const mkF = (o = {}) => { const F = { t: 100, day: 1, venue: 0, dt: 1 / 60, sceneT: 0, calm: false, low: false, cam: new THREE.Vector3(0, 1.7, -2), me: { x: 0, z: -2 }, crew: null, wind: { x: 0, z: 1, k: 0.5 }, force: null, ...o }; windAt(F.t, F.day, F.wind); return F; };
const mkScene = () => new THREE.Scene();

test('the same vehicle is in the same place for the same time and day, and another day differs', () => {
  const a = {}, b = {};
  let seen = 0, differ = 0;
  for (let t = 0; t < 600; t += 0.5) {
    const x = R.vehicleAt(t, 3, a), y = R.vehicleAt(t, 3, b), z = R.vehicleAt(t, 4, {});
    assert.deepEqual(x && { ...x }, y && { ...y });
    if (x) { seen++; assert.ok(x.dir === 1 || x.dir === -1); assert.ok(Math.abs(x.z - R.ROAD.z) <= R.ROAD.LANE); }
    if (JSON.stringify(x) !== JSON.stringify(z)) differ++;
  }
  assert.ok(seen > 100, 'traffic about a third of the time: ' + seen);
  assert.ok(differ > 100, 'another day is another stream of traffic');
});

test('a vehicle every 22 to 46 s, never two at once, every kind turns up, either direction', () => {
  for (const V of R.VEHICLES) assert.ok(R.crossingSecs(V) < 22, V.id + ' crosses in ' + R.crossingSecs(V));
  const kinds = new Set(), dirs = new Set(), o = {};
  const starts = [];
  let was = null;
  for (let t = 0; t < 4000; t += 0.25) {
    const v = R.vehicleAt(t, 2, o);
    if (v) { kinds.add(v.kind); dirs.add(v.dir); }
    const id = v ? v.k : null;
    if (id !== was && id !== null) starts.push(t);
    was = id;
  }
  assert.equal(kinds.size, R.VEHICLES.length); assert.equal(dirs.size, 2);
  for (let i = 1; i < starts.length; i++) { const gap = starts[i] - starts[i - 1]; assert.ok(gap >= 21.5 && gap <= 46.5, 'gap ' + gap); }
});

test('the road line stays clear of the clubhouse and the lot\'s shrubs, and off the tee line', () => {
  assert.ok(R.roadClearance() >= 5, 'clearance ' + R.roadClearance());
  assert.ok(R.ROAD.z > 43 + 1.5, 'beyond the last lot shrubs at z 43');
  const o = {};
  for (let t = 0; t < 3000; t += 0.5) {
    const v = R.vehicleAt(t, 1, o);
    if (v) assert.ok(Math.hypot(v.x - R.CLUBHOUSE.x, v.z - R.CLUBHOUSE.z) > R.CLUBHOUSE.r + 5 || Math.abs(v.z - R.CLUBHOUSE.z) > 20, 'vehicle at the clubhouse');
  }
});

test('leaf seeds stay in range, start from the treelines or behind the fence, and turn autumn later', () => {
  const s = {};
  for (const day of [1, 2, 3, 6, 10]) for (let i = 0; i < R.LEAF_N.high; i++) {
    R.leafSeed(i, day, s);
    const tree = Math.abs(s.x0) >= 66 && Math.abs(s.x0) <= 72 && s.z0 >= -40 && s.z0 <= 6, behind = Math.abs(s.x0) <= 60 && s.z0 >= 12 && s.z0 <= 18;
    assert.ok(tree || behind, `leaf ${i} starts at ${s.x0}, ${s.z0}`);
    assert.ok(s.y0 >= 4 && s.y0 <= 9 && s.period >= 22 && s.period <= 34 && s.size > 0.1 && s.size < 0.25 && s.thresh >= 0 && s.thresh <= 1 && s.off >= 0 && s.off < 1);
  }
  const autumn = day => { let n = 0; for (let i = 0; i < 400; i++) if (R.leafSeed(i, day, s).color >> 16 > 0xa0) n++; return n; };
  assert.equal(autumn(1), 0); assert.ok(autumn(8) > 200);
  assert.deepEqual({ ...R.leafSeed(5, 4) }, { ...R.leafSeed(5, 4) }); assert.notDeepEqual({ ...R.leafSeed(5, 4) }, { ...R.leafSeed(5, 5) });
});

test('pond spots sit in the water, the fish jump from one spot and land in its ring', () => {
  const o = {};
  for (let i = 0; i < R.RIPPLES; i++) { R.rippleSpot(i, 2, o); assert.ok(Math.hypot(o.x - R.POND.x, o.z - R.POND.z) < R.POND.r); }
  for (let i = 0; i < R.LILIES; i++) { R.lilySpot(i, 2, o); assert.ok(Math.hypot(o.x - R.POND.x, o.z - R.POND.z) < R.POND.r); }
  let jumps = 0;
  for (let t = 0; t < 120; t += 0.1) { R.fishAt(0, t, 2, o); if (o.on) { jumps++; assert.ok(o.y >= 0 && o.y < 1.2); } }
  assert.ok(jumps > 20 && jumps < 100, 'jumps ' + jumps);
});

test('props and the sky exist at their venues only', () => {
  const w = { x: 0, z: -1, k: 0.9 }, o = {}, outs = [{}, {}];
  let bag = 0, balloon = 0, ball = 0;
  for (let t = 0; t < 600; t += 0.5) {
    if (R.propAt(0, t, 2, w, o)?.s > 0.01) { bag++; assert.ok(o.z >= 5, 'bag stays out of the yard'); }
    if (R.propAt(2, t, 2, w, o)) balloon++;
    if (R.propAt(3, t, 2, w, o)) ball++;
    assert.equal(R.propAt(1, t, 2, w, o), null); assert.equal(R.propAt(5, t, 2, w, o), null);
  }
  assert.ok(bag > 5 && balloon > 5 && ball === 1200);
  assert.equal(R.propAt(0, 20, 2, { x: 0, z: 1, k: 0.1 }, o)?.s ?? 0, 0, 'no bag in a dead calm');
  assert.equal(R.skyAt(0, 100, 1, outs), 0); assert.equal(R.skyAt(1, 100, 1, outs), 0);
  assert.equal(R.skyAt(4, 100, 1, outs), 1); assert.equal(R.skyAt(5, 100, 1, outs), 1);
  let stars = 0, planes = 0;
  for (let t = 0; t < 600; t += 0.1) { if (R.skyAt(5, t, 1, outs) === 2) stars++; if (R.skyAt(2, t, 1, outs)) planes++; }
  assert.ok(stars > 10 && planes > 100);
});

test('the PR table lists every effect and vehicle', () => {
  for (const id of ['bunting', 'flowers', 'leaves', 'ripples', 'dust', 'road', 'bag', 'sprinklers', 'balloon', 'plane', 'beachball', 'hotair', 'stars', ...R.VEHICLES.map(v => 'road:' + v.id)])
    assert.ok(R.EFFECTS.some(e => e.id === id && e.what.length > 10), id);
});

// A frame of the whole system, over a sweep of times: the most draws and triangles at once, and any matrix writes.
function sweep(venue, { low = false, calm = false, day = 3, cam } = {}) {
  const B = buildBreeze({ scene: mkScene(), low, ctx: {} }), F = mkF({ venue, low, calm, day });
  if (cam) F.cam.copy(cam);
  F.t = 5; windAt(F.t, day, F.wind); B.place(F);
  const shaderDriven = [B.meshes.find(m => m.name === 'breeze-leaves'), B.meshes.find(m => m.name === 'breeze-rings'), B.meshes.find(m => m.name === 'breeze-spray'), B.meshes.find(m => m.name === 'breeze-lilies')];
  const v0 = shaderDriven.map(m => m.instanceMatrix.version);
  let draws = 0, tris = 0, idle = 0;
  for (let t = 5; t < 900; t += 0.5) {
    F.t = t; windAt(t, day, F.wind); B.place(F);
    const s = B.stats(); draws = Math.max(draws, s.draws); tris = Math.max(tris, s.tris);
    if (!R.vehicleAt(t, day) && !B.meshes.some(m => /breeze-(prop|sky|fish)/.test(m.name) && m.visible)) idle = Math.max(idle, s.draws);
  }
  return { B, F, draws, tris, idle, writes: shaderDriven.map((m, i) => m.instanceMatrix.version - v0[i]) };
}

test('at most 8 draw calls and 6000 triangles (3000 on Low) at any venue; no matrices for the shader pools', () => {
  for (const venue of [0, 1, 2, 3, 4, 5]) {
    const hi = sweep(venue), lo = sweep(venue, { low: true });
    assert.ok(hi.draws <= 8 && lo.draws <= 8, `venue ${venue} draws ${hi.draws}/${lo.draws}`);
    assert.ok(hi.tris <= 6000, `venue ${venue} tris ${hi.tris}`);
    assert.ok(lo.tris <= 3000, `venue ${venue} low tris ${lo.tris}`);
    assert.deepEqual(hi.writes, [0, 0, 0, 0], `venue ${venue} wrote matrices`);
    assert.equal(hi.B.meshes.find(m => m.name === 'breeze-leaves').count, R.LEAF_N.high);
    assert.equal(lo.B.meshes.find(m => m.name === 'breeze-leaves').count, R.LEAF_N.low);
  }
});

test('the road costs nothing between vehicles; the pond only exists from the Club', () => {
  const s = sweep(0), c = sweep(1);
  assert.ok(s.idle <= 2, 'idle draws at venue 0: ' + s.idle);   // leaves, plus dust only in a gust
  const F = mkF({ venue: 0 }), B = buildBreeze({ scene: mkScene(), low: false, ctx: {} });
  B.place(F);
  assert.equal(B.meshes.find(m => m.name === 'breeze-lilies').visible, false, 'no water at the Muni');
  const F1 = mkF({ venue: 1 }); B.place(F1);
  assert.equal(B.meshes.find(m => m.name === 'breeze-lilies').visible, true);
  assert.equal(B.meshes.find(m => m.name === 'breeze-spray').visible, true, 'sprinklers at the Club');
  assert.ok(c.draws >= 4);
});

test('the bunting and the flowers are patched when their meshes appear, and hold still on Reduce Motion', () => {
  const scene = mkScene(), B = buildBreeze({ scene, low: false, ctx: {} }), F = mkF({ venue: 1 });
  B.place(F);
  assert.equal(B.stats().bunting, false, 'tolerates the bunting not existing yet');
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.3, 2.7, 9.4, 0.3, 2.7, 9.4, 0, 2.15, 9.4], 3));
  const bunting = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })); bunting.name = 'spruce-bunting'; scene.add(bunting);
  const flowers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), 2); flowers.name = 'spruce-flowers'; scene.add(flowers);
  F.dt = 0.25; for (let i = 0; i < 8; i++) B.place(F);   // the lookup runs every 1.5 s
  assert.equal(B.stats().bunting, false, 'no walk of the scene before the crew owns Spruce up');
  F.crew = { phase: 'shift', up: { spruce: 3 } }; for (let i = 0; i < 8; i++) B.place(F);
  assert.equal(B.stats().bunting, true); assert.equal(B.stats().flowers, true);
  assert.deepEqual([...geo.attributes.aTip.array], [0, 0, 1], 'the lowest vertex of each flag is its tip');
  assert.equal(typeof bunting.material.onBeforeCompile, 'function');
  const sh = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>' };
  bunting.material.onBeforeCompile(sh);
  assert.ok(/transformed\.z \+=/.test(sh.vertexShader) && sh.uniforms.uG === B.uniforms.uGust, 'the gust drives it, on top of transformed');
  assert.ok(B.uniforms.uGust.value > 0.2);
  F.calm = true; B.place(F);
  assert.equal(B.uniforms.uGust.value, 0, 'calm: the gust uniform is 0');
});

test('Reduce Motion: no fish jump, leaves do not tumble, cars still pass', () => {
  const B = buildBreeze({ scene: mkScene(), low: false, ctx: {} }), F = mkF({ venue: 1, calm: true });
  const fish = B.meshes.find(m => m.name === 'breeze-fish'); let carSeen = false;
  for (let t = 5; t < 400; t += 0.25) {
    F.t = t; windAt(t, 1, F.wind); B.place(F);
    assert.equal(fish.visible, false);
    if (R.vehicleAt(t, 1)) { assert.ok(B.meshes.some(m => m.name.startsWith('breeze-') && /^breeze-[0-9a-f]{4}$/.test(m.name) && m.visible)); carSeen = true; }
  }
  assert.ok(carSeen); assert.equal(B.uniforms.uCalm.value, 1);
});

test('the wind drives the same uniforms every frame: a gust moves the bunting, the leaves and the dust together', () => {
  const B = buildBreeze({ scene: mkScene(), low: false, ctx: {} }), F = mkF({ venue: 0 });
  F.dt = 0.25; F.wind.k = 0.22; for (let i = 0; i < 4; i++) B.place(F); const calmG = B.uniforms.uGust.value, act = B.uniforms.uAct.value;
  F.wind.k = 1; for (let i = 0; i < 160; i++) B.place(F);   // the dust and the leaves follow the smoothed wind
  assert.ok(B.uniforms.uGust.value > calmG + 0.4 && B.uniforms.uAct.value > act + 0.4 && B.uniforms.uDust.value > 0.5);
});
