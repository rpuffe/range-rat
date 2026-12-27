// MOW-E, the Club's mower (council round 3, 3.5; council round 11 #1, rebuilt by fb2-washer). Pure shared rules, no DOM.
// Recs #6 (owner: "go for it"): the dormant code is gone: the old daily lane pass (BOSS.ON = 0, "MOW-E mows the Tractor in
// 12 s"), the loss path ('fled', the red MOW-E WINS stamp, the rematch, the scoreline) and their lines. There is no fail state.
//
// The field's run (x) that the tame pet's passes may cover when no richer spot is in reach.
export const MOWER = { X0: -64, X1: 64, LANES: [-24, -36, -120, -156, -166, -178] };   // LANES: the tame pass's fallback lanes (tameRun)

// =====================================================================================================================
// MOW-E the boss (council round 11 #1, rebuilt by fb2-washer), the tame pet after it, and "MOW-E 2.0", the Stadium encore.
// A pure phase machine (no DOM, no RNG): server/crew.mjs stepMowe runs it, mower.js draws bossSnap / tameSnap.
//
// THE STORY: Corporate hands the crew a backpack pressure washer (the hand item, Ⓨ) and MOW-E, caked in gunk, goes wild. It
// is not evil, it is stuck and panicking. The crew dodges its attacks and washes it clean; clean, it is happy and grateful (it
// coughs up what it swallowed, then drives home a friendly mower and works for you from then on). The crew was there to help.
//
// Boss state (plain JSON): { kind: 'boss', phase: 'warn'|'hunt'|'tamed', t, ph, ft, cap, gunk, ... }
//   warn     15 s build-up in the shed (the PA, the Board countdown, the striped near lanes, speeding beeps)
//   hunt     the fight: gunk 1 -> 0, in three stages (FIGHT below). Charges, lasers, the blade spin, flung clippings, a cough.
//   tamed    the win ("clean"): s.out 'happy' (it spins and honks) -> 'home' (it drives to its shed) -> 'gone'
// Yaw: as the legacy mower and the Rats (atan2(-dx, -dz)): forward is (-sin yaw, -cos yaw).
// =====================================================================================================================
const D2R = Math.PI / 180;
export const BOSS = {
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
  KNOCK_R: 1.7, KNOCK_R_SOLO: 1.5, IMMUNE: 4,   // the charge lane's half width: the boss is 1.6 times the pet's size
  TURN: 120 * D2R,
  RING_BACK: 2.4,           // the catcher coughs the balls up this far behind it
  // The win: the catcher coughs everything it swallowed on the spot (a resting MOW-E ball worth x1.5, the bell banks leftovers
  // x1); a gold ball per Rat (at most 5) as thanks; Corporate's bounty, 10 x BV.
  PAYX: 1.5, GOLD: 5, GOLD_R: 6, FOUNT_R: 8, BOUNTY: 10,
  CATCHER_3P: 24,           // the catcher's cap at 3P+
  PROMO_AT: 60 / 420,       // MOW-E 2.0 crashes Promotion Day at T-6:00 (right after the morning), so the day runs crash -> Gary -> Stretch
  SETTLE: 11,               // Gary's warn waits this long after the fight ends (bossSettled)
  MOWED_GAP: 20,            // "Flattened again!" at most once per this many seconds
  HOME: 5, AFTER: 30,       // the outro's drive home (m/s); how long the Board keeps its banner
  ENCORE_SPEED: 1.1,
  // The fight (fb2-washer). GUNK_BY_N is the spray-seconds the crew needs together (x the nozzle's washRate), by crew size
  // [-, 1P..6P]. A cycle is: charge at the next Rat (rev, then a straight dash at where they stood), a laser volley at the next
  // Rat (a telegraphed aim, a locked line, then the beams), then a COUGH: it stands still and splutters, no attacks (a safe
  // window to get in and spray). FIGHT below adds the stages and the other attacks. You cannot fail: at SAFE_BY_N s, or the
  // bell, MOW-E shakes the last of the gunk off by itself (and Corporate keeps the bounty: bossPayout).
  GUNK_BY_N: [44, 44, 68, 90, 112, 130, 144],
  SAFE_BY_N: [120, 120, 120, 125, 130, 130, 135],
  COUGH_T: [3.2, 2.6, 2],
  HAPPY: 3.5,               // s it spins and honks when clean, before it drives home
  FLIGHT: .64,
  REV_T: [1.3, 1.1, 0.95], REV_LOCK: 0.6, CHARGE: [9, 11, 13], CHARGE_MAX: 2.4, CHARGE_OVER: 6,   // the dash locks its aim REV_LOCK s before it goes
  AIM_T: [1.7, 1.5, 1.3], AIM_LOCK: 0.7, FIRE_T: 0.5, LASER_HALF: 0.9, LASER_LEN: 70, FAN: 0.6, FAN5: 0.5,   // the laser: lines show for AIM_T, the last AIM_LOCK s they stand still
  AIM_TURN: 200 * D2R, REV_TURN: 240 * D2R, INTRO_PAUSE: 1.5,
  BODY_R: 2,                // m added to the washer's reach: MOW-E is a big target
  TIDY: 1.5,                // the bounty x1.5 for a tidy crew (at most one knockdown each)
};
// The fight's three stages (the owner: "more dangerous and bigger/scarier/more of an intense fight"). The stage follows the
// gunk left (STAGE_AT) or the fight's clock (STAGE_T), whichever is further on, so a crew that only watches still meets
// all of it. Each stage runs its SCRIPT of attacks round and round; a new stage begins with a roar and its script's start.
//   charge   a rev that tracks one Rat, locks, then a straight dash down the striped lane. Sidestep it.
//   lob      it flings clumps of wet clippings: one at every Rat on foot and a few beside them. Each lands on its marked
//            circle FLY s later. Keep moving.
//   spin     the blades swing out: a marked disc SPIN_R m round it, then everything inside is hit. Back off.
//            (Only when a Rat is within SPIN_NEAR m; otherwise it charges.)
//   spinlob  the spin, and a ring of clumps where the crew would back off to.
//   laser    one Rat is tracked by a fan of lines that lock, then fire. Step out, or stand between them.
//   cough    it stands and splutters: the breather.
// Every attack is locked by the server before it can hit, and shown for its whole warning. No RNG: the extra clumps are
// placed by h01, a hash of the volley's number, so the shared rng and every seeded test are left alone.
export const BEAMS_MAX = 5;   // the widest fan beamCount gives: the view builds this many strips
export const FIGHT = {
  SIZE: [1.6, 1.75, 1.9],       // how big it is drawn, by stage (the pet is 1)
  STAGE_AT: [0.66, 0.33],       // gunk left: stage 2 at two thirds, stage 3 (enraged) at one third...
  STAGE_T: [40, 80],            // ...or this long into the fight
  SCRIPT: [
    ['charge', 'lob', 'laser', 'cough'],
    ['charge', 'charge', 'spin', 'lob', 'laser', 'cough'],
    ['charge', 'charge', 'charge', 'spinlob', 'laser', 'lob', 'cough'],
  ],
  ROAR_T: 1.6,                  // a new stage: it stops and roars (no attack starts; clumps already flying still land)
  COMBO: 0.72,                  // a charge straight after a charge revs this much shorter...
  REV_MIN: 0.85,                // ...but never shorter than this
  LOB_T: [0.8, 0.7, 0.6],       // the wind-up before the clumps leave
  FLY: [1.7, 1.5, 1.35], FLY_MIN: 1.25,   // s in the air: the marked circle shows for all of it
  LOB_R: 2,                     // m: a clump's landing circle
  LOB_NEAR: [3.2, 4.8],         // an extra clump lands this far from a Rat
  LOB_MAX: 12,                  // clumps in the air at once (the snapshot's and the client's cap)
  SPIN_R: 5.5, SPIN_NEAR: 9,
  SPIN_T: [1.55, 1.4, 1.3], SPIN_MIN: 1.25, SPIN_ON: 0.7,   // the disc shows for SPIN_T, then the blades are out for SPIN_ON
  RING: 2.4,                    // spinlob: its ring of clumps lands this far outside the disc
  REGUNK: 1.5,                  // a Rat knocked flat slings this many spray-seconds of gunk back on it
  MIN_SECS: 40, ROOM: 0.6,      // however many sprayers and whatever the nozzle, the meter cannot empty faster than MIN_SECS (ROOM s of it may be saved up)
  ENCORE_GUNK: 1.5,             // MOW-E 2.0 wears this much more gunk (a Stadium crew's washer is twice the Club's)
};
const byStage = (s, a) => a[Math.max(0, Math.min(a.length - 1, (s.stage ?? 1) - 1))];
// A hash of an integer to [0, 1): the fight's own draws (never the crew's shared rng).
export const h01 = n => { let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
// The safety cap (s) and the spray-seconds the crew needs, by crew size.
export const fightSecs = n => BOSS.SAFE_BY_N[Math.max(1, Math.min(6, Math.floor(Number(n) || 1)))];
export const gunkSecs = n => BOSS.GUNK_BY_N[Math.max(1, Math.min(6, Math.floor(Number(n) || 1)))];
// How many laser beams at this stage: 1, 3, then 5 (a crew of 1–2: 1, 2, 3).
export const beamCount = (stage, n = 4) => (n <= 2 ? [1, 2, 3] : [1, 3, 5])[Math.max(0, Math.min(2, (stage | 0) - 1))];
export const beamOffsets = nb => nb <= 1 ? [0] : nb === 2 ? [0, BOSS.FAN] : nb === 3 ? [-BOSS.FAN, 0, BOSS.FAN] : [-2, -1, 0, 1, 2].map(k => k * BOSS.FAN5);
// The stage (1..3) for this much gunk left and this long into the fight.
export const stageOf = (gunk, ft = 0) => Math.max(gunk <= FIGHT.STAGE_AT[1] ? 3 : gunk <= FIGHT.STAGE_AT[0] ? 2 : 1, ft >= FIGHT.STAGE_T[1] ? 3 : ft >= FIGHT.STAGE_T[0] ? 2 : 1);
// How many clumps a volley flings beside the Rats (on top of one each): by stage and crew size.
export const lobExtras = (stage, n) => stage <= 1 ? (n <= 1 ? 1 : 0) : stage === 2 ? Math.max(1, Math.ceil(n / 2)) : Math.max(2, n);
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
  stage2: 'MOW-E is angry. Blades out!',
  stage3: 'MOW-E IS ENRAGED!',
  shookStamp: 'MOW-E SHOOK IT OFF',
  noBounty: 'He cleaned himself. Corporate keeps the bounty.',
  needWasher: btn => `${btn}: washer out, then spray MOW-E`,    // the bottom prompt in the fight without the washer out
  knifeAway: btn => `${btn}: put the knife away first`,   // fb4 answers: the knife out (from collecting) in the fight; then needWasher
  spray: btn => `${btn}: spray MOW-E`,                            // the bottom prompt while the washer is out and in range
  closer: 'Get closer. Spray the gunk!',                          // the bottom prompt while the washer is out but out of range
  tidy: 'Tidy crew bonus: bounty ×1.5.',
  thanks: 'MOW-E is clean. It says thanks!',
  shook: 'MOW-E shook the rest off himself.',                     // the safety cap, or the bell, came first
  stamp: 'MOW-E CLEAN',
  stamp2: 'MOW-E 2.0 CLEAN',                     // the Promotion Day crash, won
  crash: 'MOW-E heard about the ceremony.',      // the crash's PA caption (pa.js 'crash')
  regards: 'MOW-E says thanks. Whistle at his post.',   // the memo after the win
  whistle: btn => `${btn}: take MOW-E's whistle`,   // at the post
  blow: btn => `${btn}: whistle MOW-E here`,         // out in the field, carrying it
  // the feed (edge text)
  took: name => `${name} ${name === 'You' ? 'have' : 'has'} the whistle.`,
  blew: name => `${name} whistled. MOW-E's on his way.`,
  brought: n => `MOW-E brought ${n} home.`,
  coughed: n => `MOW-E coughed up ${n} ball${n === 1 ? '' : 's'}: ×${BOSS.PAYX} each.`,
  // the report's Tomorrow line: the day the backpack arrives
  eve: 'Tomorrow: Corporate ships a backpack washer.',
  // the knockdown line, once a fight, then the short repeat (the flash and the sound carry the rest)
  mowed: "Knocked flat. MOW-E can't see through the gunk.",
  mowedAgain: 'Flattened again!',
};

