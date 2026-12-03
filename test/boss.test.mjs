// Council round 11 #1 (builder 1): MOW-E Goes Rogue (the boss), the tame pet, MOW-E 2.0 (design/council-round11.md §2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fightSecs, ventShave, ventHit, ventOpen, powerDown, nextTarget, beamCount, beamOffsets, laserYaws, inBeam, tidy } from '../web/js/mowe.js';
import { BOSS, TAME, BOSS_LINES, crewHP, huntSpeed, bossDay, bossDue, newBoss, stepBoss, behind, ringOf, inRing,
  bossPayout, bossBoard, bossSnap, bossLive, richest, tameDue, newTame, stepTame, tameBoard, moweSnap, moweBoard, cleanMowe, eatable, MOWER,
  meterSecs, coolLeft, updateSnap, updateBoard, WHISTLE, atPost, whistleOpen, tameRun,
  whistleStrip, inStrip, canBlow, newWhistlePass, bossAt, isCrash, bossOwnsScreen, bossSettled, mowedLine, rematchNext, promoNear, lostLine, stampText, moweRow, moweEve, sidestep, scoreBoard, BURST_MULT } from '../web/js/mowe.js';
import { MAP } from '../web/js/map.js';
import { WASH } from '../web/js/sim.js';
import { PA_LINES } from '../web/js/pa.js';
import { wordCount, SAY } from '../web/js/say.js';
import { todayFor } from '../web/js/today.js';
import { bossSlip } from '../web/js/garyvisit.js';
import { AWARDS, NIGHT_KEYS, awardsFor } from '../web/js/awards.js';
import { moweEngineParams, bossTempo, MOWE_ENGINE } from '../web/js/sfx.js';
import { Crew } from '../server/crew.mjs';
import { midDue } from '../web/js/story.js';   // round 13 #3c

const step = (s, secs, ctx = {}, dt = 0.05) => { const outs = []; for (let i = 0; i < Math.round(secs / dt); i++) outs.push(stepBoss(s, dt, ctx)); return outs; };
const fight = (n = 4, o = {}) => { const s = newBoss({ n, ...o }); step(s, BOSS.WARN + 0.01); assert.equal(s.phase, 'hunt'); return s; };
// A Rat standing straight behind it at d m.
const rear = (s, d = 4, id = 'r') => ({ id, x: s.x + Math.sin(s.yaw) * d, z: s.z + Math.cos(s.yaw) * d });
const front = (s, d = 4, id = 'f') => ({ id, x: s.x - Math.sin(s.yaw) * d, z: s.z - Math.cos(s.yaw) * d });

test('when: Club day 3 at 30 %, the rematch, the encore on Stadium day >= 2; never endless or Promotion Day', () => {
  const st = { tame: false, lost: 0, encore: false };
  assert.equal(bossDay({ venue: 1, venueDay: 3, st }), 'club');
  assert.equal(bossDay({ venue: 1, venueDay: 2, st }), null, 'Club day 2: not yet');
  assert.equal(bossDay({ venue: 1, venueDay: 4, st: { ...st, lost: 1 } }), 'club', 'the rematch');
  assert.equal(bossDay({ venue: 1, venueDay: 5, st: { ...st, lost: 2 } }), null, 'two losses: tamed anyway');
  assert.equal(bossDay({ venue: 1, venueDay: 4, st: { ...st, tame: true } }), null);
  assert.equal(bossDay({ venue: 1, venueDay: 3, st, promo: true }), null, 'Promotion Day moves it');
  assert.equal(bossDay({ venue: 1, venueDay: 3, st, endless: true }), null);
  assert.equal(bossDay({ venue: 3, venueDay: 1, st: { tame: true } }), null, 'the Stadium reveal morning: no');
  assert.equal(bossDay({ venue: 3, venueDay: 2, st: { tame: true } }), 'encore');
  assert.equal(bossDay({ venue: 3, venueDay: 3, st: { tame: true, encore: true } }), null, 'one encore');
  assert.equal(bossDay({ venue: 2, venueDay: 4, st }), null);
  const due = { venue: 1, venueDay: 3, st, shiftSecs: 420 };
  assert.ok(!bossDue({ ...due, shiftT: 125.9 })); assert.ok(bossDue({ ...due, shiftT: 126 }));
  assert.ok(!bossDue({ ...due, shiftT: 200, mower: {} }), 'once a shift');
});

test('no Gary, no Today on a boss morning (the boss owns its day)', () => {
  assert.equal(bossSlip(7, 7, true), 8); assert.equal(bossSlip(7, 7, false), 7); assert.equal(bossSlip(9, 7, true), 9);
  const base = { key: 1, day: 9, venue: 1 };
  assert.ok(todayFor(base), 'a plain day deals one');
  assert.equal(todayFor({ ...base, boss: true }), null);
});

test('the build-up: 15 s in the shed, the Board counts down, the near lanes are inside the hose', () => {
  const s = newBoss({ n: 4 });
  assert.equal(s.phase, 'warn');
  assert.equal(bossBoard(s), 'MOW-E · ROGUE · 0:15');
  step(s, 5);
  assert.equal(bossBoard(s), 'MOW-E · ROGUE · 0:10');
  assert.deepEqual([s.x, s.z], [BOSS.SHED.x, BOSS.SHED.z], 'it waits in the shed');
  for (const z of BOSS.LANES) for (const x of [BOSS.X0, BOSS.X1]) assert.ok(Math.hypot(x - WASH.STATION.x, z - WASH.STATION.z) < WASH.HOSE, `(${x}, ${z}) in hose`);
  assert.deepEqual(BOSS.SHED, MAP.MOWER_SHED); assert.deepEqual(BOSS.POND, { x: MAP.POND.x, z: MAP.POND.z, r: MAP.POND.r });
  assert.ok(Math.hypot(BOSS.BOX.x0 - WASH.STATION.x, BOSS.BOX.z0 - WASH.STATION.z) < WASH.HOSE, 'the arena\'s far corner');
  assert.ok(BOSS.BOX.z0 > MAP.POND.z + MAP.POND.r, 'the arena stops short of the pond');
  const out = step(s, 10.05).find(o => o.phase);
  assert.equal(out?.phase, 'hunt');
});

test('round 12 #5b: the catcher bursts at the ring (MOW-E balls ×2 within 8 m, gold within 6 m), nobody is flattened, the bell banks leftovers ×1', () => {
  const clock = { t: 1e6 };
  const crew = new Crew('BOSS', { venue: 1, day: 7, venueDay: 2, up: { cart: 1, wand: 1 } }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p);
  crew.startShift();
  for (const m of crew.mats) m.next = 1e9;   // no customers
  crew.shiftT = 126; crew.tick(0.05);
  const m = crew.mower;
  m.phase = 'hunt'; m.mode = 'vent'; m.ventT = 99; m.x = 10; m.z = -30; m.eaten = 12; m.eatenW = 15; m.ft = m.cap - 0.1;   // fb-mowe: the clock runs out
  const ring = ringOf(m); Object.assign(p, { x: ring.x, z: ring.z });
  let tamedAt = null, pondAt = null;
  for (let i = 0; i < 15 * 20; i++) {
    clock.t += 50; crew.tick(0.05);
    for (const e of crew.events) { if (e.t === 'mower' && e.phase === 'tamed') tamedAt = crew.shiftT; if (e.t === 'mower' && e.phase === 'pond') pondAt = crew.shiftT; }
    crew.events = [];
  }
  assert.ok(tamedAt != null && pondAt != null && pondAt - tamedAt <= 10, `the pond PA on the splash (${(pondAt - tamedAt).toFixed(1)} s)`);
  const at = m.burstAt;
  const drag = Math.hypot(at.x - ring.x, at.z - ring.z);
  assert.ok(drag < 0.5, `it bursts where it powered down (${drag.toFixed(1)} m)`);
  const mowe = [...crew.balls.values()].filter(b => b.mowe), gold = [...crew.balls.values()].filter(b => b.kind === 'gold');
  assert.equal(mowe.length, 12); assert.ok(mowe.every(b => b.rest), 'they come to rest');
  for (const b of mowe) assert.ok(Math.hypot(b.x - at.x, b.z - at.z) <= BOSS.FOUNT_R, `a MOW-E ball within 8 m (${Math.hypot(b.x - at.x, b.z - at.z).toFixed(1)})`);
  assert.ok(Math.abs(mowe[0].mul - BOSS.PAYX * 15 / 12) < 1e-9, '×2 of what it ate, on average');
  assert.equal(gold.length, 1); for (const b of gold) assert.ok(Math.hypot(b.x - at.x, b.z - at.z) <= BOSS.GOLD_R, 'gold within 6 m');
  assert.equal(p.down > 0, false, 'the fountain never flattened the Rat in the ring');
  // the bell: leftovers bank ×1 and are not "left out there"
  const cash = crew.cash;
  crew.endShift();
  assert.ok(crew.cash > cash); assert.equal([...crew.balls.values()].filter(b => b.mowe).length, 0);
});

