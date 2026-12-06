// fb4-robot: GERALD, the range robot (owner: "can we also add a robot that helps crank the ball washer, and walks a round
// and sprays stuff? this should be an expensive upgrade, like the self driving cars").
//
// A crew row at the Stadium, priced next to the Autopilot. Once owned, Gerald (one robot, crew-wide) works the yard by
// himself during the shift:
//   1. CRANK: with dirty balls waiting in the washer's hopper, he walks to a free crank handle (one no Rat is at) and
//      turns it at ROBOT.CRANK balls a second, about a third of a Rat's best (2.5). Rats on the handles still add theirs.
//   2. SPRAY: otherwise he walks the yard to the most worthwhile muddy thing in reach of the yard and hoses it at a modest
//      rate (fixtures and carts through crew.wash). Never MOW-E's gunk, and never the weird things (the owner, fb4
//      answers: those are the Rats' finds). A WayMow cart parked at the ball return comes first: with Gerald bought, a
//      muddy one drives home, tips, and waits there for his hose (CART_HOSE) instead of rinsing itself.
//   3. IDLE: nothing to do, he goes back to his dock by the washer.
// He is never knocked down, and he waits for anyone on foot in front of him.
//
// Pure: no THREE, no DOM, and NOT sim.js (sim.js imports ROBOT_ROW from here: a cycle is a TDZ crash). The positions it
// needs come in as arguments. Server: server/venues/robot.mjs. View: web/js/views/robot.js. Tests: test/robotrules.test.mjs.

export const ROBOT_ROW = {
  id: 'robot', title: 'Range robot', minVenue: 3, needs: 'washer', tiers: [
    { name: 'No robot', desc: 'The crew cranks and sprays everything by hand.' },
    { name: 'GERALD, range robot', cost: 300000, desc: 'Cranks the ball washer at a third of a Rat’s speed, then walks the yard hosing muddy things. Never knocked down. He stops for Rats.' },
  ],
};
// His dock: east of the washer's R handle, out of the return's queue and clear of the cart park (z 10).
export const ROBOT_DOCK = Object.freeze({ x: 30.6, z: 6.2, yaw: Math.PI * 0.75 });
export const robotOwned = up => (up?.robot ?? 0) >= 1;
// fb4-polish (owner asked for Gerald's animation; the Xbox runs Low): how near the camera he animates in full. Past it
// only his position and heading move. His animations are transforms on a few merged parts, so Low keeps the near ones.
export const ROBOT_ANIM_M = Object.freeze({ high: 40, low: 20 });
export const robotAnimates = (d2, low) => d2 <= (low ? ROBOT_ANIM_M.low : ROBOT_ANIM_M.high) ** 2;

export const ROBOT = {
  NAME: 'Gerald',
  WALK: 2.0,          // m/s: slower than a teenager (3.4), much slower than a Rat (4.2)
  CRANK: 0.8,         // balls a second at one handle (a Rat: up to 2.5, or 1 just holding it)
  CRANK_AT: 6,        // dirty balls in the hopper before he leaves other work to crank
  STOP_R: 1.8,        // m: someone on foot this close and in front of him: he waits
  AHEAD: 0.35,        // ...in front: the cosine of the angle off his heading
  OVERLAP: 0.6,       // m: someone closer than this is standing in him (a Rat on his handle): he walks off, he doesn't wait
  STEP_ASIDE: 2.5,    // s waiting before he walks round them
  ROUND_SECS: 1.4,    // s he walks round: his heading turned ROUND_TURN away from the one in his way
  ROUND_TURN: 1.2,    // rad
  REPLAN: 1,          // s between two re-plans
  LINGER: 12,         // s he stays at his handle once the hopper is empty (an auto washer empties it fast: no pacing to and fro)
  ARRIVE: 0.35,       // m: close enough to a walk goal
  HANDLE_OUT: 0.1,    // m past a Rat's crank spot (he is a little wider than a Rat)
  RAT_AT_HANDLE: 1.8, // m: a Rat this close to a handle has it
  RAT_LEFT_MS: 400,   // a Rat's crank this recent has the handle too
};

