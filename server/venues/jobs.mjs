// Shift jobs, server side: two or three easy required jobs and a few optional ones that pay cash (web/js/jobs.js has the
// table, the deal, the pay formula and the words). A venue module, so crew.mjs is untouched.
//
// Each morning the deal is made from the facts of that moment (what is unlocked, how many Rats are here) and then held:
// a purchase or a late joiner mid-shift does not change today's list. A counter is read each tick from the crew's own
// stats, from the serve and ping hooks, or from the events other code already pushes (each scanned once). An optional job
// pays the moment it completes. At the bell the required jobs settle the streak, and the finished rows stay on the
// snapshot through the report so the card can say what was done.
// Saved as save.mods.jobs: { streak, seen }, or nothing at all while both are empty, so an untouched save stays byte-identical.
import { menuFor } from '../../web/js/menu.js';
import { shackOpen } from '../../web/js/shack/rules.js';
import { JOBS, dealJobs, payFor, settle, cleanSave, hasJobs } from '../../web/js/jobs.js';

const cents = v => Math.round(v * 100) / 100;
const PAY_EVERY = 1;   // s: how often the pay an open job would make now is refreshed for the HUD

// The counters, one per job: what the crew has done so far this shift. Stats are zeroed every morning with the shift.
const hits = (st, k) => st.hits[k] ?? 0;
const READ = {
  bank: crew => crew.stats.deposited,
  bigbank: crew => crew.stats.deposited,
  hose: crew => { let n = 0; for (const p of crew.players.values()) if (!p.helper) n += p.shift?.hosed ?? 0; return n; },
  fries: (crew, st) => hits(st, 'fries'),
  hotdog: (crew, st) => hits(st, 'hotdog'),
  beer: (crew, st) => hits(st, 'beer'),
  perfect: (crew, st) => hits(st, 'perfect'),
  wash: crew => crew.stats.scrubbed,
  shack: (crew, st) => hits(st, 'shack'),
  oddity: (crew, st) => hits(st, 'oddity'),
  swing: crew => crew.stats.swings,
  green: crew => crew.stats.greens ?? 0,
  target: (crew, st) => hits(st, 'target'),
  ping: (crew, st) => hits(st, 'ping'),
  cart: crew => crew.stats.carted,
  dive: crew => crew.stats.dived ?? 0,
};

// The morning's facts, read once.
function factsOf(crew) {
  return { day: crew.day, venue: crew.venue, endless: !!crew.endless, crew: Math.max(1, Math.min(6, crew.onlineCount())),
    shed: !!crew.perks.shed, menu: menuFor(crew.venue), washer: !!crew.perks.washer, carts: crew.carts.length, pond: crew.pondOpen(), cabin: shackOpen(crew.up) };
}
// What each open optional job would pay now, for the HUD. The Ball Value moves a little, so it is read once a second.
function refreshPay(crew, st) {
  const bv = crew.valueNow().bv;
  for (const r of st.live.rows) if (!r.req && !r.done) st.pay[r.id] = payFor(r.id, bv, crew.venue, st.live.crew, st.live.streak);
}
const bump = (st, k) => { st.hits[k] = (st.hits[k] ?? 0) + 1; };
const pending = st => st.live?.rows.some(r => !r.done);
const wirePay = (st, r) => Math.max(1, Math.round(r.done ? r.paid : st.pay[r.id] ?? 0));

function complete(crew, st, r) {
  r.done = true; crew.dirty = true;
  let pay = 0;
  if (!r.req) {
    pay = payFor(r.id, crew.valueNow().bv, crew.venue, st.live.crew, st.live.streak);
    pay = crew.payCash(pay);
    const who = crew.online();
    for (const q of who) q.shift.cash = cents(q.shift.cash + pay / Math.max(1, who.length));   // the night's rows show everyone's share
    r.paid = pay;
    crew.stats.jobCash = cents((crew.stats.jobCash ?? 0) + pay);
    if (JOBS[r.id].explore && !st.seen.includes(r.id)) st.seen.push(r.id);
  }
  crew.events.push({ t: 'job', id: r.id, need: r.need, pay, ...(r.req ? { req: true } : {}) });
}

