// Golf Ball Slots, server side (web/js/slots/rules.js has the rules, the pay table and the safety list). A venue
// module, so crew.mjs is untouched. It owns:
//   1. the pull: who may, what it costs, and the result. A live crew's result comes from node:crypto, so nothing a
//      Rat has seen predicts the next one. A crew built with st.salt set (the tests) draws the seeded stream instead.
//      Neither ever touches crew.rng;
//   2. the one spin in progress: charged at the pull, paid when the reels stop, or at the bell if that comes first;
//   3. each Rat's limit for the shift (by name, so leaving and rejoining does not reset it).
// Money only ever moves through crew.cash: a win is not a ball, a goal, a quota figure or a career statistic.
// Saved as save.mods.slots: { n, jp } (pulls and jackpots, ever). A save without it has never pulled. A save made while
// the reels turn also has { open }, the stake: a restart loses the spin, so the stake goes back in the bank.
import { randomInt } from 'node:crypto';
import { REWARD_BV } from '../../web/js/goals.js';
import { LIMITS, STOPS, PAY_BY_ID, BIG_X, stakesFor, topChipMax, capFor, houseCap, spinBlock, near, drawStops, stopsFor, resultOf, spinSecs } from '../../web/js/slots/rules.js';
import { VENUE_RULES } from '../../web/js/sim.js';

const cents = v => Math.round(v * 100) / 100;
const say = (crew, e) => crew.events.push({ t: 'slots', ...e });
const int = (v, d = 0) => (Number.isInteger(v) && v >= 0 ? v : d);
const ACT_MS = 250;   // a held button cannot flood the machine

// The stakes for today: three chips sized from the venue's ball rate (it moves with the venue and the price
// upgrades, not with the mud), fixed at the opening bell so a chip is worth the same all shift.
// The top chip is capped so the jackpot never passes half the fee of the next promotion (the Orbital and the endless
// range have none: they keep the last fee there was).
export function stakesOf(crew) {
  const v = Math.max(0, Math.min(REWARD_BV.length - 1, crew.venue | 0));
  const fee = VENUE_RULES[Math.min(VENUE_RULES.length - 1, v + 1)].fee;
  return stakesFor((crew.valueNow?.().rate ?? 1) * REWARD_BV[v], topChipMax(fee));
}
const today = (crew, st) => (st.stakes ??= stakesOf(crew));
// One Rat's shift at the machine, by name. Names are the players' own text: a Map never reads a prototype.
function rec(st, name) {
  let r = st.by.get(name);
  if (!r) st.by.set(name, r = { staked: 0, spins: 0, won: 0 });
  return r;
}
const fit = (crew, p) => p.online > 0 && !p.helper && !(p.down > 0) && !crew.driving(p) && !p.diving;

// Why this Rat cannot pull stake i right now, or null.
export function blockOf(crew, st, p, i) {
  const stakes = today(crew, st), r = rec(st, p.name);
  return spinBlock({ phase: crew.phase, fit: fit(crew, p), near: near(p), busy: !!st.spin, cool: st.cool > 0,
    stake: stakes[i], cash: crew.cash, staked: r.staked, spins: r.spins, cap: capFor(stakes), house: st.in, houseCap: houseCap(stakes, st.seats) });
}

// Three stops. Each is uniform on its own, so the pay table's return holds for either draw.
export const draw = st => (st.salt == null ? [randomInt(STOPS), randomInt(STOPS), randomInt(STOPS)] : drawStops(st.salt, st.n));

function pull(crew, st, p, i) {
  const stakes = today(crew, st), stake = stakes[i], r = rec(st, p.name);
  crew.cash = cents(crew.cash - stake);
  r.staked = cents(r.staked + stake); r.spins++;
  st.in = cents(st.in + stake); st.n++;
  const stops = st.rig ?? draw(st);
  st.rig = null;
  st.spin = { by: p.id, name: p.name, i, stake, stops, t: 0, dur: spinSecs(stops) };
  st.last = null;
  crew.dirty = true;
  say(crew, { k: 'spin', by: p.id, i, stake });
}
// The reels have stopped (or the bell rang): pay the line, once. The spin is cleared first, so nothing can pay it again.
function settle(crew, st, why) {
  const s = st.spin;
  if (!s) return;
  st.spin = null;
  const row = resultOf(s.stops), pay = row ? cents(s.stake * row.x) : 0;
  if (pay > 0) { crew.cash = cents(crew.cash + pay); rec(st, s.name).won = cents(rec(st, s.name).won + pay); st.out = cents(st.out + pay); }
  if (row?.id === 'jackpot') st.jp++;
  st.last = { r: s.stops, by: s.by, ...(row ? { id: row.id, pay } : {}) };
  st.cool = LIMITS.COOL;
  crew.dirty = true;
  say(crew, { k: 'end', by: s.by, name: s.name, stake: s.stake, ...(row ? { id: row.id, x: row.x, pay } : {}), ...(row && row.x >= BIG_X ? { big: 1 } : {}), ...(why ? { why } : {}) });
}

