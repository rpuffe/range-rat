// MOW-E, the Club's autonomous mower (council round 3, 3.5). Pure shared rules, no DOM.
// Gary's pattern: a scheduled mover with a telegraph. The twist: it helps (it rakes a lane
// of balls into a windrow) and it flattens anyone standing in the lane.
//
// State (plain JSON, safe to snapshot as-is except `hit`, use mowerSnap()):
//   { phase: 'warn'|'drive'|'done', t, lane, x, z, yaw, blocked, hit: [ids], raked: n }
// Space: the mower crosses +x at z = lane. Windrow goes to lane + RAKE_OFFSET (toward the mats).
import { clubOpen } from './clubdays.js';   // round 11: MOW-E from Club day 3

export const MOWER = {
  FROM_VENUE: 1,            // the Range Club
  FROM_DAY: 2,              // day 2 at the venue (venueDay)
  AT: 0.25,                 // of the shift
  WARN_SECS: 12,
  SPEED: 4,                 // m/s
  LANES: [-24, -36, -120, -156, -166, -178],   // clear Dimples Rock (>= 3.8 m), the tractor and the Tiered bowls
  LANE_NAMES: ['the Short Grass', 'Short of Red', 'the Tractor', 'the Rock', 'the Long Grass', 'the Back Net'],   // after the landmarks, so a crew can call it
  RAKE_OFFSET: 2.4,         // windrow lands at lane + this, keeping x
  RAKE_HALF: 2,             // balls within +-2 m of the lane get raked
  JITTER: 0.3,              // +- m on the windrow's z
  KNOCK_R: 1.3,             // Rats and helpers this close are knocked flat
  CART_STOP: 3,             // stop and honk while the cart is within this of the mower
  SHED: { x: -58, z: 4 },
  X0: -64, X1: 64,
};
export const MOWER_DRIVE_SECS = (MOWER.X1 - MOWER.X0) / MOWER.SPEED;   // 32

const rake = b => b && !b.sunk && !b.creek && !b.drift && !b.drifting && !b.treasure && b.kind !== 'one' && b.kind !== 'treasure';
const balls_ = balls => (balls instanceof Map ? [...balls.values()] : balls ? [...balls] : []);

// Should MOW-E start now? venueDay is 1-based days spent at this venue. Once a shift.
export function mowerDue({ venue, venueDay, shiftT, shiftSecs, mower, endless = false }) {
  return !mower && !endless && venue >= MOWER.FROM_VENUE && venueDay >= MOWER.FROM_DAY && clubOpen('mower', venue, venueDay) && shiftT >= shiftSecs * MOWER.AT;   // round 11: Club day 3
}

// The lane is the candidate with the most resting, rakeable balls within +-RAKE_HALF.
// Ties (including all-zero) go to rng. rng: () => [0,1).
export function pickLane(balls, rng = Math.random) {
  const bs = balls_(balls).filter(b => b.rest && rake(b));
  let best = [], most = -1;
  for (const z of MOWER.LANES) {
    const n = bs.reduce((s, b) => s + (Math.abs(b.z - z) <= MOWER.RAKE_HALF ? 1 : 0), 0);
    if (n > most) { most = n; best = [z]; } else if (n === most) best.push(z);
  }
  return best[Math.min(best.length - 1, Math.floor(rng() * best.length))];
}

export function newMower(balls, rng = Math.random) {
  const lane = pickLane(balls, rng);
  return { phase: 'warn', t: MOWER.WARN_SECS, lane, x: MOWER.SHED.x, z: MOWER.SHED.z, yaw: -Math.PI / 2, blocked: false, hit: [], raked: 0 };
}

// Where is it? With no t: the state's own position (warn: rolling out of the shed to the
// lane's start over the warning; drive/done: the integrated x). With t (seconds since the drive
// began): the ideal unobstructed position, handy for tests and client smoothing.
export function mowerPos(s, t) {
  if (t != null) {
    const d = Math.max(0, Math.min(1, t / MOWER_DRIVE_SECS));
    return { x: MOWER.X0 + (MOWER.X1 - MOWER.X0) * d, z: s.lane };
  }
  if (s.phase === 'warn') {
    const k = 1 - Math.max(0, s.t) / MOWER.WARN_SECS;
    return { x: MOWER.SHED.x + (MOWER.X0 - MOWER.SHED.x) * k, z: MOWER.SHED.z + (s.lane - MOWER.SHED.z) * k };
  }
  return { x: s.x, z: s.z };
}

// Advance one tick. Mutates the mower state only; the caller applies the results:
//   raked:   [{id, x, z}] balls to move (set rest, zero velocity); emit {t:'rake', ids, z: lane+RAKE_OFFSET}
//   knocked: [ids] -> knockDown(p, 'mower'), stats.runOver++
//   honk:    true on the tick a cart first blocks it -> events.push({t:'honk'})
//   phaseChange: 'drive' | 'done' | null (events.push({t:'mower', phase}))
// players: iterable of {id, x, z, down?, driving?} (Rats and helpers). carts: [{x, z}] (the fleet: any of them
// blocks it), or the legacy cart: {x, z} or null.
export function stepMower(s, dt, { balls, players, cart, carts = cart ? [cart] : [], rng = Math.random } = {}) {
  const out = { raked: [], knocked: [], honk: false, phaseChange: null };
  if (!s || s.phase === 'done') return out;
  if (s.phase === 'warn') {
    s.t -= dt;
    const p = mowerPos(s); s.x = p.x; s.z = p.z;
    if (s.t <= 0) { s.phase = 'drive'; s.t = 0; s.x = MOWER.X0; s.z = s.lane; s.yaw = -Math.PI / 2; out.phaseChange = 'drive'; }
    return out;
  }
  // drive
  s.t += dt;
  const was = s.blocked;
  s.blocked = carts.some(c => c && Math.hypot(c.x - s.x, c.z - s.z) < MOWER.CART_STOP && c.x >= s.x - 0.5);
  if (s.blocked) { if (!was) out.honk = true; return out; }
  s.x = Math.min(MOWER.X1, s.x + MOWER.SPEED * dt);
  const rz = s.lane + MOWER.RAKE_OFFSET;
  for (const b of balls_(balls)) {
    if (!b.rest || !rake(b)) continue;
    if (Math.abs(b.z - s.lane) > MOWER.RAKE_HALF) continue;
    if (b.x > s.x) continue;       // not reached yet
    out.raked.push({ id: b.id, x: b.x, z: rz + (rng() - 0.5) * 2 * MOWER.JITTER });
  }
  s.raked += out.raked.length;
  for (const p of players || []) {
    if (!p || p.down > 0 || p.driving || s.hit.includes(p.id)) continue;
    if (Math.hypot(p.x - s.x, p.z - s.z) < MOWER.KNOCK_R) { s.hit.push(p.id); out.knocked.push(p.id); }
  }
  if (s.x >= MOWER.X1) { s.phase = 'done'; out.phaseChange = 'done'; }
  return out;
}

