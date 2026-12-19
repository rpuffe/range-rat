// The Living World: customer personality. Pure (no THREE, no DOM; test/living-customers.test.mjs).
//
// Every customer at the tee line has a personality from hash(cust, day) and, about once every 35-70 seconds, does a
// small funny thing between their real swings: a shank that spins them round, a foot nudging the ball, a fist-pump, a
// tantrum, a laugh at the neighbour's misfortune, a photo of the flowers. Which bit and when is a function of the shared
// crowd clock (`crowd.time`, synced from the server) so every seat sees the same customer do the same thing. Nothing here
// moves a customer or touches a ball: it only says how to pose the figure (posture()), and regulars.js applies it.
//
//   custBit(cust, mat, t, day, env, out) -> out { id, k 0..1, u secs in, dur, dir, tx, tz } | null
//   env: { left secs to the bell, up crew upgrades, venue, x the customer's x, nbL / nbR the customer on the next mat
//          (0 for none) }
//   posture(out, calm, rec, fx, fz) fills rec { mode, k, yaw, lean, roll, hop, speed, phone, flash, ball, bx }
//
// A customer's own bits never overlap (a slot is 52 s, a bit at most 8 s, and its start jitters by under 18 s). A
// laugh is derived from the neighbour's schedule and is dropped if it would touch one of the customer's own bits.
import { hash3, slotAt, clamp01, smooth, window4 } from './clock.js';
import { BEDS, FOUNTAIN, LAMPS } from '../spruce.js';
import { BELL } from '../landmarks.js';

export const BITS = { shank: 5.6, cheat: 6, celebrate: 4.5, tantrum: 8, laugh: 3.6, photo: 6.5, notice: 3 };
const SLOT = { FIRST: 0, EVERY: 52, JITTER: 18, SALT: 5 };   // gaps between a customer's bits: 34 to 70 s
const PICKS = ['shank', 'cheat', 'celebrate', 'tantrum', 'photo'];
export const LAST_SECS = 10;                                // nothing plays in the last 10 s of a shift
const LAUGH_AT = { shank: 2.2, tantrum: 2.8 }, LAUGH_DUR = BITS.laugh;

// ---- the showy things worth a photo ----------------------------------------------------------------------------
// Each needs an upgrade: spruce tier 3 flowers, 4 lamps, 5 the fountain, landmark tier 1 the brass bell (the Club on).
const SPOTS = [];
for (const x of BEDS) SPOTS.push({ need: 'spruce', tier: 3, x, z: 8.4 });
for (const l of LAMPS) SPOTS.push({ need: 'spruce', tier: 4, x: l.x, z: l.z });
SPOTS.push({ need: 'spruce', tier: 5, x: FOUNTAIN.x, z: FOUNTAIN.z }, { need: 'landmark', tier: 1, x: BELL.POST.x, z: BELL.POST.z });
const owns = (up, s) => (up?.[s.need] ?? 0) >= s.tier;
export function hasPhotoSpot(up) { for (let i = 0; i < SPOTS.length; i++) if (owns(up, SPOTS[i])) return true; return false; }
// The nearest owned showy thing to (x, z): { x, z } written into out, or null.
export function photoSpot(up, x, z, out = {}) {
  let best = null, bd = Infinity;
  for (const s of SPOTS) {
    if (!owns(up, s)) continue;
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < bd) { bd = d; best = s; }
  }
  if (!best) return null;
  out.x = best.x; out.z = best.z;
  return out;
}

