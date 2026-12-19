// The Rat Shack's memory: what the crew has done (the trophy cabinet), what each Rat has done (the lockers) and the
// awards nobody wanted. Pure: no THREE, no DOM (test/shack.test.mjs).
//
// Almost all of it is read from what the save already holds: the crew's totals, careerByName, the trophies, Lost & Found,
// MOW-E's state. The server module (server/venues/shack.mjs) adds only two things to the save, under save.mods.shack:
//   hist  { milestoneId: the day it was reached }   so a plaque can carry its date. A milestone an older save had already
//         passed is stamped day 0, and reads "before the Shack kept records".
//   rats  { name: a few counters careerByName never kept }   see RAT_KEYS. An older save starts these at zero.
// The server sends all of it as one `book` (bookOf) when a Rat walks in, never in the per-tick snapshot.

const n0 = v => Math.max(0, Math.floor(Number(v) || 0));
const num = v => n0(v).toLocaleString('en-US');
const cash = v => `$${num(v)}`;

// ---------------------------------------------------------------- the crew's facts
// f: { day, venue, endless, deposited, cash, knockdowns, runOver, lostPremium, tame, encore, lostFound, chests,
//      commendations, stars, ballOne }. The server fills it (factsOf in the module); every field has a zero.
export const MILESTONES = Object.freeze([
  { id: 'shift1', shape: 'plaque', c: 0x1d7f6b, title: 'First Shift Survived', test: f => f.day >= 2 || f.deposited > 0, line: () => 'Nobody quit. Nobody was asked.' },
  { id: 'balls1k', shape: 'cup', c: 0xf4f1e6, title: 'First 1,000 Balls', test: f => f.deposited >= 1_000, line: f => `${num(f.deposited)} banked since.` },
  { id: 'balls10k', shape: 'cup', c: 0xf3b63a, title: '10,000 Balls', test: f => f.deposited >= 10_000, line: () => 'Each one picked up by hand. Or cart.' },
  { id: 'balls100k', shape: 'ball', c: 0xf3b63a, title: '100,000 Balls', test: f => f.deposited >= 100_000, line: () => 'Corporate sent a card. It was unsigned.' },
  { id: 'promo1', shape: 'statue', c: 0xe04e37, title: 'First Promotion', test: f => f.venue >= 1 || f.endless, line: () => 'New title. Same bucket.' },
  { id: 'cash100k', shape: 'bag', c: 0x3fae5a, title: 'First $100,000', test: f => f.cash >= 100_000, line: f => `${cash(f.cash)} earned, all told.` },
  { id: 'cash1m', shape: 'bag', c: 0xf3b63a, title: 'First Million', test: f => f.cash >= 1_000_000, line: () => 'In range balls. One at a time.' },
  { id: 'mowe', shape: 'mower', c: 0xe04e37, title: 'MOW-E, Tamed', test: f => !!f.tame, line: () => 'It follows the crew now. Mostly.' },
  { id: 'encore', shape: 'mower', c: 0xf3b63a, title: 'MOW-E: The Encore', test: f => !!f.encore, line: () => 'It came back. So did the crew.' },
  { id: 'venue2', shape: 'flag', c: 0x1d7f6b, title: 'Made the Club', test: f => f.venue >= 1 || f.endless, line: () => 'The Muni still has your bucket.' },
  { id: 'venue3', shape: 'flag', c: 0x3a8fd9, title: 'Made the Tiered Range', test: f => f.venue >= 2 || f.endless, line: () => 'Two floors of people missing.' },
  { id: 'venue4', shape: 'flag', c: 0xe04e37, title: 'Made the Stadium', test: f => f.venue >= 3 || f.endless, line: () => 'Forty thousand seats. One washer.' },
  { id: 'venue5', shape: 'flag', c: 0x8a5bd9, title: 'Made the County', test: f => f.venue >= 4 || f.endless, line: () => 'The range has a postcode now.' },
  { id: 'venue6', shape: 'flag', c: 0x2bb3c0, title: 'Made Orbit', test: f => f.venue >= 5 || f.endless, line: () => 'The balls come down eventually.' },
  { id: 'owner', shape: 'deed', c: 0xf3b63a, title: 'Bought the Range', test: f => !!f.endless, line: () => 'The deed is real. Gary checked.' },
  { id: 'lost1', shape: 'duck', c: 0xf3b63a, title: 'Lost & Found', test: f => f.lostFound >= 1, line: f => `${num(f.lostFound)} treasure${f.lostFound === 1 ? '' : 's'} hauled out of the pond.` },
  { id: 'lost6', shape: 'duck', c: 0x2bb3c0, title: 'Pond Archaeologists', test: f => f.lostFound >= 6, line: () => 'Half the glass case is yours.' },
  { id: 'chest', shape: 'chest', c: 0xb07a3a, title: "Gary's Grotto", test: f => f.chests >= 1, line: f => `${num(f.chests)} chest${f.chests === 1 ? '' : 's'} opened. He knows.` },
  { id: 'ballone', shape: 'ball', c: 0xffffff, title: 'Ball No. 1', test: f => !!f.ballOne, line: () => 'The first ball. Returned at last.' },
  { id: 'commend', shape: 'plaque', c: 0x8a5bd9, title: 'Commended by Gary', test: f => f.commendations >= 1, line: f => `${num(f.commendations)} commendation${f.commendations === 1 ? '' : 's'}. He wrote it down.` },
  { id: 'stars', shape: 'star', c: 0xf3b63a, title: "Owner's Stars", test: f => f.stars >= 1, line: f => `${num(f.stars)} star${f.stars === 1 ? '' : 's'} on the contract board.` },
  // The ones nobody polishes.
  { id: 'liability', shame: true, shape: 'cone', c: 0xf2a330, title: 'Corporate Liability', test: f => f.knockdowns >= 25, line: f => `${num(f.knockdowns)} incident reports filed.` },
  { id: 'fleet', shame: true, shape: 'tyre', c: 0x333333, title: 'Fleet Safety Award (Revoked)', test: f => f.runOver >= 10, line: f => `${num(f.runOver)} people driven over. At work.` },
  { id: 'premium', shame: true, shape: 'mud', c: 0x7a5a3a, title: 'Unwashed Ball Write-off', test: f => f.lostPremium >= 500, line: f => `${cash(f.lostPremium)} of clean-ball pay, left dirty.` },
]);
export const MILESTONE_BY_ID = Object.freeze(Object.fromEntries(MILESTONES.map(m => [m.id, m])));
const FACT_KEYS = ['day', 'venue', 'deposited', 'cash', 'knockdowns', 'runOver', 'lostPremium', 'lostFound', 'chests', 'commendations', 'stars'];
export function cleanFacts(f) {
  const out = {};
  for (const k of FACT_KEYS) out[k] = k === 'cash' || k === 'lostPremium' ? Math.max(0, Number(f?.[k]) || 0) : n0(f?.[k]);
  for (const k of ['endless', 'tame', 'encore', 'ballOne']) out[k] = !!f?.[k];
  return out;
}
export function cleanHist(h) {
  const out = {};
  if (!h || typeof h !== 'object' || Array.isArray(h)) return out;
  for (const m of MILESTONES) { const d = h[m.id]; if (Number.isInteger(d) && d >= 0 && d <= 1e6) out[m.id] = d; }
  return out;
}
// Stamp every milestone the facts now pass with `day` (in place). backfill: the first look at an older save, where the
// real day is not known: stamped 0. -> the new ids.
export function stampHistory(hist, facts, day, backfill = false) {
  const f = cleanFacts(facts), fresh = [];
  for (const m of MILESTONES) if (hist[m.id] == null && m.test(f)) { hist[m.id] = backfill ? 0 : Math.max(1, day | 0); fresh.push(m.id); }
  return fresh;
}
export const dateLine = d => (d > 0 ? `Day ${d}` : 'Before the Shack kept records');

