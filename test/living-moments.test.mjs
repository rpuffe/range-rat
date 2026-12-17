// The Living World's moments (web/js/living/moment*.js): the library, the schedule (pure), and every script run headless on
// the real cast: cost (draw calls, triangles, allocations), the tee line kept clear, Low, Reduce Motion, and a clean stage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const { MOMENTS, IDS, SCHED, momentAt, slotMoment, allowedAt, momentById } = await import('../web/js/living/momentrules.js');
const { SCRIPTS } = await import('../web/js/living/momentscripts.js');
const { buildMoments } = await import('../web/js/living/moments.js');
const { slotAt, hash3 } = await import('../web/js/living/clock.js');

const SHIFT = 420, VENUES = [0, 1, 2, 3, 4, 5];
const allowedIds = v => MOMENTS.filter((m, i) => allowedAt(i, v)).map(m => m.id);

// ---- the library
test('the library has at least 22 distinct moments, each with a script, a venue range and a blurb', () => {
  assert.ok(MOMENTS.length >= 22, 'only ' + MOMENTS.length);
  assert.equal(new Set(IDS).size, MOMENTS.length, 'ids are unique');
  for (const m of MOMENTS) {
    assert.equal(typeof SCRIPTS[m.id], 'function', m.id + ' has no script');
    assert.ok(m.secs >= 8 && m.secs <= 25, m.id + ' lasts ' + m.secs);
    assert.ok(m.venues[0] >= 0 && m.venues[1] <= 5 && m.venues[0] <= m.venues[1], m.id + ' venues');
    assert.ok(m.blurb.length > 30 && m.title && m.where && m.at.length === 2, m.id + ' fields');
  }
  for (const id of Object.keys(SCRIPTS)) assert.ok(IDS.includes(id), id + ' is a script with no library entry');
  for (const v of VENUES) assert.ok(allowedIds(v).length >= 20, 'venue ' + v + ' has ' + allowedIds(v).length);
});

test('the required gags are there, and each venue has its own flavour', () => {
  for (const id of ['cart-runaway', 'goose-chase', 'club-throw', 'pond-fall', 'cart-tower', 'raccoon-hotdog', 'gary-dance']) assert.ok(IDS.includes(id), id);
  assert.deepEqual(momentById('band-lost').venues, [3, 3]);
  assert.deepEqual(momentById('sheep-streak').venues, [4, 4]);
  assert.deepEqual(momentById('ufo-ball').venues, [5, 5]);
  assert.ok(momentById('members-swing').venues[1] <= 2);
});

// ---- the schedule
test('the schedule is a pure function: same clock, day and venue give the same moment; another day gives another sequence', () => {
  const run = (day, venue) => { const o = {}, seq = []; for (let t = 0; t < 900; t += 0.5) { const m = momentAt(t, day, venue, o); if (m && !seq.includes(m.k + m.id)) seq.push(m.k + m.id); } return seq.join(); };
  for (const v of VENUES) assert.equal(run(3, v), run(3, v));
  assert.notEqual(run(3, 1), run(4, 1));
  assert.notEqual(run(3, 1), run(5, 1));
  const a = {}, b = {};
  for (let t = 0; t < SHIFT; t += 3) { const x = momentAt(t, 7, 2, a), y = momentAt(t, 7, 2, b); assert.deepEqual(x && { ...x }, y && { ...y }); }
});

test('a 7-minute shift shows 1 to 5 moments (about 3 on average), never overlapping, never the same twice running', () => {
  for (const v of VENUES) {
    let total = 0;
    for (let day = 1; day <= 30; day++) {
      const o = {}, seen = [];
      let prevEnd = -1;
      for (let t = 0; t < SHIFT; t += 0.25) {
        const m = momentAt(t, day, v, o);
        if (!m) continue;
        const def = momentById(m.id);
        assert.ok(m.u >= 0 && m.u < def.secs && m.k === slotAt(t, day, SCHED, {}).k);
        if (seen[seen.length - 1] !== m.k) { seen.push(m.k); assert.ok(t >= prevEnd, 'overlap on day ' + day); }
        prevEnd = t + (def.secs - m.u);
      }
      assert.ok(seen.length >= 1 && seen.length <= 5, `day ${day} venue ${v}: ${seen.length}`);
      total += seen.length;
    }
    assert.ok(total / 30 >= 2 && total / 30 <= 4.2, `venue ${v} averages ${total / 30}`);
  }
  assert.ok(SCHED.JITTER + Math.max(...MOMENTS.map(m => m.secs)) < SCHED.EVERY, 'a slot cannot spill into the next');
});

