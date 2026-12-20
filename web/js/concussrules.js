// Owner feedback: "when you get hit by a ball you have a 50% chance of being concussed, so you see double for a bit."
// Pure: no THREE, no DOM (test/concuss.test.mjs).
//
// The server decides (Crew.knockDown, a golf-ball knockdown only: the same hits that make you dizzy) and owns the timer,
// which counts down once the Rat is back on their feet, like the stars. The snapshot carries the seconds left as `double`.
// The draw is a hash of the crew's seed and its knockdown count, not the shared rng, so the spill and everything after
// it land exactly where they did before.
export const CONCUSS = { CHANCE: 0.5, SECS: 9, FADE: 3, SHIFT: 0.045, GHOST: 0.5 };

// 0..1, evenly spread, from two integers.
export function concussRoll(seed, n) {
  let h = (Math.imul(seed | 0, 374761393) + Math.imul(n | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const concusses = (seed, n) => concussRoll(seed, n) < CONCUSS.CHANCE;

// Strength 0..1 from the seconds left: full, then an eased fade over the last FADE seconds.
export function doubleK(left) {
  if (!(left > 0)) return 0;
  const f = Math.min(1, left / CONCUSS.FADE);
  return f * f * (3 - 2 * f);
}

// Where the second image sits, as fractions of the screen: it drifts slowly side to side and a little up and down.
// calm (Reduce Motion): it holds still. Writes into out { x, y, a } (no allocation); a is its opacity.
export function ghostAt(k, t, calm, out) {
  const sx = calm ? 1 : 0.75 + 0.25 * Math.sin(t * 1.1), sy = calm ? 0 : Math.sin(t * 0.7 + 1);
  out.x = k * CONCUSS.SHIFT * sx; out.y = k * CONCUSS.SHIFT * 0.25 * sy; out.a = k * CONCUSS.GHOST;
  return out;
}
