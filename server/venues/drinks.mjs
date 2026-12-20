// The drinking game, server side (web/js/drinks/rules.js has the rules and the pacing). A venue module, so crew.mjs is
// untouched. It only listens: every trigger is something the game already does (a knockdown, a cart ping, a serve, an
// event some other code pushed). It never changes a ball, the cash, a timer or a goal, so with the mode off (the
// default) the game is exactly the game, and with it on the only thing added is `drinks` events and a small snapshot.
//
// Saved as save.mods.drinks: { on, out }. A save without the key loads with the mode off and nobody sitting out.
// Actions are { t: 'drinks', k }: `on` (v: turn the mode on or off, crew-wide), `out` (v: I am sitting this out),
// `to` (id: the Rat my give-out is aimed at), `wait` (I cannot pick yet: hold my give's clock). Events are { t: 'drinks', k }: `on`, `out`, `give` (an offer opened),
// `sip` (somebody drinks: id or ids, by if it was given), `pass` (a give-out nobody could take).
import { createState, freshShift, toSaved, take, takeAll, offer, choose, hold, resolve, tally, targets, setSitOut, sittingOut } from '../../web/js/drinks/rules.js';

const say = (crew, e) => crew.events.push({ t: 'drinks', ...e });
const KINDS = new Set(['on', 'out', 'to', 'wait']);
// The picker's aim is an absolute target sent on every press, so quick presses must all land: `to` is barely limited.
// It changes one field and says nothing to the crew, so it costs nothing to take them all.
const RATE = 0.4, RATE_BY = { to: 0 };   // seconds between two actions of one kind from one Rat
// The Rats who can be in a moment: people, online. The hired help never drinks.
const rats = crew => crew.online().map(p => ({ id: p.id, name: p.name, online: true }));
const rat = p => ({ id: p.id, name: p.name, online: p.online > 0 });
const secs = crew => crew.now() / 1000;
// The stand-in pick has its own dice (st.rand in tests): the game's seeded rng is never touched, so the range plays the same.
const rnd = st => st.rand ?? Math.random;
const live = (crew, st) => st.on && crew.phase === 'shift';

function gave(crew, st, ruleId, p) {
  if (!p || p.helper || !live(crew, st)) return;
  const o = offer(st, ruleId, rat(p), rats(crew), secs(crew), rnd(st));
  if (o) say(crew, o);
}
function took(crew, st, ruleId, p) {
  if (!p || p.helper || !live(crew, st)) return;
  const m = take(st, ruleId, rat(p), secs(crew));
  if (m) say(crew, m);
}

// The other modules' and crew.mjs's own events, read once each. crew.events is swapped for a new list at every flush,
// so the old list is finished off first: nothing pushed after this module's tick is missed.
function scan(crew, st) {
  if (st.list !== crew.events) { if (st.list) read(crew, st, st.list); st.list = crew.events; st.at = 0; }
  read(crew, st, crew.events);
}
function read(crew, st, list) {
  for (; st.at < list.length; st.at++) {
    const e = list[st.at];
    if (!live(crew, st) || !e || e.t === 'drinks') continue;
    if (e.t === 'gasp') took(crew, st, 'air', crew.players.get(e.id));
    else if (e.t === 'washed' && e.id != null) gave(crew, st, 'wash', crew.players.get(e.by));   // a named thing, not a hopper batch
    else if (e.t === 'chest' || (e.t === 'treasure' && e.phase === 'banked')) gave(crew, st, 'chest', crew.players.get(e.by));
    else if (e.t === 'shack' && e.k === 'in') gave(crew, st, 'shack', crew.players.get(e.id));
    else if (e.t === 'verdict' && e.fails > 1) { const m = takeAll(st, 'garyfail', rats(crew), secs(crew)); if (m) say(crew, m); }
  }
}
// The knock event does not say who was driving: the nearest driven cart is the one that did it.
function driverNear(crew, p) {
  let best = null, bd = 6;
  for (const c of crew.carts) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (c.driver && c.driver !== p.id && d < bd) { bd = d; best = c; } }
  return best ? crew.players.get(best.driver) : null;
}
function settle(crew, st, all = false) {
  if (!st.shift.pending.length) return;
  for (const m of resolve(st, rats(crew), secs(crew), rnd(st), all)) say(crew, m);
}
function rate(st, p, kind, now) {
  const k = `${kind}:${p.id}`;
  if (now - (st.clock.get(k) ?? -Infinity) < (RATE_BY[kind] ?? RATE)) return false;
  st.clock.set(k, now);
  return true;
}

