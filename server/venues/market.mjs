// Fairway Futures, server side (web/js/market/rules.js has the rules, the prices and the fixing numbers). A venue
// module, so crew.mjs is untouched. It lists the day's markets, takes stakes out of the crew's bank, watches how each
// one comes out, and settles at the bell. The client only ever asks to buy one lot of one side.
//
// It reads crew state every tick (Gary's checks, the dragon's count, the saucer's visit) and uses the knockDown and
// serve hooks. It never scans crew.events: those are flushed every second tick.
//
// The no-exploit rules:
//   - A stake leaves the bank when it is placed and a buy the bank cannot cover is refused: cash never goes negative.
//   - Winnings are paid into crew.cash only, never crew.stats.cash: no record, no review bonus, no bigger lot tomorrow.
//   - Positions and the personal limit are kept by a Rat's name, so leaving and rejoining changes nothing.
//   - A market whose event never had its chance is voided and refunded: the dragon never flew, Gary gave no verdict,
//     MOW-E never came, the crew clocked out before an honest one could resolve, the game's ending.
//   - The last day settled is saved (`d`). A day at or before it lists nothing, so a replayed day cannot pay twice.
//   - Stakes on books still open are saved as `open` and refunded when the crew is next loaded (a restart mid-shift).
//     A side that had already lost is not refunded, and that day's books stay shut, so unloading the crew is no way out.
//   - The seeded share price, the named Rat and the audit come from the crew's own secret key (`k`), never the crew code.
//   - The whole crew may stake MKT.CREW_LOTS lots a shift, so joining under extra names does not raise the ceiling.
//
// Saved as save.mods.market: { d, net, k, r?, s?, open?, od? }. A save without the key has never traded.
// Actions: { t: 'market', k: 'buy', id, side: 'y' | 'n' }. Events: { t: 'market', k } with k one of `buy` (by, id, side,
// c: the price in cents), `res` (id, r: 'yes' | 'no' | 'void', a: the named Rat, bell: settled by the bell), `no` (to, why: a refused buy), `boot`.
import { randomInt } from 'node:crypto';
import { MKT, createState, toSaved, openDay, listFor, lotFor, buy, resolve, settle, bookOf, wire, halted, fhiUp, pickWho } from '../../web/js/market/rules.js';
import { UFO, dayBlock } from '../../web/js/uforules.js';
import { isPromotionDay } from '../../web/js/promoday.js';
import { CONCUSS } from '../../web/js/concussrules.js';

const cents = v => Math.round(v * 100) / 100;
const say = (crew, e) => crew.events.push({ t: 'market', ...e });
const names = crew => crew.online().filter(p => !p.helper).map(p => p.name);

// Can the saucer come today, and how likely is it? The same morning facts server/venues/ufo.mjs reads (that module
// runs after this one, so its own plan for today is not made yet, and this never peeks at it anyway).
function saucerChance(crew) {
  const ufo = crew.mods.state('ufo'); if (!ufo) return 0;
  const f = { day: crew.day, gary: !!crew.garyToday?.(), boss: !!crew.bossToday?.(), promo: isPromotionDay(crew), reveal: !!crew.pendingReveal || !!crew.endlessFresh,
    event: !!crew.memoEvent || !!crew.mods.state('goldrush')?.which, finale: crew.venue === 5 && !crew.endless && (!!crew.lastBucket || (crew.outstanding ?? 9) <= 1), shiftSecs: crew.shiftSecs };
  if (dayBlock(f)) return 0;
  const last = ufo.last > crew.day ? 0 : ufo.last, since = last > 0 ? crew.day - last : Infinity;
  if (since < UFO.GAP) return 0;
  return last > 0 && since >= UFO.FORCE_GAP ? 0.9 : UFO.CHANCE * 0.9;   // a planned visit can still be crowded out of its moment
}
function facts(crew, st, stage) {
  const ar = crew.perks?.armour ?? {};
  return { stage, key: st.k, day: crew.day,
    target: !crew.endless && crew.venue !== 5,   // the daily review (crew.mjs: no review at the Orbital or in endless)
    kitchen: !!crew.perks?.shed,
    rec: st.rec, seats: Math.max(names(crew).length, st.seats || 0), venue: crew.endless ? 6 : crew.venue,
    record: { days: Math.max(0, (crew.venueDay ?? 0) - (stage === 'shift' ? 1 : 0)), hits: crew.reviews ?? 0 },   // startShift has already counted today
    ...(stage === 'shift' ? { saucer: saucerChance(crew), gary: !!crew.garyToday(), mowe: !!crew.bossToday(), suit: !!(ar.suit && ar.mattress && ar.hat), who: pickWho(names(crew), st.k, crew.day) } : {}) };
}
// Yesterday's income: in the lobby it is still on the finished shift's stats (crew.lastShiftCash is only set at the
// next bell, and read there it is the day before's, which made a lot half its size).
const lot = crew => lotFor(crew.phase === 'shift' ? crew.lastShiftCash : crew.stats?.cash || crew.lastShiftCash, crew.records?.cash);
const trading = (crew, st) => !halted(st, crew.day) && st.day === crew.day && !st.result && (crew.phase === 'lobby' || (crew.phase === 'shift' && crew.shiftT < st.closeAt));

