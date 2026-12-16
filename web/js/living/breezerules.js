// The Living World: breeze. The rules, with no THREE and no DOM (test/living-breeze.test.mjs).
//
// Where the passing cars are, where the leaves let go, where the fish rise, where the lost balloon floats: all pure
// functions of the living clock (seconds into the shift, the same on every seat) and the day, so the whole crew sees the
// same bus go by and nothing is sent to anyone. breeze.js draws these; breezekit.js builds the shapes and shaders.
import { hash, hash3, slotAt, clamp01, smooth, window4 } from './clock.js';

// ---- the road behind the lot --------------------------------------------------------------------------------------
// No road is drawn out there, so this is the hint of one. Why z = 46: treespots.js keeps the whole parking lot (x -36..16,
// z 6..50) free of trees, and the lot's last shrubs are at z 43, so from z 46 the traffic reads as "just beyond the
// hedge"; the clubhouse circle (52, 22) r 16 ends at z 38, leaving 5.5 m between it and the nearest lane's edge; and the trees clustered at |x| > 80, z 22..55
// hide the two ends of the run, so vehicles appear from and vanish into woods rather than from nowhere.
export const ROAD = { z: 46, x0: -140, x1: 140, LANE: 1.3 };
export const CLUBHOUSE = { x: 52, z: 22, r: 16 };
export const POND = { x: -12, z: -78, r: 8 };

// id, how often (weight), metres per second, length in metres.
export const VEHICLES = [
  { id: 'car', w: 6, speed: 26, len: 4.6, what: 'an ordinary car, a different paint most days' },
  { id: 'bus', w: 1, speed: 16, len: 11, what: 'a town bus, slow and tall' },
  { id: 'pickup', w: 3, speed: 21, len: 5.6, what: 'a pickup with a ride-on mower in the back' },
  { id: 'icecream', w: 1.4, speed: 14, len: 5, what: 'an ice-cream van with a cone on the roof' },
];
export const CAR_PAINT = [0xc2412d, 0x2f6fb0, 0xe3b53c, 0x3d8f5f, 0xf2eee4, 0x5b4a8c, 0x2b2b30];
export const VEH_SLOT = { FIRST: 6, EVERY: 34, JITTER: 12, SALT: 5101 };   // gaps of 22..46 s; a crossing is under 22 s, so never two at once
const _slot = {};
// The vehicle on the road at t, or null. out: { k, kind (index in VEHICLES), dir (+1 left to right), x, z, yaw, paint }.
const VEH_W = VEHICLES.reduce((a, v) => a + v.w, 0);
export function vehicleAt(t, day, out = {}) {
  const s = slotAt(t, day, VEH_SLOT, _slot);
  if (!s || s.u < 0) return null;
  let r = hash3(day, s.k, 5102) * VEH_W, kind = 0;
  while (kind < VEHICLES.length - 1 && r >= VEHICLES[kind].w) r -= VEHICLES[kind++].w;
  const V = VEHICLES[kind], dir = hash3(day, s.k, 5103) < 0.5 ? -1 : 1;
  const span = ROAD.x1 - ROAD.x0 + 2 * V.len, d = s.u * V.speed;
  if (d > span) return null;
  out.k = s.k; out.kind = kind; out.dir = dir;
  out.x = dir > 0 ? ROAD.x0 - V.len + d : ROAD.x1 + V.len - d;
  out.z = ROAD.z + dir * ROAD.LANE * 0.5;
  out.yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  out.paint = CAR_PAINT[Math.floor(hash3(day, s.k, 5104) * CAR_PAINT.length)];
  return out;
}
// Seconds a vehicle is on the road (the test: it must fit inside the shortest gap).
export const crossingSecs = V => (ROAD.x1 - ROAD.x0 + 2 * V.len) / V.speed;
// Metres between the road's near edge (lane and half a vehicle width) and the clubhouse circle.
export const roadClearance = () => ROAD.z - ROAD.LANE - 1.2 - CLUBHOUSE.z - CLUBHOUSE.r;