// What the clients see.
export const mowerSnap = s => s ? { phase: s.phase, t: s.t, lane: s.lane, x: s.x, z: s.z, yaw: s.yaw, blocked: s.blocked } : null;
// The lane's landmark name, "the Tractor"; falls back to the coordinate for a lane that is not in LANES.
export const laneName = lane => { const i = MOWER.LANES.indexOf(lane); return i >= 0 ? MOWER.LANE_NAMES[i] : `z ${lane}`; };
export const mowerBoard = s => s && s.phase === 'warn' ? `MOW-E · BY ${laneName(s.lane).toUpperCase()} · 0:${String(Math.max(0, Math.ceil(s.t))).padStart(2, '0')}` : null;

// =====================================================================================================================
// MOW-E the boss (council round 11 #1, rebuilt by fb2-washer), the tame pet after it, and "MOW-E 2.0", the Stadium encore.
// A pure phase machine (no DOM, no RNG): server/crew.mjs stepMowe runs it, mower.js draws bossSnap / tameSnap. The legacy daily
// pass above stays for its tests and for BOSS.ON = 0 (the seam golden).
//
// THE STORY: Corporate hands the crew a backpack pressure washer (the hand item, Ⓨ) and MOW-E, caked in gunk, goes wild. It
// is not evil, it is stuck and panicking. The crew dodges its attacks and washes it clean; clean, it is happy and grateful (it
// coughs up what it swallowed, then drives home a friendly mower and works for you from then on). The crew was there to help.
//
// Boss state (plain JSON): { kind: 'boss', phase: 'warn'|'hunt'|'tamed'|'fled', t, ph, ft, cap, gunk, ... }
//   warn     15 s build-up in the shed (the PA, the Board countdown, the striped near lanes, speeding beeps)
//   hunt     the fight: gunk 1 -> 0. Each cycle is charge, laser volley, then a cough (a safe breather). Spray it to clean it.
//   tamed    the win ("clean"): s.out 'happy' (it spins and honks) -> 'home' (it drives to its shed) -> 'gone'
//   fled     DORMANT: nothing reaches it (you cannot fail); the loss code stays for the old tests and saves
// Yaw: as the legacy mower and the Rats (atan2(-dx, -dz)): forward is (-sin yaw, -cos yaw).
// =====================================================================================================================
const D2R = Math.PI / 180;
export const BOSS = {
  ON: 1,                    // 0: no boss and no tame pass, the legacy daily pass (the seam goldens' "boss off" run)
  CLUB: 1, STADIUM: 3,      // venue indices
  CLUB_DAY: 3,              // Club venue day 3: the backpack washer arrives and MOW-E goes wild (CLUB_DAY.mower)
  STADIUM_DAY: 2,           // the encore: the first Stadium day >= 2 that isn't Promotion Day
  AT: 0.30,                 // of the shift: the encore's build-up (126 s of 420)
  PACK_LEAD: 6,             // s into the Club day 3 shift: the backpack arrives, then MOW-E's build-up starts
  WARN: 15,                 // the build-up
  LANES: [-14, -24, -36], X0: -36, X1: 56,          // the near lanes (z) and their run (x): the build-up's hazard stripes, the intro's first lane
  BOX: { x0: -24, x1: 56, z0: -56, z1: -6 },        // where it may drive once out (clear of the mats, the pond, the creek, the rails)
  HOSE: { x: 36, z: 3, r: 80 },                      // ...and never further than this from the washer station
  SEEK_R: 6,                // richest(): the tame pet's spot search radius
  SHED: { x: -58, z: 4 },   // MAP.MOWER_SHED
  POND: { x: -12, z: -78, r: 8 },   // MAP.POND (the tame pet's passes keep out of it; test/boss.test.mjs checks it matches)
  BURST: 7,                 // m/s out of the shed to the first lane
  EAT_R: 4,                 // m: a resting ball this close can go in the catcher (it vacuums them as it charges)...
  EAT_EVERY: 0.3,           // ...one every 0.3 s...
  CATCHER: 30,              // ...until it's full: a win coughs up at most 30 of them (x1.5 each)
  KNOCK_R: 1.3, KNOCK_R_SOLO: 1.0, IMMUNE: 4,
  TURN: 120 * D2R,
  RING_BACK: 2.4,           // the catcher coughs the balls up this far behind it
  // The win: the catcher coughs everything it swallowed on the spot (a resting MOW-E ball worth x1.5, the bell banks leftovers
  // x1); a gold ball per Rat (at most 5) as thanks; Corporate's bounty, 10 x BV.
  PAYX: 1.5, GOLD: 5, GOLD_R: 6, FOUNT_R: 8, BOUNTY: 10,
  CATCHER_3P: 24,           // the catcher's cap at 3P+
  PROMO_AT: 60 / 420,       // MOW-E 2.0 crashes Promotion Day at T-6:00 (right after the morning), so the day runs crash -> Gary -> Stretch
  SETTLE: 11,               // Gary's warn waits this long after the fight ends (bossSettled)
  MOWED_GAP: 20,            // "Flattened again!" at most once per this many seconds
  STANDS_EXIT: { x: -78, z: -70 },   // the dormant loss: it drives off through the left stands
  HOME: 5, AFTER: 30,       // the outro's drive home (m/s); how long the Board keeps its banner
  ENCORE_SPEED: 1.1,
  // The fight (fb2-washer). GUNK_BY_N is the spray-seconds the crew needs together (x the nozzle's washRate), by crew size
  // [-, 1P..6P]. A cycle is: charge at the next Rat (rev, then a straight dash at where they stood), a laser volley at the next
  // Rat (a telegraphed aim, a locked line, then the beams), then a COUGH: it stands still and splutters, no attacks (a safe
  // window to get in and spray). The attacks ramp with the fight's clock (RAMP s). You cannot fail: at SAFE_BY_N s, or the
  // bell, MOW-E shakes the last of the gunk off by itself.
  GUNK_BY_N: [30, 30, 45, 62, 80, 90, 100],
  SAFE_BY_N: [120, 120, 120, 125, 130, 130, 135],
  COUGH_T: [4, 3],
  RAMP: 60,
  HAPPY: 3.5,               // s it spins and honks when clean, before it drives home
  REV_T: [1.0, 0.6], REV_LOCK: 0.3, CHARGE: [6.5, 9], CHARGE_MAX: 2.4, CHARGE_OVER: 3,   // the dash locks its aim 0.3 s before it goes
  AIM_T: [1.7, 1.1], AIM_LOCK: 0.6, FIRE_T: 0.5, LASER_HALF: 0.9, LASER_LEN: 70, FAN: 0.6,   // the laser: lines show for AIM_T, the last AIM_LOCK s they stand still
  AIM_TURN: 200 * D2R, REV_TURN: 240 * D2R, INTRO_PAUSE: 1.5,
  BODY_R: 1.2,              // m added to the washer's reach: MOW-E is a big target
  TIDY: 1.5,                // the bounty x1.5 for a tidy crew (at most one knockdown each)
};
const lerp = (r, [a, b]) => a + (b - a) * Math.max(0, Math.min(1, r));
// The safety cap (s) and the spray-seconds the crew needs, by crew size.
export const fightSecs = n => BOSS.SAFE_BY_N[Math.max(1, Math.min(6, Math.floor(Number(n) || 1)))];
export const gunkSecs = n => BOSS.GUNK_BY_N[Math.max(1, Math.min(6, Math.floor(Number(n) || 1)))];
// How many laser beams at this progress (0..1): 1, then 2, then 3 (a crew of 1–2 tops out at 2).
export const beamCount = (r, n = 4) => Math.min(n <= 2 ? 2 : 3, r < 0.34 ? 1 : r < 0.67 ? 2 : 3);
export const beamOffsets = nb => nb <= 1 ? [0] : nb === 2 ? [0, BOSS.FAN] : [-BOSS.FAN, 0, BOSS.FAN];
// The tame pet, at every venue from the morning after the boss. Council round 12 #5d: three passes a shift (20 %, 45 %,
// 70 %), each to the field's richest spot (a RUN m drive either side of it, gathering ±HALF m, up to CAP a pass), then
// the nearest return. Plus the whistle: once a shift, Use at the MOW-E post by the return sends a bonus pass now.
// Council round 13 #5b: two smaller passes (30 %, 65 %) of 12; the whistle is where the pet's value lives.
export const TAME = { AT: [0.3, 0.65], SPEED: 4, OUT: 7, HOME: 5, HALF: 4, GATHER_X: 1.5, STOP: 2.7, CREEP: 6, BEEP: 1.5,
  CAP: 12, RUN: 25, BOX: { x0: -60, x1: 60, z0: -180, z1: -10 } };
