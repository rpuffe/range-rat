// Shift jobs, server side: two or three easy required jobs and a few optional ones that pay cash (web/js/jobs.js has the
// table, the deal, the pay formula and the words). A venue module, so crew.mjs is untouched.
//
// Each morning the deal is made from the facts of that moment (what is unlocked, how many Rats are here) and then held:
// a purchase or a late joiner mid-shift does not change today's list, and what each optional job pays is fixed then too,
// so the HUD's figure is the figure paid. A counter is read each tick from the crew's own stats or from the serve and ping
// hooks. Never from crew.events: other modules push after this one's tick and the server flushes the list between ticks,
// so half of them would be missed. An optional job pays the moment it completes. At the bell the missed required jobs are named, and the finished rows stay on the
// snapshot through the report so the card can say what was done.
// Saved as save.mods.jobs: { seen, paid }, or nothing at all while both are empty, so an untouched save stays byte-identical.
// paid is what today's optional jobs have paid: a day played again after a restart shows them done and pays nothing more.
import { menuFor } from '../../web/js/menu.js';
import { shackOpen } from '../../web/js/shack/rules.js';
import { robotOwned } from '../../web/js/robotrules.js';
import { JOBS, dealJobs, payFor, settle, cleanSave, hasJobs } from '../../web/js/jobs.js';

const cents = v => Math.round(v * 100) / 100;

// The counters, one per job: what the crew has done so far this shift. Stats are zeroed every morning with the shift.
const hits = (st, k) => st.hits[k] ?? 0;
// Every job counts what the Rats did themselves, summed over the real players' own shift rows. The crew-wide stats also
// count hired help, autopilot carts, the washer's motor and the night crew, and a job read from those finishes (and pays)
// while the crew stands still. st.work keeps each seat's row (the live object), so what a Rat did still counts after they leave.
const rats = (st, k) => { let n = 0; for (const row of st.work.values()) n += row[k] ?? 0; return n; };
// Banked by hand, plus what a cart a Rat was driving scooped.
const ratBanked = (crew, st) => rats(st, 'banked') + rats(st, 'carted');
const READ = {
  bank: ratBanked,
  bigbank: ratBanked,
  hose: (crew, st) => rats(st, 'hosed') + rats(st, 'rinsed'),   // rinsed: carts and oddities, which the ledger leaves out
  fries: (crew, st) => hits(st, 'fries'),
  hotdog: (crew, st) => hits(st, 'hotdog'),
  beer: (crew, st) => hits(st, 'beer'),
  perfect: (crew, st) => hits(st, 'perfect'),
  wash: (crew, st) => rats(st, 'scrubbed'),   // cranked by a Rat: the motor and GERALD wash as 'machine' and 'robot'
  shack: (crew, st) => hits(st, 'shack'),
  oddity: crew => crew.stats.weird ?? 0,
  swing: crew => crew.stats.swings,
  green: crew => crew.stats.greens ?? 0,
  target: crew => crew.stats.targets ?? 0,
  ping: (crew, st) => hits(st, 'ping'),
  cart: (crew, st) => rats(st, 'carted'),
  dive: crew => crew.stats.dived ?? 0,
};

// The morning's facts, read once.
function factsOf(crew) {
  return { day: crew.day, venue: crew.venue, endless: !!crew.endless, crew: Math.max(1, Math.min(6, crew.onlineCount())),
    shed: !!crew.perks.shed, menu: menuFor(crew.venue), washer: crew.perks.washer > 0 && !crew.perks.washAuto && !robotOwned(crew.up), carts: crew.carts.length, pond: crew.pondOpen(), cabin: shackOpen(crew.up) };
}
const firstDay = crew => crew.venue > 0 && !crew.endless && crew.venueDay <= 1;
const bump = (st, k) => { st.hits[k] = (st.hits[k] ?? 0) + 1; };
const pending = st => st.live?.rows.some(r => !r.done);
const wirePay = (st, r) => Math.round(r.done ? r.paid : st.pay[r.id] ?? 0);