// ---- the drifting leaves ------------------------------------------------------------------------------------------
export const LEAF_N = { high: 40, low: 16 };
const GREENS = [0x6b9a3f, 0x5d8f3a, 0x78a043, 0x4f7f33], AUTUMN = [0xd98a2b, 0xc8692a, 0xe0a33a, 0xb5412a];
// More turn from day 3 on: none in the first two days, then a fifth more each day up to nearly all.
export const autumnShare = day => clamp01((day - 2) * 0.2) * 0.9;
// Leaf i's fixed numbers for the day. x0, z0, y0: where it lets go; period: seconds between lettings go; off: its
// phase 0..1; size; thresh: it flies only when the breeze activity is above it (gusts shake loose more); spin; colour.
export function leafSeed(i, day, out = {}) {
  const h = n => hash3(i, day, 6000 + n);
  if (i % 3 === 0) { out.x0 = (i % 2 ? 1 : -1) * (66 + h(0) * 6); out.z0 = -40 + h(1) * 46; }   // the treelines just outside the nets
  else { out.x0 = -60 + h(0) * 120; out.z0 = 12 + h(1) * 6; }                                      // the trees behind the fence
  out.y0 = 4 + h(2) * 5; out.period = 22 + h(3) * 12; out.off = h(4); out.size = 0.13 + h(5) * 0.09;
  out.thresh = (i % 4) * 0.2 + h(6) * 0.2; out.spin = 0.6 + h(7);
  const set = h(8) < autumnShare(day) ? AUTUMN : GREENS;
  out.color = set[Math.floor(h(9) * set.length)];
  return out;
}

// ---- the pond (venue 1 up) and the mud flat (venue 0) ----------------------------------------------------------------
export const RIPPLES = 8, FISH = 2, LILIES = 6, DEVILS = 2;
const inPond = (a, f, out) => { out.x = POND.x + Math.cos(a) * f * POND.r; out.z = POND.z + Math.sin(a) * f * POND.r; return out; };
// Ring i: where, how often, and when the first one starts (a fish rose or a duck dabbled).
export function rippleSpot(i, day, out = {}) {
  inPond(hash3(i, day, 6100) * 6.2832, 0.15 + 0.7 * Math.sqrt(hash3(i, day, 6101)), out);
  out.period = 6 + hash3(i, day, 6102) * 5; out.phase = hash3(i, day, 6103) * out.period; return out;
}
// Fish f jumps for 1 s every ~20 s from its own spot; its splash ring starts as it lands. out: { x, y, z, yaw, pitch,
// on, period, phase } (x, z the ring's spot while off, the fish's place while on).
export function fishAt(f, t, day, out = {}) {
  const P = 17.3 + f * 6.4 + hash(day, 6200 + f) * 2, phase = hash3(f, day, 6201) * P;
  inPond(hash3(f, day, 6202) * 6.2832, 0.25 + 0.5 * hash3(f, day, 6203), out);
  out.period = P; out.phase = phase + 1;
  const u = (((t - phase) % P) + P) % P, head = hash3(f, day, 6204) * 6.2832;
  out.on = u < 1; out.y = 0;
  if (!out.on) return out;
  out.x += Math.sin(head) * (u - 0.5) * 1.8; out.z += Math.cos(head) * (u - 0.5) * 1.8;
  out.y = 0.9 * 4 * u * (1 - u); out.yaw = head; out.pitch = 1.1 * (1 - 2 * u);
  return out;
}
export function lilySpot(i, day, out = {}) {
  inPond(hash3(i, day, 6300) * 6.2832, 0.35 + 0.5 * hash3(i, day, 6301), out);
  out.size = 0.8 + hash3(i, day, 6302) * 0.6; out.yaw = hash3(i, day, 6303) * 6.28; return out;
}
// Dust devil d on the mud flat: where it stands and when its swirl starts.
export function devilSpot(d, day, out = {}) {
  inPond(hash3(d, day, 6400) * 6.2832, 0.2 + 0.6 * hash3(d, day, 6401), out);
  out.phase = hash3(d, day, 6402) * 4; return out;
}

