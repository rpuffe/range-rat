// The bigger MOW-E fight (owner: "more dangerous and bigger/scarier/more of an intense fight"): the three stages, the two
// new attacks (the blades' spin, the flung clippings), the faster charge and wider laser, the stakes, and the fairness:
// every hit can be avoided at a plain walk. The rules are web/js/mowe.js (FIGHT); the scripted fights are
// scripts/bots/mowefight.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOSS, FIGHT, BOSS_LINES, newBoss, stepBoss, washGunk, regunk, bossSnap, bossBoard, bossPayout, stageOf, lobExtras, beamCount, beamOffsets,
  inSpin, inShot, gunkSecs, fightSecs, h01 } from '../web/js/mowe.js';
import { bossBarSpec } from '../web/js/bossbar.js';
import { SIM, WASH } from '../web/js/sim.js';
import { DIZZY } from '../web/js/dizzyrules.js';
import { wordCount, SAY } from '../web/js/say.js';
import { simFight, table } from '../scripts/bots/mowefight.mjs';
import { Crew } from '../server/crew.mjs';

const DT = 0.05;
const fight = (n = 4, o = {}) => { const s = newBoss({ n, ...o }); for (let i = 0; i < (BOSS.WARN + 0.05) / DT; i++) stepBoss(s, DT); assert.equal(s.phase, 'hunt'); s.burst = false; return s; };
// Park it at the end of a charge with its script about to play `attack` at this stage.
const upTo = (s, attack, rats, stage = s.stage) => { s.stage = stage; s.mode = 'charge'; s.cd = 0; s.run = 0; s.mt = 0; s.roarDue = false; s.step = FIGHT.SCRIPT[stage - 1].indexOf(attack); assert.ok(s.step >= 0, attack); return stepBoss(s, DT, { rats }); };
const SLOW = SIM.WALK * (1 - DIZZY.SPEED_CUT);   // a dizzy Rat with no shoes: the slowest anyone on foot ever is

test('the stages: two thirds and one third of the gunk, or 40 s and 80 s in, whichever is further on', () => {
  assert.equal(stageOf(1, 0), 1); assert.equal(stageOf(0.67, 0), 1); assert.equal(stageOf(0.66, 0), 2); assert.equal(stageOf(0.34, 0), 2); assert.equal(stageOf(0.33, 0), 3);
  assert.equal(stageOf(1, FIGHT.STAGE_T[0]), 2, 'a crew that only watches still meets stage 2'); assert.equal(stageOf(1, FIGHT.STAGE_T[1]), 3); assert.equal(stageOf(0.2, 5), 3);
  assert.ok(FIGHT.STAGE_T[1] < Math.min(...[1, 2, 3, 4, 5, 6].map(fightSecs)) - 20, 'stage 3 has at least 20 s before the safety cap');
  for (const [i, sc] of FIGHT.SCRIPT.entries()) {
    assert.equal(sc[0], 'charge'); assert.equal(sc.at(-1), 'cough', 'every round ends with the breather');
    assert.equal(sc.filter(a => a === 'charge').length, i + 1, 'one charge, then two, then three in a row');
    assert.ok(sc.includes('laser') && sc.includes('lob'));
  }
  assert.ok(!FIGHT.SCRIPT[0].some(a => a.startsWith('spin')), 'the first stage teaches the charge, the clippings and the laser');
  assert.ok(FIGHT.SCRIPT[1].includes('spin') && FIGHT.SCRIPT[2].includes('spinlob'));
  assert.ok(FIGHT.SIZE[0] >= 1.5 && FIGHT.SIZE[2] > FIGHT.SIZE[1] && FIGHT.SIZE[1] > FIGHT.SIZE[0], 'half as big again as the pet, and bigger each stage');
});

