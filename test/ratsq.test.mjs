// Range Rat² (the mouse hole under the Rat Cabin): the pure rules in web/js/ratsq/layout.js, and the promises the
// feature makes that a later edit could quietly break (it is hidden, it is lazy, it draws instead of the range).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOLE, holeOpen, eyesOnHole, nearHole, PROMPTS, MINI, ROLES, GARY, MICE, BITS, BIT_IDS, createDeck, lookOf, shirtFor, lookKey, CAM, newCam, stepCam, camPose, zoomStep, PAL } from '../web/js/ratsq/layout.js';
import { SHACK, CORNER, TOYS, TOY_R } from '../web/js/cabin.js';
import { ERRAND, ERRAND_SECS, ROUTES, errandAt, runnerPose } from '../web/js/ratsq/errand.js';
import { MAP } from '../web/js/map.js';
import { createViews } from '../web/js/views/registry.js';
import { wordCount } from '../web/js/say.js';

const WEB = fileURLToPath(new URL('../web/', import.meta.url));
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

test('the hole: on the slab under the north wall, reachable, on the paving, away from every toy', () => {
  assert.ok(Math.abs(HOLE.z - (SHACK.z1 + 0.1)) < 1e-9, 'on the face of the floor slab');
  assert.ok(HOLE.x > SHACK.x0 + 1 && HOLE.x < SHACK.x1, 'toward the back corner, clear of the porch');
  assert.ok(HOLE.y + HOLE.H / 2 <= 0.26, 'it fits the slab (0.22 high above the paving)');
  assert.ok(HOLE.z + 1 < MAP.FIELD.zMax && HOLE.x < MAP.FIELD.xMax, 'a Rat can stand in front of it');
  assert.ok(HOLE.x <= CORNER.PLAZA.x1 && HOLE.z <= CORNER.PLAZA.z1, 'the footprints are on the plaza');
  for (const t of Object.values(TOYS)) assert.ok(Math.hypot(t.x - HOLE.x, t.z - HOLE.z) > TOY_R + 0.5, 'no toy prompt reaches the hole');
});

test('the hole needs walls: no cabin, no hole', () => {
  assert.equal(holeOpen({}), false); assert.equal(holeOpen({ cabin: 0 }), false);
  for (let t = 1; t <= 4; t++) assert.equal(holeOpen({ cabin: t }), true);
});

test('the prompt only shows in reach AND looking at the hole', () => {
  const at = (dx, dz, pitch = -0.9) => { const p = { x: HOLE.x + dx, z: HOLE.z + dz }; return { ...p, yaw: Math.atan2(-(HOLE.x - p.x), -(HOLE.z - p.z)), pitch }; };
  assert.equal(eyesOnHole(at(0.2, 1.2)), true, 'standing over it, looking down');
  assert.equal(eyesOnHole(at(0.2, 1.2, 0)), false, 'looking at the wall, not the floor');
  assert.equal(eyesOnHole({ ...at(0.2, 1.2), yaw: at(0.2, 1.2).yaw + Math.PI }), false, 'back turned');
  assert.equal(eyesOnHole(at(0, HOLE.R + 0.3, -0.6)), false, 'out of reach');
  assert.equal(eyesOnHole(null), false);
  assert.equal(nearHole({ x: HOLE.x - HOLE.NEAR + 1, z: HOLE.z }), true); assert.equal(nearHole({ x: 0, z: -40 }), false);
  for (const p of Object.values(PROMPTS)) assert.ok(wordCount(`E: ${p}`) <= 8, p);
});

test('the map: every spot inside the bounds, the bays on the service line, the cart loop clear of the pond', () => {
  const B = MINI.BOUNDS, F = MINI.FELT, inB = p => p.x >= B.x0 - 6 && p.x <= B.x1 + 6 && p.z >= B.z0 && p.z <= B.z1;
  for (const k of ['RETURN', 'BANK', 'CLUB', 'BOARD', 'RULES', 'EOTM', 'NAP', 'POND', 'CABIN', 'HOLE3', 'SCOPE', 'DOCK', 'GATE', 'INSPECT', 'CART_PARK', 'WASH', 'STUCK']) assert.ok(inB(MINI[k]), k);
  for (const b of MINI.BAYS) { assert.ok(b.z < F.z0, 'behind the felt'); assert.ok(b.x > F.x0 && b.x < F.x1); }
  for (const g of MINI.GREENS) assert.ok(g.x - g.r > F.x0 && g.x + g.r < F.x1 && g.z - g.r > F.z0 && g.z + g.r < F.z1, 'a green on the felt');
  const P = MINI.POND, L = MINI.CART_LOOP;
  for (let i = 0; i < L.length; i++) {   // each leg's nearest point to the pond stays a cart's width outside its rim
    const [ax, az] = L[i], [bx, bz] = L[(i + 1) % L.length], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((P.x - ax) * dx + (P.z - az) * dz) / (dx * dx + dz * dz)));
    assert.ok(Math.hypot(ax + dx * t - P.x, az + dz * t - P.z) > P.r + 4, `leg ${i}`);
  }
  assert.ok(Math.hypot(MINI.STUCK.x - P.x, MINI.STUCK.z - P.z) < P.r + 6, 'the cart bogs down at the rim');
});

