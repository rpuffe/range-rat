// The drinking game's rules (pure: no DOM, no three, no server). An opt-in mode for adults playing together.
// It is OFF unless a crew turns it on, and with it off nothing here runs. The server module (server/venues/drinks.mjs)
// feeds it things that already happen in the game; the view (web/js/views/drinks.js) shows what it decides.
//
// Two kinds of moment:
//   take: it happened to you, so you take a sip.
//   give: you earned a sip to hand out. You pick a crewmate; if you do not, it goes to the one the server drew at random.
//
// Pacing, in one place (LIMITS): nobody is told to drink more than once every GAP seconds or more than CAP times a
// shift, and nobody earns more than GIVE_CAP give-outs a shift. A Rat who is sitting out is never named in a moment and
// never earns one. The words say "sip" or "drink", never an amount.

export const LIMITS = Object.freeze({
  GAP: 45,        // seconds between two sips for one Rat
  CAP: 6,         // sips one Rat can be told to take in a shift
  GIVE_GAP: 30,   // seconds between two give-outs earned by one Rat
  GIVE_CAP: 6,    // give-outs one Rat can earn in a shift
  PICK_SECS: 8,   // how long the giver has to pick before the random draw stands
  HOLD_MAX: 30,   // the longest a give waits for a giver who is on a card or in the kitchen before the pick clock runs
  MAX_OUT: 64,    // names kept on the sitting-out list
});

// The rules, in the order the card shows them. Seven, on three ideas: you got wrecked, you wrecked a friend (takes),
// a hero moment (a give), and the two things the whole crew sees (the dragon and Gary). Every one is a moment the
// whole couch can see happen; nothing here is a chore done in a corner (the kitchen, the washer and the cabin door
// were rules once, and read as random). `crew`: it lands on everyone who is playing (each still under their own cap).
export const RULES = Object.freeze([
  { id: 'flat', kind: 'take', text: "A ball, MOW-E or Gary's cart flattens you" },   // not a customer off the Upper Deck
  { id: 'air', kind: 'take', text: 'You run out of air underwater' },
  { id: 'wreck', kind: 'take', text: 'You run over or knife a crewmate' },
  { id: 'dragon', kind: 'take', text: 'The dragon flies over and you grab no egg' },
  { id: 'garyfail', kind: 'take', crew: true, text: "The crew fails Gary's inspection: everyone" },
  { id: 'jackpot', kind: 'give', text: 'You hit a JACKPOT on the cart from a crew bay' },
  { id: 'chest', kind: 'give', text: 'You open the pond chest or bank a sunken treasure' },
]);
export const RULE_BY_ID = Object.freeze(Object.fromEntries(RULES.map(r => [r.id, r])));
export const SAFETY_LINE = 'Please drink responsibly. Water counts.';

// What the banner says. who: the drinker's name, or a list of names ('You' on their own screen, first); by: the
// giver's name, if it was given.
export function takeLine(ruleId, who, by = null) {
  const names = Array.isArray(who) ? who : [who], you = names[0] === 'You';
  if (by === 'You') return `You give ${names[0]} a sip`;
  if (by) return `${by} gives ${you ? 'you' : names[0]} a sip`;
  if (RULE_BY_ID[ruleId]?.crew) return 'Gary is not happy. Everyone takes a sip';
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return `${list} ${you || names.length > 1 ? 'take' : 'takes'} a sip`;
}
export const WHY = Object.freeze({
  flat: 'Knocked flat', air: 'Ran out of air', wreck: 'Flattened a crewmate', dragon: 'No dragon egg',
  garyfail: 'Failed the inspection', jackpot: 'Jackpot', chest: 'Pond treasure',
});

// ---- the saved part: { on, out } -------------------------------------------------------------------------------
// Any junk in (an old save has no key at all), a valid state out. Off unless the save says exactly `on: true`.
export function cleanSaved(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = Array.isArray(r.out) ? r.out.filter(n => typeof n === 'string' && n && n.length <= 32 && n !== '__proto__').slice(0, LIMITS.MAX_OUT) : [];
  return { on: r.on === true, out: [...new Set(out)] };
}

// ---- one crew's state ------------------------------------------------------------------------------------------
// on: the mode. out: the names sitting out. shift: this shift's clocks and tally, reset each morning.
export function createState(saved) {
  const s = cleanSaved(saved);
  return { on: s.on, out: new Set(s.out), shift: freshShift(), seq: 0 };
}
export function freshShift() {
  return { lastTake: new Map(), takes: new Map(), lastGive: new Map(), gives: new Map(), pending: [], tally: new Map(), dragon: null };
}
export const toSaved = st => (st.on || st.out.size ? { on: st.on, out: [...st.out] } : undefined);