test('a new stage roars first: no attack starts, the one in hand is finished, and the script begins again', () => {
  const s = fight(4), rats = [{ id: 'a', x: 20, z: -30 }];
  for (let i = 0; i < 40 && s.mode !== 'rev'; i++) stepBoss(s, DT, { rats });
  assert.equal(s.mode, 'rev'); assert.equal(s.stage, 1);
  washGunk(s, gunkSecs(4) * 0.4, 'a');   // across the two-thirds line mid-warning
  const revT = s.revT; let roared = null, sawCharge = false;
  for (let i = 0; i < 200 && !roared; i++) { const o = stepBoss(s, DT, { rats: [] }); if (s.mode === 'charge') sawCharge = true; if (o.stage) roared = o; }
  assert.equal(s.revT, revT, 'the warning in hand kept its length'); assert.ok(sawCharge, 'the charge in hand was finished first');
  assert.equal(roared.stage, 2); assert.equal(s.mode, 'roar'); assert.equal(bossSnap(s).roar, true); assert.equal(bossSnap(s).stage, 2);
  assert.equal(bossSnap(s).size, FIGHT.SIZE[1]);
  let hits = 0, t = 0; while (s.mode === 'roar') { hits += stepBoss(s, DT, { rats: [{ id: 'b', x: s.x + 1, z: s.z }] }).knocked.length; t += DT; }
  assert.equal(hits, 0, 'nothing hurts during the roar'); assert.ok(Math.abs(t - FIGHT.ROAR_T) < 0.11);
  assert.equal(s.mode, 'rev', 'then the new script from its start'); assert.equal(s.step, 1);
});

test('the spin: a marked disc for its whole warning, then everyone inside is hit and everyone outside is not', () => {
  const s = fight(4); s.x = 10; s.z = -30;
  const near = { id: 'near', x: 13, z: -30 }, edge = { id: 'edge', x: 10 + FIGHT.SPIN_R - 0.1, z: -30 }, out = { id: 'out', x: 10 + FIGHT.SPIN_R + 0.2, z: -30 }, rats = [near, edge, out];
  const o = upTo(s, 'spin', rats, 2);
  assert.equal(s.mode, 'spinup'); assert.ok(o.spinUp);
  assert.ok(s.spinT >= FIGHT.SPIN_MIN);
  let t = 0;
  while (s.mode === 'spinup') { const sn = bossSnap(s); assert.equal(sn.spin.r, FIGHT.SPIN_R); assert.equal(sn.spin.on, false); assert.ok(sn.spin.k >= 0 && sn.spin.k <= 1);
    assert.deepEqual(stepBoss(s, DT, { rats }).knocked, [], 'nothing hurts during the warning'); t += DT; }
  assert.ok(t >= s.spinT - 0.06, `the warning ran its ${s.spinT} s`);
  assert.equal(s.mode, 'spin'); assert.equal(bossSnap(s).spin.on, true);
  const knocked = []; while (s.mode === 'spin') knocked.push(...stepBoss(s, DT, { rats }).knocked);
  assert.deepEqual(knocked.sort(), ['edge', 'near'], 'once each: the hit makes them immune for a moment');
  assert.ok(inSpin(s, near) && !inSpin(s, out));
  assert.equal(bossSnap(s).spin, undefined, 'the disc is gone when the blades are in');
});

test('the spin is fair: from right against it, a dizzy Rat at a walk is out of the disc before the blades', () => {
  for (const n of [1, 4]) for (const encore of [false, true]) for (const stage of [2, 3]) {
    const s = fight(n, { encore }); s.x = 10; s.z = -30;
    const r = { id: 'r', x: 10 + 2.2, z: -30 };   // touching its side
    upTo(s, stage === 3 ? 'spinlob' : 'spin', [r], stage);
    assert.equal(s.mode, 'spinup');
    let react = 0.3, hit = false;
    while (s.mode === 'spinup' || s.mode === 'spin') { if ((react -= DT) <= 0) r.x += SLOW * DT; hit ||= stepBoss(s, DT, { rats: [r] }).knocked.length > 0; }
    assert.equal(hit, false, `n ${n} encore ${encore} stage ${stage}: out in time (warning ${s.spinT.toFixed(2)} s)`);
  }
  // nobody near: it does not spin at the air, it goes and gets someone
  const s = fight(4); s.x = 10; s.z = -30;
  upTo(s, 'spin', [{ id: 'far', x: 10 + FIGHT.SPIN_NEAR + 1, z: -30 }], 2);
  assert.equal(s.mode, 'rev');
});