// Read every counter and mark what is done. Safe to call at any time in the shift, and at the bell.
function read(crew, st) {
  if (!pending(st)) return;
  for (const r of st.live.rows) {
    if (r.done) continue;
    r.have = Math.min(r.need, Math.max(r.have, Math.floor(READ[r.id](crew, st)) || 0));
    if (r.have >= r.need) complete(crew, st, r);
  }
}

// Events other code pushes, each counted once.
function scan(crew, st) {
  for (const e of crew.events) {
    if (st.scanned.has(e)) continue;
    st.scanned.add(e);
    if (e.t === 'target') bump(st, 'target');
    else if (e.t === 'washed' && typeof e.id === 'string') bump(st, 'oddity');   // a plain hopper wash carries no item id
  }
}

export default {
  id: 'jobs',
  venue: 0,

  init(crew, saved) {
    const s = cleanSave(saved);
    return { streak: s.streak, seen: s.seen, live: null, end: null, hits: {}, scanned: new WeakSet(), pay: {}, payT: 0 };
  },

  startShift(crew, st) {
    st.hits = {}; st.end = null; st.pay = {}; st.payT = 0; st.live = null;
    if (!hasJobs(crew.venue, crew.endless)) return;
    const f = factsOf(crew), deal = dealJobs({ key: crew.todayKey, day: crew.day, venue: crew.venue, endless: crew.endless, crew: f.crew, facts: f, seen: st.seen });
    const row = req => ({ id: req.id, req: req.req, need: req.need, have: 0, done: false, paid: 0 });
    st.live = { day: crew.day, crew: f.crew, streak: st.streak,
      rows: [...deal.req.map(r => row({ ...r, req: true })), ...deal.opt.map(r => row({ ...r, req: false }))] };
    refreshPay(crew, st);
    crew.dirty = true;
  },

  tick(crew, st, dt) {
    if (crew.phase !== 'shift' || !st.live) return;
    scan(crew, st);
    if (!pending(st)) return;
    if ((st.payT += dt) >= PAY_EVERY) {
      st.payT = 0;
      refreshPay(crew, st);
    }
    if (!st.hits.shack) { const inside = crew.mods.state('shack')?.in; if (inside?.size > 0) bump(st, 'shack'); }
    read(crew, st);
  },

  serve(crew, st, p, { item, quality }) {
    if (!st.live || quality === 'burnt') return;
    if (item === 'fries' || item === 'hotdog' || item === 'beer') bump(st, item);
    if (quality === 'perfect') bump(st, 'perfect');
  },

  ping(crew, st) { if (st.live) bump(st, 'ping'); },

  // The bell: one last read (the carriers have banked), then the streak. The rows stay for the report.
  endShift(crew, st) {
    if (!st.live || st.end) return;
    scan(crew, st);
    read(crew, st);
    const s = settle(st.live);
    st.end = { rd: s.reqDone, rn: s.reqN, paid: cents(st.live.rows.reduce((n, r) => n + (r.paid || 0), 0)), st: s.streak, miss: s.missed };
    st.streak = s.streak;
    crew.dirty = true;
  },

  // Small: the streak this shift pays at, one row per job, and the bell's summary once it has rung.
  snapshot(crew, st) {
    if (!st.live) return undefined;
    return { k: st.live.streak, r: st.live.rows.map(r => [r.id, r.have, r.need, r.done ? 1 : 0, r.req ? 0 : wirePay(st, r)]),
      ...(st.end ? { end: { rd: st.end.rd, rn: st.end.rn, paid: Math.round(st.end.paid), st: st.end.st, miss: st.end.miss } } : {}) };
  },

  toSave(crew, st) {
    return st.streak > 0 || st.seen.length ? { streak: st.streak, seen: [...st.seen] } : undefined;
  },
};
