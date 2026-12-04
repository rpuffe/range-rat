// Wave 2, the `ui` lane: the shop modal's tabs, pages and grid (web/js/shoprules.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TABS, tabOf, rowState, shopGrid, shopSheets, tabBadges, startSheet, stepSheet, keepSheet, GRID } from '../web/js/shoprules.js';
import { SHOP } from '../web/js/sim.js';

test('every shop row has a tab (no row silently falls into Owned)', () => {
  for (const item of SHOP) assert.ok(['crew', 'machines', 'carts', 'range'].includes(tabOf(item.id)), item.id);
  assert.equal(tabOf('some-new-row'), 'range');
  assert.equal(TABS.at(-1).id, 'owned');
});

test('row state: maxed is owned, no price is locked, then buy or poor by cash', () => {
  assert.equal(rowState({ next: null, price: 10, cash: 99 }), 'owned');
  assert.equal(rowState({ next: {}, price: null, cash: 99 }), 'locked');
  assert.equal(rowState({ next: {}, price: 99, cash: 99 }), 'buy');
  assert.equal(rowState({ next: {}, price: 100, cash: 99 }), 'poor');
});

test('the grid fits the TV safe area at 720p and 1080p, at every text size', () => {
  for (const [w, h] of [[1280, 720], [1920, 1080], [3840, 2160]]) {
    for (const ts of [1, 1.25, 1.5]) {
      const font = Math.min(28, Math.max(16, 0.022 * Math.min(w, h))) * ts;
      const g = shopGrid({ w, h, font });
      assert.ok(g.cols >= 1 && g.cols <= GRID.MAX_COLS && g.rows >= 1 && g.rows <= GRID.MAX_ROWS, `${w}x${h}@${ts}`);
      const needH = (GRID.CHROME_EM + g.rows * GRID.TILE_EM + (g.rows - 1) * GRID.GAP_EM) * font;
      assert.ok(needH <= h * (1 - 2 * GRID.SAFE) + 1, `${w}x${h}@${ts}: ${needH} tall`);
      assert.ok(g.ownedPer >= g.per, 'the compact Owned list holds at least a page of tiles');
    }
  }
  assert.deepEqual([shopGrid({ w: 1920, h: 1080, font: 23.76 }).cols, shopGrid({ w: 1920, h: 1080, font: 23.76 }).rows], [3, 3]);
});

const R = (id, state, extra = {}) => ({ id, state, lvl: 0, ...extra });
test('sheets: tabs in order, buyable first, maxed rows only in Owned, pages of grid.per', () => {
  const rows = [R('gear', 'owned', { lvl: 3 }), R('shoes', 'poor', { lvl: 1 }), R('hardhat', 'buy'), R('helpers', 'locked'), R('dive', 'buy'), R('cart', 'buy'), R('ads', 'poor')];
  const sheets = shopSheets(rows, { per: 2, ownedPer: 10 });
  assert.deepEqual(sheets.map(s => `${s.tab}${s.page}/${s.pages}`), ['crew0/2', 'crew1/2', 'carts0/1', 'range0/1', 'owned0/1']);
  assert.deepEqual(sheets[0].rows.map(r => r.id), ['hardhat', 'dive']);
  assert.deepEqual(sheets[1].rows.map(r => r.id), ['shoes', 'helpers']);
  assert.ok(!sheets.slice(0, -1).some(s => s.rows.some(r => r.id === 'gear')), 'a maxed row leaves its tab');
  assert.deepEqual(sheets.at(-1).rows.map(r => r.id), ['gear', 'shoes'], 'Owned: maxed and part-bought rows');
  assert.deepEqual(shopSheets([], { per: 4, ownedPer: 4 }), []);
});

test('badges, the start page, paging and keeping your page after a buy', () => {
  const rows = [R('gear', 'poor'), R('cart', 'buy'), R('ads', 'buy', { goal: true }), R('shoes', 'owned', { lvl: 3 })];
  const sheets = shopSheets(rows, { per: 9, ownedPer: 9 });
  const b = tabBadges(sheets);
  assert.deepEqual(b.map(x => [x.tab, x.buy, x.goal]), [['crew', 0, false], ['carts', 1, false], ['range', 1, true], ['owned', 0, false]]);
  assert.equal(sheets[startSheet(sheets)].tab, 'range', 'a ✦ goal you can buy first');
  assert.equal(sheets[startSheet(shopSheets([R('gear', 'poor'), R('cart', 'buy')], { per: 9, ownedPer: 9 }))].tab, 'carts');
  assert.equal(startSheet(shopSheets([R('gear', 'poor')], { per: 9, ownedPer: 9 })), 0);
  assert.equal(stepSheet(0, -1, 4), 3); assert.equal(stepSheet(3, 1, 4), 0); assert.equal(stepSheet(0, 1, 0), 0);
  // The carts page empties (the cart maxed out): you stay near it, on the next tab along.
  const after = shopSheets([R('gear', 'poor'), R('cart', 'owned', { lvl: 4 }), R('ads', 'buy')], { per: 9, ownedPer: 9 });
  assert.equal(after[keepSheet({ tab: 'carts', page: 0 }, after)].tab, 'range');
  assert.equal(after[keepSheet({ tab: 'crew', page: 3 }, after)].tab, 'crew', 'a page that is gone: that tab\'s last page');
  assert.equal(keepSheet(null, after), 0);
});

test('final sweep: the three armours (hard hat, mattress, suit) share the Crew tab', async () => {
  const { tabOf } = await import('../web/js/shoprules.js');
  for (const id of ['hardhat', 'mattress', 'suit']) assert.equal(tabOf(id), 'crew', id);
});
