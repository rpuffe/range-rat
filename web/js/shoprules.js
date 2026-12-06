// The shop modal's pure rules (owner feedback wave 2, the `ui` lane; design/ui-style.md, design/fb2-ui.md).
// No DOM, no THREE: test/shoprules.test.mjs runs them.
//
// The owner: "when you click open shop, it should be a new window over top of the thing so you can actually do stuff
// with the controller without scrolling. everything should fit on the screen at all times, no scrolling. maybe we can
// use right and left bump to page through different item types in the shop. We also see a ton of random shit with
// green checks after we buy them."
//
// So: rows are sorted into a few tabs by kind, each tab is cut into pages that fit the screen (shopGrid measures it),
// LB/RB (Q/E) step through every page of every tab, and a row that is maxed out leaves its tab for a compact Owned tab.

import { GOALS, goalLine } from './goals.js';   // wave 4 (report lane): the goals panel beside the shop

// The tabs, in order. A row id not listed here goes to 'range' (a new row still shows up somewhere).
export const TABS = Object.freeze([
  { id: 'crew', name: 'Crew' },
  { id: 'machines', name: 'Machines' },
  { id: 'carts', name: 'Carts' },
  { id: 'range', name: 'Range' },
  { id: 'owned', name: 'Owned' },
]);
const TAB_OF = {
  gear: 'crew', shoes: 'crew', hardhat: 'crew', mattress: 'crew', suit: 'crew',   // final sweep: all three armours on one tab
  helpers: 'crew', dive: 'crew', wand: 'crew', knife: 'crew',
  washer: 'machines', filler: 'machines', shed: 'machines', returns: 'machines', pond: 'machines', gutters: 'machines', service: 'machines', robot: 'machines',
  cart: 'carts', amph: 'carts', electric: 'carts', drones: 'carts', tether: 'carts',
  build: 'range', ads: 'range', amen: 'range', spruce: 'range', landmark: 'range', cabin: 'range', owner: 'range', poach: 'range',
};
export const tabOf = id => TAB_OF[id] ?? 'range';

// One row's state for the tile: 'buy' (you can pay now), 'poor' (not enough cash), 'locked' (a later venue or day),
// 'owned' (maxed out: it goes to the Owned tab). lvl: tiers bought; n: tiers that can be bought (tiers.length - 1).
export function rowState({ next, price, cash }) {
  if (!next) return 'owned';
  if (price == null) return 'locked';
  return price <= cash ? 'buy' : 'poor';
}

// How many tiles fit. w, h: the viewport in px; font: the root font size in px (it already carries the text-size
// setting). The panel keeps 5% off every edge (the TV safe area), its header, tab strip and hint bar take CHROME_EM,
// and a tile needs TILE_EM tall and COL_EM wide. Capped at 3 × 3: nine things at once is plenty to read from the couch.
export const GRID = Object.freeze({ MAX_W_EM: 62, SAFE: 0.05, CHROME_EM: 9.5, TILE_EM: 6.2, COL_EM: 16, GAP_EM: 0.6, PAD_EM: 2.4, MAX_COLS: 3, MAX_ROWS: 3, LINE_EM: 1.6 });
// side: em the goals panel takes beside the grid (0: none; shopLayout decides).
export function shopGrid({ w, h, font, side = 0 }) {
  const f = Math.max(1, Number(font) || 16);
  const innerW = Math.min((w * (1 - 2 * GRID.SAFE)) / f, GRID.MAX_W_EM + side) - GRID.PAD_EM - side, innerH = (h * (1 - 2 * GRID.SAFE)) / f - GRID.CHROME_EM;
  const cols = Math.max(1, Math.min(GRID.MAX_COLS, Math.floor((innerW + GRID.GAP_EM) / (GRID.COL_EM + GRID.GAP_EM))));
  const rows = Math.max(1, Math.min(GRID.MAX_ROWS, Math.floor((innerH + GRID.GAP_EM) / (GRID.TILE_EM + GRID.GAP_EM))));
  // The Owned tab is a compact list: one line a row, in as many columns as the tiles.
  const lines = Math.max(1, Math.floor(innerH / GRID.LINE_EM));
  return { cols, rows, per: cols * rows, ownedPer: cols * lines, ownedLines: lines };
}

