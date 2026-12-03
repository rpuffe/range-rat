// The machine shop (owner feedback "shop" lane): gas, repairs and the electric carts. Pure rules: no THREE, no DOM, no
// sim.js import (server/crew.mjs, main.js and garage.js's overlay all read these numbers; test/garage.test.mjs pins them).
//
//   Level 1 (the Muni), late: from GAS_FROM_DAY the carts burn gas and the pump opens beside the cart park. A tank lasts
//     most of a shift of steady driving and is full every morning. A low tank slows the cart, an empty one LIMPS at half
//     speed (never stops: it is never a softlock, and the pump is on the way to the return anyway).
//   Level 2 (the Club on): carts take wear from crashes and from running over people; the same shop repairs it.
//   The crew-wide "Electric carts" upgrade (up.electric): no gas, no pump minigame. The shop keeps only repairs.
//
// A cart is { fuel: 0..1, wear: 0..1 } (undefined reads as a full tank and no wear: old snapshots, tests, the fleet lane's
// new carts). The minigame is the kitchen's style: the client plays it, the server takes small rate-limited reports.

export const GARAGE = {
  AT: { x: 33, z: 7.2 },     // the pump island, inside the walkable field, between the two cart spots (x 31, 35 at z 10): a parked cart is already in reach
  REACH: 2.6,                // m, a Rat on foot this close to the pump can work it
  CART_R: 5.5,               // m, the cart being served must be parked this close to the pump
  GAS_FROM_DAY: 6,           // the Muni's day the pump opens ("late in level 1")
  REPAIR_FROM_VENUE: 1,      // the Club: carts wear, the shop repairs
  // gas
  BURN_SHIFT: 0.8,           // a full tank is this share of the shift of steady driving (a fun break, never a chore tax)
  LOW: 0.25,                 // under this the cart slows (and the gauge goes amber)
  LIMP: 0.5,                 // the empty cart's speed factor: it limps home, it never stops
  MOVING: 0.5,               // m/s, slower than this and the engine just idles (no burn)
  FILL_SECS: 6,              // one Rat on the pump, empty to full, holding with the needle off the green
  SWEET_X: 2,                // the green band doubles the flow
  PERFECT_SWEET: 0.6,        // a fill that spent this share of its flow in the green is a PERFECT fill...
  PERFECT_MIN: 0.25,         // ...if the Rat pumped at least this much of the tank themselves
  PERFECT_BOOST: 10,         // ...and the cart gets this many seconds of turbo (the Hit-the-Cart boost)
  GAS_SLACK: 0.25,           // s of slack on a report's seconds (lag)
  GAS_MAX_SECS: 2.5,         // the most one report may claim
  // repairs
  WEAR_SPEED: 0.35,          // a fully worn cart is this much slower (x0.65): rattly, not broken
  CRASH_SPEED: 4,            // m/s: a blocked cart faster than this is a crash
  CRASH_WEAR: 0.08,          // per crash (one a second at most)
  CRASH_GAP: 1,              // s
  RUNOVER_WEAR: 0.04,        // per Rat or helper the cart runs over
  SHOVE_WEAR: 0.1,           // MOW-E shoves a cart
  FIX_GOOD: 0.125,           // a clean wrench turn (eight of them clear a full wear)
  FIX_OK: 0.05,              // a slipped one
  FIX_GAP: 0.3,              // s between one Rat's reports
  WEAR_MIN: 0.02,            // under this the cart counts as sound
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r3 = v => Math.round(v * 1000) / 1000;

// ---- what is open ----------------------------------------------------------
// w: { venue, day, endless, electric }. Gas: the Muni's late days, then always, until the crew goes electric.
export const gasOpen = w => !!w && !w.electric && ((w.venue ?? 0) >= 1 || !!w.endless || (w.day ?? 0) >= GARAGE.GAS_FROM_DAY);
export const repairOpen = w => !!w && ((w.venue ?? 0) >= GARAGE.REPAIR_FROM_VENUE || !!w.endless);
// The shop is in the world when either job is on offer (an electric crew at the Muni never sees it).
export const garageOpen = w => gasOpen(w) || repairOpen(w);

// ---- gas --------------------------------------------------------------------
export const fuelOf = c => (Number.isFinite(c?.fuel) ? clamp(c.fuel, 0, 1) : 1);
export const wearOf = c => (Number.isFinite(c?.wear) ? clamp(c.wear, 0, 1) : 0);
export const fullTankSecs = shiftSecs => Math.max(1, shiftSecs * GARAGE.BURN_SHIFT);
// The tank after `secs` of driving at `v` m/s.
export const burn = (fuel, secs, v, shiftSecs) => (v > GARAGE.MOVING ? clamp(fuel - secs / fullTankSecs(shiftSecs), 0, 1) : fuel);
// The speed factor from fuel alone: 1 down to LOW, then easing to LIMP at empty.
export const fuelSpeed = fuel => { const f = clamp(fuel, 0, 1); return f >= GARAGE.LOW ? 1 : GARAGE.LIMP + (1 - GARAGE.LIMP) * (f / GARAGE.LOW); };
export const wearSpeed = wear => 1 - GARAGE.WEAR_SPEED * clamp(wear, 0, 1);
// Everything that scales a cart's top speed: g = { gas, repair } (the snapshot's garage flags), c = the cart.
export const cartSpeedMul = (c, g) => (g?.gas ? fuelSpeed(fuelOf(c)) : 1) * (g?.repair ? wearSpeed(wearOf(c)) : 1);
export const fuelState = fuel => (fuel <= 0.001 ? 'empty' : fuel < GARAGE.LOW ? 'low' : 'ok');

// A pump report from one Rat: `secs` held, of which `sweet` in the green; `since` = seconds since their last report.
// Returns the fuel to add (the server caps it again against the tank's room).
export function gasFlow(secs, sweet, since) {
  const cap = clamp((Number.isFinite(since) ? since : 0) + GARAGE.GAS_SLACK, 0, GARAGE.GAS_MAX_SECS);
  const s = clamp(Number.isFinite(secs) ? secs : 0, 0, cap);
  const w = clamp(Number.isFinite(sweet) ? sweet : 0, 0, s);
  return (s + (GARAGE.SWEET_X - 1) * w) / GARAGE.FILL_SECS;
}
// A Rat's running pump tally ({ amt, sweet }: fuel they added, and the part of it earned in the green): a perfect fill.
export const perfectFill = t => !!t && t.amt >= GARAGE.PERFECT_MIN && t.sweet / t.amt >= GARAGE.PERFECT_SWEET;

// ---- wear and repairs ----------------------------------------------------------
// What a hit costs: 'crash' (blocked at speed v), 'runover', 'shove'. 0 when it doesn't count.
export function wearFor(kind, v = 0) {
  if (kind === 'crash') return v > GARAGE.CRASH_SPEED ? GARAGE.CRASH_WEAR : 0;
  if (kind === 'runover') return GARAGE.RUNOVER_WEAR;
  if (kind === 'shove') return GARAGE.SHOVE_WEAR;
  return 0;
}
export const addWear = (wear, kind, v = 0) => r3(clamp(wear + wearFor(kind, v), 0, 1));
export const fixAmount = q => (q === 'good' ? GARAGE.FIX_GOOD : q === 'ok' ? GARAGE.FIX_OK : 0);
export const fixWear = (wear, q) => r3(clamp(wear - fixAmount(q), 0, 1));
export const wearTone = wear => (wear < GARAGE.WEAR_MIN ? 'ok' : wear < 0.5 ? 'worn' : 'rough');

// The jobs a cart needs at the shop right now: { gas, fix } (what the overlay offers).
export function jobsFor(c, w) {
  return { gas: gasOpen(w) && fuelOf(c) < 0.999, fix: repairOpen(w) && wearOf(c) >= GARAGE.WEAR_MIN };
}

// ---- where ------------------------------------------------------------------
export const atPump = p => !!p && Math.hypot(p.x - GARAGE.AT.x, p.z - GARAGE.AT.z) < GARAGE.REACH;
export const cartAtPump = c => !!c && Math.hypot(c.x - GARAGE.AT.x, c.z - GARAGE.AT.z) < GARAGE.CART_R;
// The nearest parked cart the shop could serve (carts: the snapshot's list).
export function cartToServe(carts) {
  let best = null, bd = Infinity;
  for (const c of carts ?? []) { const d = Math.hypot(c.x - GARAGE.AT.x, c.z - GARAGE.AT.z); if (d < GARAGE.CART_R && d < bd) { best = c; bd = d; } }
  return best;
}

// ---- words (centre lines: 8 words or fewer, test/words.test.mjs) -------------------
export const GARAGE_LINES = {
  low: 'Tank is low. Garage is by the shed.',
  empty: 'Out of gas. Limping to the garage.',
  perfect: 'Perfect fill. Turbo for ten seconds.',
  rough: 'Cart is rattling. Visit the garage.',
  electric: 'Electric carts. No more gas.',
};
// The pump card's joke lines, by grade.
export const GARAGE_JOKES = {
  full: ['Corporate thanks you for the gas.', 'The cart has been fed. It is content.', 'Fuel logged. Receipt lost.'],
  perfect: ['Not a drop spilled. Regional wept.', 'A textbook fill. Noted.', 'The needle approves.'],
  fixed: ['Good as used.', 'Bolts torqued to feelings.', 'It rattles less. Legally.'],
};
