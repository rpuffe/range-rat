// The Living World, wildlife: where every animal is. Pure (no THREE, no DOM; test/living-wildlife.test.mjs).
//
// Each function answers "where is animal i at clock t on day d?" from the shared living clock (living/clock.js), so
// every seat sees the same duck dive in the same place and nothing is sent to anyone. Results are written into an
// `out` record you pass in (no allocation per frame). The only things read locally are the people near a goose or a
// frog (wildlife.js passes them in): a goose hissing at YOU is allowed to be your own.
// Frame: range metres, yaw 0 faces +z, pitch > 0 tips the nose down.
import { hash, hash3, pick, slotAt, route, along, window4, smooth, clamp01 } from './clock.js';

export const POND = Object.freeze({ x: -12, z: -78, r: 8 });          // mirrors map.js MAP.POND (the test pins it)
export const SHIFT_SECS = 480;                                         // when the crew has not said (the lobby)

// What lives here, for the PR and the tests: id + one line each.
export const SPECIES = Object.freeze([
  { id: 'duck', note: 'Ducks swim lazy loops, dabble tail-up and pop up elsewhere; on the venue 0 mud flat they waddle about' },
  { id: 'duckling', note: 'Every few minutes a mother duck leads three ducklings in a line from the pond to the creek' },
  { id: 'goose', note: 'Geese graze the fairway edge; the one nearest a player (within 7 m) raises its neck, faces them and hisses' },
  { id: 'squirrel', note: 'Squirrels run down a near tree, fetch their own toy golf ball from the edge, and carry it up the trunk' },
  { id: 'sparrow', note: 'Small birds on the fence rail, bench backs and bin lids: hop, look about, flutter between perches, scatter and return' },
  { id: 'butterfly', note: 'Butterflies and bees round the entrance planters, and the flower beds once Spruce up reaches tier 3' },
  { id: 'frog', note: 'Frogs on the pond shore (the mud at venue 0): blink-hop now and then, plop in when you come within 3 m' },
]);
// One rare visitor on roughly a day in three. venues: [first, last]; from/to: shift fractions it may arrive; secs: stay.
export const RARE = Object.freeze([
  { id: 'deer', venues: [0, 2], from: 0.10, to: 0.55, secs: 34, note: 'A deer at the treeline beyond the west net: looks up, then bolts' },
  { id: 'heron', venues: [1, 4], from: 0.10, to: 0.60, secs: 120, note: 'A heron standing very still in the creek, then lifting off' },
  { id: 'fox', venues: [0, 3], from: 0.15, to: 0.70, secs: 36, note: 'A fox trotting along the back net' },
  { id: 'turtle', venues: [1, 2], from: 0.05, to: 0.35, secs: 260, note: 'A turtle crossing the grass by the pond, very slowly' },
  { id: 'owl', venues: [0, 4], from: 0.66, to: 0.85, secs: 90, note: 'An owl on the windsock pole late in the shift' },
]);

