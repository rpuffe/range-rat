// The machine shop's minigames, as pure gesture rules (fb4 games lane: design/fb4-games.md). garage.js feeds them the
// player's input each frame (pad, keys or mouse, already turned into a handle position, a stick vector or a side) and
// draws what they return. No DOM, no THREE: test/garagegames.test.mjs pins the feel.
//
//   PUMP   work the handle up and down (left stick, or LT / RT in turn, or W / S, or drag). Each half-stroke adds
//          pressure, which drains as it flows. Too little: a trickle. The green: double flow. Too much: the hose kicks off
//          and the pressure dumps. A steady rhythm (about two strokes a second) sits in the green.
//   BOLT   spin the stick round (or WASD round in turn, or drag circles): a full turn is one step; a quick one is clean.
//   TIRE   jack it up: LT, RT, LT, RT (or A / D in turn, or drag side to side); each swap is one step, a quick one clean.
//   DENT   a ring closes on the dent: press Ⓐ / Space / click as it lands on it. The ring starts again after each knock.

// ---- the pump --------------------------------------------------------------------------
export const PUMP = {
  STROKE: 0.15,       // pressure a half-stroke adds
  LEAK: 0.2,          // pressure falls by LEAK + DRAIN * p a second
  DRAIN: 0.55,
  FLOW: 0.12,         // under this, nothing flows
  GREEN: [0.45, 0.8], // double flow
  OVER: 1,            // at this the hose kicks off...
  KICK: 0.8,          // ...for this long (s), no flow, the handle does nothing...
  KICK_TO: 0.3,       // ...and the pressure drops to this
  END: 0.55,          // the handle counts as at an end past this
};
export const newPump = () => ({ p: 0, kick: 0, side: 0 });
// The handle (y -1 top .. +1 bottom): 1 when it reaches the other end (a half-stroke), else 0. The first end it reaches
// from rest only sets the side.
export function strokeStep(s, y) {
  const end = y > PUMP.END ? 1 : y < -PUMP.END ? -1 : 0;
  if (!end || end === s.side) return 0;
  const was = s.side; s.side = end;
  return was ? 1 : 0;
}
// One frame of the pump: { flow, green, kicked } (kicked: the hose just blew off this frame).
export function pumpStep(s, dt, strokes) {
  if (s.kick > 0) { s.kick = Math.max(0, s.kick - dt); return { flow: false, green: false, kicked: false }; }
  s.p = Math.max(0, s.p + strokes * PUMP.STROKE - (PUMP.LEAK + PUMP.DRAIN * s.p) * dt);
  if (s.p >= PUMP.OVER) { s.p = PUMP.KICK_TO; s.kick = PUMP.KICK; return { flow: false, green: false, kicked: true }; }
  const flow = s.p >= PUMP.FLOW;
  return { flow, green: flow && s.p >= PUMP.GREEN[0] && s.p <= PUMP.GREEN[1], kicked: false };
}

// ---- the bolt ----------------------------------------------------------------------------
export const SPIN = { MIN: 0.5, GOOD_SECS: 1.1, JUMP: 0.75 * Math.PI, JITTER: 0.05 };
export const newSpin = () => ({ a: null, acc: 0, t: 0, dir: 0 });
// The stick (x right, y down): 'good' | 'ok' on each full turn (either way round), else null. A centred stick keeps its
// last angle and stops the clock, so tapping W, D, S, A in turn on a keyboard spins it too. A jump of more than JUMP
// (the stick flicked across, or W then S) only moves the start.
export function spinStep(s, x, y, dt) {
  if (Math.hypot(x, y) < SPIN.MIN) return null;
  s.t += dt;
  const a = Math.atan2(y, x);
  if (s.a == null) { s.a = a; return null; }
  let d = a - s.a; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
  s.a = a;
  if (Math.abs(d) > SPIN.JUMP || Math.abs(d) < 1e-6) return null;
  const dir = Math.sign(d);
  if (s.dir && dir !== s.dir) { if (Math.abs(d) < SPIN.JITTER) return null; s.acc = 0; s.t = 0; }
  s.dir = dir; s.acc += Math.abs(d);
  if (s.acc < 2 * Math.PI - 1e-6) return null;
  s.acc -= 2 * Math.PI;
  const q = s.t <= SPIN.GOOD_SECS ? 'good' : 'ok'; s.t = 0;
  return q;
}
export const spinTurn = s => Math.min(1, s.acc / (2 * Math.PI));   // how far round this turn is (the drawing)

// ---- the tire jack -------------------------------------------------------------------------
export const JACK = { GOOD_SECS: 0.6 };
export const newJack = () => ({ side: 0, t: 0 });
// side: -1 (LT / A / left), +1 (RT / D / right), 0 neither. Each swap to the other side is a step: 'good' if it came
// within GOOD_SECS of the last one, else 'ok'. The first side from rest only sets it.
export function jackStep(s, side, dt) {
  s.t += dt;
  if (!side || side === s.side) return null;
  const was = s.side; s.side = side;
  const t = s.t; s.t = 0;
  if (!was) return null;
  return t <= JACK.GOOD_SECS ? 'good' : 'ok';
}

// ---- the dent ----------------------------------------------------------------------------------
// The ring closes from three times the dent's size to nothing over PERIOD; it is on the dent at phase 2/3.
export const KNOCK = { PERIOD: 1.1, HIT: [0.57, 0.77] };
export const ringPhase = t => (Math.max(0, t) / KNOCK.PERIOD) % 1;
export const knockQ = phase => (phase >= KNOCK.HIT[0] && phase <= KNOCK.HIT[1] ? 'good' : 'ok');

// ---- co-op: which spot a Rat starts on ----------------------------------------------------------
// The first undone spot nobody else is on, counting from this Rat's place among the Rats at the shop (rank), so a crew
// of four spreads over a beat-up cart's four spots by itself. done(i), busy(i): spot i is fixed / a mate is on it.
export function pickSpot(n, rank, done, busy) {
  for (const pass of [true, false]) for (let k = 0; k < n; k++) { const i = (rank + k) % n; if (!done(i) && (!pass || !busy(i))) return i; }
  return -1;
}
