// The Rat Shack's two games. Pure (test/shack.test.mjs). Both are for fun: a best is kept per Rat, nothing is paid.
//
// Darts, with golf balls: you throw where you look. Your hand sways (sway), so the ball lands a little off; three balls
// a round. The board's rings are painted in shack/signs.js at the same radii (fractions of the board's radius).
export const DARTS = Object.freeze({ BALLS: 3, SWAY: 0.085, FLIGHT: 0.32, RINGS: Object.freeze([[0.09, 50], [0.4, 25], [0.58, 10], [0.76, 5], [0.94, 1]]) });
export const dartScore = rNorm => { for (const [r, pts] of DARTS.RINGS) if (rNorm <= r) return pts; return 0; };
// The hand's sway at time t (m on the wall): two slow sines each way. calm (Reduce Motion): a third of it.
export const sway = (t, calm = false) => { const k = DARTS.SWAY * (calm ? 0.35 : 1); return { x: k * (Math.sin(t * 2.3) + 0.5 * Math.sin(t * 5.1 + 1)), y: k * (Math.sin(t * 1.9 + 2) + 0.5 * Math.cos(t * 4.3)) }; };
// Where a throw lands: the eye (ex, ey, ez), looking along yaw and pitch, meets the wall at z = wallZ. null: facing away.
export function throwAt(eye, yaw, pitch, wallZ) {
  const cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp;
  if (dz > -0.2) return null;
  const k = (wallZ - eye.z) / dz;
  return { x: eye.x + dx * k, y: eye.y + dy * k };
}

// Putting: a power needle swings back and forth (puttPower); press to putt. The ball rolls power × REACH metres along
// the green and drops if it reaches the cup slowly enough (it would have stopped within DROP past it).
export const PUTT = Object.freeze({ REACH: 5.2, DROP: 0.5, SWING: 1.15, ROLL: 1.6 });
export const puttPower = (t, calm = false) => { const u = (t / (PUTT.SWING * (calm ? 1.8 : 1))) % 2; return u < 1 ? u : 2 - u; };   // a triangle wave, 0..1..0
// tee, cup, lip: metres along the green. -> { sunk, stop (where it ends), secs }
export function puttResult(power, tee, cup, lip) {
  const want = tee + Math.max(0, Math.min(1, power)) * PUTT.REACH, over = want - cup;
  const sunk = over >= -0.03 && over <= PUTT.DROP;
  const stop = sunk ? cup : Math.min(want, lip - 0.03);
  return { sunk, stop, secs: 0.5 + PUTT.ROLL * Math.min(1, Math.abs(stop - tee) / 3) };
}
// How far along its roll the ball is at fraction u of its time (it slows to a stop).
export const rollEase = u => 1 - (1 - Math.min(1, Math.max(0, u))) ** 2;
