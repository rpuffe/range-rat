// fb4-dizzy (owner: "after you get hit by a golf ball you should get dizzy for like 15-20 s"). Pure: no THREE, no DOM.
//
// The server owns the timer (Crew.knockDown sets p.dizzy = DIZZY.SECS on a golf-ball knockdown; it counts down only once
// the Rat is back on their feet, so the full SECS is felt standing up; the snapshot carries it, so mates see the stars).
// A new ball hit restarts it (set, never added). MOW-E also gives a shorter wobble on landing: a mattress BOING, a suit CLANG or a
// suit hit inside its window keeps you standing and clear-headed; the knife, the cart, and Gary don't make you dizzy.
//
// The client turns the seconds left into a strength k (dizzyK): 1 for the first HOLD seconds, then an eased fade to 0 at
// the end, and every effect scales with k: a mild camera sway, a weave on the walk input, a small speed cut, a wobble
// on the cart's steering. No sprint for the first NO_SPRINT seconds.
export const DIZZY = { SECS: 17, MOWER: 9, HOLD: 5, NO_SPRINT: 4, SPEED_CUT: 0.15 };

// A golf ball or MOW-E that put you on the grass.
export const dizzies = (by, downSecs) => (by === null || by === 'mower') && downSecs > 0;

// Strength 0..1 from the seconds left: full for HOLD s, then a smoothstep down to 0.
export function dizzyK(left) {
  if (!(left > 0)) return 0;
  const f = Math.min(1, left / (DIZZY.SECS - DIZZY.HOLD));
  return f * f * (3 - 2 * f);
}

export const noSprint = left => left > DIZZY.SECS - DIZZY.NO_SPRINT;
export const speedMul = k => 1 - DIZZY.SPEED_CUT * k;

// The walk weave: the stick / WASD direction swings by a slow wandering angle (radians, at most ~0.35, 20 degrees, at k = 1) and
// picks up a little sideways drift, only while you push. Writes into out { fx, fz } (no allocation).
export function weave(fx, fz, k, t, out) {
  const m = Math.hypot(fx, fz);
  if (!(k > 0) || m < 0.05) { out.fx = fx; out.fz = fz; return out; }
  const a = k * (0.25 * Math.sin(t * 1.3) + 0.1 * Math.sin(t * 3.1 + 1));
  const c = Math.cos(a), s = Math.sin(a), side = k * 0.18 * m * Math.sin(t * 2.2 + 0.5);
  out.fx = fx * c - fz * s + side; out.fz = fx * s + fz * c;
  return out;
}

// The camera sway (radians), added on top of the normal look: a gentle roll and a slight drift in yaw and pitch.
export function sway(k, t, out) {
  out.roll = k * 0.055 * Math.sin(t * 0.9);
  out.yaw = k * 0.03 * Math.sin(t * 0.7 + 2);
  out.pitch = k * 0.02 * Math.sin(t * 1.4 + 1);
  return out;
}

// The cart: a mild steering wobble (added to the -1..1 steer).
export const steerWobble = (k, t) => k * 0.22 * Math.sin(t * 1.2) + k * 0.08 * Math.sin(t * 3.3);
