// Range Rat: the Orbital's shared rules (council round 4, section 3.4 and build item 9): the Lift, orbit shots,
// the EVA, the tether. Pure and DOM-free: the server module (server/venues/orbit.mjs), the view (views/orbit.js) and
// sim.js (which appends TETHER_ROW to SHOP) all read the same numbers from here.
//
// DELIBERATELY does not import sim.js (sim.js imports THIS file for TETHER_ROW: a cycle is a TDZ crash). It reuses
// the Deep End's air rules from dive.js (airStep, diveTiers), which imports nothing.
import { airStep, diveTiers } from './dive.js';
import { MAP } from './map.js';

export const ORBIT = {
  SHOT: 0.10,          // the share of customer shots that go straight up (round 11: 0.05 -> 0.10, debris is the countdown)
  VY: 70,              // m/s, straight up
  LEAVE_Y: 150,        // a ball above this has left: it becomes a debris id
  CAP: 60,             // debris ids kept (a saved Set); a shot past the cap just leaves
  RIDE: 5,             // seconds, up and down
  R: 11,               // m: the EVA disc around the car
  TETHER_EVERY: 8,     // s: the winch clears one
  KPI_AT: 30,          // Orbital Debris = 1 - debris / 30
  SWIM_MUL: 1.2,       // EVA drift speed: your dive tier's swim x this
  EYE0: 1.7,           // m: the camera at the platform
  TOP: MAP.LIFT.TOP,   // m: 120
  BAG_W: 3,            // KIND_W.debris (mirrored; test/orbit.test.mjs pins it)
  PUMP_REACH: 3.4,     // m from the car: "at the Lift" (round 8 #4: the crank is gone; the reach stays for atLift)
  // Round 12 (owner: "the sky never cleared"): the 1,958 are already up there. One piece of that backlog drifts into
  // reach every DRIFT_EVERY s, whatever the customers do, so a crew short of buckets (no filler, few bays) isn't stuck
  // for 7-9 shifts waiting on orbit shots. Not during the Last Bucket (the sky mustn't refill), not in endless.
  DRIFT_EVERY: 12,
  SKY_CLEAR: 15,       // council round 7 #5: Ball No. 1 falls only through a sky this clear (gauge >= 0.50)
};
// The sky gate's banner (the Board and the Last Bucket line): how many pieces still stand between Ball No. 1 and home.
export const skyToClear = n => Math.max(0, (n | 0) - ORBIT.SKY_CLEAR);
export const skyBanner = n => `CLEAR THE SKY · ${skyToClear(n)} UP`;

export const LIFT = { x: MAP.LIFT.x, z: MAP.LIFT.z };
export const TETHER_ROW = {
  id: 'tether', title: 'Orbital tether winch', minVenue: 5, tiers: [
    { name: 'Hands and a prayer', desc: 'Debris is retrieved by hand, in a spacesuit. The suit was sized for someone else.' },
    { name: 'Orbital tether winch', cost: 6_000_000, desc: 'Reels in one piece of debris every 8 s, all shift. A winch on a 120 m tower. Corporate calls it "the tether". The EVA becomes optional.' },
  ],
};
export const tetherTier = up => Math.max(0, Math.min(TETHER_ROW.tiers.length - 1, (up?.tether ?? 0) | 0));
export const hasTether = up => tetherTier(up) >= 1;

// ---- debris ----------------------------------------------------------------------------------------------------
const GOLDEN = 2.39996;       // rad: the golden angle
// Where debris `id` floats, relative to the top of the Lift (x, z in metres east/south of the car, y above the car).
// Deterministic, never streamed: every client and the server agree. Always inside ORBIT.R.
export function debrisSpot(id) {
  const n = Math.abs(Math.floor(+id || 0));
  const a = n * GOLDEN, r = 3 + (n % 7) * 1.2;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: Math.sin(n * 1.7) * 1.5 };
}
// Flat distance from a local EVA position (x, z relative to the car) to debris `id`.
export function debrisDist(id, lx, lz) {
  const s = debrisSpot(id);
  return Math.hypot(s.x - lx, s.z - lz);
}
// ---- the space vacuum (fb4-orbit; owner: "for the orbit, we should have a space vaccuum. so we can pick up the balls in
// the orbital level") --------------------------------------------------------------------------------------------------
// Hold the use button on the EVA: the nozzle sucks debris out of a forward cone into your bag, one piece every EVERY s
// (a press pulls the first at once), several streaming in at a time. It replaced the one-at-a-time grab (2.2 m, a press
// a piece). The server decides what comes in (server/venues/orbit.mjs); the client only says the button is held, renewing
// every RENEW s, and the hold lapses KEEP s after the last word. The bag and the air are unchanged: a full bag rides down.
//   REACH  m: how far the cone reaches (the grab was 2.2)
//   HALF   rad: the cone's half angle, about the way you face (flat: the debris ring is ±1.5 m tall, so pitch is ignored)
//   MOUTH  m: this close, any piece is sucked in whatever the angle (no fiddly aiming at a piece at your elbow)
//   FLY    s: the client's stream: a piece flies from its spot into the nozzle this long, then pops
export const VAC = { REACH: 5, HALF: 0.5, MOUTH: 1.2, EVERY: 0.35, KEEP: 0.8, RENEW: 0.3, FLY: 0.45 };
// The way a yaw faces, flat (the game's yaw: 0 faces -z, a quarter turn left faces -x).
export const yawDir = yaw => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
// Is debris `id` in the cone of a nozzle at (lx, lz) relative to the car, facing `yaw`?
export function inCone(id, lx, lz, yaw, { reach = VAC.REACH, half = VAC.HALF, mouth = VAC.MOUTH } = {}) {
  const s = debrisSpot(id), dx = s.x - lx, dz = s.z - lz, d = Math.hypot(dx, dz);
  if (d > reach) return false;
  if (d <= mouth) return true;
  const f = yawDir(yaw);
  return (dx * f.x + dz * f.z) / d >= Math.cos(half);
}
// The next piece the nozzle takes: the nearest of `ids` in the cone, or null.
export function vacTarget(ids, lx, lz, yaw, opt) {
  let best = null, bd = Infinity;
  for (const id of ids) {
    if (!inCone(id, lx, lz, yaw, opt)) continue;
    const d = debrisDist(id, lx, lz);
    if (d < bd) { bd = d; best = id; }
  }
  return best;
}
// The pull clock. acc < 0: not holding. A press arms it to one pull now; held, it runs; a piece is taken when it
// reaches EVERY. When nothing is in the cone (or the bag is full) the caller keeps it at EVERY with `idle`, so the next
// piece to drift in is taken at once but nothing banks up. -> the new acc.
export const vacArm = acc => (acc < 0 ? VAC.EVERY : acc);
export const vacIdle = acc => Math.min(acc, VAC.EVERY);
// How long to suck `n` pieces that sit in the cone, from the press: (n - 1) x EVERY. Pure, for the tuning notes and tests.
export const vacSecs = n => Math.max(0, (n - 1) * VAC.EVERY);

