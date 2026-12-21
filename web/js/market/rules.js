// Fairway Futures: the crew's betting board (pure: no DOM, no three, no server). server/venues/market.mjs watches the
// shift and calls these; web/js/views/market.js draws what they say.
//
// What it is: from the Stadium on, each shift lists a few yes/no markets on things that really happen that day. A Rat
// buys a side one LOT at a time with the crew's cash. The house (Fairway Holdings) takes the other side of every
// trade, so it works the same solo. Everything settles at the bell.
//
// Two kinds of market, and the board shows which is which:
//   honest : nobody on the crew can cheaply decide it (the saucer, the dragon's side, a seeded coin). The house knows
//            the real chance and charges VIG on top, so on average a bet loses a little.
//   insider: the crew can throw it on purpose (miss the target, fail Gary, walk into MOW-E, get concussed, burn the
//            fries). That is the joke, and it is allowed. It is not free money, for four reasons that are all here:
//              1. The side you can throw is priced as if you will (`yes` is far above the natural chance).
//              2. The price climbs with every lot the crew buys on that side (`slip`), so piling in pays less.
//              3. Each side of each market takes only `lots` lots from the whole crew (a position limit).
//              4. Compliance audits a crowded winning insider book one time in AUDIT_IN and takes the profit and a fee.
//            The throw itself costs what it always cost in the game (the bonus, the Seal, a Rat on the floor).
//            `fixPlan` and THROW below are the numbers; test/market.test.mjs holds a tidy fix to a few percent of a shift.
//
// Money: a lot is 1% of a reference shift (`lotFor`), a Rat may stake PLAYER_LOTS lots a shift, and a buy the bank
// cannot cover is refused, so cash never goes below zero. Winnings never count as shift income (no record, no bonus).
//
// Fair and safe: the client only ever sends "buy one lot of this side". Outcomes are observed by the server. Draws use
// `unit` below (a hash of a key and the day), never the game's shared rng. The key is the crew's own secret (`k`, made
// by the server, saved, never sent), so nobody can work out the share price, the named Rat or an audit from the crew
// code. The dragon's side and the saucer are the game's own seeded events and stay as the game draws them.

export const MKT = Object.freeze({
  VENUE: 3,          // the Stadium: the first venue with a jumbotron to run a ticker on, and late enough that a lot matters
  LOT: 0.01,         // a lot is this share of the reference shift
  PLAYER_LOTS: 10,   // lots one Rat may stake in a shift (10% of a shift), counted by name so leaving does not reset it
  CREW_LOTS: 30,     // lots the whole crew may stake in a shift, however many names are on the roster
  CLOSE: 0.25,       // trading shuts this far into the shift
  PMIN: 0.05, PMAX: 0.97,
  VIG: 0.03,         // the house's edge on each side of an honest market
  HONEST_LOTS: 6, HONEST_SLIP: 0.08,
  AUDIT_IN: 6,       // a crowded winning insider book is audited one time in this many
  AUDIT_CROWD: 0.5,  // "crowded": the crew holds at least this share of the side's limit
  AUDIT_FEE: 1,      // lots, on top of the forfeited profit
  FHI_AT: 0.6,       // the share price "closes" this far into the shift
  BURNT: 2,          // burnt orders for the fries market
  GARY_FAILS: 3,
  RATE: 0.12,        // s between two buys from one Rat
  // The crew's record on an insider market: each result fades the older ones by KEEP, the prior counts as W results,
  // YES costs its measured chance plus EDGE, and at least HOT[n] for n listings after it last came out YES.
  KEEP: 0.85, W: 1, EDGE: 0.1, HOT: Object.freeze([0.97, 0.75, 0.6, 0.5]),
});

