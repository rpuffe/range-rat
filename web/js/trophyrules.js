// Wave 4 (trophy lane, design/fb4-trophy.md): the Rat Cabin's trophy shelf. The owner approved "a trophy shelf in the
// cabin window that fills with the end-of-day awards the crew has actually won".
// Pure: no DOM, no THREE (test/trophy.test.mjs). server/crew.mjs records the won set at the bell (wonAtBell, addTrophies)
// and keeps it in the save as `trophies`; views/cabin.js draws the shelf (views/trophyshelf.js); views/upgrades.js puts a
// beacon on the cabin and one feed line the morning after a new one.
//
// A category is one of the ten leader badges (badgerules.js). The crew wins it when a Rat holds that badge as the bell
// rings, or (for Big Spender) when the night's callouts name a BIG SPENDER. A trophy shows from the morning after: the
// won set is { badgeId: the day it was first won }, and a trophy is on the shelf once that day is past. Only won
// categories are drawn: no empty slots, no hint of what is left.
import { BADGES } from './badgerules.js';
import { SHACK } from './cabin.js';

// shape: 'cup' | 'plaque' | 'statue'; c: its colour (the badge's colour; the trims are gold and dark wood).
export const TROPHIES = Object.freeze({
  spent: { shape: 'cup', c: 0x3fae5a },      // money green
  cooked: { shape: 'statue', c: 0xe0463a },  // ketchup red
  hosed: { shape: 'cup', c: 0x3a8fd9 },      // water blue
  scrubbed: { shape: 'plaque', c: 0x9aa3ad },// steel
  carted: { shape: 'statue', c: 0xf2a330 },  // cart orange
  picked: { shape: 'cup', c: 0xf4f1e6 },     // golf-ball white
  pings: { shape: 'plaque', c: 0xd96bb0 },   // target pink
  dived: { shape: 'statue', c: 0x2bb3c0 },   // pond teal
  buckets: { shape: 'plaque', c: 0xb07a3a }, // bucket brown
  dealt: { shape: 'statue', c: 0x8a5bd9 },   // bruise purple
});
const IDS = BADGES.map(b => b.id);
export const MAX_TROPHIES = IDS.length;
export const SHELF_FROM_TIER = 2;   // cabin.js: tier 2 (Radio) puts in the lit window

// The categories won at this bell: every badge held (leaders: { badgeId: ratId }), and Big Spender when the callouts
// (beatrules.js) name a BIG SPENDER or a solo Rat bought something (a tie at the top leaves the badge with nobody).
export function wonAtBell(leaders = {}, calls = []) {
  const won = new Set(IDS.filter(id => leaders?.[id] != null));
  if ((calls ?? []).some(c => c?.title === 'BIG SPENDER' || /^YOU BOUGHT /.test(c?.title ?? ''))) won.add('spent');
  return IDS.filter(id => won.has(id));
}

// Record the categories won on `day` into `won` (in place); a category keeps the day it was first won. -> the new ids.
export function addTrophies(won, ids, day) {
  const fresh = [];
  for (const id of ids ?? []) if (TROPHIES[id] && won[id] == null) { won[id] = day | 0; fresh.push(id); }
  return fresh;
}

// The saved set: junk and unknown ids go; an old save reads empty.
export function cleanTrophies(saved) {
  const out = {};
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return out;
  for (const id of IDS) { const d = saved[id]; if (Number.isInteger(d) && d >= 1 && d <= 1e6) out[id] = d; }
  return out;
}

// What stands on the shelf on `day`: the ids won before today, oldest first (a new trophy goes on the end, so the old
// ones never move), then in badge order within a day.
export const shelfOf = (won, day) => IDS.filter(id => won?.[id] != null && won[id] < day)
  .sort((a, b) => won[a] - won[b] || IDS.indexOf(a) - IDS.indexOf(b));
// The trophies new on the shelf this morning (won at last night's bell).
export const newOnShelf = (won, day) => IDS.filter(id => won?.[id] != null && won[id] === day - 1);
export const trophyLine = n => (n > 1 ? `${n} new trophies for the Rat Cabin.` : 'A new trophy for the Rat Cabin.');

// The shelf's slots, filled in order: [{ row, dz }]. Two planks in the window (row 0 on its bottom rail, row 1 on its
// cross bar), six slots each, never on the window's centre post (dz 0). Each row fills from the middle out.
export const SLOT_DZ = Object.freeze([-0.11, 0.11, -0.29, 0.29, -0.47, 0.47]);
export const ROW_SLOTS = SLOT_DZ.length;
export const shelfLayout = n => Array.from({ length: Math.max(0, Math.min(MAX_TROPHIES, n | 0)) }, (_, i) => ({ row: Math.floor(i / ROW_SLOTS), dz: SLOT_DZ[i % ROW_SLOTS] }));
// The shelf is rebuilt only when this changes.
export const shelfKey = (ids, low) => `${low ? 'L' : 'H'}${ids.join(',')}`;

// ---- the morning news (views/upgrades.js) ---------------------------------------------------------------------------
// The morning after a new trophy, a beacon over the window (the upgradevis.js purchase-reveal pattern) and one feed line;
// nothing in the centre. Only once the cabin has its window (the trophy is really there to see), and only early in the
// shift, so a seat that joins mid-afternoon isn't told old news. s: the snapshot; tier: the cabin's. -> trophies to announce
export const NEWS_SECS = 30;
export const trophyNews = (s, tier) => (s?.phase === 'shift' && (s.shiftT ?? 0) < NEWS_SECS && tier >= SHELF_FROM_TIER ? newOnShelf(s.trophies, s.day).length : 0);
// The beacon's spot: just out from the window, the arrow over the porch roof.
export const TROPHY_AT = Object.freeze({ x: SHACK.x0 - 0.5, y: 2.4, z: (SHACK.WINDOW.z0 + SHACK.WINDOW.z1) / 2 });