// bell: it was settled by the bell itself (the settlement card shows those, so the ticker stays quiet).
function done(crew, st, id, res, bell = false) {
  const b = bookOf(st, id);
  if (resolve(st, id, res)) { crew.dirty = true; say(crew, { k: 'res', id, r: res, ...(b.who ? { a: b.who } : {}), ...(bell ? { bell: 1 } : {}) }); }
}
const live = (st, id) => { const b = bookOf(st, id); return b && !b.res ? b : null; };

export default {
  id: 'market',
  venue: MKT.VENUE,

  // A restart with stakes on open books: they go back in the bank (the books themselves are not kept).
  init(crew, saved) {
    const st = { ...createState(saved), closeAt: 0, snap: null, snapV: -1, snapKey: '', clock: new Map(), w: null };
    st.k ??= randomInt(2 ** 31);   // the crew's secret key: saved with the first trade, never sent
    if (st.refund > 0) { crew.cash = cents(crew.cash + st.refund); crew.dirty = true; st.boot = st.refund; }
    st.refund = 0;
    return st;
  },

  startShift(crew, st) {
    st.clock.clear();
    st.closeAt = crew.shiftSecs * MKT.CLOSE;
    st.shift = crew.day;   // from here on the day is saved as settled: a restart does not sell its outcomes again
    st.w = { dragonN: crew.dragonN ?? 0, burnt: 0, mowe: false, reviews: crew.reviews, quota: false, ending: false };
    openDay(st, crew.day, st.day === crew.day && st.lot ? st.lot : lot(crew), listFor(facts(crew, st, 'shift')));
    crew.dirty = true;
  },

  tick(crew, st) {
    if (crew.phase === 'lobby') {   // pre-market: the listings that do not wait on the morning
      if (st.day !== crew.day) { openDay(st, crew.day, lot(crew), listFor(facts(crew, st, 'lobby'))); if (st.boot) { say(crew, { k: 'boot', cash: st.boot }); st.boot = 0; } }
      return;
    }
    if (crew.phase !== 'shift' || st.day !== crew.day || st.result || !st.w) return;
    const w = st.w;
    if (live(st, 'saucer') && crew.mods.state('ufo')?.visit) done(crew, st, 'saucer', 'yes');
    // The growl names its side WARN seconds before the pass, and it is committed then: the market resolves on the growl,
    // so nobody buys the side they have just been told. A fly-by forced with no growl (a dev route) is read from its
    // own event if that is still on the list, and voided if not: never from the day's plan, which it did not follow.
    if (live(st, 'dragon') && crew.dragonWarn) done(crew, st, 'dragon', crew.dragonWarn.dir === 1 ? 'yes' : 'no');
    else if (live(st, 'dragon') && (crew.dragonN ?? 0) > w.dragonN) { const ev = crew.events.findLast(e => e.t === 'dragon'); done(crew, st, 'dragon', ev ? (ev.dir === 1 ? 'yes' : 'no') : 'void'); }
    if (live(st, 'fhi') && crew.shiftT >= crew.shiftSecs * MKT.FHI_AT) done(crew, st, 'fhi', fhiUp(st.k, crew.day) ? 'yes' : 'no');
    if (live(st, 'gary') && crew.gary?.phase === 'done') done(crew, st, 'gary', (crew.gary.checks ?? []).filter(c => !c.ok).length >= MKT.GARY_FAILS ? 'yes' : 'no');
    if (!w.mowe && crew.mower?.kind === 'boss') w.mowe = true;
  },

  knockDown(crew, st, p, by) {
    if (crew.phase !== 'shift' || p.helper || !(p.down > 0)) return;
    if (by === 'mower' && live(st, 'mowe')) done(crew, st, 'mowe', 'yes');
    const d = live(st, 'double');
    if (by == null && d && p.name === d.who && p.double === CONCUSS.SECS) done(crew, st, 'double', 'yes');   // the timer is full: this very hit set it
  },

  serve(crew, st, p, { quality }) {
    if (crew.phase !== 'shift' || quality !== 'burnt' || !st.w || !live(st, 'fries')) return;
    if (++st.w.burnt >= MKT.BURNT) done(crew, st, 'fries', 'yes');
  },

  // Before the review: note where it stood, so reportRows can tell whether today's target was hit.
  endShift(crew, st, ending) {
    if (st.w) { st.w.reviews = crew.reviews; st.w.quota = !!crew.quota && !ending; st.w.ending = !!ending; }
    st.seats = Math.min(6, names(crew).length);
  },

  // The bell, after the review is judged (the one hook that runs then). Everything still open is settled or voided,
  // and the bank is paid once. It adds no row of its own to the report: the view draws the settlement.
  reportRows(crew, st) {
    if (st.day !== crew.day || st.result || halted(st, crew.day)) return [];
    const w = st.w ?? { ending: true }, cut = w.ending || !!crew.earlyBell;   // cut short: an honest market that had not resolved is void
    const open = id => !!live(st, id);
    const ar = crew.perks?.armour ?? {}, suit = !!(ar.suit && ar.mattress && ar.hat);   // bought mid-shift: nobody could fall after that
    // The saucer: a bell rung before its window had passed voids it; after that, it simply did not come.
    if (open('saucer')) done(crew, st, 'saucer', w.ending || (cut && crew.shiftT < crew.shiftSecs * UFO.AT[1]) ? 'void' : 'no', true);
    if (open('dragon')) done(crew, st, 'dragon', 'void', true);
    if (open('fhi')) done(crew, st, 'fhi', 'void', true);
    if (open('target')) done(crew, st, 'target', w.quota ? (crew.reviews > w.reviews ? 'no' : 'yes') : 'void', true);
    if (open('gary')) done(crew, st, 'gary', 'void', true);
    if (open('mowe')) done(crew, st, 'mowe', w.mowe && !w.ending && !suit ? 'no' : 'void', true);
    if (open('double')) done(crew, st, 'double', w.ending || suit ? 'void' : 'no', true);   // the named Rat leaving is NO: walking out is not a way out of a bet
    if (open('fries')) done(crew, st, 'fries', w.ending ? 'void' : 'no', true);
    const r = settle(st, st.k);
    if (r.pay > 0) crew.cash = cents(crew.cash + r.pay);
    crew.dirty = true;
    return [];
  },

  input(crew, st, p, a) {
    if (a.t !== 'market') return false;
    if (a.k !== 'buy' || p.helper || typeof a.id !== 'string' || (a.side !== 'y' && a.side !== 'n')) return true;
    const now = crew.now() / 1000;
    if (now - (st.clock.get(p.id) ?? -Infinity) < MKT.RATE) return true;
    st.clock.set(p.id, now);
    const side = a.side;
    this.tick(crew, st);   // look first: nothing is sold on an event the server has already seen
    const r = buy(st, p.name, a.id, side, crew.cash, trading(crew, st));
    if (!r.ok) { say(crew, { k: 'no', to: p.id, why: r.why }); return true; }
    crew.cash = cents(crew.cash - r.cost); crew.dirty = true;
    say(crew, { k: 'buy', by: p.id, id: a.id, side, c: Math.round(r.price * 100), ...(bookOf(st, a.id).who ? { a: bookOf(st, a.id).who } : {}) });
    return true;
  },

  // Rebuilt only when a book changed or trading opened or shut: the same object is sent on every other tick.
  snapshot(crew, st) {
    if (st.day !== crew.day) return undefined;
    const open = trading(crew, st), key = `${crew.phase}:${open ? 1 : 0}`;
    if (st.snapV !== st.v || st.snapKey !== key) {
      st.snapV = st.v; st.snapKey = key;
      st.snap = wire(st, open, crew.phase === 'shift' ? Math.round(st.closeAt) : null);
    }
    return st.snap;
  },

  toSave(crew, st) { return toSaved(st); },
};
