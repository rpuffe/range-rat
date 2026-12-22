// The Rat Shack: the rules (web/js/shack/rules.js, history.js), the server module (server/venues/shack.mjs), older
// saves, purchase validation and the no-exploit rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Crew } from '../server/crew.mjs';
import { MODULES } from '../server/venues/index.mjs';
import shackMod, { factsOf } from '../server/venues/shack.mjs';
import { SHACK, TOYS, TOY_R } from '../web/js/cabin.js';
import { HOLE } from '../web/js/ratsq/layout.js';
import { ROOM, DOOR, WALL, BOUNDS, AT, SEATS, ITEMS, ITEM_BY_ID, CHOICE, SLOTS, TOGGLES, toRoom, toWorld, eyesOnDoor, inBounds, cleanOwn, cleanPick,
  levelOf, nextIn, buyBlock, pushOut, inDoorway, atInnerDoor, WALL_R, DOOR_HOLD, headingIn, atDoorstep, nearInnerDoor, latchStep, LATCH_STILL, priceOf, crewScale, ownBits, ownFromBits, optionsOf, solidsOf, clampRoom, spotsOf, focusOf, lookOf, lookKey, cleanScore, isOn } from '../web/js/shack/rules.js';
import { MILESTONES, stampHistory, cleanHist, cleanRats, freshRat, addShift, decorOf, shameOf, bookOf, lockerNames, lockerCard, cabinetOf, photosOf, CABINET_SLOTS, dateLine } from '../web/js/shack/history.js';
import { MEMOS, PROMPT, LINES } from '../web/js/shack/words.js';
import { priceScale, SHOP_BY_ID } from '../web/js/sim.js';

const words = s => s.trim().split(/\s+/).length;
function crewWith(save = {}, { names = ['Pat'], modules = [shackMod] } = {}) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('SHCK', { day: 6, cash: 500_000, up: { cabin: 4 }, ...save }, { shiftSecs: 600, seed: 7, now: () => clock.t, modules });
  const rats = names.map(n => { const p = crew.join(n); crew.connect(p); return p; });
  crew.startShift();
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; crew.tick(0.05); } };
  const act = (p, a) => { clock.t += 400; crew.input(p, { a: [{ t: 'shack', ...a }] }); };
  const st = () => crew.mods.state('shack');
  const goIn = p => { p.x = DOOR.OUT.x; p.z = DOOR.OUT.z; act(p, { k: 'in' }); };
  return { crew, rats, clock, run, act, st, goIn };
}

// ---------------------------------------------------------------- the room

test('the room is the cabin footprint scaled about its centre, and the mapping round-trips', () => {
  assert.equal(ROOM.W, 7.2); assert.equal(ROOM.L, 13.92);
  const w = toWorld(-ROOM.W / 2, -ROOM.L / 2);
  assert.ok(Math.abs(w.x - SHACK.x0) < 1e-9 && Math.abs(w.z - SHACK.z0) < 1e-9, 'the room corner is the cabin corner');
  const r = toRoom(62.1, 5.3), back = toWorld(r.x, r.z);
  assert.ok(Math.abs(back.x - 62.1) < 1e-9 && Math.abs(back.z - 5.3) < 1e-9);
});

test('the door is the cabin door from both sides: out on the porch, in just past the wall', () => {
  assert.ok(DOOR.OUT.x < SHACK.x0 && DOOR.OUT.z > SHACK.DOOR.z0 && DOOR.OUT.z < SHACK.DOOR.z1);
  assert.ok(inBounds(DOOR.IN), 'the way in lands inside the held rectangle');
  assert.ok(!inBounds(DOOR.OUT), 'the porch is outside it');
  assert.ok(eyesOnDoor({ x: SHACK.x0 - 1, z: DOOR.OUT.z, yaw: -Math.PI / 2 }), 'facing the door from the porch');
  assert.ok(!eyesOnDoor({ x: SHACK.x0 - 1, z: DOOR.OUT.z, yaw: Math.PI / 2 }), 'not with your back to it');
  assert.ok(!eyesOnDoor({ x: SHACK.x0 - 4, z: DOOR.OUT.z, yaw: -Math.PI / 2 }), 'not from across the plaza');
  assert.ok(!eyesOnDoor({ x: HOLE.x, z: HOLE.z + 0.6, yaw: 0 }), 'the mouse hole is nowhere near the door');
});

test('the furniture leaves a way through, and every spot can be stood at', () => {
  for (const own of [new Set(), new Set(ITEMS.map(i => i.id))]) {
    const solids = solidsOf(own), spots = spotsOf(own);
    assert.equal(new Set(spots.map(s => s.id)).size, spots.length, 'spot ids are unique');
    // A walk on a 0.3 m grid from the door reaches a standing place in reach of every spot.
    const key = (x, z) => `${Math.round(x * 10)},${Math.round(z * 10)}`, seen = new Set(), queue = [];
    const start = clampRoom({ x: WALL.W + 0.9, z: DOOR.z }, solids);
    const free = (x, z) => { const p = clampRoom({ x, z }, solids); return Math.abs(p.x - x) < 1e-6 && Math.abs(p.z - z) < 1e-6; };
    queue.push([Math.round(start.x / 0.3) * 0.3, Math.round(start.z / 0.3) * 0.3]);
    while (queue.length) {
      const [x, z] = queue.pop(), k = key(x, z);
      if (seen.has(k) || !free(x, z)) continue;
      seen.add(k);
      queue.push([x + 0.3, z], [x - 0.3, z], [x, z + 0.3], [x, z - 0.3]);
    }
    const cells = [...seen].map(k => k.split(',').map(v => v / 10));
    for (const sp of spots) assert.ok(cells.some(([x, z]) => Math.hypot(x - sp.x, z - sp.z) <= sp.r), `${sp.id} is reachable`);
    assert.ok(cells.length > 300, 'most of the floor is open');
  }
});