test('the clippings: a wind-up, then one clump at every Rat on foot and a few beside them; each lands on its marked circle', () => {
  const s = fight(4); s.x = 10; s.z = -30;
  const rats = [{ id: 'a', x: 0, z: -20 }, { id: 'b', x: 20, z: -40 }, { id: 'c', x: 30, z: -20 }, { id: 'drv', x: 5, z: -5, driving: true }, { id: 'dn', x: 8, z: -8, down: 2 }];
  const o = upTo(s, 'lob', rats, 2);
  assert.equal(s.mode, 'lob'); assert.ok(o.lobUp); assert.equal(bossSnap(s).lob, true); assert.equal(s.shots.length, 0, 'nothing in the air during the wind-up');
  let left = null; for (let i = 0; i < 40 && !left; i++) { const p = stepBoss(s, DT, { rats }); if (p.lob) left = p; }
  assert.ok(left, 'the clumps leave');
  assert.equal(s.shots.length, 3 + lobExtras(2, 4), 'one each for the three on foot (not the driver, not the Rat already down), and the extras');
  for (const r of rats.slice(0, 3)) assert.ok(s.shots.some(sh => sh.x === r.x && sh.z === r.z), `one where ${r.id} stood`);
  for (const sh of s.shots.slice(3)) { const d = Math.min(...rats.slice(0, 3).map(r => Math.hypot(sh.x - r.x, sh.z - r.z))); assert.ok(d >= FIGHT.LOB_NEAR[0] - 1e-9 && d <= FIGHT.LOB_NEAR[1] + 1e-9, `an extra lands beside a Rat (${d.toFixed(1)} m)`); }
  const fly = s.shots[0].T; assert.ok(fly >= FIGHT.FLY_MIN);
  const sn = bossSnap(s); assert.equal(sn.shots.length, s.shots.length); assert.deepEqual(sn.shots[0].slice(1, 3), [rats[0].x, rats[0].z]);
  // a stays put, b steps out of its circle, c walks into an extra's circle
  rats[1].x += FIGHT.LOB_R + 0.3; const ex = s.shots[3]; rats[2].x = ex.x; rats[2].z = ex.z;
  const knocked = [], landed = []; let t = 0;
  while (s.shots.length) { const p = stepBoss(s, DT, { rats }); knocked.push(...p.hits.filter(h => h.by === 'lob').map(h => h.id)); landed.push(...(p.landed ?? [])); t += DT; if (s.shots.length) assert.equal(knocked.length, 0, 'nothing hurts until it lands'); }
  assert.ok(Math.abs(t - fly) < 0.11, `they land ${fly} s after they leave`);
  assert.deepEqual(knocked.sort(), ['a', 'c']); assert.equal(landed.length, 3 + lobExtras(2, 4));
  assert.ok(inShot({ x: 0, z: 0 }, { x: FIGHT.LOB_R - 0.1, z: 0 }) && !inShot({ x: 0, z: 0 }, { x: FIGHT.LOB_R + 0.1, z: 0 }));
  assert.ok((FIGHT.LOB_R + 0.3) / SLOW + 0.4 < FIGHT.FLY_MIN, 'a dizzy Rat who takes 0.4 s to notice still walks out of a circle');
});

test('the clippings scale with the crew and the stage, are placed by their own hash, and never pile up without end', () => {
  assert.equal(lobExtras(1, 1), 1, 'solo, stage 1: one beside you'); assert.equal(lobExtras(1, 4), 0, 'a crew, stage 1: only one each');
  assert.deepEqual([1, 2, 3, 4, 6].map(n => lobExtras(2, n)), [1, 1, 2, 2, 3]); assert.deepEqual([1, 2, 3, 4, 6].map(n => lobExtras(3, n)), [2, 2, 3, 4, 6]);
  assert.ok(6 + lobExtras(3, 6) <= FIGHT.LOB_MAX, 'six Rats at stage 3 fit under the cap');
  for (let i = 0; i < 200; i++) { const v = h01(i); assert.ok(v >= 0 && v < 1); }
  assert.equal(h01(7), h01(7)); assert.notEqual(h01(7), h01(8));
  const run = () => { const s = fight(3), rats = [{ id: 'a', x: 0, z: -20 }, { id: 'b', x: 20, z: -40 }, { id: 'c', x: 30, z: -20 }], seen = []; let most = 0;
    for (let i = 0; i < 110 / DT && s.phase === 'hunt'; i++) { stepBoss(s, DT, { rats }); most = Math.max(most, s.shots.length); if (s.shots.length) seen.push(s.shots.map(sh => sh.x.toFixed(2) + sh.z.toFixed(2)).join()); }
    return { most, seen: seen.join('|') }; };
  const a = run(), b = run();
  assert.equal(a.seen, b.seen, 'the same fight flings the same clumps: no RNG'); assert.ok(a.most > 3 && a.most <= FIGHT.LOB_MAX);
});

