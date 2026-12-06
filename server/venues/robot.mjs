// fb4-robot: GERALD, the range robot (web/js/robotrules.js has the rules and the why). Stadium on (venue 3), crew-wide,
// one robot. Stepped here every server tick, re-planned every ROBOT.REPLAN s; never in crew.helpers, so balls, carts and
// MOW-E never knock him down.
import { WASHER, WASHER_HANDLES, FIXTURE_BY_ID, SIM } from '../../web/js/sim.js';
import { ROBOT, ROBOT_DOCK as DOCK, SPRAY, robotOwned, freeSide, crankSpot, crankStep, wantsCrank, walkToward, viaWasher,
  sprayPick, sprayStand, parkedAtReturn } from '../../web/js/robotrules.js';
import { collectDirty } from '../../web/js/dirtrules.js';   // fb4-spray: THE list of things that need spraying (one list, not two)
import { fixtureBuilt } from '../../web/js/bays.js';
import { bossLive } from '../../web/js/mowe.js';

const r2 = v => Math.round(v * 100) / 100;
const fresh = () => ({ x: DOCK.x, z: DOCK.z, yaw: DOCK.yaw, mode: 'idle', job: null, side: null, frac: 0, planT: 0, waitT: 0, linger: 0, washed: 0,
  target: null, sprayed: 0 });
// The spray list's scratch (dirtrules.collectDirty fills reused slots), kept off the module state's JSON-able fields.
// No weird things in it: the owner leaves those to the Rats (fb4 answers).
const scratch = new WeakMap();
function dirty(crew, st) {
  let k = scratch.get(st);
  if (!k) { k = { slots: [], marked: new Set(), parked: new Set(), src: null }; scratch.set(st, k); }
  k.src ??= { fixtures: null, built: null, fixturePos: FIXTURE_BY_ID, carts: null, weird: null, balls: null, county: false };
  k.src.fixtures = crew.fixtures; k.src.built = id => fixtureBuilt(id, crew.openBays()); k.src.carts = crew.carts;
  const n = collectDirty(k.src, k.marked, k.slots);
  k.marked.clear();
  for (let i = 0; i < n; i++) k.marked.add(k.slots[i].key);
  k.parked.clear();   // fb4 answers: the WayMow carts waiting at the return for his hose
  for (let i = 0; i < n; i++) { const s = k.slots[i]; if (s.cart >= 0 && parkedAtReturn(crew.carts[s.cart], SIM.STAND)) k.parked.add(s.key); }
  return { slots: k.slots, n, parked: k.parked };
}
// What a spraying Rat is already at (the "don't bunch up" claim): every listed thing within SPRAY.CLAIM_R of a Rat whose
// spray is on.
function claimedBy(crew, slots, n, now) {
  let out = null;
  for (const p of crew.players.values()) {
    if (!(p.online > 0) || !p.wand || now - (p.washAt ?? 0) > 400) continue;
    for (let i = 0; i < n; i++) if (Math.hypot(slots[i].x - p.x, slots[i].z - p.z) < SPRAY.CLAIM_R) (out ??= new Set()).add(slots[i].key);
  }
  return out;
}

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
  if (side && st.linger > 0 && st.side === side && !(crew.hopper.n <= 0 && pickSpray(crew, st, now))) { st.job = 'linger'; return; }   // the hopper is empty: he waits at his handle a while (unless there is spraying to do)
  st.side = null; st.linger = 0;
  st.job = pickSpray(crew, st, now) ? 'spray' : null;
}
// The most worthwhile dirty thing in the yard no Rat is spraying; keeps his current one while it is still listed, unless a
// WayMow cart is waiting at the return for him (fb4 answers: it only waits CART_HOSE.WAIT s).
function pickSpray(crew, st, now) {
  if (bossLive(crew.mower)) { st.target = null; return false; }   // the boss fight is the crew's (and MOW-E's gunk is never his)
  const { slots, n, parked } = dirty(crew, st);
  let claimed = claimedBy(crew, slots, n, now);
  for (let i = 0; i < n; i++) if (slots[i].cart >= 0 && crew.carts[slots[i].cart]?.driver) (claimed ??= new Set()).add(slots[i].key);   // a driven cart isn't his
  const jump = parked.size > 0 && !parked.has(st.target?.key);
  if (st.target && !jump) for (let i = 0; i < n; i++) if (slots[i].key === st.target.key && !claimed?.has(st.target.key)) { Object.assign(st.target, { x: slots[i].x, z: slots[i].z }); return true; }
  const i = sprayPick(st, slots, n, claimed, parked);
  if (i < 0) { st.target = null; return false; }
  const t = slots[i];
  st.target = { key: t.key, kind: t.kind, x: t.x, z: t.z, r: t.r };
  return true;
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
  if (st.job === 'spray' && st.target) {
    const t = st.target, stand = sprayStand(st, t);
    const goal = viaWasher(st, stand, WASHER);
    const r = walkToward(st, goal, dt, people);
    if (r !== 'there' || goal !== stand) { st.mode = r === 'wait' ? 'wait' : 'walk'; return; }
    st.yaw = Math.atan2(st.x - t.x, st.z - t.z); st.mode = 'spray';
    const p = st.p ??= { id: 'robot', name: ROBOT.NAME, x: 0, z: 0, wand: true, down: 0, washAt: 0, grime: 0, hoseAcc: 0, rinseAcc: 0, shift: { hosed: 0 } };
    p.x = st.x; p.z = st.z; p.washAt = now - dt * 1000;
    if (crew.wash(p, dt * SPRAY.RATE, t.key)) st.sprayed += dt;   // a fixture's id or 'cart<i>' (crew.wash)
    else st.planT = 0;                                   // out of reach, or gone: plan again now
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
  snapshot: (crew, st) => (robotOwned(crew.up) ? { x: r2(st.x), z: r2(st.z), yaw: r2(st.yaw), m: st.mode, ...(st.mode === 'crank' ? { s: st.side } : {}),
    ...(st.mode === 'spray' && st.target ? { tx: r2(st.target.x), tz: r2(st.target.z) } : {}) } : null),
};