// players: [{ id, name, online }] (humans only; the server leaves the hired help out).
const playing = (st, p) => !!p && p.online !== false && !st.out.has(p.name);
export const sittingOut = (st, name) => st.out.has(name);
export function setSitOut(st, name, on) {
  if (typeof name !== 'string' || !name || name === '__proto__') return false;
  if (!on) return st.out.delete(name);
  if (st.out.has(name) || st.out.size >= LIMITS.MAX_OUT) return false;
  st.out.add(name);
  st.shift.pending = st.shift.pending.filter(g => g.byName !== name);   // a give they had in hand goes with them
  return true;
}

// Can this Rat be told to drink right now? (the mode is on, they are playing, and both caps allow it)
export function canDrink(st, p, now) {
  if (!st.on || !playing(st, p)) return false;
  const sh = st.shift;
  if ((sh.takes.get(p.id) ?? 0) >= LIMITS.CAP) return false;
  return now - (sh.lastTake.get(p.id) ?? -Infinity) >= LIMITS.GAP;
}
const row = (st, p) => {
  let t = st.shift.tally.get(p.id);
  if (!t) st.shift.tally.set(p.id, t = { name: p.name, took: 0, gave: 0 });
  return t;
};
function land(st, p, now) {
  const sh = st.shift;
  sh.lastTake.set(p.id, now);
  sh.takes.set(p.id, (sh.takes.get(p.id) ?? 0) + 1);
  row(st, p).took += 1;
}

// A take rule fired for Rat p. Returns the moment to announce, or null (off, sitting out, capped, not a take rule).
export function take(st, ruleId, p, now) {
  const r = RULE_BY_ID[ruleId];
  if (!r || r.kind !== 'take' || !canDrink(st, p, now)) return null;
  land(st, p, now);
  return { k: 'sip', rule: ruleId, id: p.id };
}
// A crew rule fired: everyone who can drink does. Returns one moment naming them all, or null if nobody can.
export function takeAll(st, ruleId, players, now) {
  const r = RULE_BY_ID[ruleId];
  if (!r || r.kind !== 'take') return null;
  const ids = players.filter(p => canDrink(st, p, now)).map(p => { land(st, p, now); return p.id; });
  return ids.length ? { k: 'sip', rule: ruleId, ids } : null;
}

// Who a give from `by` could go to right now: everyone else who can drink.
export const targets = (st, by, players, now) => players.filter(p => p.id !== by.id && canDrink(st, p, now));

// A give rule fired for Rat `by`. Returns the offer to announce ({ k: 'give', n, by, to, rule, secs }), or null: the
// mode is off, they are sitting out or at their cap, or there is nobody who could take it (a solo
// Rat never gets a give-out they cannot use). rand: () => 0..1, for the stand-in pick.
export function offer(st, ruleId, by, players, now, rand = Math.random) {
  const r = RULE_BY_ID[ruleId], sh = st.shift;
  if (!st.on || !r || r.kind !== 'give' || !playing(st, by)) return null;
  if (sh.pending.some(g => g.by === by.id)) return null;   // one in hand at a time
  if ((sh.gives.get(by.id) ?? 0) >= LIMITS.GIVE_CAP) return null;
  if (now - (sh.lastGive.get(by.id) ?? -Infinity) < LIMITS.GIVE_GAP) return null;
  const pool = targets(st, by, players, now);
  if (!pool.length) return null;
  sh.lastGive.set(by.id, now);
  sh.gives.set(by.id, (sh.gives.get(by.id) ?? 0) + 1);
  const to = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))].id;
  const wait = pool.length > 1 ? LIMITS.PICK_SECS : 0;   // one Rat it could go to: nothing to pick, it goes now
  const g = { n: ++st.seq, by: by.id, byName: by.name, to, rule: ruleId, born: now, pick: wait > 0, until: now + wait };
  sh.pending.push(g);
  return { k: 'give', n: g.n, by: g.by, to: g.to, rule: ruleId, secs: wait };
}

// The giver moved the picker to another Rat. True if the choice was taken (it must be someone who can drink now).
export function choose(st, byId, toId, players, now) {
  const g = st.shift.pending.find(x => x.by === byId);
  if (!g || toId === byId) return false;
  const p = players.find(x => x.id === toId);
  if (!canDrink(st, p, now)) return false;
  g.to = toId;
  return true;
}
// The giver cannot pick right now (the kitchen, the chest or a card has their buttons): the pick clock starts over, so
// the choice is real once they are back. Bounded: HOLD_MAX seconds after the give was earned, the clock runs regardless.
export function hold(st, byId, now) {
  const g = st.shift.pending.find(x => x.by === byId);
  if (!g || !g.pick) return false;
  g.until = Math.max(g.until, Math.min(now, g.born + LIMITS.HOLD_MAX) + LIMITS.PICK_SECS);
  return true;
}