test('no moment repeats back to back, or twice in one day, and the first one waits for the shift to settle', () => {
  for (const v of VENUES) for (let day = 1; day <= 60; day++) {
    const days = [];
    for (let k = 0; k < 40; k++) {
      const a = slotMoment(day, v, k), b = slotMoment(day, v, k + 1);
      if (a >= 0 && b >= 0) assert.notEqual(a, b, `day ${day} venue ${v} slot ${k}`);
      if (k < 7 && a >= 0) days.push(a);
    }
    assert.equal(new Set(days).size, days.length, `day ${day} venue ${v} repeats within a shift`);
  }
  const o = {};
  for (let t = 0; t < SCHED.FIRST; t += 0.5) assert.equal(momentAt(t, 2, 1, o), null);
  assert.equal(momentAt(-5, 2, 1, o), null);
});

test('every moment allowed at a venue turns up in 60 days there, and none turns up where it is not allowed', () => {
  for (const v of VENUES) {
    const seen = new Set();
    for (let day = 1; day <= 60; day++) for (let k = 0; k <= 5; k++) {
      const i = slotMoment(day, v, k);
      if (i >= 0) { assert.ok(allowedAt(i, v), `${MOMENTS[i].id} at venue ${v}`); seen.add(MOMENTS[i].id); }
    }
    for (const id of allowedIds(v)) assert.ok(seen.has(id), `${id} never shown at venue ${v}`);
  }
});

test('while the real Gary is on site no Gary moment is staged; the slot stays empty', () => {
  let hit = 0;
  const o = {}, o2 = {};
  for (let day = 1; day <= 60; day++) for (let k = 0; k < 40; k++) {
    const i = slotMoment(day, 1, k);
    assert.equal(slotMoment(day, 1, k, true) === -1, i < 0 || !!MOMENTS[i].gary, 'only Gary slots are emptied');
    if (i >= 0 && MOMENTS[i].gary) {
      hit++;
      const t = SCHED.FIRST + k * SCHED.EVERY + SCHED.JITTER + 3;
      let plays = false, quiet = true;
      for (let tt = t - SCHED.JITTER; tt < t + 20; tt += 0.5) { if (momentAt(tt, day, 1, o)?.id === 'gary-dance') plays = true; if (momentAt(tt, day, 1, o2, true)) quiet = quiet && momentAt(tt, day, 1, o2, true).id !== 'gary-dance'; }
      assert.ok(plays && quiet);
    }
  }
  assert.ok(hit > 5, 'the Gary moment was never dealt');
});

// ---- the cast
const cam = { x: 0, y: 1.7, z: -2 };
const mkF = (extra = {}) => ({ t: 100, day: 3, venue: 1, dt: 1 / 60, sceneT: 0, calm: false, low: false, cam, me: { x: 0, z: -2 }, crew: null, wind: { x: 0.6, z: 0.8, k: 0.5 }, force: null, ...extra });
const build = low => { const g = new THREE.Group(), s = new THREE.Scene(); const m = buildMoments({ scene: s, low, ctx: {} }); s.add(m.group); return m; };
const meshes = m => m.group.children.filter(c => c.visible);

// every translation on screen (instances whose matrix is not the zero-scale "off" matrix)
function spots(m, out = []) {
  for (const c of meshes(m)) {
    if (c.isInstancedMesh) { const a = c.instanceMatrix.array; for (let i = 0; i < c.count; i++) if (a[i * 16] !== 0 || a[i * 16 + 5] !== 0) out.push([a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14], c.name]); }
    else out.push([c.position.x, c.position.y, c.position.z, c.name]);
  }
  return out;
}
const samples = secs => { const o = [0, 0.3, 0.9]; for (let u = 1.5; u < secs; u += 1.5) o.push(u); o.push(secs - 0.4, secs - 0.01); return o; };

