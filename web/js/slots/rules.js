// Golf Ball Slots: the rules (pure: no THREE, no DOM, no server). A one-armed bandit in Rat Corner, from the Range
// Club on, played with the crew's own in-game cash. The server (server/venues/slots.mjs) decides every spin with
// these functions; the browser only draws what it is told.
//
// The safety list, in one place:
//   - the house stays ahead. Every reel is the same strip of 20 stops, so there are 8,000 equally likely results and
//     the return is an exact fraction (returnOf). test/slots.test.mjs fails if a pay table edit leaves 0.90 to 0.94;
//   - a result is drawn by the machine alone, never from the game's shared rng. A live crew draws from the system's
//     secure random source, so no run of results tells a Rat the next one. drawStops is the seeded draw for tests;
//   - the stake is charged before the reels turn and only if the crew can afford it, so cash never goes below zero;
//   - each Rat may stake LIMITS.CAP_X top stakes and pull LIMITS.SPINS times a shift, the crew as a whole no more
//     than that for each Rat clocked in, and the machine says when;
//   - one spin at a time, and a pull carries the number of the Rat's last spin, so a repeated message is ignored;
//   - the win is paid when the reels stop, or at the bell if the shift ends first. Never twice;
//   - a win is cash in the bank only: it is not a ball, a goal, a quota or a career statistic.

export const SLOTS = {
  x: 54.2, z: 8.15,            // the cabinet's foot: the north edge of Rat Corner's paving, its back to the fence
  YAW: Math.PI,                // its front faces -z, down the plaza
  REACH: 2.6,                  // m: close enough to pull the lever
  WATCH: 9,                    // m: close enough to hear the reels and read the panel
  LOAD: 26, SHOW: 40,          // m: fetch and build the model / keep it in the scene
  FROM: 1,                     // the Range Club
  SOLID: { hx: 1.15, front: 1.2 },   // m: the cabinet's footprint plus a Rat's shoulders, either side and in front
};

export const SYMBOLS = ['ball', 'bucket', 'fries', 'dog', 'clip', 'mowe', 'gold'];
export const NAMES = { ball: 'Range ball', bucket: 'Bucket', fries: 'Fries', dog: 'Hot dog', clip: "Gary's clipboard", mowe: 'MOW-E', gold: 'The gold ball' };
const [BALL, BUCKET, FRIES, DOG, CLIP, MOWE, GOLD] = [0, 1, 2, 3, 4, 5, 6];
// One strip, on all three reels (the reels are real drums: what the window shows above and below the line is what
// is really next on the strip). 6 balls, 4 buckets, 3 fries, 3 hot dogs, 2 clipboards, 1 MOW-E, 1 gold ball.
export const STRIP = Object.freeze([BALL, FRIES, BUCKET, BALL, DOG, CLIP, BALL, BUCKET, GOLD, FRIES,
  BALL, DOG, BUCKET, BALL, CLIP, FRIES, BALL, MOWE, BUCKET, DOG]);
export const STOPS = STRIP.length;

// The pay table: what the centre line pays, as a multiple of the stake. The best row that fits is paid, once.
//   three: all three reels show `sym`.   count: exactly `n` reels show `sym`, anywhere on the line.
export const PAYS = Object.freeze([
  { id: 'jackpot', three: GOLD,   x: 200, text: 'Three gold balls',   note: 'Subject to review.' },
  { id: 'mowe',    three: MOWE,   x: 100, text: 'Three MOW-Es',       note: 'Hazard pay.' },
  { id: 'clip',    three: CLIP,   x: 40,  text: 'Three clipboards',   note: 'Inspection passed.' },
  { id: 'dog',     three: DOG,    x: 15,  text: 'Three hot dogs',     note: 'Lunch is covered.' },
  { id: 'gold2',   count: GOLD, n: 2, x: 15, text: 'Two gold balls',  note: 'Close counts here.' },
  { id: 'fries',   three: FRIES,  x: 12,  text: 'Three fries',        note: 'Upkeep.' },
  { id: 'bucket',  three: BUCKET, x: 8,   text: 'Three buckets',      note: 'A full shift.' },
  { id: 'ball',    three: BALL,   x: 5,   text: 'Three range balls',  note: 'Returned with interest.' },
  { id: 'gold1',   count: GOLD, n: 1, x: 2, text: 'One gold ball',    note: 'A finder’s fee.' },
  { id: 'ball2',   count: BALL, n: 2, x: 1, text: 'Two range balls',  note: 'Stake returned. No fee.' },
]);
export const PAY_BY_ID = Object.fromEntries(PAYS.map(p => [p.id, p]));
export const BIG_X = 12;       // a win this size or more is told to the whole crew

