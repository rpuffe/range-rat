// Wave 4 (report lane, design/fb4-report.md): the goal card beside the shop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shopLayout, shopGoalRows, SIDE } from '../web/js/shoprules.js';

// ---- the goals panel beside the shop (shoprules.js) --------------------------------------------------------------
test('the goals panel fits beside the shop at 720p (3 columns); it gives way when the grid would drop under 2', () => {
  const at = (w, h, ts) => shopLayout({ w, h, font: Math.min(28, Math.max(16, 0.022 * Math.min(w, h))) * ts, goals: true });
  const p720 = at(1280, 720, 1);
  assert.ok(p720.side > 0);
  assert.equal(p720.grid.cols, 3);
  assert.ok(at(1920, 1080, 1).side > 0);
  const big = at(1280, 720, 1.5);
  assert.equal(big.side, 0, 'at 150% text the shop keeps the width');
  assert.ok(big.grid.cols >= 2);
  assert.equal(shopLayout({ w: 1280, h: 720, font: 16, goals: false }).side, 0);
  for (const ts of [1, 1.25, 1.5]) { const l = at(1280, 720, ts); assert.ok(l.side === 0 || l.grid.cols >= SIDE.MIN_COLS); }
});

test('the panel rows: a buy goal names its shop row until it is done', () => {
  const rows = shopGoalRows([
    { id: 'washer', kind: 'buy', done: false, text: 'Buy the ball washer', have: 0, need: 1 },
    { id: 'bank', kind: 'count', done: false, text: 'Bank 2,000 balls', have: 5, need: 2000 },
    { id: 'gutters', kind: 'buy', done: true, text: 'Buy the ball-return gutters', have: 1, need: 1 },
  ]);
  assert.deepEqual(rows.map(r => r.shop), ['washer', null, null]);
  assert.equal(rows[1].text, 'Bank 2,000 balls · 5 / 2,000');
  assert.equal(rows[2].text, 'Buy the ball-return gutters');
});
