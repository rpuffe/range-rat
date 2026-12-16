// The Living World's wildlife (web/js/living/wildlife.js, wildrules.js): the rules are deterministic and stay inside the
// field, the geese react at 7 m, the squirrel's ball is its own, and the whole thing fits the Xbox budget.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const R = await import('../web/js/living/wildrules.js');
const { MAP } = await import('../web/js/map.js');
const { buildWildlife } = await import('../web/js/living/wildlife.js');
const { BEDS } = await import('../web/js/spruce.js');

const snap = fn => { const o = {}; fn(o); return JSON.stringify(o); };
const TREES = [{ x: -76, z: -18, s: 1.3, trunkH: 2.0 }, { x: 76, z: -36, s: 1.5, trunkH: 2.3 }, { x: -33, z: 22, s: 2.3, trunkH: 4 }, { x: 39, z: 35, s: 1.4, trunkH: 2.4 },
  { x: -2, z: 15, s: 1.4, trunkH: 2 }, { x: 62, z: 23, s: 1.8, trunkH: 3 }, { x: -76, z: -95, s: 1.5, trunkH: 2.3 }];

test('the rules are the same every time, and a different day is a different day', () => {
  for (const t of [0, 13.7, 95, 301.2]) {
    assert.equal(snap(o => R.duckAt(2, t, 5, 1, o)), snap(o => R.duckAt(2, t, 5, 1, o)));
    assert.equal(snap(o => R.birdAt(3, t, 5, false, o)), snap(o => R.birdAt(3, t, 5, false, o)));
    assert.equal(snap(o => R.rareAt(5, 1, t, o)), snap(o => R.rareAt(5, 1, t, o)));
  }
  assert.notEqual(snap(o => R.duckAt(1, 40, 5, 1, o)), snap(o => R.duckAt(1, 40, 6, 1, o)));
  const days = new Set(); for (let d = 1; d < 30; d++) days.add(JSON.stringify(R.gooseSpots(d, 3, []))); assert.ok(days.size > 5, 'geese vary by day');
});

test('the pond constants match the map', () => {
  assert.deepEqual({ x: R.POND.x, z: R.POND.z, r: R.POND.r }, { x: MAP.POND.x, z: MAP.POND.z, r: MAP.POND.r });
  assert.deepEqual([...R.BED_XS], BEDS);
});

test('ducks stay on the pond (water or mud) and dive and pop up', () => {
  const o = {}; let under = 0, tail = 0, walking = 0;
  for (let i = 0; i < R.FLOCK; i++) for (let t = 0; t < 300; t += 0.5) {
    R.duckAt(i, t, 3, 1, o);
    assert.ok(Math.hypot(o.x - R.POND.x, o.z - R.POND.z) < R.POND.r - 0.5, 'in the water');
    if (!o.vis) under++; else if (o.pitch > 0.5) tail++;
    R.duckAt(i, t, 3, 0, o);
    assert.ok(Math.hypot(o.x - R.POND.x, o.z - R.POND.z) < 6.5 && o.vis === 1 && o.pitch === 0, 'on the mud, no swimming or diving');
    if (o.walk) walking++;
  }
  assert.ok(under > 20 && tail > 20, 'they dabble and dive');
  assert.ok(walking > 100, 'on the mud they waddle');
});

test('the duck family crosses inside the field, clear of the tee line, in a line', () => {
  const o = {}, f = R.FAMILY; let seen = 0, line = 0;
  for (const day of [1, 2, 9]) for (let t = 0; t < 700; t += 0.5) {
    let on = 0;
    for (let j = 0; j < f.N; j++) {
      if (R.familyAt(j, t, day, 2, o)) { on++; assert.ok(Math.abs(o.x) < 64 && o.z > -189 && o.z < -6, `inside the field and off the tee line: ${o.x},${o.z}`); }
    }
    if (on) seen++; if (on === f.N) line++;
  }
  assert.ok(seen > 100 && line > 20, 'a family crosses, all four at once');
  assert.equal(R.familyAt(0, 100, 1, 0, o), false, 'no crossing over the dry mud');
  assert.ok(R.FAMILY_ROUTE.len / f.SPEED < f.SLOT.EVERY - 20, 'one family at a time');
});

