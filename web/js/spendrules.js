// Wave 4 (report lane): who spent what. Every upgrade is crew-wide, but the Rat who pressed buy gets the credit.
// Pure: no DOM, no THREE (test/report4.test.mjs). server/crew.mjs keeps one tally per Rat name (like careerByName),
// so a rejoin keeps it, and saves it. Old saves have none: everyone reads as zeros.
//
// "Today" is the shop's day (sim.js shopDay): a buy at the report counts for tomorrow, so the end of day N covers the
// night before plus day N's shift.
//   tally: { day, d: { cash, n }, run: { cash, n } }   d: spent / bought on shop day `day`; run: the whole run

const num = v => (Number.isFinite(+v) ? +v : 0);
const cents = v => Math.round(num(v) * 100) / 100;
const pair = (cash = 0, n = 0) => ({ cash: cents(cash), n: Math.max(0, Math.floor(num(n))) });

export const freshTally = () => ({ day: 0, d: pair(), run: pair() });

// One buy: mutates tallies[name] and returns it.
export function addSpend(tallies, name, day, price) {
  const t = tallies[name] ??= freshTally();
  if (t.day !== day) { t.day = day; t.d = pair(); }
  const p = Math.max(0, num(price));
  t.d = pair(t.d.cash + p, t.d.n + 1);
  t.run = pair(t.run.cash + p, t.run.n + 1);
  return t;
}

// { cash, n } spent on shop day `day` (zeros for another day or no tally).
export function spentOn(tallies, name, day) {
  const t = tallies?.[name];
  return t && t.day === day ? { ...t.d } : pair();
}
export const spentRun = (tallies, name) => (tallies?.[name] ? { ...tallies[name].run } : pair());

// A save's tallies, cleaned (anything odd reads as zeros; at most 32 names of ≤ 16 characters).
export function cleanTallies(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [name, t] of Object.entries(raw).slice(0, 32)) {
    if (typeof name !== 'string' || !name || name.length > 16 || !t || typeof t !== 'object') continue;
    const c = v => pair(Math.min(1e15, Math.max(0, num(v?.cash))), Math.min(1e6, num(v?.n)));
    out[name] = { day: Math.max(0, Math.min(1e6, Math.floor(num(t.day)))), d: c(t.d), run: c(t.run) };
  }
  return out;
}
