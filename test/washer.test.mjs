// fb2-washer: the backpack pressure washer, the Y hand slot (fb4-tools: collection / washer / empty hands or the knife), the
// washables registry, and the MOW-E wash fight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KNIFE, HANDS, nextHand, cycleSlots, knifeToggle, handSlots, slotKey, cleanHand, canCollect, knifeOut, handSpeedMul, handShows, handLine, knifeReaches, knifeVictim, HAND_LINES } from '../web/js/hand.js';
import { createWashables } from '../web/js/washables.js';
import { BOSS, BOSS_LINES, newBoss, stepBoss, washGunk, gunkSecs, gunkPct, bossBoard, bossSnap, bossAt, bossDue, updateSnap, cleanMowe, powerDown, bossFighting, bossPayout, fightSecs, FIGHT } from '../web/js/mowe.js';
import { PA_LINES } from '../web/js/pa.js';
import { wordCount } from '../web/js/say.js';
import { MAP } from '../web/js/map.js';
import { Crew } from '../server/crew.mjs';

const step = (s, secs, ctx = {}, dt = 0.05) => { const outs = []; for (let i = 0; i < Math.round(secs / dt); i++) outs.push(stepBoss(s, dt, ctx)); return outs; };
const fightOf = (n = 4, o = {}) => { const s = newBoss({ n, ...o }); step(s, BOSS.WARN + 0.01); assert.equal(s.phase, 'hunt'); return s; };

// fb4-tools (owner, wave 4): "make it three separate things: pressure washer, ball collection, or empty hand / knife."
// This replaces the wave 2 two-slot test (knife <-> washer, the knife free with the backpack).
// fb4 controls (owner-approved): a slot exists only once owned. The washer needs the backpack, empty hands the knife;
// the station's hosed wand is Interact (main.js 'station'), not on the cycle. 1 / 2 / 3 and the wheel pick or step.
// fb4 answers (owner): the knife is off the Y cycle, on its own button (R3 / V, knifeToggle). Y / Q / the wheel swap
// collection <-> the washer only: two slots, one press each. This replaces the three-slot cycle test.
test('hand: Y / Q / the wheel swap collection and the washer; the knife is never on the cycle; number keys pick one', () => {
  assert.deepEqual(HANDS, ['gear', 'washer', 'hands']);
  const cyc = (o, from = 'gear', n = 3, dir = 1) => { const out = []; let h = from; for (let i = 0; i < n; i++) out.push(h = nextHand(h, { ...o, dir })); return out; };
  assert.deepEqual(cyc({ pack: true, knife: true }), ['washer', 'gear', 'washer'], 'knives owned: still just the two');
  assert.deepEqual(cyc({ pack: true, knife: true }, 'gear', 3, -1), ['washer', 'gear', 'washer'], 'the wheel either way: the same two');
  assert.deepEqual(cyc({ pack: true }), ['washer', 'gear', 'washer']);
  assert.deepEqual(cyc({ knife: true }), ['gear', 'gear', 'gear'], 'no backpack: Y has nothing to swap to');
  assert.deepEqual(cyc({}), ['gear', 'gear', 'gear'], 'nothing bought: collection only');
  assert.equal(nextHand('washer', {}), 'gear', 'the hosed wand: Y puts it back');
  assert.equal(nextHand('hands', { pack: true }), 'gear', 'an old save with empty hands and no knife: back to collecting');
  assert.equal(nextHand('hands', { pack: true, knife: true }), 'gear', 'from the knife, Y goes to collecting');
  assert.deepEqual(cycleSlots({ pack: true, knife: true }), ['gear', 'washer']);
});

test('hand: R3 / V pulls the knife out and puts it back where it came from; no knife, nothing', () => {
  const o = { pack: true, knife: true };
  assert.equal(knifeToggle('gear', 'gear', o), 'hands');
  assert.equal(knifeToggle('washer', 'gear', o), 'hands');
  assert.equal(knifeToggle('hands', 'washer', o), 'washer', 'back to the washer it came from');
  assert.equal(knifeToggle('hands', 'gear', o), 'gear', 'back to collecting');
  assert.equal(knifeToggle('hands', 'washer', { knife: true }), 'gear', 'the hosed wand (no backpack) stays at its station');
  assert.equal(knifeToggle('gear', 'gear', { pack: true }), null, 'no knife: the button does nothing');
  assert.equal(knifeToggle('hands', 'gear', {}), null);
});