test('stage 3: the spin comes with a ring of clumps just outside the disc', () => {
  const s = fight(4); s.x = 10; s.z = -30;
  const rats = [{ id: 'a', x: 13, z: -30 }];
  const o = upTo(s, 'spinlob', rats, 3);
  assert.equal(s.mode, 'spinup'); assert.ok(o.spinUp && o.lob);
  assert.equal(s.shots.length, 1 + lobExtras(3, 4));
  for (const sh of s.shots.slice(1)) assert.ok(Math.abs(Math.hypot(sh.x - s.x, sh.z - s.z) - (FIGHT.SPIN_R + FIGHT.RING)) < 1e-6, 'on the ring');
  assert.ok(FIGHT.RING - FIGHT.LOB_R > 0.3, 'a clear band between the disc and the ring\'s circles to stand in');
  const sn = bossSnap(s); assert.ok(sn.spin && sn.shots.length === s.shots.length);
});

test('the charge is faster and the laser wider each stage; a crew of one or two gets longer warnings and fewer beams', () => {
  assert.deepEqual([1, 2, 3].map(st => beamCount(st, 4)), [1, 3, 5]); assert.deepEqual([1, 2, 3].map(st => beamCount(st, 2)), [1, 2, 3]);
  assert.equal(beamOffsets(5).length, 5); assert.equal(beamOffsets(5)[2], 0); assert.equal(beamOffsets(3).length, 3);
  for (const nb of [2, 3, 5]) { const o = beamOffsets(nb), gap = Math.abs(o[1] - o[0]); assert.ok(8 * gap - 2 * BOSS.LASER_HALF > 1.5, `${nb} beams: at 8 m there is room to stand between two`); }
  const rev = (n, stage, encore = false) => { const s = fight(n, { encore }); s.x = 10; s.z = -30; s.stage = stage; s.mode = 'cough'; s.coughT = 0; s.step = 0; stepBoss(s, DT, { rats: [{ id: 'a', x: 20, z: -30 }] }); assert.equal(s.mode, 'rev'); return s; };
  const a = rev(4, 1), b = rev(4, 2), c = rev(4, 3);
  assert.ok(c.cspeed > b.cspeed && b.cspeed > a.cspeed); assert.ok(a.cspeed > SIM.WALK * 1.75, 'faster than a sprint: sidestep it, do not outrun it');
  assert.ok(c.revT < b.revT && b.revT < a.revT); assert.ok(rev(1, 1).revT > a.revT, 'solo: a longer warning'); assert.ok(rev(4, 1, true).cspeed > a.cspeed, 'MOW-E 2.0 is faster');
  for (const s of [a, c, rev(4, 3, true)]) assert.ok(s.revT - BOSS.REV_LOCK >= 0.2 && s.revT >= FIGHT.REV_MIN, 'it always tracks, then locks for REV_LOCK s');
  // the second charge of a combo revs shorter, never under the floor
  const s = fight(4); s.x = 10; s.z = -30; upTo(s, 'charge', [{ id: 'a', x: 20, z: -30 }], 2); const first = s.revT; s.mode = 'charge'; s.cd = 0; s.run = 0; stepBoss(s, DT, { rats: [{ id: 'a', x: 20, z: -30 }] });
  assert.equal(s.mode, 'rev'); assert.ok(s.revT < first || first === FIGHT.REV_MIN); assert.ok(s.revT >= FIGHT.REV_MIN);
  // sidestepping a locked charge at a dizzy walk: the lock alone gives the time
  assert.ok(BOSS.KNOCK_R / SLOW < BOSS.REV_LOCK, 'the lane\'s half width is walked in less than the lock');
  assert.ok(BOSS.LASER_HALF / SLOW < BOSS.AIM_LOCK - 0.3, 'and a beam\'s, with 0.3 s to notice');
});

