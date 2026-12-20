// Shift jobs: the small errands the crew is dealt every morning, on top of the venue's goal card. Pure: no THREE, no DOM.
//   - REQUIRED jobs are easy and each points at one thing to do (bank some balls, hose a few things, serve a few fries).
//     Nothing is blocked and no cash is taken when one is missed: the report names it and that is all.
//   - OPTIONAL jobs each pay cash the moment they are done, a share of what a feature goal pays (goals.js rewardFor).
//     Some of them are explore jobs: the first time one is unlocked it is dealt first, until the crew has done it once.
// The server module (server/venues/jobs.mjs) keeps the counters and pays; the view (views/jobs.js) draws the list from
// the small wire this file also reads. Everything dealt is a hash of the crew key and the day (hash32 from today.js,
// never the crew's own rng), so a reload deals the same list and no seeded test shifts.
//
// The shares were measured, not guessed: a day's optional jobs come to about 4 to 10 percent of what a bot crew earns in a
// shift, from the Muni to Tiered, solo and with four. A venue's first day pays half: the Ball Value has already jumped
// and the crew's income has not caught up yet.
// The bank counts are measured too. Only balls the Rats bank themselves count (by hand or with a cart they drive), so
// hired help cannot finish the job for a crew standing still. The required count is about half of what bot Rats bank at that
// venue and crew size, and the big haul is twice the required count, which a good shift reaches.
// To add a job: add one row to JOBS here, and its counter to READ in the server module.
// Job text never names the hidden things in the range: the cabin's inside is "the Rat Cabin" and nothing else.
import { crewScale, scaled, rewardFor } from './goals.js';
import { hash32 } from './today.js';

export const OPT_BY_DAY = [1, 1, 2, 3];   // optional jobs dealt on day 1, 2 and from day 3 (index: min(day, 3))
const BANK_DAYS = [70, 140, 150], BANK_VENUE = [0, 120, 90, 90, 90], BIG_BANK = 2;
// A Rat alone at the Muni or the Club banks by hand between everything else: 30 balls (two pocketfuls) is the most asked.
const SOLO_BANK = 75;   // the four-Rat number that scales to 30 for one
export const FIRST_DAY = 0.5;   // a venue's first day pays this share of an optional job
const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const commas = n => Math.max(0, Math.round(n || 0)).toLocaleString('en-US');

// kind: 'count' (a number to reach) or 'once' (one thing happens). n: the count for four Rats (a function of the facts
// when it moves); fixed: the count does not scale with the crew. share: an optional job's fraction of rewardFor.
// open(f): is it unlocked, from the morning's facts. text(need, venue): the row. explore: a first-visit job.
// Facts f: { day, venue, endless, crew (1..6), shed, menu, washer, carts, pond, cabin }. washer: the hand-crank washer,
// with no motor and no GERALD to work it (those empty the hopper before a Rat can).
export const JOBS = {
  bank: { req: true, kind: 'count', n: f => { const n = f.venue > 0 ? BANK_VENUE[Math.min(f.venue, 4)] : BANK_DAYS[Math.min(f.day, 3) - 1]; return f.crew === 1 && f.venue <= 1 ? Math.min(n, SOLO_BANK) : n; }, open: () => true, text: n => `Bank ${commas(n)} balls yourselves` },
  hose: { req: true, kind: 'count', n: 5, open: () => true, text: n => `Hose ${pl(n, 'thing', 'things')} clean` },
  fries: { req: true, kind: 'count', n: 4, open: f => f.shed, text: n => `Serve ${pl(n, 'fry', 'fries')}` },
  hotdog: { req: true, kind: 'count', n: 4, open: f => f.shed && f.menu.includes('hotdog'), text: n => `Serve ${pl(n, 'hot dog', 'hot dogs')}` },
  beer: { req: true, kind: 'count', n: 4, open: f => f.shed && f.menu.includes('beer'), text: n => `Pour ${pl(n, 'beer', 'beers')}` },
  wash: { req: true, kind: 'count', n: 60, open: f => f.washer, text: n => `Crank ${commas(n)} balls through the washer` },

  shack: { share: 0.40, explore: true, kind: 'once', open: f => f.cabin, text: () => 'Go inside the Rat Cabin' },
  oddity: { share: 0.40, explore: true, kind: 'once', open: () => true, text: () => 'Wash a weird thing in the yard' },
  bigbank: { share: 0.55, kind: 'count', n: f => Math.ceil(BIG_BANK * needOf('bank', f)), fixed: true, open: () => true, text: n => `Bank a big haul yourselves: ${commas(n)}` },
  swing: { share: 0.30, kind: 'count', n: 6, open: () => true, text: n => `Hit ${pl(n, 'ball', 'balls')} from a crew bay` },
  green: { share: 0.50, kind: 'once', open: f => f.venue < 2, text: () => 'Land a ball on a green' },
  target: { share: 0.50, kind: 'once', open: f => f.venue >= 2, text: () => 'Land a TARGET' },
  ping: { share: 0.40, kind: 'count', n: 3, fixed: true, open: f => f.carts > 0 && f.crew >= 2, text: n => `Ping the cart ${pl(n, 'time', 'times')}` },
  cart: { share: 0.30, kind: 'count', n: 120, open: f => f.carts > 0, text: n => `Drive the cart over ${commas(n)} balls` },
  dive: { share: 0.40, kind: 'count', n: 10, open: f => f.pond, text: n => `Dive for ${commas(n)} pond balls` },
  perfect: { share: 0.35, kind: 'count', n: 2, fixed: true, open: f => f.shed, text: n => `Serve ${pl(n, 'perfect order', 'perfect orders')}` },
};
export const JOB_IDS = Object.keys(JOBS);
export const REQ_IDS = JOB_IDS.filter(id => JOBS[id].req);
export const OPT_IDS = JOB_IDS.filter(id => !JOBS[id].req);
export const EXPLORE_IDS = OPT_IDS.filter(id => JOBS[id].explore);

