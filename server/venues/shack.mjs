// The Rat Shack, server side: the inside of the Rat Cabin (web/js/shack/rules.js has the rules and the why).
// A venue module, so crew.mjs is untouched. It owns four things:
//   1. who is inside. A Rat inside stands at the cabin's own spot in the range (held to its footprint), so balls, carts
//      and MOW-E still reach them. Going in and out is asked for, checked here, and placed here.
//   2. the clubhouse purchases: cosmetic, crew-wide, every one validated and paid for here.
//   3. the shared switches (the TV, the fridge door), the seats and the one-off sounds, for whoever is inside.
//   4. the Shack's memory (web/js/shack/history.js): the day each milestone was reached and a few per-Rat counters.
// Saved as save.mods.shack: { own, pick, hist, rats }. A save without it loads as an empty Shack; the milestones it had
// already passed are stamped day 0 the first time the module looks.
//
// The no-exploit rules, in one place:
//   - nothing pauses, nothing pays and nothing is safer inside: a knockdown lands as usual and throws you out the door;
//   - the Shack shuts while MOW-E's fight is live, and at the bell;
//   - you get in only at the door, on foot, standing, mid-shift; you come out only onto the porch;
//   - inside, the server holds you to the cabin's footprint, so a seat inside cannot claim to be anywhere else.
import { cabinTier } from '../../web/js/cabin.js';
import { bossLive } from '../../web/js/mowe.js';
import { DOOR, SEATS, TOGGLES, PULSES, RATE, CHOICE, ITEM_BY_ID, shackOpen, nearDoor, inBounds, clampWorld, cleanOwn, cleanPick,
  buyBlock, priceOf, ownBits, optionId, toggleBit, cleanScore } from '../../web/js/shack/rules.js';
import { cleanHist, cleanRats, freshRat, addShift, stampHistory, bookOf } from '../../web/js/shack/history.js';

const cents = v => Math.round(v * 100) / 100;
const say = (crew, e) => crew.events.push({ t: 'shack', ...e });
const KINDS = new Set(['in', 'out', 'buy', 'pick', 'tog', 'pulse', 'sit', 'score']);
const MAX_RATS = 64, BOOK_NAMES = 12, BOOK_REACH = 24;
// A Rat's record by name. Names are the players' own text, so only an own key is ever read, `__proto__` is never
// written, and the table stops growing at MAX_RATS (a name past that gets a record that is not kept).
function ratOf(st, name) {
  if (Object.hasOwn(st.rats, name)) return st.rats[name];
  if (name === '__proto__' || Object.keys(st.rats).length >= MAX_RATS) return freshRat();
  return (st.rats[name] = freshRat());
}

// The crew's facts for the milestones. live: the shift is still running, so today's counts are not in the totals yet.
export function factsOf(crew, live = crew.phase === 'shift') {
  const t = crew.totals ?? {}, s = live ? crew.stats ?? {} : {};
  const sum = k => (Number(t[k]) || 0) + (Number(s[k]) || 0);
  return { day: crew.day, venue: crew.venue, endless: !!crew.endless, deposited: sum('deposited'), cash: sum('cash'), knockdowns: sum('knockdowns'),
    runOver: sum('runOver'), lostPremium: sum('lostPremium'), tame: !!crew.moweSt?.tame, encore: !!crew.moweSt?.encore,
    lostFound: crew.lostFound?.length ?? 0, chests: crew.caveChests ?? 0, commendations: crew.commendations ?? 0, stars: crew.stars ?? 0, ballOne: !!crew.glassCase };
}
// An older save's first look: stamp what it had already done as day 0. Lazy, because init runs before the crew is whole.
function ensure(crew, st) {
  if (!st.backfill) return;
  st.backfill = false;
  stampHistory(st.hist, factsOf(crew), crew.day, true);
}
const online = p => !!p && p.online > 0;
function putOut(crew, st, p, why) {
  if (!st.in.delete(p.id)) return;
  p.x = DOOR.OUT.x; p.z = DOOR.OUT.z; p.movedAt = crew.now();
  crew.dirty = true;
  say(crew, { k: 'out', id: p.id, ...(why ? { why } : {}) });
}
const shut = crew => crew.phase !== 'shift' || bossLive(crew.mower) || !shackOpen(crew.up);
const mayEnter = (crew, p) => !shut(crew) && !(p.down > 0) && !crew.driving(p) && !p.diving && !p.one && nearDoor(p);
// One Rat's action clocks, one per kind of action: at most one of a kind every RATE.ACT s, so a held button cannot flood
// the crew's events and a `sit` sent in the same breath as an `out` cannot swallow it.
function rate(st, p, now, key = 'act', secs = RATE.ACT) {
  const k = `${key}:${p.id}`, last = st.clock.get(k) ?? -Infinity;
  if ((now - last) / 1000 < secs) return false;
  st.clock.set(k, now);
  return true;
}

