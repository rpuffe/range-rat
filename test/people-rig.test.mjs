// Rigged people (design/assets-people.md): the Rats and Gary as a CC0 Quaternius skeleton driven by people.js's own pose
// code. Built for real under node (the bare 'three' resolves to web/lib; the vendored GLTFLoader parses the shipped .glb
// files), so these check the actual retargeting: the hands reach the same targets, the feet stay on the ground, the
// props and the vest stay where they were, and everything falls back to the procedural people.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { glbStats } from '../web/js/models.js';
import { stripGlb } from '../tools/glbstrip.mjs';
import { parseCredits, creditsLine } from '../web/js/credits.js';

const lib = f => new URL('../web/lib/' + f, import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(lib('three.module.min.js'))}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const { GLTFLoader } = await import('../web/lib/GLTFLoader.js');
const rigmodel = await import('../web/js/rigmodel.js');
const people = await import('../web/js/people.js');
const { buildPerson, animatePerson } = people;
const { RIG_FILES, loadRigs, rigReady, RIG_SCALE } = rigmodel;

const file = u => new URL('../web' + u, import.meta.url);
const parse = buf => new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', g => res(g.scene), rej));

// -------------------------------------------------------------- before the models load: everything is procedural
test('before a model loads, a person who asks for a rig is the procedural one (the fallback)', () => {
  assert.equal(rigReady('rat'), false);
  const p = buildPerson({ seed: 'early', staff: true, rig: 'rat' });
  assert.equal(p.puppet, undefined);
  assert.equal(p.parts.chest.visible, true, 'the procedural body is what draws');
  animatePerson(p, 0.1, { mode: 'walk', speed: 1.4 });   // and it still animates
});

test('a failed load (no loader, a missing file) leaves the rigs unready and the people procedural, and never throws', async () => {
  const warn = console.warn; console.warn = () => {};
  try {
    assert.equal(await loadRigs(['rat'], { importUtils: () => Promise.reject(new Error('no SkeletonUtils')) }), false);
    assert.equal(await loadRigs(['rat'], { importUtils: async () => ({ clone: () => null }), load: async () => null }), false);
    assert.equal(rigReady('rat'), false);
  } finally { console.warn = warn; }
});

// -------------------------------------------------------------- the shipped files
test('the shipped models hold their budget: a skeleton, no baked animations, ≤ 10k triangles, ≤ 500 KB', () => {
  for (const [kind, m] of Object.entries(RIG_FILES)) {
    assert.ok(existsSync(file(m.url)), `${kind}: ${m.url}`);
    const buf = readFileSync(file(m.url)), st = glbStats(buf);
    assert.ok(st.tris > 0 && st.tris <= m.maxTris, `${kind}: ${st.tris} tris`);
    assert.ok(st.bytes <= m.maxBytes, `${kind}: ${st.bytes} bytes`);
    const j = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString());
    assert.equal(j.animations, undefined, `${kind}: the clips are stripped (tools/glbstrip.mjs)`);
    assert.equal(j.skins.length, 1); assert.equal(j.skins[0].joints.length, 31);
  }
  assert.equal(glbStats(readFileSync(file(RIG_FILES.rat.url))).tris, 1852);
  assert.equal(glbStats(readFileSync(file(RIG_FILES.gary.url))).tris, 2058);
});

test('tools/glbstrip.mjs is idempotent on an already-stripped file and keeps meshes, skins and materials', () => {
  const buf = readFileSync(file(RIG_FILES.rat.url)), out = stripGlb(buf);
  const a = glbStats(buf), b = glbStats(out);
  assert.deepEqual([b.tris, b.meshes, b.materials], [a.tris, a.meshes, a.materials]);
  assert.ok(out.length <= buf.length);
});

