// Fairway Futures: the rules (web/js/market/rules.js) and the server module (server/venues/market.mjs). Which markets
// list on which days, prices, limits, settlement and refunds, no double pay, what fixing a market is worth, saves both
// ways, and that nothing here draws on the game's shared rng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Crew } from '../server/crew.mjs';
import { MODULES, checkModule } from '../server/venues/index.mjs';
import marketMod from '../server/venues/market.mjs';
import ufoMod from '../server/venues/ufo.mjs';
import { CONCUSS } from '../web/js/concussrules.js';
import { MKT, MARKETS, BY_ID, COPY, THROW, textOf, unit, lotFor, fhiChance, fhiUp, pickWho, listFor, createState, toSaved, halted, openDay, bookOf, limitOf, priceOf, buy, resolve,
  recordOdds, recordStep, chanceOf, PRIOR, unresolved, openStake, audited, settle, quip, wire, fixPlan, fixTable } from '../web/js/market/rules.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const FILES = ['web/js/market/rules.js', 'web/js/views/market.js', 'server/venues/market.mjs', 'scripts/market-check.mjs'];
const KEY = 12345;
const ids = l => l.map(x => x.id);
const FULL = { stage: 'shift', key: KEY, day: 9, target: true, kitchen: true, saucer: 0.5, gary: true, mowe: true, suit: false, who: 'Ann' };
// A day's books with every market listed, at a $100 lot.
function day(over = {}, saved) {
  const st = createState(saved);
  openDay(st, 9, 100, listFor({ ...FULL, ...over }));
  return st;
}
const fill = (st, id, side, n, name = 'Ann', cash = 1e9) => { let cost = 0; for (let i = 0; i < n; i++) { const r = buy(st, name + (i >= MKT.PLAYER_LOTS ? i : ''), id, side, cash); assert.ok(r.ok, `${id} lot ${i}: ${r.why}`); cost += r.cost; } return cost; };
const voidRest = st => { for (const id of unresolved(st)) resolve(st, id, 'void'); };

// ---------------------------------------------------------------- the board

test('eight markets: three honest, five insider, each a short yes/no question', () => {
  assert.equal(MARKETS.length, 8);
  assert.equal(MARKETS.filter(m => m.kind === 'honest').length, 3);
  assert.equal(MARKETS.filter(m => m.kind === 'insider').length, 5);
  for (const m of MARKETS) {
    assert.ok(textOf(m.q, 'Bartholomew').length <= 60, m.id); assert.match(m.q, /\?$/);
    assert.ok(m.yes && m.no, `${m.id} has a ticker line for both ways`);
    if (m.kind === 'insider') { assert.ok(m.yesP > 0 && m.yesP < 1 && m.lots >= 1 && m.slip > 0, m.id); assert.ok(THROW[m.id], `${m.id} has its throw cost written down`); }
  }
});

test('no market text, and no file of the feature, names the hidden place', () => {
  const words = [...MARKETS.flatMap(m => [m.q, m.yes, m.no]), ...Object.values(COPY).flatMap(v => (typeof v === 'string' ? [v] : Object.values(v)))].join(' | ');
  assert.doesNotMatch(words, /mouse|mice|ratsq|\bhole\b|cheese|squeak/i);
  for (const f of FILES) assert.doesNotMatch(read(f), /mouse|mice|ratsq|\bhole\b/i, f);
  assert.doesNotMatch(words, /—/, 'no long dashes in the copy');
  assert.doesNotMatch(words + COPY.brand, /polymarket|kalshi|predictit|robinhood|draftkings|fanduel/i);
});

test('a market lists only on a day its event can happen', () => {
  assert.deepEqual(ids(listFor(FULL)), ['saucer', 'dragon', 'fhi', 'target', 'gary', 'mowe', 'double', 'fries']);
  assert.ok(!ids(listFor({ ...FULL, saucer: 0 })).includes('saucer'), 'a day the saucer cannot come');
  assert.ok(!ids(listFor({ ...FULL, gary: false })).includes('gary'), 'not Gary\'s day');
  assert.ok(!ids(listFor({ ...FULL, mowe: false })).includes('mowe'), 'not a boss day');
  assert.ok(!ids(listFor({ ...FULL, target: false })).includes('target'), 'no review (the Orbital, endless)');
  assert.ok(!ids(listFor({ ...FULL, kitchen: false })).includes('fries'), 'no kitchen');
  assert.ok(!ids(listFor({ ...FULL, who: null })).includes('double'), 'nobody to name');
  const suit = ids(listFor({ ...FULL, suit: true }));
  assert.ok(!suit.includes('mowe') && !suit.includes('double'), 'a crew in knight suits never falls: neither can happen');
});
test('before the bell only the markets that do not wait on the morning list, and the rest join at the bell with positions kept', () => {
  const pre = listFor({ ...FULL, stage: 'lobby' });
  assert.deepEqual(ids(pre), ['dragon', 'fhi', 'target', 'fries']);
  const st = createState(); openDay(st, 9, 100, pre);
  fill(st, 'fries', 'y', 2);
  openDay(st, 9, 999, listFor(FULL));
  assert.deepEqual(ids(st.books), ids(MARKETS), 'in the board\'s order');
  assert.equal(bookOf(st, 'fries').fy, 2); assert.equal(st.lot, 100, 'the lot does not change mid-day'); assert.equal(st.used.Ann, 2);
});

test('draws are the module\'s own hash: steady for a crew and a day, spread evenly, and the named Rat is one of the crew', () => {
  assert.equal(unit(KEY, 9, 2), unit(KEY, 9, 2)); assert.notEqual(unit(KEY, 9, 2), unit(KEY, 10, 2)); assert.notEqual(unit(KEY, 9, 1), unit(KEY, 9, 2));
  let up = 0, sum = 0; const N = 4000;
  for (let d = 1; d <= N; d++) { const p = fhiChance(KEY, d); assert.ok(p >= 0.35 && p <= 0.65); sum += p; if (fhiUp(KEY, d)) up++; }
  assert.ok(Math.abs(up / N - sum / N) < 0.03, `the coin lands as often as the house says (${up / N} against ${sum / N})`);
  assert.equal(pickWho([], KEY, 3), null);
  const seen = new Set(); for (let d = 1; d < 80; d++) seen.add(pickWho(['Bo', 'Ann', 'Cy', 'Ann'], KEY, d));
  assert.deepEqual([...seen].sort(), ['Ann', 'Bo', 'Cy']);
  assert.doesNotMatch(read('server/venues/market.mjs') + read('web/js/market/rules.js'), /crew\.rng|Math\.random/);
});

test('a lot is 1% of a reference shift, in round figures, and never nothing', () => {
  assert.equal(lotFor(452178.3, 100000), 4500);
  assert.equal(lotFor(0, 7241023.22), 36000, 'no yesterday: half the best shift ever');
  assert.equal(lotFor(0, 0), 1); assert.equal(lotFor(undefined, undefined), 1); assert.equal(lotFor(-5, NaN), 1);
  assert.equal(lotFor(1234, 0), 12);
});

// ---------------------------------------------------------------- prices and limits