// The board, in the order it is shown. `q` is the question (a name goes in for {who}). Insider rows carry their own
// prices; honest rows are priced from the day's real chance (`fair`).
export const MARKETS = Object.freeze([
  { id: 'saucer', kind: 'honest', q: 'A saucer visits today?', yes: 'A saucer came.', no: 'The saucer had other plans.' },
  { id: 'dragon', kind: 'honest', q: 'The dragon arrives from the left?', yes: 'The dragon came from the left.', no: 'The dragon came from the right.' },
  { id: 'fhi', kind: 'honest', q: 'Fairway Holdings (FHI) closes up?', yes: 'FHI closed up. Nobody knows why.', no: 'FHI closed down. Nobody is surprised.' },
  { id: 'target', kind: 'insider', q: 'The crew misses the daily target?', yesP: 0.20, lots: 10, slip: 0.25,
    yes: 'Target missed. Someone saw this coming.', no: 'Target hit. Regrettably professional.' },
  // Gary's Seal is worth far more of a Stadium shift than of a later one, so failing him costs more there: `late` is
  // the YES price from the County on.
  { id: 'gary', kind: 'insider', q: 'Gary finds 3 or more problems?', yesP: 0.20, late: 0.36, lots: 9, slip: 0.25,
    yes: 'Gary found plenty. Gary is thrilled.', no: 'Gary was satisfied. Nobody is happy about it.' },
  { id: 'mowe', kind: 'insider', q: 'MOW-E flattens a Rat?', yesP: 0.50, lots: 6, slip: 0.20,
    yes: 'A Rat met MOW-E. Recreationally.', no: 'MOW-E flattened nobody. A quiet day for the mower.' },
  { id: 'double', kind: 'insider', q: '{who} sees double?', yesP: 0.40, lots: 6, slip: 0.25,
    yes: '{who} is seeing two of everything.', no: '{who} kept a clear head.' },
  { id: 'fries', kind: 'insider', q: 'Two or more burnt orders?', yesP: 0.45, lots: 5, slip: 0.25,
    yes: 'The fries are burnt. Twice.', no: 'The kitchen held its nerve.' },
]);
export const BY_ID = Object.freeze(Object.fromEntries(MARKETS.map(m => [m.id, m])));
export const textOf = (line, who) => String(line ?? '').replace('{who}', who || 'A Rat');

// The words. Nothing here may name anything hidden on the range (test/market.test.mjs reads every string).
export const COPY = Object.freeze({
  brand: 'FAIRWAY FUTURES',
  tag: 'A Fairway Holdings subsidiary. Past performance was also bad.',
  small: 'Stakes are final. Outcomes are mostly final. Not financial advice. Barely advice.',
  insider: 'Insider trading is strictly prohibited.',
  honestTag: 'HONEST', insiderTag: 'INSIDER',
  closed: 'Trading is closed. Positions settle at the bell.',
  halted: 'Trading is halted. Today\'s books are already closed.',
  premarket: 'Pre-market. More listings at the opening bell.',
  none: 'No positions today. Compliance thanks you for your caution.',
  void: 'Market voided. The event did not occur, legally.',
  refundBoot: 'Fairway Futures: open positions were refunded after an outage.',
  win: 'Payout issued. Fairway Holdings is reviewing how.',
  loss: 'Markets were efficient. You were not.',
  even: 'You risked everything and changed nothing. Very corporate.',
  refund: 'All markets voided. Your money had a nice day out.',
  clean: ['Derek from Compliance reviewed the footage. Derek saw nothing.', 'No further action. Derek is on break.', 'Derek notes the outcome was "statistically bold". Case closed.'],
  audit: 'AUDIT: Derek looked up. Profits forfeited and a processing fee applied.',
  auditThanks: 'Fairway Holdings thanks you for your contribution to market integrity.',
  why: Object.freeze({ shut: 'Trading is closed.', done: 'That market has resolved.', full: 'Position limit reached. The house has had enough.',
    cap: 'You have reached your personal limit for today.', crew: 'The crew has reached its limit for today.', cash: 'The crew cannot cover that.', none: 'No such market.' }),
});