test('hand: number keys pick an owned slot', () => {
  assert.deepEqual(handSlots({ pack: true }), ['gear', 'washer']);
  assert.equal(slotKey(1, {}), 'gear'); assert.equal(slotKey(2, {}), null, '2 without the backpack does nothing');
  assert.equal(slotKey(2, { pack: true }), 'washer'); assert.equal(slotKey(3, { knife: true }), 'hands'); assert.equal(slotKey(3, { pack: true }), null);
  assert.equal(cleanHand('knife'), 'hands', 'an old packet\'s knife is the empty hand'); assert.equal(cleanHand('junk'), 'gear'); assert.equal(cleanHand(undefined), 'gear', 'collection is the default');
  assert.ok(canCollect('gear')); assert.ok(!canCollect('hands')); assert.ok(!canCollect('washer'));
  assert.ok(knifeOut('hands', true)); assert.ok(!knifeOut('hands', false), 'no Knife upgrade: just empty hands'); assert.ok(!knifeOut('gear', true)); assert.ok(!knifeOut('washer', true));
  assert.ok(KNIFE.SPEEDS[1] >= 1.15 && KNIFE.SPEEDS[1] <= 1.2, 'CS:GO-style: about +15-20 %');   // fb4-knife2: the standard knife (test/knife2.test.mjs: the karambit)
  assert.equal(handSpeedMul('hands', true), KNIFE.SPEEDS[1]); assert.equal(handSpeedMul('hands', false), 1); assert.equal(handSpeedMul('gear', true), 1); assert.equal(handSpeedMul('washer', true), 1);
  assert.deepEqual(['gear', 'washer', 'hands'].map(h => handShows(h, true)), ['gear', 'wand', 'knife']);
  assert.equal(handShows('hands', false), 'none');
  for (const h of HANDS) for (const knife of [false, true]) for (let gear = 0; gear <= 3; gear++) assert.ok(wordCount(handLine(h, { gear, knife })) <= 8, handLine(h, { gear, knife }));
  assert.match(handLine('hands', { knife: true }), /faster/); assert.match(handLine('hands', { knife: false }), /No picking up/);
});

test('hand: the knife reaches only what is in front and close; the nearest crewmate is the victim', () => {
  const a = { x: 0, z: 0, yaw: 0 };   // yaw 0: facing -z
  assert.ok(knifeReaches(a, { x: 0, z: -1.5 })); assert.ok(!knifeReaches(a, { x: 0, z: 1.5 }), 'behind');
  assert.ok(!knifeReaches(a, { x: 0, z: -KNIFE.REACH - 0.1 }), 'too far'); assert.ok(!knifeReaches(a, { x: 1.9, z: 0 }), 'beside is outside the arc');
  assert.equal(knifeVictim(a, [{ id: 'far', x: 0, z: -1.9 }, { id: 'near', x: 0.2, z: -1 }, { id: 'back', x: 0, z: 0.5 }])?.id, 'near');
  assert.equal(knifeVictim(a, [{ id: 'back', x: 0, z: 2 }]), null);
  assert.ok(wordCount(HAND_LINES.pack) <= 8);
});

test('washables: a registry of things the backpack washer can clean (the hook for boots and per-level washables)', () => {
  const reg = createWashables();
  let dirt = 1; const log = [];
  reg.register('boots:1', { at: () => ({ x: 10, z: 10 }), r: 0.5, get: () => dirt, clean: a => (dirt = Math.max(0, dirt - a)), on: e => log.push(e) });
  assert.deepEqual(reg.ids(), ['boots:1']); assert.equal(reg.progress('boots:1'), 0);
  assert.equal(reg.wash('boots:1', 0.2, { x: 0, z: 0 }, { reach: 7 }), null, 'out of reach');
  assert.equal(reg.wash('nope', 0.2, { x: 10, z: 10 }), null);
  const r = reg.wash('boots:1', 0.4, { x: 10, z: 14 }, { reach: 7, by: 'a' });
  assert.ok(r.ok && !r.done && Math.abs(r.after - 0.6) < 1e-9); assert.equal(log.length, 1);
  assert.ok(Math.abs(reg.progress('boots:1') - 0.4) < 1e-9);
  assert.ok(reg.wash('boots:1', 5, { x: 10, z: 10 }, { reach: 7 }).done, 'the last of it'); assert.equal(reg.progress('boots:1'), 1);
  assert.equal(reg.wash('boots:1', 1, { x: 10, z: 10 }).done, false, 'already clean: nothing more to do');
  reg.register('locked', { at: () => ({ x: 0, z: 0 }), get: () => 1, clean: () => 0.5, ok: () => false });
  assert.equal(reg.wash('locked', 1, { x: 0, z: 0 }), null, 'ok() can refuse');
});

