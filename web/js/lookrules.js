// Owner feedback "look" lane: the pure rules behind three small looks (no three, no DOM, unit-tested in test/lookrules.test.mjs).
//   1. Dusk balls: a resting ball must read against dim grass from the cart as well as on foot.
//   2. Low-tier water: unlit blue that never goes brown, whatever the light and the pond clarity.
//   3. Low-tier signs: unlit paper that dims a little at dusk, so a sign is never a black board.

const clamp01 = v => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
export const lerpHex = (a, b, t) => {
  const r = Math.round(lerp(a >> 16 & 255, b >> 16 & 255, t)), g = Math.round(lerp(a >> 8 & 255, b >> 8 & 255, t)), bl = Math.round(lerp(a & 255, b & 255, t));
  return (r << 16) | (g << 8) | bl;
};

// ---- 1. dusk balls ---------------------------------------------------------------------------------------------
// k: the sky's fraction of the day (0 opening .. 1 sunset; today.js skyK). secsLeft: seconds to the bell. The old rule
// (council round 11 8.11) lit balls only for the last 90 s; the sky starts to go gold at k 0.45 and the grass is dim
// well before that, so the lift now ramps in with the light and the last-90-s rule stays as a floor.
export const DUSK_BALL = { FROM: 90, FAR: 15, SCALE: 1.25, LIFT: 0.35, RAMP_FROM: 0.5, RAMP_TO: 0.85, CART_LIFT: 0.55, CART_SCALE: 1.7, CART_NEAR: 4 };
export function duskLevel(k, secsLeft = Infinity) {
  const byLight = smooth(DUSK_BALL.RAMP_FROM, DUSK_BALL.RAMP_TO, k ?? 0);
  return Math.max(byLight, secsLeft <= DUSK_BALL.FROM ? 1 : 0);
}
// What the ball meshes draw with at this dusk level. In the cart (the chase camera sits well back and the field slides
// past) the lift and the size go up, and the size applies to every resting ball past CART_NEAR, not just the far ones.
export function duskBall(level, inCart = false) {
  const l = clamp01(level);
  return {
    lift: l * (inCart ? DUSK_BALL.CART_LIFT : DUSK_BALL.LIFT),
    scale: 1 + l * ((inCart ? DUSK_BALL.CART_SCALE : DUSK_BALL.SCALE) - 1),
    farM: inCart ? DUSK_BALL.CART_NEAR : DUSK_BALL.FAR,
  };
}
// The emissive value is only re-set when it moves by a visible step, so the material does not churn.
export const liftStep = lift => Math.round(lift * 20) / 20;

// ---- 2. Low-tier water -----------------------------------------------------------------------------------------
export const LOW_WATER = {
  CREEK: 0x4aa8d0,                       // the creek, unlit, under the streak texture
  POND_CLEAR: 0x3bb4cc, POND_MURKY: 0x2a6f8a,   // the pond: clear teal-blue to a darker blue, never the Muni's brown
  POND_OPACITY: 0.9, CREEK_OPACITY: 0.92,
  DUSK_TINT: 0xff9a7a,                   // a little warm light on the water at sunset
};
// Surface colour for the pond on Low at this clarity (0..1) and light level (dusk level 0..1).
export function lowPondColor(clarity, dusk = 0) {
  const c = lerpHex(LOW_WATER.POND_MURKY, LOW_WATER.POND_CLEAR, clamp01(clarity ?? 1));
  return lerpHex(c, lerpHex(c, LOW_WATER.DUSK_TINT, 0.18), clamp01(dusk));
}
export const lowCreekColor = (dusk = 0) => lerpHex(LOW_WATER.CREEK, lerpHex(LOW_WATER.CREEK, LOW_WATER.DUSK_TINT, 0.18), clamp01(dusk));
// Blue must stay blue: the channel balance of any Low water colour (b is the biggest channel).
export const isBlueish = hex => (hex & 255) > (hex >> 16 & 255) && (hex & 255) >= (hex >> 8 & 255) * 0.9;

// ---- 3. Low-tier signs -----------------------------------------------------------------------------------------
// Multiplier on an unlit sign's colour: full at noon, easing to SIGN_DUSK at sunset so it sits in the evening (never black).
export const SIGN_DUSK = 0.7;
export const signLight = k => 1 - (1 - SIGN_DUSK) * smooth(0.4, 1, k ?? 0);