export default {
  id: 'slots',
  venue: 1,

  init(crew, saved) {
    const s = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    if (Number.isFinite(s.open) && s.open > 0) { crew.cash = cents(crew.cash + s.open); crew.dirty = true; }
    return { n: int(s.n), jp: int(s.jp), salt: null, seats: 1,
      stakes: null, spin: null, last: null, cool: 0, by: new Map(), in: 0, out: 0, rig: null };
  },

  startShift(crew, st) {
    st.spin = null; st.last = null; st.cool = 0; st.by.clear(); st.in = 0; st.out = 0; st.rig = null;
    st.stakes = stakesOf(crew); st.seats = Math.max(1, crew.onlineCount());
  },

  // The machine keeps its own time: a pause or a story card never holds a charged spin open.
  tick(crew, st, dt) {
    if (st.cool > 0) st.cool = Math.max(0, st.cool - dt);
    const s = st.spin;
    if (!s) return;
    if (crew.phase !== 'shift') { settle(crew, st, 'bell'); return; }
    s.t += dt;
    if (s.t >= s.dur) settle(crew, st);
  },

  // The bell: a spin still turning is settled now, and the day's totals go out for the report card. (Not a report
  // row: only two module rows show, and this one must never push out the Tournament's or the Visitors'.)
  endShift(crew, st) {
    settle(crew, st, 'bell');
    if (st.in > 0) say(crew, { k: 'day', in: st.in, out: st.out });
  },

  input(crew, st, p, a) {
    if (a?.t !== 'slots') return false;
    const now = crew.now();
    if (now - (p.slotsAt ?? -Infinity) < ACT_MS) return true;
    p.slotsAt = now;
    // Dev only (RR_DEV, never in the manifest): scripts/slots-check.mjs sets the next result.
    if (a.k === 'rig') { if (process.env.RR_DEV && typeof a.id === 'string' && (a.id === 'none' || Object.hasOwn(PAY_BY_ID, a.id))) st.rig = stopsFor(a.id); return true; }
    if (a.k !== 'spin' || !Number.isInteger(a.i) || a.i < 0 || a.i >= LIMITS.STAKE_X.length) return true;
    // A pull names the Rat's pull count as their screen knew it. A message sent twice (a rejoin, a retry) is stale.
    if (a.n !== rec(st, p.name).spins) return true;
    st.seats = Math.max(st.seats, crew.onlineCount());   // the crew's limit grows as Rats clock in, and never shrinks
    const why = blockOf(crew, st, p, a.i);
    if (why) { if (why === 'cap' || why === 'cash') say(crew, { k: 'no', id: p.id, why }); return true; }
    pull(crew, st, p, a.i);
    return true;
  },

  // Small, every tick: the three chips, the spin in progress or the line it left, and who has staked what today.
  snapshot(crew, st) {
    const s = st.spin, l = st.last, p = {};
    if (st.by.size) for (const pl of crew.players.values()) { const r = st.by.get(pl.name); if (r && r.spins) p[pl.id] = [r.staked, r.spins]; }
    return { k: today(crew, st), ...(s ? { s: { by: s.by, i: s.i, r: s.stops, t: +s.t.toFixed(2), n: st.n } } : {}),
      ...(l ? { l } : {}), ...(Object.keys(p).length ? { p } : {}) };
  },

  // open: the stake of a spin still turning. A restart loses the spin, so it goes back in the bank.
  toSave(crew, st) { return st.n || st.jp ? { n: st.n, jp: st.jp, ...(st.spin ? { open: st.spin.stake } : {}) } : undefined; },
};
