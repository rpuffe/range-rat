// The breakdown event (design/council-upkeep.md, Part 1: "Out of order" on three machines). Pure rules: no THREE, no DOM,
// no sim.js import. server/crew.mjs runs it, main.js and garage.js mirror it, test/breakdown.test.mjs pins it.
//
//   - One breakdown a shift at most, on one of three machines the crew owns: the ball washer, the bucket filler or the
//     kitchen's auto-peeler. Rolled for a random time between 25% and 75% of the shift.
//   - It never fires in a venue's first two shifts, on a boss day, on Promotion Day, while Gary is on site, while the cart
//     is out of gas or in the shop, or at the Muni (the Service plan that turns it off is a Club row, and a crew should
//     always be able to opt out).
//   - The fix is the shop's bolt game (garage.js): spin three bolts round with the stick (a slow turn counts half). Any one Rat, any crew size.
//   - It repairs itself after AUTO_SECS, so nothing can stall a crew. Solo included.
//   - "Fix now" costs 15% of the last shift's income (floor $10): an optional skip, never a bill.
//   - A crew with the Service plan (up.service) never breaks down. It is an event, not a bill: no money is ever taken
//     unless the crew chooses to pay the skip.

export const BREAK = {
  MACHINES: ['washer', 'filler', 'kitchen'],
  FROM: 0.25, TO: 0.75,        // of the shift: the roll window
  FIRST_VDAY: 3,               // never in a venue's first two shifts (venue day 1 and 2)
  FROM_VENUE: 1,               // the Club on (the Service plan is a Club row)
  AUTO_SECS: 45,               // it fixes itself after this
  HITS: 3,                     // clean bolt turns (a slow turn is half)
  SLIP: 0.5,
  HIT_GAP: 0.3,                // s between one Rat's turns
  REACH: 3,                    // m, how close the Rat stands to the machine
  SKIP_FRAC: 0.15, SKIP_FLOOR: 10,
  SHOP_GRACE: 8,               // s: a Rat who worked the pump this recently counts as being in the shop
};

// Where the machines are (copied from the real stations: a test pins them).
// The numbers are copied in one place so this module needs no import: a test pins them against the real ones.
export const BREAK_AT = {
  washer: { x: 27.5, z: 3.8, label: 'washer' },        // stations.js WASHER_AT
  filler: { x: 24.7, z: 8.2, label: 'bucket filler' },  // layout.js FILL_POINT
  kitchen: { x: 42, z: 6, label: 'peeler' },            // sim.js FRIES.SHED
};

export const BREAK_LINES = {
  washer: 'The washer is down!',
  filler: 'The bucket filler is down!',
  kitchen: 'The peeler is down!',
  fixed: 'Fixed. Back in business.',
};

// The machines this crew owns (up: the shop levels). The kitchen counts once the electric peeler is bought: a hand-run
// kitchen has no machine to break.
export function breakable(up) {
  const out = [];
  if ((up?.washer ?? 0) >= 1) out.push('washer');
  if ((up?.filler ?? 0) >= 1) out.push('filler');
  if ((up?.shed ?? 0) >= 2) out.push('kitchen');
  return out;
}

// The roll: when in the shift (seconds) the breakdown is due. r: a 0..1 random.
export const rollAt = (shiftSecs, r) => shiftSecs * (BREAK.FROM + (BREAK.TO - BREAK.FROM) * Math.min(1, Math.max(0, r)));
export const pickMachine = (up, r) => { const m = breakable(up); return m.length ? m[Math.min(m.length - 1, Math.floor(Math.max(0, Math.min(0.999999, r)) * m.length))] : null; };

// May a breakdown fire now? c: { venue, venueDay, endless, phase, shiftT, rollAt, done, service, boss, promo, gary, tourney,
// cartOut, shopBusy, broken, machine }. A false is "not yet": the event keeps its due time and tries again until the 90%
// mark, then gives up for the shift.
export function breakdownDue(c) {
  if (!c || c.phase !== 'shift' || c.done || c.broken || c.service || !c.machine) return false;
  if ((c.venue ?? 0) < BREAK.FROM_VENUE) return false;
  if (!c.endless && (c.venueDay ?? 0) < BREAK.FIRST_VDAY) return false;
  if (!(c.shiftT >= c.rollAt)) return false;
  if (c.shiftT > c.shiftSecs * 0.9) return false;
  if (c.boss || c.promo || c.gary || c.tourney) return false;
  if (c.cartOut || c.shopBusy) return false;
  return true;
}

// A broken machine: { machine, t (s broken), hits }. A turn: q 'good' = 1, 'ok' = SLIP. Returns { fixed } and updates b.
export function newBreak(machine) { return { machine, t: 0, hits: 0 }; }
export const hitValue = q => (q === 'good' ? 1 : q === 'ok' ? BREAK.SLIP : 0);
export function mend(b, q) {
  const v = hitValue(q);
  if (!b || !v) return false;
  b.hits += v;
  return b.hits >= BREAK.HITS - 1e-9;
}
// Time passes while it is broken (shift time only). True when it repairs itself.
export function breakTick(b, dt) { if (!b) return false; b.t += dt; return b.t >= BREAK.AUTO_SECS; }
// 0..1 of the auto-repair left, for the machine's ring.
export const breakLeft = b => (b ? Math.max(0, Math.min(1, 1 - b.t / BREAK.AUTO_SECS)) : 0);

// What "fix now" costs: 15% of the last shift's income, floor $10, never more than the crew can pay (null: can't).
export function skipCost(lastIncome, cash) {
  const cost = Math.max(BREAK.SKIP_FLOOR, Math.round((lastIncome ?? 0) * BREAK.SKIP_FRAC));
  return cash >= cost ? cost : null;
}
export const skipPrice = lastIncome => Math.max(BREAK.SKIP_FLOOR, Math.round((lastIncome ?? 0) * BREAK.SKIP_FRAC));

export const atMachine = (p, machine) => { const m = BREAK_AT[machine]; return !!m && !!p && Math.hypot(p.x - m.x, p.z - m.z) <= BREAK.REACH; };
