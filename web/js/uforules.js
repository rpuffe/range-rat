// The Visitors: every few days a saucer arrives over the range, takes one Rat and sets them down at the back fence,
// unharmed and still carrying everything. It leaves a claims adjuster behind. Being moved 170 m during working hours is
// a workplace travel incident, so the walk back is reimbursable mileage: file at the folding table, walk to the bays,
// get paid by the metre. Driving is not walking. Crewmates may sign as witnesses for a small statement fee.
//
// Pure rules, shared by the server module (server/venues/ufo.mjs) and the view (web/js/views/ufo.js): no THREE, no DOM
// (test/ufo.test.mjs). The server decides everything from its own seeded draw (`unit` below, never the crew's rng), so
// the whole crew sees the same saucer and no existing seeded test shifts.
//
// The safety rules, in one place:
//   - never on a crew's first two days, on Gary's day, MOW-E's day, Promotion Day, a venue's first morning, another
//     module's event day, the finale, or a short (dev) shift; never started near the bell. An ordinary Tournament
//     day at the Club is not an event day (every Club day from the fourth is one): the visit only keeps clear of
//     the flights;
//   - it cannot be kept overhead: it tries at most PICKS Rats and searches for SEARCH seconds in all, then leaves;
//   - it takes only a Rat who is online, on foot, standing, not diving, not on the Lift, not indoors and not holding
//     Ball No. 1. If nobody qualifies it waits a little, then leaves;
//   - pockets, bag, cash and the quota are never touched. The only money that moves is paid TO the crew;
//   - the bell ends it wherever it is: the Rat is on the ground at the back at once, and a filed claim pays what it
//     has accrued.

export const UFO = Object.freeze({
  FROM_DAY: 3,        // never on a crew's first two days
  GAP: 3,             // at least this many days from one visit to the next
  CHANCE: 0.55,       // on a day it could come, it does this often (so about one shift in four)
  FORCE_GAP: 7,       // this long without one and the next free day has it
  MIN_SHIFT: 150,     // s: a shorter (dev) shift never has one
  AT: [0.28, 0.58],   // the planned moment, as a share of the shift
  ROOM: 80,           // s: it never starts with less than this left before the bell
  STORY_GAP: 18,      // s: not under a fresh story card
  // The visit, in seconds.
  ARRIVE: 7,          // the warning: the saucer comes down out of the sky and hovers
  SEEK: 3.5,          // it sits over its pick, who may still run (it follows)
  SEARCH: 25,         // this long in all with nobody in the beam (however often a pick gets away): it gives up and leaves
  PICKS: 3,           // it locks on to this many Rats at most; lose the last one and it leaves
  FLIGHT_GAP: 45,     // s: it never starts this close before a Tournament flight (the whole visit in the sky is under 40)
  BEAM: 3.2,          // the pick is held and lifted
  CARRY: 7,           // downrange
  LOWER: 2.6,         // set down
  LEAVE: 5,           // the saucer goes (the first seconds of the claim, or of giving up)
  DONE: 6,            // the adjuster packs up after paying
  ALT: 15,            // m: the hover height
  CRUISE: 26,         // m: the height mid-carry
  HANG: 3.2,          // m: the passenger rides this far under the hull
  HOVER_Z: -26,       // the warning hovers here, in front of the bays
  DROP: Object.freeze({ x: 8, z: -174 }),              // where the Rat is set down (the field ends at z -189)
  TABLE: Object.freeze({ x: 8, z: -181.5, r: 3.6 }),   // the adjuster's folding table, facing the bays
  HOME_Z: -12,        // the claim is paid once the claimant is this close to the bays
  CAP: 250,           // m: the most mileage a claim pays
  RATE_BV: 0.1,       // ball values paid per metre walked (so a full claim is 25 balls' worth)
  WITNESS_BV: 3,      // ball values per witness statement
  WITNESSES: 3,       // statements a claim takes (a full crew less the claimant: leaving and rejoining earns nothing more)
  STEP: 14,           // m/s: mileage never counts faster than this (a sprint in carbon spikes is about 13)
  CLAIM_NO: 417,      // the first claim's number
});