test('geese graze inside the field, away from the tee line, and react at 7 m', () => {
  for (const [x, z] of R.GOOSE_SPOTS) assert.ok(Math.abs(x) < 64 && z < -6 && z > -189, `${x},${z}`);
  for (let d = 1; d < 40; d++) { const g = R.gooseSpots(d, 3, []); assert.equal(new Set(g.map(s => s.x + ',' + s.z)).size, 3, 'three different spots'); }
  const G = R.gooseSpots(4, 3, []);
  assert.equal(R.nearestGoose(G, 3, G[1].x + 5, G[1].z), 1, 'the nearest goose answers');
  assert.equal(R.nearestGoose(G, 3, 0, -2), -1, 'nobody on the tee line wakes one');
  let l = 0; for (let i = 0; i < 100; i++) l = R.alertLevel(l, 8, 0.05); assert.equal(l, 0, 'at 8 m it keeps grazing');
  for (let i = 0; i < 100; i++) l = R.alertLevel(l, 6.5, 0.05); assert.equal(l, 1, 'at 6.5 m it is up');
  for (let i = 0; i < 100; i++) l = R.alertLevel(l, 8, 0.05); assert.equal(l, 1, 'it holds until they are well away');
  for (let i = 0; i < 100; i++) l = R.alertLevel(l, 12, 0.05); assert.equal(l, 0, 'and settles when they leave');
  assert.equal(R.REACT, 7);
});

test('the squirrel works its own tree, its own ball, and keeps off the tee line and entrance', () => {
  const trees = R.squirrelTrees(TREES, 3);
  assert.ok(trees.length >= 2 && trees.every(t => t.x < -9 || t.x > 3));
  assert.deepEqual(R.squirrelTrees(null, 3), [], 'no scenery, no squirrels');
  assert.deepEqual(R.squirrelTrees(undefined, 3), []);
  const o = {}; const b = [0, 0]; let carried = 0, onGround = 0, up = 0;
  for (const tr of TREES) { R.ballSpot(tr, b); assert.ok(!(b[1] > -4.5 && b[1] < 2.5 && Math.abs(b[0]) < 50), 'off the tee line'); assert.ok(!(b[1] > 2.5 && b[0] > -9 && b[0] < 3), 'off the entrance'); assert.ok(Math.abs(b[0]) < 64 && b[1] < 9.5); }
  for (const tr of trees) for (let t = 0; t < 120; t += 0.1) {
    R.squirrelAt(0, tr, t, 2, o);
    if (!o.on) continue;
    assert.ok(o.y >= 0 && o.y <= tr.trunkH, 'within the trunk');
    if (o.ball === 2) carried++; if (o.ball === 1) onGround++; if (o.pitch < -1) up++;
  }
  assert.ok(carried > 20 && onGround > 20 && up > 10, 'it grabs, carries and climbs');
});