test('focus: the thing you face wins, and nothing behind you does', () => {
  const spots = spotsOf(new Set());
  const fridge = spots.find(s => s.id === 'fridge');
  assert.equal(focusOf({ x: fridge.x, z: fridge.z - 1.1, yaw: Math.PI }, spots)?.id, 'fridge');   // yaw π looks down +z
  assert.notEqual(focusOf({ x: fridge.x, z: fridge.z - 1.1, yaw: 0 }, spots)?.id, 'fridge');
  assert.equal(focusOf({ x: 0, z: -1.5, yaw: 0 }, spots.filter(s => s.kind !== 'site')), null, 'the middle of the floor is nothing');
  assert.equal(SEATS.length, spots.filter(s => s.kind === 'seat').length);
});

test('the walls are solid from outside, and the open doorway is the one way in', () => {
  const mid = { x: (SHACK.x0 + SHACK.x1) / 2, z: (SHACK.z0 + SHACK.z1) / 2 };
  assert.equal(pushOut({ ...mid }, true), true, 'the middle of the cabin is not a place to stand');
  for (const [x, z] of [[SHACK.x0 + 0.1, 6], [SHACK.x1 - 0.1, 4], [61.5, SHACK.z0 + 0.1], [61.5, SHACK.z1 - 0.1], [SHACK.x0 - 0.1, 5]]) {
    const p = { x, z }; assert.equal(pushOut(p, true), true);
    assert.ok(p.x <= SHACK.x0 - WALL_R + 1e-9 || p.x >= SHACK.x1 + WALL_R - 1e-9 || p.z <= SHACK.z0 - WALL_R + 1e-9 || p.z >= SHACK.z1 + WALL_R - 1e-9, `pushed clear from ${x}, ${z}`);
    assert.ok(Math.hypot(p.x - x, p.z - z) < 0.5, 'to the nearest face, not across the building');
  }
  assert.equal(pushOut({ x: SHACK.x0 - 1, z: 4 }), false, 'the porch is free');
  const dz = (SHACK.DOOR.z0 + SHACK.DOOR.z1) / 2, at = { x: SHACK.x0 - 0.1, z: dz };
  assert.equal(pushOut({ ...at }, true), false, 'open: a Rat may walk into the doorway');
  assert.equal(pushOut({ ...at }, false), true, 'shut (the bell, MOW-E): the doorway is wall');
  assert.equal(inDoorway(at), true);
  assert.equal(inDoorway({ x: SHACK.x0 - WALL_R, z: dz }), false, 'sliding along the wall past the door is not walking in');
  assert.equal(inDoorway({ x: SHACK.x0 - 0.1, z: SHACK.DOOR.z1 + 0.2 }), false, 'nor is the wall beside it');
  assert.ok(DOOR.OUT.x < SHACK.x0 - WALL_R && !inDoorway(DOOR.OUT), 'stepping out does not land you back in the doorway');
  for (const t of Object.values(TOYS)) assert.equal(pushOut({ x: t.x, z: t.z }), false, 'every toy stands outside the walls');
  assert.equal(pushOut({ x: HOLE.x, z: HOLE.z + 0.6 }), false, 'so does the spot you kneel at');
  // Inside, walking into the door on the west wall is the way out; the wall beside it is not.
  assert.equal(atInnerDoor({ x: WALL.W + 0.1, z: DOOR.z }), true);
  assert.equal(atInnerDoor({ x: WALL.W + 0.5, z: DOOR.z }), false, 'standing near it is not walking into it');
  assert.equal(atInnerDoor({ x: WALL.W + 0.1, z: DOOR.z + 1.5 }), false);
  assert.ok(toRoom(DOOR.IN.x, DOOR.IN.z).x > WALL.W + 0.5 && DOOR_HOLD > 0.1, 'arriving does not walk you straight back out');
});

test('a held key cannot carry a Rat back and forth through the door: it latches until they stop or step clear', () => {
  const dt = 1 / 60, l = { on: true, t: 0 };
  for (let i = 0; i < 600; i++) assert.equal(latchStep(l, 0.05, false, dt), true, 'ten seconds of walking at it: still shut');
  for (let i = 0; i < 10; i++) latchStep(l, 0, false, dt);
  assert.equal(l.on, true, 'a sixth of a second of standing is not enough');
  latchStep(l, 0.05, false, dt);
  for (let i = 0; i < 20; i++) latchStep(l, 0, false, dt);
  assert.equal(l.on, true, 'and pushing again starts the count over');
  for (let i = 0; i < 5; i++) latchStep(l, 0, false, dt);
  assert.equal(l.on, false, `standing still for ${LATCH_STILL} s opens it`);
  const m = { on: true, t: 0 };
  assert.equal(latchStep(m, 0.05, true, dt), false, 'so does stepping clear, even mid-stride');
  assert.equal(latchStep({ on: false, t: 0 }, 0.05, false, dt), false);
  // Where "clear" is: the porch spot you step out onto is still on the doorstep; a pace to the side is not.
  assert.equal(atDoorstep(DOOR.OUT), true);
  assert.equal(atDoorstep({ x: DOOR.OUT.x, z: SHACK.DOOR.z1 + 0.4 }), false);
  assert.equal(atDoorstep({ x: SHACK.x0 - 2, z: DOOR.OUT.z }), false);
  assert.equal(nearInnerDoor(toRoom(DOOR.IN.x, DOOR.IN.z)), true);
  assert.equal(nearInnerDoor({ x: 0, z: DOOR.z }), false);
});

