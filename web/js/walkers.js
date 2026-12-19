// Other people between snapshots. The server sends where everyone is ten times a second. Easing toward the newest
// spot makes a walker lunge after each one and slow before the next: a stutter, and a plain one in a headset. So
// each walker is drawn a snapshot behind, crossing from where they were drawn to the new spot in the time the
// snapshots are arriving at. Pure: no THREE, no DOM (test/walkers.test.mjs).
export const WALK = { SPAN: 100, MIN: 60, MAX: 250, JUMP: 6, AHEAD: 1.25 };

// A snapshot says o is at (x, z). o: { to: {x, z}, from?, at?, span? }; now in ms.
export function walkTo(o, x, z, now) {
  const first = !o.from, gap = first ? WALK.SPAN : now - o.at;
  const drawn = first ? { x, z } : walkAt(o, now, {});
  o.span = Math.min(WALK.MAX, Math.max(WALK.MIN, (o.span ?? WALK.SPAN) * 0.8 + gap * 0.2));   // the pace they arrive at, smoothed
  const far = Math.hypot(x - drawn.x, z - drawn.z) > WALK.JUMP;   // a respawn, a ride in a cart: be there, do not slide
  o.from = far ? { x, z } : { x: drawn.x, z: drawn.z };
  o.to ??= {}; o.to.x = x; o.to.z = z; o.at = now;
}
// Where to draw o now. A late snapshot lets it run on a little past the spot, at the same pace, then it waits.
export function walkAt(o, now, out) {
  if (!o.from) { out.x = o.to.x; out.z = o.to.z; return out; }
  const u = Math.min(WALK.AHEAD, Math.max(0, (now - o.at) / o.span));
  out.x = o.from.x + (o.to.x - o.from.x) * u; out.z = o.from.z + (o.to.z - o.from.z) * u;
  return out;
}
