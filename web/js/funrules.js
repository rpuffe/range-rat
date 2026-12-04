// Wave 3, the fun lane (design/fb3-fun.md): small "feel" wins. Pure: no THREE, no DOM, no audio. fun.js draws and plays
// what these rules decide; test/fun.test.mjs pins them.
//
//   buy      a purchase rings the till: yours rings loud, a mate's softer, and a top tier adds a flourish.
//   speed    shoes you can feel: sprinting widens the view a little more for every shoe tier; a cart's TURBO widens it too.
//   hop      the jump lands with a thud and a small dip of the eye.
//   haul     a big bank at the return (a full picker, a cart's hopper) throws a fountain of gold coins over it.
//   goal     a finished goal card pops confetti in front of every Rat.
//   gear     the carrying gear sounds like itself: the retriever tube clicks, the range bucket plunks; from ×5 the
//            sweep's climbing blip (sweep.js) takes over. Bare hands and the push picker stay as they were.
//   squeak   the range-issue loafers squeak when you stop after a walk (the shop has always said "They squeak.").

export const FUN = Object.freeze({
  FOV: Object.freeze({
    SPRINT: 4,        // degrees wider while sprinting in loafers
    PER_SHOE: 1.5,    // + this per shoe tier (carbon spikes, tier 3: 8.5 degrees)
    TURBO: 7,         // degrees wider in a cart on TURBO (a cart ping's prize)
    IN: 7,            // 1/s easing towards a wider view
    OUT: 3.5,         // 1/s easing back
    EPS: 0.02,        // degrees: below this change the projection is not rebuilt
  }),
  HOP: Object.freeze({ DIP: 0.08, SECS: 0.22 }),   // m the eye dips on landing, over this long
  HAUL: Object.freeze({
    MIN: 40,          // balls in one bank before the coins fly (a full push picker is 60, a cart 150+)
    BASE: 18,         // coins at MIN
    PER_DOUBLE: 14,   // + this per doubling of the haul
    MAX: 72,          // the pool's size
    LOW: 0.5,         // Low graphics: half the coins
    GAP: 1.5,         // s between two fountains (a cart's hopper and a mate's picker in the same second make one)
  }),
  GOAL: Object.freeze({ N: 110, LOW_N: 45 }),   // confetti points for a finished goal
  GEAR: Object.freeze({ GAP: 0.06 }),           // s: at most one gear sound in this long (the picker scoops 4 a frame)
  SQUEAK: Object.freeze({ WALK: 0.9, GAP: 2.2 }), // s of walking before a stop squeaks; s between two squeaks
});

// The view's extra width in degrees, before easing. reduceMotion turns the effect off.
export function fovKick({ sprinting = false, moving = false, shoes = 0, driving = false, turbo = false, reduceMotion = false } = {}) {
  if (reduceMotion) return 0;
  if (driving) return turbo ? FUN.FOV.TURBO : 0;
  if (!sprinting || !moving) return 0;
  const tier = Math.max(0, Math.min(3, Math.floor(Number(shoes) || 0)));
  return FUN.FOV.SPRINT + FUN.FOV.PER_SHOE * tier;
}
// One easing step from `cur` towards `goal` (faster out than back).
export function easeFov(cur, goal, dt) {
  const rate = goal > cur ? FUN.FOV.IN : FUN.FOV.OUT;
  const next = cur + (goal - cur) * (1 - Math.exp(-rate * Math.max(0, dt)));
  return Math.abs(goal - next) < 1e-3 ? goal : next;
}

// The eye's dip t seconds after a landing (0 before and after): down fast, back up eased.
export function hopDip(t) {
  if (!(t >= 0) || t >= FUN.HOP.SECS) return 0;
  const k = t / FUN.HOP.SECS;
  return FUN.HOP.DIP * Math.sin(Math.PI * k) * (1 - k * 0.5);
}

// How many coins a bank throws (0: none). Helpers, machines, MOW-E, the night crew and drones don't count: only a Rat's
// own bank or a cart's hopper (kind null or 'cart').
export function haulCoins(n, kind = null, low = false) {
  if (kind != null && kind !== 'cart') return 0;
  const k = Math.floor(Number(n) || 0);
  if (k < FUN.HAUL.MIN) return 0;
  const c = Math.min(FUN.HAUL.MAX, Math.round(FUN.HAUL.BASE + FUN.HAUL.PER_DOUBLE * Math.log2(k / FUN.HAUL.MIN)));
  return low ? Math.max(1, Math.round(c * FUN.HAUL.LOW)) : c;
}

// The till's notes for a purchase: [Hz, start s, length s] and a volume. Yours is the full ring and a step up the scale
// for every tier you have reached; the row's top tier adds a flourish. A mate's buy is one quiet ching.
export function buyChime({ level = 1, top = false, mine = true } = {}) {
  if (!mine) return { vol: 0.05, notes: [[1568, 0, 0.12], [2093, 0.06, 0.18]] };
  const lv = Math.max(1, Math.min(8, Math.floor(Number(level) || 1)));
  const lift = Math.pow(2, (lv - 1) * 2 / 12);   // a whole tone up per tier
  const notes = [[1175 * lift, 0, 0.08], [1568 * lift, 0.07, 0.1], [2349 * lift, 0.14, 0.32]];
  if (top) notes.push([1568 * lift, 0.3, 0.12], [2093 * lift, 0.38, 0.12], [3136 * lift, 0.46, 0.4]);
  return { vol: 0.12, notes };
}

// The carrying gear's own pickup sound: 'click' (retriever tubes), 'plunk' (range buckets) or null. Only below the
// sweep's blip (sfx.js SWEEP_SOUND.FROM, passed in) so the two never play together.
export function gearSound(gearTier, sweepN, blipFrom = 5) {
  if (sweepN >= blipFrom) return null;
  const g = Math.floor(Number(gearTier) || 0);
  return g === 1 ? 'click' : g === 2 ? 'plunk' : null;
}

// The loafers' squeak: a state { walk, last } stepped once a frame. Returns true on the frame a walk of at least
// SQUEAK.WALK s stops, in loafers (shoes 0), at most once every SQUEAK.GAP s.
export function stepSqueak(st, moving, shoes, now, dt) {
  if (moving) { st.walk = (st.walk ?? 0) + Math.max(0, dt); return false; }
  const walked = st.walk ?? 0;
  st.walk = 0;
  if ((Number(shoes) || 0) > 0 || walked < FUN.SQUEAK.WALK) return false;
  if (st.last != null && now - st.last < FUN.SQUEAK.GAP) return false;
  st.last = now;
  return true;
}

// A small rate gate: true at most once every `gap` seconds.
export function gate(st, now, gap) {
  if (st.t != null && now - st.t < gap) return false;
  st.t = now;
  return true;
}
