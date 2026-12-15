// Range Rat²: the mice's acting. Pure (no THREE): a clip is a small function that writes a pose from a clip time.
//   clip(p, t, seed)   p: a pose (newPose), t: seconds into the clip (walk / run / jog / carry / tiptoe / stagger: stride
//                      cycles), seed: 0..1 per mouse so nobody moves in step with anybody else.
// mice.js turns the pose into instance matrices. Angles are radians; lengths are cm at scale 1.
//   bob, lift      pelvis drop / whole mouse up      lean, roll, twist   the body about the hips (+lean: forward)
//   sq             squash and stretch (1 = rest; volume is kept)
//   hy, hp, hr     head yaw, pitch (+: looks down), roll      earL, earR   ear flick (+: back)
//   lid            0 open .. 1 shut                           aRF/aLF      arm forward raise, aRO/aLO outward raise
//   lRF/lLF        leg forward swing, lO splay                tail, tailUp tail wag and lift
//   flat           1 lying on its back, -1 face down          expr, brow   EXPR / BROW below
// "R" is the mouse's own right hand (screen left when it faces you); the held item is in it.
export const EXPR = { smile: 0, open: 1, grimace: 2, ko: 3, flat: 4 };
export const BROW = { calm: 0, cross: 1, worried: 2 };
export const SWING = { dur: 2.6, impact: 1.32 };   // a golfer's swing: when the club meets the ball
// One-shot clips hold their last pose; these are their natural lengths (s).
export const ONESHOT = { startle: 1.1, pick: 0.8, tip: 1.4, swing: SWING.dur, yawn: 2.4 };

export function newPose() { return resetPose({}); }
export function resetPose(p) {
  p.bob = 0; p.lift = 0; p.lean = 0; p.roll = 0; p.twist = 0; p.hy = 0; p.hp = 0; p.hr = 0; p.earL = 0; p.earR = 0; p.lid = 0;
  p.aRF = 0; p.aLF = 0; p.lRF = 0; p.lLF = 0; p.tail = 0; p.tailUp = 0; p.flat = 0; p.expr = 0; p.brow = 0;
  p.sq = 1; p.aRO = 0.12; p.aLO = 0.12; p.lO = 0.05;
  return p;
}

const TAU = Math.PI * 2, PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = v => { v = clamp01(v); return v * v * (3 - 2 * v); };
const span = (t, a, b) => clamp01((t - a) / (b - a));
// Overshoot toward 1: rises past it and settles (the cartoon "boing").
export const springy = v => { v = clamp01(v); return 1 - Math.exp(-6 * v) * cos(9 * v); };
// An ear flick now and then: 0 most of the time, a fast wiggle every few seconds.
const twitch = (t, k) => { const ph = (t * (0.31 + k * 0.17) + k * 7) % 1; return ph < 0.06 ? sin(ph / 0.06 * TAU * 2) * 0.35 : 0; };
// A blink every 3-5 s, about 0.14 s long; returns lid closure 0..1.
export function blink(t, k) { const per = 3.2 + k * 1.9, ph = (t + k * 11) % per; return ph < 0.14 ? sin(ph / 0.14 * PI) : 0; }

function breathe(p, t, k) {
  p.sq = 1 + 0.022 * sin(t * 2.3 + k * 5);
  p.earL += twitch(t, k); p.earR += twitch(t + 1.7, k * 0.7 + 0.2);
  p.tail += 0.25 * sin(t * 1.7 + k * 3);
}

