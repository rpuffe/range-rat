// fb4 eggs: the dragon's eggs (owner: "the dragon should drop limited time special dragon egg balls that look really
// badass and are only available for a limitedtime"). During its daily pass (dragonrules.js) the dragon drops a few
// eggs near the crew. Each is a ball of kind 'egg' (KIND_W.egg in sim.js) that every Rat collection route takes
// (pocket, a Rat's cart, the dive bag), and it is gone EGG.LIFE s after it lands. Machines leave eggs alone.
// Pure: no THREE, no DOM (test/eggs.test.mjs). The server (crew.mjs stepEggs) drops and expires them; eggs.js draws them.
import { SIM, KIND_W } from './sim.js';
import { MAP, surfaceAt, inPondArea } from './map.js';
import { inBowl } from './tiered.js';
import { DRAGON, dragonPose } from './dragonrules.js';

export const EGG = Object.freeze({
  COUNT: [3, 3, 3, 4, 5],   // eggs a pass, by Rats online (0..4): 3 solo or two, 4 for three, 5 for a full crew
  SPAN: [0.32, 0.72],       // the stretch of the pass they drop in (the dragon is over the middle of the range then)
  PULL: 0.35,               // a landing sits this share of the way from under the dragon to the crew
  JITTER: 6,                // m: each landing is nudged up to this far (seeded)
  MARGIN: 6,                // m: inside the nets
  POND_GAP: 6,              // m: clear of the pond's edge (a sunk egg would be lost to the bottom)
  CREEK_GAP: 2.5,           // m: clear of the creek (it would float off)
  BOWL_GAP: 2,              // m: clear of the Tiered bowls (they'd cup it)
  BELLY: 1.2,               // m: it lets go this far under the dragon's middle
  TOSS: 1,                  // m/s: a little upward toss as it lets go (it tumbles out)
  LIFE: 50,                 // s on the grass after it lands
  FLICKER: 10,              // s: the last stretch, it flickers faster and faster
});

// ON = 0 turns the drops off (the seam test's pre-egg fingerprints, as map.js SNAG.ON).
export const EGGS = { ON: 1 };

// How many eggs a pass drops for n Rats online.
export const eggCount = n => EGG.COUNT[Math.max(0, Math.min(4, n | 0))];

// A seeded 0..1 stream of its own (the crew's rng, and every seeded golden, is untouched).
function stream(seed) {
  let s = (seed | 0) ^ 0x2545f491;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) >>> 0;
    s = Math.imul(s ^ (s >>> 12), 0x297a2d39) >>> 0;
    return ((s ^ (s >>> 15)) >>> 0) / 4294967296;
  };
}

// Can a Rat walk up to an egg here, and will it stay? Inside the nets, on the fairway (not the pond, the creek, its
// gravel or mud), and clear of the Tiered bowls.
export function eggSpotOk(x, z, world) {
  const F = MAP.FIELD, m = EGG.MARGIN;
  if (!(x > F.xMin + m && x < F.xMax - m && z > F.zMin + m && z < F.zMax - m)) return false;
  if (inPondArea(x, z, EGG.POND_GAP)) return false;
  const g = EGG.CREEK_GAP;
  for (const [dx, dz] of [[0, 0], [g, 0], [-g, 0], [0, g], [0, -g]]) if (surfaceAt(x + dx, z + dz, world) !== 'fairway') return false;
  if (MAP.BOWLS && inBowl(x, z, MAP.BOWLS, EGG.BOWL_GAP)) return false;
  return true;
}

// Inside the nets, with room (the drop point).
const IN = { side: MAP.NETS.side - 2, back: MAP.NETS.back + 2, front: MAP.FIELD.zMax - 2 };
const over = p => Math.abs(p.x) < IN.side && p.z > IN.back && p.z < IN.front;
// The moment nearest t0 that the dragon is over the field (t0 if it is; t0 again if it never is).
function dropTime(ev, t0) {
  if (over(dragonPose(ev, t0))) return t0;
  let best = t0, bd = Infinity;
  for (let t = 0.6; t < DRAGON.PASS - 0.6; t += 0.1) if (Math.abs(t - t0) < bd && over(dragonPose(ev, t))) { bd = Math.abs(t - t0); best = t; }
  return best;
}

// The pass's drops. ev: the dragon event { x, z, y?, dir } (the crew's middle); n: Rats online; seed: an int.
// Returns [{ t, x, y, z, vx, vy, vz, tx, tz, fall }]: t s into the pass, it leaves the dragon at (x, y, z) with that
// velocity and lands at (tx, tz) after `fall` s (no drag in sim.js, so the arc is exact until the bounce).
export function eggDrops(ev, n, world, seed = 1) {
  const rnd = stream(seed), k = eggCount(n), out = [], [a, b] = EGG.SPAN;
  const cx = +ev.x || 0, cz = +ev.z || 0;
  for (let i = 0; i < k; i++) {
    const t = dropTime(ev, (a + (b - a) * (i + 0.5) / k) * DRAGON.PASS);
    const p = dragonPose(ev, t);
    // The nets catch everything (map.js), so it only lets go over the field; a pass that never crosses it (the crew deep
    // by the back net) drops them from the nearest point inside instead.
    const x = Math.max(-IN.side, Math.min(IN.side, p.x)), z = Math.max(IN.back, Math.min(IN.front, p.z)), y = p.y - EGG.BELLY;
    const jx = (rnd() * 2 - 1) * EGG.JITTER, jz = (rnd() * 2 - 1) * EGG.JITTER;
    let tx = cx, tz = cz + 4;   // the fallback: just in front of the crew's middle (a Rat is standing there)
    for (let j = 0; j < 6; j++) {
      const pull = Math.min(0.95, EGG.PULL + j * 0.12), sx = x + (cx - x) * pull + jx * (1 - j / 6), sz = z + (cz - z) * pull + jz * (1 - j / 6);
      if (eggSpotOk(sx, sz, world)) { tx = sx; tz = sz; break; }
    }
    const vy = EGG.TOSS, drop = y - SIM.BALL_R, fall = (vy + Math.sqrt(vy * vy + 2 * SIM.G * drop)) / SIM.G;
    out.push({ t: +t.toFixed(3), x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), vx: +((tx - x) / fall).toFixed(3), vy, vz: +((tz - z) / fall).toFixed(3), tx: +tx.toFixed(2), tz: +tz.toFixed(2), fall: +fall.toFixed(3) });
  }
  return out;
}

// Seconds an egg dropped now has left: the fall plus its LIFE on the grass.
export const eggLifeAtDrop = fall => +(fall + EGG.LIFE).toFixed(2);

// How an egg with `left` s to go looks: { on, shake } (on: drawn this frame; shake 0..1). In the last FLICKER s it
// blinks, faster as it goes (2 blinks a second at first, 8 at the end), and shakes harder.
export function eggLook(left) {
  if (!(left > 0)) return { on: false, shake: 0 };
  if (left > EGG.FLICKER) return { on: true, shake: 0 };
  const x = EGG.FLICKER - left, blinks = 2 * x + 3 * x * x / EGG.FLICKER;   // the blink count so far: its rate runs 2 -> 8 a second
  return { on: blinks % 1 < 0.7, shake: x / EGG.FLICKER };
}

// The side-feed lines (never the centre). Each is 8 words or fewer.
export const EGG_LINES = Object.freeze({
  drop: 'Dragon eggs! Grab them before they vanish!',
  mine: `Dragon egg! Worth ${KIND_W.egg} balls. Bank it!`,
  theirs: name => `${name} grabbed a dragon egg!`,
});