// ---- ducks -------------------------------------------------------------------------------------------------------
export const FLOCK = 5;
const HIDDEN_AT = 2.5, POP_AT = 4.0, SHIFT_AT = 3.25;   // seconds into a dabble: tail up, gone under, up again
const _a = [0, 0], _b = [0, 0];
// out: { x, y, z, yaw, pitch, roll, vis (0 under water), walk (1 waddling) }. Venue 0: the pond is dry mud.
export function duckAt(i, t, day, venue, out) {
  const h = n => hash3(day, 40 + i, n);
  out.vis = 1; out.pitch = 0; out.roll = 0; out.walk = 0; out.y = 0;
  if (venue < 1) return mudDuck(i, t, day, out, h);
  const cx = POND.x + (h(1) - 0.5) * 3.2, cz = POND.z + (h(2) - 0.5) * 3.2;
  const rx = 1.8 + h(3) * 2.6, rz = 1.8 + h(4) * 2.6, w = (0.07 + 0.06 * h(5)) * (h(6) < 0.5 ? -1 : 1);
  const L = 17 + 9 * h(7), x = t + h(8) * L, v = ((x % L) + L) % L;
  const s = Math.floor((x - SHIFT_AT) / L);                      // a new spot, picked while the duck is under
  const a = h(9) * 6.283 + w * t + hash3(day, 90 + i, s) * 2.2;
  out.x = cx + rx * Math.cos(a); out.z = cz + rz * Math.sin(a);
  out.yaw = Math.atan2(-rx * w * Math.sin(a), rz * w * Math.cos(a));
  out.y = -0.03 + 0.008 * Math.sin(t * 1.3 + i);                 // bobs on the water
  if (v < POP_AT) {
    if (v >= HIDDEN_AT) out.vis = 0;
    else out.pitch = 1.25 * smooth(v / 0.5) * (1 - smooth((v - 2.1) / 0.4));
  }
  return out;
}
function mudDuck(i, t, day, out, h) {
  const L = 9 + 6 * h(1), x = t + h(2) * L, k = Math.floor(x / L), u = x - k * L;
  const spot = (n, o) => { const r = 0.8 + 4.6 * hash3(day, 50 + i, n * 2), a = 6.283 * hash3(day, 50 + i, n * 2 + 1); o[0] = POND.x + r * Math.cos(a); o[1] = POND.z + r * Math.sin(a); return o; };
  const A = spot(k, _a), B = spot(k + 1, _b), dist = Math.hypot(B[0] - A[0], B[1] - A[1]), f = clamp01(u / (dist / 0.55 + 1e-6));
  out.x = A[0] + (B[0] - A[0]) * f; out.z = A[1] + (B[1] - A[1]) * f;
  out.yaw = Math.atan2(B[0] - A[0], B[1] - A[1]) + (f < 1 ? 0 : 0.9 * Math.sin(t * 0.4 + i));
  if (f < 1) { out.walk = 1; out.roll = 0.22 * Math.sin(t * 9 + i); out.y = 0.015 * Math.abs(Math.sin(t * 9 + i)); }
  return out;
}

// The duck family: pond shore -> across the fairway -> the creek (reversed on alternate crossings). venue >= 1 only.
export const FAMILY = Object.freeze({ N: 4, SLOT: { FIRST: 70, EVERY: 150, JITTER: 40, SALT: 41 }, SPEED: 0.8, GAP: 0.85 });
export const FAMILY_ROUTE = route([[-5, -80], [2, -86], [10, -92], [18, -98], [22, -101.2]]);
const _slot = {}, _pt = {};
// Member j (0 = mother). Returns false while it is not on the grass. out: { x, z, yaw, y, roll }.
export function familyAt(j, t, day, venue, out) {
  if (venue < 1) return false;
  const sl = slotAt(t, day, FAMILY.SLOT, _slot);
  if (!sl) return false;
  const rev = (sl.k & 1) === 1, d = sl.u * FAMILY.SPEED - j * FAMILY.GAP;
  if (d < 0 || d > FAMILY_ROUTE.len) return false;
  along(FAMILY_ROUTE, rev ? FAMILY_ROUTE.len - d : d, _pt);
  const wob = 0.12 * Math.sin(d * 1.7 + j);                      // a line is never ruler-straight
  out.x = _pt.x + wob * Math.cos(_pt.yaw); out.z = _pt.z - wob * Math.sin(_pt.yaw);
  out.yaw = rev ? _pt.yaw + Math.PI : _pt.yaw;
  out.roll = 0.2 * Math.sin(t * 9 + j * 1.3); out.y = 0.012 * Math.abs(Math.sin(t * 9 + j * 1.3));
  return true;
}