test('sliding along the wall past the door does not take you in; walking at it does', () => {
  const step = 0.07, R = SHACK.x0 - WALL_R;
  const walk = deg => {   // from the wall face south of the door, heading north along the wall, angled `deg` into it
    const a = deg * Math.PI / 180, p = { x: R, z: SHACK.DOOR.z0 - 0.3 };
    for (let i = 0; i < 40; i++) {
      const dx = Math.sin(a) * step, dz = Math.cos(a) * step, into = headingIn(dx, dz);
      p.x += dx; p.z += dz;
      if (into && inDoorway(p)) return true;
      pushOut(p, true, into);
    }
    return false;
  };
  for (const deg of [0, 5, 15, 30, 44]) assert.equal(walk(deg), false, `${deg} degrees into the wall slides past`);
  const p = { x: R - 0.3, z: (SHACK.DOOR.z0 + SHACK.DOOR.z1) / 2 }; let inAt = -1;
  for (let i = 0; i < 20 && inAt < 0; i++) { p.x += step; if (inDoorway(p)) inAt = i; else pushOut(p, true, headingIn(step, 0)); }
  assert.ok(inAt >= 0, 'straight at the door walks in');
  assert.equal(headingIn(0.05, 0.04), true); assert.equal(headingIn(0.04, 0.05), false);
  assert.equal(headingIn(NaN, NaN), false, 'no last step (just out of a cart): never a walk-in');
  assert.equal(headingIn(0, 0), false, 'standing in the doorway strip is not walking in');
});

// ---------------------------------------------------------------- the catalogue

test('the catalogue: unique ids, one bit each, ladders in order, cosmetic only', () => {
  assert.equal(new Set(ITEMS.map(i => i.id)).size, ITEMS.length);
  assert.ok(ITEMS.length <= 31, 'the snapshot carries ownership as one 32-bit number');
  for (const slot of SLOTS) {
    const rows = ITEMS.filter(i => i.slot === slot);
    if (Object.hasOwn(CHOICE, slot)) { assert.ok(rows.every(i => i.id.startsWith(slot + '.'))); continue; }
    rows.forEach((it, k) => { assert.equal(it.tier, k + 1, it.id); assert.equal(it.id, `${slot}${k + 1}`); if (k) assert.ok(it.cost > rows[k - 1].cost, `${it.id} costs more than the tier before`); });
  }
  for (const it of ITEMS) {
    assert.ok(Number.isInteger(it.cost) && it.cost >= 100, it.id);
    assert.ok(it.cabin >= 1 && it.cabin <= 4, it.id);
    assert.ok(it.name && it.line && words(it.line) <= 9, `${it.id}: a short line`);
    assert.deepEqual(Object.keys(it).filter(k => !['id', 'slot', 'tier', 'cost', 'cabin', 'venue', 'name', 'line'].includes(k)), [], `${it.id} carries no perk`);
  }
  for (const want of ['seat', 'floor', 'wall', 'neon', 'plants', 'arcade', 'fridge', 'toilet', 'tv']) assert.ok(SLOTS.includes(want), want);
  const own = new Set(['tv1', 'floor.wood', 'gold1']);
  assert.deepEqual([...ownFromBits(ownBits(own))].sort(), [...own].sort());
  assert.equal(crewScale(4), priceScale(4), 'a crew pays the shop\'s own crew scale');
});

test('prices sit inside the existing shop: nothing dearer than the dearest upgrade, the cheapest within a Muni day', () => {
  const dearest = Math.max(...Object.values(SHOP_BY_ID).flatMap(r => r.tiers.map(t => t.cost ?? 0)));
  assert.ok(Math.max(...ITEMS.map(i => i.cost)) <= dearest);
  assert.ok(Math.min(...ITEMS.map(i => i.cost)) <= 500);
  const total = ITEMS.reduce((a, i) => a + i.cost, 0);
  assert.ok(total > 300_000, `the whole catalogue is a long-term sink ($${total})`);
});

test('cleanOwn and cleanPick: junk, unknown ids and a skipped tier are dropped', () => {
  assert.deepEqual([...cleanOwn(['tv2', 'nope', 7, null, 'seat1', 'floor.wood'])].sort(), ['floor.wood', 'seat1']);
  assert.deepEqual([...cleanOwn(['tv1', 'tv2'])], ['tv1', 'tv2']);
  assert.deepEqual([...cleanOwn('tv1')], []);
  const own = cleanOwn(['floor.wood']);
  assert.deepEqual(cleanPick({ floor: 'wood', wall: 'gold' }, own), { floor: 'wood', wall: 'plywood' }, 'an unowned wall falls back');
  assert.deepEqual(cleanPick(null, own), { floor: 'concrete', wall: 'plywood' });
  assert.equal(levelOf(cleanOwn(['tv1', 'tv2']), 'tv'), 2);
  assert.equal(nextIn(cleanOwn(['tv1']), 'tv').id, 'tv2');
  assert.equal(nextIn(cleanOwn(['tv1', 'tv2']), 'tv'), null);
  assert.deepEqual(optionsOf('floor'), ['concrete', 'check', 'turf', 'wood', 'marble']);
});