// The facts, with the missing ones filled in. The Orbital has no jobs; the endless range deals like the County.
function factsFor({ day = 1, venue = 0, endless = false, crew = 1, facts = {} } = {}) {
  const f = { day, venue, endless, crew, shed: false, menu: ['fries'], washer: false, carts: 0, pond: false, cabin: false, ...facts };
  f.day = Math.max(1, Math.floor(Number(f.day) || 1));
  f.crew = Math.max(1, Math.min(6, Math.floor(Number(f.crew) || 1)));
  f.venue = f.endless ? 4 : Math.max(0, Math.min(5, Math.floor(Number(f.venue) || 0)));
  return f;
}
export const hasJobs = (venue, endless = false) => endless || (venue | 0) < 5;

// How many a count job asks for: the four-Rat number scaled by the crew (solo is x0.4, rounded up), or fixed.
export function needOf(id, facts) {
  const d = JOBS[id], f = facts.crew ? facts : factsFor(facts);
  if (!d || d.kind === 'once') return 1;
  const base = typeof d.n === 'function' ? d.n(f) : d.n;
  return d.fixed ? Math.max(1, Math.ceil(base)) : scaled(base, crewScale(f.crew));
}

const byHash = (ids, key, day, tag) => [...ids].sort((a, b) => hash32(key, day, tag, a) - hash32(key, day, tag, b) || (a < b ? -1 : 1));
// The first required pick of a day (what the next morning avoids), walked from day 2 like todayFor walks its month.
function firstPick(pool, key, day) {
  let prev = null;
  for (let d = Math.max(2, day - 30); d <= day; d++) prev = pickReq(pool, key, d, prev, 1)[0] ?? null;
  return prev;
}
// The extra required picks of a day: never yesterday's first one while another is there to take.
function pickReq(pool, key, day, yesterday, count) {
  let from = pool.filter(id => id !== yesterday);
  if (from.length < count) from = pool;
  return byHash(from, key, day, 'req').slice(0, count);
}

// Today's list: { req: [{ id, need }], opt: [{ id, need }] }. Deterministic in (key, day) and the morning's facts.
// seen: the explore jobs the crew has done once (they stop being forced into the first slot).
export function dealJobs({ key = 0, day = 1, venue = 0, endless = false, crew = 1, facts = {}, seen = [] } = {}) {
  const f = factsFor({ day, venue, endless, crew, facts });
  if (!endless && (facts.venue ?? venue) >= 5) return { req: [], opt: [] };
  const open = ids => ids.filter(id => JOBS[id].open(f));
  const others = open(REQ_IDS).filter(id => id !== 'bank');
  const picks = f.day < 2 ? ['hose'] : pickReq(others, key, f.day, firstPick(others, key, f.day - 1), others.length >= 3 ? 2 : 1);
  const req = ['bank', ...picks];
  // An explore job is put first only when there is a second slot beside it, so it never holds the day's only slot.
  const slots = OPT_BY_DAY[Math.min(f.day, 3)], pool = open(OPT_IDS);
  const forced = slots >= 2 ? pool.find(id => JOBS[id].explore && !seen.includes(id)) : undefined;
  const rest = byHash(pool.filter(id => id !== forced), key, f.day, 'opt');
  const opt = [...(forced ? [forced] : []), ...rest].slice(0, slots);
  const row = id => ({ id, need: needOf(id, f) });
  return { req: req.map(row), opt: opt.map(row) };
}

