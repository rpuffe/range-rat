// Range Rat: Gary's Grotto (fb2-dive). A cave off the east side of the pond: swim in at the mouth, along a short tunnel, into a
// chamber with glowing crystals, an air pocket at the top of the dome, a stash of lost balls that is restocked every shift and
// a chest that pays the whole crew once a shift. Pure rules: no THREE, no DOM. The server (crew.mjs) decides who is in the cave
// and what lies in it; the client (cavebuild.js) draws it from the same numbers; main.js eases the eye with buoyStep.
//
// Deliberately imports only dive.js (which imports nothing), so it is safe to load from anywhere.
import { PD_POND, POND_DEEP } from './dive.js';

const TAU = Math.PI * 2;
const clamp01 = x => Math.max(0, Math.min(1, x));

export const CAVE = {
  FLOOR: POND_DEEP.SHELF,              // the cave floor is the pond shelf: the tunnel runs on from the pond bed
  TUNNEL: { x0: PD_POND.x + PD_POND.r * Math.cos(Math.PI / 12), x1: 2.4, z: PD_POND.z, hw: PD_POND.r * Math.sin(Math.PI / 12) },   // from the mouth (the wall's 30 degree gap, 4.1 m wide) out to the chamber
  CHAMBER: { x: 7, z: -77, rx: 6.0, rz: 4.8 },   // the room: a lumpy ellipse (see chamberR)
  CEIL: -1.25,                          // the tunnel's roof, and the chamber's rim
  DOME: 0.85,                           // the chamber's roof rises this much over its middle: the air pocket
  EYE_UNDER_CEIL: 0.34,                 // the eye floats this far under the roof (or the surface)
  SURFACE_EYE: -0.12,                   // the eye floating in the open pond
  MOUTH_HALF_SEGS: 2,                   // the wall gap is 4 of its 48 segments (30 degrees) wide, centred on east
  CHEST: { x: 11.6, z: -77 },
  CHEST_REACH: 2.2,
  PHOTO: { x: 12.6, z: -77 },           // the framed photograph on the back wall behind the chest
  STASH_BASE: 5, STASH_PER_RAT: 2, STASH_MAX: 14,
  FOG_FAR: 7.5,                         // the cave is darker and shorter-sighted than the pond (9)
  FOG_COLOR: 0x0b2230,
};

// The chamber's lumpy outline: the ellipse's radius scale at angle a (0.88..1.1).
// The pond wall's cylinder arc that is NOT the mouth (three's CylinderGeometry thetaStart / thetaLength; theta 90 degrees is east).
export const WALL_ARC = { start: Math.PI * 105 / 180, length: Math.PI * 330 / 180 };

export const chamberR = a => 1 + 0.07 * Math.sin(3 * a + 0.6) + 0.04 * Math.sin(5 * a + 2.1);

// 0 at the chamber's middle, 1 on its (lumpy) rim, more outside.
export function chamberNorm(x, z) {
  const c = CAVE.CHAMBER, dx = (x - c.x) / c.rx, dz = (z - c.z) / c.rz;
  return Math.hypot(dx, dz) / chamberR(Math.atan2(dz, dx));
}
export const inChamber = (x, z) => chamberNorm(x, z) < 1;
export function inTunnel(x, z) {
  const t = CAVE.TUNNEL;
  return x >= t.x0 && x <= t.x1 && Math.abs(z - t.z) <= t.hw;   // runs a little into the chamber so there is no seam
}
// Is this spot in the cave's rock-walled water (tunnel or chamber)? Includes the bit inside the pond wall.
export const inCave = (x, z) => inChamber(x, z) || inTunnel(x, z);
// ...and outside the pond circle: the part where the pond rules (inPond) no longer say you are wet.
export const inCaveOnly = (x, z) => inCave(x, z) && Math.hypot(x - PD_POND.x, z - PD_POND.z) >= PD_POND.r;

// A diver is "wet" in the cave only if they came in underwater: a Rat on the grass above is just standing on the grass.
export const caveWet = (p, inPondNow) => inPondNow || (!!p.diving && inCaveOnly(p.x, p.z));

// The roof over (x, z): the tunnel's, rising into a dome over the chamber. (Rock overhead; the pond has the surface instead.)
export function ceilingAt(x, z) {
  const n = chamberNorm(x, z);
  if (n >= 1) return CAVE.CEIL;
  return CAVE.CEIL + CAVE.DOME * (1 - n * n);
}
// The diver's eye height at the floor and at the top (the surface in the pond, under the roof in the cave).
export const floorEye = (x, z, pondEyeY) => (inCaveOnly(x, z) ? CAVE.FLOOR + 0.75 : pondEyeY(x, z));
export const topEye = (x, z) => (inCaveOnly(x, z) ? ceilingAt(x, z) - CAVE.EYE_UNDER_CEIL : CAVE.SURFACE_EYE);