test('the fight: you wash MOW-E clean by spraying; the meter is the whole goal and empties with spray-seconds', () => {
  for (const n of [1, 2, 3, 4, 5, 6]) assert.ok(gunkSecs(n) > 0 && fightSecs(n) * n > gunkSecs(n) * 2, 'a crew that sprays half the time is done before the safety cap');
  assert.ok(gunkSecs(4) > gunkSecs(2) && gunkSecs(2) >= gunkSecs(1), 'a bigger crew has more to wash');
  const s = newBoss({ n: 4 });
  assert.equal(washGunk(s, 5), null, 'no washing in the build-up'); assert.equal(s.gunk, 1);
  step(s, BOSS.WARN + 0.01);
  assert.ok(bossFighting(s));
  const need = gunkSecs(4);
  let r = washGunk(s, need * 0.3, 'a');
  assert.ok(Math.abs(s.gunk - 0.7) < 1e-9 && !r.half && !r.phase);
  r = washGunk(s, need * 0.25, 'b'); assert.ok(r.half, 'crossing 50 % says so once'); assert.ok(Math.abs(s.gunk - 0.45) < 1e-9);
  assert.ok(!washGunk(s, need * 0.1, 'a').half);
  assert.equal(s.by.a, need * 0.4); assert.equal(s.by.b, need * 0.25); assert.ok(s.flash > 0, 'the snapshot shows it being sprayed');
  r = washGunk(s, need, 'a');
  assert.equal(r.phase, 'tamed'); assert.equal(s.gunk, 0); assert.equal(s.out, 'happy'); assert.equal(s.shook, false);
  assert.equal(washGunk(s, 1, 'a'), null, 'clean is clean');
});

test('the fight: you cannot fail. Idle, the safety cap or the bell has MOW-E shake the rest off; the win is always the same win', () => {
  const s = fightOf(4);
  const outs = step(s, fightSecs(4) + 1, { rats: [] });
  assert.ok(outs.some(o => o.phase === 'tamed')); assert.equal(s.phase, 'tamed'); assert.equal(s.shook, true);
  const b = fightOf(2); const r = powerDown(b); assert.equal(r.phase, 'tamed'); assert.equal(b.shook, true);
  assert.equal(bossPayout({ eaten: 6, eatenW: 6, n: 4, knocks: 99 }).bounty, BOSS.BOUNTY, 'flattened a lot: still pays (no tidy bonus)');
});

test('the fight: clean, it is happy (spins), then drives home to its shed, a friendly mower', () => {
  const s = fightOf(3); s.x = 20; s.z = -20; washGunk(s, 1e6, 'a');
  assert.equal(s.out, 'happy');
  const early = step(s, BOSS.HAPPY - 0.5); assert.ok(early.every(o => !o.joyEnd) && s.out === 'happy', 'it spins first');
  assert.ok(step(s, 1).some(o => o.joyEnd)); assert.equal(s.out, 'home');
  let home = false; for (const o of step(s, 40)) home ||= o.home;
  assert.ok(home && s.out === 'gone', 'it reaches its shed'); assert.ok(Math.hypot(s.x - BOSS.SHED.x, s.z - BOSS.SHED.z) < 1);
});