// ---- money ----------------------------------------------------------------------------------------------------------
const round2 = v => Math.round(v * 100) / 100;
// What an optional job pays (cents): a share of a feature goal's reward, halved on a venue's first day. Required jobs pay nothing.
export const payFor = (id, bv, venue = 0, crew = 4, firstDay = false) =>
  round2(rewardFor(bv, venue, crew) * (JOBS[id]?.share ?? 0) * (firstDay ? FIRST_DAY : 1));

// ---- the live state, the bell and the save ----------------------------------------------------------------------------
// state: { day, crew, rows: [{ id, req, need, have, done, paid }] }. At the bell: which required jobs were missed.
export function settle(state) {
  const req = (state?.rows ?? []).filter(r => r.req), missed = req.filter(r => !r.done).map(r => r.id);
  return { reqDone: req.length - missed.length, reqN: req.length, missed };
}
// A save's jobs key, cleaned. Junk (or nothing) loads as nothing seen and nothing paid. A streak an older build saved is
// dropped. paid: { day, ids: { id: cash } } is what today's optional jobs have already paid, so a day that is played again
// (the server restarted mid-shift) does not pay them twice.
export function cleanSave(saved) {
  const o = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const seen = Array.isArray(o.seen) ? [...new Set(o.seen.filter(id => typeof id === 'string' && EXPLORE_IDS.includes(id)))] : [];
  const day = Number.isInteger(o.paid?.day) && o.paid.day > 0 ? o.paid.day : 0, ids = {};
  if (day && o.paid.ids && typeof o.paid.ids === 'object') for (const id of OPT_IDS) { const v = o.paid.ids[id]; if (Object.hasOwn(o.paid.ids, id) && Number.isFinite(v) && v >= 0) ids[id] = round2(v); }
  return { seen, paid: { day: Object.keys(ids).length ? day : 0, ids } };
}

// ---- the words, from the wire ------------------------------------------------------------------------------------------
// The wire (s.mods.jobs): { r: [[id, have, need, done 0|1, pay (whole dollars)]], end?: { rd, rn, paid, miss: [ids] } }.
export const rowText = (id, need) => JOBS[id]?.text(need) ?? '';
const dollars = n => '$' + commas(n);

// The rows, split into the two groups, each: { id, req, text, have, need, count, done, pay }.
export function rowsOf(w) {
  const rows = (w?.r ?? []).filter(r => Array.isArray(r) && JOBS[r[0]]).map(([id, have, need, done, pay]) => ({
    id, req: !!JOBS[id].req, text: rowText(id, need), have, need, count: JOBS[id].kind === 'count' && need > 1, done: !!done, pay: pay || 0 }));
  return { req: rows.filter(r => r.req), opt: rows.filter(r => !r.req) };
}
export const headings = () => ({ req: 'REQUIRED', opt: 'OPTIONAL · PAYS CASH' });
// A row's right-hand side: the count while it is open, the pay for an optional job ("+$22", "+$14 paid").
export function rowParts(r) {
  const n = r.count && !r.done ? `${commas(r.have)} / ${commas(r.need)}` : '';
  const pay = r.req ? '' : r.done ? `+${dollars(r.pay)} paid` : `+${dollars(r.pay)}`;
  return [n, pay];
}
export const rowRight = r => rowParts(r).filter(Boolean).join('  ');
export const rowLine = r => `${r.done ? '✓' : '○'} ${r.text}${rowRight(r) ? '  ' + rowRight(r) : ''}`;

// The toast for a finished job: "Job done! Go inside the Rat Cabin. +$22" / "Required job done! Serve 2 fries."
export function toastText(e) {
  const t = rowText(e?.id, e?.need);
  if (!t) return '';
  return e.req ? `Required job done! ${t}.` : `Job done! ${t}.${e.pay > 0 ? ' +' + dollars(Math.round(e.pay)) : ''}`;
}

// The end-of-shift card's lines.
export function reportLines(w) {
  const e = w?.end;
  if (!e || !(e.rn > 0 || w.r?.length)) return [];
  const { opt } = rowsOf(w), od = opt.filter(r => r.done).length, out = [];
  const miss = (e.miss ?? []).map(id => rowText(id, (w.r.find(r => r[0] === id) ?? [])[2])).filter(Boolean);
  if (e.rn > 0) out.push(`Required jobs: ${e.rd} of ${e.rn} done.` + (miss.length ? ` Missed: ${miss.join(', ')}.` : ''));
  if (opt.length) out.push(`Optional jobs: ${od} of ${opt.length} done` + (e.paid > 0 ? ` · +${dollars(Math.round(e.paid))}` : ''));
  return out;
}
