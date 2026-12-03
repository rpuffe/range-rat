// Easy hitting + accuracy pay (owner feedback, lane golf). Pure rules: no THREE, no DOM.
//
// At a crew bay with empty pockets a Rat just swings: a "range ball" is teed up for free (no bucket, nothing to collect).
// It is not a real ball: it never banks, never pings the cart, never flushes a cup, and is gone where it lands. What it
// can do is pay a small ACCURACY bonus for landing close to a green's flag, with a world float ("+$12 Close!").
//
// The money is bounded two ways so it can't move the economy:
//   - a per-shift pool: FLOOR (scales with the venue's rate) plus FRAC of the shift's OTHER income so far, shared by the
//     whole crew (so 1 Rat or 4 Rats can't take more than the pool: more Rats just empty it sooner), and
//   - a diminishing rate: each shot pays raw * (room / pool), so the pool is approached, never reached.
import { MAP } from './map.js';
import { VENUES } from './sim.js';

export const GOLF = {
  FRAC: 0.07,          // of the shift's other income, per shift
  FLOOR: 10,           // $ x venue rate: the pool before the shift has earned anything (a slow Muni day 1)
  BASE: 12,            // $ x venue rate for a pin-high shot, before the diminishing rate
  REACH: 1.25,         // closeness reaches 0 at REACH x the bowl's radius from the flag
  MIN_CLOSE: 0.2,      // below this closeness a shot pays nothing and floats nothing
  PIN: 0.9, CLOSE: 0.55,   // closeness thresholds for the labels
  TIP: 'Land close to a flag: bonus cash.',
};

const clamp01 = v => Math.max(0, Math.min(1, v));
export const venueRate = venue => VENUES[Math.max(0, Math.min(VENUES.length - 1, venue | 0))].rate;

// The target nearest a resting point: { bowl, dist, close } with close 1 (on the flag) .. 0 (REACH radii away).
export function nearestFlag(x, z, bowls = MAP.BOWLS) {
  let best = null;
  for (const b of bowls) {
    const d = Math.hypot(x - b.x, z - b.z), c = clamp01(1 - d / (b.r * GOLF.REACH));
    if (!best || c > best.close) best = { bowl: b, dist: d, close: c };
  }
  return best;
}

// Dollars the crew may still take this shift. other: the shift's income excluding accuracy pay; earned: accuracy pay so far.
export const poolFor = (venue, other) => GOLF.FLOOR * venueRate(venue) + GOLF.FRAC * Math.max(0, other || 0);

// One shot's pay (whole dollars, 0 = nothing). close: nearestFlag().close.
export function shotPay({ close, venue = 0, other = 0, earned = 0 }) {
  if (!(close >= GOLF.MIN_CLOSE)) return 0;
  const pool = poolFor(venue, other), room = Math.max(0, pool - earned);
  if (room < 1) return 0;
  const raw = GOLF.BASE * venueRate(venue) * close * close;
  return Math.min(Math.floor(room), Math.floor(raw * room / pool));
}

export const label = close => (close >= GOLF.PIN ? 'Pin high!' : close >= GOLF.CLOSE ? 'Close!' : 'Near');
