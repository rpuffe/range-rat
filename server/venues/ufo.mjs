// The Visitors, server side (web/js/uforules.js has the rules, the safety list and the why). A venue module, so
// crew.mjs is untouched. It owns:
//   1. whether today has a visit and when (its own seeded draw: crew.todayKey and the day, never crew.rng);
//   2. the visit: the warning, the pick, the hold, the move to the back fence;
//   3. the mileage claim that follows: filing, witnesses, the metres walked and the payout.
// Saved as save.mods.ufo: { last, n } (the day of the last visit, and how many there have been). A save without it
// loads as "never visited". The cash paid is also counted in crew.stats.ufoCash, which crew.mjs sums into
// save.totals.ufoCash like every other stat (a save without it reads as zero). Nothing of a visit in progress is saved: a restart mid-visit simply has no visit.
import { bossLive } from '../../web/js/mowe.js';
import { isPromotionDay } from '../../web/js/promoday.js';
import { UFO, HOLDS, visitDue, planAt, planStep, flightBusy, newVisit, stepVisit, stepClaim, canFile, canWitness, mileagePay, witnessFee, reportRow } from '../../web/js/uforules.js';

const cents = v => Math.round(v * 100) / 100;
const say = (crew, e) => crew.events.push({ t: 'ufo', ...e });
const int = (v, d = 0) => (Number.isInteger(v) && v >= 0 ? v : d);
const inShack = (crew, p) => !!crew.mods.state('shack')?.in?.has(p.id);
const bv = crew => crew.valueNow().bv;
const SKY = new Set(['arrive', 'seek', 'beam', 'carry', 'lower']);   // the saucer is over the range

// Another module's event is on today (its whole day), or live right now.
// The Tournament is not a day's event: every Club day from the fourth has its flights, so blocking those days would
// keep the saucer away from the Club for good. Its first morning sets crew.memoEvent, which still counts. Mid-shift the
// visit waits out a flight instead (flights below).
const eventDay = crew => !!crew.memoEvent || !!crew.mods.state('goldrush')?.which;
function flights(crew) {
  const t = crew.mods.state('tourney');
  if (!t) return false;
  return flightBusy({ on: t.on, live: out(t), held: false,
    next: t.k < (t.at?.length ?? 0) ? t.at[t.k] : null, shiftT: crew.shiftT });
}
// (A module keeps its finished balls in the list for the report, so count the ones still out, not the list.)
const out = m => !!m && (!!m.balls?.some(b => b.st === 'air' || b.st === 'out') || Object.keys(m.held ?? {}).length > 0);
const eventLive = crew => flights(crew) || out(crew.mods.state('goldrush')) || !!crew.mods.state('happyhour')?.live || !!crew.mods.state('county')?.ins
  || !!crew.bd;   // a breakdown is waiting on a wrench

function dayFacts(crew) {
  return { gary: !!crew.garyToday?.(), boss: !!crew.bossToday?.(), promo: isPromotionDay(crew), reveal: !!crew.pendingReveal || !!crew.endlessFresh,
    event: eventDay(crew), finale: crew.venue === 5 && !crew.endless && (!!crew.lastBucket || (crew.outstanding ?? 9) <= 1), shiftSecs: crew.shiftSecs };
}
function momentFacts(crew) {
  const now = crew.now();
  return { phase: crew.phase, paused: crew.paused(), ending: !!crew.lastBucket, boss: bossLive(crew.mower) || crew.mower?.kind === 'boss',
    gary: !!crew.gary || !!(crew.garyIntro && !crew.garyIntro.done) || !!crew.garyRide,
    dragon: !!crew.dragonWarn || (!!crew.eggDrop && now - crew.eggDrop.at < 20000) || eventLive(crew),
    storyAgo: crew.storyAt == null ? Infinity : (now - crew.storyAt) / 1000, shiftT: crew.shiftT, shiftSecs: crew.shiftSecs, online: crew.onlineCount() };
}
const candOf = (crew, p) => ({ id: p.id, x: p.x, z: p.z, online: p.online > 0, helper: !!p.helper, down: p.down, driving: crew.driving(p), diving: !!p.diving,
  aloft: crew.aloft(p), inside: inShack(crew, p), one: !!p.one });