test('the house takes an edge on honest markets, so a fair bet loses a little on average', () => {
  const st = day();
  for (const id of ['saucer', 'dragon', 'fhi']) {
    const b = bookOf(st, id), y = priceOf(b, 'y'), n = priceOf(b, 'n');
    assert.ok(Math.abs(y + n - (1 + 2 * MKT.VIG)) < 1e-9, id);
    assert.ok(b.p / y - 1 < 0 && (1 - b.p) / n - 1 < 0, `${id}: both sides have a negative expected return`);
  }
});
test('the price climbs as the crew piles in on a side, and the other side does not get cheaper', () => {
  for (const m of MARKETS) {
    const st = day(), b = bookOf(st, m.id), n0 = priceOf(b, 'n');
    let last = 0;
    for (let i = 0; i < limitOf(b); i++) { const p = priceOf(b, 'y'); assert.ok(p > last || p === MKT.PMAX, `${m.id} lot ${i}`); last = p; fill(st, m.id, 'y', 1, 'R' + i); }
    assert.equal(priceOf(b, 'n'), n0);
    assert.ok(last >= MKT.PMIN && last <= MKT.PMAX);
  }
});
test('on an insider market the side the crew can throw is priced as if they will', () => {
  for (const m of MARKETS.filter(x => x.kind === 'insider')) assert.ok(m.yesP + MKT.PMAX >= 1.05, `${m.id}: the two sides cost well over a dollar together`);
});

test('limits: a side takes only so many lots from the whole crew, a Rat only so many a shift, and never more than the bank holds', () => {
  const st = day();
  for (let i = 0; i < BY_ID.fries.lots; i++) assert.ok(buy(st, 'R' + i, 'fries', 'y', 1e6).ok);
  assert.deepEqual(buy(st, 'Zed', 'fries', 'y', 1e6), { ok: false, why: 'full' });
  assert.ok(buy(st, 'Zed', 'fries', 'n', 1e6).ok, 'the other side has its own limit');
  for (let i = 0; i < MKT.PLAYER_LOTS; i++) assert.ok(buy(st, 'Ann', i < 5 ? 'target' : 'dragon', i % 2 ? 'y' : 'n', 1e6).ok, `lot ${i}`);
  assert.deepEqual(buy(st, 'Ann', 'fhi', 'y', 1e6), { ok: false, why: 'cap' });
  assert.deepEqual(buy(st, 'Bo', 'fhi', 'y', 99.99), { ok: false, why: 'cash' });
  assert.ok(buy(st, 'Bo', 'fhi', 'y', 100).ok, 'exactly a lot in the bank is enough');
  assert.deepEqual(buy(st, 'Bo', 'fhi', 'y', 1e6, false), { ok: false, why: 'shut' });
  assert.deepEqual(buy(st, 'Bo', 'nope', 'y', 1e6), { ok: false, why: 'none' });
  resolve(st, 'fhi', 'yes');
  assert.deepEqual(buy(st, 'Bo', 'fhi', 'y', 1e6), { ok: false, why: 'done' });
  assert.ok(MKT.PLAYER_LOTS * MKT.LOT <= 0.1 + 1e-9, 'a Rat can stake a tenth of a shift at most');
});

test('the target market is priced from the crew\'s own record, so a crew that usually misses cannot just buy "misses"', () => {
  assert.equal(recordOdds('target').yesP, 0.25, 'no record yet: a little over the listed price');
  assert.equal(recordOdds('target', recordStep(undefined, false)).yesP, BY_ID.target.yesP, 'one target hit: the listed price');
  assert.ok(recordOdds('target', [6, 5, 3]).yesP >= 0.75, 'a crew that usually misses');
  const st = createState({ r: { target: [6, 5, 3] } }); openDay(st, 9, 100, listFor({ ...FULL, rec: st.rec }));
  assert.ok(priceOf(bookOf(st, 'target'), 'y') >= 0.75);
  assert.equal(priceOf(bookOf(day(), 'target'), 'y'), 0.25);
});

// ---------------------------------------------------------------- settlement

test('the bell: winners are paid at the price they bought at, losers lose the stake, a voided market gives it back', () => {
  const st = day();
  fill(st, 'dragon', 'y', 2, 'Ann');   // wins
  fill(st, 'fhi', 'n', 1, 'Bo');       // loses
  fill(st, 'saucer', 'y', 3, 'Cy');    // void
  const want = 100 / priceOf({ id: 'dragon', p: 0.5, fy: 0 }, 'y', 0) + 100 / priceOf({ id: 'dragon', p: 0.5, fy: 1 }, 'y', 1);
  resolve(st, 'dragon', 'yes'); resolve(st, 'fhi', 'yes'); voidRest(st);
  assert.equal(openStake(st), 500, 'what a restart would give back: not the stake that has already lost');
  const r = settle(st, KEY);
  assert.equal(r.staked, 600);
  assert.ok(Math.abs(r.pay - (want + 300)) < 0.02, `paid ${r.pay}`);
  assert.equal(r.net, Math.round((r.pay - 600) * 100) / 100);
  const row = id => r.rows.find(x => x.id === id);
  assert.equal(row('saucer').paid, 300); assert.equal(row('fhi').paid, 0); assert.ok(row('dragon').paid > 200);
  assert.deepEqual(r.by.map(x => x.name), ['Ann', 'Cy', 'Bo'], 'best first');
  assert.equal(openStake(st), 0, 'nothing is open once settled');
});
test('no double pay: a second bell pays nothing, and a day already settled lists nothing', () => {
  const st = day();
  fill(st, 'dragon', 'y', 1); resolve(st, 'dragon', 'yes'); voidRest(st);
  const a = settle(st, KEY), b = settle(st, KEY);
  assert.ok(a.pay > 100); assert.equal(b.pay, 0); assert.equal(b.net, a.net);
  assert.equal(st.d, 9);
  const again = createState(toSaved(st));
  assert.ok(halted(again, 9) && halted(again, 3) && !halted(again, 10));
  assert.equal(openDay(again, 9, 100, listFor(FULL)), false);
  assert.deepEqual(again.books, []);
  assert.deepEqual(buy(again, 'Ann', 'dragon', 'y', 1e6), { ok: false, why: 'none' });
  assert.equal(settle(again, KEY).pay, 0);
});
test('a book nobody settled by hand counts as void: the stakes come back', () => {
  const st = day(); const cost = fill(st, 'gary', 'y', 2) + fill(st, 'mowe', 'n', 1, 'Bo');
  const r = settle(st, KEY);
  assert.equal(r.pay, cost); assert.equal(r.net, 0); assert.equal(quip(r), COPY.refund);
});
test('the settlement card\'s last word', () => {
  assert.equal(quip(settle(day(), KEY)), COPY.none);
  const win = day(); fill(win, 'dragon', 'y', 1); resolve(win, 'dragon', 'yes'); assert.equal(quip(settle(win, KEY)), COPY.win);
  const lose = day(); fill(lose, 'dragon', 'y', 1); resolve(lose, 'dragon', 'no'); assert.equal(quip(settle(lose, KEY)), COPY.loss);
  assert.equal(COPY.loss, 'Markets were efficient. You were not.');
});