// ---- geese -------------------------------------------------------------------------------------------------------
export const GEESE = 3, REACT = 7, HISS = 4.5, SETTLE = 9;
// The fairway-edge spots they may graze at: clear of the tee line (z < -6) and the nets.
export const GOOSE_SPOTS = Object.freeze([[-57, -14], [-53, -28], [-58, -44], [55, -16], [57, -32], [51, -48], [46, -11]]);
// n distinct spots for the day. out: [{ x, z, yaw }].
export function gooseSpots(day, n, out) {
  const taken = [];
  for (let i = 0; i < n; i++) {
    let s = pick(GOOSE_SPOTS.length, day, 700 + i);
    while (taken.includes(s)) s = (s + 1) % GOOSE_SPOTS.length;
    taken.push(s);
    const o = out[i] ??= { x: 0, z: 0, yaw: 0 };
    o.x = GOOSE_SPOTS[s][0]; o.z = GOOSE_SPOTS[s][1]; o.yaw = hash3(day, 710, i) * 6.283;
  }
  return out;
}
// Goose i's loose shuffle about its spot, and whether its head is up (a look-about every so often). out: { x, z, up }.
export function gooseIdle(g, i, t, day, out) {
  out.x = g.x + 0.9 * Math.sin(t * 0.045 + i * 2.1 + day); out.z = g.z + 0.7 * Math.sin(t * 0.037 + i * 1.3);
  const L = 11 + 4 * i, v = (t + hash3(day, 720, i) * L) % L;
  out.up = v < 2.6;
  return out;
}
// How alert a goose is, 0..1, given its current level and the distance to the nearest person (hysteresis: it
// settles only once they are past SETTLE). It eases, so a hiss never pops.
export function alertLevel(level, d, dt) {
  const want = d < REACT ? 1 : d > SETTLE ? 0 : level > 0.5 ? 1 : 0;
  return level + Math.sign(want - level) * Math.min(Math.abs(want - level), dt * (want ? 3.5 : 0.7));
}
// Which goose answers a person: the nearest one within SETTLE (so it can hold its pose until they are well gone), or -1.
// Only that one rises; the others graze on. wildlife.js feeds the distance to alertLevel, which wakes it inside REACT.
export function nearestGoose(G, n, px, pz) {
  let best = -1, bd = SETTLE * SETTLE;
  for (let i = 0; i < n; i++) { const d = (G[i].x - px) ** 2 + (G[i].z - pz) ** 2; if (d < bd) { bd = d; best = i; } }
  return best;
}