export default {
  id: 'drinks',
  venue: 0,

  init(crew, saved) { return { ...createState(saved), clock: new Map(), list: null, at: 0, last: null }; },

  startShift(crew, st) { st.shift = freshShift(); st.last = null; st.clock.clear(); },

  tick(crew, st) {
    scan(crew, st);
    if (st.on) settle(crew, st);
  },

  // The bell: gives still in hand are handed over, and the tally is kept for the report.
  endShift(crew, st) {
    scan(crew, st);
    if (!st.on) return;
    settle(crew, st, true);
    st.last = tally(st);
  },

  knockDown(crew, st, p, by) {
    if (!live(crew, st) || p.helper) return;
    if (by == null) took(crew, st, 'bonk', p);
    else if (by === 'mower') took(crew, st, 'mowe', p);
    else if (by === 'cart') took(crew, st, 'roadkill', driverNear(crew, p));
  },

  // A paid ping: the shooter earns one, and on a jackpot so does whoever is driving.
  ping(crew, st, b, { prize, cart }) {
    gave(crew, st, 'ping', crew.players.get(b.by));
    if (prize === 'jackpot' && cart?.driver && cart.driver !== b.by) gave(crew, st, 'jackpot', crew.players.get(cart.driver));
  },

  serve(crew, st, p, { quality }) {
    if (quality === 'perfect') gave(crew, st, 'perfect', p);
    else if (quality === 'burnt') took(crew, st, 'burnt', p);
  },

  input(crew, st, p, a) {
    if (a.t !== 'drinks') return false;
    const now = secs(crew);
    if (!KINDS.has(a.k) || !rate(st, p, a.k, now)) return true;   // known kinds only: the clock's keys are ours, not the sender's
    if (a.k === 'on') {
      const on = a.v === true;
      if (on === st.on) return true;
      st.on = on;
      if (!on) { st.shift.pending = []; st.last = null; }   // off is off at once: nothing in hand. The caps stay, so off-and-on is no way round them
      crew.dirty = true;
      say(crew, { k: 'on', v: on, by: p.id });
    } else if (a.k === 'out') {
      const on = a.v === true;
      if (sittingOut(st, p.name) === on) return true;
      if (setSitOut(st, p.name, on)) { crew.dirty = true; say(crew, { k: 'out', id: p.id, v: on }); }
    } else if (a.k === 'to') {
      if (live(crew, st) && typeof a.id === 'string') choose(st, p.id, a.id, rats(crew), now);   // the snapshot's g[].to carries it
    } else if (a.k === 'wait') {
      if (live(crew, st)) hold(st, p.id, now);   // the giver's buttons are busy (an overlay, a card): the pick clock waits, bounded
    }
    return true;
  },

  // Nothing at all while the mode is off. On: who is sitting out, the gives in hand, and at the report the tally.
  snapshot(crew, st) {
    if (!st.on) return undefined;
    const out = crew.online().filter(p => st.out.has(p.name)).map(p => p.id);
    const now = secs(crew);
    // ok: who this give could go to right now, so the picker only offers names the server will take.
    const all = g0 => targets(st, { id: g0.by }, rats(crew), now).map(p => p.id);
    const g = st.shift.pending.map(x => ({ n: x.n, by: x.by, to: x.to, left: Math.max(0, +(x.until - now).toFixed(1)), ok: all(x) }));
    return { on: 1, ...(out.length ? { out } : {}), ...(g.length ? { g } : {}), ...(crew.phase === 'report' && st.last?.length ? { t: st.last } : {}) };
  },

  toSave(crew, st) { return toSaved(st); },
};
