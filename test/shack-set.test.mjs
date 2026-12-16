// The Rat Shack's room (web/js/shack/set.js, atlas.js): the Xbox budget, and that it builds for every look.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const { buildSet, lampsOf, cabinetSlot } = await import('../web/js/shack/set.js');
const { ITEMS, ROOM, WALL, AT, CHOICE, optionsOf } = await import('../web/js/shack/rules.js');
const { ATLAS, ATLAS_SIZE, uvOf } = await import('../web/js/shack/atlas.js');
const { MILESTONES, DECOR, CABINET_SLOTS } = await import('../web/js/shack/history.js');

const everything = new Set(ITEMS.map(i => i.id));
const look = (own, low, floor = 'concrete', wall = 'plywood', tier = 4) => ({ own, pick: { floor, wall }, tier, low });
const fullData = () => ({
  cards: Array.from({ length: 6 }, (_, i) => ({ color: '#e0463a', decor: DECOR.map(d => d.id), hat: true })),
  cabinet: Array.from({ length: CABINET_SLOTS }, (_, i) => ({ shape: MILESTONES[i % MILESTONES.length].shape, c: 0xf3b63a })),
  badges: ['spent', 'cooked', 'hosed', 'scrubbed', 'carted', 'picked', 'pings', 'dived', 'buckets', 'dealt'],
});
export const BUDGET = { high: 20_000, low: 10_000, draws: 12 };

test('the room is two static draws, inside the triangle budget, at its emptiest and its fullest', () => {
  for (const low of [false, true]) {
    const bare = buildSet(look(new Set(), low, 'concrete', 'plywood', 1)), full = buildSet(look(everything, low, 'marble', 'gold'), fullData());
    const cap = low ? BUDGET.low : BUDGET.high;
    assert.ok(bare.tris < cap && full.tris < cap, `${low ? 'low' : 'high'}: ${bare.tris} bare, ${full.tris} full (cap ${cap})`);
    assert.ok(bare.tris > 2_000, 'even the bare room is furnished');
    for (const g of [full.solid, full.signs]) {
      assert.ok(g.attributes.color && g.attributes.uv && g.index, 'vertex colours, UVs, an index');
      assert.ok([...g.attributes.color.array].every(v => v >= 0 && v <= 1), 'the bake stays in range');
    }
    assert.ok(full.at.tv && full.at.fridge && full.at.darts && full.at.green && full.at.bell && full.at.tank, 'the moving things have their places');
  }
});

test('Low graphics is a real saving', () => {
  const hi = buildSet(look(everything, false, 'marble', 'gold'), fullData()), lo = buildSet(look(everything, true, 'marble', 'gold'), fullData());
  assert.ok(lo.tris < hi.tris * 0.75, `${lo.tris} vs ${hi.tris}`);
});

test('every floor and wall builds, and everything stays inside the room', () => {
  for (const floor of optionsOf('floor')) for (const wall of optionsOf('wall')) {
    const r = buildSet(look(everything, true, floor, wall), fullData()), P = r.solid.attributes.position;
    let bad = 0;
    for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) > ROOM.W / 2 + 0.01 || Math.abs(P.getZ(i)) > ROOM.L / 2 + 0.01 || P.getY(i) < -0.01 || P.getY(i) > ROOM.H + 0.01) bad++;
    assert.equal(bad, 0, `${floor} / ${wall}: nothing pokes through a wall`);
  }
  assert.deepEqual(Object.keys(CHOICE), ['floor', 'wall']);
});

test('the walls face into the room (a wall seen from inside is not culled)', () => {
  const r = buildSet(look(new Set(), true), {}), P = r.solid.attributes.position, Nn = r.solid.attributes.normal;
  const facing = { W: 0, E: 0, S: 0, N: 0 };
  for (let i = 0; i < P.count; i++) {
    const near = (a, b) => Math.abs(a - b) < 1e-4;
    if (near(P.getX(i), WALL.W) && Nn.getX(i) > 0.9) facing.W++;
    if (near(P.getX(i), WALL.E) && Nn.getX(i) < -0.9) facing.E++;
    if (near(P.getZ(i), WALL.S) && Nn.getZ(i) > 0.9) facing.S++;
    if (near(P.getZ(i), WALL.N) && Nn.getZ(i) < -0.9) facing.N++;
  }
  for (const k of Object.keys(facing)) assert.ok(facing[k] >= 40, `${k} wall: ${facing[k]} inward vertices`);
});

test('the bought lamps change the light; the bare tube is the dimmest', () => {
  const sum = L => lampsOf(L).reduce((a, l) => a + l.i, 0);
  assert.ok(sum(look(new Set(['lights1']), false)) > sum(look(new Set(), false)));
  assert.ok(sum(look(new Set(['lights1', 'lights2']), false)) > sum(look(new Set(['lights1']), false)));
});

test('the atlas: every rectangle on the canvas, none overlapping', () => {
  const rects = Object.entries(ATLAS);
  for (const [k, [x, y, w, h]] of rects) assert.ok(x >= 0 && y >= 0 && x + w <= ATLAS_SIZE && y + h <= ATLAS_SIZE && w > 0 && h > 0, k);
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const [a, [ax, ay, aw, ah]] = rects[i], [b, [bx, by, bw, bh]] = rects[j];
    assert.ok(ax + aw <= bx || bx + bw <= ax || ay + ah <= by || by + bh <= ay, `${a} overlaps ${b}`);
  }
  const uv = uvOf('board');
  assert.ok(uv.u0 < uv.u1 && uv.v0 < uv.v1 && uv.v1 <= 1);
});

test('the cabinet has a place for every milestone and unwanted award', () => {
  const a = cabinetSlot(0), z = cabinetSlot(CABINET_SLOTS - 1);
  assert.ok(a.z >= AT.CABINET.z0 && z.z <= AT.CABINET.z1 && z.y > 0.42 && a.y < AT.CABINET.h);
  assert.equal(z.row, 3);
});

test('the stage and its modules are only ever loaded lazily', () => {
  const view = readFileSync(new URL('../web/js/views/shack.js', import.meta.url), 'utf8');
  assert.match(view, /import\('\.\.\/shack\/stage\.js'\)/, 'a dynamic import');
  for (const m of ['stage', 'set', 'signs', 'atlas']) assert.doesNotMatch(view, new RegExp(`^import .*shack/${m}\\.js`, 'm'), `${m}.js is not a static import of the view`);
  const main = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(main, /shack/, 'main.js does not know the Shack exists');
});
