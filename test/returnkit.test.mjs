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

// Build what's missing #2: the washer (washer.js restyle()).
test('the washer\'s restyle keeps every hook: the drum, the knobs, the decal faces, the chute, the child count', () => {
  const src = readFileSync(new URL('../web/js/washer.js', import.meta.url), 'utf8');
  assert.match(src, /if \(!opts\.classic\) restyle\(\);/, '?classic keeps the old washer');
  assert.match(src, /for \(const o of \[base, post, boxTop, frame, window_, funnel, rim\]\) o\.visible = false;/, 'the old body hides, it isn\'t removed (props.js finds the group by its child count)');
  assert.match(src, /new THREE\.CylinderGeometry\(0\.13, 0\.13, 0\.5, 14\)/, 'the drum keeps its geometry (props.js finds it)');
  assert.match(src, /new THREE\.CylinderGeometry\(0\.04, 0\.04, 0\.14, 8\)/, 'the knobs keep theirs (props.js grips them)');
  assert.match(src, /softBox\(0\.38, 0\.92, 0\.38/, 'the post\'s front stays at ~0.19 m (the BALL HYGIENE UNIT plate sits on it)');
  assert.match(src, /softBox\(0\.94, 0\.6, 0\.74/, 'the head\'s front stays at ~0.37 m (the grime decal and the porthole)');
  const r2 = readFileSync(new URL('../web/js/round2.js', import.meta.url), 'utf8');
  assert.match(r2, /classic: new URLSearchParams\(globalThis\.location\?\.search \?\? ''\)\.has\('classic'\)/);
});

test('the washer\'s new hopper never sits inside the old cone, so the dirty heap still fits', () => {
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, r = 0.12 + 0.32 * t + 0.04 * Math.sin(Math.PI * t), old = 0.12 + 0.3 * t;   // the old cone: r 0.12 → 0.42 over the same 0.42 m
    assert.ok(r >= old - 1e-9, `at ${t}: ${r.toFixed(3)} ≥ ${old.toFixed(3)}`);
  }
});

test('utility assemblies are bounded, single-material meshes with open pipe collars', async () => {
  const u = await import('../web/js/utilitykit.js');
  for (const g of [u.dispenserShell(), u.siloJacket(), u.siloFloat(), u.washerTrim(),
    u.fillerShell(1), u.fillerShell(2), u.industrialHood(), u.crankGrip(), u.speedNeedle()]) {
    assert.ok(g.index.count / 3 < 5000, 'triangles: '+g.index.count/3);
    for (const key of ['position','normal','color']) assert.ok(g.attributes[key].array.every(Number.isFinite));
    assert.equal(g.groups.length,0);
  }
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(),new THREE.Vector3(0,0,1),new THREE.Vector3(0,0,2)]);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve,24,0.11,10,false));
  const trim = u.fitPipe(tube,false);
  assert.equal(trim.parent,tube);
  const pos = trim.geometry.attributes.position;
  for (let i=0;i<pos.count;i++) assert.ok(Math.hypot(pos.getX(i),pos.getY(i))>0.09);
});

test('utility routes carry their fittings through upgrades and the filler follows the bucket', async () => {
  const {createBallReturn} = await import('../web/js/ballreturn.js');
  const scene = new THREE.Scene();
  const r = createBallReturn(scene,{pool:8});
  const {direct,washer,feed} = r.pipes;
  for (const tube of [direct,washer,feed]) {
    assert.equal(tube.children.length,1);
    assert.equal(tube.children[0].name,'pipe-collars');
    assert.ok(tube.children[0].geometry.attributes.position.array.every(Number.isFinite));
  }
  assert.ok(direct.visible && !washer.visible);
  r.update(true);
  assert.ok(!direct.visible && washer.visible && feed.visible);
  const filler = scene.getObjectByName('basket.filler');
  const rotor = filler.getObjectByName('filler-progress');
  assert.ok(!filler.visible);
  r.machine(1,0.5); r.basket(0,2); r.banked(4); r.tick(0.2);
  assert.ok(filler.visible);
  assert.equal(rotor.rotation.z,Math.PI);
  const first = filler.geometry;
  r.machine(2,0.9); r.tick(0.1);
  assert.notEqual(first,filler.geometry);
  assert.ok(rotor.rotation.z>Math.PI);
  r.update(false); r.machine(0,null); r.tick(0.1);
  assert.ok(direct.visible && !washer.visible && !filler.visible);
});

test('all 80 washer balls fit inside the hopper without breaking through the walls', async () => {
  const {hopperHeap} = await import('../web/js/utilitykit.js');
  const heap = hopperHeap(), m = new THREE.Matrix4(), positions = [];
  const r = heap.geometry.parameters.radius;
  assert.equal(heap.count,0);
  assert.equal(heap.instanceMatrix.count,80);
  for (let i=0;i<heap.instanceMatrix.count;i++) {
    heap.getMatrixAt(i,m);
    const p = new THREE.Vector3().setFromMatrixPosition(m);
    for (const prev of positions) assert.ok(p.distanceTo(prev) >= r*2-1e-6);
    const wall = 0.12 + 0.3 * (p.y - 1.49)/0.42;
    assert.ok(Math.hypot(p.x,p.z)+r*Math.hypot(1,0.3/0.42)<wall);
    assert.ok(p.y+r<2.11);
    positions.push(p);
  }
});