// ---- the schedule ----------------------------------------------------------------------------------------------
const keyOf = (cust, day) => (Math.imul(cust | 0, 31) + (day | 0)) | 0;
const phaseOf = (cust, day) => hash3(cust, day, 11) * SLOT.EVERY;   // staggers neighbours
// The bit in slot k: which and when it starts. Same formula as slotAt (the test checks they agree).
function slotInfo(cust, day, k, photoOk, o) {
  o.start = k * SLOT.EVERY + hash3(keyOf(cust, day), k, SLOT.SALT) * SLOT.JITTER - phaseOf(cust, day);
  let tot = 0;
  for (let i = 0; i < PICKS.length; i++) tot += PICKS[i] === 'photo' && !photoOk ? 0 : 0.25 + 1.2 * hash3(cust, day, 40 + i);   // the customer's own taste
  let r = hash3(keyOf(cust, day), k, 77) * tot;
  o.id = PICKS[0];
  for (let i = 0; i < PICKS.length; i++) {
    if (PICKS[i] === 'photo' && !photoOk) continue;
    const w = 0.25 + 1.2 * hash3(cust, day, 40 + i);
    o.id = PICKS[i];
    if ((r -= w) < 0) break;
  }
  o.dur = BITS[o.id];
  return o;
}
const INFO = {}, OWN = {};
// Does any of this customer's own bits touch [a, b]?
function overlapsOwn(cust, day, photoOk, a, b) {
  const k0 = Math.floor((a + phaseOf(cust, day)) / SLOT.EVERY);
  for (let k = Math.max(0, k0 - 1); k <= k0 + 1; k++) {
    const o = slotInfo(cust, day, k, photoOk, OWN);
    if (o.start < b && o.start + o.dur > a) return true;
  }
  return false;
}
// A laugh at the neighbour `other` (dir +1: they are on my left, -1: right): they shank or throw a tantrum, I turn and laugh.
function tryLaugh(cust, other, dir, t, day, photoOk, out) {
  if (!other) return false;
  const kn = Math.floor((t + phaseOf(other, day)) / SLOT.EVERY);
  for (let k = kn; k >= Math.max(0, kn - 1); k--) {
    const o = slotInfo(other, day, k, photoOk, INFO), at = LAUGH_AT[o.id];
    if (!at) continue;
    const a = o.start + at, b = a + LAUGH_DUR;
    if (t < a || t >= b || overlapsOwn(cust, day, photoOk, a - 0.2, b + 0.2)) continue;
    out.id = 'laugh'; out.u = t - a; out.dur = LAUGH_DUR; out.k = out.u / LAUGH_DUR; out.dir = dir;
    return true;
  }
  return false;
}

export function custBit(cust, mat, t, day, env, out) {
  if (env.left !== undefined && env.left < LAST_SECS) return null;
  const photoOk = hasPhotoSpot(env.up);
  const s = slotAt(t + phaseOf(cust, day), keyOf(cust, day), SLOT, SLOTS);
  if (s && s.u >= 0) {
    const o = slotInfo(cust, day, s.k, photoOk, INFO);
    if (s.u < o.dur) {
      out.id = o.id; out.u = s.u; out.dur = o.dur; out.k = s.u / o.dur; out.dir = 0;
      if (o.id === 'photo') {
        if (!photoSpot(env.up, env.x ?? 0, 8, PS)) return null;
        out.tx = PS.x; out.tz = PS.z;
      }
      return out;
    }
  }
  if (tryLaugh(cust, env.nbL, 1, t, day, photoOk, out) || tryLaugh(cust, env.nbR, -1, t, day, photoOk, out)) return out;
  return null;
}
const SLOTS = {}, PS = {};
// The bit a customer would start in slot k (for tests and the neighbour logic): { id, start, dur }.
export const bitOfSlot = (cust, day, k, photoOk = false, o = {}) => slotInfo(cust, day, k, photoOk, o);

