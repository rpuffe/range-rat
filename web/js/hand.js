// The hand slot (fb4-tools). Pure rules, no DOM, no three: the server and the client both read it.
//
// The owner (wave 4): "make it three separate things: pressure washer, ball collection, or empty hand / knife."
// Every Rat holds ONE of these, and Y / Q cycles them:
//   gear    ball collection: your pockets, the retriever tube, the bucket or the push picker (the crew's gear row).
//           The default, and the only slot that picks balls up.
//   washer  the pressure washer. Once the crew owns the backpack it is always in the cycle; before that only beside the
//           wand station by the cart bay (the old hosed wand, which drops when you walk past the hose).
//   hands   empty hands. With the crew's Knife upgrade (up.knife) the knife is in them: faster on foot (KNIFE.SPEED), and
//           a swing at a crewmate knocks them down exactly like a golf ball does (the server calls the shared knockDown).
//           Without the knife they are just empty: normal speed, and no picking up.
export const HANDS = ['gear', 'washer', 'hands'];
export const KNIFE = {
  SPEED: 1.17,        // x walking and sprinting speed with the knife out (CS:GO's knife is ~ +15-20 %)
  CD: 0.6,            // s between swings (server clock)
  REACH: 2.0,         // m from the swinger's centre to the target's centre
  ARC_COS: 0.2,       // the target must be inside ~78 degrees either side of where the swinger faces
  ANIM: 0.28,         // s of swing animation
};
// Any value from a save or a packet becomes a real slot; the old 'knife' value (waves 2-3) was the empty hand.
export const cleanHand = hand => hand === 'washer' ? 'washer' : hand === 'hands' || hand === 'knife' ? 'hands' : 'gear';
// The slot after a Y press. pack: the crew owns the backpack, so Y cycles gear -> washer -> hands -> gear. Before it,
// Y cycles gear <-> hands, except at the wand station (station: within WASH.GRAB of it), where Y grabs the hosed wand,
// and with the wand out, where Y puts it back (to collecting, as the wand's old "put it back" did).
export function nextHand(hand, { pack = false, station = false } = {}) {
  const h = cleanHand(hand);
  if (!pack) return h === 'washer' ? 'gear' : station ? 'washer' : h === 'gear' ? 'hands' : 'gear';
  return HANDS[(HANDS.indexOf(h) + 1) % HANDS.length];
}
export const canCollect = hand => cleanHand(hand) === 'gear';
// Is the knife out (and so the run bonus on)? knife: does the crew own the Knife upgrade?
export const knifeOut = (hand, knife) => !!knife && cleanHand(hand) === 'hands';
export const handSpeedMul = (hand, knife) => knifeOut(hand, knife) ? KNIFE.SPEED : 1;
// What a Rat visibly holds, for the first-person view and a crewmate's rig: 'gear' | 'wand' | 'knife' | 'none'.
export const handShows = (hand, knife) => { const h = cleanHand(hand); return h === 'gear' ? 'gear' : h === 'washer' ? 'wand' : knife ? 'knife' : 'none'; };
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
// The collecting slot's line, by the crew's gear tier (sim.js SHOP 'gear').
const GEAR_LINES = ['Bare hands: picking up.', 'Retriever tube out.', 'Range bucket out.', 'Push picker out.'];
// The short line (<= 8 words) when your slot changes. gear: the crew's gear tier; knife: the crew owns the knife.
export function handLine(hand, { gear = 0, knife = false } = {}) {
  const h = cleanHand(hand);
  if (h === 'gear') return GEAR_LINES[Math.max(0, Math.min(3, gear | 0))];
  if (h === 'washer') return 'Pressure washer out.';
  return knife ? 'Karambit out. You run faster.' : 'Empty hands. No picking up.';
}
export const HAND_LINES = {
  pack: 'Corporate sent a backpack pressure washer.',
};