// Council round 13 #5a, the whistle on a lanyard: Use at the post takes it (one Rat carries it, like the wand); Use out in
// the field (MIN_D m or more from the nearest return) blows it, and MOW-E mows a STRIP.W × STRIP.L strip through that spot
// toward the return, up to CAP balls. Once a shift.
// Lead's call (round 13): solo, the strip holds CAP_1P (the pet stays <= 8 % of a solo crew's balls); MOW-E sets out from the
// post (by the return), not the shed, so it can beat a member ball's 30 s clock.
export const WHISTLE = { POST: { x: 31.5, z: 1.2 }, R: 2.2, CARRY: true, MIN_D: 20, STRIP: { W: 10, L: 30 }, CAP: 30, CAP_1P: 14, MEMBER_AHEAD: 8 };
export const whistleCap = n => (n | 0) <= 1 ? WHISTLE.CAP_1P : WHISTLE.CAP;
export const BURST_MULT = BOSS.PAYX;

// The centre lines (each <= 8 words) and the memo's second lines. `btn` is a button glyph ('Ⓐ', or 'Space').
export const BOSS_LINES = {
  // The fight (fb2-washer). wash: once, as it comes out of the shed. cough / half: the first time each happens.
  wash: 'Spray the gunk off MOW-E! Dodge!',
  cough: "It's coughing! Get in and spray!",
  half: 'Half clean! Keep spraying!',
  needWasher: btn => `${btn}: washer out, then spray MOW-E`,    // the bottom prompt while the knife is out in the fight
  closer: 'Get closer. Spray the gunk!',                          // the bottom prompt while the washer is out but out of range
  tidy: 'Tidy crew bonus: bounty ×1.5.',
  thanks: 'MOW-E is clean. It says thanks!',
  shook: 'MOW-E shook the rest off. Thanks!',                     // the safety cap, or the bell, came first
  stamp: 'MOW-E CLEAN',
  stamp2: 'MOW-E 2.0 CLEAN',                     // the Promotion Day crash, won
  lostStamp: 'MOW-E WINS',                       // DORMANT (no fail state): the stamp's red twin
  lost: 'MOW-E got away. Rematch tomorrow.',     // DORMANT
  lostLater: 'MOW-E got away. For now.',         // DORMANT
  crash: 'MOW-E heard about the ceremony.',      // the crash's PA caption (pa.js 'crash')
  crashLeft: 'MOW-E 2.0 left. It took the bunting.',   // DORMANT
  eotm: 'MOW-E is Employee of the Month.',       // DORMANT
  regards: 'MOW-E says thanks. Whistle at his post.',   // the memo after the win
  warranty: "MOW-E's warranty expired. He's yours now.",       // DORMANT
  kept: n => `MOW-E kept ${n} balls.`,           // DORMANT
  whistle: (btn = 'Ⓐ') => `${btn}: take MOW-E's whistle`,   // at the post
  blow: (btn = 'Ⓐ') => `${btn}: whistle MOW-E here`,         // out in the field, carrying it
  // the feed (edge text)
  took: name => `${name} has the whistle.`,
  blew: name => `${name} whistled. MOW-E's on his way.`,
  brought: n => `MOW-E brought ${n} home.`,
  coughed: n => `MOW-E coughed up ${n} ball${n === 1 ? '' : 's'}: ×${BOSS.PAYX} each.`,
  // the report's Tomorrow line: the day the backpack arrives
  eve: 'Tomorrow: Corporate ships a backpack washer.',
  rematchEve: 'Tomorrow: MOW-E, again.',     // DORMANT
  // the knockdown line, once a fight, then the short repeat (the flash and the sound carry the rest)
  mowed: "Knocked flat. MOW-E can't see through the gunk.",
  mowedAgain: 'Flattened again!',
};

const clampN = n => Math.max(1, Math.min(6, Math.floor(Number(n) || 1)));
// Is today a boss day? 'club' (the fight or its rematch), 'encore' (MOW-E 2.0) or null. st: the save's
// { tame, lost, encore }. Never in endless, never on Promotion Day (the boss moves to the next eligible day).
// Council round 13 #3c: a Stadium Promotion Day with the encore unplayed is MOW-E 2.0's crash.
export function bossDay({ venue, venueDay, endless = false, promo = false, st = null } = {}) {
  if (!BOSS.ON || endless) return null;
  const s = st ?? {};
  if (promo) return venue === BOSS.STADIUM && venueDay >= BOSS.STADIUM_DAY && !s.encore ? 'encore' : null;   // as the encore: no tame needed (a crew promoted past the Club untamed still meets it)
  if (venue === BOSS.CLUB && venueDay >= BOSS.CLUB_DAY && !s.tame && (s.lost ?? 0) < 2) return 'club';
  if (venue === BOSS.STADIUM && venueDay >= BOSS.STADIUM_DAY && !s.encore) return 'encore';
  return null;
}
// When the warn comes (s into the shift): the Club's day 3, PACK_LEAD s after the backpack arrives (the fight is the backpack's
// debut); the Stadium's encore BOSS.AT of the shift; the crash (Promotion Day) at PROMO_AT, after the ceremony's morning.
export const bossAt = (shiftSecs, promo = false, day = null) => promo ? shiftSecs * BOSS.PROMO_AT : day === 'club' ? Math.min(BOSS.PACK_LEAD, shiftSecs * BOSS.AT) : shiftSecs * BOSS.AT;
// Should the boss start now? (Once a shift: `mower` is today's mower state, if any.)
export const bossDue = ({ shiftT, shiftSecs, mower = null, ...day }) => !mower && !!bossDay(day) && shiftT >= bossAt(shiftSecs, !!day.promo, bossDay(day));
// Council round 13 #3c: is today's boss the Promotion Day crash?
export const isCrash = day => !!day.promo && bossDay(day) === 'encore';
// Council round 13 #3f: the boss owns the screen from the warn to the stamp (builder 3's centre.js mutes the nags).
export const bossOwnsScreen = s => bossLive(s);
// Council round 14 #4b: the fight is over and has been for `secs` (since it fled or was tamed). No boss today: settled.
// stepBoss counts s.t up from 0 in the outros (setPhase and moweLose both zero it).
export const bossSettled = (s, secs = BOSS.SETTLE) => !s || s.kind !== 'boss' || (!bossLive(s) && (s.t ?? 0) >= secs);
// Council round 14 #4d: the mowed line. st: { n, at } per fight (reset() on the warn); t: seconds (any clock). The first
// knockdown in a fight gets the long line, a later one "Mowed again!" at most once per MOWED_GAP, else null.
export function mowedLine(st, t) {
  if (!st) return BOSS_LINES.mowed;
  if (!(st.n > 0)) { st.n = 1; st.at = t; return BOSS_LINES.mowed; }
  st.n++;
  if (t - st.at < BOSS.MOWED_GAP) return null;
  st.at = t; return BOSS_LINES.mowedAgain;
}