test('the Board and the snapshot show the gunk, nothing of the old fight', () => {
  const s = newBoss({ n: 4 });
  assert.equal(bossBoard(s), 'MOW-E · GUNKED UP · 0:15');
  step(s, BOSS.WARN + 0.01);
  assert.equal(bossBoard(s), 'MOW-E · GUNK 100 %'); assert.equal(gunkPct(0.51), 55); assert.equal(gunkPct(0.5), 50); assert.equal(gunkPct(0), 0);
  washGunk(s, gunkSecs(4) * 0.52, 'a'); assert.equal(bossBoard(s), 'MOW-E · GUNK 50 %');
  const sn = bossSnap(s);
  assert.equal(sn.gunk, 0.48); assert.ok(!('vent' in sn) && !('left' in sn) && !('shaved' in sn), 'no clock, no vent');
  s.mode = 'cough'; assert.equal(bossBoard(s), 'MOW-E · GUNK 50 % · COUGHING'); assert.equal(bossBoard(bossSnap(s)), 'MOW-E · GUNK 50 % · COUGHING');
  washGunk(s, 1e6, 'a'); assert.equal(bossBoard(s), 'MOW-E CLEAN');
});

test('every MOW-E line and PA caption is 8 words or fewer, and none of them describe the old fight', () => {
  for (const k of ['wash', 'cough', 'half', 'closer', 'tidy', 'thanks', 'shook', 'stamp', 'stamp2']) assert.ok(wordCount(BOSS_LINES[k]) <= 8, k);
  assert.ok(wordCount(BOSS_LINES.needWasher('Ⓨ')) <= 8); assert.ok(wordCount(BOSS_LINES.coughed(12)) <= 12, 'a feed line, not centre text');
  for (const k of ['rogue', 'rogue2', 'crash', 'clean']) assert.ok(wordCount(PA_LINES[k].caption) <= 8, k);
  assert.ok(!('pond' in PA_LINES), 'it is not retired to the pond any more');
  const all = JSON.stringify([BOSS_LINES.wash, BOSS_LINES.cough, BOSS_LINES.half, BOSS_LINES.thanks, BOSS_LINES.mowed, PA_LINES.rogue, PA_LINES.rogue2, PA_LINES.crash, PA_LINES.clean, BOSS_LINES.eve, BOSS_LINES.regards]);
  assert.ok(!/vent|overheat|survive|plug|tamed|trained on|pond|laser aim|hit the/i.test(all), all);
});

test('timing: Club day 3 the backpack arrives, MOW-E starts PACK_LEAD s in; the crash and the encore keep their times; no update bar on the Club', () => {
  assert.equal(bossAt(420, false, 'club'), BOSS.PACK_LEAD); assert.equal(bossAt(420, false, 'encore'), 420 * BOSS.AT); assert.equal(bossAt(420, true, 'encore'), 420 * BOSS.PROMO_AT);
  const due = { venue: 1, venueDay: 3, st: { tame: false, lost: 0, encore: false }, shiftSecs: 420 };
  assert.ok(!bossDue({ ...due, shiftT: BOSS.PACK_LEAD - 0.1 })); assert.ok(bossDue({ ...due, shiftT: BOSS.PACK_LEAD }));
  assert.equal(updateSnap('club', 1, 420, false), null, 'no bar on the Club morning'); assert.equal(updateSnap('encore', 1, 420, false), null);
  assert.ok(updateSnap('encore', 1, 420, true)?.crash, 'the crash keeps its arrival bar');
});

test('saves: pack is kept, and a crew that is past MOW-E always has the backpack', () => {
  assert.deepEqual(cleanMowe({}), { tame: false, encore: false });   // recs #6: no loss count
  assert.equal(cleanMowe({ pack: true }).pack, true); assert.equal(cleanMowe({ tame: true }).pack, true); assert.equal(cleanMowe({ encore: true }).pack, true);
  assert.equal(cleanMowe({ pack: 'yes' }).pack, undefined);
});

