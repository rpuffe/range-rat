// Owner feedback (carts lane): "the square balls a cart can't pick up ... a different color so they are clear why".
// Square balls are orange (main.js squareMesh), and when a cart's reels roll over one they can't take, a tiny world
// float says why (board.floatText: not the centre text). Pure rules here, so the house tests can pin them.
export const SQUARE_HINT = {
  COLOR: 0xff6a1a,        // the square ball's colour (the range ball is white, gold yellow, bouncy purple)
  TEXT: 'too square',     // the float over the ball
  BALL_SECS: 8,           // one float per ball per 8 s
  ANY_SECS: 2.5,          // and at most one per 2.5 s overall, so a cluster never fills the screen
  FLOAT_Y: 0.9,
};

// createSquareHint() -> check(ball, now): true when this ball, under the reels right now, should get its float.
export function createSquareHint({ ballSecs = SQUARE_HINT.BALL_SECS, anySecs = SQUARE_HINT.ANY_SECS } = {}) {
  const seen = new Map();   // ball id -> time of its last float
  let last = -Infinity;
  return function check(b, now) {
    if (!b || b.kind !== 'square' || b.hidden) return false;
    if (now - last < anySecs) return false;
    if (now - (seen.get(b.id) ?? -Infinity) < ballSecs) return false;
    if (seen.size > 200) for (const [id, t] of seen) if (now - t > ballSecs) seen.delete(id);
    seen.set(b.id, now); last = now;
    return true;
  };
}