// A shot that goes up: straight up from where it was launched, nothing sideways.
export const orbitShot = shot => ({ ...shot, vx: 0, vz: 0, vy: ORBIT.VY, curve: 0, orbit: true });
// The live gauge.
export const debrisKpi = n => Math.max(0, Math.min(1, 1 - n / ORBIT.KPI_AT));

// Round 11 (expert #10a): the Orbital is 2 full shifts plus the finale. "1,958 balls remain. They are all in orbit."
// So at the Orbital only what comes down from orbit counts toward Balls Outstanding: each piece of debris brought down
// (the EVA or the tether winch) counts DEBRIS_BALLS (10) balls for a crew of 3+, a little more for a smaller crew
// (DEBRIS_BY_CREW: solo 15; the winch's 1 every 8 s is the same for everyone, so the scaling is mild).
// Balls the customers hit there pay as usual but don't count: they never left Earth. Measured (late.mjs, ladder bot):
// at ORBIT.SHOT 0.10, 4P brings ~90-110 pieces down a shift, 2P ~85, solo ~60-70, so the 1,958 last about 2 full
// shifts and the finale opens shift 3 (4P and solo; 2P ends early in shift 3 or late in shift 2).
export const DEBRIS_BALLS = 10;
export const DEBRIS_BY_CREW = { 1: 15 };
export const debrisBalls = (n, crew = 4) => {
  const c = Math.max(1, Math.floor(Number(crew) || 4));
  return Math.max(0, (n | 0) * (DEBRIS_BY_CREW[c] ?? DEBRIS_BALLS));
};

// ---- the ride and the float --------------------------------------------------------------------------------------
const ease = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
// Camera height for a rider: 'up' rises 1.7 -> 120 over RIDE seconds, 'out' sits at the top, 'down' falls back.
export function rideHeight(ph, t) {
  const k = ease(t / ORBIT.RIDE), span = ORBIT.TOP - ORBIT.EYE0;
  if (ph === 'up') return ORBIT.EYE0 + span * k;
  if (ph === 'down') return ORBIT.EYE0 + span * (1 - k);
  return ORBIT.TOP;
}
// How "in space" the ride is, 0..1 (the sky fades to stars as this rises; the fog pushes out).
export const spaceness = h => ease((h - 20) / (ORBIT.TOP - 20));

// Keep an EVA position inside the disc around the car. Mutates and returns p.
export function clampDisc(p) {
  const dx = p.x - LIFT.x, dz = p.z - LIFT.z, d = Math.hypot(dx, dz);
  if (d > ORBIT.R) { p.x = LIFT.x + dx * ORBIT.R / d; p.z = LIFT.z + dz * ORBIT.R / d; }
  return p;
}
export const atLift = (p, r = ORBIT.PUMP_REACH) => Math.hypot(p.x - LIFT.x, p.z - LIFT.z) <= r;
export const evaSwim = tier => tier.swim * ORBIT.SWIM_MUL;

// One step of a spacewalker's oxygen: the dive tier's air, no Deep End drain (the Lift is nowhere near it). Council
// round 8 #4: no platform crank (it never ran short); gain stays for the pure rule's sake. Returns { air, gasp }.
export function evaStep({ air, dt, tier, gain = 0 }) {
  return airStep({ air, dt, tier, x: LIFT.x, z: LIFT.z, gain });
}
export { diveTiers };