// ---- in a crew ---------------------------------------------------------------------------------------------------------
const mk = (o = {}, n = 1) => {
  const clock = { t: 1e6 };
  const crew = new Crew('WASH', { venue: 1, day: 7, venueDay: 2, up: { cart: 1, wand: 1 }, ...o }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const ps = []; for (let i = 0; i < n; i++) { const p = crew.join('R' + i); crew.connect(p); ps.push(p); }
  crew.startShift(); for (const m of crew.mats) m.next = 1e9;   // no customers
  return { crew, ps, clock, tick: (secs, dt = 0.05) => { for (let i = 0; i < Math.round(secs / dt); i++) { clock.t += dt * 1000; crew.tick(dt); } } };
};

test('crew: Club day 3 hands out the backpack at once (crew-wide, saved, an event), then MOW-E goes wild', () => {
  const { crew, ps, tick } = mk({ venueDay: 2 });   // startShift is day 3
  assert.equal(crew.bossToday(), 'club'); assert.ok(!crew.pack, 'not yet');
  tick(0.1);
  assert.ok(crew.pack); assert.ok(crew.events.some(e => e.t === 'pack'));
  assert.equal(crew.snapshot().pack, true); assert.equal(crew.snapshot().players[0].hand, 'gear', 'fb4-tools: the backpack changes nobody\'s slot (collection is the default)');
  assert.equal(crew.toSave().mowe.pack, true);
  assert.ok(!crew.mower, 'MOW-E waits PACK_LEAD s');
  tick(BOSS.PACK_LEAD);
  assert.equal(crew.mower?.kind, 'boss'); assert.ok(crew.events.some(e => e.t === 'pa' && e.id === 'rogue'));
  assert.ok(ps.length === 1);
});

test('crew: the day before and a crew that already beat MOW-E: no new backpack event; a late venue has it', () => {
  const a = mk({ venueDay: 1 }); a.tick(0.1); assert.ok(!a.crew.pack, 'Club day 2: not yet');
  const b = mk({ venue: 2, venueDay: 3 }); assert.ok(b.crew.pack, 'Tiered always has it');
  const c = mk({ mowe: { tame: true } }); c.tick(0.1); assert.ok(c.crew.pack);
});

test('crew: Y swaps collection <-> washer (the knife is its own button); the washer sprays only while it is in hand; no hose limit', () => {
  const { crew, ps, clock, tick } = mk({ venueDay: 2, up: { cart: 1, wand: 1, knife: 1 } });   // fb4 answers: knives owned, still off the Y cycle
  const p = ps[0]; tick(0.1);
  assert.equal(p.hand, 'gear'); assert.equal(p.wand, false);
  assert.equal(crew.wash(p, 0.5, 'cart'), false, 'collecting: no spray');
  crew.input(p, { a: [{ t: 'hand' }] });
  assert.equal(p.hand, 'washer'); assert.equal(p.wand, true); assert.equal(crew.snapshot().players[0].wand, true);
  Object.assign(p, { x: 0, z: -200 });   // far past the station's 86 m hose
  crew.input(p, { x: 0, z: -200 });
  assert.equal(p.wand, true, 'the backpack has no hose to run out of');
  crew.input(p, { a: [{ t: 'wand' }] }); assert.equal(p.wand, false, 'the old wand toggle is just the hand cycle now'); assert.equal(p.hand, 'gear');
  crew.input(p, { a: [{ t: 'wand' }] }); assert.equal(p.hand, 'washer');
  crew.input(p, { a: [{ t: 'hand' }] }); assert.equal(p.wand, false); assert.equal(p.hand, 'gear');
  crew.input(p, { a: [{ t: 'hand' }] }); assert.equal(p.hand, 'washer', 'one press each way'); assert.equal(p.wand, true);
  const c = crew.carts[0]; c.mud = 1; Object.assign(p, { x: c.x + 2, z: c.z });
  clock.t += 600;
  assert.equal(crew.wash(p, 0.5, 'cart'), true); assert.ok(c.mud < 1, 'the washer washes the cart');
  // fb4 controls: a slot by name (1 / 2 / 3, and R3 / V's knife); only an owned one. (fb4 answers: these lines had been
  // swallowed into a comment, so they never ran.)
  crew.input(p, { a: [{ t: 'hand', to: 'hands' }] }); assert.equal(p.hand, 'hands', 'the knife out');
  crew.input(p, { a: [{ t: 'hand', to: 'washer' }] }); assert.equal(p.hand, 'washer', 'and back to the washer it came from');
  crew.input(p, { a: [{ t: 'hand', to: 'hands' }] }); crew.input(p, { a: [{ t: 'hand' }] }); assert.equal(p.hand, 'gear', 'Y from the knife: collecting');
  p.one = true; crew.input(p, { a: [{ t: 'hand', to: 'hands' }] }); assert.equal(p.hand, 'gear', 'carrying a giant: both paws on the ball, no knife'); p.one = false;
  crew.perks.knife = false; crew.input(p, { a: [{ t: 'hand', to: 'hands' }] }); assert.equal(p.hand, 'gear', 'no knife: no knife slot');
  crew.input(p, { a: [{ t: 'hand', dir: -1 }] }); assert.equal(p.hand, 'washer', 'the wheel steps back');
});

test('crew: the knife knocks a crewmate down exactly like a ball hit (the shared knockDown: pocket spills, hard hat applies); cooldown; never a self-hit', () => {
  const { crew, ps, clock, tick } = mk({ venueDay: 2, up: { cart: 1, hardhat: 1, knife: 1 } }, 2);
  const [a, b] = ps; tick(0.1);
  assert.equal(crew.knifeSwing(a), false, 'collecting: no knife in hand'); a.hand = 'hands';
  Object.assign(a, { x: 10, z: 10, yaw: 0 }); Object.assign(b, { x: 10, z: 9, yaw: 0 });   // b is 1 m in front of a
  b.pocket = 5; b.pocketW = 5;
  const calls = []; const real = crew.knockDown.bind(crew); crew.knockDown = (p, by) => { calls.push([p.id, by]); return real(p, by); };
  assert.equal(crew.knifeSwing(a), true);
  assert.deepEqual(calls, [[b.id, 'knife']], 'one call into the shared function');
  assert.ok(b.down > 0, 'down'); assert.equal(b.pocket, 3, 'a hard hat: the shared rule keeps half of 5 (the 2 lost went flying)'); assert.ok(a.shift.dealt >= 1);
  assert.ok(crew.events.some(e => e.t === 'knife' && e.by === a.id && e.id === b.id));
  assert.equal(crew.knifeSwing(a), false, 'on cooldown');
  clock.t += KNIFE.CD * 1000 + 50; b.down = 0;
  assert.equal(crew.knifeSwing(a), true); assert.equal(calls.length, 2, 'a second swing, a second hit');
  clock.t += 1000; b.down = 0; Object.assign(b, { x: 10, z: 11 });   // behind a
  assert.equal(crew.knifeSwing(a), true); assert.equal(calls.length, 2, 'behind you: a swing in the air');
  a.hand = 'washer'; clock.t += 1000; assert.equal(crew.knifeSwing(a), false, 'only with the knife out');
});

// fb4-tools: fb3-rev suspected the knife ignored the no-knock window a ball hit respects (lookUntil: the Deck Cam after a
// customer falls off the deck, the MOW-E fight, the win's fountain). Confirmed red before the fix: the knife knocked b down.
test('crew: the knife respects the no-knock window exactly as a golf ball does', () => {
  const { crew, ps, clock, tick } = mk({ venueDay: 1, up: { cart: 1, knife: 1 } }, 2);
  const [a, b] = ps; tick(0.1); a.hand = 'hands';
  Object.assign(a, { x: 10, z: 10, yaw: 0 }); Object.assign(b, { x: 10, z: 9, yaw: 0 });
  crew.lookUntil = crew.custT + 4;   // what a deck fall sets (server/venues/deck.mjs)
  assert.equal(crew.knifeSwing(a), true, 'the swing still happens');
  assert.ok(!(b.down > 0), 'inside the window: a whiff'); assert.ok(crew.events.some(e => e.t === 'knife' && e.by === a.id && !e.id));
  tick(4.2); clock.t += 1000;
  assert.ok(crew.custT >= crew.lookUntil, 'the window is over');
  assert.equal(crew.knifeSwing(a), true); assert.ok(b.down > 0, 'after it: a knockdown');
});

test('crew: only the collection slot picks a ball up; the Knife upgrade is a crew-wide Muni buy', () => {
  const { crew, ps, tick } = mk({ venue: 0, day: 3, venueDay: 0, up: {} }, 2);
  const [a, b] = ps; tick(0.1);
  const ball = id => { crew.balls.set(id, { id, x: a.x + 0.5, z: a.z, y: 0, vx: 0, vy: 0, vz: 0, rest: true, kind: 'range' }); return id; };
  a.hand = 'hands'; assert.equal(crew.pickup(a, ball(9001)), false, 'empty hands: no pick-up');
  a.hand = 'washer'; assert.equal(crew.pickup(a, 9001), false, 'washer: no pick-up');
  a.hand = 'gear'; assert.equal(crew.pickup(a, 9001), true, 'collecting: picked up');
  crew.cash = 1e6; crew.input(a, { a: [{ t: 'buy', id: 'knife' }] });
  assert.equal(crew.up.knife, 1); assert.ok(crew.perks.knife, 'crew-wide'); assert.ok(!crew.pack, 'no backpack needed');
  b.hand = 'hands'; Object.assign(b, { x: 10, z: 10, yaw: 0 }); Object.assign(a, { x: 10, z: 9 });
  assert.equal(crew.knifeSwing(b), true); assert.ok(a.down > 0, 'a mate who never bought it has a knife too');
});

test('crew: spraying MOW-E washes it; the half line, the clean win, and the night award; a Rat out of reach does nothing', () => {
  const { crew, ps, clock, tick } = mk({ venueDay: 2 });
  const p = ps[0]; tick(BOSS.PACK_LEAD + BOSS.WARN + 0.5);
  const m = crew.mower; assert.ok(bossFighting(m));
  crew.input(p, { a: [{ t: 'hand' }] });
  Object.assign(p, { x: m.x + 30, z: m.z });   // far
  clock.t += 600; assert.equal(crew.wash(p, 0.5, 'mower'), false, 'out of reach');
  assert.equal(m.gunk, 1);
  const g0 = gunkSecs(1);
  let halfEvents = 0, n = 0;
  m.room = 1e9;
  while (bossFighting(m) && n++ < 400) {
    Object.assign(p, { x: m.x + 2, z: m.z }); clock.t += 500;
    crew.wash(p, 0.5, 'mower'); halfEvents += crew.events.filter(e => e.t === 'moweHalf').length; crew.events.length = 0;
    m.immune[p.id] = 1e9; m.room = 1e9;   // this test is about the washing, not the laser or the fight's pace (FIGHT.MIN_SECS)
  }
  assert.ok(m.gunk <= 0 && m.phase === 'tamed', 'washed clean in ' + n + ' sprays');
  assert.ok(n * 0.5 * crew.perks.washRate >= g0 - 1 && n * 0.5 < g0 / crew.perks.washRate + 2, 'about gunkSecs of spray');
  assert.equal(halfEvents, 1, 'the half line once');
  assert.ok(p.shift.moweWash > 0); assert.ok(crew.moweSt.tame); assert.ok(crew.moweSt.pack);
});

test('MOW-E locks the marked route and the charge stops at its advertised endpoint', () => {
  for (const n of [1,4]) for (const encore of [false,true]) {
    const s = newBoss({n,encore});
    Object.assign(s,{phase:'hunt',mode:'intro',burst:false,mt:2,x:52,z:-18,yaw:Math.PI/2,gunk:.2,ft:65,stage:3});
    const prey = {id:1,x:63,z:-18};
    const tick = () => stepBoss(s,.05,{rats:[prey]});
    tick();
    while (!s.locked && s.mode === 'rev') assert.deepEqual(tick().knocked,[]);
    const {lane,yaw} = bossSnap(s);
    assert.equal(lane.locked,true);
    assert.ok(s.revT-s.mt >= BOSS.REV_LOCK-.051);
    assert.ok(Math.abs(lane.length-4)<.01);
    prey.z -= 8;
    for (let charged = false; (s.mode === 'rev' && !charged) || s.mode === 'charge'; ) {   // this one charge (stage 3 goes straight into another)
      charged ||= s.mode === 'charge';
      assert.deepEqual(tick().knocked,[]);
      assert.equal(s.yaw,yaw);
    }
    assert.ok(Math.abs(s.x-BOSS.BOX.x1)<.001);
    assert.ok(Math.abs(s.z+18)<.001);
  }
});

test('the last quarter accelerates new attacks without stealing the warning already in progress', () => {
  const windup = (gunk,stage) => {   // the last third is stage 3: enraged
    const s = newBoss({n:2});
    Object.assign(s,{phase:'hunt',mode:'intro',burst:false,mt:2,x:0,z:-20,yaw:0,gunk,stage});
    stepBoss(s,.05,{rats:[{id:1,x:0,z:-27}]});
    return s;
  };
  const a = windup(.34,2), b = windup(.33,3);
  assert.equal(bossSnap(a).enraged,false);
  assert.equal(bossSnap(b).enraged,true);
  assert.ok(b.cspeed > a.cspeed && b.revT < a.revT);
  const {revT,cspeed} = a;
  washGunk(a,1);
  stepBoss(a,.05,{rats:[{id:1,x:0,z:-27}]});
  assert.ok(bossSnap(a).enraged);
  assert.equal(a.mode,'rev');
  assert.equal(a.revT,revT);
  assert.equal(a.cspeed,cspeed);
  const aimTime = s => {
    Object.assign(s,{mode:'charge',cd:0,run:0,mt:0,roarDue:false,step:FIGHT.SCRIPT[s.stage-1].indexOf('laser')});
    stepBoss(s,.05);
    return s.aimT;
  };
  assert.ok(aimTime(b) < aimTime(windup(1,1)));
  assert.ok(b.aimT > BOSS.AIM_LOCK);
});

test('both attacks launch an unprotected Rat, landing before recovery with no repeated hit', () => {
  for (const mode of ['charge','fire']) {
    const {crew,ps:[p],tick} = mk();
    const s = crew.mower = newBoss({n:1});
    Object.assign(s,{phase:'hunt',mode,x:10,z:-20,yaw:0,cd:9,cspeed:8,
      laser:{st:1,yaws:[0],lock:true}});
    p.x=10; p.z=-21.1;
    crew.stepBossFight(.05);
    const mine = () => crew.snapshot().players.find(r=>r.id===p.id);
    assert.equal(mine().launch.z,-21.1);
    assert.ok(Math.abs(Math.hypot(mine().x-10,mine().z+21.1)-5)<.01);
    if (mode === 'charge') assert.ok(Math.abs(mine().x-10)>3);
    else assert.equal(mine().z,-26.1);
    const dizzy = mine().dizzy;
    assert.ok(dizzy > 0 && p.down > BOSS.FLIGHT);
    tick(.8);
    assert.equal(s.knocks,1);
    assert.equal(mine().dizzy,dizzy);
    tick(1.8);
    assert.equal(mine().down,0);
    assert.equal(mine().launch,undefined);
    assert.ok(mine().dizzy > 0 && mine().dizzy < dizzy);
  }
});

test('MOW-E respects a mattress save and stops a launch at the field boundary', () => {
  const {crew,ps:[p]} = mk({up:{hardhat:1,mattress:1}});
  const s = crew.mower = newBoss({n:1});
  Object.assign(s,{phase:'hunt',mode:'fire',x:10,z:-20,yaw:0,laser:{st:1,yaws:[0],lock:true}});
  p.x=10; p.z=-23;
  crew.stepBossFight(.05);
  assert.equal(s.knocks,1);
  assert.equal(p.z,-23);
  assert.ok(!p.down && !p.launch && !p.dizzy);
  const edge = MAP.FIELD.xMax;
  p.x=edge-.5;
  s.x=60; s.z=p.z;
  crew.mowerLaunch(p,s);
  assert.equal(p.x,edge);
});

test('the opening windup starts inside the arena and an enraged hit travels six metres', () => {
  const m = fightOf(1);
  for (let i=0; i<400 && m.mode==='intro'; i++) stepBoss(m,.05);
  assert.equal(m.mode,'rev');
  assert.ok(m.x >= BOSS.BOX.x0 && m.x <= BOSS.BOX.x1);
  const {crew,ps:[p]} = mk();
  Object.assign(m,{mode:'fire',x:10,z:-20,yaw:0,gunk:.2,laser:{st:1,yaws:[0],lock:true}});
  crew.mower = m;
  p.x=10; p.z=-22;
  crew.stepBossFight(.05);
  assert.equal(p.z,-28);
});