test('Compliance: only a crowded winning insider book can be audited, about one time in six, and it takes the profit and a fee', () => {
  let hits = 0, crowded = 0; const N = 1200;
  for (let d = 1; d <= N; d++) {
    const b = { id: 'target', fy: 10, fn: 0, res: 'yes' };
    if (audited(b, KEY, d)) hits++;
    assert.equal(audited({ ...b, fy: 4 }, KEY, d), false, 'under half the limit: never');
    assert.equal(audited({ id: 'dragon', p: 0.5, fy: 6, fn: 0, res: 'yes' }, KEY, d), false, 'an honest market: never');
    assert.equal(audited({ ...b, res: 'no' }, KEY, d), false, 'the crowded side lost: nothing to audit');
    assert.equal(audited({ ...b, res: 'void' }, KEY, d), false);
    crowded++;
  }
  assert.ok(Math.abs(hits / crowded - 1 / MKT.AUDIT_IN) < 0.04, `${hits} of ${crowded}`);
  let d = 1; while (!audited({ id: 'fries', fy: 3, fn: 0, res: 'yes' }, KEY, d)) d++;
  const st = createState(); openDay(st, d, 100, listFor({ ...FULL, day: d }));
  fill(st, 'fries', 'y', 3); resolve(st, 'fries', 'yes'); voidRest(st);
  const r = settle(st, KEY), row = r.rows.find(x => x.id === 'fries');
  assert.equal(row.audit, 1); assert.equal(row.paid, 200, 'three stakes back, less a one-lot fee'); assert.equal(r.net, -100); assert.equal(r.fines, 100);
  assert.equal(r.derek, undefined, 'Derek does not also say he saw nothing');
  let c = 1; while (audited({ id: 'fries', fy: 3, fn: 0, res: 'yes' }, KEY, c)) c++;
  const ok = createState(); openDay(ok, c, 100, listFor({ ...FULL, day: c }));
  fill(ok, 'fries', 'y', 3); resolve(ok, 'fries', 'yes'); voidRest(ok);
  const r2 = settle(ok, KEY);
  assert.ok(r2.net > 0); assert.ok(Number.isInteger(r2.derek) && COPY.clean[r2.derek], 'an unaudited insider win gets Derek\'s all-clear');
});

// ---------------------------------------------------------------- what fixing is worth

test('the fixing numbers: a tidy plan is a few percent of a shift ahead, a lazy one clearly loses, and none of it is real income', () => {
  const table = fixTable();
  assert.deepEqual(table.map(r => r.id), ['target', 'gary', 'garyLate', 'mowe', 'double', 'fries']);
  let best = 0, wins = 0;
  for (const r of table) {
    assert.ok(r.good >= 1.5 && r.good <= 4, `${r.id}: a tidy fix nets ${r.good}% of a shift (between +1.5 and +4)`);
    assert.ok(r.lazy <= -1.5, `${r.id}: a lazy fix nets ${r.lazy}%`);
    assert.ok(r.lazy < r.good - 1.5, `${r.id}: lazy is clearly worse than tidy`);
    assert.equal(r.bust, -r.lots, 'stake it and fail to throw it: the whole stake goes');
    if (!r.id.endsWith('Late')) { best += Math.max(0, r.good); wins += r.wins; }
  }
  assert.ok(best <= 13, `fixing every market tidily on one day nets ${best}% of a shift: never the best income in the game`);
  assert.ok(wins <= 55, `and the house can never owe more than ${wins}% of a shift in insider profit, before what the throws cost`);
  // Piling in pays less: the last lot of a full side pays far less than the first.
  for (const m of MARKETS.filter(x => x.kind === 'insider')) assert.ok(fixPlan(m.id, 1).profit > (fixPlan(m.id).profit / m.lots) * 1.15, m.id);
  // The table in the PR is this one.
  assert.deepEqual(table.find(r => r.id === 'target'), { id: 'target', lots: 10, wins: 19.72, cost: 16.5, good: 3.22, lazy: -29.56, bust: -10 });
});

// ---------------------------------------------------------------- saves

test('old saves load: no key, junk, and a real one; nothing is kept until something happened', () => {
  for (const raw of [undefined, null, 7, 'x', [], {}, { d: 'no', net: 'x', open: -4 }]) { const s = createState(raw); assert.equal(s.d, 0); assert.equal(s.net, 0); assert.equal(s.refund, 0); }
  assert.equal(toSaved(createState()), undefined);
  const st = day(); fill(st, 'fries', 'y', 2);
  assert.deepEqual(toSaved(st), { d: 0, net: 0, open: 200, od: 9 }, 'mid-shift: the stakes on open books, and their day');
  const back = createState(toSaved(st));
  assert.equal(back.refund, 200); assert.deepEqual(back.books, []);
  assert.ok(halted(back, 9) && !halted(back, 10), 'the refund closes that day\'s books: it is not a second go at the same day');
  assert.equal(createState({ d: 3, net: 0, od: 9 }).d, 3, 'no refund, no halt');
  assert.equal(createState({ k: 77 }).k, 77); assert.equal(createState({ k: 'x' }).k, null);
  resolve(st, 'fries', 'no'); voidRest(st); settle(st, KEY);
  assert.deepEqual(toSaved(st), { d: 9, net: -200, r: { fries: [1, 0, 99] } });
  assert.equal(createState({ d: 9, net: -200 }).refund, 0);
});

test('the snapshot is small and says what the board needs', () => {
  const st = day(); fill(st, 'double', 'y', 1);
  const w = wire(st, true, 105);
  assert.equal(w.m.length, 8); assert.equal(w.o, 1); assert.equal(w.c, 105); assert.equal(w.lot, 100);
  assert.equal(w.m.find(m => m.id === 'double').a, 'Ann');
  assert.deepEqual(w.p.Ann.h.double.slice(0, 2), [1, 0]); assert.equal(w.p.Ann.u, 1);
  assert.ok(JSON.stringify(w).length < 900, `${JSON.stringify(w).length} bytes`);
  for (const m of w.m) assert.ok(Number.isInteger(m.y) && Number.isInteger(m.n) && m.y >= 5 && m.y <= 95);
});

// ---------------------------------------------------------------- the server module

const STADIUM = { day: 20, venue: 3, venueDay: 5, garyDay: 99, cash: 100000, records: { cash: 400000 }, up: { shed: 3 }, mowe: { tame: true, encore: true, pack: true } };
function crewWith(save = {}, { names = ['Ann', 'Bo'], shiftSecs = 420, modules = [marketMod, ufoMod], start = true, seed = 7 } = {}) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('BETS', { ...STADIUM, ...save }, { shiftSecs, seed, now: () => clock.t, modules });
  const rats = names.map(n => { const p = crew.join(n); crew.connect(p); return p; });
  if (start) crew.startShift();
  const st = () => crew.mods.state('market');
  const run = secs => { for (let i = 0; i < Math.round(secs * 20); i++) { clock.t += 50; crew.tick(0.05); } };
  const act = (p, id, side = 'y') => { clock.t += 300; crew.input(p, { a: [{ t: 'market', k: 'buy', id, side }] }); };
  const snap = () => crew.snapshot().mods?.market;
  return { crew, rats, clock, st, run, act, snap };
}

