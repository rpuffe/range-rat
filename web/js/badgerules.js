// Wave 4 (report lane): live leader badges. The owner: "an icon near the name of the person who is doing the most of
// some type of activity. like kitchen, ball picker, spender, washer". Cosmetic only (the owner's call): an icon by the
// name in the crew list and over the Rat's head, and a glow; no gameplay buff.
// Pure: no DOM, no THREE (test/report4.test.mjs). server/crew.mjs picks the leaders every LEADER_SECS from each Rat's
// day counters (p.shift, reset every morning) and today's spending (spendrules.js).
//
// A badge needs at least `min` (nobody leads with 1 ball). The holder keeps it on a tie; a challenger must pass them.
// A tie at the top with no holder there gives it to nobody yet. Solo works the same way: every badge is yours, but only
// for the jobs you are actually doing.

import { shortMoney } from './bvtext.js';

// { id (also the stat key), min, icon, name, line(n) }. Order matters: the first badge a Rat holds is their end-of-day callout.
export const BADGES = Object.freeze([
  { id: 'spent', min: 1, icon: '💰', name: 'Big Spender', line: n => `${shortMoney(n)} spent` },
  { id: 'cooked', min: 3, icon: '🌭', name: 'Kitchen Boss', line: n => `${n} portions cooked` },
  { id: 'hosed', min: 5, icon: '💦', name: 'Washer Ace', line: n => `${n} sprays and cleans` },
  { id: 'scrubbed', min: 10, icon: '🔧', name: 'Crank Champ', line: n => `${n.toLocaleString('en-US')} balls cranked clean` },
  { id: 'carted', min: 20, icon: '🚜', name: 'Cart Hauler', line: n => `${n.toLocaleString('en-US')} balls scooped by cart` },
  { id: 'picked', min: 20, icon: '⛳', name: 'Ball Picker', line: n => `${n.toLocaleString('en-US')} balls picked` },
  { id: 'pings', min: 3, icon: '🎯', name: 'Cart Sniper', line: n => `${n} cart pings` },
  { id: 'dived', min: 3, icon: '🌊', name: 'Pond Diver', line: n => `${n} dives for balls` },
  { id: 'buckets', min: 3, icon: '🧺', name: 'Bucket Brigade', line: n => `${n} buckets filled` },
  { id: 'dealt', min: 2, icon: '💥', name: 'Rat Flattener', line: n => `${n} Rats knocked flat` },
]);
export const BADGE_BY_ID = Object.freeze(Object.fromEntries(BADGES.map(b => [b.id, b])));
export const LEADER_SECS = 2;
export const MAX_SHOWN = 4;   // icons over a head: the first four in BADGES order

const num = v => (Number.isFinite(+v) ? +v : 0);

// rats: [{ id, stats: { picked, cooked, ..., spent } }]; prev: { badgeId: ratId }. -> { badgeId: ratId } (holders only).
export function leadersOf(rats, prev = {}) {
  const out = {};
  for (const b of BADGES) {
    const vals = rats.map(r => ({ id: r.id, v: num(r.stats?.[b.id]) })).filter(x => x.v >= b.min);
    if (!vals.length) continue;
    const top = Math.max(...vals.map(x => x.v));
    const atTop = vals.filter(x => x.v === top);
    const held = prev[b.id];
    if (atTop.some(x => x.id === held)) out[b.id] = held;
    else if (atTop.length === 1) out[b.id] = atTop[0].id;
    else if (vals.some(x => x.id === held)) out[b.id] = held;   // two challengers tied past the holder: no change yet
  }
  return out;
}

// The badges that changed hands to someone (a badge going to nobody, as every morning, is silent): [{ id, by }].
export const badgeGains = (prev = {}, next = {}) => BADGES.filter(b => next[b.id] && next[b.id] !== prev[b.id]).map(b => ({ id: b.id, by: next[b.id] }));

// One Rat's badges, in BADGES order: ['cooked', 'picked'].
export const badgesOf = (leaders, ratId) => BADGES.filter(b => leaders?.[b.id] === ratId).map(b => b.id);
export const iconsOf = (leaders, ratId, max = MAX_SHOWN) => badgesOf(leaders, ratId).slice(0, max).map(id => BADGE_BY_ID[id].icon).join('');

// fb4 answers (owner): a crown for whoever holds the most badges (cosmetic, like the badges). It needs a crew of two or
// more (solo, every badge is yours anyway), at least two badges, and a clear lead: a tie at the top crowns nobody.
// leaders: { badgeId: ratId }; rats: how many Rats are on the crew. -> the crowned Rat's id, or null.
export const CROWN = '👑';
export function crownOf(leaders, rats) {
  if (!(rats >= 2)) return null;
  const n = new Map();
  for (const b of BADGES) { const id = leaders?.[b.id]; if (id != null) n.set(id, (n.get(id) ?? 0) + 1); }
  let best = null, top = 1, tie = false;
  for (const [id, k] of n) { if (k > top) { best = id; top = k; tie = false; } else if (k === top && best != null) tie = true; }
  return tie ? null : best;
}
// A Rat's row over their head and in the crew list: the crown first (if theirs), then their badges.
export const rowOf = (leaders, ratId, rats) => (crownOf(leaders, rats) === ratId ? ['crown', ...badgesOf(leaders, ratId)] : badgesOf(leaders, ratId));
export const rowIcons = (leaders, ratId, rats, max = MAX_SHOWN) => rowOf(leaders, ratId, rats).slice(0, max).map(id => (id === 'crown' ? CROWN : BADGE_BY_ID[id].icon)).join('');

// The feed note (no centre text): "Sam took 🌭 Kitchen Boss" / "You took 🌭 Kitchen Boss".
export const gainNote = (id, who) => `${who} took ${BADGE_BY_ID[id]?.icon ?? ''} ${BADGE_BY_ID[id]?.name ?? id}`;