test('buyBlock names the reason: unknown, owned, order, cabin, venue, cash', () => {
  const f = { tier: 4, venue: 5, cash: 1e9, crewSize: 1 };
  assert.equal(buyBlock(new Set(), 'nope', f), 'unknown');
  assert.equal(buyBlock(new Set(), 'constructor', f), 'unknown');
  assert.equal(buyBlock(new Set(['tv1']), 'tv1', f), 'owned');
  assert.equal(buyBlock(new Set(), 'tv2', f), 'order');
  assert.equal(buyBlock(new Set(), 'fridge1', { ...f, tier: 1 }), 'cabin');
  assert.equal(buyBlock(new Set(), 'toilet1', { ...f, venue: 1 }), 'venue');
  assert.equal(buyBlock(new Set(), 'toilet1', { ...f, venue: 0, endless: true }), null, 'endless is past every venue');
  assert.equal(buyBlock(new Set(), 'seat1', { ...f, cash: 899 }), 'cash');
  assert.equal(buyBlock(new Set(), 'seat1', { ...f, cash: 900 }), null);
  assert.equal(buyBlock(new Set(), 'seat1', { ...f, cash: 900, crewSize: 2 }), 'cash', 'a crew of two pays more');
  assert.equal(priceOf(ITEM_BY_ID.seat1, 2), 1260);
});

// ---------------------------------------------------------------- the server module

test('the module is registered once, at the Muni, and passes the seam check', () => {
  assert.equal(MODULES.filter(m => m.id === 'shack').length, 1);
  assert.equal(shackMod.venue, 0);
});

test('older saves: every preset loads, plays a shift and saves with an empty Shack', () => {
  for (const f of readdirSync(new URL('../server/presets/', import.meta.url)).filter(n => n.endsWith('.json'))) {
    const save = JSON.parse(readFileSync(new URL('../server/presets/' + f, import.meta.url), 'utf8')).save;
    assert.equal(save.mods?.shack, undefined, `${f} predates the Shack`);
    const crew = new Crew('OLDS', structuredClone(save), { shiftSecs: 60, seed: 3 });
    const p = crew.join('Pat'); crew.connect(p);
    crew.startShift();
    for (let i = 0; i < 40; i++) crew.tick(0.05);
    const st = crew.mods.state('shack');
    assert.equal(st.own.size, 0, f);
    assert.deepEqual(st.pick, { floor: 'concrete', wall: 'plywood' }, f);
    const out = crew.toSave();
    for (const k of ['day', 'cash', 'venue']) assert.equal(out[k], save[k], `${f}: ${k} is untouched`);
    assert.deepEqual(out.up, crew.up, f);
    assert.deepEqual(out.careerByName, crew.careerByName, `${f}: careerByName keeps its shape`);
    for (const c of Object.values(out.careerByName)) assert.deepEqual(Object.keys(c).sort(), ['banked', 'cash', 'days', 'knockdowns'], f);
    const mine = out.mods?.shack;
    if (mine) {
      assert.deepEqual(Object.keys(mine), ['hist'], `${f}: only the backfilled milestones are added`);
      assert.ok(Object.values(mine.hist).every(d => d === 0), `${f}: what it had already done is stamped day 0`);
    }
  }
});

test('an older Club save is credited with what it already did, undated', () => {
  const save = JSON.parse(readFileSync(new URL('../server/presets/club4.json', import.meta.url), 'utf8')).save;
  const crew = new Crew('OLDC', structuredClone(save), { seed: 3 });
  const hist = crew.toSave().mods.shack.hist;
  assert.equal(hist.shift1, 0); assert.equal(hist.balls1k, 0); assert.equal(hist.promo1, 0); assert.equal(hist.cash100k, 0);
  assert.equal(hist.cash1m, undefined, 'not a millionaire yet');
  assert.equal(dateLine(hist.shift1), 'Before the Shack kept records');
  // ...and what it does next is dated.
  const again = new Crew('OLDC', { ...crew.toSave(), totals: { ...save.totals, cash: 1_200_000 } }, { seed: 3 });
  const p = again.join('Pat'); again.connect(p); again.startShift(); again.endShift?.();
  const h2 = again.mods.state('shack').hist;
  if (h2.cash1m != null) assert.ok(h2.cash1m >= 1, 'a milestone reached after the backfill carries its day');
});

test('a fresh crew saves nothing for the Shack until there is something to keep', () => {
  const { crew } = crewWith({ day: 1, cash: 0, up: {} });
  assert.equal(crew.toSave().mods?.shack, undefined);
  assert.equal(crew.snapshot().mods.shack, undefined, 'no cabin walls: no Shack on the wire');
});

test('the save round-trips: purchases, picks, history and the Rats\' records', () => {
  const { crew, rats: [p], act, st, goIn } = crewWith();
  goIn(p);
  act(p, { k: 'buy', id: 'tv1' }); act(p, { k: 'buy', id: 'floor.wood' }); act(p, { k: 'buy', id: 'wall.cream' });
  act(p, { k: 'pick', slot: 'wall', key: 'plywood' });
  act(p, { k: 'score', g: 'darts', n: 120 });
  const saved = crew.toSave().mods.shack;
  assert.deepEqual(saved.own, ['tv1', 'floor.wood', 'wall.cream']);
  assert.deepEqual(saved.pick, { floor: 'wood', wall: 'plywood' });
  assert.equal(saved.rats.Pat.darts, 120);
  const back = new Crew('SHCK', JSON.parse(JSON.stringify(crew.toSave())), { seed: 7, modules: [shackMod] });
  const st2 = back.mods.state('shack');
  assert.deepEqual([...st2.own], [...st().own]);
  assert.deepEqual(st2.pick, st().pick);
  assert.deepEqual(st2.rats, st().rats);
  assert.deepEqual(back.toSave().mods.shack, saved);
});