test('the squirrel ball is a mesh of the squirrel, never one of the real balls', () => {
  for (const f of ['wildlife', 'wildrules', 'wildkit']) assert.ok(!/\bballs\b/.test(readFileSync(new URL(`../web/js/living/${f}.js`, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')), f + ' never mentions the real balls');
  const frame = F0({ cam: { x: -70, z: -18 } });
  frame.balls = Object.freeze([]);
  const w = buildWildlife({ scene: null, low: false, ctx: { scenery: { shadeTrees: TREES } } });
  for (let t = 0; t < 90; t += 0.5) { frame.t = t; w.place(frame); }
  assert.equal(frame.balls.length, 0);
});

test('the perched birds only use known perches, hop and flutter, and are still in calm', () => {
  const o = {}; let hops = 0, flights = 0, gone = 0;
  for (let i = 0; i < R.BIRDS; i++) for (let t = 0; t < 400; t += 0.1) {
    R.birdAt(i, t, 7, false, o);
    if (o.hop > 0) hops++; if (o.fly) flights++; if (!o.vis) gone++;
    assert.ok(o.y >= 0.8 && o.y < 7.5 && o.z >= 8.5 && o.z < 30, 'near the fence');
    R.birdAt(i, t, 7, true, o);
    assert.equal(o.hop, 0, 'calm: no hops'); assert.equal(o.fly, 0, 'calm: no flutter'); assert.equal(o.vis, 1, 'calm: no scatter');
  }
  assert.ok(hops > 20 && flights > 20 && gone > 5, 'they hop, flutter and scatter');
  const f = {}; for (let i = 0; i < R.FROGS; i++) for (let t = 0; t < 200; t += 0.05) { R.frogHop(i, t, 3, true, f); assert.equal(f.y, 0, 'calm frogs do not leap'); }
});

test('frogs sit on the bank (the mud at venue 0) and sit out of the dock side', () => {
  const p = [0, 0];
  for (let i = 0; i < R.FROGS; i++) {
    R.frogSpot(i, 3, 1, p); const d = Math.hypot(p[0] - R.POND.x, p[1] - R.POND.z); assert.ok(d > R.POND.r && d < R.POND.r + 1.3);
    assert.ok(Math.hypot(p[0] - -12, p[1] - -68.5) > 3, 'not under the dock');
    R.frogSpot(i, 3, 0, p); assert.ok(Math.hypot(p[0] - R.POND.x, p[1] - R.POND.z) < 6, 'on the mud');
  }
});

test('one day in three has a rare visitor, with at least four kinds, each in a sensible venue', () => {
  assert.ok(R.RARE.length >= 4 && R.RARE.every(r => r.id && r.note && r.venues));
  assert.ok(R.SPECIES.length >= 6 && R.SPECIES.every(s => s.id && s.note));
  const kinds = new Set(); let n = 0; const o = {};
  for (let d = 1; d <= 300; d++) for (const v of [0, 1, 2, 3, 4, 5]) {
    const r = R.rareToday(d, v); if (!r) continue;
    const spec = R.RARE.find(s => s.id === r.id); assert.ok(v >= spec.venues[0] && v <= spec.venues[1]);
    kinds.add(r.id); if (v === 1) n++;
    assert.ok(R.rareAt(d, v, r.start + 1, o) && o.id === r.id);
    assert.equal(R.rareAt(d, v, r.start - 1, o), false); assert.equal(R.rareAt(d, v, r.start + r.secs + 1, o), false);
  }
  assert.ok(kinds.size >= 5, [...kinds].join());
  assert.ok(n > 60 && n < 140, 'about a third of 300 days: ' + n);
  for (const id of ['deer', 'fox', 'owl', 'heron', 'turtle']) {
    const v = R.RARE.find(r => r.id === id).venues[0] || 1; let d = 1;
    while (R.rareToday(d, v)?.id !== id) d++;
    const r = R.rareToday(d, v);
    for (let u = 0; u <= r.secs; u += 0.5) { R.rareAt(d, v, r.start + u, o); if (id !== 'deer' && id !== 'heron') assert.ok(Math.abs(o.x) < 65 && o.z > -190 && o.z < 10, id + ' ' + o.x + ',' + o.z); }
  }
});

test('butterflies come with the beds at tier 3, the planters always', () => {
  assert.equal(R.bugPatches(0, false).length, 2);
  assert.equal(R.bugPatches(3, false).length, 2 + BEDS.length);
  assert.ok(R.bugPatches(5, true).length <= 4);
});

// ---- budgets: the worst moment, built with a fake scene (no GPU) ----
function F0(over = {}) {
  return { t: 0, day: 1, venue: 1, dt: 0.3, sceneT: 0, calm: false, low: false, cam: { x: 0, y: 2, z: 0 }, me: { x: 0, z: 0 }, crew: { up: { spruce: 4 }, players: {}, shiftSecs: 480 }, wind: { x: 0, z: 1, k: 0.3 }, force: null, ...over };
}
function sweep(low, venue) {
  const w = buildWildlife({ scene: null, low, ctx: { scenery: { shadeTrees: TREES } } });
  assert.equal(w.stats().draws, 0, 'idle costs nothing');
  let draws = 0, tris = 0;
  for (const day of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) for (let t = 0; t < 480; t += 1.3) {
    const F = F0({ t, day, venue, low, cam: { x: -40, y: 3, z: -40 }, me: { x: -52, z: -26 } });
    F.crew = { up: { spruce: 4 }, shiftSecs: 480, players: { a: { x: -47, z: -28 } } };
    w.place(F);
    const s = w.stats(); draws = Math.max(draws, s.draws); tris = Math.max(tris, s.tris);
  }
  return { draws, tris, w };
}

test('Xbox budget: at most 9 draw calls and 9000 triangles on High, 4500 on Low', () => {
  for (const venue of [0, 1, 2]) {
    const hi = sweep(false, venue), lo = sweep(true, venue);
    assert.ok(hi.draws <= 9 && hi.draws >= 5, `high draws ${hi.draws}`);
    assert.ok(hi.tris <= 9000 && hi.tris > 500, `high tris ${hi.tris}`);
    assert.ok(lo.draws <= 9, `low draws ${lo.draws}`); assert.ok(lo.tris <= 4500, `low tris ${lo.tris}`);
    assert.ok(lo.tris < hi.tris * 0.75, 'Low is lighter');
  }
});

test('pools are small and fixed, and Low has about half the animals', () => {
  const hi = buildWildlife({ scene: null, low: false, ctx: {} }).stats().pools, lo = buildWildlife({ scene: null, low: true, ctx: {} }).stats().pools;
  const sum = p => p.duck + p.goose + p.squirrel + p.bird + p.frog;
  assert.ok(sum(hi) <= 30 && hi.bugs <= 24);
  assert.ok(sum(lo) <= sum(hi) * 0.75 && lo.bugs <= 8, JSON.stringify(lo));
});

test('nothing on, nothing drawn: out of a shift and with no scenery', () => {
  const w = buildWildlife({ scene: null, low: false, ctx: {} });
  w.place(F0({ t: -1 })); assert.equal(w.stats().draws, 0);
  assert.ok(w.group.children.every(c => !c.visible));
  w.place(F0({ t: 50, cam: { x: -80, z: 200 } })); w.place(F0({ t: 50, cam: { x: -80, z: 200 } }));          // far: still fine
  assert.doesNotThrow(() => buildWildlife({ scene: null, low: true, ctx: undefined }));
});

test('a goose rises when the local player walks up, and settles when they leave', () => {
  const w = buildWildlife({ scene: null, low: false, ctx: {} }), spot = R.gooseSpots(1, 3, [])[0];
  const alertLive = () => w.group.children.find(c => c.name === 'goose-alert').visible;
  const F = F0({ t: 10, me: { x: spot.x + 12, z: spot.z }, cam: { x: spot.x, y: 2, z: spot.z + 20 } });
  for (let i = 0; i < 20; i++) w.place(F);
  F.me = { x: spot.x + 5, z: spot.z };
  for (let i = 0; i < 40; i++) { F.t += 0.1; w.place(F); }
  assert.ok(alertLive(), 'a goose is up at 5 m');
  F.me = { x: spot.x + 30, z: spot.z };
  for (let i = 0; i < 200; i++) { F.t += 0.1; w.place(F); }
  let calmAgain = false;
  for (let i = 0; i < 150 && !calmAgain; i++) { F.t += 0.1; w.place(F); calmAgain = !alertLive(); }
  assert.ok(calmAgain, 'back to grazing (heads down) once they are gone');
});