// What the three symbols on the line pay: the best row that fits, or null.
export function payOf(a, b, c) {
  let best = null;
  for (const p of PAYS) {
    const fits = p.three != null ? a === p.three && b === p.three && c === p.three
      : (a === p.count) + (b === p.count) + (c === p.count) === p.n;
    if (fits && (!best || p.x > best.x)) best = p;
  }
  return best;
}
export const symbolsAt = stops => stops.map(s => STRIP[((s % STOPS) + STOPS) % STOPS]);
export const resultOf = stops => payOf(...symbolsAt(stops));

// The exact return to player and how often a pull pays anything, over all 8,000 results.
export function returnOf(strip = STRIP, pays = PAYS) {
  let paid = 0, hits = 0, n = 0;
  const pay = (a, b, c) => { let x = 0; for (const p of pays) { const fits = p.three != null ? a === p.three && b === p.three && c === p.three : (a === p.count) + (b === p.count) + (c === p.count) === p.n; if (fits && p.x > x) x = p.x; } return x; };
  for (const a of strip) for (const b of strip) for (const c of strip) { const x = pay(a, b, c); paid += x; if (x > 0) hits++; n++; }
  return { rtp: paid / n, hit: hits / n, n };
}
// How many of the 8,000 results pay each row (the pay table's odds column).
export function oddsOf() {
  const out = Object.fromEntries(PAYS.map(p => [p.id, 0]));
  for (const a of STRIP) for (const b of STRIP) for (const c of STRIP) { const p = payOf(a, b, c); if (p) out[p.id]++; }
  return out;
}

// ---- the seeded draw (tests and the check script; a live crew uses the server's secure draw) --------------------
// A 32-bit mix of a salt, the spin's number and the reel. Nothing else in the game reads it.
function mix(a, b) {
  let h = (a ^ Math.imul(b + 0x9e3779b9, 0x85ebca6b)) >>> 0;
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
  return h >>> 0;
}
export function drawStops(salt, n) {
  const base = mix(salt >>> 0, n >>> 0);
  return [0, 1, 2].map(r => Math.floor(mix(base, r + 1) / 4294967296 * STOPS));
}
// Stops that show a named row (for the dev rig and the check script), or null.
export function stopsFor(id) {
  for (let a = 0; a < STOPS; a++) for (let b = 0; b < STOPS; b++) for (let c = 0; c < STOPS; c++) {
    const p = resultOf([a, b, c]);
    if ((p?.id ?? 'none') === id) return [a, b, c];
  }
  return null;
}

// ---- stakes and limits ---------------------------------------------------------------------------------------
export const LIMITS = { STAKE_X: [0.02, 0.05, 0.15], CAP_X: 6, SPINS: 30, COOL: 0.5, SEATS: 6, FEE_X: 0.5 };
// Round down to 1, 2 or 5 times a power of ten: a stake reads as a chip, not a sum.
export function nice(v) {
  if (!(v >= 1)) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), m = v / p;
  return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p;
}
// The three stakes for a crew whose goal reward is about `unit` dollars (the venue's ball rate times its reward
// factor: a few percent of a shift). Always three different whole-dollar chips.
// maxTop: the most the top chip may be (topChipMax). A capped top chip brings the other two down with it.
export function stakesFor(unit, maxTop = Infinity) {
  const X = LIMITS.STAKE_X, cap = Number.isFinite(maxTop) ? Math.max(5, maxTop) : Infinity;   // 1, 2, 5 is the smallest set
  const u = Math.min(Number.isFinite(unit) && unit > 0 ? unit : 0, cap / X[X.length - 1]);
  const out = X.map(k => nice(u * k));
  for (let i = 1; i < out.length; i++) if (out[i] <= out[i - 1]) out[i] = nice(out[i - 1] * 2.5);
  return out;
}
// The biggest top chip for a venue whose next promotion costs `fee`: the jackpot is never worth more than FEE_X of
// that fee, so one lucky pull cannot buy a promotion. (Chips sized from the ball rate alone ran away at the late
// venues: a $10M jackpot against a $3M fee.)
export const topChipMax = fee => (Number.isFinite(fee) && fee > 0 ? fee * LIMITS.FEE_X / PAY_BY_ID.jackpot.x : Infinity);
export const capFor = stakes => stakes[stakes.length - 1] * LIMITS.CAP_X;
// The whole crew's limit for the shift: one Rat's limit for each Rat clocked in (six at most). A Rat's own limit is
// kept by name, so this is what stops a new name or a second screen from being a new limit.
export const houseCap = (stakes, seats) => capFor(stakes) * Math.max(1, Math.min(LIMITS.SEATS, Math.floor(seats) || 1));