test('the stakes: a Rat knocked flat slings gunk back on; the meter never passes full; the encore wears more', () => {
  const s = fight(4); washGunk(s, gunkSecs(4) * 0.5, 'a');
  const g = s.gunk, add = regunk(s);
  assert.ok(Math.abs(add - FIGHT.REGUNK / gunkSecs(4)) < 1e-9 && Math.abs(s.gunk - g - add) < 1e-9);
  const full = fight(1); assert.equal(regunk(full), 0); assert.equal(full.gunk, 1);
  assert.equal(regunk(newBoss({ n: 4 })), 0, 'not in the build-up');
  const e = fight(4, { encore: true }); washGunk(e, gunkSecs(4), 'a'); assert.ok(Math.abs(e.gunk - (1 - 1 / FIGHT.ENCORE_GUNK)) < 1e-9, 'MOW-E 2.0 takes half as much spray again');
  assert.equal(bossPayout({ eaten: 4, eatenW: 4, n: 2, knocks: 0, shook: true }).bounty, 0); assert.ok(bossPayout({ eaten: 4, eatenW: 4, n: 2, knocks: 0 }).bounty > 0);
  // on a crew: the hit that lands adds gunk; a hit a mattress eats does not
  const clock = { t: 1e6 };
  const mk = up => { const crew = new Crew('MF', { venue: 1, day: 7, venueDay: 2, up }, { shiftSecs: 420, seed: 3, now: () => clock.t }); const p = crew.join('A'); crew.connect(p); crew.startShift(); crew.shiftT = 126; crew.tick(DT);
    const m = crew.mower; Object.assign(m, { phase: 'hunt', mode: 'spin', mt: 0, x: p.x + 2, z: p.z, gunk: 0.5, stage: 2, burst: false }); return { crew, p, m }; };
  const bare = mk({}); bare.crew.tick(DT);
  assert.ok(bare.p.down > 0 && bare.p.launch, 'the blades send a bare Rat flying'); assert.ok(bare.m.gunk > 0.5, 'and gunk goes back on');
  assert.ok(Math.hypot(bare.p.x - bare.m.x, bare.p.z - bare.m.z) > 4, 'thrown away from it');
  const soft = mk({ hardhat: 1, mattress: 1 }); soft.crew.tick(DT);
  assert.equal(soft.p.down > 0, false, 'BOING'); assert.equal(soft.m.gunk, 0.5, 'a saved hit costs nothing');
});

test('the pace: however many sprayers and whatever the nozzle, the meter cannot empty faster than MIN_SECS', () => {
  const s = fight(4); let t = 0;
  while (s.phase === 'hunt' && t < 200) { for (let k = 0; k < 4; k++) washGunk(s, DT * 2, 'r' + k, { capped: true }); if (s.phase === 'hunt') stepBoss(s, DT, { rats: [] }); t += DT; }   // four turbo nozzles, never off it
  assert.equal(s.shook, false); assert.ok(t >= FIGHT.MIN_SECS - FIGHT.ROOM - 0.2 && t <= FIGHT.MIN_SECS + 1, `${t.toFixed(1)} s`);
  assert.ok(Math.abs(s.by.r0 - s.by.r3) <= DT * 2 + 1e-6 && s.by.r0 > 20, 'every Rat is credited with all of their spray');
  const u = fight(4); washGunk(u, gunkSecs(4), 'a'); assert.equal(u.phase, 'tamed', 'uncapped (a test\'s own wash) is unchanged');
});