// The near lanes' serpentine: along -14, back along -24, along -36, back along -24, and round again.
const WP = (() => { const [a, b, c] = BOSS.LANES, { X0, X1 } = BOSS; return [[X0, a], [X1, a], [X1, b], [X0, b], [X0, c], [X1, c], [X1, b], [X0, b]].map(([x, z]) => ({ x, z })); })();
export const BOSS_PATH = WP;

export function newBoss({ n = 4, encore = false, lost = 0, crash = false } = {}) {
  n = clampN(n);
  const k = encore ? BOSS.ENCORE_SPEED : 1;
  return {
    kind: 'boss', encore: !!encore, crash: !!(encore && crash), lostN: encore ? 0 : lost | 0, n, phase: 'warn', t: BOSS.WARN, ph: 0, ft: 0, cap: fightSecs(n), clock: 0,
    gunk: 1, washed: 0, shook: false,   // the meter (1 caked .. 0 clean) and the spray-seconds that went on it
    catcher: n >= 3 ? BOSS.CATCHER_3P : BOSS.CATCHER,
    k, tele: encore ? 0.9 : n <= 2 ? 1.2 : 1, knockR: n === 1 ? BOSS.KNOCK_R_SOLO : BOSS.KNOCK_R,   // the encore is 10 % faster and tells 10 % less; a crew of 1–2 gets a longer tell
    x: BOSS.SHED.x, z: BOSS.SHED.z, yaw: Math.atan2(-(WP[0].x - BOSS.SHED.x), -(WP[0].z - BOSS.SHED.z)),
    burst: true, eaten: 0, eatenW: 0, eatT: BOSS.EAT_EVERY, immune: {}, target: null, aim: null, last: null,
    mode: null, mt: 0, chg: 1, laser: null, nb: 1, locked: false, aimT: 0, revT: 0, cd: 0, run: 0, cspeed: 0,
    coughs: 0, coughT: 0, flash: 0, sink: 0, by: {}, knocks: 0, out: null, moving: false, crew: n,
  };
}

const fwd = s => ({ x: -Math.sin(s.yaw), z: -Math.cos(s.yaw) });
// Where the catcher coughs its balls up: behind it.
export const ringOf = s => { const f = fwd(s); return { x: s.x - f.x * BOSS.RING_BACK, z: s.z - f.z * BOSS.RING_BACK }; };
// What it may eat: a resting ground ball (not sunk, snagged, drifting, Ball No. 1, a treasure, nor a Rats-only souvenir/hazard).
export const eatable = b => !!b && b.rest && !b.sunk && !b.creek && !b.drift && !b.drifting && !b.treasure && !b.hands && !b.cup && b.kind !== 'one' && b.kind !== 'treasure';
const huntable = (s, r) => !!r && r.online !== false && !(r.down > 0) && !r.driving && !r.diving && !r.aloft && !((s.immune[r.id] ?? -1) > s.clock);
export const bossLive = s => !!s && s.kind === 'boss' && (s.phase === 'warn' || s.phase === 'hunt');
export const bossFighting = s => !!s && s.kind === 'boss' && s.phase === 'hunt';

function setPhase(s, ph, out) {
  s.phase = ph; s.ph = 0; if (out) out.phase = ph;
  if (ph === 'hunt') { s.target = null; s.aim = null; s.mode = 'intro'; s.mt = 0; s.last = null; s.chg = 1; }   // the fight proper
  if (ph === 'tamed') {   // it is clean: it stops, spins happily where it stands, then drives home
    s.burstAt = ringOf(s);   // where the catcher coughs up what it swallowed and the gold lands
    s.gunk = 0; s.out = 'happy'; s.t = 0; s.target = null; s.mode = null; s.laser = null;
  }
  if (ph === 'fled') { s.out = 'home'; s.t = 0; s.target = null; s.mode = null; s.laser = null; }   // DORMANT: nothing calls it
}
// The fight is over without the crew finishing the wash (the bell, or a clock-out): MOW-E shakes the last of the gunk off by itself. Never a loss.
export function powerDown(s) { const out = { phase: null }; if (s?.kind === 'boss' && bossLive(s)) { s.shook = true; setPhase(s, 'tamed', out); } return out; }

// Turn toward (tx, tz) at most `turn` rad/s, then roll forward. Returns the distance left.
function steer(s, tx, tz, speed, dt, turn = BOSS.TURN) {
  const dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
  if (d > 1e-3) {
    let dy = Math.atan2(-dx, -dz) - s.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    s.yaw += Math.max(-turn * dt, Math.min(turn * dt, dy));
  }
  const f = fwd(s), step = speed * dt;
  s.x += f.x * step; s.z += f.z * step; s.moving = step > 0;
  return d;
}
// Straight there (the outros and the tame pass): face it and go. Returns true on arrival.
function driveTo(s, g, speed, dt, stop = 0.6) {
  const dx = g.x - s.x, dz = g.z - s.z, d = Math.hypot(dx, dz);
  if (d <= stop) { s.moving = false; return true; }
  s.yaw = Math.atan2(-dx, -dz);
  const step = Math.min(d, speed * dt);
  s.x += dx / d * step; s.z += dz / d * step; s.moving = true;
  return d - step <= stop;
}
const inBox = s => {
  const B = BOSS.BOX, H = BOSS.HOSE;
  s.x = Math.max(B.x0, Math.min(B.x1, s.x)); s.z = Math.max(B.z0, Math.min(B.z1, s.z));
  const dx = s.x - H.x, dz = s.z - H.z, d = Math.hypot(dx, dz);
  if (d > H.r) { s.x = H.x + dx / d * H.r; s.z = H.z + dz / d * H.r; }
};
const inArena = b => { const B = BOSS.BOX; return b.x >= B.x0 && b.x <= B.x1 && b.z >= B.z0 && b.z <= B.z1 && Math.hypot(b.x - BOSS.HOSE.x, b.z - BOSS.HOSE.z) <= BOSS.HOSE.r; };
// The tame pet's goal: the resting ball in the arena with the most others within SEEK_R (ties: the nearest), or null.
export function richest(s, balls, within = inArena) {
  const bs = [];
  for (const b of balls instanceof Map ? balls.values() : balls ?? []) if (eatable(b) && within(b)) bs.push(b);
  let best = null, bn = 0, bd = Infinity;
  const R = BOSS.SEEK_R;
  for (const a of bs) {
    let n = 0;
    for (const b of bs) if (Math.abs(b.x - a.x) <= R && Math.abs(b.z - a.z) <= R && Math.hypot(b.x - a.x, b.z - a.z) <= R) n++;
    const d = Math.hypot(a.x - s.x, a.z - s.z);
    if (n > bn || (n === bn && d < bd)) { best = a; bn = n; bd = d; }
  }
  return best ? { x: best.x, z: best.z, n: bn } : null;
}

