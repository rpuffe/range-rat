// fb-gary: the horn huddle (pure rules + the real Crew).
import test from 'node:test';
import assert from 'node:assert/strict';
import { GATHER, GARY_SPEECH, GATHER_SIGNS, hornGap, newGather, stepGather, gatherBoard, hornShout, speechLine, gatherSign } from '../web/js/garyhorn.js';
import { Crew } from '../server/crew.mjs';
import { GARY, SIM } from '../web/js/sim.js';

const S = { x: 26, z: 10 };
const at = (id, x, z, movedAt = 1e6) => ({ id, x, z, movedAt });
const words = s => s.trim().split(/\s+/).length;

test('solo is instant: no horn, done at once', () => {
  const st = newGather(1);
  assert.equal(st.done, true); assert.equal(st.reason, 'solo');
  assert.deepEqual(stepGather(st, [at('a', -50, 40)], 0.1, S, 1e6), { horn: null, out: [] });
});
test('a crew: the first step blasts, then it repeats, getting more insistent (shorter gaps)', () => {
  const st = newGather(2), ps = [at('a', 26, 10), at('b', -20, 30)];
  const blasts = [];
  for (let i = 0; i < 400 && !st.done; i++) { const r = stepGather(st, ps, 0.1, S, 1e6); if (r.horn) blasts.push(+st.t.toFixed(1)); }
  assert.equal(blasts.length >= 5, true);
  const gaps = blasts.slice(1).map((t, i) => t - blasts[i]);
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] <= gaps[i - 1] + 0.11);
  assert.ok(hornGap(1) > hornGap(4) && hornGap(50) === GATHER.GAP_MIN);
});
test('it ends the moment the last Rat walks into the ring', () => {
  const st = newGather(2), ps = [at('a', 26, 10), at('b', -20, 30)];
  for (let i = 0; i < 30; i++) stepGather(st, ps, 0.1, S, 1e6);
  assert.equal(st.done, false); assert.equal(st.nIn, 1);
  ps[1].x = 30; ps[1].z = 12; stepGather(st, ps, 0.1, S, 1e6);
  assert.equal(st.done, true); assert.equal(st.reason, 'gathered');
});
test('everyone already there: done on the first step, no horn', () => {
  const st = newGather(2); const r = stepGather(st, [at('a', 26, 10), at('b', 27, 10)], 0.1, S, 1e6);
  assert.equal(st.done, true); assert.equal(st.reason, 'ready'); assert.equal(r.horn, null);
});
test('timeout: an absent Rat never blocks the crew past MAX', () => {
  const st = newGather(2), ps = [at('a', 26, 10), at('b', -20, 30)];
  let t = 0; while (!st.done && t < 100) { stepGather(st, ps, 0.1, S, 1e6); t += 0.1; }
  assert.equal(st.reason, 'timeout'); assert.ok(t <= GATHER.MAX + 0.2 && t >= GATHER.MAX - 0.2);
});
test('an idle (AFK) Rat counts as there after 20 s', () => {
  const st = newGather(2), ps = [at('a', 26, 10), at('b', -20, 30, 1e6 - 21_000)];
  stepGather(st, ps, 0.1, S, 1e6); assert.equal(st.done, true);
});
test('the blast reports who is still away, and the board shows the count', () => {
  const st = newGather(3), r = stepGather(st, [at('a', 26, 10), at('b', -20, 30), at('c', 27, 11)], 0.1, S, 1e6);
  assert.deepEqual(r.out, ['b']); assert.equal(gatherBoard({ gather: { nIn: 2, of: 3 } }), 'GARY · ALL TO THE RETURN · 2/3'); assert.equal(gatherBoard({}), null);
});
test('copy: 12 speech lines, all <= 8 words; signs <= 8 words; shouts exist', () => {
  assert.equal(GARY_SPEECH.length, 12);
  for (const l of [...GARY_SPEECH, ...GATHER_SIGNS]) assert.ok(words(l) <= 8, l);
  assert.equal(new Set(GARY_SPEECH).size, 12);
  assert.ok(hornShout(1) && hornShout(99) && speechLine(-1) && gatherSign(7));
});

// ---- the real Crew ----
function make(players = 1) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('HORN', { voiced: ['welcome', 'gary'], day: 5 }, { shiftSecs: 200, seed: 5, now: () => clock.t });
  const ps = []; for (let i = 0; i < players; i++) { const p = crew.join('R' + i); crew.connect(p); ps.push(p); }
  const tick = (dt = 0.1) => { clock.t += dt * 1000; for (const p of ps) p.movedAt = clock.t; crew.tick(dt); };
  crew.startShift();
  const quiet = () => { for (const m of crew.mats) m.next = 1e9; for (const k of Object.keys(crew.fixtures)) crew.fixtures[k] = 0; };
  quiet(); crew.shiftT = crew.shiftSecs * GARY.AT; tick();
  crew.gary.t = 0; tick();
  return { crew, ps, tick, quiet };
}
function run(m, until) { const ev = []; for (let i = 0; i < 6000 && m.crew.gary.phase !== 'done'; i++) { m.quiet(); m.tick(); ev.push(...m.crew.events); m.crew.events.length = 0; if (until?.(ev)) break; } return ev; }

test('crew: solo far from the return passes the huddle at once (no horn) and gets the Seal', () => {
  const m = make(1); m.ps[0].x = -30; m.ps[0].z = 40;
  const ev = run(m);
  assert.ok(!ev.some(e => e.t === 'garyHorn'));
  const v = ev.find(e => e.t === 'verdict'); assert.equal(v.huddle, true);
  assert.ok(ev.some(e => e.t === 'garySpeech'));
});
test('crew: with a Rat away he honks, then the speech, then the verdict; timeout makes it no-huddle', () => {
  const m = make(2); m.ps[0].x = SIM.STAND.x; m.ps[0].z = SIM.STAND.z; m.ps[1].x = -30; m.ps[1].z = 40;
  const ev = run(m);
  const horns = ev.filter(e => e.t === 'garyHorn');
  assert.ok(horns.length >= 5 && horns[0].out.includes(m.ps[1].id));
  const iSpeech = ev.findIndex(e => e.t === 'garySpeech'), iV = ev.findIndex(e => e.t === 'verdict');
  assert.ok(iSpeech > ev.lastIndexOf(horns.at(-1)) && iV > iSpeech);
  assert.equal(ev[iV].huddle, false);
  assert.ok(ev[iV].of === 2 && ev[iV].nIn === 1);
});
test('crew: the Rat walks in mid-honk: huddle passes and the horn stops', () => {
  const m = make(2); m.ps[0].x = SIM.STAND.x; m.ps[0].z = SIM.STAND.z; m.ps[1].x = -30; m.ps[1].z = 40;
  const ev = run(m, e => e.filter(x => x.t === 'garyHorn').length === 2);
  m.ps[1].x = SIM.STAND.x + 2; m.ps[1].z = SIM.STAND.z;
  ev.push(...run(m));
  assert.equal(ev.filter(e => e.t === 'garyHorn').length, 2);
  assert.equal(ev.find(e => e.t === 'verdict').huddle, true);
});