test('a win pays the bounty and a commendation; the (dormant) loss path still loses the catcher; two losses tame him', () => {
  assert.deepEqual(bossPayout({ eaten: 30, eatenW: 33, n: 4, knocks: 0 }), { n: 45, w: 49.5, gold: 4, bounty: BOSS.BOUNTY * BOSS.TIDY, tidy: true }, 'round 13 #3d: ×1.5; a tidy crew earns the bounty ×1.5');
  assert.deepEqual(bossPayout({ eaten: 30, eatenW: 33, n: 4, knocks: 9 }), { n: 45, w: 49.5, gold: 4, bounty: BOSS.BOUNTY, tidy: false }, 'a crew that was flattened a lot still wins, just without the tidy bonus');
  assert.equal(bossPayout({ eaten: 0, eatenW: 0, n: 9 }).gold, BOSS.GOLD);
  const clock = { t: 1e6 };
  const crew = new Crew('BOSS', { venue: 1, day: 7, venueDay: 2, up: { cart: 1, wand: 1 } }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p);
  crew.startShift();
  assert.equal(crew.bossToday(), 'club');
  crew.shiftT = 126; crew.tick(0.05);
  assert.equal(crew.mower?.kind, 'boss');
  assert.ok(crew.events.some(e => e.t === 'pa' && e.id === 'rogue'));
  const m = crew.mower;
  m.phase = 'hunt'; m.mode = 'vent'; m.ventT = 99; m.eaten = 10; m.eatenW = 10; m.ft = m.cap - 0.05;
  const cash = crew.cash, comm = crew.commendations, n0 = crew.balls.size;
  for (let i = 0; i < 70 && m.phase === 'hunt'; i++) { clock.t += 50; crew.tick(0.05); }   // the clock runs out
  assert.equal(m.phase, 'tamed');
  assert.ok(crew.events.some(e => e.t === 'mower' && e.phase === 'tamed' && e.n === 10), 'n: the MOW-E balls in the fountain');
  assert.ok(crew.cash > cash, 'the bounty'); assert.equal(crew.commendations, Math.min(10, comm + 1));
  assert.equal([...crew.balls.values()].filter(b => b.kind === 'gold').length >= 1, true, 'a gold ball for the Rat');
  assert.ok(crew.balls.size >= n0 + 1);
  assert.deepEqual(crew.toSave().mowe, { tame: true, lost: 0, encore: false, beat: true, memo: BOSS_LINES.regards });
  assert.deepEqual(cleanMowe({ tame: true, beat: true }), { tame: true, lost: 0, encore: false, beat: true }, 'the beat flag survives a save');
  // the losses
  const lose = new Crew('BOSS', { venue: 1, day: 7, venueDay: 2 }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const q = lose.join('B'); lose.connect(q);
  lose.startShift(); lose.shiftT = 126; lose.tick(0.05);
  const cash2 = lose.cash; lose.mower.eaten = 20;
  lose.moweLose();
  assert.equal(lose.cash, cash2, 'the eaten balls are gone');
  assert.deepEqual(lose.moweSt, { tame: false, lost: 1, encore: false }); assert.equal(lose.moweMemo, BOSS_LINES.eotm);
  assert.ok(lose.events.some(e => e.t === 'mower' && e.phase === 'fled' && e.kept === 20));
  lose.mower = null; lose.moweStart(); assert.equal(lose.mower.cap, fightSecs(1));
  lose.moweLose();
  assert.deepEqual(lose.moweSt, { tame: true, lost: 2, encore: false }); assert.equal(lose.moweMemo, BOSS_LINES.warranty);
  assert.equal(lose.mower.final, true);
});

test('the bell mid-fight is a WIN (it powers down: never stuck, never lost), and a fight on a short shift ends before the bell', () => {
  const clock = { t: 1e6 };
  const crew = new Crew('BOSS', { venue: 1, day: 7, venueDay: 2 }, { shiftSecs: 120, seed: 3, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p);
  crew.startShift();
  for (let i = 0; i < 125 * 20 && crew.phase === 'shift'; i++) { clock.t += 50; crew.tick(0.05); }
  assert.equal(crew.phase, 'report');
  assert.equal(crew.moweSt.lost, 0, 'no loss, ever'); assert.equal(crew.moweSt.tame, true);
  assert.ok(crew.mower.phase === 'tamed');
});

test('round 13 #5b, the tame pass: two a shift (30 / 65 %), to the richest spot, ±4 m, at most 12, banks at a return, never knocks', () => {
  assert.equal(tameDue({ venue: 2, tame: true, shiftT: 125, shiftSecs: 420 }), -1);
  assert.equal(tameDue({ venue: 2, tame: true, shiftT: 126, shiftSecs: 420 }), 0);
  assert.equal(tameDue({ venue: 2, tame: true, shiftT: 273, shiftSecs: 420, k: 1 }), 1);
  assert.equal(tameDue({ venue: 2, tame: true, shiftT: 400, shiftSecs: 420, k: 2 }), -1, 'two passes');
  assert.equal(TAME.CAP, 12);
  assert.equal(tameDue({ venue: 2, tame: false, shiftT: 400, shiftSecs: 420 }), -1, 'untamed: no pet');
  assert.equal(tameDue({ venue: 2, tame: true, endless: true, shiftT: 400, shiftSecs: 420 }), -1);
  // it seeks the richest spot, not the old six lanes; and keeps its drive out of the pond
  const pile = Array.from({ length: 8 }, (_, i) => ({ id: 100 + i, x: 30 + (i % 4), z: -95 + (i >> 2), rest: true, kind: 'range' }));
  const run = tameRun([...pile, { id: 99, x: -40, z: -30, rest: true }]);
  assert.ok(Math.abs(run.z - -95) <= 1 && run.x0 <= 30 && run.x1 >= 33, `the pile (${JSON.stringify(run)})`);
  const wet = tameRun([{ id: 1, x: 5, z: -78, rest: true }, { id: 2, x: 6, z: -78, rest: true }]);
  assert.ok(wet.x0 >= BOSS.POND.x + BOSS.POND.r, 'the drive stops short of the pond');
  const lane = -100;
  const balls = Array.from({ length: 10 }, (_, i) => ({ id: i, x: -10 + i * 3, z: lane + 1, rest: true, kind: 'range' }));
  const s = newTame(balls);
  assert.ok(Math.abs(s.lane - (lane + 1)) < 1e-9, 'the richest spot\'s line');
  const rat = { id: 'r', x: s.x0 + 8, z: s.lane };
  let gathered = 0, bank = null, beeps = 0, blockedAt = null;
  for (let i = 0; i < 2400 && s.phase !== 'done'; i++) {
    const o = stepTame(s, 0.05, { balls: balls.filter(b => !b.gone), people: [rat], returnAt: () => ({ x: 27, z: 1.8 }) });
    for (const id of o.gathered) balls[id].gone = true;
    gathered += o.gathered.length; if (o.bank) bank = o.bank; if (o.beep) beeps++;
    if (s.blocked && blockedAt == null) blockedAt = Math.hypot(rat.x - s.x, rat.z - s.z);
    if (s.phase === 'mow' && tameBoard(s)) assert.match(tameBoard(s), /^MOW-E · BRINGING \d+ HOME$/);
  }
  assert.equal(s.phase, 'done'); assert.equal(gathered, 10); assert.deepEqual(bank, { n: 10, w: 10 });
  assert.ok(beeps >= 1 && blockedAt != null && blockedAt > 1.3, 'it stopped short of the Rat and beeped');
  assert.equal(moweSnap(s).kind, 'tame'); assert.equal(moweBoard(s), null);
  // at most 25 a pass
  const many = Array.from({ length: 60 }, (_, i) => ({ id: i, x: -20 + i * 0.5, z: -60, rest: true, kind: 'range' }));
  const c = newTame(many); let got = 0;
  for (let i = 0; i < 2400 && c.phase !== 'done'; i++) { const o = stepTame(c, 0.05, { balls: many.filter(b => !b.gone), returnAt: () => ({ x: 27, z: 1.8 }) }); for (const id of o.gathered) many[id].gone = true; got += o.gathered.length; }
  assert.equal(got, TAME.CAP);
  // the whistle's pass says it's coming
  const w = newTame(many, 0, { bonus: true }); assert.equal(moweBoard(w), 'MOW-E · ON HIS WAY');
});

test('round 12 #5d, the whistle: once a shift at the MOW-E post, a bonus pass now; not on a boss day, in endless or before the Club', () => {
  assert.ok(atPost(WHISTLE.POST) && !atPost({ x: WHISTLE.POST.x + 3, z: WHISTLE.POST.z }));
  assert.ok(whistleOpen({ tame: true, venue: 2 })); assert.ok(!whistleOpen({ tame: false, venue: 2 }));
  assert.ok(!whistleOpen({ tame: true, venue: 2, endless: true })); assert.ok(!whistleOpen({ tame: true, venue: 3, boss: true }));
  const clock = { t: 1e6 };
  const crew = new Crew('WHIS', { venue: 2, day: 12, venueDay: 3, mowe: { tame: true } }, { shiftSecs: 420, seed: 5, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p);
  crew.startShift();
  for (const m of crew.mats) m.next = 1e9;
  assert.equal(crew.whistleState(), 1);
  Object.assign(p, { x: 0, z: -20 });
  assert.equal(crew.moweWhistle(p), false, 'only taken at the post');
  // round 13 #5a: take it at the post (state 3, carried), then blow it out in the field
  Object.assign(p, WHISTLE.POST);
  crew.input(p, { a: [{ t: 'whistle' }] });
  assert.equal(crew.whistleState(), 3); assert.equal(crew.whistleCarrier(), p.id); assert.equal(crew.mower, null, 'taking it sends nobody');
  assert.ok(crew.events.some(e => e.t === 'moweWhistle' && e.take));
  const q = crew.join('B'); crew.connect(q); Object.assign(q, { x: 0, z: -60 });
  assert.equal(crew.moweWhistle(q), false, 'one Rat holds it');
  Object.assign(p, { x: 27, z: -12 });   // ~14 m from the return
  assert.equal(crew.moweWhistle(p), false, 'no blow within 20 m of the return');
  Object.assign(p, { x: 10, z: -40 });
  crew.input(p, { a: [{ t: 'whistle', x: 999, z: 999 }] });   // the client's x/z is ignored: the server's own position
  const m = crew.mower;
  assert.equal(m?.kind, 'tame'); assert.ok(m.bonus && m.whistle); assert.equal(crew.whistleState(), 2);
  assert.deepEqual(m.strip.at, { x: 10, z: -40 }, 'the whistle is server-positioned');
  assert.ok(crew.events.some(e => e.t === 'moweWhistle' && e.blow));
  assert.equal(crew.moweWhistle(p), false, 'once a shift');
  Object.assign(p, WHISTLE.POST); assert.equal(crew.moweWhistle(p), false, 'once a shift (not back on the post to take)');
  // the bonus pass doesn't use up the first scheduled one
  for (let i = 0; i < 200 * 20 && crew.shiftT < 140; i++) { clock.t += 50; crew.tick(0.05); crew.events = []; }
  assert.ok(crew.mower.kind === 'tame' && !crew.mower.bonus && crew.mower.k === 0, 'the 30 % pass still comes');
});

test('round 13 #5a: the whistle strip: 10 m wide, 30 m long through the spot toward the return, at most 30', () => {
  const ret = { x: 27, z: 1.8 }, at = { x: 10, z: -60 };
  const st = whistleStrip(at, ret);
  assert.ok(Math.abs(Math.hypot(st.b.x - st.a.x, st.b.z - st.a.z) - WHISTLE.STRIP.L) < 1e-9, '30 m long');
  assert.ok(Math.hypot(st.b.x - ret.x, st.b.z - ret.z) < Math.hypot(st.a.x - ret.x, st.a.z - ret.z), 'b is the end toward the return');
  assert.ok(Math.abs((st.a.x + st.b.x) / 2 - at.x) < 1e-9 && Math.abs((st.a.z + st.b.z) / 2 - at.z) < 1e-9, 'through the spot');
  assert.ok(inStrip(st, at) && !inStrip(st, { x: at.x + 8, z: at.z }), '±5 m wide');
  assert.ok(canBlow({ x: 10, z: -20 }, ret) && !canBlow({ x: 20, z: -10 }, ret), '20 m from the return');
  // 50 balls along the strip, 6 just outside it: the pass takes 30, all inside
  const L = 30, ux = (st.b.x - st.a.x) / L, uz = (st.b.z - st.a.z) / L;
  const balls = Array.from({ length: 50 }, (_, i) => ({ id: i, x: st.a.x + ux * (i * 0.6) + uz * ((i % 5) - 2), z: st.a.z + uz * (i * 0.6) - ux * ((i % 5) - 2), rest: true, kind: 'range' }));
  for (let i = 0; i < 6; i++) balls.push({ id: 100 + i, x: at.x - uz * 7, z: at.z + ux * 7 + i * 0.1, rest: true, kind: 'range' });
  const s = newWhistlePass(at, ret);
  let got = [], bank = null;
  for (let i = 0; i < 4000 && s.phase !== 'done'; i++) {
    const o = stepTame(s, 0.05, { balls: balls.filter(b => !b.gone), returnAt: () => ret });
    for (const id of o.gathered) { balls.find(b => b.id === id).gone = true; got.push(id); }
    if (o.bank) bank = o.bank;
  }
  assert.equal(s.phase, 'done'); assert.equal(got.length, WHISTLE.CAP); assert.ok(got.every(id => id < 100), 'only inside the strip');
  assert.equal(bank.n, WHISTLE.CAP);
});

test('in a crew: a tamed MOW-E makes its passes and banks helper balls; no boss and no pet on an untamed later venue', () => {
  const clock = { t: 1e6 };
  const crew = new Crew('TAME', { venue: 2, day: 12, venueDay: 3, mowe: { tame: true } }, { shiftSecs: 420, seed: 5, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p); p.x = 30; p.z = 8;
  crew.startShift();
  for (const m of crew.mats) m.next = 1e9;
  for (let i = 0; i < 20; i++) { const b = crew.addBall({ x: -10 + i * 1.5, y: 0.02, z: MOWER.LANES[0] + 0.5, vx: 0, vy: 0, vz: 0, kind: 'range' }); b.rest = true; }
  crew.shiftT = 84;
  let banked = 0;
  for (let i = 0; i < 120 * 20; i++) { clock.t += 50; crew.tick(0.05); for (const e of crew.events) if (e.t === 'moweBank') banked += e.n; crew.events = []; }
  assert.equal(banked, TAME.CAP, 'round 13 #5b: one pass of 12 by T−1:36');
  const later = new Crew('UNT', { venue: 2, day: 12, venueDay: 3 }, { shiftSecs: 420, seed: 5, now: () => clock.t });
  const q = later.join('A'); later.connect(q);
  later.startShift(); later.shiftT = 300;
  for (let i = 0; i < 40; i++) later.tick(0.05);
  assert.equal(later.mower, null, 'an old save past the Club: untamed, no pet (the encore can still tame him)');
});

test('an old save loads untamed; the save round-trips; junk is cleaned', () => {
  assert.deepEqual(cleanMowe(undefined), { tame: false, lost: 0, encore: false });
  assert.deepEqual(cleanMowe({ tame: 'yes', lost: 9, encore: 1, memo: 'hello' }), { tame: true, lost: 2, encore: false });
  assert.deepEqual(cleanMowe({ lost: 1, memo: BOSS_LINES.eotm }), { tame: false, lost: 1, encore: false, memo: BOSS_LINES.eotm });
  const crew = new Crew('OLD', { venue: 1, day: 6, venueDay: 2 }, { seed: 1 });
  assert.deepEqual(crew.moweSt, { tame: false, lost: 0, encore: false });
  const again = new Crew('OLD', crew.toSave(), { seed: 1 });
  assert.deepEqual(again.moweSt, crew.moweSt);
});

test('the boss morning: Gary slips a day and no Today is dealt', () => {
  const crew = new Crew('GARY', { venue: 1, day: 8, venueDay: 2, garyDay: 9 }, { shiftSecs: 420, seed: 1 });
  const p = crew.join('A'); crew.connect(p);
  crew.startShift();   // day 8 → its venue day 3
  assert.equal(crew.bossToday(), 'club');
  assert.equal(crew.garyToday(), false); assert.equal(crew.today, null);
  const g = new Crew('GARY', { venue: 1, day: 8, venueDay: 2, garyDay: 8 }, { shiftSecs: 420, seed: 1 });
  g.join('A'); g.startShift();
  assert.equal(g.garyDay, 9, 'a visit due on the boss morning comes tomorrow');
});

test('the snapshot and the Board: the boss, the countdown', () => {
  const s = fight(4);
  const snap = bossSnap(s);
  for (const k of ['kind', 'phase', 'x', 'z', 'yaw', 'eaten', 'open', 'vent', 'laser', 'mode', 'target', 'ring', 'sink', 'left']) assert.ok(k in snap, k);
  assert.equal(moweSnap(s).kind, 'boss'); assert.equal(moweBoard(s), bossBoard(s));
  assert.ok(bossLive(s));
  assert.equal(snap.left, 70, 'the clock: 4P gets 70 s'); assert.equal(bossBoard(s), 'MOW-E · SURVIVE · 1:10');
  assert.equal(moweSnap(null), null);
});

test('every new centre line is 8 words or fewer; the award and the sound helpers', () => {
  const lines = [BOSS_LINES.loose, BOSS_LINES.hunt, BOSS_LINES.plug('Ⓐ'), BOSS_LINES.plug('Space'), BOSS_LINES.stamp, BOSS_LINES.eotm, BOSS_LINES.regards,
    BOSS_LINES.warranty, BOSS_LINES.kept(37), BOSS_LINES.back, BOSS_LINES.prompt('Ⓐ'), BOSS_LINES.whistle('Ⓐ'), BOSS_LINES.whistle('Space'), PA_LINES.rogue.caption, PA_LINES.rogue2.caption, PA_LINES.pond.caption];
  for (const l of lines) assert.ok(wordCount(l) <= SAY.MAX_WORDS, `${wordCount(l)}: ${l}`);
  assert.equal(PA_LINES.rogue.caption, 'MOW-E updated itself. Please stand back.');
  assert.ok(NIGHT_KEYS.includes('moweHits')); assert.equal(AWARDS[0][0], 'MOW-E Wrangler');
  assert.equal(awardsFor({ A: { banked: 9, moweHits: 3 }, B: { banked: 99 } })[1].award, 'MOW-E Wrangler');
  const near = moweEngineParams(1, 0), far = moweEngineParams(1, 45);
  assert.equal(near.freq, MOWE_ENGINE.F1); assert.equal(moweEngineParams(0).freq, MOWE_ENGINE.F0); assert.equal(moweEngineParams(0.5, 0, true).freq, MOWE_ENGINE.IDLE);
  assert.ok(Math.abs(near.gain - MOWE_ENGINE.GAIN) < 1e-9 && Math.abs(far.gain - MOWE_ENGINE.GAIN / 4) < 1e-9, 'gain 0.03 / (1 + d / 15)');
  assert.deepEqual(['warn', 'harvest', 'hunt', 'plug'].map(p => bossTempo(p)), [96, 112, 128, 144]);
  assert.equal(bossTempo('plug', 1), 200, 'the heartbeat speeds up with the pull'); assert.equal(bossTempo('hunt', 1), 128);
});

test('round 12 #5a: the boss morning: the update bar from the bell to the warn, the stripes, the memo line', () => {
  assert.deepEqual(updateSnap('club', 0, 420), { kind: 'update', pct: 0 });
  assert.equal(updateSnap('club', 126, 420), null, 'the warn takes over');
  assert.equal(updateSnap(null, 50, 420), null);
  assert.equal(updateBoard(updateSnap('club', 80.64, 420)), 'MOW-E UPDATE ▓▓▓░ 64 %');
  assert.equal(updateBoard({ pct: 1 }), 'MOW-E UPDATE ▓▓▓▓ 100 %');
  assert.equal(moweBoard(updateSnap('club', 0, 420)), 'MOW-E UPDATE ░░░░ 0 %');
  const crew = new Crew('UPD', { venue: 1, day: 7, venueDay: 2 }, { shiftSecs: 420, seed: 3 });
  const p = crew.join('A'); crew.connect(p);
  crew.startShift();
  assert.equal(crew.bossToday(), 'club');   // the memo's second line is builder 4's (sim.js MEMO_LINES.moweUpdate; a NEW line outranks it)
});

test('9.10: in the fight, a customer ball never flattens a helper', () => {
  const clock = { t: 1e6 };
  const crew = new Crew('HLP', { venue: 1, day: 7, venueDay: 2, up: { helpers: 1 } }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p);
  crew.startShift(); crew.shiftT = 126; crew.tick(0.05);
  assert.ok(bossLive(crew.mower)); crew.tick(0.05);
  assert.ok(crew.moweLookUntil > crew.custT, 'helpers are covered while it is live');
});

test('for builder 3: a Club win flags moweBeat until Gary’s next Club verdict, which carries moweWon once', async () => {
  const crew = new Crew('BEAT', { venue: 1, day: 9, venueDay: 4, mowe: { tame: true, beat: true } }, { shiftSecs: 420, seed: 2 });
  assert.equal(crew.moweSt.beat, true);
  const moweWon = crew.venue === 1 && !!crew.moweSt.beat;
  assert.ok(moweWon);
  const src = (await import('node:fs')).readFileSync(new URL('../server/crew.mjs', import.meta.url), 'utf8');
  assert.ok(src.includes('moweWon') && src.includes('moweBeat'), 'the verdict event and the snapshot carry it');
});

test('9.12: MOW-E smoke is a soft round puff (its own pool), confetti stays paper; the sounds builder 2 asked for exist', async () => {
  const { readFileSync } = await import('node:fs');   // confetti.js imports three (not in node): read its source, as closingbell.test does
  const src = readFileSync(new URL('../web/js/confetti.js', import.meta.url), 'utf8');
  assert.ok(src.includes('SMOKE: { MAX:') && src.includes('puffTexture()') && src.includes('transparent: true'), 'a soft round sprite pool for smoke');
  assert.ok(src.includes('if (tint != null && max === CONFETTI.MAX)'), 'tinted bursts (the smoke) go to it');
  const SFX = await import('../web/js/sfx.js');
  for (const k of ['organ', 'chant', 'creak', 'whistle', 'sputter']) assert.equal(typeof SFX[k], 'function', k);
  SFX.organ(); SFX.chant();   // no audio context in node: a silent no-op
});

// ---- council round 13, builder 1: the loss path and report, MOW-E 2.0 crashes Promotion Day, the payout trim, the sidestep
test('round 13 #3a: a loss fires the red stamp, then one line; "Rematch tomorrow" is true for tomorrow\'s bossDay', () => {
  const clock = { t: 1e6 };
  const crew = new Crew('LOSS', { venue: 1, day: 7, venueDay: 2 }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p);
  crew.startShift(); crew.shiftT = 126; crew.tick(0.05);
  crew.mower.eaten = 26; crew.events = [];
  crew.moweLose();
  const e = crew.events.find(x => x.t === 'mower' && x.phase === 'fled');
  assert.ok(e.rematch, 'the card is far from done: the rematch is tomorrow');
  assert.equal(e.line, BOSS_LINES.lost);
  assert.equal(stampText({ won: false }), 'MOW-E WINS'); assert.equal(stampText({ won: true, encore: true }), 'MOW-E 2.0 TAMED');
  assert.equal(bossDay({ venue: 1, venueDay: crew.venueDay + 1, st: crew.moweSt }), 'club', 'tomorrow really is the rematch');
  // the Board: the scoreline once the stamp's banner has had its 30 s
  const m = crew.mower; m.goneT = 0; m.t = BOSS.AFTER + 1;
  assert.equal(bossBoard(m), 'MOW-E 1 · CREW 0'); assert.equal(scoreBoard(1), 'MOW-E 1 · CREW 0');
  // the report's row and the Tomorrow line
  crew.endShift();
  const r = crew.report;
  assert.deepEqual({ won: r.mowe.won, kept: r.mowe.kept, rematch: r.mowe.rematch }, { won: false, kept: 26, rematch: true });
  assert.equal(moweRow(r.mowe), 'MOW-E: got away · kept 26 balls · rematch tomorrow');
  if (!crew.promoDay) assert.equal(r.tomorrow, BOSS_LINES.rematchEve);
  assert.equal(moweRow({ won: true, n: 18, gold: 4 }), 'MOW-E: tamed · 18 balls · 4 gold');
  // the hedge: a card that could be signed by tomorrow, or the second loss, says "For now"
  assert.equal(rematchNext({ final: true }), false); assert.equal(rematchNext({ encore: true }), false);
  const near = [{ kind: 'reviews', need: 3, have: 2, done: false }, { kind: 'fee', need: 100, have: 80, done: false }, { kind: 'count', done: true }];
  assert.ok(promoNear(near)); assert.equal(rematchNext({ rows: near }), false);
  assert.ok(!promoNear([{ kind: 'reviews', need: 3, have: 0, done: false }, { kind: 'fee', need: 100, have: 10 }]));
  assert.equal(lostLine({ rematch: false }), BOSS_LINES.lostLater); assert.equal(lostLine({ encore: true, crash: true }), BOSS_LINES.crashLeft);
});

test('round 13 #3a (fb-mowe): the bell beating the fight still writes the report row, now a win', () => {
  const clock = { t: 1e6 };
  const crew = new Crew('BELL', { venue: 1, day: 7, venueDay: 2 }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  crew.join('A'); crew.startShift(); crew.shiftT = 126; crew.tick(0.05);
  assert.equal(crew.mower?.kind, 'boss');
  crew.endShift();
  assert.equal(crew.report.mowe?.won, true); assert.equal(crew.moweSt.lost, 0);   // fb-mowe: no fail state
});

test('round 13 #3b: tomorrowText says MOW-E on the boss eve and the rematch eve', () => {
  assert.equal(moweEve(bossDay({ venue: 1, venueDay: 3, st: { tame: false, lost: 0 } }), { lost: 0 }), BOSS_LINES.eve);
  assert.equal(moweEve(bossDay({ venue: 1, venueDay: 4, st: { tame: false, lost: 1 } }), { lost: 1 }), BOSS_LINES.rematchEve);
  assert.equal(moweEve(bossDay({ venue: 1, venueDay: 4, st: { tame: true } }), { tame: true }), null);
  // in a crew: the Club day-2 bell
  const clock = { t: 1e6 };
  const crew = new Crew('EVE', { venue: 1, day: 6, venueDay: 1 }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  crew.join('A'); crew.startShift();
  assert.equal(crew.venueDay, 2); assert.equal(crew.bossToday(), null);
  crew.endShift();
  assert.equal(crew.report.tomorrow, BOSS_LINES.eve);
});

test('round 13 #3c (round 14 #4a: at 60 s): MOW-E 2.0 crashes a Stadium Promotion Day: encore, warns at 60 s, a win (it powers down) promotes and sets encore', () => {
  const st = { tame: true, encore: false };
  assert.equal(bossDay({ venue: 3, venueDay: 2, promo: true, st }), 'encore');
  assert.equal(bossDay({ venue: 3, venueDay: 2, promo: true, st: { ...st, encore: true } }), null, 'one encore');
  assert.equal(bossDay({ venue: 3, venueDay: 2, promo: true, st: { tame: false } }), 'encore', 'as the encore: an untamed crew meets it too');
  assert.equal(bossDay({ venue: 1, venueDay: 3, promo: true, st: { tame: false } }), null, 'the Club still skips Promotion Day');
  assert.ok(isCrash({ venue: 3, venueDay: 2, promo: true, st }));
  assert.equal(Math.round(bossAt(420, true)), 60); assert.equal(Math.round(bossAt(420)), 126);
  assert.ok(!bossDue({ venue: 3, venueDay: 2, promo: true, st, shiftT: 59, shiftSecs: 420 }) && bossDue({ venue: 3, venueDay: 2, promo: true, st, shiftT: 60, shiftSecs: 420 }));
  assert.match(updateBoard(updateSnap('encore', 30, 420, true)), /^PROMOTION DAY · MOW-E 2\.0 UPDATE [▓░]{3}$/);
  assert.equal(PA_LINES.crash.caption, BOSS_LINES.crash);
  const clock = { t: 1e6 };
  const crew = new Crew('CRASH', { venue: 3, day: 21, venueDay: 1, promoDay: 21, mowe: { tame: true } }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p);
  crew.startShift();
  assert.equal(crew.day, 21); assert.equal(crew.bossToday(), 'encore');
  crew.shiftT = 58; crew.tick(0.05); assert.notEqual(crew.mower?.kind, 'boss', 'not before 60 s');
  crew.shiftT = 60; crew.events = []; crew.tick(0.05);
  assert.equal(crew.mower?.kind, 'boss'); assert.ok(crew.mower.crash && crew.mower.encore);
  assert.ok(crew.events.some(e => e.t === 'pa' && e.id === 'crash'));
  crew.events = []; crew.moweEnd();   // fb-mowe: no losing; the clock (or the bell) powers it down
  const e = crew.events.find(x => x.t === 'mower' && x.phase === 'tamed');
  assert.ok(e.crash); assert.equal(crew.moweSt.encore, true, 'encore played');
  assert.equal(bossDay({ venue: 3, venueDay: 2, promo: true, st: crew.moweSt }), null);
  assert.equal(crew.promoDay, crew.day, 'Promotion Day stands: the bell still promotes');
});

test('round 13 #3c: the crash morning plays Gary\'s Stadium mid beat', () => {
  assert.equal(midDue({ venue: 3, venueDay: 2, promoDay: true, boss: true }), 'mid:3');
  assert.equal(midDue({ venue: 3, venueDay: 2, promoDay: true, boss: false }), null, 'a plain Promotion Day: no');
  assert.equal(midDue({ venue: 1, venueDay: 3, promoDay: true, boss: true }), null);
});

test('round 13 #3d/#3e/#3f: the burst is ×1.5; the dodge side is perpendicular to the hunt; the boss owns the screen', () => {
  assert.equal(BOSS.PAYX, 1.5); assert.equal(BURST_MULT, 1.5);
  assert.equal(newBoss({ n: 2 }).catcher, 30); assert.equal(newBoss({ n: 3 }).catcher, 24, 'the catcher holds 24 at 3P+'); assert.equal(newBoss({ n: 4 }).catcher, 24);
  { const c = fight(4); c.eaten = 24; assert.deepEqual(stepBoss(c, 0.7, { balls: [{ id: 9, x: c.x + 0.5, z: c.z, rest: true }] }).eaten, [], 'full at 24'); }
  assert.equal(bossPayout({ eaten: 10, eatenW: 10, n: 1 }).n, 15);
  const s = fight(1); s.yaw = 0.7;   // forward (-sin, -cos)
  const f = { x: -Math.sin(s.yaw), z: -Math.cos(s.yaw) };
  for (const side of [-1, 1]) {
    const p = { x: s.x + f.x * 5 - f.z * side * 1.5, z: s.z + f.z * 5 + f.x * side * 1.5 };
    const v = sidestep(s, p);
    assert.ok(Math.abs(v.x * f.x + v.z * f.z) < 1e-9, 'perpendicular to its heading');
    assert.ok(Math.abs(Math.hypot(v.x, v.z) - 1) < 1e-9);
    assert.ok(v.x * (p.x - s.x) + v.z * (p.z - s.z) > 0, 'toward the side the Rat is already on');
  }
  assert.ok(bossOwnsScreen(newBoss({ n: 2 })), 'from the warn');
  const w = fight(2); w.phase = 'tamed'; assert.ok(!bossOwnsScreen(w), 'not after the stamp'); assert.ok(!bossOwnsScreen(null));
  // the tell: the snapshot's rev flag comes in the last REV s before a re-aim
  const h = fight(1); h.mode = 'rev'; h.revT = 1; h.mt = 0.7; assert.equal(bossSnap(h).rev, true, 'the rev puff comes just before the dash'); h.mt = 0.1; assert.equal(bossSnap(h).rev, false);
});

test('round 13: every new MOW-E line is 8 words or fewer', () => {
  const lines = [BOSS_LINES.lost, BOSS_LINES.lostLater, BOSS_LINES.crash, BOSS_LINES.crashLeft, BOSS_LINES.huntSolo, BOSS_LINES.regards, BOSS_LINES.lostStamp, BOSS_LINES.stamp2,
    BOSS_LINES.whistle('Ⓐ'), BOSS_LINES.blow('Ⓐ'), BOSS_LINES.blow('Space'), BOSS_LINES.eve, BOSS_LINES.rematchEve, PA_LINES.crash.caption,
    BOSS_LINES.took('Pip'), BOSS_LINES.blew('Pip'), BOSS_LINES.brought(28)];
  for (const l of lines) assert.ok(wordCount(l) <= SAY.MAX_WORDS, l);
});

test('round 13 #5a: the aimed strip fetches a member\'s ball (builder 2 banks it), never a ball outside the strip', () => {
  const ret = { x: 27, z: 1.8 }, at = { x: 10, z: -60 }, s = newWhistlePass(at, ret);
  const balls = [{ id: 1, x: at.x, z: at.z, rest: true, kind: 'member', member: 0, hands: true }, { id: 2, x: at.x + 9, z: at.z, rest: true, kind: 'member', member: 0, hands: true }];
  const got = [];
  for (let i = 0; i < 4000 && s.phase !== 'done'; i++) { const o = stepTame(s, 0.05, { balls, returnAt: () => ret }); got.push(...(o.members ?? [])); }
  assert.deepEqual(got, [1]);
});

test('round 13, the lead\'s calls: the solo strip holds 14, the whistle pass sets out from the post, Gary waits for the crash', () => {
  const ret = { x: 27, z: 1.8 }, at = { x: 10, z: -60 };
  assert.equal(newWhistlePass(at, ret, 0, 1).cap, WHISTLE.CAP_1P); assert.equal(WHISTLE.CAP_1P, 14); assert.equal(newWhistlePass(at, ret, 0, 2).cap, WHISTLE.CAP);
  const s = newWhistlePass(at, ret); assert.deepEqual({ x: s.x, z: s.z }, WHISTLE.POST, 'from the post, not the shed');
  // the crash day: Gary's warn (due at 43 %) waits while the fight is live, then he still inspects before the bell
  const clock = { t: 1e6 };
  const crew = new Crew('GCRASH', { venue: 3, day: 21, venueDay: 1, promoDay: 21, mowe: { tame: true } }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p); p.x = 30; p.z = 8;
  crew.startShift();
  assert.ok(crew.garyToday(), 'Gary inspects on Promotion Day');
  for (const m of crew.mats) m.next = 1e9;
  let warnAt = null, fightEnd = null, verdict = false;
  for (let i = 0; i < 430 * 20 && crew.phase === 'shift'; i++) {
    clock.t += 50; crew.tick(0.05);
    for (const e of crew.events) {
      if (e.t === 'gary' && e.phase === 'warn' && warnAt == null) { warnAt = crew.shiftT; assert.ok(!bossLive(crew.mower), 'never during the fight'); }
      if (e.t === 'mower' && e.boss && (e.phase === 'fled' || e.phase === 'tamed')) fightEnd = crew.shiftT;
      if (e.t === 'verdict') verdict = true;
    }
    crew.events = [];
  }
  assert.ok(fightEnd != null && warnAt != null && warnAt >= fightEnd, `the warn (${warnAt}) after the fight (${fightEnd})`);
  assert.ok(verdict, 'he still inspects before the bell');
});

// ---- council round 14 #4 (builder 1): the crash day untangled (crash → Gary → Stretch), the punchline's beat, the
// crowd held through the fight, the mowed line once a fight, Employee needs > 0, the rematch eve
// Run a whole idle Promotion Day crash (4 seats, nobody fights), logging when each beat lands.
function crashDay(seed = 3, n = 4) {
  const clock = { t: 1e6 };
  const crew = new Crew('C14' + seed, { venue: 3, day: 21, venueDay: 1, promoDay: 21, mowe: { tame: true } }, { shiftSecs: 420, seed, now: () => clock.t });
  for (let i = 0; i < n; i++) { const p = crew.join('R' + i); crew.connect(p); p.x = 30 + i; p.z = 8; }
  crew.startShift();
  const st = crew.mods.state('stadium');
  const log = { warn: null, end: null, gary: null, stretch: null, crowd: [] };
  for (let i = 0; i < 430 * 20 && crew.phase === 'shift'; i++) {
    clock.t += 50; crew.tick(0.05);
    if (bossLive(crew.mower) && crew.mower.phase !== 'warn') log.crowd.push(st.s);
    for (const e of crew.events) {
      if (e.t === 'mower' && e.boss && e.phase === 'warn') log.warn ??= crew.shiftT;
      if (e.t === 'mower' && e.boss && (e.phase === 'fled' || e.phase === 'tamed')) log.end ??= crew.shiftT;
      if (e.t === 'gary' && e.phase === 'warn') log.gary ??= crew.shiftT;
      if (e.t === 'crowd' && e.kind === 'stretch') log.stretch ??= crew.shiftT;
    }
    crew.events = [];
  }
  return log;
}

test('round 14 #4a/#4b: the crash day runs crash (60 s) → Gary (≥ 8 s after) → the Stretch, at 3 seeds', () => {
  assert.equal(BOSS.PROMO_AT * 420, 60);
  for (const seed of [3, 7, 11]) {
    const l = crashDay(seed);
    assert.ok(Math.abs(l.warn - 60) < 0.2, `the crash warns at 60 s (${l.warn})`);
    assert.ok(l.end != null && l.end <= 175.2, `the fight ends by T−4:05 (${l.end})`);
    assert.ok(l.gary != null && l.gary >= l.end + BOSS.SETTLE - 0.1, `Gary (${l.gary}) ≥ 8 s after the fight (${l.end})`);
    assert.ok(l.stretch != null && l.stretch > l.end, `the Stretch (${l.stretch}) after the fight`);
    assert.ok(l.warn < l.end && l.end < l.gary && l.gary < l.stretch, 'crash → Gary → Stretch');
  }
});

test('round 14 #4c: the Stadium crowd does not decay during the fight (an idle crew)', () => {
  const l = crashDay(5, 2);
  assert.ok(l.crowd.length > 100);
  // only the knockdown cheers (+0.02 each, CROWD.KNOCK) move it: it never drains
  for (let i = 1; i < l.crowd.length; i++) assert.ok(l.crowd[i] >= l.crowd[i - 1] - 1e-9, `the crowd fell mid-fight at sample ${i}`);
});

test('round 14 #4b: bossSettled: false while live and for 11 s after it was tamed; a Club fight holds Gary too', () => {
  assert.ok(bossSettled(null)); assert.ok(bossSettled({ kind: 'tame', phase: 'out' }));
  const s = fight(2); assert.ok(!bossSettled(s));
  s.ft = s.cap; step(s, 0.05); assert.equal(s.phase, 'tamed'); assert.ok(!bossSettled(s));
  step(s, BOSS.SETTLE - 0.2); assert.ok(!bossSettled(s), 'not before SETTLE'); step(s, 0.3); assert.ok(bossSettled(s));
  // a Club loss: the fight times out after Gary's 43 % and he waits the 8 s
  const clock = { t: 1e6 };
  const crew = new Crew('C14CLUB', { venue: 1, day: 9, venueDay: 2, garyDay: 9 }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p); p.x = 30; p.z = 8;
  crew.startShift(); crew.garyDay = crew.day;
  for (const m of crew.mats) m.next = 1e9;
  let end = null, gary = null;
  for (let i = 0; i < 430 * 20 && crew.phase === 'shift'; i++) {
    clock.t += 50; crew.tick(0.05);
    for (const e of crew.events) {
      if (e.t === 'mower' && e.boss && e.phase === 'tamed') end ??= crew.shiftT;
      if (e.t === 'gary' && e.phase === 'warn') gary ??= crew.shiftT;
    }
    crew.events = [];
  }
  assert.ok(end != null && end > 420 * 0.43, `the Club fight outlasts Gary's slot (${end})`);
  assert.ok(gary != null && gary >= end + BOSS.SETTLE - 0.1, `Gary (${gary}) ≥ 8 s after the loss (${end})`);
});

test('round 14 #4d: the mowed line once a fight, then "Mowed again!" at most once per 20 s', () => {
  const st = { n: 0, at: 0 };
  assert.equal(mowedLine(st, 100), BOSS_LINES.mowed);
  assert.equal(mowedLine(st, 105), null, 'not again within 20 s');
  assert.equal(mowedLine(st, 119), null);
  assert.equal(mowedLine(st, 121), BOSS_LINES.mowedAgain);
  assert.equal(mowedLine(st, 130), null, 'the repeat is held 20 s too');
  assert.equal(mowedLine(st, 141.5), BOSS_LINES.mowedAgain);
  st.n = 0; assert.equal(mowedLine(st, 142), BOSS_LINES.mowed, 'a new fight (the warn resets n): the long line again');
  assert.equal(wordCount(BOSS_LINES.mowed), 7); assert.equal(wordCount(BOSS_LINES.mowedAgain), 2);
});

test('round 14 #4e: Employee of the Shift needs > 0 banked; the rematch eve says grab a wand early', () => {
  const clock = { t: 1e6 };
  const crew = new Crew('C14EMP', { venue: 1, day: 9, venueDay: 1 }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const a = crew.join('A'), b = crew.join('B'); crew.connect(a); crew.connect(b);
  crew.startShift();
  a.shift.banked = 0; b.shift.banked = 0; b.shift.knockdowns = 2;
  assert.ok(!crew.ledger().some(e => e.award === 'Employee of the Shift'), 'a $0 shift skips it');
  a.shift.banked = 3;
  assert.equal(crew.ledger().find(e => e.id === a.id).award, 'Employee of the Shift');
  assert.equal(BOSS_LINES.rematchEve, "Tomorrow: MOW-E's rematch. Grab a wand early.");
  assert.ok(wordCount(BOSS_LINES.rematchEve) <= 8);
});

// =====================================================================================================================
// fb-mowe (owner feedback): "the mowe thing was confusing as hell. i like the lazer, but it should be maybe a time thing,
// not a spray thing. We should make mowe more agressive, but we shouldnt fail. but it should attack everyone", then
// "or make it more clear how to actually defeat it". The fight is a timed survival with a laser, a vent to shoot, no failure.
// =====================================================================================================================
const SPREAD = () => [{ id: 'a', x: 0, z: -20 }, { id: 'b', x: 20, z: -30 }, { id: 'c', x: 40, z: -22 }, { id: 'd', x: 10, z: -44 }];
// Park it at the start of an aim (as if a charge just ended): returns the first aim tick's output.
const toAim = (s, rats) => { s.burst = false; s.mode = 'charge'; s.cd = 0; s.run = 0; s.chg = 1; s.mt = 0; return stepBoss(s, 0.05, { rats }); };

test('fb-mowe: a timed survival, 60-75 s by crew size, a countdown on the Board, and the clock ends it', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(fightSecs), [60, 60, 65, 70, 70, 75]);
  for (const n of [1, 2, 3, 4, 5, 6]) assert.equal(newBoss({ n }).cap, fightSecs(n));
  assert.equal(bossBoard(newBoss({ n: 4 })), 'MOW-E · ROGUE · 0:15', 'the build-up is unchanged');
  const s = fight(4);
  assert.equal(bossBoard(s), 'MOW-E · SURVIVE · 1:10');
  step(s, 10.5, { rats: SPREAD() });
  assert.equal(bossBoard(s), 'MOW-E · SURVIVE · 1:00', 'it counts down');
  assert.ok(Math.abs(bossSnap(s).left - 59.5) < 0.1);
  const outs = step(s, 70, { rats: SPREAD() });
  assert.ok(outs.some(o => o.phase === 'tamed'), 'the clock runs out: MOW-E overheats and powers down');
  assert.equal(s.phase, 'tamed'); assert.equal(bossBoard(s), 'MOW-E TAMED');
  assert.ok(!outs.some(o => o.phase === 'fled'));
  assert.ok(Math.abs(newBoss({ n: 4, encore: true }).k - BOSS.ENCORE_SPEED) < 1e-9 && newBoss({ n: 4, encore: true }).cap === 70, 'MOW-E 2.0 is faster, not longer');
  assert.equal(bossBoard(fight(4, { encore: true })), 'MOW-E 2.0 · SURVIVE · 1:10');
});

test('fb-mowe: there is no failing: idle, flattened over and over, a crew still wins, just without the tidy bonus', () => {
  for (const n of [1, 2, 4]) {
    const s = fight(n);
    const rats = SPREAD().slice(0, n).map(r => ({ ...r, x: s.x + 6 * (1 + (r.id.charCodeAt(0) - 97)), z: s.z }));
    let knocked = 0, fled = false;
    for (const o of step(s, fightSecs(n) + 1, { rats })) { knocked += o.knocked.length; fled ||= o.phase === 'fled'; }
    assert.ok(!fled, `${n}P: never fled`); assert.equal(s.phase, 'tamed', `${n}P: the clock wins it`);
    assert.ok(knocked > 0, `${n}P: an idle crew does get flattened`);
  }
  const s = fight(4); s.knocks = 99;
  assert.ok(!tidy(s) && bossPayout(s).bounty === BOSS.BOUNTY, 'a flattened crew: the plain bounty');
  assert.ok(tidy({ knocks: 4, n: 4 }) && !tidy({ knocks: 5, n: 4 }) && tidy({ knocks: 0, n: 1 }) && !tidy({ knocks: 2, n: 1 }));
  assert.equal(bossPayout({ knocks: 0, n: 4 }).bounty, BOSS.BOUNTY * BOSS.TIDY);
  // every Rat down all fight: it still ends
  const d = fight(2); step(d, 61, { rats: [{ id: 'a', x: 0, z: -20, down: 3 }, { id: 'b', x: 5, z: -20, down: 3 }] }); assert.equal(d.phase, 'tamed');
  // the server: the bell (a clock-out) mid-fight is a win
  assert.equal(powerDown(fight(2)).phase, 'tamed'); assert.equal(powerDown(null).phase, null); assert.equal(powerDown(newBoss({ n: 2 })).phase, 'tamed', 'even in the build-up');
  assert.equal(powerDown({ ...fight(2), phase: 'tamed' }).phase, null, 'once');
});

test('fb-mowe: it attacks EVERYONE: the charges and the lasers take the crew in turn', () => {
  const rats = SPREAD();
  assert.equal(nextTarget({ last: null }, rats).id, 'a'); assert.equal(nextTarget({ last: 'a' }, rats).id, 'b'); assert.equal(nextTarget({ last: 'd' }, rats).id, 'a', 'round the crew');
  const skip = [{ id: 'a', x: 0, z: 0 }, { id: 'drv', x: 0, z: 0, driving: true }, { id: 'div', diving: true }, { id: 'up', aloft: true }, { id: 'off', online: false }, { id: 'down', down: 2 }, { id: 'z', x: 1, z: 1 }];
  assert.equal(nextTarget({ last: 'a' }, skip).id, 'z', 'never a driver, a diver, a Rat aloft, an absent or a flattened one');
  assert.equal(nextTarget({ last: 'z' }, skip).id, 'a'); assert.equal(nextTarget({ last: null }, []), null); assert.equal(nextTarget({ last: null }, [{ id: 'x', down: 1 }]), null);
  const s = fight(4), seq = [], kinds = [];
  for (let i = 0; i < 70 * 20; i++) {
    const o = stepBoss(s, 0.05, { rats });
    if (o.target !== undefined && o.target !== null) { seq.push(o.target); kinds.push(s.mode); }
  }
  for (const id of ['a', 'b', 'c', 'd']) assert.ok(seq.filter(x => x === id).length >= 2, `${id} is targeted at least twice (${seq.join('')})`);
  assert.ok(seq.slice(0, 8).every((x, i, a) => i === 0 || x !== a[i - 1]), 'it moves on to someone else each time');
  assert.ok(kinds.includes('rev') && kinds.includes('aim'), 'charges and lasers both pick targets');
  // a lone laser volley shows who it is after (the scan line / the red edge): the target is in the snapshot
  const t = fight(2); toAim(t, SPREAD().slice(0, 2)); assert.equal(bossSnap(t).target, t.target); assert.ok(t.target != null);
});

test('fb-mowe: the laser is telegraphed: lines, then a locked line, then the beams; sidestep it and you are fine', () => {
  const s = fight(2); s.x = 0; s.z = -24;
  const t = { id: 't', x: 20, z: -24 }, side = { id: 'side', x: -40, z: -40 }, rats = [t, side];
  toAim(s, rats);
  assert.equal(s.mode, 'aim'); assert.equal(s.target, 't');
  const snap0 = bossSnap(s);
  assert.equal(snap0.laser.st, 0); assert.equal(snap0.laser.lock, false); assert.equal(snap0.laser.yaws.length, 1, 'one beam early on');
  assert.ok(s.aimT >= 1.5, `a long, readable telegraph (${s.aimT.toFixed(2)} s)`);
  let lockedAt = null, yawsAtLock = null, fired = null;
  for (let i = 0; i < 200 && !fired; i++) {
    const o = stepBoss(s, 0.05, { rats });
    if (s.mode === 'aim' && s.laser.lock && lockedAt == null) { lockedAt = s.mt; yawsAtLock = [...s.laser.yaws]; }
    if (s.mode === 'aim' && lockedAt != null) assert.deepEqual(s.laser.yaws, yawsAtLock, 'the lines stand still once locked');
    if (o.fire) fired = o;
    if (s.mode === 'aim') assert.equal(o.knocked.length, 0, 'nothing hurts during the telegraph');
  }
  assert.ok(lockedAt != null && s.aimT - lockedAt >= BOSS.AIM_LOCK - 0.06, `locked for the last ${BOSS.AIM_LOCK} s (${lockedAt})`);
  assert.ok(fired && s.mode === 'fire'); assert.equal(s.laser.st, 1);
  const psi = s.laser.yaws[0];
  const at = d => ({ x: s.x - Math.sin(psi) * d, z: s.z - Math.cos(psi) * d }), off = (d, k) => ({ x: at(d).x + Math.cos(psi) * k, z: at(d).z - Math.sin(psi) * k });
  assert.ok(inBeam(s, psi, at(10)) && inBeam(s, psi, at(60)));
  assert.ok(!inBeam(s, psi, off(10, 2)), 'two metres to the side is clear'); assert.ok(inBeam(s, psi, off(10, 0.6)));
  assert.ok(!inBeam(s, psi, at(-5)), 'behind it is clear'); assert.ok(!inBeam(s, psi, at(BOSS.LASER_LEN + 3)), 'past its reach is clear');
  // fire: the target (still on the line) is flattened; a Rat that sidestepped is not
  const a = fight(2); a.x = 0; a.z = -24;
  const tt = { id: 't', x: 20, z: -24 }, ss = { id: 's', x: 20, z: -24 };
  toAim(a, [tt, ss]);
  let hit = null;
  for (let i = 0; i < 200 && !hit; i++) {
    if (a.mode === 'aim' && a.laser.lock) { const p = { x: a.x - Math.sin(a.laser.yaws[0]) * 12 - Math.cos(a.laser.yaws[0]) * 3, z: a.z - Math.cos(a.laser.yaws[0]) * 12 + Math.sin(a.laser.yaws[0]) * 3 }; ss.x = p.x; ss.z = p.z; }
    const o = stepBoss(a, 0.05, { rats: [tt, ss] });
    if (o.knocked.length) hit = o.knocked;
  }
  assert.deepEqual(hit, ['t'], 'only the Rat who stayed on the line goes down');
});

test('fb-mowe: it ramps up: more beams, shorter tells, faster dashes, a shorter vent, and a volley every cycle', () => {
  assert.deepEqual([0, 0.33, 0.34, 0.66, 0.67, 1].map(r => beamCount(r, 4)), [1, 1, 2, 2, 3, 3]);
  assert.deepEqual([0, 0.5, 1].map(r => beamCount(r, 2)), [1, 2, 2], 'a crew of 1-2 tops out at two beams');
  assert.deepEqual(laserYaws(1, 1), [1]); assert.equal(laserYaws(1, 3).length, 3); assert.equal(laserYaws(1, 3)[1], 1);
  assert.deepEqual(beamOffsets(2), [0, BOSS.FAN], 'the target is always on a beam: you have to move');
  const s = fight(4), rats = SPREAD(), aims = [], vents = [], dashes = [];
  let prevMode = null;
  for (let i = 0; i < 70 * 20 && s.phase === 'hunt'; i++) {
    const o = stepBoss(s, 0.05, { rats });
    if (o.aimStart) aims.push({ t: s.ft, nb: s.nb, aimT: s.aimT });
    if (o.vent) vents.push({ t: s.ft, T: s.ventT });
    if (s.mode === 'charge' && prevMode !== 'charge') dashes.push(s.cspeed);
    prevMode = s.mode;
  }
  assert.ok(aims.length >= 5, `a volley most cycles (${aims.length})`);
  assert.equal(aims[0].nb, 1); assert.equal(aims[aims.length - 1].nb, 3);
  assert.ok(aims.every((a, i) => i === 0 || a.nb >= aims[i - 1].nb), 'never fewer beams later');
  assert.ok(aims[aims.length - 1].aimT < aims[0].aimT - 0.3, 'the telegraph shortens');
  assert.ok(dashes[dashes.length - 1] > dashes[0] + 1, 'the dashes speed up');
  assert.ok(vents.length >= 5 && vents[vents.length - 1].T < vents[0].T, 'the vent window shrinks a little');
  assert.ok(vents.length === aims.length || vents.length === aims.length - 1, 'every volley is followed by a vent window');
  assert.ok(vents[0].t < 14, `the first vent comes early enough to teach it (${vents[0].t.toFixed(1)} s)`);
});

test('fb-mowe: the vent: a golf shot through the glowing vent knocks a chunk off the clock; once a Rat, two a window, one solo', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(ventShave), [10, 10, 9, 8, 8, 7], 'about 8-10 s, more for a smaller crew');
  const mk = (n = 4) => { const s = fight(n); s.burst = false; s.x = 0; s.z = -24; s.mode = 'vent'; s.mt = 0; s.ventT = 4; s.ventN = 0; s.ventBy = {}; s.ventCap = n <= 1 ? 1 : 2; return s; };
  const ball = (dx = 1, y = 1) => ({ id: Math.random(), x: dx, z: -24, y });
  let s = mk(4);
  assert.ok(ventOpen(s) && bossSnap(s).vent && bossBoard(s) === 'MOW-E · VENT OPEN · 1:10');
  assert.equal(ventHit(s, ball(), null), null, 'a customer ball does not count');
  assert.equal(ventHit(s, ball(9), 'a'), null, 'far'); assert.equal(ventHit(s, ball(1, 6), 'a'), null, 'way over the top');
  const r1 = ventHit(s, ball(), 'a');
  assert.equal(r1.shave, 8); assert.equal(s.ft, 8); assert.equal(bossSnap(s).left, 62, 'the countdown drops by the chunk'); assert.equal(s.by.a, 1); assert.equal(s.hits, 1);
  assert.equal(ventHit(s, ball(), 'a'), null, 'once a Rat a window');
  assert.ok(ventHit(s, ball(), 'b')); assert.equal(s.ft, 16);
  assert.ok(!ventOpen(s), 'two hits and the vent clunks shut'); assert.equal(ventHit(s, ball(), 'c'), null);
  assert.ok(s.mt >= s.ventT - BOSS.VENT_TAIL - 1e-9, 'a beat later the window is over');
  s = mk(1); assert.equal(ventHit(s, ball(), 'a').shave, 10); assert.equal(ventHit(s, ball(), 'b'), null, 'solo: one a window');
  s = mk(4); s.mode = 'rev'; assert.equal(ventHit(s, ball(), 'a'), null, 'only while it is venting');
  s = mk(4); s.ft = s.cap - 3; const fin = ventHit(s, ball(), 'a');
  assert.equal(fin.phase, 'tamed'); assert.equal(s.phase, 'tamed', 'the chunk that is the rest of the clock wins it'); assert.equal(fin.left, 0);
  // it follows every laser volley: aim -> fire -> vent
  const f = fight(2); const rats = SPREAD().slice(0, 2); toAim(f, rats);
  let opened = null; for (let i = 0; i < 300 && !opened; i++) { const o = stepBoss(f, 0.05, { rats }); if (o.vent) opened = o; }
  assert.ok(opened && f.mode === 'vent' && ventOpen(f));
  let shut = false; for (let i = 0; i < 300 && !shut; i++) { stepBoss(f, 0.05, { rats }); shut = f.mode !== 'vent'; }
  assert.ok(shut, 'and it closes again');
});

test('fb-mowe: in a crew: the start line, the vent hit event, the clock drop, no wand needed', () => {
  const clock = { t: 1e6 };
  const crew = new Crew('VENT', { venue: 1, day: 7, venueDay: 2 }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const p = crew.join('A'); crew.connect(p); const q = crew.join('B'); crew.connect(q);
  crew.startShift();
  for (const m of crew.mats) m.next = 1e9;
  crew.shiftT = 126; crew.tick(0.05);
  const m = crew.mower; assert.equal(m.kind, 'boss'); assert.equal(m.cap, 60);
  assert.ok(crew.events.some(e => e.t === 'mower' && e.phase === 'warn' && e.secs === 60));
  crew.events = [];
  for (let i = 0; i < 16 * 20 && m.phase === 'warn'; i++) { clock.t += 50; crew.tick(0.05); }
  const start = crew.events.find(e => e.t === 'mower' && e.phase === 'hunt');
  assert.ok(start && start.secs === 60, 'the fight starts with its length in the event: the one centre line');
  assert.ok(wordCount(BOSS_LINES.start(start.secs)) <= SAY.MAX_WORDS);
  // open the vent and put a golf shot through it
  m.mode = 'vent'; m.mt = 0; m.ventT = 4; m.ventN = 0; m.ventBy = {}; m.ventCap = 2; m.x = 10; m.z = -30;
  const b = crew.addBall({ x: 10.5, y: 1.5, z: -30, vx: 0, vy: 0, vz: 0, kind: 'range' }); b.by = p.id; b.rest = false;
  const ft0 = m.ft; crew.events = []; crew.tick(0.05);
  const hit = crew.events.find(e => e.t === 'moweVentHit');
  assert.ok(hit && hit.by === p.id && hit.shave === 10 && hit.left < 60, 'the hit event carries the chunk');
  assert.ok(m.ft >= ft0 + 9.9, 'the clock dropped'); assert.equal(p.shift.moweHits, 1);
  crew.events = []; crew.tick(0.05); assert.ok(!crew.events.some(e => e.t === 'moweVentHit'), 'one ball, one hit');
  // the wand does nothing to it any more
  assert.equal(crew.wash(p, 1, 'mower'), false);
  // a shot that finishes the clock wins it
  m.mode = 'vent'; m.mt = 0; m.ventN = 0; m.ventBy = {}; m.ft = m.cap - 2;
  const b2 = crew.addBall({ x: 10.5, y: 1.5, z: -30, vx: 0, vy: 0, vz: 0, kind: 'range' }); b2.by = q.id; b2.rest = false;
  crew.events = []; crew.tick(0.05);
  assert.ok(crew.events.some(e => e.t === 'mower' && e.phase === 'tamed')); assert.equal(crew.moweSt.tame, true); assert.equal(crew.moweSt.lost, 0);
});

test('fb-mowe: every new line is 8 words or fewer, and the hint is one line at the start', () => {
  for (const l of [BOSS_LINES.start(60), BOSS_LINES.start(75), BOSS_LINES.vent, BOSS_LINES.ventHit('Pip', 10), BOSS_LINES.tidy]) assert.ok(wordCount(l) <= SAY.MAX_WORDS, `${wordCount(l)}: ${l}`);
  assert.equal(BOSS_LINES.start(60), 'Survive 60 s! Shoot its glowing vent!');
  assert.equal(BOSS_LINES.vent, "It's overheating! Hit the glowing vent!");
});