function buy(crew, st, p, id) {
  if (typeof id !== 'string') return;
  const f = { tier: cabinTier(crew.up), venue: crew.venue, endless: crew.endless, cash: crew.cash, crewSize: crew.onlineCount() };
  if (buyBlock(st.own, id, f)) return;
  const it = ITEM_BY_ID[id], price = priceOf(it, f.crewSize);
  crew.cash = cents(crew.cash - price);
  st.own.add(id);
  if (Object.hasOwn(CHOICE, it.slot)) st.pick[it.slot] = id.slice(it.slot.length + 1);   // a new floor goes straight down
  crew.dirty = true;
  say(crew, { k: 'buy', id, by: p.id, price });
}
function pick(crew, st, slot, key) {
  if (!Object.hasOwn(CHOICE, slot) || typeof key !== 'string') return;
  if (key !== CHOICE[slot] && !st.own.has(optionId(slot, key))) return;
  if (st.pick[slot] === key) return;
  st.pick[slot] = key; crew.dirty = true;
}
function sit(crew, st, p, n) {
  if (!Number.isInteger(n) || n < -1 || n >= SEATS.length) return;
  if (n >= 0) for (const [id, seat] of st.in) if (seat === n && id !== p.id) return;   // taken
  st.in.set(p.id, n); crew.dirty = true;
}
function score(crew, st, p, game, n) {
  const v = cleanScore(game, n);
  if (v == null) return;
  const r = ratOf(st, p.name);
  if (v <= r[game]) return;
  r[game] = v; crew.dirty = true;
  say(crew, { k: 'best', by: p.id, g: game, n: v });
}
// The book for a Rat walking in: the crew's history, and the records of whoever is here plus the longest-serving names.
function book(crew, st) {
  const here = [...crew.players.values()].filter(p => p.online > 0 && !p.helper).map(p => p.name);
  const days = n => (Object.hasOwn(crew.careerByName, n) ? crew.careerByName[n].days : 0) || 0;
  const rest = [...new Set([...Object.keys(crew.careerByName), ...Object.keys(st.rats)])].filter(n => !here.includes(n)).sort((a, b) => days(b) - days(a) || (a < b ? -1 : 1));
  const names = [...here, ...rest].slice(0, BOOK_NAMES), pickOf = src => Object.fromEntries(names.filter(n => Object.hasOwn(src, n)).map(n => [n, src[n]]));
  return bookOf({ day: crew.day, facts: factsOf(crew), hist: st.hist, career: pickOf(crew.careerByName), rats: pickOf(st.rats), trophies: crew.trophies });
}