test('the module is well formed, opens at the Stadium, and sits just before the saucer', () => {
  checkModule(marketMod);
  assert.equal(marketMod.venue, 3); assert.equal(MKT.VENUE, 3);
  assert.equal(MODULES.at(-2), marketMod); assert.equal(MODULES.at(-1), ufoMod);
});
test('before the Stadium there is no board, no snapshot and no save key', () => {
  const { crew, rats: [a], act, run } = crewWith({ venue: 2 });
  run(2); act(a, 'fhi');
  assert.equal(crew.snapshot().mods?.market, undefined);
  assert.equal(crew.cash, 100000);
  assert.equal(crew.toSave().mods?.market, undefined);
});
test('an old save with no key loads with every module and trades at once', () => {
  const crew = new Crew('OLDB', { v: 6, ...STADIUM }, { seed: 1 });
  assert.deepEqual(crew.mods.state('market').books, []);
  const p = crew.join('Ann'); crew.connect(p); crew.startShift();
  assert.ok(crew.snapshot().mods.market.m.length >= 3);
});

test('a plain Stadium day lists what can happen, and not Gary or MOW-E', () => {
  const { snap, crew } = crewWith();
  const s = snap(), have = s.m.map(m => m.id);
  for (const id of ['dragon', 'fhi', 'target', 'double', 'fries']) assert.ok(have.includes(id), id);
  assert.ok(!have.includes('gary') && !have.includes('mowe'));
  assert.equal(s.o, 1); assert.equal(s.c, 105); assert.equal(s.lot, 2000);
  assert.ok(['Ann', 'Bo'].includes(s.m.find(m => m.id === 'double').a));
  assert.deepEqual(crew.toSave().mods.market, { d: 20, net: 0, k: crew.mods.state('market').k }, 'the shift has begun: the day is saved as settled');
  assert.equal(crewWith({}, { start: false }).crew.toSave().mods?.market, undefined, 'in the lobby there is nothing to keep until somebody trades');
});
test('Gary\'s day lists Gary, the Orbital has no target, and a crew with no kitchen has no fries', () => {
  assert.ok(crewWith({ garyDay: 20 }).snap().m.some(m => m.id === 'gary'));
  const orb = crewWith({ venue: 5 }).snap().m.map(m => m.id);
  assert.ok(!orb.includes('target') && !orb.includes('gary'));
  assert.ok(!crewWith({ up: {} }).snap().m.some(m => m.id === 'fries'));
});

test('a buy takes one lot out of the bank at the listed price, the price moves, and the crew is told', () => {
  const { crew, rats: [a, b], act, snap } = crewWith();
  const was = snap().m.find(m => m.id === 'fries').y;
  act(a, 'fries'); act(b, 'fries');
  assert.equal(crew.cash, 96000);
  const s = snap(), m = s.m.find(x => x.id === 'fries');
  assert.equal(m.fy, 2); assert.ok(m.y > was);
  assert.deepEqual(s.p.Ann.h.fries.slice(0, 2), [1, 0]); assert.equal(s.p.Bo.u, 1);
  const ev = crew.events.filter(e => e.t === 'market' && e.k === 'buy');
  assert.equal(ev.length, 2); assert.equal(ev[0].by, a.id); assert.equal(ev[0].c, was);
  assert.deepEqual(crew.toSave().mods.market, { d: 20, net: 0, k: crew.mods.state('market').k, open: 4000, od: 20 });
});
test('cash never goes below zero, and a refused buy says why to that Rat only', () => {
  const { crew, rats: [a], act } = crewWith({ cash: 3500 });
  act(a, 'fhi'); act(a, 'fhi');
  assert.equal(crew.cash, 1500);
  assert.deepEqual(crew.events.filter(e => e.t === 'market' && e.k === 'no').map(e => [e.to, e.why]), [[a.id, 'cash']]);
});
test('trading shuts a quarter of the way in, and two buys in the same instant count once', () => {
  const { crew, rats: [a], act, run, snap, clock } = crewWith();
  crew.input(a, { a: [{ t: 'market', k: 'buy', id: 'fhi', side: 'y' }, { t: 'market', k: 'buy', id: 'fhi', side: 'y' }] });
  assert.equal(crew.cash, 98000);
  crew.shiftT = 104; clock.t += 500; act(a, 'fhi'); assert.equal(crew.cash, 96000);
  crew.shiftT = 106; run(0.1);
  assert.equal(snap().o, 0);
  act(a, 'fhi'); assert.equal(crew.cash, 96000);
  assert.equal(crew.events.filter(e => e.t === 'market' && e.k === 'no').at(-1).why, 'shut');
});

