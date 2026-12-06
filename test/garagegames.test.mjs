// fb4 games lane: the feel of the machine shop's minigames (web/js/garagegames.js, design/fb4-games.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../web/js/garagegames.js';
import { GARAGE, flowOf, gasFlow, tallyAdd, perfectFill } from '../web/js/garagerules.js';

const DT = 1 / 60;
// Pump at a steady `hz` full strokes a second for `secs`: seconds of flow, of green, and how often the hose kicked off.
function pumpAt(hz, secs = 6) {
  const s = M.newPump(); let flow = 0, green = 0, kicks = 0, next = 0, y = -1;
  for (let t = 0; t < secs; t += DT) {
    if (t >= next) { next += 1 / (2 * hz); y = -y; }
    const r = M.pumpStep(s, DT, M.strokeStep(s, y));
    if (r.kicked) kicks++; if (r.flow) flow += DT; if (r.green) green += DT;
  }
  return { flow, green, kicks };
}

test('the pump: a steady two strokes a second sits in the green; mashing kicks the hose off; dawdling trickles', () => {
  const steady = pumpAt(2), mash = pumpAt(3.5), slow = pumpAt(0.75);
  assert.ok(steady.green / steady.flow > GARAGE.PERFECT_SWEET, `steady: ${steady.green.toFixed(2)} of ${steady.flow.toFixed(2)} s green`);
  assert.equal(steady.kicks, 0);
  assert.ok(mash.kicks >= 2, 'mashing blows the hose off');
  assert.ok(mash.green / mash.flow < GARAGE.PERFECT_SWEET, 'and is never a PERFECT fill');
  assert.equal(slow.green, 0, 'too slow: no green');
  assert.ok(slow.flow > 0, 'but it still trickles in: never a softlock');
});

test('the pump: a fill takes seconds, not minutes, and a can is quicker', () => {
  // half a tank at the steady rhythm, the flow the card shows (the server's sum: flowOf)
  const s = M.newPump(); let fuel = 0.5, t = 0, next = 0, y = -1;
  for (; fuel < 1 && t < 30; t += DT) {
    if (t >= next) { next += 0.25; y = -y; }
    const r = M.pumpStep(s, DT, M.strokeStep(s, y));
    if (r.flow) fuel += flowOf(DT, r.green ? DT : 0);
  }
  assert.ok(t < 4.5, `half a tank in ${t.toFixed(1)} s`);
  assert.ok(Math.abs(flowOf(1, 0.5) - gasFlow(1, 0.5, 1)) < 1e-12, 'the card and the server use one flow');
});

test('the handle counts half-strokes end to end, and the first end from rest is free', () => {
  const s = M.newPump();
  assert.deepEqual([0, -1, -0.3, 0.9, 1, 0.2, -0.8, 0.4, -0.6].map(y => M.strokeStep(s, y)), [0, 0, 0, 1, 0, 0, 1, 0, 0]);
});

test('PERFECT: the card keeps the server\'s tally', () => {
  const t = { amt: 0, sweet: 0 };
  tallyAdd(t, 0.2, 0.4, 0.4); tallyAdd(t, 0.1, 0.4, 0);
  assert.ok(Math.abs(t.sweet / t.amt - 2 / 3) < 1e-9);
  assert.ok(perfectFill(t));
});

test('the bolt: a full turn either way is a step, a quick one clean; WASD in turn spins it too', () => {
  const s = M.newSpin(); const out = [];
  for (let k = 0; k <= 120; k++) { const a = (k / 60) * Math.PI * 2, q = M.spinStep(s, Math.cos(a), Math.sin(a), 0.6 / 60); if (q) out.push(q); }
  assert.deepEqual(out, ['good', 'good']);
  const slow = M.newSpin(); const o2 = [];
  for (let k = 0; k <= 60; k++) { const a = -(k / 60) * Math.PI * 2, q = M.spinStep(slow, Math.cos(a), Math.sin(a), 2 / 60); if (q) o2.push(q); }
  assert.deepEqual(o2, ['ok'], 'a slow turn the other way still counts');
  // keyboard: W, D, S, A, W (x right, y down)
  const kb = M.newSpin(); const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0], [0, -1]];
  assert.deepEqual(dirs.map(([x, y]) => M.spinStep(kb, x, y, 0.15)), [null, null, null, null, 'good']);
  // W then S is a jump: no progress; a centred stick keeps the angle
  const j = M.newSpin(); M.spinStep(j, 0, -1, 0.1); M.spinStep(j, 0, 1, 0.1); M.spinStep(j, 0, 0, 0.1);
  assert.equal(j.acc, 0);
});

test('the jack: LT, RT in turn; each swap a step, quick ones clean, holding one side does nothing', () => {
  const s = M.newJack();
  assert.deepEqual([[-1, 0.1], [-1, 0.1], [1, 0.2], [-1, 0.3], [0, 0.5], [1, 0.5]].map(([side, dt]) => M.jackStep(s, side, dt)), [null, null, 'good', 'good', null, 'ok']);
});

test('the dent: the ring lands on it two-thirds through; knock then and it is clean', () => {
  assert.equal(M.knockQ(M.ringPhase(M.KNOCK.PERIOD * 2 / 3)), 'good');
  assert.equal(M.knockQ(M.ringPhase(0.05)), 'ok');
  assert.equal(M.knockQ(M.ringPhase(M.KNOCK.PERIOD * 0.97)), 'ok');
  assert.ok(M.KNOCK.HIT[1] - M.KNOCK.HIT[0] >= 0.15, 'a fair window on a TV with pad lag');
});

test('co-op: a crew of four spreads over four spots by itself, and skips the done ones', () => {
  const none = () => false;
  assert.deepEqual([0, 1, 2, 3].map(r => M.pickSpot(4, r, none, none)), [0, 1, 2, 3]);
  assert.equal(M.pickSpot(2, 3, none, none), 1);
  assert.equal(M.pickSpot(3, 0, i => i === 0, none), 1);
  assert.equal(M.pickSpot(3, 0, none, i => i < 2), 2, 'a mate is on the first two');
  assert.equal(M.pickSpot(2, 0, i => i === 1, () => true), 0, 'everyone busy: help on the first undone');
  assert.equal(M.pickSpot(2, 0, () => true, none), -1);
});

test('the pump\'s rate limit: two reports that arrive bunched up both count, and nobody beats the clock', async () => {
  const { gasBank, GARAGE: GR } = await import('../web/js/garagerules.js');
  // 0.8 s pass, then two 0.4 s reports land together
  let b = 0, r = gasBank(b, 0.8, 0.4); b = r.bank;
  assert.ok(gasFlow(0.4, 0, r.allow) >= flowOf(0.4, 0) - 1e-12);
  r = gasBank(b, 0, 0.4); b = r.bank;
  assert.ok(Math.abs(gasFlow(0.4, 0, r.allow) - flowOf(0.4, 0)) < 1e-12, 'the second one counts in full');
  // a liar sending 2.5 s every 0.1 s gets about the clock's worth, not more
  let total = 0; b = 0;
  for (let i = 0; i < 100; i++) { const q = gasBank(b, 0.1, 2.5); b = q.bank; total += gasFlow(2.5, 0, q.allow); }
  assert.ok(total <= flowOf(10 + GR.GAS_SLACK, 0) + 1e-9, `${total} of ${flowOf(10, 0)}`);
});