test('a tampered save cannot skip a price or wear what it does not own', () => {
  const crew = new Crew('TAMP', { up: { cabin: 4 }, mods: { shack: { own: ['tv2', 'gold1', '__proto__', 42], pick: { floor: 'marble', wall: 7 }, hist: { cash1m: 'yes', shift1: -4, nope: 3 }, rats: { Pat: { darts: 1e99, lost: -5, putt: 'x' }, ['x'.repeat(40)]: {} } } } }, { seed: 1, modules: [shackMod] });
  const st = crew.mods.state('shack');
  assert.deepEqual([...st.own], ['gold1'], 'tv2 without tv1 is dropped; unknown ids are dropped');
  assert.deepEqual(st.pick, { floor: 'concrete', wall: 'plywood' });
  assert.deepEqual(st.hist, {});
  assert.deepEqual(Object.keys(st.rats), ['Pat']);
  assert.equal(st.rats.Pat.lost, 0); assert.equal(st.rats.Pat.putt, 0); assert.ok(st.rats.Pat.darts <= 1e9);
});

test('purchases are validated and paid for on the server', () => {
  const { crew, rats: [p, q], act, st, goIn } = crewWith({ cash: 10_000, up: { cabin: 2 } }, { names: ['Pat', 'Quinn'] });
  const cash0 = crew.cash;
  act(p, { k: 'buy', id: 'tv1' });
  assert.equal(st().own.size, 0, 'not from outside');
  assert.equal(crew.cash, cash0);
  goIn(p);
  assert.ok(st().in.has(p.id));
  act(p, { k: 'buy', id: 'tv1' });
  const price = priceOf(ITEM_BY_ID.tv1, 2);
  assert.equal(price, Math.round(2400 * 1.4), 'two Rats online: the crew price');
  assert.ok(st().own.has('tv1'));
  assert.equal(crew.cash, cash0 - price);
  const ev = crew.flush().ev.filter(e => e.t === 'shack' && e.k === 'buy');
  assert.deepEqual(ev.map(e => [e.id, e.price, e.by]), [['tv1', price, p.id]]);
  const cash1 = crew.cash;
  for (const id of ['tv1', 'tv2', 'seat2', 'toilet1', 'gold1', 'nope', '__proto__', 5, null, 'fridge1']) act(p, { k: 'buy', id });
  // tv1: owned; tv2 and seat2: cabin tier 3 (and seat2 out of order); toilet1, gold1: cabin 4; fridge1: 6,500 × 1.4 > cash.
  assert.deepEqual([...st().own], ['tv1']);
  assert.equal(crew.cash, cash1, 'a refused purchase costs nothing');
  act(p, { k: 'pick', slot: 'floor', key: 'marble' });
  assert.equal(st().pick.floor, 'concrete', 'you cannot lay a floor you have not bought');
  act(p, { k: 'buy', id: 'floor.check' });
  assert.equal(st().pick.floor, 'check', 'a new floor goes straight down');
  act(p, { k: 'pick', slot: 'floor', key: 'concrete' });
  assert.equal(st().pick.floor, 'concrete');
  act(q, { k: 'pick', slot: 'floor', key: 'check' });
  assert.equal(st().pick.floor, 'concrete', 'a Rat outside cannot redecorate');
  assert.equal(crew.snapshot().mods.shack.o, ownBits(st().own));
});

test('the clubhouse never moves the economy: no perk, no pay, no upgrade tier changes', () => {
  const { crew, rats: [p], act, st, goIn } = crewWith({ venue: 5 });
  const up0 = JSON.stringify(crew.up), perks0 = JSON.stringify(crew.perks), value0 = JSON.stringify(crew.valueNow());
  goIn(p);
  const cash0 = crew.cash;
  for (const it of ITEMS) act(p, { k: 'buy', id: it.id });
  assert.equal(st().own.size, ITEMS.length, 'a rich endgame crew can own it all');
  assert.equal(crew.cash, Math.round((cash0 - ITEMS.reduce((a, i) => a + i.cost, 0)) * 100) / 100);
  assert.equal(JSON.stringify(crew.up), up0);
  assert.equal(JSON.stringify(crew.perks), perks0);
  assert.equal(JSON.stringify(crew.valueNow()), value0);
  const cash1 = crew.cash;
  for (const id of TOGGLES) act(p, { k: 'tog', id });
  act(p, { k: 'pulse', id: 'bell' }); act(p, { k: 'sit', n: 0 }); act(p, { k: 'score', g: 'putt', n: 9 }); act(p, { k: 'book' });
  assert.equal(crew.cash, cash1, 'nothing inside pays');
});

// ---------------------------------------------------------------- no exploits

test('you get in only at the door, on foot, mid-shift; you come out onto the porch', () => {
  const { crew, rats: [p], act, st } = crewWith();
  p.x = 0; p.z = 0; act(p, { k: 'in' });
  assert.ok(!st().in.has(p.id), 'not from the tee line');
  assert.equal(p.x, 0);
  p.x = DOOR.OUT.x; p.z = DOOR.OUT.z; p.down = 2; act(p, { k: 'in' });
  assert.ok(!st().in.has(p.id), 'not flat on your back');
  p.down = 0; p.diving = true; act(p, { k: 'in' });
  assert.ok(!st().in.has(p.id), 'not mid-dive');
  p.diving = false; act(p, { k: 'in' });
  assert.ok(st().in.has(p.id));
  assert.deepEqual([p.x, p.z], [DOOR.IN.x, DOOR.IN.z]);
  assert.deepEqual(crew.snapshot().mods.shack.in, { [p.id]: -1 });
  act(p, { k: 'out' });
  assert.ok(!st().in.has(p.id));
  assert.deepEqual([p.x, p.z], [DOOR.OUT.x, DOOR.OUT.z]);
  assert.equal(crew.snapshot().mods.shack.in, undefined);
});

test('no cabin walls, no Shack', () => {
  const { rats: [p], st, goIn } = crewWith({ up: {} });
  goIn(p);
  assert.ok(!st().in.has(p.id));
});