export const CLIPS = {
  idle(p, t, k) {
    breathe(p, t, k);
    // Looking around: two slow sines so it never quite repeats.
    p.hy = 0.45 * sin(t * 0.41 + k * 9) + 0.25 * sin(t * 1.07 + k * 3);
    p.hp = 0.08 * sin(t * 0.53 + k * 2) - 0.05;
    p.hr = 0.12 * sin(t * 0.29 + k * 4);
    p.aRO = p.aLO = 0.18 + 0.03 * sin(t * 2.3 + k * 5);
    p.roll = 0.03 * sin(t * 0.7 + k);
  },
  walk(p, t) {
    const ph = t * TAU, s = sin(ph);
    p.lRF = 0.6 * s; p.lLF = -0.6 * s; p.aRF = -0.5 * s; p.aLF = 0.5 * s;
    p.bob = 0.16 * abs(s) - 0.08; p.roll = 0.07 * s; p.lean = 0.08;
    p.hp = -0.04 * abs(s); p.hr = -0.05 * s;
    p.tail = 0.4 * sin(ph + 1); p.tailUp = 0.15;
    p.earL = p.earR = 0.12 * sin(ph * 2);
    p.aRO = p.aLO = 0.22;
  },
  // Panic: arms straight up, legs a blur, mouth open, ears flat back.
  run(p, t, k) {
    const ph = t * TAU, s = sin(ph);
    p.lRF = 0.95 * s; p.lLF = -0.95 * s;
    p.aRO = p.aLO = 2.75; p.aRF = 0.25 + 0.35 * sin(ph * 2); p.aLF = 0.25 - 0.35 * sin(ph * 2);
    p.bob = 0.35 * abs(s); p.lift = 0.25 * abs(s);
    p.lean = 0.22; p.roll = 0.12 * s;
    p.hy = 0.25 * sin(ph * 0.5 + k); p.hp = -0.15;
    p.earL = p.earR = 0.7; p.tailUp = 0.6; p.tail = 0.25 * sin(ph * 2);
    p.expr = EXPR.open; p.brow = BROW.worried;
  },
  // Hurrying, not panicking: a fast walk with pumping arms.
  jog(p, t) {
    const ph = t * TAU, s = sin(ph);
    p.lRF = 0.85 * s; p.lLF = -0.85 * s; p.aRF = -0.9 * s; p.aLF = 0.9 * s;
    p.aRO = p.aLO = 0.3; p.bob = 0.3 * abs(s); p.lean = 0.2; p.roll = 0.06 * s;
    p.tail = 0.5 * s; p.tailUp = 0.3; p.earL = p.earR = 0.35;
  },
  // A full thimble held out in front: short steps, a big side-to-side waddle, leaning back against the weight.
  carry(p, t) {
    const ph = t * TAU, s = sin(ph);
    p.lRF = 0.38 * s; p.lLF = -0.38 * s; p.lO = 0.2;
    p.aRF = p.aLF = 1.05; p.aRO = p.aLO = -0.28;
    p.roll = 0.16 * s; p.twist = 0.1 * s; p.lean = -0.12;
    p.bob = 0.12 * abs(s) - 0.1; p.hr = -0.1 * s;
    p.tail = 0.3 * s;
  },
  // A real golf ball held up on its back: knees shaking, eyes squeezed, swaying like a tower about to go.
  heave(p, t) {
    const shake = 0.035 * sin(t * 47);
    p.aRF = p.aLF = 2.75; p.aRO = p.aLO = 0.35;
    p.lean = 0.42 + 0.12 * sin(t * 1.4); p.roll = 0.2 * sin(t * 1.9) + shake;
    p.bob = -0.35 + shake; p.lO = 0.32; p.lRF = 0.25 * sin(t * 1.9); p.lLF = -0.25 * sin(t * 1.9);
    p.sq = 0.9; p.lid = 0.55; p.hp = -0.25; p.expr = EXPR.grimace; p.brow = BROW.worried;
    p.earL = p.earR = 0.4 + shake * 4; p.tail = 0.5 * sin(t * 9);
  },
  // Shoulder to something heavy: leaning in hard, slow scrabbling steps.
  push(p, t) {
    const ph = t * TAU * 0.55, shake = 0.03 * sin(t * 41);
    p.lean = 0.62; p.aRF = p.aLF = 1.55 + shake; p.aRO = p.aLO = -0.12;
    p.lRF = -0.5 + 0.45 * sin(ph); p.lLF = -0.5 - 0.45 * sin(ph);
    p.bob = -0.25 + 0.08 * abs(sin(ph)); p.hp = -0.45; p.lid = 0.45;
    p.expr = EXPR.grimace; p.brow = BROW.worried; p.tail = 0.6 * sin(t * 5); p.tailUp = 0.5;
  },
  // A golf swing, side-on: address and waggle, a slow coil, a beat at the top, a whip through the ball,
  // a big follow-through that overshoots, then a pose to admire the shot. Hands joined: both arms share the angle.
  swing(p, t) {
    const im = SWING.impact;
    let a;   // + : club back over the right shoulder, - : through to the left
    if (t < 0.45) a = 0.12 * sin(t * 18);                                     // waggle
    else if (t < 1.05) a = 2.35 * smooth(span(t, 0.45, 1.05));                // coil
    else if (t < 1.16) a = 2.35 + 0.08 * span(t, 1.05, 1.16);                 // the beat at the top (anticipation)
    else if (t < im) { const u = span(t, 1.16, im); a = 2.43 * (1 - u * u * u) - 0.25 * u; }   // the strike: slow, then a whip
    else if (t < 1.62) a = -0.25 - 2.45 * sin(span(t, im, 1.62) * PI / 2);     // follow-through, past vertical
    else if (t < 2.2) a = -2.7 + 0.25 * sin(span(t, 1.62, 2.2) * PI);          // hold the finish, a little wobble
    else a = -2.7 * (1 - smooth(span(t, 2.2, SWING.dur)));                    // relax
    p.aRO = a; p.aLO = -a;          // both hands travel toward the mouse's right on the backswing
    p.aRF = p.aLF = 0.45 + 0.2 * abs(a) / 2.7;
    p.twist = -0.38 * a; p.lean = 0.3 - (t > im ? 0.25 * span(t, im, 1.7) : 0);
    p.hp = t < im ? 0.35 : 0.35 - 0.6 * span(t, im, 1.5);       // eyes on the ball, then up to watch it go
    p.hy = t < im ? 0.25 * a / 2.4 : -0.65 * span(t, im, 1.45);
    p.lO = 0.22; p.lRF = t > im ? -0.2 * span(t, im, 1.6) : 0;
    p.sq = t > 1.05 && t < 1.16 ? 0.95 : t > im && t < im + 0.12 ? 1.06 : 1;
    p.lid = t > 1.05 && t < im ? 0.35 : 0;
    p.expr = t > 1.0 && t < im + 0.15 ? EXPR.grimace : EXPR.smile;
    p.brow = t > 1.0 && t < 1.5 ? BROW.cross : BROW.calm;
    p.earL = p.earR = t > im && t < 1.6 ? 0.5 : 0; p.tail = -0.5 * a / 2.7;
  },
  // Pressure washing: braced, the wand forward, sweeping side to side with the kick of the jet.
  spray(p, t, k) {
    const kick = 0.025 * sin(t * 53);
    p.aRF = 1.25 + kick; p.aLF = 1.05 + kick; p.aRO = 0.05; p.aLO = -0.35;
    p.twist = 0.3 * sin(t * 1.3 + k); p.lean = 0.12 - kick; p.lO = 0.28; p.lRF = 0.3; p.lLF = -0.25;
    p.bob = -0.15 + kick; p.hy = 0.15 * sin(t * 1.3 + k); p.hp = 0.08;
    p.brow = BROW.cross; p.tail = 0.4 * sin(t * 4); p.tailUp = 0.3; p.lid = 0.25;
  },
  // Asleep, slumped back against the sugar cube: big slow breaths, head lolling, mouth open on the snore.
  sleep(p, t) {
    const br = sin(t * 1.25);
    p.flat = 0.32; p.sq = 1 + 0.06 * br; p.lid = 1;
    p.hr = 0.45 + 0.05 * br; p.hp = -0.15 + 0.06 * br; p.hy = 0.25;
    p.aRO = 0.55; p.aLO = 0.65; p.aRF = 0.35; p.lRF = 1.35; p.lLF = 1.2; p.lO = 0.35; p.bob = -0.5;
    p.expr = br > 0.2 ? EXPR.open : EXPR.flat; p.earL = 0.35; p.earR = 0.2; p.tail = 0.1 * br;
  },
  // A jump-scare: crouch, spring up stretched with arms and ears high, squash on landing, settle with a wobble.
  startle(p, t) {
    if (t < 0.1) { const u = t / 0.1; p.sq = 1 - 0.2 * u; p.bob = -0.4 * u; }
    else if (t < 0.55) { const u = span(t, 0.1, 0.55); p.lift = 4.2 * sin(u * PI); p.sq = 1.25 - 0.2 * u; p.aRO = p.aLO = 2.6; p.lRF = 0.5; p.lLF = -0.4; p.lO = 0.4; }
    else if (t < 0.68) { const u = span(t, 0.55, 0.68); p.sq = 1 - 0.3 * sin(u * PI); p.bob = -0.5 * sin(u * PI); p.aRO = p.aLO = 1.6; }
    else { const u = span(t, 0.68, ONESHOT.startle); p.sq = 1 + 0.08 * Math.exp(-5 * u) * sin(u * 25); p.aRO = p.aLO = 1.6 * (1 - u) + 0.12; }
    p.expr = EXPR.open; p.brow = BROW.worried; p.earL = p.earR = -0.35; p.tailUp = 1; p.tail = 0.3 * sin(t * 30);
  },
  // Inspection day: sweeping like its life depends on it, eyes darting to see who is watching.
  pretend(p, t) {
    const s = sin(t * 13);
    p.aRF = 0.85 + 0.15 * s; p.aLF = 0.95 + 0.15 * s; p.aRO = -0.15 + 0.45 * s; p.aLO = -0.5 - 0.45 * s;
    p.twist = 0.45 * s; p.lean = 0.28; p.bob = -0.12 + 0.08 * abs(s); p.lO = 0.25;
    p.hy = 0.5 * (sin(t * 2.1) > 0 ? 1 : -1); p.hp = 0.1;
    p.expr = EXPR.grimace; p.brow = BROW.worried; p.earL = p.earR = 0.2 * s; p.tail = 0.6 * s;
  },
  // Standing to attention for the inspector.
  salute(p, t) {
    const u = springy(t / 0.35);
    p.aRF = 2.55 * u; p.aRO = -0.75 * u; p.lean = -0.1; p.sq = 1.04; p.hp = -0.08;
    p.brow = BROW.worried; p.earL = p.earR = -0.2;
  },
  // Toe to toe: arms waving, chin jutting, stamping.
  argue(p, t, k) {
    const a = sin(t * 7 + k * 3), b = sin(t * 7 + 2 + k * 3), jab = sin(t * 3.5 + k);
    p.aRF = 1.25 + 0.6 * a; p.aLF = 1.0 + 0.6 * b; p.aRO = 0.2 + 0.3 * b; p.aLO = 0.25;
    p.lean = 0.18 + 0.14 * jab; p.hp = -0.18 + 0.1 * jab; p.bob = 0.12 * abs(sin(t * 7));
    p.lRF = 0.25 * Math.max(0, sin(t * 3.5)); p.expr = sin(t * 5 + k) > -0.3 ? EXPR.open : EXPR.grimace;
    p.brow = BROW.cross; p.earL = p.earR = 0.45; p.tail = 0.8 * sin(t * 9); p.tailUp = 0.6;
  },
  // Both paws on something, leaning back, jerking it home.
  tug(p, t, k) {
    const j = sin(t * 3.2 + k * PI);
    p.aRF = p.aLF = 1.45; p.aRO = p.aLO = -0.3; p.lean = -0.38 + 0.18 * j; p.lO = 0.35; p.lRF = 0.45; p.lLF = -0.2;
    p.bob = -0.3; p.hp = -0.1; p.lid = 0.3; p.expr = EXPR.grimace; p.brow = BROW.cross; p.earL = p.earR = 0.5;
    p.tail = 0.5 * j;
  },
  cheer(p, t) {
    const ph = t * TAU * 1.5, up = abs(sin(ph));
    p.lift = 1.3 * up; p.sq = 0.9 + 0.2 * up; p.aRO = 2.5 + 0.35 * sin(ph * 2); p.aLO = 2.5 - 0.35 * sin(ph * 2);
    p.lRF = 0.4 * up; p.lLF = -0.3 * up; p.hp = -0.25; p.expr = EXPR.open;
    p.earL = p.earR = -0.25; p.tailUp = 0.8; p.tail = 0.7 * sin(ph * 2);
  },
  // Seeing stars: the body circles on its feet, the head circles the other way.
  dizzy(p, t) {
    p.roll = 0.32 * sin(t * 2.4); p.lean = 0.18 * cos(t * 2.4); p.hr = -0.35 * sin(t * 3.1); p.hy = 0.3 * cos(t * 3.1);
    p.aRO = 0.8 + 0.3 * sin(t * 2.4); p.aLO = 0.8 - 0.3 * sin(t * 2.4);
    p.lRF = 0.35 * sin(t * 4.8); p.lLF = -0.35 * sin(t * 4.8); p.lO = 0.3; p.bob = -0.1;
    p.expr = EXPR.ko; p.earL = 0.6; p.earR = -0.3; p.tail = 0.6 * sin(t * 2.4);
  },
  // A staggering walk while still seeing stars.
  stagger(p, t, k) {
    CLIPS.dizzy(p, t * 1.6, k);
    const s = sin(t * TAU);
    p.lRF = 0.6 * s; p.lLF = -0.6 * s; p.bob = 0.12 * abs(s) - 0.1;
  },
  // Knocked flat on its back, limbs out, a twitching foot.
  flop(p, t) {
    const fall = t < 0.3 ? smooth(t / 0.3) : 1, bounce = t > 0.3 && t < 0.7 ? 0.12 * sin(span(t, 0.3, 0.7) * PI) : 0;
    p.flat = fall - bounce; p.lift = bounce * 4;
    p.aRO = p.aLO = 1.3 * fall; p.lRF = 0.5 * fall; p.lLF = 0.3 * fall + (t > 1.2 ? 0.25 * Math.max(0, sin(t * 11)) : 0); p.lO = 0.5 * fall;
    p.expr = EXPR.ko; p.earL = p.earR = 0.8 * fall; p.tailUp = -0.4;
    p.sq = t > 0.3 && t < 0.5 ? 0.8 : 1;
  },
  // Face down on the felt, arms out in front, tail up.
  faceplant(p, t) {
    const fall = t < 0.28 ? smooth(t / 0.28) : 1;
    p.flat = -fall; p.aRF = p.aLF = 2.6 * fall; p.aRO = p.aLO = 0.4 * fall; p.lRF = -0.3 * fall; p.lLF = -0.5 * fall;
    p.expr = EXPR.ko; p.tailUp = 1.2 * fall; p.tail = t > 0.8 ? 0.4 * sin(t * 6) : 0;
    p.sq = t > 0.28 && t < 0.45 ? 0.85 : 1;
  },
  // Frozen. Not a breath, not a blink: the show turns the head toward you.
  stare(p) {
    p.aRO = p.aLO = 0.15; p.expr = EXPR.flat; p.lid = 0.12; p.earL = p.earR = -0.1;
  },
  // Crouched at a hole, nose first, tail up and twitching with curiosity.
  peek(p, t) {
    p.lean = 0.75; p.bob = -0.55; p.lRF = 0.65; p.lLF = 0.55; p.lO = 0.35; p.aRF = 0.85; p.aLF = 0.75; p.aRO = p.aLO = -0.1;
    p.hp = 0.15 + 0.06 * sin(t * 1.3); p.hy = 0.12 * sin(t * 0.8); p.earL = p.earR = -0.3;
    p.tailUp = 0.9; p.tail = 0.25 * sin(t * 7); p.brow = BROW.worried;
  },
  // At the wheel: legs out, paws on the wheel, jiggling with the road.
  drive(p, t, k) {
    p.lRF = p.lLF = 1.45; p.lO = 0.15; p.aRF = p.aLF = 1.2; p.aRO = 0.25 * sin(t * 0.9 + k) - 0.15; p.aLO = -0.25 * sin(t * 0.9 + k) - 0.15;
    p.bob = 0.04 * sin(t * 23); p.hy = 0.25 * sin(t * 0.5 + k * 4); p.hp = -0.05; p.tail = 0.2 * sin(t * 2); p.earL = p.earR = 0.2;
    p.lean = -0.05;
  },
  // Clipboard up, head down, the pen going; a glance up every so often.
  write(p, t, k) {
    const look = ((t + k * 5) % 4.5) > 3.6;
    p.aRF = 1.0; p.aRO = -0.25; p.aLF = 1.05 + 0.05 * sin(t * 19); p.aLO = -0.45 + 0.1 * sin(t * 13);
    p.hp = look ? -0.05 : 0.38; p.hy = look ? 0.35 * sin(k * 9) : -0.08; p.lid = look ? 0 : 0.3;
    p.bob = 0.03 * sin(t * 2.3); p.tail = 0.2 * sin(t * 1.5); p.earL = look ? 0 : 0.15;
  },
  // One eye to the telescope, both paws on the tube.
  scope(p, t) {
    p.lean = 0.12; p.hp = -0.55; p.hy = 0.05 * sin(t * 0.7); p.aRF = 2.0; p.aLF = 1.8; p.aRO = 0.15; p.aLO = -0.3;
    p.lid = 0.5; p.lRF = 0.2; p.lLF = -0.1; p.tail = 0.3 * sin(t * 2); p.tailUp = 0.3; p.earL = 0.2;
  },
  // Bending to scoop up a ball.
  pick(p, t) {
    const u = sin(span(t, 0, ONESHOT.pick) * PI);
    p.lean = 0.95 * u; p.bob = -0.45 * u; p.lRF = 0.5 * u; p.lLF = 0.35 * u; p.aRF = 0.25 + 0.6 * u; p.aLF = 0.7 * u; p.hp = 0.3 * u;
    p.tailUp = 0.6 * u;
  },
  // Tipping the thimble out: up on tiptoe, a shake, a satisfied bounce.
  tip(p, t) {
    const u = smooth(t / 0.4), shake = t > 0.4 && t < 1.0 ? sin(t * 40) * 0.12 : 0;
    p.aRF = 2.1 * u + shake; p.aLF = 2.0 * u + shake; p.aRO = p.aLO = -0.2; p.lift = 0.35 * u; p.sq = 1 + 0.06 * u;
    p.hp = -0.35 * u; p.tail = 0.6 * sin(t * 8);
  },
  // "Sorry! Sorry!": a sheepish wave.
  wave(p, t) {
    p.aRO = 2.5; p.aRF = 0.3 + 0.35 * sin(t * 11); p.hr = 0.25; p.hp = 0.12; p.lean = 0.06; p.sq = 0.97;
    p.expr = EXPR.grimace; p.brow = BROW.worried; p.earL = p.earR = 0.5; p.tail = 0.3 * sin(t * 3);
  },
  // Nothing to see here: paws behind the back, looking at the ceiling, rocking on its heels.
  whistle(p, t) {
    p.aRF = p.aLF = -0.55; p.aRO = p.aLO = -0.15; p.hp = -0.45; p.hy = 0.55; p.hr = -0.15;
    p.lean = -0.06 + 0.06 * sin(t * 2.5); p.lift = 0.15 * Math.max(0, sin(t * 2.5)); p.expr = EXPR.open;
    p.tail = 0.4 * sin(t * 2.5);
  },
  nod(p, t, k) { CLIPS.write(p, 0.5, k); p.hp = 0.1 + 0.3 * Math.max(0, sin(t * 9)); p.hy = 0; p.lid = 0; p.expr = EXPR.smile; },
  shake(p, t, k) { CLIPS.write(p, 0.5, k); p.hy = 0.5 * sin(t * 10); p.hp = 0.12; p.lid = 0.35; p.expr = EXPR.flat; p.brow = BROW.cross; },
  // On tiptoe: high slow knees, paws up, head swivelling.
  tiptoe(p, t, k) {
    const s = sin(t * TAU);
    p.lRF = 0.9 * Math.max(0, s); p.lLF = 0.9 * Math.max(0, -s); p.lift = 0.45 * abs(s);
    p.lean = 0.25; p.aRF = p.aLF = 1.55; p.aRO = p.aLO = -0.35; p.hy = 0.55 * sin(t * 0.7 + k * 4); p.hp = -0.05;
    p.brow = BROW.cross; p.tail = 0.2 * s; p.tailUp = 0.7; p.earL = p.earR = -0.2;
  },
  // Sitting on the felt, legs out: dazed or resting.
  sit(p, t, k) {
    breathe(p, t, k);
    p.bob = -1.05; p.lRF = p.lLF = 1.5; p.lO = 0.3; p.aRO = p.aLO = 0.6; p.aRF = p.aLF = 0.2; p.lean = -0.1;
    p.hy = 0.3 * sin(t * 0.6 + k);
  },
  yawn(p, t) {
    const u = sin(span(t, 0, ONESHOT.yawn) * PI);
    p.aRO = p.aLO = 2.7 * u; p.aRF = p.aLF = 0.3 * u; p.lean = -0.25 * u; p.sq = 1 + 0.1 * u; p.hp = -0.4 * u; p.lid = 0.85 * u;
    p.expr = u > 0.25 ? EXPR.open : EXPR.smile; p.earL = p.earR = -0.3 * u; p.tail = 0.3 * sin(t * 2);
  },
};