// The wash: `amount` spray-seconds (already x the nozzle's washRate) land on MOW-E's gunk, by Rat `by`. The meter is
// amount / gunkSecs(crew). Returns null when nothing could be washed (not in the fight), else
// { gunk, before, half (the meter just crossed 50 %), phase ('tamed' when that was the last of it) }.
export function washGunk(s, amount, by = null) {
  if (!bossFighting(s) || !(amount > 0)) return null;
  const before = s.gunk;
  s.gunk = Math.max(0, s.gunk - amount / gunkSecs(s.n));
  s.washed += amount; s.flash = 0.3;
  if (by != null) s.by[by] = (s.by[by] ?? 0) + amount;
  const out = { gunk: s.gunk, before, half: before > 0.5 && s.gunk <= 0.5, phase: null };
  if (s.gunk <= 1e-6) setPhase(s, 'tamed', out);
  return out;
}
// Can that Rat be a target? (Everyone on foot and standing: the crew takes turns.)
const targetable = r => !!r && r.online !== false && !(r.down > 0) && !r.driving && !r.diving && !r.aloft;
// The next Rat after the last target, round-robin through the crew.
export function nextTarget(s, rats) {
  const n = rats.length; if (!n) return null;
  const at = rats.findIndex(r => r.id === s.last);
  for (let k = 1; k <= n; k++) { const r = rats[(at + k + n) % n]; if (targetable(r)) return r; }
  return null;
}
const turnTo = (s, x, z, rate, dt) => { let dy = Math.atan2(-(x - s.x), -(z - s.z)) - s.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); s.yaw += Math.max(-rate * dt, Math.min(rate * dt, dy)); };
const progress = s => Math.max(0, Math.min(1, s.ft / BOSS.RAMP));   // how hard the attacks are (0..1): the fight's clock
// A laser beam's world yaw list: the locked yaw plus its fan offsets.
export const laserYaws = (yaw, nb) => beamOffsets(nb).map(o => yaw + o);
// Is (px, pz) inside a beam from (s.x, s.z) along yaw psi?
export function inBeam(s, psi, p, half = BOSS.LASER_HALF) {
  const dx = -Math.sin(psi), dz = -Math.cos(psi), ox = s.x + dx * 0.8, oz = s.z + dz * 0.8;
  const along = (p.x - ox) * dx + (p.z - oz) * dz, perp = Math.abs((p.x - ox) * dz - (p.z - oz) * dx);
  return along >= 0 && along <= BOSS.LASER_LEN && perp <= half;
}
function enter(s, mode, rats, out) {
  s.mode = mode; s.mt = 0; s.laser = null;
  const r = progress(s);
  if (mode === 'rev') {   // it picks the next Rat and swings round to them
    const prey = nextTarget(s, rats); s.last = prey?.id ?? s.last;
    s.target = prey?.id ?? null; s.aim = prey ? { x: prey.x, z: prey.z } : null; out.target = s.target;
    s.revT = lerp(r, BOSS.REV_T) * s.tele;
  }
  if (mode === 'charge') { s.cd = s.aim ? Math.hypot(s.aim.x - s.x, s.aim.z - s.z) + BOSS.CHARGE_OVER : 12; s.run = 0; s.cspeed = lerp(r, BOSS.CHARGE) * s.k; }
  if (mode === 'aim') {
    const prey = nextTarget(s, rats); s.last = prey?.id ?? s.last;
    s.target = prey?.id ?? null; s.aim = prey ? { x: prey.x, z: prey.z } : { x: BOSS.HOSE.x - 40, z: s.z }; out.target = s.target;
    s.aimT = lerp(r, BOSS.AIM_T) * s.tele; s.nb = beamCount(r, s.n); s.locked = false; out.aimStart = true;
    s.laser = { st: 0, yaws: laserYaws(s.yaw, s.nb), lock: false };
  }
  if (mode === 'fire') { s.laser = { st: 1, yaws: laserYaws(s.yaw, s.nb), lock: true }; out.fire = true; }
  if (mode === 'cough') {   // the breather: no target, no attacks, a few seconds of splutter
    s.target = null; out.target = null; s.aim = null; s.coughs++;
    s.coughT = lerp(r, BOSS.COUGH_T) * (s.n <= 2 ? 1.15 : 1); out.cough = true;
  }
}