test('the credits ship: beside the files, in the game, and the vendored SkeletonUtils is three r170\'s', () => {
  const credits = readFileSync(file('/assets/models/CREDITS.md'), 'utf8');
  assert.match(credits, /## rat\.glb and gary\.glb/);
  assert.match(credits, /poly\.pizza\/m\/HMnuH5geEG/); assert.match(credits, /poly\.pizza\/m\/mQnGoME1ez/); assert.match(credits, /publicdomain\/zero\/1\.0/);
  assert.match(creditsLine(parseCredits(credits)), /Quaternius/);   // fb4-bugfix: the in-game line names authors and licences only (credits.test.mjs)
  assert.match(readFileSync(file('/lib/SkeletonUtils.js'), 'utf8').slice(0, 200), /three@0\.170\.0/);
});

// -------------------------------------------------------------- with the models loaded
test('the models load and clone (the rigs are ready)', async () => {
  const ready = await loadRigs(['rat', 'gary'], {
    importUtils: () => import('../web/lib/SkeletonUtils.js'),
    load: async url => parse(readFileSync(file(url))),
  });
  assert.equal(ready, true); assert.ok(rigReady('rat') && rigReady('gary'));
});

const world = (p, bone) => { p.root.updateMatrixWorld(true); return p.puppet.bones[bone].getWorldPosition(new THREE.Vector3()); };
const target = (p, a) => { p.root.updateMatrixWorld(true); return p.parts.torso.localToWorld(new THREE.Vector3(a.x, a.y, a.z)); };
const rat = (seed = 'r1', extra = {}) => buildPerson({ seed, staff: true, shirt: 0x3b7dd8, rig: 'rat', ...extra });

test('a rigged Rat: the procedural body hides, the vest and hat ride the bones, the props stay on the procedural groups', () => {
  const p = rat();
  assert.ok(p.puppet, 'the puppet took');
  for (const m of [p.parts.chest, p.parts.pelvis, p.parts.legL.thigh, p.parts.armR.fo, p.parts.headMesh]) assert.equal(m.visible, false);
  assert.ok(p.parts.vest, 'the safety vest is on the Torso bone'); assert.ok(p.hatLift, 'the cap is on the Head bone');
  p.setCarry('bucket'); animatePerson(p, 0.1, { mode: 'carry', speed: 1.4 });
  assert.equal(p.parts.bucket.visible, true, 'the bucket still hangs from the procedural hand');
  p.setClub(true, 'iron'); animatePerson(p, 0.1, { mode: 'address' });
  assert.equal(p.parts.club.visible, true);
  assert.deepEqual(p.puppet.meshes.map(m => m.name), ['rig.shirt', 'rig.body'], 'two skinned meshes (two skeleton updates, not six): the shirt, and the rest');
  assert.equal(p.puppet.meshes[1].material.length, 5, 'the body: skin, pants, eyes, socks, hair, a group each');
  assert.equal(p.puppet.meshes.reduce((n, m) => n + m.material.length, 0), 6, 'six draw calls, as before');
});

test('the crew colour is the shirt: each Rat\'s own materials (shared with nobody)', () => {
  const a = rat('a', { shirt: 0xd6455d }), b = rat('b', { shirt: 0x2f9e6b });
  const shirt = p => p.puppet.meshes.find(m => m.name === 'rig.shirt').material[0];
  assert.equal(shirt(a).color.getHex(), 0xd6455d); assert.equal(shirt(b).color.getHex(), 0x2f9e6b);
  assert.notEqual(shirt(a), shirt(b));
});

test('the hands reach the same targets the procedural arms do (address, carry, cheer, swing)', () => {
  for (const [mode, st] of [['idle', {}], ['carry', { speed: 1.4 }], ['address', {}], ['cheer', {}], ['swing', { k: 0.3 }], ['swing', { k: 0.56 }]]) {
    const p = rat('reach-' + mode + (st.k ?? ''));
    p.setClub(mode === 'address' || mode === 'swing', 'iron');
    for (let i = 0; i < 12; i++) animatePerson(p, 0.05, { mode, ...st });   // let the blend settle
    const P = p.anim.cur;
    const dl = world(p, 'Palm.L').distanceTo(target(p, { x: P.alx, y: P.aly, z: P.alz }));
    const dr = world(p, 'Palm.R').distanceTo(target(p, { x: P.arx, y: P.ary, z: P.arz }));
    assert.ok(dl < 0.09 && dr < 0.09, `${mode}${st.k ?? ''}: left ${dl.toFixed(3)} m, right ${dr.toFixed(3)} m from the procedural hand`);
  }
});

test('feet stay on the ground: standing, walking, swinging and sitting are pinned; knocked and the cheer hop are not', () => {
  const low = p => Math.min(world(p, 'Foot.L').y, world(p, 'Foot.R').y);
  for (const [mode, st] of [['idle', {}], ['walk', { speed: 1.6 }], ['address', {}], ['swing', { k: 0.5 }], ['sit', {}]]) {
    const p = rat('feet-' + mode); p.setClub(mode === 'address' || mode === 'swing', 'iron');
    for (let i = 0; i < 20; i++) animatePerson(p, 0.05, { mode, ...st });
    assert.ok(Math.abs(low(p) - 0.02) < 0.04, `${mode}: the lowest ankle is ${low(p).toFixed(3)} m up (rest 0.02)`);
  }
  const h = rat('hop'); for (let i = 0; i < 12; i++) animatePerson(h, 0.05, { mode: 'cheer' });
  assert.ok(h.puppet.holder.position.y >= -0.01, 'a hopping Rat keeps the pose\'s own height');
});

test('the knockdown: the whole body lies down (rig pitch), then gets up again', () => {
  const p = rat('knock');
  for (let i = 0; i < 12; i++) animatePerson(p, 0.05, { mode: 'knocked' });
  const head = world(p, 'Head'), foot = world(p, 'Foot.L');
  assert.ok(head.y < 0.5, `lying: the head is ${head.y.toFixed(2)} m up`);
  assert.ok(Math.hypot(head.x - foot.x, head.z - foot.z) > 1.0, 'and along the ground');
  for (let i = 0; i < 20; i++) animatePerson(p, 0.05, { mode: 'idle' });
  assert.ok(world(p, 'Head').y > 1.4, 'upright again');
});

test('sit: Gary\'s thighs run forward and his head stays under a golf-cart roof (1.9 m) at his cart size', () => {
  const g = buildPerson({ seed: 'gary-regional', shirt: 0x2b3a67, hat: 'bucket', hatColor: 0x1d4d2f, rig: 'gary' });
  g.root.scale.setScalar(0.92);
  for (let i = 0; i < 12; i++) animatePerson(g, 0.05, { mode: 'sit' });
  const hip = world(g, 'UpperLeg.L'), knee = world(g, 'LowerLeg.L');
  assert.ok(Math.abs(knee.z - hip.z) > 0.2 && Math.abs(knee.y - hip.y) < 0.2, `thigh forward: ${(knee.z - hip.z).toFixed(2)} m along, ${(knee.y - hip.y).toFixed(2)} m down`);
  assert.ok(world(g, 'Head').y * 1 + 0.2 < 1.9 - 0.1, `head ${world(g, 'Head').y.toFixed(2)} m`);
  animatePerson(g, 0.1, { mode: 'sit', salute: 1 });
  for (let i = 0; i < 12; i++) animatePerson(g, 0.05, { mode: 'sit', salute: 1 });
  assert.ok(world(g, 'Palm.R').y > world(g, 'UpperArm.R').y, 'the salute: the right hand comes up above the shoulder, to the brim');
});

test('customers and crowds never get a rig (CPU): only a person who asks does', () => {
  const c = buildPerson({ seed: 'c7' });
  assert.equal(c.puppet, undefined); assert.equal(c.parts.chest.visible, true);
  const src = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.match(src, /pocket: !CLASSIC/, 'the live crew uses the procedural Pocket Muni body');
  assert.match(src, /loadRigs\(\['gary'\]\)/, 'only Gary needs a skinned model');
  assert.doesNotMatch(readFileSync(new URL('../web/js/crowd.js', import.meta.url), 'utf8'), /rig:/);
});

test('?classic and ?models=off keep the procedural people; the rig is on by default', async () => {
  const ask = async search => {
    const was = globalThis.location; globalThis.location = { search };
    try { const m = await import('../web/js/people.js?q=' + encodeURIComponent(search)); return !!m.buildPerson({ seed: 'q', staff: true, rig: 'rat' }).rigSpec; }
    finally { if (was === undefined) delete globalThis.location; else globalThis.location = was; }
  };
  assert.equal(await ask('?debug'), true, 'on by default');
  assert.equal(await ask('?debug&models=off'), false);
  assert.equal(await ask('?classic'), false);
  assert.ok(RIG_SCALE > 0.3 && RIG_SCALE < 0.4);
});
