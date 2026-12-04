// Wave 3, the fun lane (design/fb3-fun.md): the feel rules (funrules.js), the shop lines they make true, and main.js's
// four hooks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FUN, fovKick, easeFov, hopDip, haulCoins, buyChime, gearSound, stepSqueak, gate } from '../web/js/funrules.js';
import { SWEEP_SOUND } from '../web/js/sfx.js';
import { SHOP_BY_ID } from '../web/js/sim.js';

const src = f => readFileSync(new URL('../web/js/' + f, import.meta.url), 'utf8');
const CONFETTI = { MAX: Number(/MAX: (\d+),/.exec(src('confetti.js'))[1]) };   // confetti.js imports three (not loadable in node)

test('speed: sprinting widens the view more for every shoe tier; walking, loafers standing still and reduce-motion do not', () => {
  assert.equal(fovKick({ sprinting: false, moving: true, shoes: 3 }), 0);
  assert.equal(fovKick({ sprinting: true, moving: false, shoes: 3 }), 0, 'holding sprint while standing still');
  const k = [0, 1, 2, 3].map(shoes => fovKick({ sprinting: true, moving: true, shoes }));
  for (let i = 1; i < k.length; i++) assert.ok(k[i] > k[i - 1], `tier ${i} wider than tier ${i - 1}`);
  assert.equal(k[0], FUN.FOV.SPRINT);
  assert.ok(k[3] <= 10, 'carbon spikes stay under 10 degrees (no nausea on a TV)');
  assert.equal(fovKick({ sprinting: true, moving: true, shoes: 9 }), k[3], 'a tier past the row clamps');
  assert.equal(fovKick({ sprinting: true, moving: true, shoes: 3, reduceMotion: true }), 0);
  assert.equal(fovKick({ driving: true, turbo: true }), FUN.FOV.TURBO);
  assert.equal(fovKick({ driving: true, turbo: false, sprinting: true, moving: true }), 0, 'a cart without TURBO: no kick');
  assert.equal(fovKick({ driving: true, turbo: true, reduceMotion: true }), 0);
});

test('speed: the view eases out quickly and back slowly, and settles exactly', () => {
  let f = 0;
  for (let i = 0; i < 6; i++) f = easeFov(f, 8, 1 / 60);
  assert.ok(f > 0 && f < 8);
  let up = 0; for (let i = 0; i < 30; i++) up = easeFov(up, 8, 1 / 60);
  let down = 8; for (let i = 0; i < 30; i++) down = easeFov(down, 0, 1 / 60);
  assert.ok(8 - up > 0 && up / 8 > (8 - down) / 8, 'out (wider) is faster than back');
  for (let i = 0; i < 600; i++) down = easeFov(down, 0, 1 / 60);
  assert.equal(down, 0, 'snaps to the goal so the projection stops rebuilding');
  assert.equal(easeFov(3, 3, 0.016), 3);
});

test('hop: the eye dips on landing and is back level after FUN.HOP.SECS', () => {
  assert.equal(hopDip(-0.1), 0);
  assert.equal(hopDip(0), 0);
  const mid = hopDip(FUN.HOP.SECS * 0.4);
  assert.ok(mid > 0.03 && mid <= FUN.HOP.DIP, `dip ${mid}`);
  assert.equal(hopDip(FUN.HOP.SECS), 0);
  assert.equal(hopDip(5), 0);
  assert.equal(hopDip(NaN), 0);
});

test('haul: only a Rat\'s own bank or a cart\'s hopper of 40+ throws coins, more for bigger hauls, half on Low', () => {
  assert.equal(haulCoins(FUN.HAUL.MIN - 1), 0, 'a range bucket (25) is not a haul');
  assert.equal(haulCoins(FUN.HAUL.MIN), FUN.HAUL.BASE);
  assert.ok(haulCoins(60) > haulCoins(40), 'a full push picker');
  assert.ok(haulCoins(150, 'cart') > haulCoins(60), 'a cart hopper');
  assert.ok(haulCoins(100000, 'cart') <= FUN.HAUL.MAX);
  for (const kind of ['helper', 'machine', 'mowe']) assert.equal(haulCoins(500, kind), 0, kind);
  assert.equal(haulCoins(150, 'cart', true), Math.round(haulCoins(150, 'cart') * FUN.HAUL.LOW));
  assert.ok(FUN.HAUL.MAX <= 96, 'a small pool: one draw call, no allocation');
});

test('goal: the confetti fits the shared pool and is smaller on Low', () => {
  assert.ok(FUN.GOAL.N <= CONFETTI.MAX / 2, 'room for the bell\'s two cannons in the same pool');
  assert.ok(FUN.GOAL.LOW_N < FUN.GOAL.N);
});

test('buy: your purchase rings the till a step higher each tier, the top tier adds a flourish, a mate\'s is one quiet ching', () => {
  const t1 = buyChime({ level: 1 }), t2 = buyChime({ level: 2 }), top = buyChime({ level: 3, top: true });
  assert.ok(t2.notes[0][0] > t1.notes[0][0]);
  assert.ok(top.notes.length > t2.notes.length, 'the flourish');
  const mate = buyChime({ level: 3, top: true, mine: false });
  assert.ok(mate.vol < t1.vol && mate.notes.length === 2);
  for (const { notes } of [t1, t2, top, mate]) for (const [f, t, d] of notes) assert.ok(f > 200 && f < 12000 && t >= 0 && d > 0 && t + d < 1.2, `${f} ${t} ${d}`);
  assert.ok(buyChime({ level: 40 }).notes[0][0] < 12000, 'a long row clamps');
});