test('throwing the fries: two burnt orders resolve it at once, the ticker hears it, and the bell pays', () => {
  const { crew, rats: [a, b], act, st, snap } = crewWith();
  for (let i = 0; i < 3; i++) act(i % 2 ? a : b, 'fries', 'y');
  const cash = crew.cash;
  marketMod.serve(crew, st(), a, { quality: 'perfect' }); marketMod.serve(crew, st(), a, { quality: 'burnt' });
  assert.equal(bookOf(st(), 'fries').res, null);
  marketMod.serve(crew, st(), b, { quality: 'burnt' });
  assert.equal(bookOf(st(), 'fries').res, 'yes');
  assert.deepEqual(crew.events.filter(e => e.t === 'market' && e.k === 'res').map(e => [e.id, e.r]), [['fries', 'yes']]);
  assert.equal(crew.cash, cash, 'nothing is paid until the bell');
  const income = crew.stats.cash;
  crew.endShift();
  const r = snap().r, row = r.rows.find(x => x.id === 'fries');
  assert.equal(row.res, 'yes'); assert.equal(row.staked, 6000);
  assert.equal(crew.cash, cash + r.paid + (crew.report.quota?.bonus ?? 0));
  assert.equal(crew.report.bank, crew.cash, 'the report\'s bank has it');
  assert.equal(crew.stats.cash, income, 'winnings are not shift income: no record, no bonus on them');
  assert.equal(crew.report.rows, undefined, 'and it takes no row from another module\'s report');
  assert.equal(crew.toSave().mods.market.d, 20);
});
test('the target market reads the real review: an idle crew misses it, and YES is paid', () => {
  const { crew, rats: [a], act, snap } = crewWith();
  act(a, 'target', 'y'); act(a, 'fhi', 'n');
  crew.endShift();
  const r = snap().r;
  assert.equal(crew.report.quota.hit, false);
  assert.equal(r.rows.find(x => x.id === 'target').res, 'yes');
  assert.equal(r.rows.find(x => x.id === 'fhi').res, 'void', 'the bell came before the share price closed: stake back');
  assert.equal(r.rows.find(x => x.id === 'fhi').paid, 2000);
  assert.ok(r.net > 0);
});
test('a market whose event never got its chance is refunded to the cent', () => {
  const { crew, rats: [a, b], act } = crewWith({ garyDay: 20 });
  act(a, 'dragon'); act(a, 'gary'); act(b, 'gary', 'n'); act(b, 'fhi');
  assert.equal(crew.cash, 92000);
  crew.endShift();   // no dragon, no verdict, no close
  assert.equal(crew.cash, 100000);
  assert.equal(crew.mods.state('market').result.net, 0);
});
test('honest markets resolve from what the server saw: the dragon\'s side, the seeded close, a saucer', () => {
  const { crew, rats: [a], act, run, st } = crewWith({ mods: { ufo: { last: 10, n: 1 } } });
  assert.ok(bookOf(st(), 'saucer'), 'ten days since the last visit: it can come');
  act(a, 'dragon'); act(a, 'fhi'); act(a, 'saucer');
  crew.flyDragon(crew.online(), 1);   // a fly-by with no growl: read from its own event
  crew.mods.state('ufo').visit = { ph: 'arrive' };
  crew.shiftT = 420 * MKT.FHI_AT + 1;
  marketMod.tick(crew, st(), 0.05);
  assert.equal(bookOf(st(), 'dragon').res, 'yes'); assert.equal(bookOf(st(), 'saucer').res, 'yes');
  assert.equal(bookOf(st(), 'fhi').res, fhiUp(st().k, 20) ? 'yes' : 'no');
  crew.mods.state('ufo').visit = null;
});
test('the dragon market resolves on the growl, before anyone can buy the side it announced', () => {
  const { crew, rats: [a], act, st } = crewWith();
  crew.warnDragon(-1);
  marketMod.tick(crew, st(), 0.05);
  assert.equal(bookOf(st(), 'dragon').res, 'no');
  const cash = crew.cash; act(a, 'dragon', 'n');
  assert.equal(crew.cash, cash, 'too late');
});
test('a Rat named like an object key trades like anyone else and touches nothing', () => {
  const { crew, rats: [a, b], act, st, snap } = crewWith({}, { names: ['A', 'B'] });
  a.name = '__proto__'; b.name = 'constructor';   // cleanName no longer lets these in; the module holds up anyway
  act(a, 'fries'); act(b, 'fries'); act(a, 'fhi', 'n');
  assert.equal(crew.cash, 94000);
  assert.equal(st().used.__proto__, 2); assert.equal(st().used.constructor, 1);
  assert.equal({}.y, undefined); assert.equal(Object.prototype.u, undefined);
  assert.equal(JSON.parse(JSON.stringify(snap())).p.constructor.u, 1);
  crew.endShift();
  assert.deepEqual(st().result.by.map(x => x.name).sort(), ['__proto__', 'constructor']);
  assert.ok(Number.isFinite(crew.cash));
});
test('the saucer market is not listed on a day the saucer cannot come', () => {
  assert.equal(bookOf(crewWith({ mods: { ufo: { last: 19, n: 1 } } }).st(), 'saucer'), null, 'it came yesterday');
  assert.equal(bookOf(crewWith({ garyDay: 20, mods: { ufo: { last: 5, n: 1 } } }).st(), 'saucer'), null, 'Gary\'s day');
  assert.equal(bookOf(crewWith({}, { modules: [marketMod] }).st(), 'saucer'), null, 'no saucer in this build');
});
test('Gary: three failed stops is YES, fewer is NO', () => {
  for (const [fails, res] of [[3, 'yes'], [2, 'no']]) {
    const { crew, st } = crewWith({ garyDay: 20 });
    crew.gary = { phase: 'done', checks: [0, 1, 2, 3].map(i => ({ stop: 's' + i, ok: i >= fails })) };
    marketMod.tick(crew, st(), 0.05);
    assert.equal(bookOf(st(), 'gary').res, res);
  }
});
test('knockdowns: MOW-E flattening a Rat, and the named Rat seeing double from a golf ball', () => {
  const { crew, rats, st } = crewWith();
  openDay(st(), 20, 2000, [{ id: 'mowe' }]);
  const who = bookOf(st(), 'double').who, p = rats.find(r => r.name === who), other = rats.find(r => r.name !== who);
  other.down = 3; other.double = CONCUSS.SECS; marketMod.knockDown(crew, st(), other, null);
  assert.equal(bookOf(st(), 'double').res, null, 'somebody else seeing double is not it');
  p.down = 3; p.double = 0; marketMod.knockDown(crew, st(), p, null);
  assert.equal(bookOf(st(), 'double').res, null, 'a knockdown without the concussion is not it');
  p.double = CONCUSS.SECS; marketMod.knockDown(crew, st(), p, 'cart');
  assert.equal(bookOf(st(), 'double').res, null, 'only a golf ball');
  marketMod.knockDown(crew, st(), p, null);
  assert.equal(bookOf(st(), 'double').res, 'yes');
  marketMod.knockDown(crew, st(), { helper: true, down: 3 }, 'mower');
  assert.equal(bookOf(st(), 'mowe').res, null, 'the hired help does not count');
  marketMod.knockDown(crew, st(), p, 'mower');
  assert.equal(bookOf(st(), 'mowe').res, 'yes');
});
test('MOW-E never showing up voids his market; showing up and flattening nobody is NO', () => {
  for (const [seen, res] of [[false, 'void'], [true, 'no']]) {
    const { crew, st } = crewWith();
    openDay(st(), 20, 2000, [{ id: 'mowe' }]);
    if (seen) { crew.mower = { kind: 'boss', phase: 'warn' }; marketMod.tick(crew, st(), 0.05); crew.mower = null; }
    crew.endShift();
    assert.equal(st().result.rows.find(r => r.id === 'mowe')?.res ?? 'void', res);
  }
});

test('a Rat who leaves keeps their positions, and their limit does not reset when they come back', () => {
  const { crew, rats: [a, b], act, st } = crewWith();
  for (let i = 0; i < MKT.PLAYER_LOTS + 2; i++) act(a, i < 3 ? 'fries' : i < 9 ? 'dragon' : 'fhi', 'y');
  assert.equal(st().used.Ann, MKT.PLAYER_LOTS);
  const cash = crew.cash;
  crew.removePlayer(a);
  const again = crew.join('Ann'); crew.connect(again);
  act(again, 'fhi', 'n');
  assert.equal(crew.cash, cash, 'still at the limit');
  marketMod.serve(crew, st(), b, { quality: 'burnt' }); marketMod.serve(crew, st(), b, { quality: 'burnt' });
  crew.endShift();
  assert.ok(st().result.by.find(x => x.name === 'Ann').paid > 6000);
});
test('the named Rat walking out is NO, not a refund', () => {
  const { crew, rats, act, st } = crewWith();
  const who = bookOf(st(), 'double').who, p = rats.find(r => r.name === who), other = rats.find(r => r.name !== who);
  act(other, 'double', 'n');
  crew.removePlayer(p);
  crew.endShift();
  assert.equal(st().result.rows.find(r => r.id === 'double').res, 'no');
});
test('clocking out early voids an honest market that had not resolved, so leaving early cannot win one', () => {
  const { crew, rats: [a], act, st } = crewWith({ mods: { ufo: { last: 10, n: 1 } } });
  act(a, 'saucer', 'n'); act(a, 'fries', 'n');
  crew.earlyBell = 200;
  crew.endShift();
  const rows = st().result.rows;
  assert.equal(rows.find(r => r.id === 'saucer').res, 'void');
  assert.equal(rows.find(r => r.id === 'fries').res, 'no', 'an insider market still settles: the crew chose the bell');
});