// ---------------------------------------------------------------- each Rat
// RAT_KEYS: what the module counts per name (careerByName already has banked, cash, knockdowns, days).
//   lost      balls spilled when knocked flat            ranOver   Rats and helpers this Rat drove over
//   dealt     Rats this Rat knocked flat (a ball)        mowed     times MOW-E got them
//   dived, cooked, scrubbed, hosed, pings, carted, buckets, treasures   the shift ledger's own counters, summed
//   bestCash, bestBanked   the best single shift          darts, putt   the Shack's two games
const SUM_KEYS = ['lost', 'ranOver', 'dealt', 'mowed', 'dived', 'cooked', 'scrubbed', 'hosed', 'pings', 'carted', 'buckets', 'treasures'];
const BEST_KEYS = ['bestBanked', 'darts', 'putt'];
export const RAT_KEYS = Object.freeze([...SUM_KEYS, 'bestCash', ...BEST_KEYS]);
export const freshRat = () => Object.fromEntries(RAT_KEYS.map(k => [k, 0]));
export function cleanRats(g) {
  const out = {};
  for (const [name, r] of Object.entries(g && typeof g === 'object' && !Array.isArray(g) ? g : {})) {
    if (typeof name !== 'string' || !name || name === '__proto__' || name.length > 16 || !r || typeof r !== 'object') continue;
    const c = freshRat();
    for (const k of RAT_KEYS) c[k] = k === 'bestCash' ? Math.max(0, Math.min(1e12, Number(r[k]) || 0)) : Math.min(1e9, n0(r[k]));
    out[name] = c;
    if (Object.keys(out).length >= 64) break;
  }
  return out;
}
// At the bell: fold one Rat's shift (the ledger's p.shift) into their record. In place.
export function addShift(rat, shift) {
  for (const k of SUM_KEYS) if (k !== 'lost' && k !== 'ranOver') rat[k] += n0(shift?.[k]);
  rat.bestCash = Math.max(rat.bestCash, Math.round((Number(shift?.cash) || 0) * 100) / 100);
  rat.bestBanked = Math.max(rat.bestBanked, n0(shift?.banked));
  return rat;
}

