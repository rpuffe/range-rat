// The hand item (fb2-washer). Pure rules, no DOM, no three: the server and the client both read it.
//
// Once the crew owns the backpack pressure washer, every Rat carries it and holds ONE thing in hand:
//   knife   the default "empty hand". Faster on foot (KNIFE.SPEED), and a swing at a crewmate knocks them down exactly
//           like a golf ball does (the server calls the shared knockDown, so hard hats and the pocket spill apply).
//   washer  the spray. It sprays only while it is the hand item (same wand rules as the old station hose: RT / Ⓐ / click).
// Y cycles the hand: knife -> washer -> knife. Before the backpack there is only the old station wand and no knife.
export const HANDS = ['knife', 'washer'];
export const KNIFE = {
  SPEED: 1.17,        // x walking and sprinting speed with the knife out (CS:GO's knife is ~ +15-20 %)
  CD: 0.6,            // s between swings (server clock)
  REACH: 2.0,         // m from the swinger's centre to the target's centre
  ARC_COS: 0.2,       // the target must be inside ~78 degrees either side of where the swinger faces
  ANIM: 0.28,         // s of swing animation
};
// The next hand when Y is pressed (pack: does the crew own the backpack washer?).
export const nextHand = (hand, pack) => !pack ? 'knife' : hand === 'knife' ? 'washer' : 'knife';
export const cleanHand = (hand, pack) => pack && hand === 'washer' ? 'washer' : 'knife';
// Is the knife out (and so the run bonus on)? Without the backpack there is no hand item at all.
export const knifeOut = (hand, pack) => !!pack && cleanHand(hand, pack) === 'knife';
export const handSpeedMul = (hand, pack) => knifeOut(hand, pack) ? KNIFE.SPEED : 1;
// Can a swing from `a` ({x,z,yaw}) connect with `b` ({x,z})? yaw is the Rats' yaw: forward is (-sin yaw, -cos yaw).
export function knifeReaches(a, b, { reach = KNIFE.REACH, arcCos = KNIFE.ARC_COS } = {}) {
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
  if (d > reach) return false;
  if (d < 0.3) return true;
  return (-Math.sin(a.yaw) * dx - Math.cos(a.yaw) * dz) / d >= arcCos;
}
// The nearest swingable Rat in `others` ([{id,x,z,...}] already filtered for who may be hit), or null.
export function knifeVictim(a, others) {
  let best = null, bd = Infinity;
  for (const o of others) { if (!knifeReaches(a, o)) continue; const d = Math.hypot(o.x - a.x, o.z - a.z); if (d < bd) { bd = d; best = o; } }
  return best;
}
// The lines (each <= 8 words). `btn` is the hand glyph ('Ⓨ' on a pad, 'Q' on the keyboard).
export const HAND_LINES = {
  pack: 'Corporate sent a backpack pressure washer.',
  tip: btn => `${btn}: knife or washer`,
  knife: 'Knife out. Faster on foot.',
  washer: 'Washer out. Hold to spray.',
  swing: btn => `${btn}: swing the knife`,
};