test('once the saucer\'s window has passed, an early bell settles it NO', () => {
  const { crew, rats: [a], act, st } = crewWith({ mods: { ufo: { last: 10, n: 1 } } });
  act(a, 'saucer', 'y');
  crew.shiftT = 420 * 0.6; crew.earlyBell = 100;
  crew.endShift();
  assert.equal(st().result.rows.find(r => r.id === 'saucer').res, 'no');
});
test('a knight suit bought mid-shift voids the markets nobody could lose after it', () => {
  const { crew, st, rats: [a], act } = crewWith();
  openDay(st(), 20, 2000, [{ id: 'mowe' }]);
  act(a, 'mowe', 'n'); act(a, 'double', 'n');
  crew.mower = { kind: 'boss', phase: 'warn' }; marketMod.tick(crew, st(), 0.05); crew.mower = null;
  crew.perks.armour = { hat: true, mattress: true, suit: true };
  crew.endShift();
  for (const id of ['mowe', 'double']) assert.equal(st().result.rows.find(r => r.id === id).res, 'void', id);
});
test('the whole crew has a limit too, so extra names on the roster do not raise the ceiling', () => {
  const st = day();
  let n = 0;
  for (let r = 0; r < 6; r++) for (const [id, side] of [['target', 'y'], ['gary', 'y'], ['dragon', 'y'], ['fhi', 'y'], ['saucer', 'y'], ['mowe', 'y'], ['double', 'y'], ['target', 'n'], ['gary', 'n'], ['fries', 'n']]) if (buy(st, 'Alt' + r, id, side, 1e9).ok) n++;
  assert.equal(n, MKT.CREW_LOTS);
  assert.deepEqual(buy(st, 'Fresh', 'fhi', 'n', 1e9), { ok: false, why: 'crew' });
  assert.ok(MKT.CREW_LOTS * MKT.LOT <= 0.3 + 1e-9);
});
test('the seeded draws use the crew\'s own secret, which is saved and never sent', () => {
  const a = crewWith().st().k, b = crewWith().st().k;
  assert.ok(Number.isInteger(a) && Number.isInteger(b)); assert.notEqual(a, b, 'two crews with the same code and seed still differ');
  const { crew, rats: [p], act, snap } = crewWith();
  act(p, 'fhi');
  const k = crew.mods.state('market').k;
  assert.doesNotMatch(JSON.stringify(snap()), new RegExp(String(k)));
  const back = new Crew('BETS', JSON.parse(JSON.stringify(crew.toSave())), { seed: 7, modules: [marketMod, ufoMod] });
  assert.equal(back.mods.state('market').k, k, 'a reload keeps it');
  assert.doesNotMatch(read('server/venues/market.mjs'), /todayKey/, 'nothing of the market is drawn from the crew code');
});
test('a restart does not undo a bet that had already lost, and that day\'s books stay shut', () => {
  const { crew, rats: [a], act, st } = crewWith();
  act(a, 'fhi', 'y'); act(a, 'fhi', 'n'); act(a, 'dragon', 'y');
  crew.shiftT = 420 * MKT.FHI_AT + 1; marketMod.tick(crew, st(), 0.05);
  const save = JSON.parse(JSON.stringify(crew.toSave()));
  assert.equal(save.mods.market.open, 4000, 'the open dragon stake and the winning side\'s stake: not the side that lost');
  const back = new Crew('BETS', save, { seed: 7, modules: [marketMod, ufoMod] });
  assert.equal(back.cash, 98000);
  const p = back.join('Ann'); back.connect(p); back.tick(0.05);
  assert.equal(back.snapshot().mods.market.halt, 1);
});
test('a reload after the bell does not pay again, and a replayed day lists nothing', () => {
  const { crew, rats: [a], act } = crewWith();
  act(a, 'target', 'y');
  crew.endShift();
  const bank = crew.cash, save = JSON.parse(JSON.stringify(crew.toSave()));
  assert.equal(save.mods.market.open, undefined);
  const next = new Crew('BETS', save, { seed: 7, modules: [marketMod, ufoMod] });
  assert.equal(next.cash, bank); assert.equal(next.day, 21);
  const replay = new Crew('BETS', { ...save, day: 20 }, { seed: 7, modules: [marketMod, ufoMod] });
  const p = replay.join('Ann'); replay.connect(p); replay.tick(0.05);
  assert.deepEqual(replay.snapshot().mods.market.m, []); assert.equal(replay.snapshot().mods.market.halt, 1);
  replay.startShift();
  replay.input(p, { a: [{ t: 'market', k: 'buy', id: 'fhi', side: 'y' }] });
  replay.endShift();
  assert.equal(replay.cash - (replay.report.quota?.bonus ?? 0), bank, 'no stake taken, nothing paid');
});
test('a restart mid-shift refunds the open stakes once', () => {
  const { crew, rats: [a], act } = crewWith();
  act(a, 'fries'); act(a, 'dragon');
  const save = JSON.parse(JSON.stringify(crew.toSave()));
  assert.equal(save.cash, 96000); assert.equal(save.mods.market.open, 4000);
  const back = new Crew('BETS', save, { seed: 7, modules: [marketMod, ufoMod] });
  assert.equal(back.cash, 100000);
  const again = JSON.parse(JSON.stringify(back.toSave()));
  assert.equal(again.mods?.market?.open, undefined);
  assert.equal(new Crew('BETS', again, { seed: 7, modules: [marketMod, ufoMod] }).cash, 100000);
});
test('pre-market: the lobby lists the steady markets, takes a stake, and the bell adds the rest', () => {
  const { crew, rats: [a], act, run, snap } = crewWith({}, { start: false });
  run(0.2);
  assert.deepEqual(snap().m.map(m => m.id), ['dragon', 'fhi', 'target', 'fries']);
  assert.equal(snap().o, 1);
  act(a, 'target', 'y');
  assert.equal(crew.cash, 98000);
  crew.startShift();
  const s = snap();
  assert.ok(s.m.some(m => m.id === 'double')); assert.equal(s.m.find(m => m.id === 'target').fy, 1); assert.equal(s.lot, 2000);
});

test('trading leaves the game\'s seeded rng exactly where it was', () => {
  const go = trade => {
    const { crew, rats: [a, b], act, run } = crewWith({}, { modules: trade ? [marketMod] : [] });
    run(3);
    if (trade) { for (const id of ['fries', 'target', 'dragon', 'fhi', 'double']) { act(a, id, 'y'); act(b, id, 'n'); } }
    else crew.now();
    run(5); crew.endShift();
    return [crew.rng(), crew.rng(), crew.stats.cash];
  };
  assert.deepEqual(go(true).slice(0, 2), go(false).slice(0, 2));
});

