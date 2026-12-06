// The hand slot (fb4-tools). Pure rules, no DOM, no three: the server and the client both read it.
//
// The owner (wave 4): "make it three separate things: pressure washer, ball collection, or empty hand / knife."
// Every Rat holds ONE of these. Y / Q (and the mouse wheel) swaps collection <-> the washer; R3 / V pulls the knife out
// and puts it away (fb4 answers, Call of Duty style); 1 / 2 / 3 pick one (fb4 controls):
//   gear    ball collection: your pockets, the retriever tube, the bucket or the push picker (the crew's gear row).
//           The default, and the only slot that picks balls up.
//   washer  the pressure washer. Once the crew owns the backpack it is always in the cycle; before that only beside the
//           wand station by the cart bay, taken and put back with Interact (the hosed wand drops past the hose).
//   hands   the knife: the slot exists once the crew owns knives (up.knife: 1 the standard knife, 2 the karambit,
//           fb4-knife2). Faster on foot (KNIFE.SPEEDS, by tier), and
//           a swing at a crewmate knocks them down exactly like a golf ball does (the server calls the shared knockDown).
//           No picking up. (An old save holding empty hands without the knife goes back to collecting.)
export const HANDS = ['gear', 'washer', 'hands'];
export const KNIFE = {
  SPEEDS: [1, 1.17, 1.22],   // x walking and sprinting speed with the knife out, by tier: none, standard, karambit (fb4-knife2)
  CD: 0.6,            // s between swings (server clock)
  REACH: 2.0,         // m from the swinger's centre to the target's centre
  ARC_COS: 0.2,       // the target must be inside ~78 degrees either side of where the swinger faces
  ANIM: 0.28,         // s of swing animation
};
// Any value from a save or a packet becomes a real slot; the old 'knife' value (waves 2-3) was the empty hand.
export const cleanHand = hand => hand === 'washer' ? 'washer' : hand === 'hands' || hand === 'knife' ? 'hands' : 'gear';
// fb4 controls (owner: "the number keys also be the selection too, like cs go. or the scroll wheel"): a slot is there
// only once the crew owns it. Collection always; the washer with the backpack (pack); empty hands with a knife
// (knife). Before the backpack the hosed wand is taken and put back at its station with Ⓧ / E, not on this cycle.
export const handSlots = ({ pack = false, knife = false } = {}) => HANDS.filter(h => h === 'gear' || (h === 'washer' && pack) || (h === 'hands' && knife));
// The slot after a Y / Q press (dir 1) or a wheel step (dir 1 or -1). fb4 answers (owner): Y, Q and the wheel swap only
// collection <-> the washer (two slots: every switch is one press); the knife has its own button (knifeToggle). From the
// knife, or any slot outside the cycle (the hosed wand, an old save's empty hands), they go back to collecting.
export const cycleSlots = o => handSlots(o).filter(h => h !== 'hands');
export function nextHand(hand, { pack = false, knife = false, dir = 1 } = {}) {
  const h = cleanHand(hand), slots = cycleSlots({ pack, knife }), i = slots.indexOf(h);
  if (i < 0) return 'gear';
  return slots[(i + (dir < 0 ? -1 : 1) + slots.length) % slots.length];
}
// fb4 answers: R3 (pad) / V (keys). With the knife away it comes out; out, it goes away to the slot it came from
// (`from`: the slot held when it came out; the washer only while the crew has the backpack, else collecting).
// null: the crew owns no knife (the button does nothing and nothing prompts it).
export function knifeToggle(hand, from, { pack = false, knife = false } = {}) {
  if (!knife) return null;
  if (cleanHand(hand) !== 'hands') return 'hands';
  return cleanHand(from) === 'washer' && pack ? 'washer' : 'gear';
}
// The number keys: 1 collection, 2 the washer, 3 the knife. null: not owned (the key does nothing).
export const slotKey = (n, o) => { const h = HANDS[n - 1]; return h && handSlots(o).includes(h) ? h : null; };
export const canCollect = hand => cleanHand(hand) === 'gear';
// fb4-knife2: the crew's knife tier (perks.knife, up.knife): 0 none, 1 the standard knife, 2 the karambit. `true` (an
// "owns a knife" flag) is the standard one.
export const knifeTier = knife => knife === true ? 1 : Math.max(0, Math.min(2, Math.floor(Number(knife) || 0)));
export const knifeName = knife => (knifeTier(knife) >= 2 ? 'karambit' : 'knife');
// Is the knife out (and so the run bonus on)? knife: the crew's knife tier.
export const knifeOut = (hand, knife) => knifeTier(knife) > 0 && cleanHand(hand) === 'hands';
export const handSpeedMul = (hand, knife) => knifeOut(hand, knife) ? KNIFE.SPEEDS[knifeTier(knife)] : 1;
// What a Rat visibly holds, for the first-person view and a crewmate's rig: 'gear' | 'wand' | 'knife' | 'karambit' | 'none'.
export const handShows = (hand, knife) => { const h = cleanHand(hand); return h === 'gear' ? 'gear' : h === 'washer' ? 'wand' : knifeTier(knife) ? knifeName(knife) : 'none'; };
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
// The short line (<= 8 words) when your slot changes. gear: the crew's gear tier; knife: the crew's knife tier.
export function handLine(hand, { gear = 0, knife = false } = {}) {
  const h = cleanHand(hand);
  if (h === 'gear') return GEAR_LINES[Math.max(0, Math.min(3, gear | 0))];
  if (h === 'washer') return 'Pressure washer out.';
  const k = knifeTier(knife);
  return k >= 2 ? 'Karambit out. You run even faster.' : k ? 'Knife out. You run faster.' : 'Empty hands. No picking up.';
}
export const HAND_LINES = {
  pack: 'Corporate sent a backpack pressure washer.',
  carry: 'Both paws on the ball.',   // fb4-qa: Y / Q while carrying a giant (the slot stays on collection)
};