// ---- venue personality, near: venue 0 a bag, 2 a lost balloon, 3 a beach ball (venue 1 has sprinklers, in breezekit) ------
const BAG = { FIRST: 14, EVERY: 41, JITTER: 10, SALT: 5301 }, BALLOON = { FIRST: 25, EVERY: 90, JITTER: 30, SALT: 5302 };
export const BALLOON_SECS = 45;
const _p = {};
// out: { kind, x, y, z, yaw, pitch, roll, s } or null. wind: { x, z, k } (F.wind).
export function propAt(venue, t, day, wind, out = {}) {
  if (venue === 0) {   // a plastic bag crosses the lot, but only while the wind is up
    const s = slotAt(t, day, BAG, _p);
    if (!s || s.u < 0 || s.u > 16) return null;
    const u = s.u, k = s.k, run = u * (1.5 + 4 * wind.k);
    const z = 24 + hash3(day, k, 5304) * 12 + wind.z * run;
    out.kind = 'bag'; out.x = Math.max(-62, Math.min(62, -30 + hash3(day, k, 5303) * 40 + wind.x * run)); out.z = z;
    out.y = 0.35 + (0.4 + 0.9 * wind.k) * Math.abs(Math.sin(u * 2.7 + k));
    out.yaw = Math.atan2(wind.x, wind.z) + u; out.pitch = Math.sin(u * 3) * 0.6; out.roll = u * 2.2;
    out.s = smooth((wind.k - 0.35) / 0.2) * window4(u, 0, 1, 14.5, 16) * smooth((z - 5) / 4) * 1.1;   // never into the yard
    return out;
  }
  if (venue === 2) {   // a lost balloon rises off the deck and goes downwind
    const s = slotAt(t, day, BALLOON, _p);
    if (!s || s.u < 0 || s.u > BALLOON_SECS) return null;
    const u = s.u;
    out.kind = 'balloon'; out.x = -10 + hash3(day, s.k, 5305) * 20 + wind.x * u * (0.8 + wind.k) + 0.4 * Math.sin(u * 0.9);
    out.z = 4.5 + wind.z * u * (0.8 + wind.k); out.y = 3.4 + 0.9 * u + 0.012 * u * u;
    out.yaw = u * 0.3; out.pitch = 0.1 * Math.sin(u * 1.3); out.roll = 0.1 * Math.sin(u * 0.8);
    out.s = window4(u, 0, 0.5, BALLOON_SECS - 8, BALLOON_SECS) * 1.3;
    return out;
  }
  if (venue === 3) {   // a beach ball bounces over one stand's crowd, up and down its length
    const side = hash(day, 5306) < 0.5 ? -1 : 1, b = Math.abs(Math.sin(t * 1.9));
    out.kind = 'beachball'; out.x = side * (79.5 + 0.8 * Math.sin(t * 0.37)); out.z = -70 + 32 * Math.sin(t * 0.11 + day);
    out.y = 8.4 + 1.9 * b; out.yaw = t; out.pitch = t * 2.1; out.roll = 0; out.s = 1;
    return out;
  }
  return null;
}