test('inside, the server holds you to the cabin footprint: no claiming to be elsewhere', () => {
  const { crew, rats: [p], clock, st, goIn } = crewWith();
  goIn(p);
  for (let i = 0; i < 80; i++) { clock.t += 50; crew.input(p, { x: 0, z: -80, yaw: 0 }); }   // "I am down the range"
  assert.ok(st().in.has(p.id));
  assert.ok(inBounds(p), `held at ${p.x}, ${p.z}`);
  assert.equal(p.x, BOUNDS.x0);
});

test('a knockdown lands as usual inside, and throws you out the door', () => {
  const { crew, rats: [p], st, goIn } = crewWith();
  goIn(p);
  p.pocket = 12; p.pocketW = 12;
  const before = crew.stats.knockdowns;
  crew.knockDown(p, null);
  assert.ok(p.down > 0, 'floored like anywhere else');
  assert.equal(crew.stats.knockdowns, before + 1);
  assert.equal(p.shift.knockdowns, 1);
  assert.ok(p.pocket < 12, 'the balls spill');
  assert.ok(!st().in.has(p.id), 'and you are out');
  assert.deepEqual([p.x, p.z], [DOOR.OUT.x, DOOR.OUT.z]);
  assert.equal(st().rats.Pat.lost, 12, 'Most Balls Lost counts the spill');
  assert.ok(crew.flush().ev.some(e => e.t === 'shack' && e.k === 'out' && e.why === 'down'));
});

test('a ball in flight still hits a Rat in the Shack (the footprint is real ground)', () => {
  const { crew, rats: [p], run, st, goIn } = crewWith();
  goIn(p);
  crew.addBall({ x: p.x, y: 1.2, z: p.z + 0.4, vx: 0, vy: -1, vz: -9, kind: 'range' });
  run(1);
  assert.ok(p.down > 0 || p.shift.knockdowns > 0 || crew.stats.knockdowns > 0, 'the ball found them');
  assert.ok(!st().in.has(p.id));
});

test('the Shack shuts for MOW-E\'s fight and at the bell, and nobody is left inside', () => {
  const { crew, rats: [p], run, act, st, goIn } = crewWith();
  goIn(p);
  crew.mower = { kind: 'boss', phase: 'warn', x: -40, z: -60, t: 0 };
  shackMod.tick(crew, st());
  assert.ok(!st().in.has(p.id), 'out when the warning sounds');
  assert.deepEqual([p.x, p.z], [DOOR.OUT.x, DOOR.OUT.z]);
  act(p, { k: 'in' });
  assert.ok(!st().in.has(p.id), 'and no way back in while it is live');
  crew.mower = null;
  goIn(p);
  assert.ok(st().in.has(p.id));
  act(p, { k: 'tog', id: 'tv' });
  assert.ok(isOn(st().on, 'tv'));
  shackMod.endShift(crew, st());
  assert.equal(st().in.size, 0);
  assert.equal(st().on, 0, 'the switches reset');
  run(0.1);
});

test('driving, or being moved by the game, lets go of the room', () => {
  const { crew, rats: [p], st, goIn } = crewWith();
  goIn(p);
  p.x = 0; p.z = 0;   // a clock-in spot, a cart seat
  shackMod.tick(crew, st());
  assert.ok(!st().in.has(p.id));
  assert.deepEqual([p.x, p.z], [0, 0], 'left where the game put them');
});

test('actions are rate limited and need you inside', () => {
  const { crew, rats: [p, q], clock, act, st, goIn } = crewWith({}, { names: ['Pat', 'Quinn'] });
  goIn(p);
  crew.flush();
  for (let i = 0; i < 50; i++) { clock.t += 5; crew.input(p, { a: [{ t: 'shack', k: 'pulse', id: 'bell' }] }); }
  const rings = crew.flush().ev.filter(e => e.t === 'shack' && e.k === 'pulse').length;
  assert.ok(rings >= 1 && rings <= 3, `a held bell rings ${rings} times in a quarter second`);
  act(q, { k: 'tog', id: 'tv' }); act(q, { k: 'pulse', id: 'bell' }); act(q, { k: 'sit', n: 1 }); act(q, { k: 'score', g: 'darts', n: 100 });
  assert.equal(st().on, 0);
  assert.equal(st().rats.Quinn, undefined);
  assert.equal(crew.flush().ev.filter(e => e.t === 'shack').length, 0, 'a Rat outside changes nothing');
  // Different kinds of action do not starve each other: a sit and a step outside in the same message both land.
  crew.input(p, { a: [{ t: 'shack', k: 'sit', n: 0 }, { t: 'shack', k: 'score', g: 'putt', n: 2 }, { t: 'shack', k: 'out' }] });
  assert.ok(!st().in.has(p.id), 'the out was not rate-limited away by the sit');
  assert.equal(st().rats.Pat.putt, 2);
  goIn(p); crew.flush();
  act(p, { k: 'pulse', id: 'fireworks' }); act(p, { k: 'tog', id: 'gravity' });
  assert.equal(crew.flush().ev.filter(e => e.t === 'shack').length, 0, 'only the known switches and sounds');
});

