// Autopilot (council round 10 §D, #8): the Stadium's cart row tier 4. An undriven cart drives itself. By default it
// harvests (fb4-auto): it heads for the thickest patch of balls no other cart has claimed (spread.js), sweeps it and
// scoops like a driver at ×0.6, then tips them at the ball return (never a field return: the cart's trips still pass
// the crew bays). Held LB / F at it, it laps the Ping Track instead (its laps count at half: +0.03 crowd), spaced out
// from any other lapping cart. It stops for anyone on foot near its nose, so you can always climb in or hold LB / F at it.
// Pure: no THREE, no DOM, no sim.js (CART numbers are passed in). server/venues/stadium.mjs steps it; test/autopilot.test.mjs.
import { MAP, onTrack, cartBlocked } from './map.js';
import { ballAreas, spreadPick } from './spread.js';

export const AUTO = {
  SPEED: 0.6,         // × the cart's speed (and × the Track's 1.3 on it): "like a driver at ×0.6"
  LAP_LEAD: 7,        // m: it steers at a point this far ahead on the Track's centreline
  STOP_R: 3.2,        // m: someone on foot this close (ahead or beside) and it waits
  HOLD_SECS: 0.6,     // hold LB / F this long at a cart to switch lap <-> harvest (a tap still climbs in)
  SKIP_SECS: 12,      // a ball it can't drive to (the creek, the pond) is skipped this long
  LAP_CROWD: 0.03,    // an autopilot lap: half credit
  WAIT_EVERY: 25,     // fb4-auto (WayMow): s between one cart's "waits politely" feed lines
  RINSE_AT: 0.5,      // playthrough 5 C5: a lapping cart this muddy drives to the return to rinse (mud -> 0 there)
  CLEAN: 0.05,        // Spotless (crew.mjs snaps a hosed cart's mud at or under this to 0)
  DETOUR: 1.5,        // playthrough 5 C6: m past the return's stop radius that its route to the Track swings wide
  MODES: ['harvest', 'lap'],   // fb4-auto: harvest first (the owner: "go to where it notices that there are more balls")
  CLAIM_R: 30,        // m: a cart keeps its patch this far from another cart's (wider than spread.js's 20: carts are big and fast)
  GAP_STOP: 10,       // m round the Track: a lapping cart this close behind another lapping cart waits
  GAP_SLOW: 0.4,      // the slowest a lapping cart crawls while it lets the one ahead open up the gap
};

const T = MAP.TRACK;
export const trackPoint = th => ({ x: T.x + T.a * Math.cos(th), z: T.z + T.b * Math.sin(th) });
export const trackTh = (x, z) => Math.atan2((z - T.z) / T.b, (x - T.x) / T.a);
// The steering point: on the Track, LAP_LEAD m on round the oval (th increasing); off it, the nearest centreline point.
export function lapGoal(x, z) {
  const th = trackTh(x, z);
  if (!onTrack(x, z, 0.5)) return trackPoint(th);
  const r = Math.hypot(T.a * Math.sin(th), T.b * Math.cos(th)) || 1;   // |dP/dth|
  return trackPoint(th + AUTO.LAP_LEAD / r);
}

// Playthrough 5 C6: the second cart's morning pose, half a lap round the Track from where a cart parked at `from`
// joins it, facing the way the laps run (th increasing).
export function halfLapPose(from) {
  const th = trackTh(from.x, from.z) + Math.PI, p = trackPoint(th);
  return { x: p.x, z: p.z, yaw: Math.atan2(T.a * Math.sin(th), -T.b * Math.cos(th)), v: 0 };
}
// Playthrough 5 C6: steer round a circle (the return and the Rats standing at it): if the straight line from c to goal
// passes inside avoid.r, aim at a point avoid.r + DETOUR out on the side the line passes, else the goal itself.
export function detour(c, goal, avoid, world) {
  if (!avoid) return goal;
  const dx = goal.x - c.x, dz = goal.z - c.z, L = Math.hypot(dx, dz);
  if (L < 1e-6 || Math.hypot(c.x - avoid.x, c.z - avoid.z) < avoid.r) return goal;
  const t = Math.max(0, Math.min(1, ((avoid.x - c.x) * dx + (avoid.z - c.z) * dz) / (L * L)));
  const px = c.x + dx * t - avoid.x, pz = c.z + dz * t - avoid.z, d = Math.hypot(px, pz);
  if (d >= avoid.r) return goal;
  const nx = d > 1e-6 ? px / d : -dz / L, nz = d > 1e-6 ? pz / d : dx / L, k = avoid.r + AUTO.DETOUR;
  const w = { x: avoid.x + nx * k, z: avoid.z + nz * k };
  return world !== undefined && cartBlocked(w.x, w.z, world) ? goal : w;
}