// ---- the crank ---------------------------------------------------------------------------------------------------------
// The handle he takes: one no Rat stands at or cranked in the last RAT_LEFT_MS. Keeps his current side while it stays
// free. handles: { L: {x,z}, R: {x,z} }; rats: [{x,z}] on foot; cranking: crew.cranking ({ L: { id, at }, ... }).
export function freeSide(handles, rats, cranking, now, keep = null) {
  const taken = s => (rats ?? []).some(p => Math.hypot(p.x - handles[s].x, p.z - handles[s].z) < ROBOT.RAT_AT_HANDLE)
    || (cranking?.[s] && cranking[s].id !== 'robot' && now - cranking[s].at < ROBOT.RAT_LEFT_MS);
  if (keep && !taken(keep)) return keep;
  for (const s of ['R', 'L']) if (!taken(s)) return s;   // R first: the side nearer his dock
  return null;
}
// Where he stands to crank a side: out past the Rat's spot, facing the washer. handles as above; washer: {x, z}.
export function crankSpot(handles, washer, side) {
  const h = handles[side], dx = h.x - washer.x, dz = h.z - washer.z, d = Math.hypot(dx, dz) || 1;
  const x = h.x + dx / d * ROBOT.HANDLE_OUT, z = h.z + dz / d * ROBOT.HANDLE_OUT;
  return { x, z, yaw: Math.atan2(x - washer.x, z - washer.z) };   // forward (-sin, -cos) points at the washer
}
// The washer's box is in his way (say from one handle to the other): if the straight line from `from` to `to` passes
// within WASHER_R of it, the next goal is a point round its side (the field side, -z, when the line runs dead through
// the middle). Else `to` itself.
export const WASHER_R = 0.9;
export function viaWasher(from, to, washer) {
  const dx = to.x - from.x, dz = to.z - from.z, L2 = dx * dx + dz * dz;
  if (L2 < 1e-9 || Math.hypot(from.x - washer.x, from.z - washer.z) < WASHER_R) return to;
  const t = Math.max(0, Math.min(1, ((washer.x - from.x) * dx + (washer.z - from.z) * dz) / L2));
  const px = from.x + dx * t - washer.x, pz = from.z + dz * t - washer.z, d = Math.hypot(px, pz);
  if (d >= WASHER_R || t >= 1) return to;
  const nx = d > 0.05 ? px / d : 0, nz = d > 0.05 ? pz / d : -1, k = WASHER_R + 0.7;
  return { x: washer.x + nx * k, z: washer.z + nz * k };
}
// One tick of cranking: returns { frac, whole }: whole balls washed now, the fraction carried.
export function crankStep(frac, dt) {
  const f = (frac ?? 0) + ROBOT.CRANK * Math.max(0, dt);
  const whole = Math.floor(f + 1e-9);
  return { frac: f - whole, whole };
}
// Does the washer want him? n: dirty balls waiting; already: he is cranking now (he keeps on until it is empty).
export const wantsCrank = (n, already, ok = true) => ok && n > 0 && (already || n >= ROBOT.CRANK_AT);

// ---- walking -----------------------------------------------------------------------------------------------------------
// Is someone on foot close in front of him? r: { x, z, yaw }; people: [{x, z}].
export function blockedBy(r, people) {
  const fx = -Math.sin(r.yaw), fz = -Math.cos(r.yaw);
  for (const o of people ?? []) {
    const dx = o.x - r.x, dz = o.z - r.z, d = Math.hypot(dx, dz);
    if (d < ROBOT.OVERLAP || d > ROBOT.STOP_R) continue;   // already on top of him: walking off is the fix
    if ((dx * fx + dz * fz) / d > ROBOT.AHEAD) return o;
  }
  return null;
}
// Walk r toward goal for dt. Mutates r { x, z, yaw, waitT }. Returns 'there' | 'walk' | 'wait' | 'aside'.
// Waiting longer than STEP_ASIDE, he walks round them: ROUND_SECS on a heading turned away from their side, then on.
export function walkToward(r, goal, dt, people) {
  const dx = goal.x - r.x, dz = goal.z - r.z, d = Math.hypot(dx, dz);
  if (d <= ROBOT.ARRIVE) { r.waitT = 0; return 'there'; }
  const step = Math.min(d, ROBOT.WALK * dt);
  if (r.roundT > 0) {                              // walking round someone
    r.roundT -= dt;
    r.yaw = Math.atan2(-dx, -dz) + r.roundDir * ROBOT.ROUND_TURN;
    r.x += -Math.sin(r.yaw) * step; r.z += -Math.cos(r.yaw) * step;
    return 'aside';
  }
  r.yaw = Math.atan2(-dx, -dz);
  const o = blockedBy(r, people);
  if (o) {
    r.waitT = (r.waitT ?? 0) + dt;
    if (r.waitT < ROBOT.STEP_ASIDE) return 'wait';
    // Turn away from their side: cross > 0 is someone on his right, so he turns left (yaw up), and the other way round.
    const cross = -Math.sin(r.yaw) * (o.z - r.z) - -Math.cos(r.yaw) * (o.x - r.x);
    r.roundDir = cross > 0 ? 1 : -1; r.roundT = ROBOT.ROUND_SECS; r.waitT = 0;
    return 'aside';
  }
  r.waitT = 0;
  r.x += dx / d * step; r.z += dz / d * step;
  return d - step <= ROBOT.ARRIVE ? 'there' : 'walk';
}

