// The machine shop (owner feedback "shop" lane): gas, repairs and the electric carts. Pure rules: no THREE, no DOM, no
// sim.js import (server/crew.mjs, main.js and garage.js's overlay all read these numbers; test/garage.test.mjs pins them).
//
//   Level 1 (the Muni), late: from GAS_FROM_DAY the carts burn gas and the repair shed opens behind the cart park, with a
//     pump out front. A full tank is BURN_SHIFT (a third) of a shift of steady driving, which is about half a day of normal
//     driving (the cart moves about 55 % of the time): a busy driver fills up once or twice a day, and one who ignores the
//     low-gas line runs dry about once (recs #2, owner: "go for it"). The tank carries over the night but never starts a
//     morning under MORNING_MIN. A low tank slows the cart; an EMPTY one
//     STOPS. Then a Rat fills a gas can at the pump (the pump minigame: work the handle, keep the pressure green), carries it over and pours it in (one press,
//     POUR of a tank: enough to drive to the pump). It is never a softlock: the can is free and the pump is always in reach.
//   Level 2 (the Club on): carts take wear from crashes and from running over people; the same shop repairs it.
//   The crew-wide "Electric carts" upgrade (up.electric): no gas, no pump minigame. The shop keeps only repairs.
//
// A cart is { fuel: 0..1, wear: 0..1 } (undefined reads as a full tank and no wear: old snapshots, tests, the fleet lane's
// new carts). The minigame is the kitchen's style: the client plays it, the server takes small rate-limited reports.