// Cut the rows into sheets: one per page of each tab, in tab order. rows: [{ id, state, goal?, ... }] in shop order.
// Within a tab: what you can buy first, then what you can't afford yet, then what's locked (stable otherwise).
// The Owned tab lists every row with at least one tier bought (lvl > 0): maxed rows only show there.
// -> [{ tab, name, page, pages, rows }]
const RANK = { buy: 0, poor: 1, locked: 2 };
export function shopSheets(rows, grid) {
  const by = new Map(TABS.map(t => [t.id, []]));
  for (const r of rows) {
    if (r.state !== 'owned') by.get(tabOf(r.id)).push(r);
    if ((r.lvl ?? 0) > 0 || r.state === 'owned') by.get('owned').push(r);
  }
  const sheets = [];
  for (const t of TABS) {
    let list = by.get(t.id);
    if (!list.length) continue;
    if (t.id !== 'owned') list = list.map((r, i) => ({ r, i })).sort((a, b) => RANK[a.r.state] - RANK[b.r.state] || a.i - b.i).map(x => x.r);
    const per = t.id === 'owned' ? grid.ownedPer : grid.per;
    const pages = Math.max(1, Math.ceil(list.length / per));
    for (let p = 0; p < pages; p++) sheets.push({ tab: t.id, name: t.name, page: p, pages, rows: list.slice(p * per, (p + 1) * per) });
  }
  return sheets;
}

// The tab strip's badges: per tab, how many rows you can buy now and whether one is a ✦ goal you can buy.
export function tabBadges(sheets) {
  const out = new Map();
  for (const s of sheets) {
    const b = out.get(s.tab) ?? { tab: s.tab, name: s.name, buy: 0, goal: false, count: 0, first: sheets.indexOf(s) };
    for (const r of s.rows) { b.count++; if (s.tab !== 'owned' && r.state === 'buy') { b.buy++; if (r.goal) b.goal = true; } }
    out.set(s.tab, b);
  }
  return [...out.values()];
}

// Where the shop opens: the first page with a ✦ goal you can buy, else the first page with anything you can buy,
// else the first page.
export function startSheet(sheets) {
  const has = f => sheets.findIndex(s => s.tab !== 'owned' && s.rows.some(f));
  const g = has(r => r.state === 'buy' && r.goal);
  if (g >= 0) return g;
  const b = has(r => r.state === 'buy');
  return b >= 0 ? b : 0;
}

// LB / RB: step one page (wrapping). After a re-render the sheets may have changed (a row maxed out and left its
// tab): keepSheet finds the same tab and page again, or the nearest page of that tab, or the nearest sheet.
export const stepSheet = (i, d, n) => (n <= 0 ? 0 : (((i + d) % n) + n) % n);
export function keepSheet(prev, sheets) {
  if (!sheets.length) return 0;
  if (!prev) return 0;
  const same = sheets.findIndex(s => s.tab === prev.tab && s.page === prev.page);
  if (same >= 0) return same;
  let last = -1;
  sheets.forEach((s, i) => { if (s.tab === prev.tab) last = i; });
  if (last >= 0) return last;
  const order = TABS.findIndex(t => t.id === prev.tab);
  const after = sheets.findIndex(s => TABS.findIndex(t => t.id === s.tab) > order);
  return after >= 0 ? after : sheets.length - 1;
}

// Wave 4 (report lane): the owner: "we should have the goals to the side of the buy menu". While the shop is open the
// venue's goal card sits in a read-only panel beside the grid (no buttons: the pad's focus walk never lands on it). It
// takes SIDE_EM (and its gap); it shows only when the grid still gets 2 columns beside it (720p at normal text does:
// 3 columns; at 150% text the shop keeps the whole width instead).
export const SIDE = Object.freeze({ EM: 14, GAP_EM: 0.8, MIN_COLS: 2 });
export function shopLayout({ w, h, font, goals = false }) {
  if (goals) {
    const side = SIDE.EM + SIDE.GAP_EM, grid = shopGrid({ w, h, font, side });
    if (grid.cols >= SIDE.MIN_COLS) return { grid, side };
  }
  return { grid: shopGrid({ w, h, font }), side: 0 };
}

// The panel's rows: [{ id, text, done, shop }] from the card's rows (goals.js rowsOf). shop: the shop row a "buy" goal
// asks for (its tile wears ✦ GOAL; focusing that tile lights the goal). Only buy goals: a purchase is what ticks them.
export function shopGoalRows(rows) {
  return (rows ?? []).map(r => ({ id: r.id, text: goalLine(r).replace(/ · ✓$/, ''), done: !!r.done,
    shop: r.kind === 'buy' && !r.done ? GOALS[r.id]?.row ?? null : null }));
}
