// Playthrough 4 C1: what a tap of the act button picks up on land (pure, so node can test it).
// Ball No. 1 rides in your hands outside the pocket, so it is checked before a full pocket.
// near: the nearest reachable ball (or null); carrying: pocket + pending; pocket: capacity; scoop: the push picker is on;
// holdingOne: you already carry Ball No. 1.
// Returns { grab: ball } | { full: true } | null.
export function actPick({ near, carrying, pocket, scoop = false, holdingOne = false }) {
  if (near?.kind === 'one') return holdingOne ? null : { grab: near };
  if (carrying >= pocket) return { full: true };
  if (scoop || !near) return null;
  return { grab: near };
}

// fb4 controls: ONE pick for the prompt and the press. Each button has an ordered list of what it can do; the HUD prompt
// names the first entry that applies and the press runs that same entry, so the prompt can never name one action while
// the press does another (the controls audit found three: a broken washer, a broken filler, Ball No. 1 beside Gary).
// main.js owns the entries (can / say / press); this file owns only the order, so node can test it.
//   USE      (RT / left click): what a press of the use button does, first applicable wins.
//   INTERACT (Ⓧ / E): what a press of the interact button does.
// A broken machine comes first, so its fix beats the working version's action (the filler's fill, the washer's crank).
// An entry whose press returns false (a venue view that did not take it) hands the press to the next one.
// fb4 controls (owner-approved map): Ⓧ / E works every fixed thing, RT / click only uses what is in your hand.
export const USE = ['view', 'dive', 'spray', 'swing', 'slash', 'pickup'];
export const INTERACT = ['leave', 'unlatch', 'view', 'chest', 'treasure', 'send', 'mend', 'chat', 'whistle', 'huddle', 'pour', 'garage', 'can', 'kitchen', 'crank', 'fill',
  'haul', 'tube', 'fieldret', 'deposit', 'station', 'board'];
// The first id in `order` that `can(id)` allows, or null.
export function pickFirst(order, can) {
  for (const id of order) if (can(id)) return id;
  return null;
}