const cands = crew => [...crew.players.values()].map(p => candOf(crew, p));

function pay(crew, p, amount) {
  if (!(amount > 0)) return;
  crew.cash = cents(crew.cash + amount); crew.stats.cash = cents(crew.stats.cash + amount);
  if (p?.shift) p.shift.cash = cents((p.shift.cash ?? 0) + amount);
  crew.stats.ufoCash = cents((crew.stats.ufoCash ?? 0) + amount);
  crew.dirty = true;
}
// Put a Rat somewhere, the way the Shack's door and the pond's bank do.
function place(crew, p, x, z) { p.x = x; p.z = z; p.jy = 0; p.movedAt = crew.now(); crew.dirty = true; }

function begin(crew, st) {
  const on = crew.online(), x = on.length ? on.reduce((a, p) => a + p.x, 0) / on.length : 0;
  st.visit = newVisit(x, UFO.CLAIM_NO + st.n);
  st.last = crew.day; st.n++;
  crew.dirty = true;
  say(crew, { k: 'warn' });
}
// Close the claim: pay the mileage it has accrued. why: 'home' | 'bell'.
function settle(crew, st, why) {
  const v = st.visit, c = v?.claim;
  if (!c || c.paid != null) return;
  const p = crew.players.get(c.by), amount = c.filed ? mileagePay(c.m, bv(crew)) : 0;
  c.paid = amount;
  pay(crew, p, amount);
  say(crew, { k: 'paid', by: c.by, name: p?.name ?? 'A Rat', m: Math.round(c.m), cash: amount, why, filed: c.filed });
  st.row = reportRow(c, amount);
  if (why === 'home') { v.ph = 'done'; v.t = 0; }
}

function step(crew, st, dt) {
  const v = st.visit;
  const all = cands(crew);
  for (const what of stepVisit(v, dt, { cands: st.devPick ? all.filter(c => c.id === st.devPick) : all, key: crew.todayKey, day: crew.day })) {
    const p = v.id ? crew.players.get(v.id) : null;
    if (what === 'pick') say(crew, { k: 'pick', id: v.id, name: p?.name ?? 'A Rat' });
    else if (what === 'lost') say(crew, { k: 'lost' });
    else if (what === 'beam') { if (p) { p.holding = false; p.chatHeld = false; } }
    else if (what === 'lift') { if (p) place(crew, p, UFO.DROP.x, UFO.DROP.z); say(crew, { k: 'lift', id: v.id, name: p?.name ?? 'A Rat' }); }
    else if (what === 'land') say(crew, { k: 'land', id: v.id, no: v.no });
    else if (what === 'gone') say(crew, { k: 'none' });
    else if (what === 'over') { st.visit = null; crew.dirty = true; return; }
  }
  if (v.ph !== 'claim') return;
  const c = v.claim;
  let p = crew.players.get(c.by);
  if (p) v.name = p.name;
  else if ((p = crew.online().find(q => q.name === v.name))) v.id = c.by = p.id;   // back after a long drop, in a new seat
  if (!p) return;
  const r = stepClaim(c, { x: p.x, z: p.z, driving: crew.driving(p), onFoot: p.online > 0 && !(p.down > 0) && !crew.driving(p) && !p.diving && !crew.aloft(p) && !inShack(crew, p) }, dt);
  if (r === 'home') settle(crew, st, 'home');
  else if (r) say(crew, { k: r, id: c.by });
}