test('the cast: eight working mice and Gary, each role once, homes inside the bounds', () => {
  assert.equal(ROLES.length, 8); assert.equal(GARY, 8); assert.equal(MICE, 9);
  assert.equal(new Set(ROLES.map(r => r.id)).size, ROLES.length);
  assert.equal(ROLES.filter(r => r.staff).length, 6);
  for (const r of ROLES) assert.ok(r.home[0] >= MINI.BOUNDS.x0 && r.home[0] <= MINI.BOUNDS.x1 && r.home[1] >= MINI.BOUNDS.z0 && r.home[1] <= MINI.BOUNDS.z1, r.id);
  assert.ok(PAL.fur.length >= ROLES.length);
});

test('the deck: every bit once before any repeats, never the same bit twice running', () => {
  assert.ok(BITS.length >= 11); assert.equal(new Set(BIT_IDS).size, BITS.length);
  for (let seed = 1; seed <= 40; seed++) {
    let s = seed * 7919; const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const d = createDeck(BIT_IDS, rng), seen = [];
    for (let i = 0; i < BITS.length * 6; i++) seen.push(d.next());
    for (let r = 0; r < 6; r++) assert.equal(new Set(seen.slice(r * BITS.length, (r + 1) * BITS.length)).size, BITS.length, 'a full round');
    for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1]);
  }
  const a = createDeck(BIT_IDS, () => 0.1), b = createDeck(BIT_IDS, () => 0.9);
  assert.notEqual(a.next(), b.next(), 'a different visit opens differently');
});

test('what the mice copy from upstairs is read-only and survives any snapshot', () => {
  const crew = Object.freeze({ title: 'Assistant Rats', day: 7, venue: 1, cash: 12345.5, up: Object.freeze({ cabin: 3, spruce: 2, hat: 1, mattress: 1 }),
    players: Object.freeze([Object.freeze({ id: 'a', name: 'Robert', color: '#e0463a' }), Object.freeze({ id: 'b', name: 'A very long name indeed', color: '#3a8fd9' }), Object.freeze({ id: 'h0', name: 'Helper', helper: true, color: '#ffffff' })]) });
  const L = lookOf(crew, { venueName: 'Range Club' });
  assert.equal(L.crew, 'Assistant Rats'); assert.equal(L.day, 7); assert.equal(L.venue, 'Range Club'); assert.equal(L.cheese, 123);
  assert.deepEqual(L.staff.map(s => s.shirt), [0xe0463a, 0x3a8fd9]); assert.ok(L.staff[1].name.length <= 12);
  assert.equal(L.cabin, 3); assert.equal(L.bunting, true); assert.equal(L.flowers, false); assert.equal(L.hat, true); assert.equal(L.armour, 1);
  assert.equal(shirtFor(L, 0), 0xe0463a); assert.equal(shirtFor(L, 3), 0x3a8fd9, 'six staff mice share the crew colours');
  for (const c of [null, undefined, {}, { players: [] }, { players: [{ color: 'red' }], cash: -5, day: 0 }]) {
    const E = lookOf(c);
    assert.ok(E.staff.length >= 1 && Number.isInteger(E.staff[0].shirt)); assert.ok(E.cheese >= 0 && E.day >= 1 && E.crew.length > 0 && E.star.length > 0);
  }
  assert.notEqual(lookKey(L), lookKey(lookOf({ ...crew, day: 8 }, { venueName: 'Range Club' })), 'a new day repaints the signs');
  assert.notEqual(lookKey(L), lookKey(lookOf(crew, { venueName: 'Range Club', calm: true })), 'Reduce Motion reaches the set on the next visit');
  assert.equal(lookKey(L), lookKey(lookOf({ ...crew, cash: 99999 }, { venueName: 'Range Club' })), 'cash alone does not (the counter is its own small canvas)');
});