// ---- squirrels ---------------------------------------------------------------------------------------------------
export const SQUIRRELS = 3;
const FIELD_X = 64, YARD_Z = 9.5;
// The ball's spot for a tree: the nearest bit of field edge or yard, a step inside it. Never on the tee line
// (z -4..2.5), the entrance (x -8..2) or the cabin corner. Returns [x, z].
export function ballSpot(tree, out = [0, 0]) {
  let x = Math.max(-FIELD_X + 1.6, Math.min(FIELD_X - 1.6, tree.x)), z = Math.min(tree.z, YARD_Z - 1.0);
  if (z > -4.5 && z < 2.5 && Math.abs(x) < 50) z = z < -1 ? -5 : 3;
  if (z >= 2.5 && x > -9 && x < 3) x = x < -3 ? -9.5 : 3.5;
  if (z > 0 && x > 50) x = 49;                                     // keep off the Rat Cabin's corner
  out[0] = x; out[1] = z;
  return out;
}
// n trees close to the nets / yard, spread apart, the same for every seat. trees: scenery.shadeTrees (may be absent).
export function squirrelTrees(trees, n, out = []) {
  out.length = 0;
  if (!Array.isArray(trees)) return out;
  const scored = trees.filter(t => t && t.z > -40 && Math.abs(t.x) < 100 && t.trunkH > 0.5 && !(t.x > -9 && t.x < 3)).map(t => {
    const b = ballSpot(t); return { t, d: Math.hypot(b[0] - t.x, b[1] - t.z) };
  }).filter(e => e.d < 30).sort((a, b) => a.d - b.d || a.t.x - b.t.x || a.t.z - b.t.z);
  for (const e of scored) { if (out.length >= n) break; if (out.every(o => Math.hypot(o.x - e.t.x, o.z - e.t.z) > 18)) out.push(e.t); }
  return out;
}
export const SQ = Object.freeze({ EVERY: 44, DOWN: 3, HOP: 2.2, GRAB: 1.0, BACK: 3.2, UP: 3.4 });   // a cycle's beats, seconds
const _bs = [0, 0];
// A squirrel's pose. Within a cycle: in the tree, down the trunk, hop out, grab, hop back, up the trunk.
// out: { on, x, y, z, yaw, pitch, ball (0 hidden, 1 lying at bx,by,bz, 2 carried), bx, by, bz }.
export function squirrelAt(i, tree, t, day, out) {
  const L = SQ.EVERY, v = (t + hash3(day, 800, i) * L) % L;
  const b = ballSpot(tree, _bs), dx = b[0] - tree.x, dz = b[1] - tree.z, len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len;
  const r = 0.3 * tree.s + 0.07, top = tree.trunkH * 0.92;
  const tx = tree.x + ux * r, tz = tree.z + uz * r;                // the trunk's face towards the field
  const gx = b[0] - ux * 0.25, gz = b[1] - uz * 0.25;              // where it stands to take the ball
  const t0 = SQ.DOWN, t1 = t0 + SQ.HOP, t2 = t1 + SQ.GRAB, t3 = t2 + SQ.BACK, t4 = t3 + SQ.UP;
  out.on = 1; out.pitch = 0; out.ball = 0; out.bx = b[0]; out.by = 0.05; out.bz = b[1];
  if (v >= t4) { out.on = 0; return out; }
  if (v < t0) {                                                    // head-first down the trunk
    const f = v / t0; out.x = tx; out.z = tz; out.y = Math.max(0.1, top * (1 - f)); out.pitch = Math.PI / 2 - 0.1; out.yaw = Math.atan2(ux, uz);
    out.ball = f > 0.5 ? 1 : 0;
    return out;
  }
  out.yaw = Math.atan2(ux, uz);
  if (v < t1) { const f = (v - t0) / SQ.HOP; out.x = tx + (gx - tx) * f; out.z = tz + (gz - tz) * f; out.y = 0.25 * Math.sin(Math.PI * f); out.pitch = -0.2 * Math.sin(Math.PI * f); out.ball = 1; return out; }
  out.x = gx; out.z = gz; out.y = 0;
  if (v < t2) { out.ball = 1; out.pitch = 0.2 + 0.5 * Math.sin(smooth((v - t1) / SQ.GRAB) * Math.PI); return out; }
  if (v < t3) { const f = (v - t2) / SQ.BACK; out.x = gx + (tx - gx) * f; out.z = gz + (tz - gz) * f; out.y = 0.2 * Math.sin(Math.PI * f); out.yaw = Math.atan2(-ux, -uz); out.ball = 2; return out; }
  const f = (v - t3) / SQ.UP;                                      // up the trunk, nose up, ball in its mouth
  out.x = tx; out.z = tz; out.y = 0.12 + (top - 0.12) * f; out.pitch = -Math.PI / 2 + 0.1; out.yaw = Math.atan2(-ux, -uz); out.ball = f < 0.92 ? 2 : 0;
  return out;
}