// A seeded 0..1 of its own (the crew's rng, and every seeded test, is untouched).
export function unit(key, day, salt = 0) {
  let h = ((key | 0) ^ Math.imul((day | 0) + 0x3a7 + (salt | 0) * 977, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
const SALT = Object.freeze({ fhiP: 1, fhi: 2, who: 3, audit: 10, derek: 30 });
const r2 = v => Math.round(v * 100) / 100;
const clampP = p => Math.max(MKT.PMIN, Math.min(MKT.PMAX, p));

// The reference shift: yesterday's income, or half the crew's best ever when there is no yesterday (a reload, a new
// venue's first morning). A lot is 1% of it, rounded to two figures so the board reads "$3,400", not "$3,412.77".
export function lotFor(lastShift, record) {
  const ref = Math.max(Number(lastShift) || 0, (Number(record) || 0) * 0.5, 100);
  const raw = ref * MKT.LOT, mag = 10 ** Math.max(0, Math.floor(Math.log10(raw)) - 1);
  return Math.max(1, Math.round(raw / mag) * mag);
}

// Today's seeded coin: the chance the house quotes, and how it lands.
export const fhiChance = (key, day) => 0.35 + 0.3 * unit(key, day, SALT.fhiP);
export const fhiUp = (key, day) => unit(key, day, SALT.fhi) < fhiChance(key, day);
// The Rat a "sees double" market names: one of the Rats on the range when it lists.
export function pickWho(names, key, day) {
  const list = [...new Set((names ?? []).filter(n => typeof n === 'string' && n))].sort();
  return list.length ? list[Math.min(list.length - 1, Math.floor(unit(key, day, SALT.who) * list.length))] : null;
}

// Every insider price follows the crew's own record, so no side is a gift to a crew that ends up on it anyway.
// rec: [results, yeses, results since the last YES], the first two faded (`recordStep`). YES costs the most of:
//   - the listed price (the one the fixing numbers are worked out for): it never costs less;
//   - how often it has come out YES for this crew, plus EDGE;
//   - HOT: a market that has just come out YES is dear for the next few listings, whoever made it happen. A crew
//     that fails the target day after day, or throws the same market on a rota, is buying at these.
// NO always costs PMAX. It is the side a crew delivers by simply doing its job, at no cost, on any day it likes, so
// any cheaper price is free money to a crew that throws one day and plays straight the next.
// Before there is a record the house assumes the dear side of each market, the same for every crew: Gary finds
// plenty and MOW-E flattens someone (bots: true of a Rat alone for Gary and of any crew for MOW-E), the target is
// usually hit, and nobody burns two orders by accident. It is not guessed from who is connected or who worked: a
// first build did that, and a second name online for the last second before the bell bought Gary YES at 20c
// instead of 80c. So the Gary and MOW-E fixes open only once the crew has shown the house a few clean days.
export const PRIOR = Object.freeze({ target: 0.15, gary: 0.7, mowe: 0.8, double: 0.08, fries: 0.05 });
export const RECORDED = Object.freeze(Object.keys(PRIOR));
export function chanceOf(id, rec) {
  const n = Math.max(0, Number(rec?.[0]) || 0), y = Math.max(0, Math.min(n, Number(rec?.[1]) || 0));
  return (y + PRIOR[id] * MKT.W) / (n + MKT.W);
}
export function recordOdds(id, rec, venue = MKT.VENUE) {
  const d = BY_ID[id], p = chanceOf(id, rec), base = venue > MKT.VENUE && d.late ? d.late : d.yesP;
  const since = rec && rec[0] > 0 ? rec[2] : null, hot = Number.isInteger(since) && since < MKT.HOT.length ? MKT.HOT[since] : 0;
  return { yesP: clampP(Math.max(base, p + MKT.EDGE, hot)), noP: MKT.PMAX };
}
// One more result. `since` stops counting at 99: all that matters is whether it is still inside HOT.
export const recordStep = (rec, yes) => [r2((Number(rec?.[0]) || 0) * MKT.KEEP + 1), r2((Number(rec?.[1]) || 0) * MKT.KEEP + (yes ? 1 : 0)), yes ? 0 : Math.min(99, (Number.isInteger(rec?.[2]) ? rec[2] : 98) + 1)];

// Which markets list. f: the facts the server knows.
//   stage 'lobby': before the bell, only what does not depend on the morning (the rest list when the range opens).
//   stage 'shift': the morning is known.
// A market lists only if its event can happen today:
//   saucer: f.saucer = the real chance today (0 or missing: it cannot come) · dragon: a daily fly-by · fhi: always
//   target: f.target (there is a review today) · gary: f.gary (his day) · mowe: f.mowe (boss day) and no knight suit
//   double: f.who (a Rat to name) and no knight suit (a suit never falls) · fries: f.kitchen
// f.rec (the crew's record by market) and f.venue price the insider rows.
export function listFor(f) {
  const shift = f.stage === 'shift', out = [];
  const odds = id => recordOdds(id, f.rec?.[id], f.venue);
  const add = (id, extra) => out.push({ id, ...extra });
  if (shift && f.saucer > 0) add('saucer', { p: f.saucer });
  add('dragon', { p: 0.5 });
  add('fhi', { p: fhiChance(f.key, f.day) });
  if (f.target) add('target', odds('target'));
  if (shift && f.gary) add('gary', odds('gary'));
  if (shift && f.mowe && !f.suit) add('mowe', odds('mowe'));
  if (shift && f.who && !f.suit) add('double', { who: f.who, ...odds('double') });
  if (f.kitchen) add('fries', odds('fries'));
  return out;
}

// ---- one day's books ---------------------------------------------------------------------------------------------
// st: { d (the last day settled), net (lifetime, cents kept as dollars), day, lot, books, used, result, v }.
// A book: { id, p?, yesP?, noP? (this crew's prices), who?, fy, fn (lots filled per side), res: null | 'yes' | 'no' | 'void', pos: { name: { y: [lots, pays], n: [lots, pays] } } }.
// Books are keyed by a Rat's name, and a name can be any text ("__proto__" included): these maps have no prototype.
const bag = () => Object.create(null);
const int = (v, hi = 1e9) => (Number.isFinite(+v) ? Math.max(0, Math.min(hi, Math.floor(+v))) : 0);
export function createState(saved) {
  const s = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const open = Number.isFinite(+s.open) && +s.open > 0 ? r2(Math.min(+s.open, 1e12)) : 0;
  // An outage with stakes down closes that day's books: the refund is not a second go at the same day.
  const d = Math.max(int(s.d, 1e6), open ? int(s.od, 1e6) : 0);
  const rec = bag();
  for (const id of RECORDED) { const r = s.r?.[id]; if (!Array.isArray(r) || !(+r[0] > 0) || !Number.isFinite(+r[0]) || !Number.isFinite(+r[1])) continue;
    const n = Math.min(+r[0], 1 / (1 - MKT.KEEP));   // the most a faded count can reach: clamp it first, then the yeses to it
    rec[id] = [n, Math.max(0, Math.min(n, +r[1])), int(r[2] ?? 99, 99)]; }
  return { rec, shift: 0, d, net: Number.isFinite(+s.net) ? r2(+s.net) : 0, k: Number.isInteger(s.k) ? s.k : null, refund: open, day: 0, lot: 0, books: [], used: bag(), total: 0, result: null, v: 0 };
}
// What the save keeps: the last day settled (no double pay), the lifetime net, the crew's secret key, its record on
// the insider markets (`r`), and the cash a restart must give back (`open`, with `od` the day it was staked on: that
// day's books stay shut afterwards). A day whose shift has begun (`st.shift`) is saved as settled, staked on or not:
// its honest outcomes are seeded by the day, so a crew that saw them once must not be sold them again after a restart.
export function toSaved(st) {
  const open = openStake(st);
  // A day with only losing trades has no refund to carry its date. Seal it
  // in the save without closing the live board before the bell.
  const d = Math.max(st.d, st.total && !open ? st.day : 0, st.shift || 0);
  const r = Object.keys(st.rec ?? {}).length ? { r: { ...st.rec } } : {};
  return d || st.net || open || r.r ? { d, net: st.net, ...(st.k != null ? { k: st.k } : {}), ...r, ...(open ? { open, od: st.day } : {}) } : undefined;
}
export const halted = (st, day) => day <= st.d;
export const bookOf = (st, id) => st.books.find(b => b.id === id) ?? null;

// List today's markets. Books already open today (bought in the lobby) are kept with their positions.
export function openDay(st, day, lot, listing) {
  if (halted(st, day)) { st.day = day; st.books = []; st.used = bag(); st.total = 0; st.result = null; st.v++; return false; }
  if (st.day !== day) { st.day = day; st.lot = lot; st.books = []; st.used = bag(); st.total = 0; st.result = null; }
  for (const l of listing) {
    const def = BY_ID[l.id]; if (!def) continue;
    const have = bookOf(st, l.id);
    if (have) { if (l.p != null) have.p = l.p; continue; }
    st.books.push({ id: l.id, ...(l.p != null ? { p: l.p } : {}), ...(l.yesP ? { yesP: l.yesP, noP: l.noP } : {}), ...(l.who ? { who: l.who } : {}), fy: 0, fn: 0, res: null, pos: bag() });
  }
  st.books.sort((a, b) => MARKETS.indexOf(BY_ID[a.id]) - MARKETS.indexOf(BY_ID[b.id]));
  st.v++;
  return true;
}

export const limitOf = b => (BY_ID[b.id].kind === 'insider' ? BY_ID[b.id].lots : MKT.HONEST_LOTS);
const baseOf = (b, side) => { const d = BY_ID[b.id]; return d.kind === 'insider' ? (side === 'y' ? b.yesP ?? d.yesP : b.noP ?? MKT.PMAX) : (side === 'y' ? b.p : 1 - b.p) + MKT.VIG; };
// What one more lot of this side costs per $1 of payout, given what the crew already holds on it.
export function priceOf(b, side, filled = side === 'y' ? b.fy : b.fn) {
  const d = BY_ID[b.id], slip = d.kind === 'insider' ? d.slip : MKT.HONEST_SLIP;
  return clampP(baseOf(b, side) + slip * filled / limitOf(b));
}

// Buy one lot. open: is trading open (the server's clock decides). cash: the crew's bank now.
// Returns { ok: true, cost, price } or { ok: false, why }.
export function buy(st, name, id, side, cash, open = true) {
  const b = bookOf(st, id), s = side === 'n' ? 'n' : 'y';
  if (!b) return { ok: false, why: 'none' };
  if (!open) return { ok: false, why: 'shut' };
  if (b.res) return { ok: false, why: 'done' };
  const filled = s === 'y' ? b.fy : b.fn;
  if (filled >= limitOf(b)) return { ok: false, why: 'full' };
  if ((st.used[name] ?? 0) >= MKT.PLAYER_LOTS) return { ok: false, why: 'cap' };
  if (st.total >= MKT.CREW_LOTS) return { ok: false, why: 'crew' };
  if (!(cash >= st.lot)) return { ok: false, why: 'cash' };
  const price = priceOf(b, s);
  const mine = b.pos[name] ??= { y: [0, 0], n: [0, 0] };
  mine[s][0]++; mine[s][1] = r2(mine[s][1] + st.lot / price);
  if (s === 'y') b.fy++; else b.fn++;
  st.used[name] = (st.used[name] ?? 0) + 1; st.total++;
  st.v++;
  return { ok: true, cost: st.lot, price };
}

// The server saw how it came out. True if this call resolved it (once).
export function resolve(st, id, res) {
  const b = bookOf(st, id);
  if (!b || b.res || !['yes', 'no', 'void'].includes(res)) return false;
  b.res = res; st.v++;
  return true;
}
export const unresolved = st => st.books.filter(b => !b.res).map(b => b.id);
// The cash a restart gives back: every stake on a book still open or voided, and the stake (not the winnings) of a
// side that has already won. A side that has already lost stays lost, so walking away does not undo a bad bet.
export function openStake(st) {
  if (st.result) return 0;
  let lots = 0;
  for (const b of st.books) lots += b.res === 'yes' ? b.fy : b.res === 'no' ? b.fn : b.fy + b.fn;
  return r2(lots * st.lot);
}

// Is this winning insider book audited today? Only a crowded one can be.
export function audited(b, key, day) {
  const d = BY_ID[b.id];
  if (d.kind !== 'insider' || (b.res !== 'yes' && b.res !== 'no')) return false;
  const won = b.res === 'yes' ? b.fy : b.fn;
  if (won < Math.ceil(d.lots * MKT.AUDIT_CROWD)) return false;
  return unit(key, day, SALT.audit + MARKETS.indexOf(d)) < 1 / MKT.AUDIT_IN;
}

// The bell. Every book must be resolved first (the server voids what never had its chance). Returns the day's result
// and, the first time only, `pay`: the cash to put back in the bank. A second call pays nothing.
export function settle(st, key) {
  if (st.result) return { ...st.result, pay: 0 };
  const rows = [], by = bag();
  let staked = 0, paid = 0, fines = 0;
  for (const b of st.books) {
    const res = b.res ?? 'void', aud = audited(b, key, st.day);
    let bs = 0, bp = 0;
    for (const [name, pos] of Object.entries(b.pos)) {
      const stake = (pos.y[0] + pos.n[0]) * st.lot;
      const win = res === 'yes' ? pos.y : res === 'no' ? pos.n : null;
      const back = res === 'void' ? stake : aud ? win[0] * st.lot : win[1];   // audited: the stake comes back, the profit does not
      const who = by[name] ??= { name, staked: 0, paid: 0 };
      who.staked = r2(who.staked + stake); who.paid = r2(who.paid + back);
      bs += stake; bp += back;
    }
    const fine = aud ? Math.min(MKT.AUDIT_FEE * st.lot, bp) : 0;
    if (b.fy + b.fn > 0 || res !== 'void') rows.push({ id: b.id, ...(b.who ? { who: b.who } : {}), res, staked: r2(bs), paid: r2(bp - fine), ...(aud ? { audit: 1, fine: r2(fine) } : {}) });
    staked += bs; paid += bp - fine; fines += fine;
  }
  staked = r2(staked); paid = r2(paid);
  const net = r2(paid - staked);
  const insiderWon = rows.some(r => BY_ID[r.id].kind === 'insider' && !r.audit && r.paid > r.staked);
  st.result = { day: st.day, rows, by: Object.values(by).sort((a, b) => (b.paid - b.staked) - (a.paid - a.staked)), staked, paid, net, fines: r2(fines),
    ...(insiderWon ? { derek: Math.floor(unit(key, st.day, SALT.derek) * COPY.clean.length) } : {}) };
  for (const b of st.books) if (PRIOR[b.id] && (b.res === 'yes' || b.res === 'no')) (st.rec ??= bag())[b.id] = recordStep(st.rec[b.id], b.res === 'yes');   // staked on or not
  st.d = Math.max(st.d, st.day); st.net = r2(st.net + net); st.v++;
  return { ...st.result, pay: paid };
}
// The settlement card's last word.
export function quip(r) {
  if (!r || !(r.staked > 0)) return COPY.none;
  if (r.rows.every(x => x.res === 'void' || !(x.staked > 0))) return COPY.refund;
  return r.net > 0 ? COPY.win : r.net < 0 ? COPY.loss : COPY.even;
}

// What the snapshot carries (small: one row a market, one a Rat with a position). Prices are whole cents on the dollar.
export function wire(st, open, closeAt, names) {
  const cents = p => Math.round(p * 100);
  const m = st.books.map(b => ({ id: b.id, ...(b.who ? { a: b.who } : {}), k: limitOf(b), y: cents(priceOf(b, 'y')), n: cents(priceOf(b, 'n')), fy: b.fy, fn: b.fn, ...(b.res ? { r: b.res } : {}) }));
  const p = bag();
  for (const name of names ?? Object.keys(st.used)) {
    const h = {};
    for (const b of st.books) { const q = b.pos[name]; if (q && q.y[0] + q.n[0] > 0) h[b.id] = [q.y[0], q.n[0], r2(q.y[1]), r2(q.n[1])]; }
    if (st.used[name]) p[name] = { u: st.used[name], h };
  }
  return { v: st.v, lot: st.lot, t: st.total, o: open ? 1 : 0, ...(closeAt != null ? { c: closeAt } : {}), ...(halted(st, st.day) && !st.result ? { halt: 1 } : {}), m, p, net: st.net, ...(st.result ? { r: st.result } : {}) };
}

// ---- the fixing numbers --------------------------------------------------------------------------------------------
// What the crew gets for throwing an insider market after filling its limit on the side they throw, in lots. A lot is
// 1% of yesterday's income, so on a day that earns what yesterday did these read as "percent of a shift". `expected`
// takes the audit into account. base: the first lot's price (the listed YES price if left out).
export function fixPlan(id, lots, side = 'y', base) {
  const d = BY_ID[id], n = Math.min(lots ?? d.lots, d.lots), b = { id, fy: 0, fn: 0, ...(base ? { yesP: base } : {}) };
  let pays = 0;
  for (let i = 0; i < n; i++) pays += 1 / priceOf(b, side, i);
  const profit = pays - n, crowded = n >= Math.ceil(d.lots * MKT.AUDIT_CROWD), a = crowded ? 1 / MKT.AUDIT_IN : 0;
  return { lots: n, pays: r2(pays), profit: r2(profit), expected: r2((1 - a) * profit - a * Math.min(MKT.AUDIT_FEE, n)) };
}
// What the throw itself costs a crew of four, in lots. `good` is a tidy plan, `lazy` is a sloppy one.
//   target: MEASURED with bots (12 runs each, Stadium day 4 and County day 3): the 15% review bonus and next to no
//           income, 15.3% of the day, which is 16.5 lots on a day that earns a little more than yesterday. Lazy is an
//           estimate: the crew also stops working for the last quarter.
//   gary  : MEASURED the same way, at three failed stops: no Seal and his review in cash. 13.5% of a Stadium day
//           (15.5 lots), 5.8% of a County day (6.1 lots: `garyLate`). Lazy, four failed stops and filthy from his
//           warning on: 27% and 22% of the day.
//   A lot is 1% of YESTERDAY: at the Stadium, where a crew earns about a sixth more each day, a lot is worth about
//   0.85% of today, so the same fix nets less there (target: about break-even at the Stadium, +3.6% at the County;
//   Gary: +2.4% at the County, and his Stadium price takes about thirteen clean visits to earn).
//   mowe, double, fries: ESTIMATES from the rules, not measured. (The bot's fries throw cost nothing at the Stadium
//   and 8% of a County day, which no rule explains: unexplained, so the estimate stands.)
//   mowe  : one Rat flat and dizzy, their pocket on the grass (about 25 s of one Rat in four). Lazy: three tries.
//   double: a golf ball concusses one time in two, so about two knockdowns and the wait for them (45 s of one Rat).
//           Lazy: a Rat stands on the tee line for two minutes with a full pocket.
//   fries : two orders thrown away. Lazy: burnt at the rush, with the stock they used.
// The rows are for a crew whose record has earned the listed prices. Every YES makes the next few listings dear
// (`recordOdds`, HOT), so a fix is an occasional thing: the best rota on all five markets together is worth about
// two lots a shift after the throws' costs (test/market.test.mjs).
export const THROW = Object.freeze({
  target: { good: 16.5, lazy: 40 }, gary: { good: 15.5, lazy: 31 }, garyLate: { good: 6.1, lazy: 23.6 }, mowe: { good: 1.5, lazy: 4.5 }, double: { good: 2.7, lazy: 7 }, fries: { good: 1, lazy: 3 },
});
// The plans, as numbers: good = the crew fills the limit early and throws it tidily (a few lots ahead).
// lazy = a quarter of the limit, thrown sloppily. bust = staked in full and not thrown: the whole stake goes.
export function fixTable() {
  const row = (id, m, base) => {
    const full = fixPlan(m.id, undefined, 'y', base), few = fixPlan(m.id, Math.max(1, Math.round(m.lots / 4)), 'y', base), t = THROW[id];
    return { id, lots: full.lots, wins: full.expected, cost: t.good, good: r2(full.expected - t.good), lazy: r2(few.expected - t.lazy), bust: -full.lots };
  };
  return MARKETS.filter(m => m.kind === 'insider').flatMap(m => (m.late ? [row(m.id, m), row(m.id + 'Late', m, m.late)] : [row(m.id, m)]));
}