test('the camera stays inside its limits whatever the sticks do, and eases to each distance', () => {
  const c = newCam();
  for (let i = 0; i < 600; i++) stepCam(c, { panX: 1, panZ: 1, yaw: 0.05, pitch: 0.05 }, 1 / 60);
  assert.ok(c.fx <= CAM.FOCUS.x1 && c.fz <= CAM.FOCUS.z1 && c.yaw <= CAM.YAW[1] && c.pitch <= CAM.PITCH[1]);
  for (let i = 0; i < 1200; i++) stepCam(c, { panX: -1, panZ: -1, yaw: -0.05, pitch: -0.05 }, 1 / 60);
  assert.ok(c.fx >= CAM.FOCUS.x0 && c.fz >= CAM.FOCUS.z0 && c.yaw >= CAM.YAW[0] && c.pitch >= CAM.PITCH[0]);
  const d = newCam(); assert.equal(d.dist, CAM.DIST[0]);
  assert.equal(zoomStep(d), 1); for (let i = 0; i < 300; i++) stepCam(d, null, 1 / 60); assert.ok(Math.abs(d.dist - CAM.DIST[1]) < 0.5);
  assert.equal(zoomStep(d), 2); assert.equal(zoomStep(d), 0, 'the third press steps back out');
  const pose = camPose(d, new Float32Array(6)); assert.ok(pose[1] > 0 && pose[2] > d.fz, 'above the ground, on the +z side');
  const g = newCam(), p0 = camPose(g, new Float32Array(6)); assert.ok(Math.abs(p0[2] - CAM.TUNNEL.z) < 1e-3, 'the glide starts in the tunnel');
  const calm = newCam(); zoomStep(calm); stepCam(calm, null, 1 / 60, true); assert.equal(calm.dist, CAM.DIST[1]); assert.equal(calm.glide, 1, 'Reduce Motion: no glide, no ease');
});

test('the runner hands main.js the scene of the first view that has one', () => {
  const st = { scene: {}, camera: {} }; let on = false;
  const v = createViews({}, [{ id: 'a', venue: 0, create: () => ({}) }, { id: 'ratsq', venue: 0, create: () => ({ stage: () => (on ? st : null) }) }]);
  v.onSnapshot({ venue: 0 });
  assert.equal(v.stage(), null); on = true; assert.equal(v.stage(), st);
});

test('lazy: only views/ratsq.js loads the miniature, and only with a dynamic import', () => {
  const heavy = /ratsq\/(stage|world|props|mice|show|pool)\.js/;
  const view = readFileSync(join(WEB, 'js/views/ratsq.js'), 'utf8');
  assert.match(view, /import\('\.\.\/ratsq\/stage\.js'\)/);
  for (const line of view.split('\n')) if (/^\s*import\s[^(]/.test(line)) assert.doesNotMatch(line, heavy, line);
  for (const f of walk(join(WEB, 'js')).filter(f => f.endsWith('.js') && !f.includes(`${join('js', 'ratsq')}`) && !f.endsWith(join('views', 'ratsq.js')))) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), heavy, f);
  }
  for (const f of ['entrance.js', 'layout.js', 'errand.js', 'runners.js']) for (const line of readFileSync(join(WEB, 'js/ratsq', f), 'utf8').split('\n')) if (/^\s*import\s/.test(line)) assert.doesNotMatch(line, /(stage|world|props|mice|show)\.js/, `${f}: ${line}`);
});

test('hidden: nothing outside the feature names it (no HUD, map, tip, shop or tutorial line)', () => {
  const own = f => f.includes(join('js', 'ratsq')) || f.endsWith(join('views', 'ratsq.js')) || f.endsWith(join('views', 'index.js')) || f.endsWith(join('views', 'registry.js')) || f.endsWith(join('js', 'main.js'));
  const files = [...walk(join(WEB, 'js')).filter(f => f.endsWith('.js') && !own(f)), join(WEB, 'index.html')];
  for (const f of files) assert.doesNotMatch(readFileSync(f, 'utf8'), /mouse hole|ratsq|Range Rat²/i, f);
  const strings = s => s.split('\n').map(l => l.replace(/\/\/.*$/, '')).join('\n');   // main.js may mention it in a comment, never in a string
  assert.doesNotMatch(strings(readFileSync(join(WEB, 'js/main.js'), 'utf8')), /mouse hole|ratsq|Range Rat²/i);
});