// ---- his words (each 8 words or fewer, and each says what he does) -----------------------------------------------------
// The feed, at most one line every LINE_GAP s per client: the first crank of a shift, and a Rat in his way.
export const LINE_GAP = 40;
export const LINES = Object.freeze({
  crank: ['Gerald: "Cranking. Please hold."', 'Gerald: "Turning the handle. Gerald loves handles."'],
  stop: ['Gerald: "Excuse me. Gerald coming through."', 'Gerald: "Pardon. Gerald will wait."'],
});
// A thing he hosed Spotless, in the feed: "Gerald hosed mat 4. Spotless." (cartN: "a cart").
export const robotSpotless = target => `Gerald hosed ${/^cart\d?$/.test(target ?? '') ? 'a cart' : /^mat\d+$/.test(target ?? '') ? 'mat ' + (+target.slice(3) + 1) : target === 'stand' ? 'the ball return' : 'the ' + (target ?? 'sign')}. Spotless.`;
export const lineFor = (kind, n) => { const l = LINES[kind]; return l ? l[Math.abs(n | 0) % l.length] : null; };

// ---- the spray round -----------------------------------------------------------------------------------------------------
// He sprays what the crew's dirty list (dirtrules.js collectDirty, the one list of things that need spraying) holds, in
// the yard only (z > YARD_Z: the mats, the sign, the return, parked carts), never MOW-E, never the weird things (fb4
// answers: the owner leaves those to the Rats). slots: that list's entries ({ key, kind, x, z, r }), n of them.
// claimed: keys a spraying Rat is already at. parked: cart keys waiting at the return for him (they go first: they
// only wait CART_HOSE.WAIT s). Best: the most worthwhile (a mat's mud costs customers; a cart, the Clean %), less
// SPRAY_PER_M a metre away.
export const SPRAY = {
  YARD_Z: -12,        // m: nothing further out than this (he is not a field robot)
  STAND: 3.2,         // m: he stands this far from what he sprays
  RATE: 0.5,          // × one Rat's spray at the crew's nozzle
  PER_M: 0.02,        // score lost a metre away
  CLAIM_R: 9,         // m: a Rat spraying this close to a thing has it
  WORTH: { fix: 1, cart: 0.7, parked: 1.5 },   // no 'weird': never the washables (fb4 answers)
};
// fb4 answers (owner): a WayMow cart at the ball return is his. AT: m from the return's centre that counts as parked there
// (the cart tips inside SIM.STAND_REACH + 2.5 = 6 m); WAIT: s a muddy one waits for him before it rinses itself (his
// hose takes about 25 s on a filthy cart: SPRAY.RATE x WASH.RATE 0.08 a second, plus his walk over);
// HOME_AT: the mud that sends a harvesting WayMow cart home to him (a lapping one already goes at AUTO.RINSE_AT).
export const CART_HOSE = Object.freeze({ AT: 6.5, WAIT: 40, HOME_AT: 0.9 });
export const parkedAtReturn = (c, stand) => !!c && !c.driver && !!c.auto && Math.hypot(c.x - stand.x, c.z - stand.z) < CART_HOSE.AT;
export function sprayPick(r, slots, n, claimed = null, parked = null) {
  let best = -1, bs = -Infinity;
  for (let i = 0; i < n; i++) {
    const s = slots[i], w = parked?.has(s.key) ? SPRAY.WORTH.parked : SPRAY.WORTH[s.kind];
    if (w == null || s.z <= SPRAY.YARD_Z || claimed?.has(s.key)) continue;
    const sc = w - Math.hypot(s.x - r.x, s.z - r.z) * SPRAY.PER_M;
    if (sc > bs) { bs = sc; best = i; }
  }
  return best;
}
// Where he stands to spray a thing: STAND m from it on his own side (a mat: behind it, on the yard side), facing it.
export function sprayStand(r, s) {
  let dx = r.x - s.x, dz = r.z - s.z, d = Math.hypot(dx, dz);
  if (d < 0.2 || (s.kind === 'fix' && /^mat/.test(s.key))) { dx = 0; dz = 1; d = 1; }   // a mat: from behind the line, never in the customers' fire
  const k = SPRAY.STAND + (s.r ?? 0) * 0.5;
  const x = s.x + dx / d * k, z = s.z + dz / d * k;
  return { x, z, yaw: Math.atan2(x - s.x, z - s.z) };
}