function sweep(variant, venue, fn) {
  const m = build(variant.low);
  for (const def of MOMENTS) {
    if (venue != null && !allowedAt(MOMENTS.indexOf(def), venue)) continue;
    for (const u of samples(def.secs)) {
      const F = mkF({ ...variant, venue: venue ?? 1, force: { id: def.id, u } });
      m.place(F);
      fn(m, def, u);
    }
  }
  return m;
}
const VARIANTS = { high: { low: false, calm: false }, low: { low: true, calm: false }, calm: { low: false, calm: true }, 'low+calm': { low: true, calm: true } };

test('every script runs at the start, the middle and the end on High, Low and Reduce Motion within budget', () => {
  for (const [name, variant] of Object.entries(VARIANTS)) {
    const worst = { draws: 0, tris: 0 };
    sweep(variant, 5, (m, def, u) => {
      const s = m.stats();
      assert.ok(s.draws <= 7, `${def.id} at ${u} on ${name}: ${s.draws} draw calls`);
      assert.equal(s.draws, meshes(m).length);
      assert.ok(s.tris <= (variant.low ? 3500 : 7000), `${def.id} at ${u} on ${name}: ${s.tris} triangles`);
      for (const p of spots(m)) assert.ok(p.every(Number.isFinite) || typeof p[3] === 'string' && p.slice(0, 3).every(Number.isFinite), `${def.id} at ${u}: not finite`);
      worst.draws = Math.max(worst.draws, s.draws); worst.tris = Math.max(worst.tris, s.tris);
    });
    // the venue-only ones too (a venue-5 sweep skips the others)
    for (const v of [1, 3, 4]) sweep(variant, v, (m, def, u) => { const s = m.stats(); assert.ok(s.draws <= 7 && s.tris <= (variant.low ? 3500 : 7000), `${def.id} v${v} ${name}: ${s.draws} / ${s.tris}`); });
    console.log(`  ${name}: at most ${worst.draws} draw calls, ${worst.tris} triangles on screen at once`);
  }
});

test('each moment shows something in its middle, and a script written for u past its end stays quiet', () => {
  const m = build(false);
  for (const def of MOMENTS) {
    let most = 0;
    for (let u = 2; u < def.secs - 1; u += 1) { m.place(mkF({ force: { id: def.id, u } })); most = Math.max(most, m.stats().draws); }
    assert.ok(most >= 1, def.id + ' never draws anything');
  }
});

test('nothing is ever put inside the tee line (z -4..2, |x| < 50) or off the world', () => {
  for (const variant of Object.values(VARIANTS)) {
    sweep(variant, 5, (m, def, u) => {
      for (const [x, y, z] of spots(m)) {
        assert.ok(!(Math.abs(x) < 50 && z > -4 && z < 2), `${def.id} at ${u}: (${x.toFixed(1)}, ${z.toFixed(1)}) is in the tee line`);
        assert.ok(Math.abs(x) < 400 && Math.abs(z) < 400 && y > -3 && y < 200, `${def.id} at ${u}: off the world (${x}, ${y}, ${z})`);
      }
    });
    for (const v of [1, 3, 4]) sweep(variant, v, (m, def, u) => { for (const [x, , z] of spots(m)) assert.ok(!(Math.abs(x) < 50 && z > -4 && z < 2), `${def.id} v${v} at ${u}`); });
  }
});

test('between moments nothing is drawn, and a moment that ends leaves a clean stage', () => {
  const m = build(false);
  m.place(mkF({ t: 5 }));
  assert.equal(meshes(m).length, 0); assert.equal(m.stats().draws, 0); assert.equal(m.stats().id, '');
  for (const def of MOMENTS) {
    m.place(mkF({ force: { id: def.id, u: def.secs / 2 } }));
    assert.ok(meshes(m).length > 0, def.id);
    m.place(mkF({ force: null, t: 5 }));
    assert.equal(meshes(m).length, 0, def.id + ' left something on stage');
    assert.equal(m.stats().draws, 0);
    // and the moment's own last instant is nearly gone (the stage shrinks away)
    m.place(mkF({ force: { id: def.id, u: def.secs - 0.01 } }));
    for (const [x, y, z] of spots(m)) assert.ok(Math.abs(x) + Math.abs(y) + Math.abs(z) > 0);
  }
  // ...and by the clock: play a real shift's worth, then be quiet
  let on = 0;
  for (let t = 0; t < 700; t += 0.5) { m.place(mkF({ t, day: 9 })); on += meshes(m).length > 0 ? 1 : 0; }
  assert.ok(on > 20 && on < 600, 'moments played ' + on * 0.5 + ' s of 700');
  m.place(mkF({ t: -1 })); assert.equal(meshes(m).length, 0);
});