// ---------------------------------------------------------------- the ball run (errand.js)
const runsOf = (day, secs = 600, dt = 0.1) => {   // every pose of every mouse over a shift
  const out = [];
  for (let t = 0; t < secs; t += dt) { const e = errandAt(t, day); if (e) for (let i = 0; i < ERRAND.MAX; i++) { const p = runnerPose(e, i); if (p.on) out.push({ t, k: e.k, i, ...p }); } }
  return out;
};

test('ball run: one run is home before the next slot can start, and the first leaves early in the shift', () => {
  assert.ok(ERRAND_SECS < ERRAND.EVERY - ERRAND.JITTER, `a run lasts ${ERRAND_SECS.toFixed(1)} s`);
  assert.equal(errandAt(0, 1), null);
  assert.equal(errandAt(-5, 1), null);
  const first = runsOf(1, 60)[0];
  assert.ok(first && first.t >= ERRAND.FIRST && first.t <= ERRAND.FIRST + ERRAND.JITTER + 0.2, `first mouse at ${first?.t}`);
});

test('ball run: the same clock and day give every screen the same mice; another day gives another pattern', () => {
  const a = errandAt(100.25, 3), b = errandAt(100.25, 3);
  assert.deepEqual(a, b);
  if (a) assert.deepEqual(runnerPose(a, 0), runnerPose(b, 0));
  const sig = day => [0, 1, 2, 3, 4, 5].map(k => { const e = errandAt(ERRAND.FIRST + k * ERRAND.EVERY + ERRAND.JITTER + 1, day); return `${e.n}${e.spot}`; }).join(' ');
  assert.notEqual(sig(1), sig(2));
  const sizes = new Set(); for (let d = 1; d < 30; d++) for (const p of runsOf(d, 200, 1)) sizes.add(p.i);
  assert.deepEqual([...sizes].sort(), [0, 1, 2]);   // sometimes two mice, sometimes three
  for (let d = 1; d < 30; d++) for (let k = 0; k < 8; k++) assert.ok(errandAt(ERRAND.FIRST + k * ERRAND.EVERY + ERRAND.JITTER + 1, d).n >= 2, 'never a lone mouse');
});

test('ball run: every mouse starts and ends at the hole, runs out empty-handed and comes home with a ball', () => {
  for (const day of [1, 2, 7]) {
    const by = new Map();
    for (const p of runsOf(day, ERRAND.FIRST + 8 * ERRAND.EVERY - 1, 0.05)) { const key = `${p.k}:${p.i}`; if (!by.has(key)) by.set(key, []); by.get(key).push(p); }
    assert.ok(by.size >= 6);
    for (const [key, ps] of by) {
      const a = ps[0], z = ps[ps.length - 1], far = ps.reduce((m, p) => (p.d > m.d ? p : m));
      for (const end of [a, z]) { assert.ok(Math.hypot(end.x - HOLE.x, end.z - HOLE.z) < 0.4, `${key} ends ${end.x},${end.z}`); assert.ok(end.s < 0.75, `${key} is small at the hole`); }
      assert.equal(a.carry, 0); assert.equal(z.carry, 1);
      assert.ok(far.z < -5 && far.s === 1, `${key} reaches the fairway`);
      for (let i = 1; i < ps.length; i++) assert.ok(Math.hypot(ps[i].x - ps[i - 1].x, ps[i].z - ps[i - 1].z) <= ERRAND.OUT * 0.05 + 1e-6, `${key} never jumps`);
    }
  }
});

test('ball run: the path keeps out of the cabin, off the porch and inside the nets, and follows the footprints', () => {
  for (const r of ROUTES) for (let i = 1; i < r.pts.length; i++) for (let k = 0; k <= 40; k++) {
    const x = r.pts[i - 1][0] + (r.pts[i][0] - r.pts[i - 1][0]) * k / 40, z = r.pts[i - 1][1] + (r.pts[i][1] - r.pts[i - 1][1]) * k / 40;
    if (i > 1) assert.ok(!(x > SHACK.PORCH.x0 && x < SHACK.x1 && z < SHACK.z1 && z > SHACK.DECK.z0), `in the cabin or on the porch at ${x.toFixed(2)},${z.toFixed(2)}`);
    assert.ok(x > MAP.FIELD.xMin && x < MAP.FIELD.xMax && z > MAP.FIELD.zMin && z < MAP.FIELD.zMax);
    assert.ok(Math.hypot(x - CORNER.x, z - CORNER.z) > 2, 'clear of the fountain');
  }
  const turn = ERRAND.WAY[2];   // the corner by the hat stand, where the footprints start
  assert.ok(Math.abs(turn[0] - (TOYS[1].x + 0.75)) < 0.3 && turn[1] > SHACK.z1);
});