function complete(crew, st, r) {
  r.done = true; crew.dirty = true;
  let pay = 0;
  if (!r.req) {
    // A day played again may deal a job the first run never saw: the day still pays for no more jobs than it dealt.
    const room = Object.keys(st.paid.ids).length < st.live.rows.filter(x => !x.req).length;
    pay = room ? crew.payCash(st.pay[r.id] ?? 0) : 0;
    st.paid.ids[r.id] = pay;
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
  for (const p of crew.players.values()) if (!p.helper && p.shift) st.work.set(p.id, p.shift);
  for (const r of st.live.rows) {
    if (r.done) continue;
    r.have = Math.min(r.need, Math.max(r.have, Math.floor(READ[r.id](crew, st)) || 0));
    if (r.have >= r.need) complete(crew, st, r);
  }
}

export default {
  id: 'jobs',
  venue: 0,

  init(crew, saved) {
    const s = cleanSave(saved);
    return { seen: s.seen, paid: s.paid, live: null, end: null, hits: {}, pay: {}, work: new Map() };
  },

  startShift(crew, st) {
    st.work.clear(); st.hits = {}; st.end = null; st.pay = {}; st.live = null;
    if (st.paid.day !== crew.day) st.paid = { day: crew.day, ids: {} };
    if (!hasJobs(crew.venue, crew.endless)) return;
    const f = factsOf(crew), deal = dealJobs({ key: crew.todayKey, day: crew.day, venue: crew.venue, endless: crew.endless, crew: f.crew, facts: f, seen: st.seen });
    const was = id => Object.hasOwn(st.paid.ids, id);   // paid earlier today, before a restart
    const row = r => (!r.req && was(r.id) ? { id: r.id, req: false, need: r.need, have: r.need, done: true, paid: st.paid.ids[r.id] }
      : { id: r.id, req: r.req, need: r.need, have: 0, done: false, paid: 0 });
    st.live = { day: crew.day, crew: f.crew,
      rows: [...deal.req.map(r => row({ ...r, req: true })), ...deal.opt.map(r => row({ ...r, req: false }))] };
    const bv = crew.valueNow().bv, first = firstDay(crew);
    for (const r of st.live.rows) if (!r.req && !r.done) st.pay[r.id] = Math.max(1, Math.round(payFor(r.id, bv, crew.venue, f.crew, first)));
    crew.dirty = true;
  },

  tick(crew, st, dt) {
    if (crew.phase !== 'shift' || !st.live) return;
    if (!pending(st)) return;
    if (!st.hits.shack) { const inside = crew.mods.state('shack')?.in; if (inside?.size > 0) bump(st, 'shack'); }
    read(crew, st);
  },

  serve(crew, st, p, { item, quality }) {
    if (!st.live || quality === 'burnt') return;
    if (item === 'fries' || item === 'hotdog' || item === 'beer') bump(st, item);
    if (quality === 'perfect') bump(st, 'perfect');
  },

  ping(crew, st) { if (st.live) bump(st, 'ping'); },

  // The bell: one last read (the carriers have banked), then the tally. The rows stay for the report.
  endShift(crew, st) {
    if (!st.live || st.end) return;
    read(crew, st);
    const s = settle(st.live);
    st.end = { rd: s.reqDone, rn: s.reqN, paid: cents(st.live.rows.reduce((n, r) => n + (r.paid || 0), 0)), miss: s.missed };
    crew.dirty = true;
  },

  // Small: one row per job, and the bell's summary once it has rung.
  snapshot(crew, st) {
    if (!st.live) return undefined;
    return { r: st.live.rows.map(r => [r.id, r.have, r.need, r.done ? 1 : 0, r.req ? 0 : wirePay(st, r)]),
      ...(st.end ? { end: { rd: st.end.rd, rn: st.end.rn, paid: Math.round(st.end.paid), miss: st.end.miss } } : {}) };
  },

  toSave(crew, st) {
    const paid = Object.keys(st.paid.ids).length ? { paid: { day: st.paid.day, ids: { ...st.paid.ids } } } : {};
    return st.seen.length || paid.paid ? { seen: [...st.seen], ...paid } : undefined;
  },
};