// One tick. ctx: { balls (Map or array), rats: [{ id, x, z, down, driving, diving, aloft, online }], weigh: b => pay weight }.
// Mutates the boss only; returns what the crew applies:
//   eaten [ids] (delete them), knocked [ids] (the pocket goes in the catcher, then knockDown), phase (a change),
//   target (a new target; null: none; undefined: no change), aimStart / fire / cough (a laser telegraph began, it fired,
//   the breather began), home (the happy MOW-E reached its shed).
// The washing itself comes in from outside: washGunk().
export function stepBoss(s, dt, ctx = {}) {
  const out = { eaten: [], knocked: [], phase: null, target: undefined, home: false, aimStart: false, fire: false, cough: false };
  if (!s || s.kind !== 'boss') return out;
  s.clock += dt;
  const rats = ctx.rats ?? [];
  if (s.phase === 'warn') {
    s.t -= dt;
    if (s.t <= 0) { s.t = 0; setPhase(s, 'hunt', out); }
    return out;
  }
  if (s.phase === 'tamed' || s.phase === 'fled') {
    s.t += dt;
    if (s.out === 'happy') { s.moving = false; if (s.t >= BOSS.HAPPY) { s.out = 'home'; out.joyEnd = true; } }   // it spins and honks (the client), then heads for the shed
    else if (s.out === 'home' && driveTo(s, s.crash && s.phase === 'fled' ? BOSS.STANDS_EXIT : BOSS.SHED, BOSS.HOME, dt, 0.8)) { s.out = 'gone'; s.goneT = s.t; out.home = true; }
    return out;
  }
  // the fight: the safety clock runs, and when it runs out MOW-E shakes the last of the gunk off itself
  s.ft += dt; s.ph += dt; s.mt += dt;
  if (s.flash > 0) s.flash = Math.max(0, s.flash - dt);
  if (s.ft >= s.cap) { s.shook = true; setPhase(s, 'tamed', out); return out; }
  const r = progress(s);
  s.moving = false;
  switch (s.mode) {
    case 'intro': {   // out of the shed to the first lane, then a breath before the first charge
      if (s.burst) { const w = WP[0]; const d = steer(s, w.x, w.z, BOSS.BURST, dt, Math.PI * 4); s.moving = true; if (d < 1.5) { s.burst = false; s.mt = 0; } }
      else if (s.mt >= BOSS.INTRO_PAUSE) enter(s, 'rev', rats, out);
      break;
    }
    case 'rev': {
      const prey = rats.find(p => p.id === s.target);
      if (prey && s.mt < s.revT - BOSS.REV_LOCK && targetable(prey)) s.aim = { x: prey.x, z: prey.z };   // it tracks them, then locks
      if (s.aim) turnTo(s, s.aim.x, s.aim.z, BOSS.REV_TURN, dt);
      if (s.mt >= s.revT) enter(s, 'charge', rats, out);
      break;
    }
    case 'charge': {   // a straight dash at where they stood: sidestep it
      const f = fwd(s), step = s.cspeed * dt;
      s.x += f.x * step; s.z += f.z * step; s.run += step; s.moving = true; inBox(s);
      if (s.run >= s.cd || s.mt >= BOSS.CHARGE_MAX) { s.chg--; enter(s, s.chg > 0 ? 'rev' : 'aim', rats, out); }
      break;
    }
    case 'aim': {   // the laser's telegraph: red lines from it, tracking, then standing still for AIM_LOCK s
      const prey = rats.find(p => p.id === s.target);
      if (!s.locked) {
        if (prey && targetable(prey)) s.aim = { x: prey.x, z: prey.z };
        turnTo(s, s.aim.x, s.aim.z, BOSS.AIM_TURN, dt);
        if (s.mt >= s.aimT - BOSS.AIM_LOCK) s.locked = true;
      }
      s.laser = { st: 0, yaws: laserYaws(s.yaw, s.nb), lock: s.locked };
      if (s.mt >= s.aimT) enter(s, 'fire', rats, out);
      break;
    }
    case 'fire': {
      for (const p of rats) {
        if (!huntable(s, p) || out.knocked.includes(p.id)) continue;
        if (s.laser.yaws.some(psi => inBeam(s, psi, p))) { out.knocked.push(p.id); s.knocks++; s.immune[p.id] = s.clock + BOSS.IMMUNE; }
      }
      if (s.mt >= BOSS.FIRE_T) { s.chg = r >= 0.5 && s.n >= 3 ? 2 : 1; enter(s, 'cough', rats, out); }
      break;
    }
    case 'cough': {
      if (s.mt >= s.coughT) enter(s, 'rev', rats, out);
      break;
    }
  }
  // Eat: the nearest resting ball within EAT_R, one every EAT_EVERY s (it never banks a backlog); not while it coughs.
  s.eatT = Math.min(BOSS.EAT_EVERY, (s.eatT ?? BOSS.EAT_EVERY) + dt);
  if (s.mode !== 'cough' && s.eaten < (s.catcher ?? BOSS.CATCHER)) {
    const bs = ctx.balls instanceof Map ? ctx.balls.values() : ctx.balls ?? [];
    let best = null, bd = Infinity;
    for (const b of bs) {
      if (Math.abs(b.x - s.x) > BOSS.EAT_R || Math.abs(b.z - s.z) > BOSS.EAT_R || !eatable(b)) continue;
      const d = Math.hypot(b.x - s.x, b.z - s.z);
      if (d <= BOSS.EAT_R && d < bd) { bd = d; best = b; }
    }
    if (best && s.eatT >= BOSS.EAT_EVERY - 1e-9) { out.eaten.push(best.id); s.eaten++; s.eatenW += (ctx.weigh ?? (() => 1))(best); s.eatT = 0; }
  }
  // Knock: only the charge's body (the laser's hits are above).
  if (s.mode === 'charge') for (const p of rats) {
    if (!huntable(s, p) || Math.hypot(p.x - s.x, p.z - s.z) >= s.knockR) continue;
    out.knocked.push(p.id); s.knocks++; s.immune[p.id] = s.clock + BOSS.IMMUNE;
  }
  return out;
}

// The win's payout: every swallowed ball (spilled pockets included) x1.5, as weight; gold balls; the bounty.
// A tidy crew (at most one knockdown a Rat) earns the bounty x1.5.
export const tidy = s => !!s && (s.knocks ?? 0) <= (s.n ?? 1);
export const bossPayout = s => ({ n: (s?.eaten ?? 0) * BOSS.PAYX, w: (s?.eatenW ?? 0) * BOSS.PAYX, gold: Math.min(BOSS.GOLD, s?.n ?? BOSS.GOLD), bounty: BOSS.BOUNTY * (tidy(s) ? BOSS.TIDY : 1), tidy: tidy(s) });

const mmss = t => { const k = Math.max(0, Math.ceil(t)); return `${Math.floor(k / 60)}:${String(k % 60).padStart(2, '0')}`; };
// The gunk meter as a whole percent, rounded UP to the next 5 (so the Board and the HUD change at most 20 times a fight).
export const gunkPct = g => Math.max(0, Math.min(100, Math.ceil(Math.max(0, Math.min(1, g ?? 0)) * 20 - 1e-9) * 5));
// What the clients see. gunk is the meter above MOW-E (1 caked .. 0 clean).
export function bossSnap(s) {
  if (!s || s.kind !== 'boss') return null;
  const fight = bossFighting(s), r2 = v => Math.round(v * 100) / 100;
  return { kind: 'boss', encore: s.encore, phase: s.phase, t: s.t, x: s.x, z: s.z, yaw: s.yaw, eaten: s.eaten,
    mode: fight ? s.mode : null, target: s.target, out: s.out, crew: s.crew, gunk: r2(s.gunk ?? 1), moving: s.moving, shook: !!s.shook,
    laser: fight && s.laser ? { st: s.laser.st, lock: s.laser.lock, yaws: s.laser.yaws.map(r2) } : null,   // the beams' world yaws (forward is (-sin, -cos))
    cough: fight && s.mode === 'cough', wet: s.flash > 0,   // the breather; a Rat's spray is landing on it
    rage: fight && (s.mode === 'rev' || s.mode === 'aim'), rev: fight && s.mode === 'rev' && s.mt > (s.revT ?? 0) - 0.5,
    crash: !!s.crash, lostN: s.lostN ?? 0 };
}
// The boss morning before the warn. Only the Promotion Day crash has one now: the Board's arrival bar and the near lanes'
// stripes, from the bell to the warn (the Club's day 3 starts with the backpack, not a bar).
// shiftT: seconds into the shift. Returns { kind: 'update', pct, crash } until the warn, else null.
export function updateSnap(day, shiftT, shiftSecs, promo = false) {
  if (!day || !promo || !(shiftSecs > 0)) return null;
  const at = bossAt(shiftSecs, true, day);
  return shiftT < at ? { kind: 'update', pct: Math.max(0, Math.min(1, shiftT / at)), crash: true } : null;
}
export const updateBoard = u => {
  const k = Math.max(0, Math.min(1, u?.pct ?? 0)), n = Math.min(3, Math.floor(k * 3 + 0.5));
  return `PROMOTION DAY · MOW-E 2.0 ARRIVING ${'▓'.repeat(n)}${'░'.repeat(3 - n)}`;
};
// The Board's banner: the gunk meter is the fight's whole score.
export function bossBoard(s) {
  if (!s || s.kind !== 'boss') return null;
  const name = s.encore ? 'MOW-E 2.0' : 'MOW-E';
  const after = s.out !== 'gone' || s.t - (s.goneT ?? 0) < BOSS.AFTER;
  switch (s.phase) {
    case 'warn': return `${name} · GUNKED UP · ${mmss(s.t)}`;
    case 'hunt': return `${name} · GUNK ${gunkPct(s.gunk)} %${(s.cough ?? s.mode === 'cough') ? ' · COUGHING' : ''}`;
    case 'tamed': return after ? `${name} CLEAN` : null;
    case 'fled': return after ? (s.encore ? 'MOW-E 2.0 WINS' : s.final ? 'MOW-E WINS · WARRANTY EXPIRED' : 'MOW-E WINS · REMATCH NEXT CLUB DAY') : s.encore || s.final ? null : scoreBoard(s.lostN ?? 1);   // DORMANT: nothing reaches 'fled'
    default: return null;
  }
}
// Council round 13 #3a: the Board's scoreline after a loss ("MOW-E 1 · CREW 0").
export const scoreBoard = lost => `MOW-E ${Math.max(1, lost | 0)} · CREW 0`;

