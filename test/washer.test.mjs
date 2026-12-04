// fb2-washer: the backpack pressure washer, the Y hand item (knife / washer), the washables registry, and the MOW-E wash fight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KNIFE, nextHand, cleanHand, knifeOut, handSpeedMul, knifeReaches, knifeVictim, HAND_LINES } from '../web/js/hand.js';
import { createWashables } from '../web/js/washables.js';
import { BOSS, BOSS_LINES, newBoss, stepBoss, washGunk, gunkSecs, gunkPct, bossBoard, bossSnap, bossAt, bossDue, updateSnap, cleanMowe, powerDown, bossFighting, bossPayout, fightSecs } from '../web/js/mowe.js';
import { PA_LINES } from '../web/js/pa.js';
import { wordCount } from '../web/js/say.js';
import { Crew } from '../server/crew.mjs';

const step = (s, secs, ctx = {}, dt = 0.05) => { const outs = []; for (let i = 0; i < Math.round(secs / dt); i++) outs.push(stepBoss(s, dt, ctx)); return outs; };
const fightOf = (n = 4, o = {}) => { const s = newBoss({ n, ...o }); step(s, BOSS.WARN + 0.01); assert.equal(s.phase, 'hunt'); return s; };

test('hand: Y cycles knife -> washer -> knife only once the crew owns the backpack; the knife out runs faster', () => {
  assert.equal(nextHand('knife', true), 'washer'); assert.equal(nextHand('washer', true), 'knife');
  assert.equal(nextHand('knife', false), 'knife', 'no backpack, no washer to swap to');
  assert.equal(cleanHand('washer', false), 'knife'); assert.equal(cleanHand('junk', true), 'knife');
  assert.ok(knifeOut('knife', true)); assert.ok(!knifeOut('washer', true)); assert.ok(!knifeOut('knife', false), 'before the backpack there is no knife');
  assert.ok(KNIFE.SPEED >= 1.15 && KNIFE.SPEED <= 1.2, 'CS:GO-style: about +15-20 %');
  assert.equal(handSpeedMul('knife', true), KNIFE.SPEED); assert.equal(handSpeedMul('washer', true), 1); assert.equal(handSpeedMul('knife', false), 1);
});

test('hand: the knife reaches only what is in front and close; the nearest crewmate is the victim', () => {
  const a = { x: 0, z: 0, yaw: 0 };   // yaw 0: facing -z
  assert.ok(knifeReaches(a, { x: 0, z: -1.5 })); assert.ok(!knifeReaches(a, { x: 0, z: 1.5 }), 'behind');
  assert.ok(!knifeReaches(a, { x: 0, z: -KNIFE.REACH - 0.1 }), 'too far'); assert.ok(!knifeReaches(a, { x: 1.9, z: 0 }), 'beside is outside the arc');
  assert.equal(knifeVictim(a, [{ id: 'far', x: 0, z: -1.9 }, { id: 'near', x: 0.2, z: -1 }, { id: 'back', x: 0, z: 0.5 }])?.id, 'near');
  assert.equal(knifeVictim(a, [{ id: 'back', x: 0, z: 2 }]), null);
  assert.ok(wordCount(HAND_LINES.pack) <= 8 && wordCount(HAND_LINES.knife) <= 8 && wordCount(HAND_LINES.washer) <= 8);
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
  for (const n of [1, 2, 3, 4, 5, 6]) assert.ok(gunkSecs(n) > 0 && fightSecs(n) > gunkSecs(n), 'the safety cap is longer than the wash');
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
  assert.equal(crew.snapshot().pack, true); assert.equal(crew.snapshot().players[0].hand, 'knife', 'everyone starts with the knife out');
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

test('crew: Y swaps knife <-> washer; the washer sprays only while it is the hand item; no hose limit', () => {
  const { crew, ps, clock, tick } = mk({ venueDay: 2 });
  const p = ps[0]; tick(0.1);
  assert.equal(p.hand, 'knife'); assert.equal(p.wand, false);
  assert.equal(crew.wash(p, 0.5, 'cart'), false, 'knife out: no spray');
  crew.input(p, { a: [{ t: 'hand' }] });
  assert.equal(p.hand, 'washer'); assert.equal(p.wand, true); assert.equal(crew.snapshot().players[0].wand, true);
  Object.assign(p, { x: 0, z: -200 });   // far past the station's 86 m hose
  crew.input(p, { x: 0, z: -200 });
  assert.equal(p.wand, true, 'the backpack has no hose to run out of');
  crew.input(p, { a: [{ t: 'wand' }] }); assert.equal(p.wand, false, 'the old wand toggle is just the hand swap now (no station grab)'); assert.equal(p.hand, 'knife');
  crew.input(p, { a: [{ t: 'wand' }] }); assert.equal(p.wand, true); assert.equal(p.hand, 'washer');
  crew.input(p, { a: [{ t: 'hand' }] }); assert.equal(p.hand, 'knife'); assert.equal(p.wand, false);
  const c = crew.carts[0]; c.mud = 1; Object.assign(p, { x: c.x + 2, z: c.z });
  crew.input(p, { a: [{ t: 'hand' }] }); clock.t += 600;
  assert.equal(crew.wash(p, 0.5, 'cart'), true); assert.ok(c.mud < 1, 'the washer washes the cart');
});

test('crew: the knife knocks a crewmate down exactly like a ball hit (the shared knockDown: pocket spills, hard hat applies); cooldown; never a self-hit', () => {
  const { crew, ps, clock, tick } = mk({ venueDay: 2, up: { cart: 1, hardhat: 1 } }, 2);
  const [a, b] = ps; tick(0.1);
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
  while (bossFighting(m) && n++ < 400) {
    Object.assign(p, { x: m.x + 2, z: m.z }); clock.t += 500;
    crew.wash(p, 0.5, 'mower'); halfEvents += crew.events.filter(e => e.t === 'moweHalf').length; crew.events.length = 0;
    m.immune[p.id] = 1e9;   // this test is about the washing, not the laser
  }
  assert.ok(m.gunk <= 0 && m.phase === 'tamed', 'washed clean in ' + n + ' sprays');
  assert.ok(n * 0.5 * crew.perks.washRate >= g0 - 1 && n * 0.5 < g0 / crew.perks.washRate + 2, 'about gunkSecs of spray');
  assert.equal(halfEvents, 1, 'the half line once');
  assert.ok(p.shift.moweWash > 0); assert.ok(crew.moweSt.tame); assert.ok(crew.moweSt.pack);
});
