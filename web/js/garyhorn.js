// Gary's huddle, the horn version (owner feedback): he parks at the ball return and blasts an air horn, more
// insistent each time, until every active Rat is at the return (or ~22 s pass: an AFK Rat never holds the crew).
// Then one rude motivational line, and he leaves. Pure rules, no three, no DOM: crew.mjs runs them, main.js and
// round2.js draw them. Tests: test/garyhorn.test.mjs.
import { mulberry32 } from './sim.js';

export const GATHER = Object.freeze({
  R: 8,            // m from the return: the ring (GARY.HUDDLE_R)
  MAX: 22,         // s: the longest he waits for a crew
  IDLE_MS: 20_000, // an idle Rat counts as present after this long (crew.mjs HUDDLE_IDLE_MS)
  GAP0: 3.2, GAP_STEP: 0.5, GAP_MIN: 1.2,   // s between blasts: 3.2, 2.7, 2.2 ... down to 1.2 (insistent)
  SPEECH: 3.2,     // s he talks before the verdict and the exit
});

// Seconds until the blast after blast n (n >= 1).
export const hornGap = n => Math.max(GATHER.GAP_MIN, GATHER.GAP0 - (n - 1) * GATHER.GAP_STEP);

// Solo is instant (fun-panel softlock: a lone Rat who is off elsewhere never passed the huddle goal): with one Rat there is
// nobody to gather, so there is no horn and the huddle counts. A crew waits for everyone, up to MAX.
export const newGather = n => (n <= 1
  ? { t: 0, n: 0, next: 0, done: true, reason: 'solo', max: 0, nIn: n, of: n }
  : { t: 0, n: 0, next: 0, done: false, reason: null, max: GATHER.MAX, nIn: 0, of: n });

const near = (p, stand, r) => Math.hypot(p.x - stand.x, p.z - stand.z) < r;
// Is this Rat "there"? Within the ring, or idle long enough that waiting would be pointless.
export const gatherIn = (p, stand, now, r = GATHER.R, idleMs = GATHER.IDLE_MS) => near(p, stand, r) || now - (p.movedAt ?? now) > idleMs;

// One server step. players: the online Rats ({ id, x, z, movedAt }). Mutates st. Returns { horn: n | null, out: [ids] }
// horn is the blast to sound this step; out lists the Rats still away when it sounds.
export function stepGather(st, players, dt, stand, now) {
  const res = { horn: null, out: [] };
  if (st.done) return res;
  st.t += dt;
  const away = players.filter(p => !gatherIn(p, stand, now));
  st.of = players.length; st.nIn = players.length - away.length;
  if (!away.length) { st.done = true; st.reason = st.n ? 'gathered' : 'ready'; return res; }
  if (st.t >= st.max) { st.done = true; st.reason = 'timeout'; return res; }
  if (st.t >= st.next) { st.n++; st.next = st.t + hornGap(st.n); res.horn = st.n; res.out = away.map(p => p.id); }
  return res;
}

// What Gary shouts from his bubble on each blast (they get cross).
export const HORN_SHOUTS = ['ALL TO THE RETURN!', 'THAT MEANS YOU!', 'I SAID ALL OF YOU!', 'TODAY, PLEASE!', 'MY HORN IS TIRED!'];
export const hornShout = n => HORN_SHOUTS[Math.min(HORN_SHOUTS.length, Math.max(1, n)) - 1];
// The one sign while he honks (centre text, <= 8 words): one per visit from this small pool, held up the whole time.
export const GATHER_SIGNS = Object.freeze([
  "HUDDLE AT THE BALL RETURN. GARY'S WAITING.",
  "Gary's honking. Ball return. Now.",
  'Ball return. Gary has a horn.',
  "Gary's tapping his watch. Ball return.",
  "Everyone to the ball return. Gary's waiting.",
  'Ball return! Gary brought a horn.',
]);
export const signIndex = (day, seed = 1) => Math.floor(mulberry32(((seed | 0) ^ Math.imul((day | 0) + 9, 0x9e3779b1)) >>> 0)() * GATHER_SIGNS.length);
export const gatherSign = i => GATHER_SIGNS[((i | 0) % GATHER_SIGNS.length + GATHER_SIGNS.length) % GATHER_SIGNS.length];
// How long a blast's sign is held: until the next blast is due, and a beat over (each blast refreshes it).
export const signSecs = n => hornGap(n) + 1;

// The Board while he waits: "GARY · ALL TO THE RETURN · 2/4"; null when he isn't gathering.
export const gatherBoard = g => (g?.gather ? `GARY · ALL TO THE RETURN · ${g.gather.nIn}/${g.gather.of}` : null);

// The motivational line (centre, <= 8 words, PG, a bit rude). Picked from the crew's seed and the day.
export const GARY_SPEECH = Object.freeze([
  'Remarkable. Nobody expected this little from you.',
  'Keep going. Somebody has to be the example.',
  'Dream big. Then lower it. Then lower again.',
  'You are exactly as good as you look.',
  'Believe in yourselves. Somebody should.',
  "Excellence is a journey. You're still parked.",
  'Teamwork makes the dream work. Not yours.',
  "I've seen worse. Once. Briefly. At a landfill.",
  "Give it everything. It won't take long.",
  "Aim high. Your swings certainly don't.",
  "Today's goal: fewer excuses. Same ability.",
  'Be the change. Please. Any change.',
]);
export const speechIndex = (day, seed = 1) => Math.floor(mulberry32(((seed | 0) ^ Math.imul((day | 0) + 77, 0x85ebca6b)) >>> 0)() * GARY_SPEECH.length);
export const speechLine = i => GARY_SPEECH[((i | 0) % GARY_SPEECH.length + GARY_SPEECH.length) % GARY_SPEECH.length];