export default {
  id: 'shack',
  venue: 0,

  init(crew, saved) {
    const own = cleanOwn(saved?.own);
    return { own, pick: cleanPick(saved?.pick, own), hist: cleanHist(saved?.hist), rats: cleanRats(saved?.rats),
      backfill: !saved || typeof saved !== 'object' || !saved.hist,
      in: new Map(), on: 0, clock: new Map() };   // in: playerId -> seat (-1: on their feet); on: the TOGGLES bits
  },

  startShift(crew, st) {
    ensure(crew, st);
    st.in.clear(); st.on = 0; st.clock.clear();
  },

  // Every tick: anyone inside who may no longer be (down, driving, gone, the bell, MOW-E's fight) is put out the door.
  tick(crew, st) {
    if (!st.in.size) return;
    const closed = shut(crew);
    for (const id of [...st.in.keys()]) {
      const p = crew.players.get(id);
      if (!online(p)) { st.in.delete(id); crew.dirty = true; continue; }
      if (closed) putOut(crew, st, p, bossLive(crew.mower) ? 'boss' : 'bell');
      else if (p.down > 0 || crew.driving(p) || p.diving) putOut(crew, st, p, 'down');
      else if (!inBounds(p, 1.5)) { st.in.delete(id); crew.dirty = true; say(crew, { k: 'out', id }); }   // moved by the game (a clock-in spot): just let go
    }
  },

  // The bell: fold the shift into each Rat's record, date any new milestone, empty the room.
  endShift(crew, st) {
    ensure(crew, st);
    for (const p of crew.players.values()) {
      if (p.helper || (!p.online && !(p.shift?.banked || p.shift?.cash))) continue;   // the same Rats careerByName counts
      addShift(ratOf(st, p.name), p.shift);
    }
    stampHistory(st.hist, factsOf(crew, true), crew.day);
    for (const id of [...st.in.keys()]) { const p = crew.players.get(id); if (p) putOut(crew, st, p, 'bell'); }
    st.in.clear(); st.on = 0;
    crew.dirty = true;
  },

  // A knockdown: count what the ledger does not (balls spilled, who was driving), and throw a Rat out of the Shack.
  knockDown(crew, st, p, by) {
    if (p.helper || !(p.down > 0)) { if (by === 'cart') creditDriver(crew, st, p); return; }
    const ev = crew.events.findLast?.(e => e.t === 'knock' && e.id === p.id);
    if (ev?.lost > 0) ratOf(st, p.name).lost += Math.floor(ev.lost);
    if (by === 'cart') creditDriver(crew, st, p);
    if (st.in.has(p.id)) putOut(crew, st, p, 'down');
  },

  clamp(crew, st, p) {
    if (!st.in.has(p.id)) return false;
    clampWorld(p);   // always: a Rat still reporting the porch during the fade is simply held inside
    return true;
  },

  input(crew, st, p, a) {
    if (a?.t !== 'shack' || typeof a.k !== 'string') return false;
    const now = crew.now(), inside = st.in.has(p.id);
    if (a.k === 'book') { if ((inside || nearDoor(p, BOOK_REACH)) && rate(st, p, now, 'book', RATE.BOOK)) { ensure(crew, st); say(crew, { k: 'book', to: p.id, book: book(crew, st) }); } return true; }
    if (!KINDS.has(a.k) || !rate(st, p, now, a.k)) return true;   // only the known kinds ever get a clock
    if (a.k === 'in') {
      if (inside || !mayEnter(crew, p)) return true;
      st.in.set(p.id, -1); p.x = DOOR.IN.x; p.z = DOOR.IN.z; p.movedAt = now; crew.dirty = true;
      say(crew, { k: 'in', id: p.id });
      return true;
    }
    if (!inside || shut(crew) || p.down > 0) return true;   // everything else is for a Rat who is in the room
    if (a.k === 'out') putOut(crew, st, p);
    else if (a.k === 'buy') buy(crew, st, p, a.id);
    else if (a.k === 'pick') pick(crew, st, a.slot, a.key);
    else if (a.k === 'tog' && TOGGLES.includes(a.id)) { st.on ^= toggleBit(a.id); crew.dirty = true; say(crew, { k: 'tog', id: a.id, by: p.id, on: !!(st.on & toggleBit(a.id)) }); }
    else if (a.k === 'pulse' && PULSES.includes(a.id)) say(crew, { k: 'pulse', id: a.id, by: p.id, ...(Number.isInteger(a.n) && a.n >= 0 && a.n <= 999 ? { n: a.n } : {}) });
    else if (a.k === 'sit') sit(crew, st, p, a.n);
    else if (a.k === 'score') score(crew, st, p, a.g, a.n);
    return true;
  },

  // Small, every tick: the ownership bits, the two picks, the switches and who is inside (id -> seat).
  snapshot(crew, st) {
    if (!shackOpen(crew.up)) return undefined;
    return { o: ownBits(st.own), ...(st.pick.floor !== CHOICE.floor ? { f: st.pick.floor } : {}), ...(st.pick.wall !== CHOICE.wall ? { w: st.pick.wall } : {}),
      ...(st.on ? { on: st.on } : {}), ...(st.in.size ? { in: Object.fromEntries(st.in) } : {}) };
  },

  toSave(crew, st) {
    ensure(crew, st);
    const out = {};
    if (st.own.size) out.own = [...st.own];
    if (st.pick.floor !== CHOICE.floor || st.pick.wall !== CHOICE.wall) out.pick = { ...st.pick };
    if (Object.keys(st.hist).length) out.hist = st.hist;
    if (Object.keys(st.rats).length) out.rats = st.rats;
    return Object.keys(out).length ? out : undefined;
  },
};

// A cart knocked someone flat: the Rat at the wheel of the nearest driven cart takes the credit.
function creditDriver(crew, st, victim) {
  let best = null, bd = 6;
  for (const c of crew.carts ?? []) { if (!c.driver) continue; const d = Math.hypot(c.x - victim.x, c.z - victim.z); if (d < bd) { bd = d; best = c; } }
  const driver = best && crew.players.get(best.driver);
  if (driver && driver.id !== victim.id) ratOf(st, driver.name).ranOver++;
}