export default {
  id: 'ufo',
  venue: 0,

  init(crew, saved) {
    const s = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    return { last: int(s.last), n: int(s.n), plan: null, visit: null, row: null, devPick: null };
  },

  startShift(crew, st) {
    st.visit = null; st.row = null; st.devPick = null;
    if (st.last > crew.day) st.last = 0;   // a save edited backwards: never hold the visits off for ever
    st.plan = visitDue(crew.todayKey, crew.day, st.last, dayFacts(crew)) ? { at: planAt(crew.todayKey, crew.day, crew.shiftSecs), done: false } : null;
  },

  tick(crew, st, dt) {
    const v = st.visit;
    if (v) {
      // A Rat in the beam is always set down: a held phase runs on even while the clock holds (a venue reveal, the
      // Last Bucket beginning mid-shift), or the hold would last as long as the pause and could stall the finale.
      if (crew.phase === 'shift' && (crew.working() || HOLDS.has(v.ph))) step(crew, st, dt);
      // Everybody looks up: until the Rat is on the ground no customer's ball flattens anyone (the Deck Cam's rule,
      // crew.lookUntil), so the pick cannot be knocked flat while held. And the dragon waits its turn (it reads storyAt).
      if (st.visit && SKY.has(st.visit.ph)) { crew.lookUntil = Math.max(crew.lookUntil ?? 0, (crew.custT ?? 0) + 1); crew.storyAt = crew.now(); }
      return;
    }
    if (st.plan && !st.plan.done && planStep(st.plan, momentFacts(crew)) === 'go') begin(crew, st);
  },

  // The bell: whoever is in the beam is on the ground at the back at once, and a filed claim pays what it has.
  endShift(crew, st) {
    const v = st.visit;
    if (v?.claim) settle(crew, st, 'bell');
    // The view prints this under the report. Not a module row: only two show, and the Tournament's day fills both.
    if (st.row) say(crew, { k: 'row', ...st.row });
    if (!v) return;
    st.visit = null; crew.dirty = true;
    say(crew, { k: 'end' });
  },

  // Held still in the beam and in the air (the Rat is already at the drop on the server from the lift on).
  clamp(crew, st, p) {
    const v = st.visit;
    if (!v || v.id !== p.id || !HOLDS.has(v.ph)) return false;
    if (v.ph === 'beam') { p.x = v.ox; p.z = v.oz; } else { p.x = UFO.DROP.x; p.z = UFO.DROP.z; }
    return true;
  },

  input(crew, st, p, a) {
    if (a?.t !== 'ufo') return false;
    const v = st.visit, c = v?.claim, now = crew.now();
    if (now - (p.ufoAt ?? 0) < 400) return true;   // a held button cannot flood the events
    p.ufoAt = now;
    // Dev only (RR_DEV, never in the manifest): scripts/ufo-check.mjs starts a visit now.
    if (a.k === 'force') { if (process.env.RR_DEV && !v && crew.phase === 'shift') { if (st.plan) st.plan.done = true; begin(crew, st); st.devPick = typeof a.pick === 'string' ? a.pick : null; if (a.fast) st.visit.t = UFO.ARRIVE - 1.5; } return true; }
    if (!c || v.ph !== 'claim' || !(p.online > 0) || p.down > 0 || crew.driving(p)) return true;
    if (a.k === 'file' && canFile(c, p)) {
      c.filed = true; c.x = p.x; c.z = p.z; crew.dirty = true;
      say(crew, { k: 'file', id: p.id, name: p.name, no: c.no });
    } else if (a.k === 'sign' && canWitness(c, p)) {
      const fee = witnessFee(bv(crew));
      c.wit.push(p.id); pay(crew, p, fee);
      say(crew, { k: 'sign', id: p.id, name: p.name, cash: fee });
    }
    return true;
  },

  // A solo Rat is 170 m from the machines, and whoever is left is looking up.
  breakdown(crew, st) { return !st.visit; },

  // Only while a visit is on: nothing is sent, drawn or ticked on any other shift.
  snapshot(crew, st) {
    const v = st.visit;
    if (!v) return undefined;
    const c = v.claim;
    return { ph: v.ph, t: +v.t.toFixed(2), ox: +v.ox.toFixed(1), oz: +v.oz.toFixed(1), ...(v.id ? { id: v.id } : {}), no: v.no,
      ...(c ? { c: { by: c.by, f: c.filed ? 1 : 0, m: Math.round(c.m), w: c.wit, ...(c.paid != null ? { paid: c.paid } : {}), rate: +(mileagePay(1, bv(crew))).toFixed(2), fee: witnessFee(bv(crew)) } } : {}) };
  },

  toSave(crew, st) { return st.last || st.n ? { last: st.last, n: st.n } : undefined; },
};