// ---- council round 13 #3a/#3b: the loss path, told -----------------------------------------------------------------
// Will tomorrow be the rematch? A loss that isn't the second (final), not the encore, and a card that can't be signed or
// turn into Promotion Day by tomorrow (rows: goals.js rowsOf; "near": every goal but the reviews and the live fee done,
// and the reviews row at most 2 short; then the line hedges with "For now", which is never false).
export function promoNear(rows) {
  if (!rows?.length) return false;
  const r = rows.find(x => x.kind === 'reviews');
  if (r && !r.done && r.need - r.have > 2) return false;
  return rows.every(x => x.done || x === r || (x.kind === 'fee' && !(x.need > 0 && x.have < x.need * 0.6)));
}
export const rematchNext = ({ encore = false, final = false, rows = null } = {}) => !encore && !final && !promoNear(rows);
// The one centre line after the loss stamp.
export const lostLine = ({ encore = false, crash = false, rematch = false } = {}) => encore && crash ? BOSS_LINES.crashLeft : rematch ? BOSS_LINES.lost : BOSS_LINES.lostLater;
// The stamp: won or lost, the Club fight or MOW-E 2.0.
export const stampText = ({ won = true, encore = false } = {}) => won ? (encore ? BOSS_LINES.stamp2 : BOSS_LINES.stamp) : encore ? 'MOW-E 2.0 WINS' : BOSS_LINES.lostStamp;
// The report's MOW-E row (above the goals), from endShift's report.mowe: { won, n, gold } or { won: false, kept, rematch }.
export function moweRow(r) {
  if (!r) return null;
  const name = r.encore ? 'MOW-E 2.0' : 'MOW-E';
  if (r.won) return `${name}: washed clean · ${r.n ?? 0} balls coughed up · ${r.gold ?? 0} gold`;
  return `${name}: got away · kept ${r.kept ?? 0} balls · ${r.encore ? 'took the bunting' : r.rematch ? 'rematch tomorrow' : r.final ? 'warranty expired' : 'for now'}`;
}
// #3b: the report's Tomorrow line for MOW-E, ahead of Gary's: the boss eve and the rematch eve. next: bossDay() for
// tomorrow (its venueDay + 1, promo false: a Promotion Day's line replaces this one at the bell); st: the save's mowe.
export const moweEve = (next, st) => next === 'club' ? ((st?.lost ?? 0) > 0 ? BOSS_LINES.rematchEve : BOSS_LINES.eve) : null;