test('gear: the tube clicks and the bucket plunks below the sweep blip; hands and the push picker stay quiet', () => {
  assert.equal(gearSound(0, 1), null);
  assert.equal(gearSound(1, 1), 'click');
  assert.equal(gearSound(2, 4), 'plunk');
  assert.equal(gearSound(3, 1), null, 'the push picker scoops many a frame: the sweep blip covers it');
  assert.equal(gearSound(1, SWEEP_SOUND.FROM, SWEEP_SOUND.FROM), null, 'the blip takes over at ×5');
  assert.equal(gearSound(2, SWEEP_SOUND.FROM - 1, SWEEP_SOUND.FROM), 'plunk');
  // The shop lines these make true.
  assert.match(SHOP_BY_ID.gear.tiers[1].desc, /Click/);
  assert.match(SHOP_BY_ID.shoes.tiers[0].desc, /squeak/);
});

test('squeak: loafers squeak when a walk stops, not on a twitch, not in sneakers, and not every step', () => {
  const st = {};
  let t = 0;
  const walk = (secs, shoes = 0) => { for (let i = 0; i < secs * 60; i++) { t += 1 / 60; assert.equal(stepSqueak(st, true, shoes, t, 1 / 60), false); } };
  walk(0.5); t += 1 / 60;
  assert.equal(stepSqueak(st, false, 0, t, 1 / 60), false, 'half a second of walking is a twitch');
  walk(1.2); t += 1 / 60;
  assert.equal(stepSqueak(st, false, 0, t, 1 / 60), true, 'a walk that stops squeaks');
  assert.equal(stepSqueak(st, false, 0, t + 0.1, 1 / 60), false, 'once per stop');
  walk(1.2); t += 1 / 60;
  assert.equal(stepSqueak(st, false, 0, t, 1 / 60), false, 'not within FUN.SQUEAK.GAP of the last one');
  t += FUN.SQUEAK.GAP; walk(1.2); t += 1 / 60;
  assert.equal(stepSqueak(st, false, 1, t, 1 / 60), false, 'sneakers never squeak');
});

test('gate: at most once per gap', () => {
  const g = {};
  assert.equal(gate(g, 10, 1.5), true);
  assert.equal(gate(g, 11, 1.5), false);
  assert.equal(gate(g, 11.6, 1.5), true);
});

test('main.js: the four hooks are live calls, and fun.js stays off the DOM and allocates nothing per frame', () => {
  const m = src('main.js'), f = src('fun.js');
  assert.match(m, /^\s+fun\.event\(e\);/m);
  assert.match(m, /fun\.pick\(\);/);
  assert.match(m, /fun\.hop\(stepJump\(jmp, dt, jumpPress, can\)\);/);
  assert.match(m, /^\s+fun\.tick\(dt, funSt\);/m);
  assert.doesNotMatch(f, /document\.|innerHTML|textContent|style\./, 'no DOM');
  const tick = f.slice(f.indexOf('function tick(dt, st)'));
  assert.doesNotMatch(tick.slice(0, tick.indexOf('\n  }\n')), /new |\{ \.\.\.|\[\]|=> \{/, 'no allocation in the frame tick');
});

test('yard numbers (map review R15): one per yard, on both faces of its sign and on its own lawn, clear of the pool', async () => {
  const { MAP } = await import('../web/js/map.js');
  const { YARD_NUMS, yardNumberSpots } = await import('../web/js/yardnumrules.js');
  const Y = MAP.YARDS, edges = [Y.zMax, ...Y.FENCES, Y.zMin], spots = yardNumberSpots(Y);
  assert.deepEqual(spots.map(s => s.n), [1, 2, 3, 4]);
  const hw = YARD_NUMS.LAWN.H * 0.67 / 2, hl = YARD_NUMS.LAWN.H / 2;   // the number lies along x (H) and across z (0.67 H)
  spots.forEach((s, i) => {
    assert.ok(s.lawn.z + hw < edges[i] && s.lawn.z - hw > edges[i + 1], `yard ${s.n}: its number is between its own fences`);
    assert.ok(s.sign.z < edges[i] && s.sign.z > edges[i + 1], `yard ${s.n}: its sign is in its own yard`);
    assert.ok(s.lawn.x - hl > Y.xMin && s.lawn.x + hl < Y.xMax, 'on the lawn, clear of the kerb and the net');
    const px = Math.max(Math.abs(s.lawn.x - Y.POOL.x) - hl, 0), pz = Math.max(Math.abs(s.lawn.z - Y.POOL.z) - hw, 0);
    assert.ok(Math.hypot(px, pz) > Y.POOL.r, `yard ${s.n}: clear of the paddling pool`);
    const gx = Math.max(Math.abs(s.lawn.x - Y.GNOME.x) - hl, 0), gz = Math.max(Math.abs(s.lawn.z - Y.GNOME.z) - hw, 0);
    assert.ok(Math.hypot(gx, gz) > 0.5, `yard ${s.n}: clear of the Gnome`);
  });
  assert.match(src('views/county.js'), /^\s+addYardNumbers\(statics, Y\);\r?\n\s+mergeStatic\(statics\);/m, 'added before the merge, so the numbers cost two draws');
});
