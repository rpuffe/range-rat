// fb4-robot: GERALD, the range robot (web/js/robotrules.js has the rules and the why). Stadium on (venue 3), crew-wide,
// one robot. Stepped here every server tick, re-planned every ROBOT.REPLAN s; never in crew.helpers, so balls, carts and
// MOW-E never knock him down.
import { WASHER, WASHER_HANDLES } from '../../web/js/sim.js';
import { ROBOT, ROBOT_DOCK as DOCK, robotOwned, freeSide, crankSpot, crankStep, wantsCrank, walkToward, viaWasher } from '../../web/js/robotrules.js';

const r2 = v => Math.round(v * 100) / 100;
const fresh = () => ({ x: DOCK.x, z: DOCK.z, yaw: DOCK.yaw, mode: 'idle', job: null, side: null, frac: 0, planT: 0, waitT: 0, linger: 0, washed: 0 });

// Everyone on foot he should not walk into: Rats (not driving, not down, not diving) and the teenagers.
function onFoot(crew) {
  const out = [];
  for (const p of crew.players.values()) if (p.online > 0 && !(p.down > 0) && !p.diving && !crew.driving(p)) out.push(p);
  for (const h of crew.helpers ?? []) if (!(h.down > 0)) out.push(h);
  return out;
}

function plan(crew, st, rats, now) {
  const ok = crew.bd?.machine !== 'washer' && (crew.up.washer ?? 0) >= 1;
  const side = freeSide(WASHER_HANDLES, rats, crew.cranking, now, st.side);
  if (side && wantsCrank(crew.hopper.n, st.job === 'crank' || st.linger > 0, ok)) { st.job = 'crank'; st.side = side; return; }
  if (side && st.linger > 0 && st.side === side) { st.job = 'linger'; return; }   // the hopper is empty: he waits at his handle a while
  st.job = null; st.side = null; st.linger = 0;
}

function step(crew, st, dt) {
  const now = crew.now(), people = onFoot(crew);
  const rats = people.filter(p => !p.helper);
  if (st.job === 'linger' && (st.linger -= dt) <= 0) st.planT = 0;
  if ((st.job === 'crank' || st.job === 'linger') && freeSide(WASHER_HANDLES, rats, crew.cranking, now, st.side) !== st.side) st.planT = 0;   // a Rat took his handle
  if ((st.planT -= dt) <= 0) { st.planT = ROBOT.REPLAN; plan(crew, st, rats, now); }
  if (st.job === 'crank' || st.job === 'linger') {
    const spot = crankSpot(WASHER_HANDLES, WASHER, st.side);
    const goal = viaWasher(st, spot, WASHER);   // round the box, not through it
    const r = walkToward(st, goal, dt, people);
    if (r !== 'there' || goal !== spot) { st.mode = r === 'wait' ? 'wait' : 'walk'; return; }
    st.x = spot.x; st.z = spot.z; st.yaw = spot.yaw;
    if (st.job === 'linger') { st.mode = 'idle'; return; }
    st.mode = 'crank';
    const c = crankStep(st.frac, dt);
    st.frac = c.frac;
    if (c.whole > 0) { crew.washBalls(c.whole, 'robot'); st.washed += c.whole; }
    crew.cranking = crew.cranking ?? {};
    crew.cranking[st.side] = { id: 'robot', at: now, rate: ROBOT.CRANK };   // the handle spins at his rate (crew.snapshot)
    if (crew.hopper.n <= 0) { st.job = 'linger'; st.linger = ROBOT.LINGER; }
    return;
  }
  const r = walkToward(st, DOCK, dt, people);
  if (r === 'there') { st.mode = 'idle'; if (Math.hypot(st.x - DOCK.x, st.z - DOCK.z) < ROBOT.ARRIVE) st.yaw = DOCK.yaw; }
  else st.mode = r === 'wait' ? 'wait' : 'walk';
}

export default {
  id: 'robot',
  venue: 3,
  init: () => fresh(),
  startShift(crew, st) { Object.assign(st, fresh()); },
  tick(crew, st, dt) {
    if (!robotOwned(crew.up)) return;
    if (!crew.working()) { st.mode = 'idle'; st.job = null; return; }
    step(crew, st, dt);
  },
  // s.mods.robot: { x, z, yaw, m: 'idle' | 'walk' | 'wait' | 'crank' | 'spray', s: his crank side }. Null until owned.
  snapshot: (crew, st) => (robotOwned(crew.up) ? { x: r2(st.x), z: r2(st.z), yaw: r2(st.yaw), m: st.mode, ...(st.mode === 'crank' ? { s: st.side } : {}) } : null),
};