const clampN = n => Math.max(1, Math.min(6, Math.floor(Number(n) || 1)));
// Is today a boss day? 'club' (the fight), 'encore' (MOW-E 2.0) or null. st: the save's { tame, encore }. Never in endless, never on Promotion Day (the boss moves to the next eligible day).
// Council round 13 #3c: a Stadium Promotion Day with the encore unplayed is MOW-E 2.0's crash.
export function bossDay({ venue, venueDay, endless = false, promo = false, st = null } = {}) {
  if (endless) return null;
  const s = st ?? {};
  if (promo) return venue === BOSS.STADIUM && venueDay >= BOSS.STADIUM_DAY && !s.encore ? 'encore' : null;   // as the encore: no tame needed (a crew promoted past the Club untamed still meets it)
  if (venue === BOSS.CLUB && venueDay >= BOSS.CLUB_DAY && !s.tame) return 'club';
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
// Council round 14 #4b: the fight is over and has been for `secs` (since it was tamed). No boss today: settled.
// stepBoss counts s.t up from 0 in the outro (setPhase zeroes it).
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
// Begin the first windup inside the arena, so the first dash doesn't snap to its edge.
const entrance = { x: BOSS.BOX.x0 + 3, z: WP[0].z };

export function newBoss({ n = 4, encore = false, crash = false } = {}) {
  n = clampN(n);
  const k = encore ? BOSS.ENCORE_SPEED : 1;
  return {
    kind: 'boss', encore: !!encore, crash: !!(encore && crash), n, phase: 'warn', t: BOSS.WARN, ph: 0, ft: 0, cap: fightSecs(n), clock: 0,
    gunk: 1, washed: 0, shook: false,   // the meter (1 caked .. 0 clean) and the spray-seconds that went on it
    need: gunkSecs(n) * (encore ? FIGHT.ENCORE_GUNK : 1),   // the spray-seconds the whole meter takes
    catcher: n >= 3 ? BOSS.CATCHER_3P : BOSS.CATCHER,
    k, tele: encore ? 0.9 : n <= 2 ? 1.15 : 1, knockR: n === 1 ? BOSS.KNOCK_R_SOLO : BOSS.KNOCK_R,   // the encore is 10 % faster and tells 10 % less; a crew of 1–2 gets a longer tell
    stage: 1, step: 0, combo: 0, roarDue: false, shots: [], shotN: 0, lobs: 0, spinT: 0, ring: false,
    x: BOSS.SHED.x, z: BOSS.SHED.z, yaw: Math.atan2(-(entrance.x - BOSS.SHED.x), -(WP[0].z - BOSS.SHED.z)),
    burst: true, eaten: 0, eatenW: 0, eatT: BOSS.EAT_EVERY, immune: {}, target: null, aim: null, last: null,
    mode: null, mt: 0, chg: 1, laser: null, nb: 1, locked: false, aimT: 0, revT: 0, cd: 0, run: 0, cspeed: 0,
    coughs: 0, coughT: 0, flash: 0, sink: 0, by: {}, knocks: 0, out: null, moving: false, crew: n,
  };
}

const fwd = s => ({ x: -Math.sin(s.yaw), z: -Math.cos(s.yaw) });
// Where the catcher coughs its balls up: behind it.
export const ringOf = s => { const f = fwd(s); return { x: s.x - f.x * BOSS.RING_BACK, z: s.z - f.z * BOSS.RING_BACK }; };
// What it may eat: a resting ground ball (not sunk, snagged, drifting, Ball No. 1, a treasure, nor a Rats-only souvenir/hazard).
export const eatable = b => !!b && b.rest && !b.sunk && !b.creek && !b.drift && !b.drifting && !b.treasure && !b.hands && !b.cup && b.kind !== 'one' && b.kind !== 'treasure' && b.kind !== 'egg';   // fb4 eggs: the dragon's eggs are the Rats'
const huntable = (s, r) => !!r && r.online !== false && !(r.down > 0) && !r.driving && !r.diving && !r.aloft && !((s.immune[r.id] ?? -1) > s.clock);
export const bossLive = s => !!s && s.kind === 'boss' && (s.phase === 'warn' || s.phase === 'hunt');
export const bossFighting = s => !!s && s.kind === 'boss' && s.phase === 'hunt';

function setPhase(s, ph, out) {
  s.phase = ph; s.ph = 0; if (out) out.phase = ph;
  if (ph === 'hunt') { s.target = null; s.aim = null; s.mode = 'intro'; s.mt = 0; s.last = null; s.stage = 1; s.step = 0; s.combo = 0; }   // the fight proper
  if (ph === 'tamed') {   // it is clean: it stops, spins happily where it stands, then drives home
    s.burstAt = ringOf(s);   // where the catcher coughs up what it swallowed and the gold lands
    s.gunk = 0; s.out = 'happy'; s.t = 0; s.target = null; s.mode = null; s.laser = null; s.shots = [];
  }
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
// Use the same endpoint for the telegraph and the actual dash. Clip the straight
// path at the first wall or the hose limit instead of sliding along the boundary.
function chargeLength(s) {
  const f = fwd(s), B = BOSS.BOX, H = BOSS.HOSE;
  const dx = s.x - H.x, dz = s.z - H.z;
  const dot = dx*f.x + dz*f.z;
  const hose = Math.sqrt(Math.max(0, dot*dot + H.r*H.r - dx*dx - dz*dz)) - dot;
  const wall = (p,v,min,max) => v === 0 ? Infinity : ((v > 0 ? max : min) - p) / v;
  const aim = s.aim ? Math.hypot(s.aim.x-s.x,s.aim.z-s.z) + BOSS.CHARGE_OVER : 12;
  return Math.max(0, Math.min(aim, BOSS.CHARGE_MAX*s.cspeed, hose,
    wall(s.x,f.x,B.x0,B.x1), wall(s.z,f.z,B.z0,B.z1)));
}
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
// capped (the server and the bots): no more comes off than the fight's clock has made room for (FIGHT.MIN_SECS), so four
// Rats with turbo nozzles still get a fight. The Rat is credited with all of their spray either way.
export function washGunk(s, amount, by = null, { capped = false } = {}) {
  if (!bossFighting(s) || !(amount > 0)) return null;
  const before = s.gunk, need = s.need ?? gunkSecs(s.n);
  const off = capped ? Math.min(amount, Math.max(0, s.room ?? 0)) : amount;
  if (capped) s.room = Math.max(0, (s.room ?? 0) - off);
  s.gunk = Math.max(0, s.gunk - off / need);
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
// A laser beam's world yaw list: the locked yaw plus its fan offsets.
export const laserYaws = (yaw, nb) => beamOffsets(nb).map(o => yaw + o);
// Is (px, pz) inside a beam from (s.x, s.z) along yaw psi?
export function inBeam(s, psi, p, half = BOSS.LASER_HALF) {
  const dx = -Math.sin(psi), dz = -Math.cos(psi), ox = s.x + dx * 0.8, oz = s.z + dz * 0.8;
  const along = (p.x - ox) * dx + (p.z - oz) * dz, perp = Math.abs((p.x - ox) * dz - (p.z - oz) * dx);
  return along >= 0 && along <= BOSS.LASER_LEN && perp <= half;
}
// Every warning's length is sampled as the attack begins, so washing across a stage line can't shorten a live one.
const enraged = s => s.gunk > 0 && (s.stage ?? 1) >= 3;
const windup = (s, times, floor) => Math.max(floor, byStage(s, times) * s.tele);
// A knockdown slings gunk back on it (the server calls this for a hit no armour saved). Returns the gunk added.
export function regunk(s) {
  if (!bossFighting(s)) return 0;
  const before = s.gunk; s.gunk = Math.min(1, s.gunk + FIGHT.REGUNK / (s.need ?? gunkSecs(s.n)));
  return s.gunk - before;
}
// Is (x, z) inside the blades' disc? Inside a clump's landing circle?
export const inSpin = (s, p, r = FIGHT.SPIN_R) => Math.hypot(p.x - s.x, p.z - s.z) <= r;
export const inShot = (sh, p, r = FIGHT.LOB_R) => Math.hypot(p.x - sh.x, p.z - sh.z) <= r;
// A volley of clumps leaves: one at every Rat on foot, and `extra` more placed by the hash. ring: spinlob's volley, whose
// extras land in a ring just outside the blades' disc. They hit FLY s later, whatever MOW-E does next.
function fling(s, rats, ring = false) {
  const prey = rats.filter(r => targetable(r) && !r.helper), fly = Math.max(FIGHT.FLY_MIN, byStage(s, FIGHT.FLY) * s.tele), k = ++s.lobs;
  const put = (x, z) => { if (s.shots.length < FIGHT.LOB_MAX) s.shots.push({ id: ++s.shotN, x, z, t: fly, T: fly }); };
  for (const r of prey) put(r.x, r.z);
  const extra = lobExtras(s.stage, s.n);
  for (let j = 0; j < extra; j++) {
    const a = h01(k * 97 + j * 13 + 1) * Math.PI * 2, u = h01(k * 131 + j * 29 + 7);
    if (ring) { const d = FIGHT.SPIN_R + FIGHT.RING; put(s.x + Math.cos(a) * d, s.z + Math.sin(a) * d); continue; }
    const r = prey.length ? prey[j % prey.length] : { x: s.x, z: s.z - 8 }, d = FIGHT.LOB_NEAR[0] + (FIGHT.LOB_NEAR[1] - FIGHT.LOB_NEAR[0]) * u;
    put(r.x + Math.cos(a) * d, r.z + Math.sin(a) * d);
  }
  return s.shots.length;
}
// The next attack in this stage's script (a new stage roars first and starts its own script).
function advance(s, rats, out) {
  if (s.roarDue) { s.roarDue = false; s.step = 0; s.combo = 0; return enter(s, 'roar', rats, out); }
  const script = FIGHT.SCRIPT[(s.stage ?? 1) - 1];
  let a = script[s.step % script.length]; s.step++;
  if ((a === 'spin' || a === 'spinlob') && !rats.some(r => targetable(r) && inSpin(s, r, FIGHT.SPIN_NEAR))) a = 'charge';   // nobody near: it goes and gets someone
  if (a !== 'charge') s.combo = 0;
  enter(s, a === 'charge' ? 'rev' : a === 'laser' ? 'aim' : a === 'spin' || a === 'spinlob' ? 'spinup' : a, rats, out, a === 'spinlob');
}

function enter(s, mode, rats, out, ring = false) {
  s.mode = mode; s.mt = 0; s.laser = null;
  if (mode === 'rev') {   // it picks the next Rat and swings round to them
    const prey = nextTarget(s, rats); s.last = prey?.id ?? s.last;
    s.target = prey?.id ?? null; s.aim = prey ? { x: prey.x, z: prey.z } : null; out.target = s.target;
    s.revT = Math.max(FIGHT.REV_MIN, windup(s, BOSS.REV_T, FIGHT.REV_MIN) * (s.combo > 0 ? FIGHT.COMBO : 1));
    s.combo++;
    s.cspeed = byStage(s, BOSS.CHARGE) * s.k;
    s.locked = false;
  }
  if (mode === 'lob') { s.target = null; out.target = null; s.lobT = byStage(s, FIGHT.LOB_T) * s.tele; out.lobUp = true; }
  if (mode === 'spinup') {   // the blades swing out: the disc shows, and (spinlob) a ring of clumps is already in the air
    s.target = null; out.target = null; s.spinT = Math.max(FIGHT.SPIN_MIN, byStage(s, FIGHT.SPIN_T) * s.tele); s.ring = !!ring; out.spinUp = true;
    if (ring) { fling(s, rats, true); out.lob = true; }
  }
  if (mode === 'spin') out.spin = true;
  if (mode === 'roar') { s.target = null; out.target = null; s.aim = null; out.stage = s.stage; }
  if (mode === 'charge') { s.cd = chargeLength(s); s.run = 0; }
  if (mode === 'aim') {
    const prey = nextTarget(s, rats); s.last = prey?.id ?? s.last;
    s.target = prey?.id ?? null; s.aim = prey ? { x: prey.x, z: prey.z } : { x: BOSS.HOSE.x - 40, z: s.z }; out.target = s.target;
    s.aimT = windup(s, BOSS.AIM_T, 1.2); s.nb = beamCount(s.stage, s.n); s.locked = false; out.aimStart = true;
    s.laser = { st: 0, yaws: laserYaws(s.yaw, s.nb), lock: false };
  }
  if (mode === 'fire') { s.laser = { st: 1, yaws: laserYaws(s.yaw, s.nb), lock: true }; out.fire = true; }
  if (mode === 'cough') {   // the breather: no target, no attacks, a few seconds of splutter
    s.target = null; out.target = null; s.aim = null; s.coughs++;
    s.coughT = byStage(s, BOSS.COUGH_T) * (s.n <= 2 ? 1.15 : 1); out.cough = true;
  }
}

// One tick. ctx: { balls (Map or array), rats: [{ id, x, z, down, driving, diving, aloft, online }], weigh: b => pay weight }.
// Mutates the boss only; returns what the crew applies:
//   eaten [ids] (delete them), knocked [ids] and hits [{ id, by: 'charge'|'laser'|'spin'|'lob', x, z }] (who goes down, what
//   hit them and from where), phase (a change), target (a new target; null: none; undefined: no change), aimStart / fire /
//   cough (a laser telegraph began, it fired, the breather began), lobUp / lob / landed [{ x, z }] (the wind-up, the clumps
//   left, some came down), spinUp / spin (the disc's warning, the blades), stage (a new stage's roar), home (the happy
//   MOW-E reached its shed).
// The washing itself comes in from outside: washGunk().
export function stepBoss(s, dt, ctx = {}) {
  const out = { eaten: [], knocked: [], hits: [], phase: null, target: undefined, home: false, aimStart: false, fire: false, cough: false };
  if (!s || s.kind !== 'boss') return out;
  s.clock += dt;
  const rats = ctx.rats ?? [];
  if (s.phase === 'warn') {
    s.t -= dt;
    if (s.t <= 0) { s.t = 0; setPhase(s, 'hunt', out); }
    return out;
  }
  if (s.phase === 'tamed') {
    s.t += dt;
    if (s.out === 'happy') { s.moving = false; if (s.t >= BOSS.HAPPY) { s.out = 'home'; out.joyEnd = true; } }   // it spins and honks (the client), then heads for the shed
    else if (s.out === 'home' && driveTo(s, BOSS.SHED, BOSS.HOME, dt, 0.8)) { s.out = 'gone'; s.goneT = s.t; out.home = true; }
    return out;
  }
  // the fight: the safety clock runs, and when it runs out MOW-E shakes the last of the gunk off itself
  s.ft += dt; s.ph += dt; s.mt += dt; s.shots ??= []; s.stage ??= 1; s.step ??= 0;
  { const need = s.need ?? gunkSecs(s.n), rate = need / FIGHT.MIN_SECS; s.room = Math.min(rate * FIGHT.ROOM, (s.room ?? 0) + rate * dt); }   // the spray the meter will take this tick
  if (s.flash > 0) s.flash = Math.max(0, s.flash - dt);
  if (s.ft >= s.cap) { s.shook = true; setPhase(s, 'tamed', out); return out; }
  { const st = stageOf(s.gunk, s.ft); if (st > s.stage) { s.stage = st; s.roarDue = true; } }   // it roars when the attack in hand is over
  s.moving = false;
  const hit = (p, by, x = s.x, z = s.z) => { out.knocked.push(p.id); out.hits.push({ id: p.id, by, x, z }); if (!p.helper) s.knocks++; s.immune[p.id] = s.clock + BOSS.IMMUNE; };
  // clumps in the air come down whatever it is doing now
  if (s.shots.length) {
    let landed = false;
    for (const sh of s.shots) {
      if ((sh.t -= dt) > 0) continue;
      landed = true; (out.landed ??= []).push({ x: sh.x, z: sh.z });
      for (const p of rats) if (huntable(s, p) && !out.knocked.includes(p.id) && inShot(sh, p)) hit(p, 'lob', sh.x, sh.z);
    }
    if (landed) s.shots = s.shots.filter(sh => sh.t > 0);
  }
  switch (s.mode) {
    case 'intro': {   // out of the shed to the first lane, then a breath before the first charge
      if (s.burst) { const w = entrance; const d = steer(s, w.x, w.z, BOSS.BURST, dt, Math.PI * 4); s.moving = true; if (d < 1.5) { s.burst = false; s.mt = 0; } }
      else if (s.mt >= BOSS.INTRO_PAUSE) advance(s, rats, out);
      break;
    }
    case 'rev': {
      const prey = rats.find(p => p.id === s.target);
      if (prey && s.mt < s.revT - BOSS.REV_LOCK && targetable(prey)) s.aim = { x: prey.x, z: prey.z };   // it tracks them, then locks
      if (!s.locked && s.aim) turnTo(s, s.aim.x, s.aim.z, Math.max(BOSS.REV_TURN, Math.PI / (s.revT - BOSS.REV_LOCK)), dt);
      if (s.mt >= s.revT - BOSS.REV_LOCK) s.locked = true;
      if (s.mt >= s.revT) enter(s, 'charge', rats, out);
      break;
    }
    case 'charge': {   // a straight dash at where they stood: sidestep it
      const f = fwd(s), step = Math.min(s.cd - s.run, s.cspeed * dt);
      s.x += f.x * step; s.z += f.z * step; s.run += step; s.moving = step > 0;
      for (const p of rats) {
        if (!huntable(s, p) || out.knocked.includes(p.id)) continue;
        const dx = s.x - p.x, dz = s.z - p.z;
        const back = Math.min(step, Math.max(0,dx*f.x + dz*f.z));
        if (Math.hypot(dx-back*f.x, dz-back*f.z) >= s.knockR) continue;
        hit(p, 'charge');
      }
      if (s.run >= s.cd || s.mt >= BOSS.CHARGE_MAX) advance(s, rats, out);
      break;
    }
    case 'lob': {   // the wind-up, then the clumps leave (their circles show from that moment)
      if (s.mt >= s.lobT) { fling(s, rats); out.lob = true; advance(s, rats, out); }
      break;
    }
    case 'spinup': {   // the disc's warning: nothing hurts yet
      if (s.mt >= s.spinT) enter(s, 'spin', rats, out);
      break;
    }
    case 'spin': {   // the blades are out: everyone inside the disc goes flying
      for (const p of rats) if (huntable(s, p) && !out.knocked.includes(p.id) && inSpin(s, p)) hit(p, 'spin');
      if (s.mt >= FIGHT.SPIN_ON) advance(s, rats, out);
      break;
    }
    case 'roar': {
      if (s.mt >= FIGHT.ROAR_T) advance(s, rats, out);
      break;
    }
    case 'aim': {   // the laser's telegraph: red lines from it, tracking, then standing still for AIM_LOCK s
      const prey = rats.find(p => p.id === s.target);
      if (!s.locked) {
        if (prey && targetable(prey)) s.aim = { x: prey.x, z: prey.z };
        turnTo(s, s.aim.x, s.aim.z, Math.max(BOSS.AIM_TURN, Math.PI / (s.aimT - BOSS.AIM_LOCK)), dt);
        if (s.mt >= s.aimT - BOSS.AIM_LOCK) s.locked = true;
      }
      s.laser = { st: 0, yaws: laserYaws(s.yaw, s.nb), lock: s.locked };
      if (s.mt >= s.aimT) enter(s, 'fire', rats, out);
      break;
    }
    case 'fire': {
      for (const p of rats) {
        if (!huntable(s, p) || out.knocked.includes(p.id)) continue;
        if (s.laser.yaws.some(psi => inBeam(s, psi, p))) hit(p, 'laser');
      }
      if (s.mt >= BOSS.FIRE_T) advance(s, rats, out);
      break;
    }
    case 'cough': {
      if (s.mt >= s.coughT) advance(s, rats, out);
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
  return out;
}

// The win's payout: every swallowed ball (spilled pockets included) x1.5, as weight; gold balls; the bounty.
// A tidy crew (at most one knockdown a Rat) earns the bounty x1.5.
export const tidy = s => !!s && (s.knocks ?? 0) <= (s.n ?? 1);
// The stakes: a fight the crew did not finish (the clock or the bell came first: s.shook) is still over and MOW-E is still
// tame (the owner: "we shouldn't fail"), but Corporate keeps the bounty and there is no gold.
export const bossPayout = s => { const earned = !s?.shook, t = earned && tidy(s);
  return { n: (s?.eaten ?? 0) * BOSS.PAYX, w: (s?.eatenW ?? 0) * BOSS.PAYX, gold: earned ? Math.min(BOSS.GOLD, s?.n ?? BOSS.GOLD) : 0, bounty: earned ? BOSS.BOUNTY * (t ? BOSS.TIDY : 1) : 0, tidy: t }; };

const mmss = t => { const k = Math.max(0, Math.ceil(t)); return `${Math.floor(k / 60)}:${String(k % 60).padStart(2, '0')}`; };
// The gunk meter as a whole percent, rounded UP to the next 5 (so the Board and the HUD change at most 20 times a fight).
export const gunkPct = g => Math.max(0, Math.min(100, Math.ceil(Math.max(0, Math.min(1, g ?? 0)) * 20 - 1e-9) * 5));
// What the clients see. gunk is the meter above MOW-E (1 caked .. 0 clean).
export function bossSnap(s) {
  if (!s || s.kind !== 'boss') return null;
  const fight = bossFighting(s), r2 = v => Math.ceil(v * 100 - 1e-9) / 100;
  return { kind: 'boss', encore: s.encore, phase: s.phase, t: s.t, x: s.x, z: s.z, yaw: s.yaw, eaten: s.eaten,
    mode: fight ? s.mode : null, target: s.target, out: s.out, crew: s.crew, gunk: r2(s.gunk ?? 1), moving: s.moving, shook: !!s.shook,
    enraged: fight && enraged(s), stage: fight ? s.stage : 0, size: fight ? byStage(s, FIGHT.SIZE) : 1,
    shakeIn: fight ? Math.max(0, Math.ceil(s.cap - s.ft)) : 0,   // s until it shakes the rest off itself (the bar counts the last 30)
    ...(fight && (s.mode === 'spinup' || s.mode === 'spin') ? { spin: { r: FIGHT.SPIN_R, on: s.mode === 'spin', k: s.mode === 'spin' ? 1 : r2(Math.min(1, s.mt / s.spinT)) } } : {}),
    ...(fight && s.shots?.length ? { shots: s.shots.map(sh => [sh.id, +sh.x.toFixed(1), +sh.z.toFixed(1), r2(sh.t), r2(sh.T)]) } : {}),
    roar: fight && s.mode === 'roar', lob: fight && s.mode === 'lob',
    ...(fight && (s.mode === 'rev' || s.mode === 'charge') ? {
      lane: { locked: s.locked, radius: s.knockR, length: s.mode === 'charge' ? s.cd - s.run : chargeLength(s) },
    } : {}),
    laser: fight && s.laser ? { st: s.laser.st, lock: s.laser.lock, yaws: s.laser.yaws } : null,   // the beams' world yaws (forward is (-sin, -cos))
    cough: fight && s.mode === 'cough', wet: s.flash > 0,   // the breather; a Rat's spray is landing on it
    rage: fight && (s.mode === 'rev' || s.mode === 'aim' || s.mode === 'spinup' || s.mode === 'spin' || s.mode === 'roar'), rev: fight && s.mode === 'rev' && s.mt > (s.revT ?? 0) - 0.5,
    crash: !!s.crash };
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
    case 'hunt': return `${name} · GUNK ${gunkPct(s.gunk)} %${(s.cough ?? s.mode === 'cough') ? ' · COUGHING' : s.stage >= 3 ? ' · ENRAGED' : ''}`;
    case 'tamed': return after ? `${name} CLEAN` : null;
    default: return null;
  }
}
// The stamp: the Club fight or MOW-E 2.0, clean (there is no losing).
export const stampText = ({ encore = false, shook = false } = {}) => shook ? BOSS_LINES.shookStamp : encore ? BOSS_LINES.stamp2 : BOSS_LINES.stamp;
// The report's MOW-E row (above the goals), from endShift's report.mowe: { won, n, gold }.
export function moweRow(r) {
  if (!r) return null;
  if (r.shook) return `${r.encore ? 'MOW-E 2.0' : 'MOW-E'}: shook it off himself · ${r.n ?? 0} balls coughed up · no bounty`;
  return `${r.encore ? 'MOW-E 2.0' : 'MOW-E'}: washed clean · ${r.n ?? 0} balls coughed up · ${r.gold ?? 0} gold`;
}
// #3b: the report's Tomorrow line for MOW-E, ahead of Gary's: the boss eve. next: bossDay() for tomorrow (its venueDay + 1,
// promo false: a Promotion Day's line replaces this one at the bell).
export const moweEve = next => next === 'club' ? BOSS_LINES.eve : null;

// ---- the tame pet ---------------------------------------------------------------------------------------------------
// Which tame pass is due now (0 or 1), or -1. k: the passes already made this shift.
export function tameDue({ venue, endless = false, tame = false, shiftT, shiftSecs, k = 0 } = {}) {
  if (!tame || endless || !(venue >= 1) || k >= TAME.AT.length) return -1;
  return shiftT >= shiftSecs * TAME.AT[k] ? k : -1;
}
// Round 12 #5d: the pass seeks the field's richest spot (richest(), inside TAME.BOX; no RNG) and mows a RUN m drive
// either side of it along x, clipped to the box and kept out of the pond. No spot: the richest of the six old lanes.
// bonus: the whistle's pass (it doesn't use up a scheduled one).
const inTameBox = b => { const B = TAME.BOX, P = BOSS.POND; return b.x >= B.x0 && b.x <= B.x1 && b.z >= B.z0 && b.z <= B.z1 && Math.hypot(b.x - P.x, b.z - P.z) > P.r + 1; };
// The fallback when no ball is in the box: of the old pass's six lanes (MOWER.LANES: clear of Dimples Rock, the tractor
// and the Tiered bowls) the one with the most resting, rakeable balls within +-2 m, ties to the first.
const rakeable = b => b && b.rest && !b.sunk && !b.creek && !b.drift && !b.drifting && !b.treasure && b.kind !== 'one' && b.kind !== 'treasure' && b.kind !== 'egg';
function fallbackLane(balls) {
  const bs = (balls instanceof Map ? [...balls.values()] : balls ? [...balls] : []).filter(rakeable);
  let best = MOWER.LANES[0], most = -1;
  for (const z of MOWER.LANES) { const n = bs.filter(b => Math.abs(b.z - z) <= 2).length; if (n > most) { most = n; best = z; } }
  return best;
}
export function tameRun(balls) {
  const spot = richest({ x: 0, z: -40 }, balls, inTameBox);
  const z = spot ? spot.z : fallbackLane(balls);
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
export const whistleOpen = ({ tame = false, endless = false, venue = 0, boss = false } = {}) => tame && !endless && venue >= 1 && !boss;

// Any mower state (the boss, the tame pass, or the boss morning's update) to its snapshot and Board banner.
export const moweSnap = s => !s ? null : s.kind === 'boss' ? bossSnap(s) : s.kind === 'tame' ? tameSnap(s) : s.kind === 'update' ? s : null;
export const moweBoard = s => !s ? null : s.kind === 'boss' ? bossBoard(s) : s.kind === 'tame' ? tameBoard(s) : s.kind === 'update' ? updateBoard(s) : null;

// The save's `mowe`: { tame, encore, memo? } (an old save: untamed, no encore). An old save's `lost` count is dropped (there
// is no losing now); its second loss had tamed MOW-E, so lost >= 2 still reads as tame.
const MEMOS = [BOSS_LINES.regards];   // a save's memo is just a one-time greeting (an old loss memo is dropped on load)
export function cleanMowe(o) {
  const memo = MEMOS.includes(o?.memo) ? o.memo : null;
  const tame = o?.tame === true || (Number(o?.lost) || 0) >= 2, encore = o?.encore === true;
  return { tame, encore, ...(o?.pack === true || tame || encore ? { pack: true } : {}),   // pack: the crew owns the backpack washer (a crew past MOW-E always does)
    ...(o?.beat === true ? { beat: true } : {}), ...(memo ? { memo } : {}) };   // beat: won since Gary's last Club verdict
}