// ---- small birds on perches --------------------------------------------------------------------------------------
// Pairs of neighbouring perches (a bird shuttles within its pair, so two birds never share a spot): the yard fence
// rail top (z 9.5, y 1.03), bench backs (y 1.02) and bin lids (y 0.88).
export const PERCHES = Object.freeze([
  [-54, 1.03, 9.5], [-50, 1.03, 9.5], [-34, 1.03, 9.5], [-37.6, 0.88, 8.8], [-24, 1.02, 8.92], [-22.5, 0.88, 8.7],
  [10, 1.03, 9.5], [14, 0.88, 8.8], [44, 1.03, 9.5], [47, 1.02, 8.62], [52, 1.03, 9.5], [50.5, 0.88, 8.7],
].map(p => Object.freeze(p)));
export const BIRDS = 6;
const SCATTER = { FIRST: 55, EVERY: 95, JITTER: 30, SALT: 77 };
const _fl = {}, _sc = {}, _flSlots = [];
// out: { x, y, z, yaw, pitch, hop (metres), fly (0 perched, 1 mid-flutter), vis }. calm: no hops, flutters or scatters.
export function birdAt(i, t, day, calm, out) {
  const A = PERCHES[i * 2], B = PERCHES[i * 2 + 1], FL = _flSlots[i] ??= { FIRST: 5 + i * 3, EVERY: 14 + 2 * (i % 3), JITTER: 6, SALT: 100 + i };
  const sl = slotAt(t, day, FL, _fl), done = sl ? (sl.u >= 0 ? sl.k + 1 : sl.k) : 0;
  const from = (done & 1) ? A : B, to = (done & 1) ? B : A, FD = 0.9;
  out.vis = 1; out.fly = 0; out.hop = 0; out.pitch = 0;
  const f = sl && sl.u >= 0 && sl.u < FD ? sl.u / FD : 1, e = calm ? f : smooth(f);
  out.x = from[0] + (to[0] - from[0]) * e; out.z = from[2] + (to[2] - from[2]) * e; out.y = from[1] + (to[1] - from[1]) * e;
  if (f < 1) {
    out.fly = calm ? 0 : 1; out.yaw = Math.atan2(to[0] - from[0], to[2] - from[2]);
    if (!calm) { out.y += Math.sin(Math.PI * f) * 0.7; out.pitch = -0.35; }
  } else {
    const q = t / 2.3 + i * 0.7, tl = Math.floor(q);                                    // a new glance every ~2.3 s
    out.yaw = (to === A ? 0.3 : -0.3) + (pick(5, day, 130 + i, tl) - 2) * 0.55;
    if (!calm && hash3(day, 120 + i, tl) < 0.35) out.hop = 0.045 * Math.sin(Math.PI * clamp01((q - tl) * 4));
  }
  if (!calm) {                                                                          // the row scatters and comes back
    const sc = slotAt(t, day, SCATTER, _sc);
    if (sc && sc.u >= 0 && sc.u < 8) {
      const s = window4(sc.u, i * 0.12, i * 0.12 + 1.2, 5.5 + i * 0.1, 6.7 + i * 0.1), dir = hash3(day, 140, i) < 0.5 ? -1 : 1;
      out.x += dir * 11 * s; out.z += 14 * s; out.y += 5 * s + Math.sin(Math.PI * s) * 1.2;
      if (s > 0) { out.fly = 1; out.pitch = -0.4; out.yaw = Math.atan2(dir, 1.3); }
      if (s > 0.97) out.vis = 0;
    }
  }
  return out;
}

// ---- butterflies and bees ----------------------------------------------------------------------------------------
export const ARCH_PLANTERS = Object.freeze([[-7, 10.5], [1, 10.5]]);           // round the entrance, any tier
export const BED_XS = Object.freeze([-60, -50, -40, -30, -20, 47, 61]);        // spruce.js BEDS, tier >= 3
export const BED_Z = 8.4;
// Centres the bugs circle. tier < 3: the planters only. Called when the tier changes, not per frame.
export function bugPatches(tier, low) {
  const out = ARCH_PLANTERS.map(p => p);
  if (tier >= 3) for (const x of BED_XS) out.push([x, BED_Z]);
  return low ? out.slice(0, 4) : out;
}

// ---- frogs -------------------------------------------------------------------------------------------------------
export const FROGS = 4, FROG_SCARE = 3;
// A frog's sit-spot: the bank at venue >= 1, the mud at venue 0. The bank skips the dock's side. out: [x, z].
export function frogSpot(i, day, venue, out) {
  const a = 0.8 + (i + hash3(day, 300, i) * 0.7) / FROGS * (6.283 - 1.6), r = venue >= 1 ? POND.r + 0.55 + 0.5 * hash3(day, 301, i) : 1 + 4.5 * hash3(day, 301, i);
  out[0] = POND.x + r * Math.sin(a); out[1] = POND.z + r * Math.cos(a);
  return out;
}
const _fs = {}, _FS = { FIRST: 0, EVERY: 0, JITTER: 5, SALT: 0 };
// A blink-hop now and then: it hops 0.3 m out and, next time, back. out: { dx, dz, y, yaw }.
export function frogHop(i, t, day, calm, out) {
  _FS.FIRST = 3 + i; _FS.EVERY = 8 + i; _FS.SALT = 310 + i;
  const sl = slotAt(t, day, _FS, _fs), k = sl ? (sl.u >= 0 ? sl.k + 1 : sl.k) : 0;
  const ang = hash3(day, 320 + i, 1) * 6.283, away = k & 1, f = sl && sl.u >= 0 && sl.u < 0.45 ? sl.u / 0.45 : 1;
  const m = (calm || f >= 1 ? away : away ? f : 1 - f) * 0.3;
  out.dx = Math.sin(ang) * m; out.dz = Math.cos(ang) * m; out.yaw = ang + (away ? 0 : Math.PI);
  out.y = !calm && f < 1 ? 0.14 * Math.sin(Math.PI * f) : 0;
  return out;
}

