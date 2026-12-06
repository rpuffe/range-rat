// The Last Bucket's giant balls (owner wave 4, design/fb4-finale.md). The owner: "clear all the existing balls, then have
// one final ball for each person playing. They should be extra big, they fall from the sky slow, they hit the ground and
// make the screen shake like an earth quake. then each player picks up one ball each, and brings it home."
//
// Pure: no THREE, no DOM (test/giant.test.mjs). The server (crew.mjs) owns the truth; the client draws it.
//   - One giant ball per Rat online when the Last Bucket starts (1..MAX). Ball No. 1 (the founder's, gold) is No. 1;
//     the others are No. 2..4, plain white giants. All of them are kind 'one' on the field, so every collector that
//     skips Ball No. 1 (carts, drones, teenagers, MOW-E) skips them too.
//   - They fall slowly (a terminal speed, FALL_V) from DROP_Y, one after another (STAGGER s apart), and stop dead.
//   - A Rat carries one at a time (p.one = its number), walking at CARRY of their speed. Reaching the return puts it
//     home (lb.home, its numbers). Anyone may carry anyone's ball: a Rat who leaves drops theirs where they stood.
//   - When every ball is home, the huddle opens (everyone holds Use, as before) and the bank plays.
import { SIM } from './sim.js';

export const GIANT = Object.freeze({
  MAX: 4,            // one per Rat, 1-4 (the game's crew sizes)
  R: 0.24,           // drawn radius, m: 4× a range ball (SIM.BALL_R 0.06)
  DROP_Y: 55,        // m: where each starts its fall
  FALL_V: 5.5,       // m/s: the slow, heavy fall (a terminal speed; ~10 s from DROP_Y)
  STAGGER: 1.4,      // s between landings, so each THUD is its own
  CLEAR_SECS: 2.6,   // s from the clear (the old balls lift away) to the first giant starting down
  CARRY: 0.7,        // walking speed while carrying one: heavy, a bit slower
  HOME_R: 2.4,       // m: the home balls sit in an arc this far from the return, on its field side
});

// Where they land: a fan in front of the mats, short of the creek and clear of the pond and the flags. Ball No. 1 lands
// furthest out, in the middle; the jitter (rng) moves each a few metres so no two Last Buckets look the same.
export const DROP_SPOTS = Object.freeze([
  { x: 4, z: -44 }, { x: -14, z: -30 }, { x: 22, z: -34 }, { x: 38, z: -22 },
]);
export const giantCount = online => Math.max(1, Math.min(GIANT.MAX, Math.floor(Number(online) || 0)));

// The n drops: [{ no, x, z, y, delay }]. y is the start height: each later ball starts higher, so at one terminal speed
// they land STAGGER s apart, Ball No. 1 first.
export function giantDrops(n, rng = Math.random) {
  const out = [];
  for (let i = 0; i < giantCount(n); i++) {
    const s = DROP_SPOTS[i];
    out.push({ no: i + 1, x: s.x + (rng() - 0.5) * 6, z: s.z + (rng() - 0.5) * 6, y: GIANT.DROP_Y + i * GIANT.STAGGER * GIANT.FALL_V });
  }
  return out;
}
// Seconds from the drop to the landing (the client's dust and shake follow the server's 'rest').
export const fallSecs = y => Math.max(0, y - SIM.BALL_R) / GIANT.FALL_V;

// The slow fall, one physics step: gravity, capped at the terminal speed. sim.js stepOnce calls it for a ball with
// `slow` set (its terminal speed, m/s).
export const slowVy = (vy, slow) => Math.max(vy, -Math.abs(slow));

// The walking speed factor for a Rat carrying a giant (p.one / me.one: its number, 0 or false when empty-handed).
export const carryMul = one => (one ? GIANT.CARRY : 1);

// The numbers still to bring home: those not home. need: the count; home: the numbers home.
export const missingNos = (need, home = []) => Array.from({ length: Math.max(0, need | 0) }, (_, i) => i + 1).filter(n => !home.includes(n));
// Every ball home (the huddle may open)?
export const allHome = lb => !!lb && (lb.need ?? 1) > 0 && (lb.home?.length ?? 0) >= (lb.need ?? 1);

// The balls to send again: numbers that are neither home, on the field nor in anyone's hands (a ball lost to a bug or
// a disconnect the server never saw). field / carried: arrays of numbers.
export const lostNos = (lb, field = [], carried = []) => missingNos(lb?.need ?? 1, lb?.home ?? []).filter(n => !field.includes(n) && !carried.includes(n));

// Where home ball `no` sits (x, z): an arc on the return's field side (the washer and the basket fill its other
// sides), Ball No. 1 in the middle facing the range, the others either side of it.
export const HOME_ARC = Object.freeze([0, -0.7, 0.7, 1.4]);   // radians off straight out to the field, by number
export function homeSpot(no, stand = SIM.STAND, r = GIANT.HOME_R) {
  const a = -Math.PI / 2 + (HOME_ARC[no - 1] ?? 0);
  return { x: stand.x + Math.cos(a) * r, z: stand.z + Math.sin(a) * r };
}

// The phase from the balls: every ball home: 'huddle'; someone carrying one: 'carried'; else 'down'.
export const giantPhase = (lb, carriers) => (allHome(lb) ? 'huddle' : carriers > 0 ? 'carried' : 'down');

// The banner's carry line (≤ 8 words): "BALLS HOME · 2/4 · GRAB ONE" (empty-handed, one is still out there), "CARRY IT
// HOME · 2/4" (you have one), "BALLS HOME · 2/4" otherwise. Solo with only Ball No. 1: the old line.
export function giantLine(lb, me = {}, fieldLeft = 0) {
  const need = lb?.need ?? 1, home = lb?.home?.length ?? 0;
  if (need <= 1) return me.one ? 'BALL NO. 1 → THE RETURN' : null;
  const n = `<b>${home}/${need}</b>`;
  if (me.one) return `${me.one === 1 ? 'BALL NO. 1' : 'BALL NO. ' + me.one} → THE RETURN · ${n}`;
  return fieldLeft > 0 ? `BALLS HOME · ${n} · GRAB ONE` : `BALLS HOME · ${n}`;
}