// ---- buoyancy: hold Ⓐ to float up, let go and you sink -------------------------------------------------------
// s = { y, vy } (the eye's height and speed). Rises with an ease (a satisfying lift, not a snap), sinks the way the descent always
// did (about 1.6 per second of height, never slower than 0.5 m/s). Returns true while "afloat" (at the top: a breath).
export const BUOY = { RISE: 2.4, RISE_EASE: 3.2, SINK_EASE: 2.2, SINK_MIN: 0.5, SINK_K: 1.6, SINK_MAX: 3, AFLOAT_AT: 0.12 };
export function buoyStep(s, held, dt, floor, top) {
  if (held) s.vy += (BUOY.RISE - s.vy) * Math.min(1, dt * BUOY.RISE_EASE);
  else {
    const sink = Math.min(BUOY.SINK_MAX, Math.max(BUOY.SINK_MIN, (s.y - floor) * BUOY.SINK_K));
    s.vy += (-sink - s.vy) * Math.min(1, dt * BUOY.SINK_EASE);
  }
  s.y += s.vy * dt;
  if (s.y > top) {   // the surface or the roof stops a rising eye; a roof that drops under you (the tunnel) eases it down
    if (s.vy > 0 && s.y - top < 0.08) { s.y = top; s.vy = 0; } else s.y += (top - s.y) * Math.min(1, dt * 10);
  }
  if (s.y <= floor) { s.y = floor; if (s.vy < 0) s.vy = 0; }
  return s.y >= top - BUOY.AFLOAT_AT;
}

// ---- the stash and the chest ----------------------------------------------------------------------------------
export const stashSize = rats => Math.min(CAVE.STASH_MAX, CAVE.STASH_BASE + CAVE.STASH_PER_RAT * Math.max(1, Math.min(4, rats | 0 || 1)));
// Where a ball rests: n spots in the chamber (a few in the tunnel), none on top of the chest, from an rng() in 0..1. Always n spots.
export function stashSpots(rng, n) {
  const out = [], c = CAVE.CHAMBER;
  for (let guard = 0; out.length < n && guard < 400; guard++) {
    const tun = out.length % 5 === 4;   // every fifth is on the way in
    let x, z;
    if (tun) { x = -2.2 + rng() * 2.6; z = CAVE.TUNNEL.z + (rng() - 0.5) * 2 * (CAVE.TUNNEL.hw - 0.5); }
    else { const a = rng() * TAU, d = Math.sqrt(rng()) * 0.82 * chamberR(a); x = c.x + Math.cos(a) * c.rx * d; z = c.z + Math.sin(a) * c.rz * d; }
    if (Math.hypot(x - CAVE.CHEST.x, z - CAVE.CHEST.z) < 1.6) continue;
    if (out.some(o => Math.hypot(o.x - x, o.z - z) < 0.9)) continue;
    out.push({ x, z });
  }
  while (out.length < n) out.push({ x: c.x - 1 + out.length * 0.3, z: c.z });   // (cannot happen in practice)
  return out;
}

// The chest's pay: the whole crew's wallet, one shift at a time. 100 x BV; the first one ever opened pays 2x (the same as a Lost & Found treasure) (and has a photograph in it).
export const CHEST = { FEE: 100, FIRST_MULT: 2 };
export const chestFee = (bv, first) => Math.round(CHEST.FEE * (first ? CHEST.FIRST_MULT : 1) * Math.max(0, bv));
// What was in it today: a name for the toast (rotates by day; the first is always the photograph).
const CHEST_NAMES = ['Gary\'s rainy-day fund', 'Unclaimed expenses, 1987', 'A pirate\'s pension', 'Petty cash. Very petty.', 'The Christmas party float', 'Gary\'s other rainy-day fund'];
export const chestName = (day, first) => (first ? 'A photo of Gary in a snorkel, and his rainy-day fund' : CHEST_NAMES[Math.abs(day | 0) % CHEST_NAMES.length]);
export const canOpenChest = (p, cave) => !!cave?.chest && !!p?.diving && !(p.down > 0) && !p.creekDiving && Math.hypot(p.x - CAVE.CHEST.x, p.z - CAVE.CHEST.z) <= CAVE.CHEST_REACH;