// Hand over every give whose time is up. Returns the moments ({ k: 'sip', rule, id, by, n }), or for a give nobody can
// take any more (they left, sat out, or were just given one), { k: 'pass', by, n }: it is dropped and nobody drinks.
// The giver's choice stands if that Rat can still drink; otherwise the draw is made again from who is left.
export function resolve(st, players, now, rand = Math.random, all = false) {
  const sh = st.shift, out = [];
  if (!sh.pending.length) return out;
  const keep = [];
  for (const g of sh.pending) {
    if (!all && now < g.until) { keep.push(g); continue; }
    const by = players.find(p => p.id === g.by) ?? { id: g.by, name: g.byName };
    let to = players.find(p => p.id === g.to);
    if (!canDrink(st, to, now)) {
      const pool = targets(st, by, players, now);
      to = pool.length ? pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))] : null;
    }
    if (!st.on || !to) { out.push({ k: 'pass', by: g.by, n: g.n }); continue; }
    land(st, to, now);
    row(st, by).gave += 1;
    out.push({ k: 'sip', rule: g.rule, id: to.id, by: g.by, n: g.n });
  }
  sh.pending = keep;
  return out;
}

// ---- the dragon's round ---------------------------------------------------------------------------------------
// The dragon drops a few eggs; a Rat who grabs one is safe, and once the last egg is gone (grabbed or popped), or
// everyone playing has one, each Rat with no egg takes a sip. One round at a time; the bell drops it and nobody drinks.
// players: who is on the range at the pass. A Rat who joins later is not judged in this round.
export function dragonStart(st, players = []) { if (st.on) st.shift.dragon = { eggs: new Set(), got: new Set(), who: new Set(players.map(p => p.id)), seen: 0 }; }
// A Rat reached an egg. It counts even if the game would not let them take it (a full pocket, the washer in hand).
export function dragonTouch(st, byId) { st.shift.dragon?.got.add(byId); }
export function dragonEgg(st, ballId) { const d = st.shift.dragon; if (d) { d.eggs.add(ballId); d.seen += 1; } }
// An egg left the field. byId: the Rat who took it, if one did. True if it was one of the round's eggs.
export function dragonGone(st, ballId, byId = null) {
  const d = st.shift.dragon;
  if (!d || !d.eggs.delete(ballId)) return false;
  if (byId != null) d.got.add(byId);
  return true;
}
// Is the round over? dropping: the dragon still has eggs to let go. Returns null while it is open (or when it ends
// with nothing to say), { k: 'safe' } when everyone playing has an egg, or the sip for those who have none.
export function dragonDone(st, players, now, dropping = false) {
  const d = st.shift.dragon;
  if (!d || dropping) return null;
  const missed = players.filter(p => playing(st, p) && d.who.has(p.id) && !d.got.has(p.id));
  if (d.seen && d.eggs.size && missed.length) return null;
  st.shift.dragon = null;
  if (!st.on || !d.seen) return null;   // a pass with no eggs is no round
  if (!missed.length) return { k: 'safe' };
  const ids = missed.filter(p => canDrink(st, p, now)).map(p => { land(st, p, now); return p.id; });
  return ids.length ? { k: 'sip', rule: 'dragon', ids } : null;
}

// The end-of-shift tally: [{ name, took, gave }], the busiest first; empty when nothing happened.
export function tally(st) {
  return [...st.shift.tally.values()].filter(t => t.took || t.gave).map(t => ({ name: t.name, took: t.took, gave: t.gave }))
    .sort((a, b) => b.took + b.gave - (a.took + a.gave) || a.name.localeCompare(b.name));
}
export function cleanTally(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(t => t && typeof t.name === 'string').slice(0, 8)
    .map(t => ({ name: t.name.slice(0, 32), took: Math.max(0, t.took | 0), gave: Math.max(0, t.gave | 0) }));
}

// ---- the picker (client) ---------------------------------------------------------------------------------------
// Step the highlighted Rat left or right through the list of ids. Wraps. A list of one stays put.
export function stepPick(ids, cur, dir) {
  if (!ids.length) return null;
  const i = ids.indexOf(cur);
  if (i < 0) return ids[0];
  return ids[(i + Math.sign(dir) + ids.length) % ids.length];
}
