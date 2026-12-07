// fb4 dragon: the daily dragon cameo's rules (owner: "a derpy dragon fly above us randomly like once a day. it doesnt
// need to be intrusive but we need to notice it"). No input, nothing blocks play. fb4 eggs: it growls a warning DRAGON.WARN s
// before ({ t: 'dragonwarn' }) and drops a few dragon eggs as it goes (eggrules.js).
// The server (crew.mjs stepDragon) picks the moment and pushes one { t: 'dragon' } event to every Rat; each client
// flies the same path from that event (web/js/dragon.js draws it). Pure: no THREE, no DOM (test/dragon.test.mjs).

export const DRAGON = Object.freeze({
  FROM: 25,         // s: never in a shift's first 25 s (the morning's cards and PA have the screen then)
  TILL: 0.75,       // the planned moment falls in [FROM, TILL × shift]
  ROOM: 20,         // s: a pass that would end this close to the bell is dropped for the day
  STORY_GAP: 18,    // s: a story card was dealt this recently: wait (a card is up for a few seconds)
  WARN: 5,          // s: fb4 eggs: the growl over the hills comes this long before the pass (it's committed then)
  PASS: 8.5,        // s: the fly-by itself
  ALT: 9.5,         // m: above the crew's ground (a Rat's view sits a little nose-down: higher and it leaves the frame)
  NEAR: 36,         // m: downrange of the crew at the middle of the pass
  FAR: 66,          // m: downrange at its two ends (it swings in towards the crew and back out)
  HALF: 80,         // m: either side of the crew, across the range
  LOOP: [0.56, 0.7],   // the stretch of the pass that is one lazy loop-the-loop
  LOOP_R: 3.2,      // m
  HIC: [0.32, 0.8], // the moments it hiccups a puff of smoke
});

// A seeded 0..1 of its own (the crew's rng sequence, and every seeded golden, is untouched).
function unit(key, day) {
  let h = ((key | 0) ^ Math.imul((day | 0) + 0x51, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Today's plan: the shift second it is due, and which way it crosses (+1: left to right as the crew faces downrange).
export function dragonPlan(key, day, shiftSecs) {
  const till = Math.max(DRAGON.FROM, Math.min(shiftSecs * DRAGON.TILL, shiftSecs - DRAGON.WARN - DRAGON.PASS - DRAGON.ROOM));
  return { at: DRAGON.FROM + unit(key, day) * (till - DRAGON.FROM), dir: unit(key ^ 0x5eed, day) < 0.5 ? -1 : 1, done: false };
}

// Why it can't fly right now, or null. s: { phase, paused, ending, boss, storyAgo, shiftT, shiftSecs, online }.
// paused covers a venue reveal and its arrival flyover (revealT) and the Last Bucket; ending: the Last Bucket or the
// end card; boss: a MOW-E boss fight (its warning too).
export function dragonBlock(s) {
  if (s.phase !== 'shift') return 'phase';
  if (s.paused) return 'paused';
  if (s.ending) return 'ending';
  if (s.boss) return 'boss';
  if (s.storyAgo < DRAGON.STORY_GAP) return 'story';
  if (!(s.online > 0)) return 'nobody';
  if (s.shiftT < DRAGON.FROM) return 'early';
  return null;
}

// One step of the day's plan. Returns 'fly' on the tick it goes (the caller sends the warning, and the pass WARN s later), 'skip' on the tick the
// day gives up on it (too close to the bell), else null. Once either happens, nothing more today.
export function dragonStep(plan, s) {
  if (!plan || plan.done || s.shiftT < plan.at) return null;
  if (s.shiftSecs - s.shiftT < DRAGON.WARN + DRAGON.PASS + DRAGON.ROOM) { plan.done = true; return 'skip'; }
  if (dragonBlock(s)) return null;
  plan.done = true;
  return 'fly';
}

const lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => k * k * (3 - 2 * k);

// Where it is t seconds into a pass. ev: { x, z, y, dir } (the crew's middle, its ground, the crossing side).
// Returns { x, y, z, heading, pitch, roll, live }: heading is the yaw of its nose (0 faces -z, as the crew does),
// pitch its nose-up turn through the loop; live is false outside the pass.
export function dragonPose(ev, t) {
  const u = t / DRAGON.PASS, live = u >= 0 && u <= 1, k = Math.min(1, Math.max(0, u)), dir = ev.dir < 0 ? -1 : 1;
  const across = lerp(-DRAGON.HALF, DRAGON.HALF, k) * dir;
  const down = lerp(DRAGON.FAR, DRAGON.NEAR, Math.sin(Math.PI * k));
  let x = ev.x + across, z = ev.z - down, y = (ev.y ?? 0) + DRAGON.ALT + Math.sin(k * Math.PI * 7) * 0.9, pitch = 0;
  const [l0, l1] = DRAGON.LOOP;
  if (k > l0 && k < l1) {
    const a = smooth((k - l0) / (l1 - l0)) * Math.PI * 2;
    y += DRAGON.LOOP_R * (1 - Math.cos(a));
    x += Math.sin(a) * DRAGON.LOOP_R * dir * 0.6;
    pitch = a;
  }
  // Heading: the way the path runs here (a small finite difference, so the loop's wobble doesn't spin it).
  const dk = 0.004, k2 = Math.min(1, k + dk), k1 = k2 - dk;
  const dx = (lerp(-DRAGON.HALF, DRAGON.HALF, k2) - lerp(-DRAGON.HALF, DRAGON.HALF, k1)) * dir;
  const dz = -(lerp(DRAGON.FAR, DRAGON.NEAR, Math.sin(Math.PI * k2)) - lerp(DRAGON.FAR, DRAGON.NEAR, Math.sin(Math.PI * k1)));
  const heading = Math.atan2(-dx, -dz);
  const roll = Math.sin(k * Math.PI * 3.5) * 0.25;   // the wobble
  return { x, y, z, heading, pitch, roll, live };
}

// The hiccups between two moments of a pass (seconds): how many puffs fall in (t0, t1].
export function hiccupsIn(t0, t1) {
  return DRAGON.HIC.filter(h => h * DRAGON.PASS > t0 && h * DRAGON.PASS <= t1).length;
}

// The one side-feed line (never the centre): 8 words or fewer. fb4 eggs: it comes with the warning growl, WARN s before
// the pass (it was "Wait... is that a dragon up there?" at the pass; one line, so it moved to the warning).
export const DRAGON_LINE = 'A dragon is growling somewhere over the hills...';