const r2 = v => Math.round(v * 100) / 100;
const clamp01 = v => Math.max(0, Math.min(1, v));
const smooth = k => { k = clamp01(k); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;

// A seeded 0..1 of its own.
export function unit(key, day, salt = 0) {
  let h = ((key | 0) ^ Math.imul((day | 0) + 0x0f0 + salt * 131, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Why today cannot be a visit day, or null. f: the morning's facts.
export function dayBlock(f) {
  if (f.day < UFO.FROM_DAY) return 'new';
  if (f.gary) return 'gary';
  if (f.boss) return 'boss';
  if (f.promo) return 'promo';
  if (f.reveal) return 'reveal';
  if (f.event) return 'event';
  if (f.finale) return 'finale';
  if (!(f.shiftSecs >= UFO.MIN_SHIFT)) return 'short';
  return null;
}
// Does it come today? last: the day of the last visit (0: never).
export function visitDue(key, day, last, f) {
  if (dayBlock({ ...f, day })) return false;
  const since = last > 0 ? day - last : Infinity;
  if (since < UFO.GAP) return false;
  if (last > 0 && since >= UFO.FORCE_GAP) return true;
  return unit(key, day) < UFO.CHANCE;
}
// Today's planned moment (shift seconds).
export function planAt(key, day, shiftSecs) {
  const [a, b] = UFO.AT;
  return Math.min(shiftSecs * lerp(a, b, unit(key, day, 1)), Math.max(0, shiftSecs - UFO.ROOM));
}
// Is a Tournament flight live, in hand or about to tee off? t: { on, live, held, next (shiftT of the next flight, or
// null), shiftT }. The visit never starts on one: a member's ball is on a 30 s clock.
export const flightBusy = t => !!t && (!!t.live || !!t.held || (!!t.on && t.next != null && t.next - t.shiftT < UFO.FLIGHT_GAP));
// Why it cannot start this tick, or null. s: { phase, paused, ending, boss, gary, dragon, storyAgo, online }.
export function momentBlock(s) {
  if (s.phase !== 'shift') return 'phase';
  if (s.paused) return 'paused';
  if (s.ending) return 'ending';
  if (s.boss) return 'boss';
  if (s.gary) return 'gary';
  if (s.dragon) return 'dragon';
  if (s.storyAgo < UFO.STORY_GAP) return 'story';
  if (!(s.online > 0)) return 'nobody';
  return null;
}
// One tick of the day's plan: 'go' on the tick it starts, 'skip' when the day gives up, else null.
export function planStep(plan, s) {
  if (!plan || plan.done || s.shiftT < plan.at) return null;
  if (s.shiftSecs - s.shiftT < UFO.ROOM) { plan.done = true; return 'skip'; }
  if (momentBlock(s)) return null;
  plan.done = true;
  return 'go';
}

// Who may be taken. c: { id, online, helper, down, driving, diving, aloft, inside, one }.
export const takeable = c => !!c && c.online && !c.helper && !(c.down > 0) && !c.driving && !c.diving && !c.aloft && !c.inside && !c.one;
// The pick: one of the takeable, by the day's own draw (the same for every replay of the same day). null if none.
export function pickOne(cands, key, day, n = 0) {
  const ok = cands.filter(takeable).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return ok.length ? ok[Math.min(ok.length - 1, Math.floor(unit(key, day, 7 + n) * ok.length))].id : null;
}

// ---- the visit: a small state machine the server steps -------------------------------------------------------------
// st: { ph, t, id, ox, oz, lock, n, picks, look, claim }. look: seconds spent without a Rat in the beam, over the whole visit.
// ph: 'arrive' | 'seek' | 'beam' | 'carry' | 'lower' | 'claim' | 'gone' | 'done'.
export const HOLDS = new Set(['beam', 'carry', 'lower']);   // the server holds the Rat still in these
export function newVisit(x, no = UFO.CLAIM_NO) {
  return { ph: 'arrive', t: 0, id: null, ox: Math.max(-40, Math.min(40, x)), oz: UFO.HOVER_Z, lock: 0, n: 0, picks: 0, look: 0, claim: null, no };
}
const to = (st, ph) => { st.ph = ph; st.t = 0; };
// One tick. w: { cands: [takeable's c], key, day }. Returns the things that just happened, for the server to act on:
// 'pick' (st.id is new), 'lost' (the pick got away), 'lift' (move st.id to DROP now), 'land', 'gone', 'over'.
export function stepVisit(st, dt, w) {
  const out = [];
  st.t += dt;
  const mine = st.id ? w.cands.find(c => c.id === st.id) : null;
  if (st.ph === 'arrive') { if (st.t >= UFO.ARRIVE) to(st, 'seek'); }
  else if (st.ph === 'seek') {
    st.look += dt;
    if (st.id && !takeable(mine)) { st.id = null; st.lock = 0; out.push('lost'); }
    // A pick who keeps getting away cannot keep the saucer: so many tries, so long in all, then it goes.
    const spent = st.picks >= UFO.PICKS || st.look >= UFO.SEARCH;
    if (!st.id && !spent) {
      st.id = pickOne(w.cands, w.key, w.day, st.n++);
      if (st.id) { st.lock = 0; st.picks++; out.push('pick'); }
    } else if (st.id && (st.lock += dt) >= UFO.SEEK) { st.ox = mine.x; st.oz = mine.z; to(st, 'beam'); out.push('beam'); }
    if (st.ph === 'seek' && !st.id && spent) { to(st, 'gone'); out.push('gone'); }
  } else if (st.ph === 'beam') {
    if (!takeable(mine)) { st.id = null; st.lock = 0; st.look += st.t; to(st, 'seek'); out.push('lost'); }
    else if (st.t >= UFO.BEAM) { to(st, 'carry'); out.push('lift'); }
  } else if (st.ph === 'carry') { if (st.t >= UFO.CARRY) to(st, 'lower'); }
  else if (st.ph === 'lower') {
    if (st.t >= UFO.LOWER) { to(st, 'claim'); st.claim = newClaim(st.id, st.no); out.push('land'); }
  } else if (st.ph === 'gone') { if (st.t >= UFO.LEAVE) { to(st, 'over'); out.push('over'); } }
  else if (st.ph === 'done') { if (st.t >= UFO.DONE) { to(st, 'over'); out.push('over'); } }
  return out;
}

// ---- the claim ---------------------------------------------------------------------------------------------------
export const newClaim = (id, no) => ({ by: id, no, filed: false, m: 0, wit: [], paid: null, capped: false, drove: false, x: null, z: null, slack: 2 });
export const nearTable = (p, pad = 0) => Math.hypot(p.x - UFO.TABLE.x, p.z - UFO.TABLE.z) <= UFO.TABLE.r + pad;
export const claimNo = n => String(n).padStart(5, '0');
export const ratePerM = bv => r2(Math.max(0.01, UFO.RATE_BV * bv));
export const witnessFee = bv => r2(Math.max(1, UFO.WITNESS_BV * bv));
export const mileagePay = (m, bv) => r2(Math.min(UFO.CAP, Math.max(0, m)) * ratePerM(bv));
// One tick of walking. p: the claimant { x, z, onFoot }. Returns 'cap' the tick the cap is reached, 'drove' the first
// tick a vehicle is noticed, 'home' when a filed claim has reached the bays, else null.
export function stepClaim(c, p, dt) {
  if (!c || !c.filed || c.paid != null || !p) return null;
  let r = null;
  // Positions arrive in steps a few ticks apart, so the speed limit is a budget that refills, not a per-tick cut.
  c.slack = Math.min(UFO.STEP, c.slack + UFO.STEP * dt);
  if (c.x != null && p.onFoot) {
    const d = Math.min(Math.hypot(p.x - c.x, p.z - c.z), c.slack);
    c.slack -= d;
    const before = c.m; c.m = Math.min(UFO.CAP, c.m + d);
    if (c.m >= UFO.CAP && before < UFO.CAP && !c.capped) { c.capped = true; r = 'cap'; }
  } else if (c.x != null && !p.onFoot && p.driving && !c.drove) { c.drove = true; r = 'drove'; }
  c.x = p.x; c.z = p.z;
  if (p.z >= UFO.HOME_Z && p.onFoot) return 'home';
  return r;
}
export const canFile = (c, p) => !!c && !c.filed && c.paid == null && p.id === c.by && nearTable(p);
export const canWitness = (c, p) => !!c && c.filed && c.paid == null && p.id !== c.by && !c.wit.includes(p.id) && c.wit.length < UFO.WITNESSES && nearTable(p);

// ---- where things are, for the view --------------------------------------------------------------------------------
// The saucer's pose `out` = { x, y, z, on }. v: { ph, t, ox, oz }; (tx, tz): where the pick stands now (seek).
export function saucerPose(v, tx, tz, out = {}) {
  const D = UFO.DROP;
  out.on = true;
  if (v.ph === 'arrive') {
    const k = smooth(v.t / UFO.ARRIVE);
    out.x = v.ox; out.z = lerp(v.oz - 170, v.oz, k); out.y = lerp(95, UFO.ALT, k);
  } else if (v.ph === 'seek') { out.x = tx ?? v.ox; out.z = tz ?? v.oz; out.y = UFO.ALT; }
  else if (v.ph === 'beam') { out.x = v.ox; out.z = v.oz; out.y = UFO.ALT; }
  else if (v.ph === 'carry') {
    const k = smooth(v.t / UFO.CARRY);
    out.x = lerp(v.ox, D.x, k); out.z = lerp(v.oz, D.z, k); out.y = UFO.ALT + (UFO.CRUISE - UFO.ALT) * Math.sin(Math.PI * k);
  } else if (v.ph === 'lower') { out.x = D.x; out.z = D.z; out.y = UFO.ALT; }
  else if (v.ph === 'claim' || v.ph === 'gone') {
    const k = clamp01(v.t / UFO.LEAVE), from = v.ph === 'claim' ? D : { x: v.ox, z: v.oz };
    out.x = from.x + 30 * k * k; out.z = from.z - 160 * k * k * k; out.y = UFO.ALT + 110 * k * k;
    out.on = k < 1;
  } else out.on = false;
  return out;
}
// How high the passenger's feet are (0: on the ground), and whether they are aboard the beam at all.
export function riderY(v) {
  if (v.ph === 'beam') return (UFO.ALT - UFO.HANG) * smooth(v.t / UFO.BEAM);
  if (v.ph === 'carry') return UFO.ALT - UFO.HANG + (UFO.CRUISE - UFO.ALT) * Math.sin(Math.PI * smooth(v.t / UFO.CARRY));
  if (v.ph === 'lower') return (UFO.ALT - UFO.HANG) * (1 - smooth(v.t / UFO.LOWER));
  return 0;
}
export const beamOn = v => v.ph === 'beam' || v.ph === 'carry' || v.ph === 'lower';

// ---- the words -----------------------------------------------------------------------------------------------------
// Centre lines are short (say.js allows eight words); the rest go to the feed.
export const LINES = Object.freeze({
  warn: 'Unscheduled visitor. Remain billable.',
  warnFeed: 'PA: The object above the range is not on the calendar. Carry on.',
  pick: name => `PA: ${name} has been selected. This is not a promotion.`,
  pickMe: 'You have been selected. Stand by.',
  lift: name => `PA: ${name} is travelling for work. Hours unaffected.`,
  none: 'PA: The visitors found nobody available. They left a card.',
  land: 'PA: A claims adjuster is at the back fence. He approves everything.',
  landMe: 'Travel incident logged. See the adjuster.',
  filed: no => `Claim ${claimNo(no)} opened. Mileage is for walking only.`,
  filedFeed: (name, no) => `${name} filed claim ${claimNo(no)}. Witnesses may sign at the table.`,
  witness: name => `Witness statement from ${name}: "yeah, saucer." Accepted.`,
  drove: 'Vehicle detected. Mileage paused. Walking resumes it.',
  cap: 'Detour cap reached. Further enjoyment of the range is unpaid.',
  paid: (name, m, cash) => `Claim paid: ${name} walked ${Math.round(m)} m. ${cash}. Thank you for choosing the long way.`,
  bell: (m, cash) => `Claim settled at the bell: ${Math.round(m)} m, ${cash}.`,
  unfiled: 'The adjuster waited. Nobody filed. He has left a form.',
  promptFile: btn => `${btn}  File a mileage claim`,
  promptSign: btn => `${btn}  Sign as a witness`,
  hud: (m, cash) => `CLAIM · ${Math.round(m)} m · ${cash}`,
  hudPaused: 'CLAIM · paused (vehicle)',
});
// The report's row.
export function reportRow(c, cash) {
  if (!c) return null;
  if (!c.filed) return { text: `Claim ${claimNo(c.no)}: not filed` };
  return { text: `Claim ${claimNo(c.no)}: mileage ${Math.round(c.m)} m`, cash };
}