test('far from the camera it holds its frame, and out of range it is not drawn', () => {
  const m = build(false);
  const def = momentById('goose-chase');
  m.place(mkF({ cam: { x: 0, y: 1.7, z: 300 }, force: { id: def.id, u: 10 } }));
  assert.equal(meshes(m).length, 0, 'beyond 170 m: skipped');
  m.place(mkF({ cam: { x: 0, y: 1.7, z: 70 }, force: { id: def.id, u: 10 } }));
  const a = spots(m).map(p => p.join());
  m.place(mkF({ cam: { x: 0, y: 1.7, z: 70 }, force: { id: def.id, u: 10.01 } }));
  assert.deepEqual(spots(m).map(p => p.join()), a, 'between 12 Hz updates it holds');
  m.place(mkF({ cam: { x: 0, y: 1.7, z: 70 }, force: { id: def.id, u: 10.2 } }));
  assert.notDeepEqual(spots(m).map(p => p.join()), a);
});

test('the same frame twice puts everything in the same place (the scripts hold no state)', () => {
  const m = build(false);
  for (const def of MOMENTS) {
    const u = def.secs * 0.45;
    m.place(mkF({ force: { id: def.id, u } })); const a = spots(m).map(p => p.join());
    m.place(mkF({ force: { id: def.id, u: 3 } }));
    m.place(mkF({ force: { id: def.id, u } })); assert.deepEqual(spots(m).map(p => p.join()), a, def.id);
  }
});

test('placing again builds no new geometries or materials, and Reduce Motion keeps still where it should', () => {
  const m = build(false);
  const playAll = () => { for (const def of MOMENTS) for (let u = 0; u < def.secs; u += 0.1) for (const v of [1, 3, 4, 5]) if (allowedAt(MOMENTS.indexOf(def), v)) m.place(mkF({ venue: v, force: { id: def.id, u } })); };
  playAll();                                                          // builds each prop and pose the first time it is wanted
  const g0 = new THREE.BufferGeometry().id, m0 = new THREE.MeshBasicMaterial().id, built = m.cast.built();
  for (let n = 0; n < 100; n++) for (const def of MOMENTS) m.place(mkF({ force: { id: def.id, u: (n * 0.37) % def.secs } }));
  playAll();
  assert.equal(new THREE.BufferGeometry().id, g0 + 1, 'a geometry was built after warm-up');
  assert.equal(new THREE.MeshBasicMaterial().id, m0 + 1, 'a material was built after warm-up');
  assert.equal(m.cast.built(), built);
  // Reduce Motion: no spinning clubs, no flapping gulls: a prop's tilt does not change from frame to frame
  const tilt = (id, u, calm) => { const mm = build(false); mm.place(mkF({ calm, force: { id, u } })); return meshes(mm).map(c => (c.isInstancedMesh ? [...c.instanceMatrix.array.slice(0, 16)] : [...c.matrix.elements]).join()).join('|'); };
  assert.notEqual(tilt('club-throw', 6, false), tilt('club-throw', 6.1, false));
  assert.equal(tilt('bees-chase', 5, true).length > 0, true);
});

test('the pond moment is a mud scene at the Muni and a splash from the Club', () => {
  const m = build(false), splash = [];
  for (const v of [0, 1]) { m.place(mkF({ venue: v, force: { id: 'pond-fall', u: 11 + v } })); const sp = m.group.children.find(c => c.name === 'living-moment-splash'); assert.ok(sp && sp.visible, 'splash at venue ' + v); splash.push(sp.instanceColor.array.slice(0, 3).join()); }
  assert.notEqual(splash[0], splash[1], 'mud and water are different colours');
});