// ---- the rare visitor --------------------------------------------------------------------------------------------
// Roughly one day in three has one: { id, start, secs } or null. The same on every seat.
const _rare = { day: NaN, venue: NaN, secs: NaN, v: null };   // the last answer: the visitor is asked for every frame
export function rareToday(day, venue, shiftSecs = SHIFT_SECS) {
  if (_rare.day === day && _rare.venue === venue && _rare.secs === shiftSecs) return _rare.v;
  _rare.day = day; _rare.venue = venue; _rare.secs = shiftSecs;
  return _rare.v = rareFor(day, venue, shiftSecs);
}
function rareFor(day, venue, shiftSecs) {
  if (hash(day, 577) >= 0.34) return null;
  const ok = RARE.filter(r => venue >= r.venues[0] && venue <= r.venues[1]);
  if (!ok.length) return null;
  const r = ok[pick(ok.length, day, 578)];
  return { id: r.id, start: (r.from + (r.to - r.from) * hash(day, 579)) * shiftSecs, secs: r.secs };
}
const HERON_AT = [-33, -55.7], TURTLE = route([[-1, -68], [-1.6, -74], [-1, -80]]), OWL_AT = [60, 6.0, -10];
// The visitor's pose at t, or false while it is away. out: { id, x, y, z, yaw, pitch, roll }.
export function rareAt(day, venue, t, out, shiftSecs = SHIFT_SECS) {
  const v = rareToday(day, venue, shiftSecs);
  if (!v) return false;
  const u = t - v.start;
  if (u < 0 || u > v.secs) return false;
  out.id = v.id; out.x = 0; out.y = 0; out.z = 0; out.yaw = 0; out.pitch = 0; out.roll = 0;
  const flip = hash(day, 580) < 0.5 ? -1 : 1;
  if (v.id === 'deer') {                                           // stands, grazes, looks up, bolts north-west
    const look = 20, bolt = look + 3.5;
    out.x = -73; out.z = -58; out.yaw = Math.PI / 2;
    out.pitch = u < look ? 0.25 + 0.1 * Math.sin(u * 0.8) : -0.2;
    if (u > bolt) { const s = u - bolt; out.x = -73 - s * 7; out.z = -58 - s * 5; out.yaw = Math.atan2(-7, -5); out.y = 0.9 * Math.abs(Math.sin(s * 3.3)); out.pitch = 0; }
  } else if (v.id === 'heron') {                                   // very still; one stab; lifts off at the end
    const go = v.secs - 6;
    out.x = HERON_AT[0]; out.z = HERON_AT[1]; out.y = -0.05; out.yaw = 1.0;
    if (u > 40 && u < 41.4) out.pitch = 0.9 * Math.sin(Math.PI * (u - 40) / 1.4);
    if (u > go) { const s = u - go; out.x += s * 2.2; out.z -= s * 1.5; out.y = s * s * 0.5; out.pitch = -0.4; out.yaw = Math.atan2(2.2, -1.5); }
  } else if (v.id === 'fox') {                                     // along the back net, trotting
    out.x = flip * (-55 + u * 3.2 - 5); out.z = -187.5; out.yaw = flip * Math.PI / 2; out.y = 0.04 * Math.abs(Math.sin(u * 7)); out.roll = 0.05 * Math.sin(u * 7);
  } else if (v.id === 'turtle') {                                  // 0.05 m/s: it gets there
    along(TURTLE, u * 0.05 + 0.1, _pt); out.x = _pt.x; out.z = _pt.z; out.yaw = _pt.yaw;
  } else {                                                         // owl: drops in, then turns its whole toy self about
    const arrive = smooth(u / 2);
    out.x = OWL_AT[0]; out.y = OWL_AT[1] - (1 - arrive) * 3; out.z = OWL_AT[2]; out.yaw = Math.PI * 0.5 + 0.9 * Math.sin(u * 0.35); out.pitch = (1 - arrive) * -0.5;
  }
  return true;
}