// ---- venue personality, far: the sky ---------------------------------------------------------------------------------
const PLANE = { FIRST: 20, EVERY: 150, JITTER: 40, SALT: 5401 }, STAR = { FIRST: 14, EVERY: 55, JITTER: 25, SALT: 5402 };
const _s = {};
// Venue 2 and 3 a banner plane, 4 a hot-air balloon, 5 a satellite and now and then a shooting star. Writes up to two
// things into outs[0], outs[1] ({ kind, x, y, z, yaw, s, dx, dy, dz }: a star streaks along d); returns how many.
export function skyAt(venue, t, day, outs) {
  if (venue === 2 || venue === 3) {
    const s = slotAt(t, day, PLANE, _s);
    if (!s || s.u < 0 || s.u > 70) return 0;
    const dir = hash3(day, s.k, 5403) < 0.5 ? -1 : 1, o = outs[0];
    o.kind = 'plane'; o.x = dir * (-260 + s.u * 7.4); o.y = 80 + 6 * Math.sin(s.u * 0.2); o.z = -230 + 20 * hash3(day, s.k, 5404);
    o.yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2; o.s = 2.2; return 1;
  }
  if (venue === 4) {
    const o = outs[0], T = 600, u = ((t + hash(day, 5405) * T) % T) / T;
    o.kind = 'hotair'; o.x = -200 + 400 * u; o.z = -210 - 30 * hash(day, 5406) + 20 * Math.sin(t * 0.05); o.y = 70 + 8 * Math.sin(t * 0.07);
    o.yaw = t * 0.02; o.s = 3.2 * window4(u, 0, 0.04, 0.96, 1); return 1;
  }
  if (venue === 5) {
    const o = outs[0], T = 120, u = ((t + hash(day, 5407) * T) % T) / T;
    o.kind = 'sat'; o.x = -300 + 600 * u; o.y = 230; o.z = -150 - 80 * hash(day, 5408); o.yaw = Math.PI / 2; o.s = 3;
    const s = slotAt(t, day, STAR, _s);
    if (!s || s.u < 0 || s.u > 0.9) return 1;
    const q = outs[1], a = hash3(day, s.k, 5409) * 6.28;
    q.kind = 'star'; q.dx = 90 * Math.sin(a); q.dy = -60; q.dz = 90 * Math.cos(a);
    q.x = -150 + 300 * hash3(day, s.k, 5410) + s.u * q.dx; q.y = 200 + s.u * q.dy; q.z = -260 + s.u * q.dz;
    q.yaw = 0; q.s = window4(s.u, 0, 0.08, 0.6, 0.9); return 2;
  }
  return 0;
}

// ---- the table the PR lists -----------------------------------------------------------------------------------------
export const EFFECTS = [
  { id: 'bunting', what: 'Spruce up bunting (tier 2) flaps with the gusts' },
  { id: 'flowers', what: 'Spruce up flower beds (tier 3) and the scenery flowers nod in the breeze' },
  { id: 'leaves', what: '40 leaves (16 on Low) let go from the treelines, tumble downwind across the yard and land; more in a gust; autumn colours from day 3' },
  { id: 'ripples', what: 'Venue 1 up: ring ripples where a fish rose or a duck dabbled, six bobbing lily pads, and a fish that jumps' },
  { id: 'dust', what: 'Venue 0: dust swirls rise off the dry mud flat when a gust blows' },
  { id: 'road', what: 'A road behind the lot at z 46: a vehicle crosses every 22 to 46 s, either way' },
  ...VEHICLES.map(v => ({ id: 'road:' + v.id, what: v.what })),
  { id: 'bag', what: 'Venue 0: a plastic bag blows across the lot on a windy moment' },
  { id: 'sprinklers', what: 'Venue 1: two lawn sprinklers tick round on the far fairway edge' },
  { id: 'balloon', what: 'Venue 2: a lost balloon rises off the deck and goes downwind' },
  { id: 'plane', what: 'Venue 2 and 3: a small plane towing a banner crosses the far sky' },
  { id: 'beachball', what: 'Venue 3: a beach ball bounces over one stand\'s crowd' },
  { id: 'hotair', what: 'Venue 4: a hot-air balloon drifts across the far hills' },
  { id: 'stars', what: 'Venue 5: a satellite crosses the sky and now and then a shooting star' },
];