test('hostile input: unknown kinds get no clock, a Rat named __proto__ pollutes nothing, the book stays small', () => {
  const { crew, rats: [p, evil], clock, act, st, goIn } = crewWith({ careerByName: Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`R${i}`, { banked: 1, cash: 1, knockdowns: 0, days: i }])) }, { names: ['Pat', 'Evil'] });
  for (let i = 0; i < 200; i++) { clock.t += 5; crew.input(p, { a: Array.from({ length: 8 }, (_, k) => ({ t: 'shack', k: `junk${i}-${k}-${'x'.repeat(500)}` })) }); }
  assert.ok(st().clock.size <= 2, `the clock map holds ${st().clock.size} keys after 1,600 junk kinds`);
  evil.name = '__proto__';   // cleanName no longer lets this in; the module holds up anyway
  goIn(evil);
  assert.ok(st().in.has(evil.id));
  act(evil, { k: 'score', g: 'darts', n: 150 });
  evil.pocket = 9; evil.pocketW = 9; crew.knockDown(evil, null);
  shackMod.endShift(crew, st());
  assert.equal(({}).darts, undefined, 'Object.prototype is untouched');
  assert.equal(({}).lost, undefined);
  assert.deepEqual(Object.keys(st().rats).sort(), ['Pat'], 'no record is kept under that name');
  assert.equal(Object.getPrototypeOf(cleanRats(JSON.parse('{"__proto__":{"darts":5},"Ann":{"darts":3}}'))), Object.prototype);
  crew.phase = 'shift'; p.x = DOOR.OUT.x; p.z = DOOR.OUT.z; crew.flush();
  act(p, { k: 'book' });
  const e = crew.flush().ev.find(x => x.t === 'shack' && x.k === 'book');
  assert.ok(Object.keys(e.book.rats).length <= 12 && JSON.stringify(e).length < 6000, `the book carries ${Object.keys(e.book.rats).length} Rats`);
  assert.ok(Object.hasOwn(e.book.rats, 'Pat') && Object.hasOwn(e.book.rats, 'R299'), 'whoever is here, then the longest-serving');
  p.x = 0; p.z = -50; act(p, { k: 'book' });
  assert.equal(crew.flush().ev.filter(x => x.k === 'book').length, 0, 'not from down the range');
});

test('a slow line during the fade does not lose the room: the porch is clamped in, however long the gap', () => {
  const { crew, rats: [p], clock, st } = crewWith({ up: { cabin: 4, shoes: 3 } });
  p.x = DOOR.OUT.x - 0.9; p.z = DOOR.OUT.z; clock.t += 400;
  crew.input(p, { a: [{ t: 'shack', k: 'in' }] });
  assert.ok(st().in.has(p.id));
  for (const gap of [300, 120, 80, 500]) { clock.t += gap; crew.input(p, { x: DOOR.OUT.x - 0.9, z: DOOR.OUT.z, yaw: 0 }); crew.tick(0.05); }
  assert.ok(st().in.has(p.id), 'still inside');
  assert.ok(inBounds(p));
});

test('seats: one Rat each', () => {
  const { rats: [p, q], act, st, goIn } = crewWith({}, { names: ['Pat', 'Quinn'] });
  goIn(p); goIn(q);
  act(p, { k: 'sit', n: 2 }); act(q, { k: 'sit', n: 2 });
  assert.equal(st().in.get(p.id), 2); assert.equal(st().in.get(q.id), -1, 'taken');
  act(q, { k: 'sit', n: 99 }); act(q, { k: 'sit', n: 1.5 });
  assert.equal(st().in.get(q.id), -1);
  act(p, { k: 'sit', n: -1 }); act(q, { k: 'sit', n: 2 });
  assert.equal(st().in.get(q.id), 2);
});

test('scores: a best only goes up, inside the game\'s range', () => {
  const { rats: [p], act, st, goIn } = crewWith();
  goIn(p);
  act(p, { k: 'score', g: 'darts', n: 80 }); act(p, { k: 'score', g: 'darts', n: 60 });
  assert.equal(st().rats.Pat.darts, 80);
  for (const n of [151, -1, 2.5, '9', NaN]) act(p, { k: 'score', g: 'darts', n });
  act(p, { k: 'score', g: 'cash', n: 5 });
  assert.equal(st().rats.Pat.darts, 80);
  assert.equal(cleanScore('putt', 100), null); assert.equal(cleanScore('putt', 7), 7);
});

test('the book goes to the Rat who asked, with the crew\'s history and the Rats\' records', () => {
  const { crew, rats: [p], act } = crewWith({ careerByName: { Pat: { banked: 600, cash: 12_000, knockdowns: 30, days: 12 }, Old: { banked: 5, cash: 10, knockdowns: 1, days: 1 } }, totals: { deposited: 1500, cash: 20_000, knockdowns: 40 } });
  p.x = DOOR.OUT.x - 6; p.z = DOOR.OUT.z; crew.flush();   // walking up to the cabin: the room is being fetched
  act(p, { k: 'book' });
  const e = crew.flush().ev.find(x => x.t === 'shack' && x.k === 'book');
  assert.equal(e.to, p.id);
  assert.equal(e.book.rats.Pat.banked, 600);
  assert.equal(e.book.rats.Old.days, 1);
  assert.equal(e.book.hist.balls1k, 0);
  assert.ok(JSON.stringify(e).length < 4000, 'small enough for one event');
  assert.equal(JSON.stringify(crew.snapshot().mods.shack).includes('Pat'), false, 'never in the per-tick snapshot');
});

test('the bell folds the shift into each Rat\'s record and dates new milestones', () => {
  const { crew, rats: [p], st } = crewWith({ day: 3, totals: { deposited: 990 } });
  assert.equal(st().hist.balls1k, undefined);
  crew.stats.deposited = 20; p.shift.banked = 20; p.shift.cash = 44.5; p.shift.dived = 3; p.shift.dealt = 2;
  shackMod.endShift(crew, st());
  assert.equal(st().hist.balls1k, 3, 'dated the day it happened');
  assert.equal(st().rats.Pat.dived, 3); assert.equal(st().rats.Pat.dealt, 2);
  assert.equal(st().rats.Pat.bestBanked, 20); assert.equal(st().rats.Pat.bestCash, 44.5);
  assert.equal(factsOf(crew, true).deposited, 1010);
});

// ---------------------------------------------------------------- history