// Is the straight drive from (x0, z0) to (x1, z1) clear for a cart (half-metre steps)?
export function clearDrive(x0, z0, x1, z1, world) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.5));
  for (let i = 1; i <= n; i++) if (cartBlocked(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, world)) return false;
  return true;
}

// What it can scoop: a resting ball (not Ball No. 1, sunk, in the creek, aloft or square: squares jam the reels).
// round 11: b.hands is Rats only.
export const canScoop = b => !(!b.rest || b.sunk || b.creek || b.drifting || b.kind === 'one' || b.kind === 'square' || b.kind === 'egg' || b.hands || b.y > 0.4);   // fb4 eggs: a dragon's egg waits for a Rat
// The nearest scoopable ball it hasn't skipped (skip: Map id -> until, seconds). The autopilot itself goes by patches
// (spread.js); the tests still use this.
export function harvestTarget(c, balls, { world, t = 0, skip = new Map() } = {}) {
  let best = null, bd = Infinity;
  for (const b of balls) {
    if (!canScoop(b) || (skip.get(b.id) ?? -1) > t) continue;
    const d = Math.hypot(b.x - c.x, b.z - c.z);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

// Someone on foot near the nose: wait for them.
export const blockedBy = (c, people) => people.some(o => Math.hypot(o.x - c.x, o.z - c.z) < AUTO.STOP_R);
// fb4-auto (WayMow): who it is waiting for (the first one in range), or null.
export const waitingFor = (c, people) => people.find(o => Math.hypot(o.x - c.x, o.z - c.z) < AUTO.STOP_R) ?? null;
// fb4-polish (owner): the WayMow feed line names players only. A cart still stops for hired help, but says no name.
// who: waitFor; players: the crew's players Map (id -> player). The name, or null.
export const waitLineName = (who, players) => (who && players.get(who.id) === who ? who.name ?? null : null);

// Drive c ({ x, z, yaw }) toward goal at speed for dt (cart frame: forward is (-sin yaw, -cos yaw)). Turns at once (a
// cart's 10 Hz pose reads smooth through the view's easing). Returns { moved, there, stuck }.
export function driveToward(c, goal, speed, dt, world) {
  const dx = goal.x - c.x, dz = goal.z - c.z, d = Math.hypot(dx, dz);
  if (d < 0.3) return { moved: 0, there: true, stuck: false };
  c.yaw = Math.atan2(-dx, -dz);
  const step = Math.min(d, speed * dt), nx = c.x + dx / d * step, nz = c.z + dz / d * step;
  if (cartBlocked(nx, nz, world)) return { moved: 0, there: false, stuck: true };
  c.x = nx; c.z = nz;
  return { moved: step, there: d - step < 0.3, stuck: false };
}

// fb4-auto: lapping carts spread out round the oval. th: this cart's Track angle; others: the other lapping carts' angles.
// The laps run th increasing. The gap to the nearest cart ahead, against an even share of the lap, sets the speed: the
// leader runs flat out, a cart closing in behind slows, and one GAP_STOP m behind waits. Two carts drift to opposite
// sides and never nose-to-tail.
export function lapSpacing(th, others) {
  if (!others.length) return 1;
  const want = 2 * Math.PI / (others.length + 1), R = (T.a + T.b) / 2, TAU = 2 * Math.PI;
  let g = Infinity;
  for (const o of others) g = Math.min(g, ((o - th) % TAU + TAU) % TAU);
  if (g * R < AUTO.GAP_STOP) return 0;
  return g >= want ? 1 : AUTO.GAP_SLOW + (1 - AUTO.GAP_SLOW) * g / want;
}

// Round the Ping Track (on it: the steering point ahead, spaced from the other lapping carts; off it: onto it, round
// the return). Returns the metres moved.
function cruise(c, ctx, v) {
  const lg = lapGoal(c.x, c.z), on = onTrack(c.x, c.z, 0.5);
  const k = on ? lapSpacing(trackTh(c.x, c.z), ctx.lappers ?? []) : 1;   // fb4-auto: no nose-to-tail
  return k > 0 ? driveToward(c, on ? lg : detour(c, lg, ctx.avoid, ctx.world), v * k, ctx.dt, ctx.world).moved : 0;   // C6: round the return
}

// One step of an autopilot cart. c: { x, z, yaw, load, tipT } (the crew's cart). a: its autopilot state (newAuto()). ctx: { dt, t, world,
// speed (the cart's own m/s), mul(x, z) (the Track's ×1.3), cap, balls (iterable), people (on foot), stand, reach
// (the unload reach), underReels(c, b), areas (spread.js ballAreas of the scoopable balls: the caller caches them; built
// here if absent), claims ([{x, z}]: the other carts' patches, and driven carts), lappers (the other lapping carts'
// Track angles), returnBusy (another lapping cart is off the Track: on its rinse trip), hose (fb4 answers: Gerald is
// bought: { wait, homeAt }, robotrules CART_HOSE: a muddy cart goes home and waits at the return for his hose) }. Returns { moved, scooped: [balls] (the caller deletes and banks them), waitFor (who it stopped for, or absent) }.
export const newAuto = (mode = 'harvest') => ({ mode, target: null, skip: new Map(), area: null, areaSkip: new Map() });
export function stepAutopilot(c, a, ctx) {
  const out = { moved: 0, scooped: [] };
  if (c.tipT > 0) return out;
  const w = waitingFor(c, ctx.people ?? []);
  if (w) { out.waitFor = w; return out; }   // fb4-auto: the WayMow line names who it waits for (stadium.mjs)
  const v = ctx.speed * AUTO.SPEED * (ctx.mul?.(c.x, c.z) ?? 1);
  const atReturn = ctx.stand && Math.hypot(c.x - ctx.stand.x, c.z - ctx.stand.z) < ctx.reach;
  if (atReturn && c.load <= 0 && (c.mud ?? 0) > 0) {   // playthrough 5 C5: it rinses at the return
    // fb4 answers: with Gerald it waits there for his hose (the spray marks drop as he cleans it), WAIT s at most
    if (ctx.hose && (c.mud ?? 0) > AUTO.CLEAN && (a.hoseT ?? 0) < ctx.hose.wait) { a.hoseT = (a.hoseT ?? 0) + ctx.dt; out.hosing = true; return out; }
    c.mud = 0; out.rinsed = true;
  }
  if (!atReturn) a.hoseT = 0;
  const rinse = (a.mode === 'lap' || (!!ctx.hose && (c.mud ?? 0) >= ctx.hose.homeAt)) && (c.mud ?? 0) >= AUTO.RINSE_AT && !ctx.returnBusy;   // fb4-auto: one rinse trip at a time; fb4 answers: a filthy harvester goes home to Gerald
  const home = ctx.stand && ((c.load > 0 && (c.load >= ctx.cap || a.mode === 'lap')) || rinse);   // full (or back to lapping, or muddy): to the return
  if (home) {
    if (atReturn) return out;       // the return tips it (crew.mjs)
    out.moved = driveToward(c, ctx.stand, v, ctx.dt, ctx.world).moved;
    return out;
  }
  if (a.mode === 'lap') { out.moved = cruise(c, ctx, v); return out; }
  // Harvest (fb4-auto): to the thickest patch no other cart has claimed, then ball by ball through it (the nearest it
  // can drive straight to); a new patch once it's swept. Scoop whatever passes under the reels on the way.
  const balls = Array.isArray(ctx.balls) ? ctx.balls : [...ctx.balls];   // (an iterator is read once)
  let b = a.target != null ? balls.find(o => o.id === a.target) : null;
  if (!b || !canScoop(b)) {
    a.target = null; b = null;
    const ok = o => canScoop(o) && (a.skip.get(o.id) ?? -1) <= ctx.t;
    const areas = typeof ctx.areas === 'function' ? ctx.areas() : ctx.areas ?? ballAreas(balls, canScoop);
    for (let tries = 0; tries < 4 && !a.target; tries++) {
      b = spreadPick(c, a, balls, ok, { areas, claims: ctx.claims ?? [], claimR: AUTO.CLAIM_R, t: ctx.t });
      if (!b) break;
      if (clearDrive(c.x, c.z, b.x, b.z, ctx.world)) a.target = b.id;
      else { a.skip.set(b.id, ctx.t + AUTO.SKIP_SECS); b = null; }
    }
  }
  if (b) {
    const r = driveToward(c, b, v, ctx.dt, ctx.world);
    out.moved = r.moved;
    if (r.stuck) { a.skip.set(b.id, ctx.t + AUTO.SKIP_SECS); a.target = null; }
  } else if (c.load > 0 && ctx.stand) out.moved = driveToward(c, ctx.stand, v, ctx.dt, ctx.world).moved;   // nothing left: tip it
  else out.moved = cruise(c, ctx, v);   // fb4-auto: no patch of its own (or none at all): it cruises the Track till one opens (no lap credit)
  let load = c.load;
  for (const o of balls) {
    if (load >= ctx.cap) break;
    if (!canScoop(o)) continue;
    if (ctx.underReels(c, o) || (a.target === o.id && Math.hypot(o.x - c.x, o.z - c.z) < 2.2)) { out.scooped.push(o); load += o.kind === 'splitter' ? 3 : 1; }
  }
  if (out.scooped.some(o => o.id === a.target)) a.target = null;
  return out;
}

// The next mode when someone holds LB / F at it.
export const nextMode = mode => (mode === 'harvest' ? 'lap' : 'harvest');
// What the other carts keep clear of: this cart's patch, while it harvests one.
export const claimOf = a => (a?.mode === 'harvest' ? a.area : null);