export const GARAGE = {
  AT: { x: 33, z: 10.3 },    // the pump: between the two cart spots (x 31, 35 at z 10), at the shed's open front. A Rat at the field's back edge (z 9) reaches it
  SHED: { x: 33, z: 13.4, w: 9, d: 4 },   // the repair shed's footprint (centre, width in x, depth in z): open front faces -z, onto the cart park
  REACH: 2.6,                // m, a Rat on foot this close to the pump can work it
  CART_R: 5.5,               // m, the cart being served must be parked this close to the pump (the bay behind it counts)
  CAN_R: 3.2,                // m, a Rat holding the gas can pours it into a cart this close
  CAN_FILL: 0.4,             // a can holds this much of a tank (the Rat fills it in about 2.4 s of pumping)
  POUR: 0.4,                 // what a pour adds: plenty to get to the pump
  MORNING_MIN: 0.6,          // the tank never starts a day under this: about a third of a day of normal driving, so the first fill comes mid-morning
  GAS_FROM_DAY: 6,           // the Muni's day the pump opens ("late in level 1")
  REPAIR_FROM_VENUE: 1,      // the Club: carts wear, the shop repairs
  // gas
  BURN_SHIFT: 0.33,          // a full tank is this share of the shift of steady driving: about half a day of normal driving (recs #2; was 1.0, a whole day)
  LOW: 0.25,                 // under this the cart slows (and the gauge goes amber)
  LIMP: 0.4,                 // the speed factor just before the tank runs dry (it sputters); at empty the cart stops
  MOVING: 0.5,               // m/s, slower than this and the engine just idles (no burn)
  FILL_SECS: 6,              // one Rat on the pump, empty to full, flowing outside the green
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
  CRASH_PROBE: 0.8,          // m ahead of a stopped cart's nose: blocked there means it hit something (bounced)
  RUNOVER_WEAR: 0.04,        // per Rat or helper the cart runs over
  SHOVE_WEAR: 0.1,           // MOW-E shoves a cart
  SPOT_WEAR: 0.25,           // fb4 games: each damage spot on the cart is this much wear (a beat-up cart has four)
  SPOTS_MAX: 4,
  SPOT_STEPS: 3,             // a spot is fixed after this many clean steps (a sloppy step counts half)
  SLOPPY: 0.5,
  FIX_GAP: 0.3,             // s between one Rat's reports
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
// Empty is 0: the cart stops (a gas can gets it going again).
export const fuelSpeed = fuel => { const f = clamp(fuel, 0, 1); return f <= 0.001 ? 0 : f >= GARAGE.LOW ? 1 : GARAGE.LIMP + (1 - GARAGE.LIMP) * (f / GARAGE.LOW); };
export const morningFuel = fuel => Math.max(fuelOf({ fuel }), GARAGE.MORNING_MIN);
export const pour = fuel => clamp(fuel + GARAGE.POUR, 0, 1);
// A stalled cart: gas is on and the tank is dry.
export const stalled = (c, w) => gasOpen(w) && fuelOf(c) <= 0.001;
// How much of a can one pump report fills (0..1 of the can): the same flow as the pump, over a smaller vessel.
export const canFlow = (secs, sweet, since) => gasFlow(secs, sweet, since) / GARAGE.CAN_FILL;
// Wear and fuel as drawn on the cart itself (cartwear.js): coarse buckets, so the view only changes when one flips.
export const fuelBucket = fuel => { const f = clamp(fuel, 0, 1); return f <= 0.001 ? 0 : f < GARAGE.LOW ? 1 : f < 0.5 ? 2 : f < 0.8 ? 3 : 4; };
export const wearBucket = wear => { const w = clamp(wear, 0, 1); return w < GARAGE.WEAR_MIN ? 0 : w < 0.15 ? 1 : w < 0.35 ? 2 : w < 0.6 ? 3 : 4; };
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
  return flowOf(s, w);
}
// The pump's rate limit as a small bank of real time (fb4 games): unused seconds carry over, up to GAS_MAX_SECS, so two
// reports that arrive bunched up (network or frame jitter) both count in full, and no Rat can ever claim more pumping than
// the time that passed plus GAS_SLACK. Returns { allow (pass to gasFlow as `since`), bank (to keep) }.
export function gasBank(bank, since, secs) {
  const b = clamp((Number.isFinite(bank) ? bank : 0) + (Number.isFinite(since) ? Math.max(0, since) : 0), -GARAGE.GAS_SLACK, GARAGE.GAS_MAX_SECS);
  const used = clamp(Number.isFinite(secs) ? secs : 0, 0, b + GARAGE.GAS_SLACK);
  return { allow: b, bank: b - used };   // the slack is borrowed from the bank (down to -GAS_SLACK), never handed out again
}
// The fuel a pump adds: secs of flow, sweet of them in the green (garage.js shows the same sum it reports).
export const flowOf = (secs, sweet) => (secs + (GARAGE.SWEET_X - 1) * sweet) / GARAGE.FILL_SECS;
// A Rat's running pump tally ({ amt, sweet }: fuel they added, and the part of it earned in the green): a perfect fill.
// One report into a Rat's tally (server gasInput): add (the fuel it gave), weighted by its share of seconds in the green.
export function tallyAdd(t, add, secs, sweet) {
  const sw = clamp((Number(sweet) || 0) / Math.max(0.001, Number(secs) || 0.001), 0, 1);
  t.amt += add; t.sweet += add * sw;
  return t;
}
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
// A bounce (wave 3 run lane): the driver's cart model never enters a blocked cell, it stops dead in front of it. So the
// server calls it a crash when a cart going faster than CRASH_SPEED drops under half that speed with a blocked cell
// CRASH_PROBE m ahead of its nose (aheadBlocked).
export const bounced = (vWas, vNow, aheadBlocked) => vWas > GARAGE.CRASH_SPEED && vNow < vWas * 0.5 && !!aheadBlocked;
// ---- the repair job (fb4 games: design/fb4-games.md) ----------------------------------------
// A worn cart has 1..4 damage spots (one per SPOT_WEAR of wear), each its own little job: a DENT (knock it out with timed
// presses), a BOLT (spin it with the stick) or a TIRE (jack it up with the triggers in turn). Several Rats work the same
// cart, each on a spot. A step is 'good' (1) or 'ok' (SLOPPY); a spot is fixed at SPOT_STEPS. The wear falls with the work
// and is 0 only when every spot is done. The server (crew.mjs fixInput) and the overlay (garage.js) both count with
// repairTurn, so the card can never say LIKE NEW while the server says DENTED (the wave 3 run lane's bug class: the card
// once did its own float sums).
// A job: { w0 (the wear it was made for), at (the wear it last left), prog: [steps per spot], by: [last Rat per spot] }.
export const SPOT_KINDS = ['dent', 'bolt', 'tire'];
export const stepValue = q => (q === 'good' ? 1 : q === 'ok' ? GARAGE.SLOPPY : 0);
export const spotCount = wear => { const w = clamp(Number(wear) || 0, 0, 1); return w < GARAGE.WEAR_MIN ? 0 : clamp(Math.ceil(w / GARAGE.SPOT_WEAR - 1e-9), 1, GARAGE.SPOTS_MAX); };
// The spots' kinds, from the wear the job was made for: the same job always has the same spots, and carts get a mix.
export const spotKinds = w0 => { const o = Math.round(clamp(Number(w0) || 0, 0, 1) * 1000) % SPOT_KINDS.length; return Array.from({ length: spotCount(w0) }, (_, i) => SPOT_KINDS[(o + i) % SPOT_KINDS.length]); };
export function repairJob(wear) {
  const w = r3(clamp(Number(wear) || 0, 0, 1)), n = spotCount(w);
  return { w0: w, at: w, prog: Array(n).fill(0), by: Array(n).fill(null) };
}
export const spotDone = (job, i) => (job?.prog?.[i] ?? 0) >= GARAGE.SPOT_STEPS - 1e-9;
export const jobDone = job => !!job && job.prog.every((_, i) => spotDone(job, i));
// The wear a job leaves: it falls with every step, and stays at least WEAR_MIN (DENTED) until the last spot is done.
export function jobWear(job) {
  const n = job.prog.length; if (!n || jobDone(job)) return 0;
  const done = job.prog.reduce((a, p) => a + Math.min(p, GARAGE.SPOT_STEPS), 0) / (n * GARAGE.SPOT_STEPS);
  return Math.max(GARAGE.WEAR_MIN, r3(job.w0 * (1 - done)));
}
// The job on a cart now: its own if it still matches the cart's wear, else a fresh one (a crash since, or none yet).
export const jobFor = c => (c?.rep && Array.isArray(c.rep.prog) && c.rep.at === r3(wearOf(c)) ? c.rep : repairJob(wearOf(c)));
// One step on spot i by Rat `by`: { job (a new object), wear }, or null when it does nothing (a bad q, a done spot).
export function repairTurn(c, spot, q, by = null) {
  const v = stepValue(q), j = jobFor(c), i = Number.isInteger(spot) ? spot : -1;
  if (!v || i < 0 || i >= j.prog.length || spotDone(j, i)) return null;
  const job = { w0: j.w0, at: j.at, prog: j.prog.slice(), by: (j.by ?? []).slice() };
  job.prog[i] = Math.min(GARAGE.SPOT_STEPS, job.prog[i] + v); job.by[i] = by;
  const wear = jobWear(job); job.at = wear;
  return { job, wear };
}
export const wearTone = wear => (wear < GARAGE.WEAR_MIN ? 'ok' : wear < 0.5 ? 'worn' : 'rough');
// Recs #7 (fb2-qa UX 6): the garage card's state line for a job that needs doing is a warning, never green (green means
// good or owned): 'warn' (amber, ui-style --accent: DENTED, a part tank) or 'bad' (--bad: BEAT UP, a tank under LOW).
export const jobTone = (job, c) => job === 'fix' ? (wearTone(wearOf(c)) === 'rough' ? 'bad' : 'warn') : fuelOf(c) < GARAGE.LOW ? 'bad' : 'warn';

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