// ---- the tame pet ---------------------------------------------------------------------------------------------------
// Which tame pass is due now (0 or 1), or -1. k: the passes already made this shift.
export function tameDue({ venue, endless = false, tame = false, shiftT, shiftSecs, k = 0 } = {}) {
  if (!BOSS.ON || !tame || endless || !(venue >= 1) || k >= TAME.AT.length) return -1;
  return shiftT >= shiftSecs * TAME.AT[k] ? k : -1;
}
// Round 12 #5d: the pass seeks the field's richest spot (richest(), inside TAME.BOX; no RNG) and mows a RUN m drive
// either side of it along x, clipped to the box and kept out of the pond. No spot: the richest of the six old lanes.
// bonus: the whistle's pass (it doesn't use up a scheduled one).
const inTameBox = b => { const B = TAME.BOX, P = BOSS.POND; return b.x >= B.x0 && b.x <= B.x1 && b.z >= B.z0 && b.z <= B.z1 && Math.hypot(b.x - P.x, b.z - P.z) > P.r + 1; };
export function tameRun(balls) {
  const spot = richest({ x: 0, z: -40 }, balls, inTameBox);
  const z = spot ? spot.z : pickLane(balls, () => 0);
  let x0 = spot ? spot.x - TAME.RUN : MOWER.X0, x1 = spot ? spot.x + TAME.RUN : MOWER.X1;
  x0 = Math.max(TAME.BOX.x0, x0); x1 = Math.min(TAME.BOX.x1, x1);
  const P = BOSS.POND, w = Math.abs(z - P.z) < P.r + 2 ? Math.sqrt(Math.max(0, (P.r + 2) ** 2 - (z - P.z) ** 2)) : 0;
  if (w > 0 && P.x + w > x0 && P.x - w < x1) {   // the drive would cross the pond: keep the spot's side
    if (spot && spot.x >= P.x) x0 = Math.max(x0, P.x + w); else x1 = Math.min(x1, P.x - w);
  }
  return { z, x0, x1: Math.max(x0 + 4, x1), spot: spot ? { x: spot.x, z: spot.z, n: spot.n } : null };
}
export function newTame(balls, k = 0, { bonus = false } = {}) {
  const r = tameRun(balls);
  return { kind: 'tame', k, bonus, phase: 'out', lane: r.z, x0: r.x0, x1: r.x1, spot: r.spot, x: BOSS.SHED.x, z: BOSS.SHED.z, yaw: -Math.PI / 2, load: 0, loadW: 0, blocked: false, blockT: 0, beepT: 0, moving: false };
}
// Council round 13 #5a: the whistle's strip, STRIP.L long through `at` (the whistler, server-positioned) toward `ret` (the
// nearest return), STRIP.W wide: a = the far end (MOW-E drives there first), b = the end nearer the return.
export function whistleStrip(at, ret) {
  const dx = ret.x - at.x, dz = ret.z - at.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, h = WHISTLE.STRIP.L / 2;
  return { at: { x: at.x, z: at.z }, a: { x: at.x - ux * h, z: at.z - uz * h }, b: { x: at.x + ux * h, z: at.z + uz * h } };
}
// Is (x, z) inside the strip (for a test, the bots and builder 2's member balls)?
export function inStrip(st, p) {
  const L = Math.hypot(st.b.x - st.a.x, st.b.z - st.a.z) || 1, ux = (st.b.x - st.a.x) / L, uz = (st.b.z - st.a.z) / L;
  const dx = p.x - st.a.x, dz = p.z - st.a.z, al = dx * ux + dz * uz;
  return al >= -TAME.GATHER_X && al <= L + TAME.GATHER_X && Math.abs(dx * uz - dz * ux) <= WHISTLE.STRIP.W / 2;
}
// May the carrier blow here? MIN_D m or more from the nearest return (ret).
export const canBlow = (p, ret) => !!p && !!ret && Math.hypot(p.x - ret.x, p.z - ret.z) >= WHISTLE.MIN_D;
export function newWhistlePass(at, ret, k = 0, n = 4) {
  const strip = whistleStrip(at, ret);
  return { kind: 'tame', k, bonus: true, whistle: true, strip, cap: whistleCap(n), phase: 'out', lane: strip.at.z, x0: Math.min(strip.a.x, strip.b.x), x1: Math.max(strip.a.x, strip.b.x),
    spot: { x: at.x, z: at.z, n: 0 }, x: WHISTLE.POST.x, z: WHISTLE.POST.z, yaw: Math.PI, load: 0, loadW: 0, blocked: false, blockT: 0, beepT: 0, moving: false };
}
// One tick of a pass: out of the shed to the lane, along it (gathering every resting ball within ±3 m as it passes),
// to the nearest owned return (bank them), back to the shed. It never knocks anyone down: it stops short of a Rat
// or a helper and beeps (after TAME.CREEP s it creeps on past, so a Rat standing still can't park it for ever).
// ctx: { balls, people: [{ x, z }], returnAt: (x, z) => { x, z }, weigh }. Returns { gathered [ids], bank { n, w } | null, beep, done }.
export function stepTame(s, dt, ctx = {}) {
  const out = { gathered: [], bank: null, beep: false, done: false };
  if (!s || s.kind !== 'tame' || s.phase === 'done') return out;
  const f = fwd(s);
  const block = (ctx.people ?? []).some(p => { const dx = p.x - s.x, dz = p.z - s.z; return Math.hypot(dx, dz) < TAME.STOP && f.x * dx + f.z * dz > 0; });
  if (block) s.blockT += dt; else s.blockT = 0;
  s.blocked = block && s.blockT < TAME.CREEP;
  if (s.blocked) { s.moving = false; if ((s.beepT -= dt) <= 0) { s.beepT = TAME.BEEP; out.beep = true; } return out; }
  s.beepT = 0;
  const X0 = s.x0 ?? MOWER.X0, X1 = s.x1 ?? MOWER.X1;
  const st = s.strip;   // council round 13 #5a: the whistle's strip, A (the far end) → B (toward the return)
  if (st && s.phase === 'out') { if (driveTo(s, st.a, TAME.OUT, dt)) s.phase = 'mow'; }
  else if (st && s.phase === 'mow') {
    const arrived = driveTo(s, st.b, TAME.SPEED, dt, 0.4);
    const L = Math.hypot(st.b.x - st.a.x, st.b.z - st.a.z) || 1, ux = (st.b.x - st.a.x) / L, uz = (st.b.z - st.a.z) / L;
    const prog = (s.x - st.a.x) * ux + (s.z - st.a.z) * uz + TAME.GATHER_X;
    const weigh = ctx.weigh ?? (() => 1), cap = s.cap ?? WHISTLE.CAP;
    const bs = ctx.balls instanceof Map ? ctx.balls.values() : ctx.balls ?? [];
    for (const b of bs) {
      if (s.load >= cap) break;
      const dx = b.x - st.a.x, dz = b.z - st.a.z, al = dx * ux + dz * uz;
      if (al < -TAME.GATHER_X || Math.abs(dx * uz - dz * ux) > WHISTLE.STRIP.W / 2) continue;
      // Builder 2's member ball: fetched as his (crew.mods.signal) once the mowing is within MEMBER_AHEAD m of it (the
      // whistler stands on it, and MOW-E stops short of a Rat: the strip covering it is what counts).
      if (b.member != null) { if (al <= prog + WHISTLE.MEMBER_AHEAD && !b.sunk && !b.carried && !(s.members ??= []).includes(b.id)) { s.members.push(b.id); (out.members ??= []).push(b.id); } continue; }
      if (al > prog) continue;
      if (!eatable(b)) continue;
      out.gathered.push(b.id); s.load++; s.loadW += weigh(b);
    }
    if (arrived || s.load >= cap) s.phase = 'home';
  }
  else if (s.phase === 'out') { if (driveTo(s, { x: X0, z: s.lane }, TAME.OUT, dt)) { s.phase = 'mow'; s.yaw = -Math.PI / 2; } }
  else if (s.phase === 'mow') {
    driveTo(s, { x: X1, z: s.lane }, TAME.SPEED, dt);
    const weigh = ctx.weigh ?? (() => 1);
    const bs = ctx.balls instanceof Map ? ctx.balls.values() : ctx.balls ?? [];
    for (const b of bs) {
      if (s.load >= TAME.CAP) break;
      if (Math.abs(b.z - s.lane) > TAME.HALF || Math.abs(b.x - s.x) > TAME.GATHER_X || !eatable(b)) continue;
      out.gathered.push(b.id); s.load++; s.loadW += weigh(b);
    }
    if (s.x >= X1 - 0.6 || s.load >= TAME.CAP) s.phase = 'home';
  } else if (s.phase === 'home') {
    const r = ctx.returnAt?.(s.x, s.z) ?? { x: 27, z: 1.8 };
    if (driveTo(s, r, TAME.HOME, dt, 2.5)) { if (s.load > 0) out.bank = { n: s.load, w: s.loadW }; s.load = 0; s.loadW = 0; s.phase = 'shed'; }
  } else if (s.phase === 'shed' && driveTo(s, BOSS.SHED, TAME.OUT, dt, 0.8)) { s.phase = 'done'; out.done = true; s.moving = false; }
  return out;
}
export const tameSnap = s => s && s.kind === 'tame' ? { kind: 'tame', phase: s.phase, lane: s.lane, x: s.x, z: s.z, yaw: s.yaw, load: s.load, blocked: s.blocked, moving: s.moving, bonus: !!s.bonus } : null;
export const tameBoard = s => s && s.kind === 'tame' && (s.phase === 'mow' || s.phase === 'home') ? `MOW-E · BRINGING ${s.load} HOME`
  : s && s.kind === 'tame' && s.bonus && s.phase === 'out' ? 'MOW-E · ON HIS WAY' : null;

// Round 12 #5d, the whistle: once a shift, at the MOW-E post, on a day the pet works (tamed, not endless, no boss today).
export const atPost = p => !!p && Math.hypot(p.x - WHISTLE.POST.x, p.z - WHISTLE.POST.z) <= WHISTLE.R;
export const whistleOpen = ({ tame = false, endless = false, venue = 0, boss = false } = {}) => !!BOSS.ON && tame && !endless && venue >= 1 && !boss;

// Any mower state (the boss, the tame pass, the legacy pass, or the boss morning's update) to its snapshot and Board banner.
export const moweSnap = s => !s ? null : s.kind === 'boss' ? bossSnap(s) : s.kind === 'tame' ? tameSnap(s) : s.kind === 'update' ? s : mowerSnap(s);
export const moweBoard = s => !s ? null : s.kind === 'boss' ? bossBoard(s) : s.kind === 'tame' ? tameBoard(s) : s.kind === 'update' ? updateBoard(s) : mowerBoard(s);

// The save's `mowe`: { tame, lost (0–2), encore, memo? } (an old save: untamed, no losses, no encore).
const MEMOS = [BOSS_LINES.eotm, BOSS_LINES.regards, BOSS_LINES.warranty];   // the old regards line is dropped on load: a save's memo is just a one-time greeting
export function cleanMowe(o) {
  const lost = Math.max(0, Math.min(2, Math.floor(Number(o?.lost) || 0)));
  const memo = MEMOS.includes(o?.memo) ? o.memo : null;
  const tame = o?.tame === true || lost >= 2, encore = o?.encore === true;
  return { tame, lost, encore, ...(o?.pack === true || tame || encore ? { pack: true } : {}),   // pack: the crew owns the backpack washer (a crew past MOW-E always does)
    ...(o?.beat === true ? { beat: true } : {}), ...(memo ? { memo } : {}) };   // beat: won since Gary's last Club verdict
}