// Why this Rat cannot pull right now, or null. One function, so the machine's sign and the server agree.
//   f: { phase, busy, cool, near, fit (on foot, up and well), cash, stake, staked, spins, cap, house?, houseCap? }
export function spinBlock(f) {
  if (f.phase !== 'shift') return 'closed';
  if (!f.fit) return 'unfit';
  if (!f.near) return 'far';
  if (f.busy) return 'busy';
  if (f.cool) return 'cool';
  if (!(f.stake > 0)) return 'stake';
  if (f.spins >= LIMITS.SPINS || f.staked + f.stake > f.cap) return 'cap';
  if (f.houseCap != null && (f.house ?? 0) + f.stake > f.houseCap) return 'cap';
  if (!(f.cash >= f.stake)) return 'cash';
  return null;
}
export const near = (p, r = SLOTS.REACH) => !!p && Math.hypot(p.x - SLOTS.x, p.z - SLOTS.z) <= r;
// The cabinet is solid to a Rat on foot: anyone inside its footprint is moved to the nearest of its west, east and
// front edges (never north: the fence is there, and the field's own clamp would put them straight back in). A Rat who
// lands or clocks in inside it is simply stood beside it. Returns true if it moved them.
export function pushOut(p) {
  const { hx, front } = SLOTS.SOLID, x0 = SLOTS.x - hx, x1 = SLOTS.x + hx, z0 = SLOTS.z - front;
  if (!p || !(p.x > x0 && p.x < x1 && p.z > z0)) return false;
  const l = p.x - x0, r = x1 - p.x, s = p.z - z0, m = Math.min(l, r, s);
  if (m === s) p.z = z0; else if (m === l) p.x = x0; else p.x = x1;
  return true;
}

// ---- timing: the server and every screen run the same clock --------------------------------------------------
// Reel k stops at STOP[k] seconds. When the first two match, the third runs TEASE longer. SETTLE after the last
// stop the result is final and paid.
export const TIMING = { STOP: [1.0, 1.6, 2.2], TEASE: 1.4, SETTLE: 0.35, SPEED: 2.4 };   // SPEED: turns a second
export function teased(stops) { const [a, b] = symbolsAt(stops); return a === b; }
export function stopAt(stops, k) { return TIMING.STOP[k] + (k === 2 && teased(stops) ? TIMING.TEASE : 0); }
export const spinSecs = stops => stopAt(stops, 2) + TIMING.SETTLE;
// Where reel k's drum is at time t of a spin, in stops (a real number; whole when stopped). It runs at SPEED, eases
// onto its stop over the last third of a second and never runs backwards.
export function reelAt(stops, k, t, end = stopAt(stops, k)) {
  const target = stops[k];
  if (t >= end) return target;
  const left = end - t, ease = 0.35;
  const run = TIMING.SPEED * STOPS;   // stops a second
  const back = left > ease ? run * (left - ease) + run * ease / 2 : run * left * left / (2 * ease);
  return target - back;
}

// ---- the words (deadpan, and no button names: the view adds those) --------------------------------------------
export const LINES = {
  title: 'GOLF BALL SLOTS',
  sub: 'A Fairway Holdings morale initiative',
  small: 'Fairway Holdings is not responsible for outcomes.',
  pull: (btn, stake) => `${btn}  Pull the lever · ${stake}`,   // btn: Interact, and only Interact (the use button is the hand's)
  busy: name => `${name} is on the machine.`,
  cap: 'Daily limit reached. Thank you for your contribution.',
  cash: 'Insufficient funds. The machine does not offer credit.',
  lose: ['No win. Morale is its own reward.', 'No win. Your contribution is noted.', 'No win. Past results do not predict anything.', 'No win. The machine thanks you.'],
  miss: 'So close. The machine is not sorry.',
  win: (what, cash) => `${what}. ${cash}.`,
  feedBig: (name, what, cash) => `${name} hit ${what.toLowerCase()} on the slots: ${cash}.`,
  feedJackpot: (name, cash) => `JACKPOT. ${name} lined up three gold balls: ${cash}. Accounting has been notified.`,
  alertJackpot: cash => `JACKPOT · ${cash}`,
  bell: cash => `The bell stopped the reels. The slots paid ${cash}.`,
  row: (staked, paid) => `Golf Ball Slots: ${staked} in, ${paid} out.`,
};