// A Rat on foot with the can: the nearest cart that can take a pour (under half a tank), within CAN_R of them.
export function cartToPour(p, carts) {
  let best = null, bd = Infinity;
  for (const c of carts ?? []) { if (fuelOf(c) >= 0.5) continue; const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < GARAGE.CAN_R && d < bd) { best = c; bd = d; } }
  return best;
}
// Does the crew have a stalled cart a can could help? (the pump offers a can only then)
export const anyDry = carts => (carts ?? []).some(c => fuelOf(c) <= 0.001);   // (the client knows gas is on from the snapshot's garage flags)
export const needsCan = (carts, w) => gasOpen(w) && anyDry(carts);

// ---- words (centre lines: 8 words or fewer, test/words.test.mjs) -------------------
export const GARAGE_LINES = {
  low: 'Low on gas. The shed has a pump.',
  empty: 'Dry! Fill a gas can at the shed.',
  stalled: 'Cart out of gas. Fill a can.',
  canned: 'Can full. Pour it into the cart.',
  poured: 'Gas in. Drive it to the pump.',
  perfect: 'Perfect fill. Turbo for ten seconds.',
  rough: 'Cart is rough. Fix it at the shed.',
  fixed: 'Cart fixed. Good as new.',
  electric: 'Electric carts. No more gas.',
};
// The driver's tank prompt (main.js): null when the tank is fine. A dry cart cannot drive to the pump (stalled: it does
// not move), so dry says get out and fetch a can, like the 'empty' toast; low still points at the pump. `out` is the
// get-out button's label (bindings.js 'leave'). Wave 3 run lane: the dry cart used to read "Low on gas · 0% · fill up at the shed pump".
export function tankPrompt(fuel, out) {
  if (fuel <= 0.001) return `Out of gas · ${out} out, fill a can`;
  if (fuel < GARAGE.LOW) return `Low on gas · ${Math.round(fuel * 100)}% · fill up at the shed pump`;
  return null;
}
// The pump card's joke lines, by grade.
export const GARAGE_JOKES = {
  can: ['Handle with care. And a funnel.', 'A very small tank on a stick.', 'Do not smoke near the can.'],
  full: ['Corporate thanks you for the gas.', 'The cart has been fed. It is content.', 'Fuel logged. Receipt lost.'],
  perfect: ['Not a drop spilled. Regional wept.', 'A textbook fill. Noted.', 'The needle approves.'],
  fixed: ['Good as used.', 'Bolts torqued to feelings.', 'It rattles less. Legally.'],
};