test('the view is HTML only, and trading writes nothing to the page every frame', () => {
  const src = read('web/js/views/market.js');
  assert.doesNotMatch(src, /from ['"]three['"]|THREE\.|ctx\.scene|getContext\(/);
  const tick = src.slice(src.indexOf('tick(dt'));
  assert.doesNotMatch(tick.slice(0, tick.indexOf('\n      },')), /innerHTML|textContent|createElement/, 'tick only reads the pad and runs a timer');
});

test('a restart after only losing stakes still closes the traded day', () => {
  const st = day();
  fill(st, 'fries', 'y', 1);
  resolve(st, 'fries', 'no');
  const back = createState(toSaved(st));
  assert.equal(back.refund, 0);
  assert.ok(halted(back, st.day));
  assert.ok(!halted(back, st.day + 1));
});

test('missing or invalid sides cannot spend the bank', () => {
  for (const side of [undefined, 'unknown']) {
    const { crew, rats: [a] } = crewWith();
    const cash = crew.cash;
    crew.input(a, { a: [{ t: 'market', k: 'buy', id: 'fhi', side }] });
    assert.equal(crew.cash, cash);
    assert.equal(crew.snapshot().mods.market.t, 0);
  }
});

// ---------------------------------------------------------------- the money holes two bot reviews found (#34)

// The best a crew can expect from a side it wins with chance `p`, in lots, at any size (the audit included).
function bestEdge(id, side, odds, p = 1) {
  const d = BY_ID[id], b = { id, fy: 0, fn: 0, ...odds };
  let pays = 0, best = 0;
  for (let n = 1; n <= d.lots; n++) {
    pays += 1 / priceOf(b, side, n - 1);
    const a = n >= Math.ceil(d.lots * MKT.AUDIT_CROWD) ? 1 / MKT.AUDIT_IN : 0;
    best = Math.max(best, p * ((1 - a) * (pays - n) - a) - (1 - p) * n);
  }
  return best;
}
const after = (results, rec) => results.reduce((r, yes) => recordStep(r, yes), rec);
// A crew that makes a market come out YES whenever its plan says so, buys its best size of the side it will make,
// and pays the throw's cost for each YES: lots a listing, over a long run of the plan.
function cycle(id, plan, { venue = 3, cost = THROW[id].good, runs = 40, start } = {}) {
  let rec = start, total = 0, n = 0;
  for (let r = 0; r < runs; r++) for (const c of plan) {
    const yes = c === 'Y', odds = recordOdds(id, rec, venue);
    const gain = c === '-' ? 0 : bestEdge(id, yes ? 'y' : 'n', odds) - (yes ? cost : 0);
    if (r >= runs / 2) { total += Math.max(0, gain); n++; }   // a crew skips a bet that loses
    rec = recordStep(rec, yes && gain > 0);
  }
  return total / n;
}
const PLANS = ['Y', 'YN', 'YNN', 'YNNN', 'YNNNN', 'YNNNNN', 'YNNNNNN', 'YNNNNNNN', 'YYN', 'YNYNN', 'N'];
const bestCycle = (id, o) => Math.max(...PLANS.map(p => cycle(id, p, o)));

test('Gary\'s market follows the crew\'s own record: a crew that fails him anyway cannot buy "fails" cheap', () => {
  assert.ok(recordOdds('gary').yesP >= 0.79, 'no record: the house assumes he finds plenty, whoever is asking');
  // Measured: a Rat alone had 3+ problems on 76 of 76 Stadium Gary days. Buying YES every Gary day, with no throw:
  let rec, total = 0;
  for (let i = 0; i < 8; i++) { total += bestEdge('gary', 'y', recordOdds('gary', rec)); rec = recordStep(rec, true); }
  assert.ok(total / 8 <= 0.25, `a Rat alone who always fails nets ${(total / 8).toFixed(2)} lots a Gary day on YES (it was 22)`);
  assert.equal(recordOdds('gary', rec).yesP, MKT.PMAX);
  // A crew that passes him earns the listed price: two clean visits at the County, more at the Stadium.
  assert.equal(recordOdds('gary', after([false, false]), 4).yesP, BY_ID.gary.late);
  assert.ok(recordOdds('gary', after([false, false]), 3).yesP > BY_ID.gary.yesP, 'the Stadium\'s lower price takes longer');
  assert.equal(recordOdds('gary', after(Array(16).fill(false)), 3).yesP, BY_ID.gary.yesP);
  for (const id of Object.keys(PRIOR)) for (const rec of [undefined, [1, 0, 99], [1, 1, 0], [6.6, 0, 9], [6.6, 6.6, 0], [3, 1.5, 2]]) {
    const o = recordOdds(id, rec), p = chanceOf(id, rec);
    assert.ok(o.yesP >= Math.min(MKT.PMAX, p + MKT.EDGE) - 1e-9 && o.yesP >= BY_ID[id].yesP, `${id}: YES is never cheaper than the record says`);
    assert.equal(o.noP, MKT.PMAX, `${id}: NO is the side a crew delivers for free, so it never pays`);
  }
});
test('a market that has just come out YES is dear for the next few listings, whoever made it happen', () => {
  for (const id of Object.keys(PRIOR)) {
    assert.equal(recordOdds(id, after([false, false, false, true])).yesP, MKT.PMAX, `${id}: the day after`);
    const steps = [1, 2, 3].map(k => recordOdds(id, after([false, false, false, true, ...Array(k).fill(false)])).yesP);
    for (let k = 0; k < 3; k++) assert.ok(steps[k] >= MKT.HOT[k + 1], `${id}: ${k + 1} listings later costs ${steps[k]}`);
    assert.equal(recordOdds(id, after([false, false, false, true, ...Array(20).fill(false)])).yesP, BY_ID[id].yesP, `${id}: and it comes back`);
  }
  // Measured: a Rat alone who overstays the Stadium missed 48 targets of 48 while YES listed at 20 to 45c, and
  // "buy 10 YES the day after a miss" won 38 of 38 for +3.48 lots a shift. The day after a miss it now costs the top price.
  let rec = after([false, false, false, false, false, false, false, false, true]), total = 0;   // the first miss has happened
  for (let i = 0; i < 12; i++) { total += bestEdge('target', 'y', recordOdds('target', rec)); rec = recordStep(rec, true); }
  assert.ok(total / 12 <= 0.5, `a crew that starts missing every day nets ${(total / 12).toFixed(2)} lots a shift on YES`);
});
test('throwing on a rota: the best cycle on every insider market together is about two lots a shift, net of the throws', () => {
  // The review's repro: fries thrown every other day paid +2.48 lots a shift, because the straight days bought NO
  // at 55 to 75c for nothing. NO never pays now, and a YES makes the next YES dear.
  assert.ok(cycle('fries', 'YN', { cost: 0 }) <= 1.2, `fries, alternating, before the throw's cost: ${cycle('fries', 'YN', { cost: 0 }).toFixed(2)} (it was 2.48)`);
  assert.ok(cycle('double', 'YNYNN', { cost: 0 }) <= 1.2, `double YNYNN: ${cycle('double', 'YNYNN', { cost: 0 }).toFixed(2)} (it was 2.65)`);
  const each = { target: bestCycle('target', { venue: 4 }), fries: bestCycle('fries'), double: bestCycle('double'),
    gary: 0.45 * bestCycle('gary', { venue: 4, cost: THROW.garyLate.good }), mowe: 0.2 * bestCycle('mowe') };   // Gary lists on under half the days, MOW-E on one in five
  const total = Object.values(each).reduce((a, b) => a + b, 0);
  assert.ok(total <= 2.2, `${total.toFixed(2)} lots a shift: ${JSON.stringify(Object.fromEntries(Object.entries(each).map(([k, v]) => [k, +v.toFixed(2)])))}`);
  for (const [id, v] of Object.entries(each)) assert.ok(v <= 0.8, `${id}: ${v.toFixed(2)}`);
  assert.ok(each.fries > 0.2 && each.double > 0.2, 'and a planned fix is still worth doing: that is the joke');
});
test('betting on the crew simply doing its job is worth a quarter of a lot a shift at most', () => {
  const clean = id => recordOdds(id, after([false, false, false, false]));
  const total = bestEdge('target', 'n', clean('target')) + 0.5 * bestEdge('gary', 'n', clean('gary')) + bestEdge('double', 'n', clean('double'), 0.94) + bestEdge('fries', 'n', clean('fries'));
  assert.ok(total <= 0.25, `${total.toFixed(2)} lots a shift`);
});
test('the record is kept from every settled book, staked on or not, and saved', () => {
  const st = day();
  resolve(st, 'gary', 'yes'); resolve(st, 'fries', 'no'); resolve(st, 'target', 'no'); resolve(st, 'mowe', 'void'); voidRest(st); settle(st, KEY);
  assert.deepEqual({ ...st.rec }, { target: [1, 0, 99], gary: [1, 1, 0], fries: [1, 0, 99] }, 'a void and an honest market leave no mark');
  settle(st, KEY); assert.deepEqual(st.rec.gary, [1, 1, 0], 'a second settle does not count twice');
  const back = createState(JSON.parse(JSON.stringify(toSaved(st))));
  assert.deepEqual({ ...back.rec }, { target: [1, 0, 99], gary: [1, 1, 0], fries: [1, 0, 99] });
  openDay(back, 10, 100, listFor({ ...FULL, day: 10, rec: back.rec }));
  assert.equal(priceOf(bookOf(back, 'gary'), 'y'), MKT.PMAX, 'tomorrow\'s price has moved');
});
test('a junk record in a save cannot pin a price: the count is clamped first, then the yeses to it', () => {
  for (const junk of [{ r: 7 }, { r: { gary: 'x', fries: [NaN, 1], mowe: [-1, 5] } }]) { const s = createState(junk); assert.ok(!s.rec.gary && !s.rec.fries && !s.rec.mowe); }
  const s = createState({ r: { double: [1e9, 1e9], fries: [3, 50, -4], gary: [2, 1, 'x'] } }), top = 1 / (1 - MKT.KEEP);
  assert.ok(Math.abs(s.rec.double[0] - top) < 1e-9 && s.rec.double[1] <= s.rec.double[0], JSON.stringify(s.rec.double));
  assert.deepEqual(s.rec.fries, [3, 3, 0]); assert.equal(s.rec.gary[2], 0);
  // It was [6.67, 1e9]: the yeses never faded under the count, and the price stayed at the top for about 110 days.
  let rec = s.rec.double, days = 0;
  while (recordOdds('double', rec).yesP > BY_ID.double.yesP && days < 200) { rec = recordStep(rec, false); days++; }
  assert.ok(days <= 20, `back to the listed price after ${days} clean days`);
});
test('MOW-E: a crew he always flattens pays for YES, and nobody is paid for dodging him', () => {
  // Measured: 2P+ flattened on 32 of 32 boss days, a Rat alone on 0 of 16.
  assert.ok(recordOdds('mowe').yesP >= 0.9);
  let rec, total = 0;
  for (let i = 0; i < 6; i++) { total += bestEdge('mowe', 'y', recordOdds('mowe', rec)); rec = recordStep(rec, true); }
  assert.ok(total / 6 <= 0.25, `a crew he always flattens: ${(total / 6).toFixed(2)} lots a boss day on YES`);
  assert.ok(bestEdge('mowe', 'n', recordOdds('mowe')) <= 0.1, 'a Rat alone buying NO');
  assert.equal(recordOdds('mowe', after([false, false, false, false])).yesP, BY_ID.mowe.yesP, 'a few boss days of dodging him open the fix');
});
test('no price depends on who is connected, or on who worked: a second name at the bell changes nothing', () => {
  // The review's repros: a Rat alone with a second name online for the last second before the bell bought Gary YES
  // at 20c instead of 80c; a crew of four dropping to one bought MOW-E YES at 50c instead of 90c.
  const prices = (names, gameIt) => {
    const { crew, rats, st } = crewWith({ garyDay: 21 }, { names });
    openDay(st(), 20, 2000, [{ id: 'mowe' }]);
    gameIt?.(crew, rats);
    crew.endShift(); gameIt?.(crew, rats);
    const save = JSON.parse(JSON.stringify(crew.toSave()));
    assert.deepEqual(Object.keys(save.mods.market).sort(), ['d', 'k', 'net', 'r'], 'nothing about seats is kept');
    crew.startShift();
    return ['gary', 'target', 'double', 'fries'].map(id => [priceOf(bookOf(st(), id), 'y'), priceOf(bookOf(st(), id), 'n')]);
  };
  const alone = prices(['Ann']);
  assert.deepEqual(prices(['Ann'], crew => { const tab = crew.join('Tab2'); if (tab) crew.connect(tab); }), alone, 'the ghost');
  assert.deepEqual(prices(['Ann', 'Bo', 'Cy', 'Di'], (crew, rats) => { for (const p of rats.slice(1)) crew.disconnect(p); }), alone, 'the swap');
  assert.deepEqual(prices(['Ann', 'Bo', 'Cy', 'Di']), alone, 'and a crew of four pays what a Rat alone pays');
  assert.doesNotMatch(read('server/venues/market.mjs') + read('web/js/market/rules.js'), /seats|onlineCount/);
});
test('a day replayed after a restart sells nothing, staked on or not: its seeded outcomes were already seen', () => {
  const { crew, run, st } = crewWith();
  crew.shiftT = 420 * MKT.FHI_AT + 1; run(0.1);
  assert.ok(bookOf(st(), 'fhi').res, 'nobody staked, and the share price is known');
  const save = JSON.parse(JSON.stringify(crew.toSave()));
  assert.equal(save.mods.market.d, 20);
  assert.ok(!halted(st(), 20), 'the live board is not closed by saving');
  const clock = { t: 5_000_000 };
  const back = new Crew('BETS', save, { seed: 99, now: () => clock.t, modules: [marketMod, ufoMod] });
  const p = back.join('Ann'); back.connect(p); back.tick(0.05);
  assert.equal(back.day, 20, 'the same day again');
  assert.equal(back.snapshot().mods.market.halt, 1);
  const cash = back.cash;
  for (const side of ['y', 'n']) { clock.t += 300; back.input(p, { a: [{ t: 'market', k: 'buy', id: 'fhi', side }] }); }
  back.startShift(); clock.t += 300; back.input(p, { a: [{ t: 'market', k: 'buy', id: 'fhi', side: 'y' }] });
  assert.equal(back.cash, cash, 'nothing was sold');
  // A restart in the lobby, before the bell, has seen nothing and closes nothing.
  const lobby = crewWith({}, { start: false });
  lobby.run(0.1);
  assert.equal(lobby.crew.toSave().mods?.market, undefined);
});
test('a fly-by forced with no growl settles on the side it flew, not the day\'s plan', () => {
  for (const dir of [1, -1]) {
    const { crew, st } = crewWith();
    crew.dragon = { ...crew.dragon, dir: -dir };
    crew.flyDragon(crew.online(), dir); marketMod.tick(crew, st(), 0.05);
    assert.equal(bookOf(st(), 'dragon').res, dir === 1 ? 'yes' : 'no');
  }
  const { crew, st } = crewWith();
  crew.dragonN = (crew.dragonN ?? 0) + 1; marketMod.tick(crew, st(), 0.05);
  assert.equal(bookOf(st(), 'dragon').res, 'void', 'a pass the module cannot read is voided, never guessed');
});