// ---- the poses -------------------------------------------------------------------------------------------------
// people.js yaw: positive turns toward -x (the customer's left); forward is -z. mode: a people.js animation mode, or
// null to carry on addressing the ball. lean: forward pitch, roll: sideways, hop: metres up. calm (Reduce Motion): no
// spins, hops, bobs or flashes; the figure glides to a pose and holds it.
const TAU = Math.PI * 2, w4 = window4;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function posture(o, calm, rec, fx = 0, fz = 0) {
  rec.mode = null; rec.k = 0; rec.yaw = 0; rec.lean = 0; rec.roll = 0; rec.hop = 0; rec.speed = 0; rec.phone = 0; rec.flash = 0; rec.ball = -1; rec.bx = 0;
  const u = o.u, c = calm ? 0 : 1;
  switch (o.id) {
    case 'shank':      // a long wind-up, a swing that goes wrong, a full spin, a stagger, then a look round to see who saw
      if (u < 2) { rec.mode = 'swing'; rec.k = u / 2; }
      if (u >= 2 && u < 3.2) { rec.mode = calm ? 'facepalm' : 'swing'; rec.k = 1; }
      if (u >= 3.2 && u < 5.6) rec.mode = 'idle';
      if (!calm && u > 1.5 && u < 3.2) rec.yaw = -TAU * smooth((u - 1.5) / 1.7);
      rec.roll = 0.22 * c * Math.sin((u - 3.2) * 8) * w4(u, 3.2, 3.3, 3.8, 4.6);
      rec.yaw += (calm ? 0.5 : 0.9) * Math.sin((u - 4.4) * 5.2) * w4(u, 4.3, 4.6, 5.2, 5.6);
      if (u > 1.9 && u < 4.3) { rec.ball = (u - 1.9) / 2.4; rec.bx = 0.5 * rec.ball * (o.dir || 1); }
      break;
    case 'cheat':      // left, right, a toe on the ball, whistling
      rec.yaw = 0.7 * w4(u, 0.3, 0.7, 1.2, 1.7) - 0.7 * w4(u, 1.3, 1.8, 2.3, 2.8) + 0.12 * Math.sin(u * 1.8) * w4(u, 3.9, 4.3, 5.6, 6);
      rec.mode = u >= 0.3 && !(u >= 3 && u < 3.9) && u < 6 ? 'idle' : null;
      rec.lean = 0.16 * w4(u, 3, 3.3, 3.6, 3.9); rec.roll = 0.07 * c * w4(u, 3, 3.3, 3.6, 3.9);
      break;
    case 'celebrate':  // fist pumps and a couple of hops
      if (u >= 0.2 && u < 3.9) rec.mode = 'cheer';
      rec.hop = 0.16 * c * Math.max(0, Math.sin(Math.PI * (u - 0.8) / 0.6)) * (u > 0.8 && u < 2 ? 1 : 0);
      break;
    case 'tantrum':    // palm to the face, then a long look at the club, shaking the head
      rec.mode = u < 3.4 ? 'facepalm' : u < 7.6 ? 'sulk' : null;
      rec.lean = 0.14 * w4(u, 3.2, 3.8, 6.6, 7.4);
      rec.roll = 0.04 * c * Math.sin(u * 2.4);
      rec.yaw = 0.35 * Math.sin(u * 4.2) * w4(u, 5, 5.4, 7.2, 7.6);
      break;
    case 'laugh':      // turn toward the neighbour, hand to the face, bobbing
      rec.mode = 'facepalm';
      rec.yaw = 0.9 * o.dir * w4(u, 0, 0.4, 3, 3.6);
      rec.lean = 0.12 * c * Math.sin(u * 13) * w4(u, 0, 0.3, 3.1, 3.6);
      rec.hop = 0.025 * c * Math.abs(Math.sin(u * 13)) * w4(u, 0, 0.3, 3.1, 3.6);
      break;
    case 'photo': {    // turn round to the flowers (or lamps, or the fountain), phone up, one flash
      const aim = wrap(Math.atan2(-(o.tx - fx), -(o.tz - fz)));
      rec.yaw = aim * w4(u, 0, 1, 5.3, 6.4);
      rec.mode = u > 0.9 && u < 5.4 ? 'facepalm' : 'idle';
      rec.phone = w4(u, 0.9, 1.1, 5.2, 5.4);
      rec.flash = calm ? 0 : clamp01(1 - Math.abs(u - 3.4) / 0.18);
      break;
    }
    case 'notice': {   // glance at the player behind, then a nod, a wave or a thumbs-up
      rec.yaw = Math.max(-1.9, Math.min(1.9, o.dir)) * w4(u, 0, 0.5, 2.3, 3);
      if (o.kind === 0) rec.lean = 0.1 * Math.sin((u - 0.6) * 9) * w4(u, 0.6, 0.8, 1.8, 2);
      else { rec.mode = u > 0.7 && u < 1.9 ? 'cheer' : null; rec.hop = o.kind === 2 ? 0.07 * c * Math.abs(Math.sin((u - 0.7) * 5)) * w4(u, 0.7, 0.9, 1.6, 1.9) : 0; }
      break;
    }
  }
  return rec;
}