// Small things in a locker, earned by playing. r: the Rat's whole record (career + RAT_KEYS).
export const DECOR = Object.freeze([
  { id: 'star', name: 'A gold star', test: r => r.banked >= 500 },
  { id: 'piggy', name: 'A piggy bank', test: r => r.cash >= 10_000 },
  { id: 'plaster', name: 'A box of plasters', test: r => r.knockdowns >= 20 },
  { id: 'duck', name: 'A rubber duck', test: r => r.dived >= 25 },
  { id: 'fries', name: 'A fry carton', test: r => r.cooked >= 50 },
  { id: 'sponge', name: 'A sponge', test: r => r.hosed + r.scrubbed >= 200 },
  { id: 'mower', name: 'A tiny MOW-E', test: r => r.mowed >= 3 },
  { id: 'calendar', name: 'A calendar', test: r => r.days >= 10 },
  { id: 'dart', name: 'A dart ball', test: r => r.darts >= 100 },
  { id: 'flag', name: 'A pin flag', test: r => r.putt >= 5 },
]);
export const decorOf = r => DECOR.filter(d => d.test(r)).map(d => d.id);

// The awards nobody wanted: one Rat each, the worst at it (ties: the first by name). Only past a floor, so a fresh
// crew's wall is empty. rats: { name: record }. -> [{ id, title, name, n, line }]
export const SHAME = Object.freeze([
  { id: 'flat', title: 'Most Times Knocked Down', key: 'knockdowns', min: 10, line: n => `Flat ${num(n)} times. Still shows up.` },
  { id: 'driver', title: 'Worst Driver', key: 'ranOver', min: 3, line: n => `${num(n)} colleagues, ${n === 1 ? 'one tyre mark' : 'tyre marks on each'}.` },
  { id: 'butter', title: 'Most Balls Lost', key: 'lost', min: 50, line: n => `${num(n)} balls dropped on the way home.` },
  { id: 'menace', title: 'Friendly Fire', key: 'dealt', min: 5, line: n => `Flattened ${num(n)} of the crew. With golf.` },
]);
export function shameOf(rats) {
  const names = Object.keys(rats ?? {}).sort();
  const out = [];
  for (const s of SHAME) {
    let best = null;
    for (const name of names) { const v = n0(rats[name]?.[s.key]); if (v >= s.min && (!best || v > best.n)) best = { name, n: v }; }
    if (best) out.push({ id: s.id, title: s.title, name: best.name, n: best.n, line: s.line(best.n) });
  }
  return out;
}

// ---------------------------------------------------------------- the book (server -> a Rat walking in)
// { day, facts, hist, rats: { name: career + RAT_KEYS }, trophies: { badgeId: day } }
export function bookOf({ day, facts, hist, career, rats, trophies }) {
  const all = {};
  const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : null);
  for (const name of new Set([...Object.keys(career ?? {}), ...Object.keys(rats ?? {})])) {
    if (name === '__proto__') continue;
    const c = own(career, name) ?? {};
    all[name] = { banked: n0(c.banked), cash: Math.round(Number(c.cash) || 0), knockdowns: n0(c.knockdowns), days: n0(c.days), ...freshRat(), ...(own(rats, name) ?? {}) };
  }
  return { day: n0(day), facts: cleanFacts(facts), hist: { ...hist }, rats: all, trophies: { ...(trophies ?? {}) } };
}
export const bookKey = b => (b ? JSON.stringify([b.hist, b.rats, b.trophies, b.facts]) : '');