test('every beam the rules fire is one the view can draw; the hired help draw no clumps and cost no clean bonus', async () => {
  const { BEAMS_MAX } = await import('../web/js/mowe.js');
  for (let st = 1; st <= 3; st++) for (let n = 1; n <= 6; n++) assert.ok(beamCount(st, n) <= BEAMS_MAX && beamOffsets(beamCount(st, n)).length === beamCount(st, n));
  assert.match(readFileSync(new URL('../web/js/mower.js', import.meta.url), 'utf8'), /beams = Array\.from\(\{ length: BEAMS_MAX \}/);
  const s = fight(2); const rat = { id: 'a', x: s.x + 30, z: s.z, online: true }, help = { id: 'h', x: s.x - 30, z: s.z, online: true, helper: true };
  let t = 0; while (!s.shots.length && t < 60) { stepBoss(s, DT, { rats: [rat, help] }); t += DT; }
  assert.ok(s.shots.length, 'a volley flew'); assert.ok(s.shots.every(sh => Math.hypot(sh.x - help.x, sh.z - help.z) > FIGHT.LOB_R), 'none was aimed at the helper');
  const u = fight(2); const k0 = u.knocks; let hits = 0;
  for (let i = 0; i < 2400 && u.phase === 'hunt'; i++) hits += stepBoss(u, DT, { rats: [{ id: 'h', x: u.x + 1, z: u.z, online: true, helper: true }] }).hits.length;
  assert.ok(hits > 5, 'a helper underfoot is flattened'); assert.equal(u.knocks, k0, 'and is not the crew\'s knockdown');
});

test('the snapshot, the Board and the boss bar say what it is doing and how far along it is', () => {
  const s = fight(4);
  const sn = bossSnap(s);
  assert.equal(sn.stage, 1); assert.equal(sn.size, FIGHT.SIZE[0]); assert.equal(sn.enraged, false); assert.equal(sn.shakeIn, fightSecs(4));
  assert.equal(bossSnap(newBoss({ n: 4 })).size, 1, 'the pet\'s size in the shed'); washGunk(newBoss({ n: 1 }), 1);
  const bar = st => bossBarSpec({ kind: 'boss', phase: 'hunt', gunk: 0.5, ...st });
  assert.equal(bar({ stage: 2 }).name, 'MOW-E · ANGRY'); assert.equal(bar({ stage: 3, enraged: true }).name, 'MOW-E · ENRAGED');
  assert.equal(bar({ spin: { on: false } }).side, 'BLADES · BACK OFF! · 50%'); assert.equal(bar({ spin: { on: true } }).side, 'BLADES! · 50%');
  assert.equal(bar({ shots: [[1, 0, 0, 1, 1]] }).side, 'INCOMING · MOVE! · 50%'); assert.equal(bar({ lob: true }).side, 'INCOMING · MOVE! · 50%');
  assert.equal(bar({ lane: { locked: true }, shots: [[1, 0, 0, 1, 1]] }).side, 'DODGE! · 50%', 'the charge is named before the clumps');
  assert.equal(bar({ shakeIn: 31 }).side, 'GUNK 50%'); assert.equal(bar({ shakeIn: 30 }).side, 'GUNK 50% · 0:30'); assert.equal(bar({ shakeIn: 7 }).side, 'GUNK 50% · 0:07');
  s.stage = 3; assert.equal(bossBoard(s), 'MOW-E · GUNK 100 % · ENRAGED'); assert.equal(bossSnap(s).enraged, true);
  for (const k of ['stage2', 'stage3', 'shook', 'shookStamp', 'noBounty']) assert.ok(wordCount(BOSS_LINES[k]) <= SAY.MAX_WORDS, k);
});

test('fair: a Rat who watches (0.15 s late, plain walk, no sprint) is almost never hit, alone or in a crew of four', () => {
  for (const [n, encore] of [[1, false], [2, false], [4, false], [1, true], [4, true]]) {
    let knocks = 0, fights = 0;
    for (let seed = 1; seed <= 12; seed++) { const r = simFight({ n, skill: 'sharp', seed, encore, washRate: encore ? 2 : 1 }); knocks += r.knocks; fights++; assert.ok(r.won, `n ${n} seed ${seed}: washed clean`); }
    assert.ok(knocks / fights / n <= 0.15, `n ${n}${encore ? ' encore' : ''}: ${knocks} knockdowns in ${fights} fights`);
  }
});

test('beatable, and it matters: a competent crew wins inside the clock, a crew that stands and watches gets no bounty', () => {
  for (const n of [1, 4]) {
    const rs = Array.from({ length: 12 }, (_, i) => simFight({ n, skill: 'decent', seed: i + 1 }));
    assert.ok(rs.every(r => r.won), `n ${n}: decent wins every time`);
    const secs = rs.map(r => r.secs).sort((a, b) => a - b)[6];
    assert.ok(secs >= 45 && secs <= 100, `n ${n}: a real fight, ${secs} s`);
    assert.ok(rs.every(r => r.stageAt[2] != null), 'and it reaches stage 3');
    const idle = simFight({ n, skill: 'idle', seed: 3 });
    assert.equal(idle.won, false); assert.equal(idle.shook, true); assert.equal(idle.secs >= fightSecs(n) - 0.1, true); assert.ok(idle.knocks >= 6 * n, `idle is flattened over and over (${idle.knocks})`);
    for (const k of ['charge', 'laser', 'lob']) assert.ok(idle.by[k] > 0, `idle is hit by the ${k}`);
  }
  const t = table({ fights: 4, ns: [2], skills: ['sloppy'] })[0]; assert.ok(t.knocksPerRat > 0.5, 'half-watching gets you flattened');
  assert.equal(WASH.RANGE + BOSS.BODY_R > FIGHT.SPIN_R + 1.5, true, 'the base washer reaches it from outside the blades');
});