test('milestones: unique, each with a title and a line; the brief\'s list is covered', () => {
  assert.equal(new Set(MILESTONES.map(m => m.id)).size, MILESTONES.length);
  assert.ok(MILESTONES.length <= CABINET_SLOTS - 4, 'room on the shelves for the unwanted awards too');
  const big = { day: 99, venue: 5, endless: true, deposited: 1e6, cash: 1e7, knockdowns: 500, runOver: 99, lostPremium: 1e5, tame: true, encore: true, lostFound: 12, chests: 3, commendations: 5, stars: 9, ballOne: true };
  const hist = {};
  assert.equal(stampHistory(hist, big, 99).length, MILESTONES.length);
  for (const id of ['shift1', 'promo1', 'balls1k', 'cash1m', 'mowe', 'venue2', 'lost1', 'liability']) assert.ok(hist[id] === 99, id);
  assert.deepEqual(stampHistory(hist, big, 120), [], 'a milestone keeps its first day');
  assert.deepEqual(stampHistory({}, {}, 1), []);
  assert.deepEqual(cleanHist({ shift1: 4, nope: 2, mowe: 1.5 }), { shift1: 4 });
  for (const m of MILESTONES) { assert.ok(m.title && words(m.line(big)) <= 9, m.id); }
});

test('the unwanted awards go to the worst Rat, past a floor', () => {
  const rats = { Ann: { ...freshRat(), knockdowns: 12, lost: 300, ranOver: 1 }, Bo: { ...freshRat(), knockdowns: 40, lost: 20, ranOver: 9, dealt: 6 } };
  const s = Object.fromEntries(shameOf(rats).map(x => [x.id, x.name]));
  assert.deepEqual(s, { flat: 'Bo', driver: 'Bo', butter: 'Ann', menace: 'Bo' });
  assert.deepEqual(shameOf({ New: freshRat() }), [], 'a fresh crew has a clean wall');
  const cab = cabinetOf(bookOf({ day: 9, facts: { day: 9, deposited: 1200, knockdowns: 60 }, hist: { shift1: 1, balls1k: 4, liability: 6 }, career: {}, rats, trophies: {} }));
  assert.deepEqual(cab.slice(0, 2).map(c => c.id), ['shift1', 'balls1k']);
  assert.ok(cab.findIndex(c => c.id === 'liability') > 1, 'the shameful ones sit at the end');
  assert.ok(cab.some(c => c.id === 'shame.driver' && /Bo/.test(c.line)));
});

test('lockers: who gets one, and what the card says', () => {
  const rats = { Old: { days: 30 }, Mid: { days: 4 }, Pat: { days: 2 } };
  assert.deepEqual(lockerNames([{ name: 'Pat' }, { name: 'New' }, { name: 'Help', helper: true }], rats, 3), ['Pat', 'New', 'Old']);
  const r = { ...freshRat(), banked: 700, cash: 15_000, knockdowns: 25, days: 12, dived: 30, darts: 120, bestBanked: 90, bestCash: 2100.5 };
  const card = lockerCard('Pat', r, { name: 'Pat', color: '#e0463a', gear: 2, dive: 1 }, { hardhat: 1, mattress: 1 }, { gear: SHOP_BY_ID.gear.tiers.map(t => t.name), dive: ['Mask', 'Scuba tank'] });
  assert.deepEqual(card.kit, ['Range buckets', 'Scuba tank', 'Mattress, taped on']);
  assert.ok(card.feats.includes('700 balls banked') && card.feats.includes('12 shifts worked'));
  assert.ok(card.best.includes('Darts: 120'));
  assert.deepEqual(card.decor, ['star', 'piggy', 'plaster', 'duck', 'calendar', 'dart']);
  assert.deepEqual(decorOf({ ...freshRat(), banked: 0, cash: 0, knockdowns: 0, days: 0 }), []);
  const away = lockerCard('Old', null, null, {}, {});
  assert.equal(away.here, false); assert.deepEqual(away.kit, []);
  assert.deepEqual(addShift(freshRat(), { cash: 10.004, banked: 3, cooked: 2 }).cooked, 2);
  assert.deepEqual(Object.keys(cleanRats({ Pat: { darts: 3 } }).Pat).length, Object.keys(freshRat()).length);
});

test('the photo wall: six frames, the first always hung', () => {
  const ph = photosOf({ hist: { shift1: 0 } });
  assert.equal(ph.length, 6);
  assert.deepEqual(ph.map(p => p.got), [true, true, false, false, false, false]);
});

// ---------------------------------------------------------------- words and neighbours

test('prompts are a few words; memos fit their paper', () => {
  for (const [k, v] of Object.entries(PROMPT)) assert.ok(words(v) <= 4, `${k}: ${v}`);
  for (const m of MEMOS) { assert.ok(m.body.length <= 3 && m.body.every(l => l.length <= 30), m.head); }
  for (const [k, v] of Object.entries(LINES)) for (const l of [].concat(v)) assert.ok(words(l) <= 10, `${k}: ${l}`);
});

test('the Shack leaves its neighbours alone: the toys, the mouse hole and the look key', () => {
  assert.equal(TOY_R, 1.9);
  assert.equal(Object.keys(TOYS).length, 4);
  assert.equal(HOLE.z, SHACK.z1 + 0.1, 'the mouse hole is where it was');
  const L = lookOf({ up: { cabin: 3 } }, { o: ownBits(new Set(['tv1'])), f: 'wood' }, true);
  assert.equal(L.pick.floor, 'concrete', 'a pick the bits do not own is not shown');
  assert.equal(lookKey(L), `${ownBits(new Set(['tv1']))}|concrete|plywood|3|L`);
  assert.ok(AT.HOLE.z > 0, 'the inside of the mouse hole is on the same (north) side');
});