// Who gets a locker: everyone here now (in seat order), then the names with the most days, up to `n`.
export function lockerNames(players, rats, n = 6) {
  const out = [];
  for (const p of players ?? []) if (p?.name && !p.helper && !out.includes(p.name)) out.push(p.name);
  const rest = Object.keys(rats ?? {}).filter(k => !out.includes(k)).sort((a, b) => (rats[b].days - rats[a].days) || (a < b ? -1 : 1));
  return [...out, ...rest].slice(0, n);
}
// What a locker's card says. p: the snapshot's player (or null: a Rat who is not here today); up: the crew's upgrades;
// names: { gear: [...], dive: [...] } tier names from the shop (the caller has sim.js; this file does not).
export function lockerCard(name, r, p, up, names) {
  const rec = { banked: 0, cash: 0, knockdowns: 0, days: 0, ...freshRat(), ...(r ?? {}) };
  const kit = [];
  if (p) kit.push(names?.gear?.[p.gear ?? 0] ?? 'Bare hands');
  if (p?.dive > 0 && names?.dive?.[p.dive]) kit.push(names.dive[p.dive]);
  if (p) { if (up?.suit) kit.push('Suit of armour'); else if (up?.mattress) kit.push('Mattress, taped on'); else if (up?.hardhat) kit.push('Hard hat'); }
  const feats = [];
  if (rec.days) feats.push(`${num(rec.days)} shift${rec.days === 1 ? '' : 's'} worked`);
  if (rec.banked) feats.push(`${num(rec.banked)} balls banked`);
  if (rec.cash) feats.push(`${cash(rec.cash)} earned`);
  if (rec.dived) feats.push(`${num(rec.dived)} dives`);
  if (rec.cooked) feats.push(`${num(rec.cooked)} portions cooked`);
  if (rec.pings) feats.push(`${num(rec.pings)} cart pings`);
  if (rec.treasures) feats.push(`${num(rec.treasures)} treasures`);
  if (rec.knockdowns) feats.push(`Knocked flat ${num(rec.knockdowns)}×`);
  const best = [];
  if (rec.bestBanked) best.push(`Best shift: ${num(rec.bestBanked)} balls`);
  if (rec.bestCash) best.push(`Best shift: ${cash(rec.bestCash)}`);
  if (rec.darts) best.push(`Darts: ${rec.darts}`);
  if (rec.putt) best.push(`Putting streak: ${rec.putt}`);
  return { name, color: p?.color ?? null, here: !!p, kit, feats: feats.slice(0, 6), best, decor: decorOf(rec) };
}

// The cabinet's contents, in shelf order: milestones reached (oldest first, the shameful ones last), then the awards
// nobody wanted. -> [{ id, shape, c, title, line, date, shame? }]
export function cabinetOf(book) {
  const f = cleanFacts(book?.facts), hist = book?.hist ?? {};
  const got = MILESTONES.filter(m => hist[m.id] != null).sort((a, b) => (+!!a.shame - +!!b.shame) || (hist[a.id] - hist[b.id]) || (MILESTONES.indexOf(a) - MILESTONES.indexOf(b)));
  const out = got.map(m => ({ id: m.id, shape: m.shape, c: m.c, title: m.title, line: m.line(f), date: dateLine(hist[m.id]), ...(m.shame ? { shame: true } : {}) }));
  for (const s of shameOf(book?.rats)) out.push({ id: `shame.${s.id}`, shape: 'plaque', c: 0x6b5a4a, title: s.title, line: `${s.name}. ${s.line}`, date: 'Awarded without ceremony', shame: true });
  return out;
}
export const CABINET_SLOTS = 28;   // 4 shelves of 7

// The photograph wall: six frames. A frame is filled once its moment has happened.
export const PHOTOS = Object.freeze([
  { id: 'day1', need: null, caption: 'Day 1. Nobody knew where the bucket went.' },
  { id: 'shift1', need: 'shift1', caption: 'First shift. Everyone still has eyebrows.' },
  { id: 'promo1', need: 'promo1', caption: 'Promotion day. Gary is behind the camera.' },
  { id: 'mowe', need: 'mowe', caption: 'The crew and MOW-E. It blinked.' },
  { id: 'liability', need: 'liability', caption: 'The incident. Nobody is to blame. (Everybody.)' },
  { id: 'cash1m', need: 'cash1m', caption: 'The first million. In a wheelbarrow.' },
]);
export const photosOf = book => PHOTOS.map(p => ({ ...p, got: !p.need || book?.hist?.[p.need] != null }));
