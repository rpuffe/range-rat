// The Living World: moments, the small helpers every script uses. Pure maths over numbers, no allocation (a script runs
// every frame): results go into the shared scratch S, and poses are string literals, never built strings.
import { clamp01, smooth, along } from './clock.js';

export const PI = Math.PI, TAU = Math.PI * 2;
export const S = { x: 0, y: 0, z: 0, yaw: 0 };       // scratch: read it straight after the call that filled it
export const ph = (u, a, b) => clamp01((u - a) / (b - a));         // 0 before a, 1 after b, a straight line between
export const ease = (u, a, b) => smooth((u - a) / (b - a));
export const lerp = (a, b, k) => a + (b - a) * k;
export const inw = (u, a, b) => u >= a && u < b;
export const flipOf = M => (M.seed & 1 ? -1 : 1);           // which way round this showing goes
export const rnd = (M, n) => ((Math.imul(M.seed ^ (n * 2654435761), 0x45d9f3b) >>> 8) & 0xffff) / 65536;   // 0..1, fixed per showing and n
export const toward = (F, x, z) => Math.atan2(F.cam.x - x, F.cam.z - z);   // a local reaction: face whoever is looking

// Piecewise-linear: the value at time u of keyframes T (ascending seconds) and V. Both are module constants.
export function pw(u, T, V) {
  if (u <= T[0]) return V[0];
  for (let i = 1; i < T.length; i++) if (u <= T[i]) return V[i - 1] + (V[i] - V[i - 1]) * (u - T[i - 1]) / (T[i] - T[i - 1]);
  return V[V.length - 1];
}
// A point d metres along route R, mirrored about x = cx when f is -1. Writes S.x, S.z, S.yaw.
export function go(R, d, f = 1, cx = 0) {
  along(R, d, S);
  if (f < 0) { S.x = 2 * cx - S.x; S.yaw = -S.yaw; }
  return S;
}
// Mirror an x (and a yaw) about cx for the same showing the other way round.
export const mx = (x, f, cx) => (f < 0 ? 2 * cx - x : x);
export const myaw = (yaw, f) => (f < 0 ? -yaw : yaw);

// Walk or run: the stride flips every 0.45 m (0.7 running) of distance d, and the body bobs. Reduce Motion: it glides.
export function stride(a, x, z, yaw, d, run, F, size = 1) {
  const L = run ? 0.7 : 0.45, q = Math.abs(d) / L, step = Math.floor(q) & 1;
  if (F.calm) { a.pose('stand'); return a.put(x, 0, z, yaw, size); }
  a.pose(run ? (step ? 'runB' : 'runA') : (step ? 'walkB' : 'walkA'));
  return a.put(x, Math.sin((q % 1) * PI) * (run ? 0.09 : 0.04) * size, z, yaw, size, run ? 0.12 : 0);
}
// Flip between two poses at `rate` swaps a second (Reduce Motion: hold the first).
export function swap(a, u, rate, A, B, F) { a.pose(!F.calm && (Math.floor(u * rate) & 1) ? B : A); return a; }
// A bounce: |sin|, 0 when calm.
export const hop = (u, rate, h, F) => (F.calm ? 0 : Math.abs(Math.sin(u * rate * PI)) * h);
export const wob = (u, rate, a, F) => (F.calm ? 0 : Math.sin(u * rate * TAU) * a);

// A long thin prop (unit length on y) stretched from point 0 to point 1: a kite string.
export function beam(pool, i, x0, y0, z0, x1, y1, z1) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  pool.put(i, x0, y0, z0, Math.atan2(dx, dz), 1, Math.atan2(Math.hypot(dx, dz), dy), 0, Math.hypot(dx, dy, dz));
}
// Where to put the origin (the feet) of something that tips by `pitch` about a point h above it at (cx, cy, cz), facing
// yaw: a ball body rolls about its middle, not about its toes. Writes S.x, S.y, S.z.
export function pivot(cx, cy, cz, h, yaw, pitch) {
  const k = -h * Math.sin(pitch);
  S.x = cx + k * Math.sin(yaw); S.z = cz + k * Math.cos(yaw); S.y = cy - h * Math.cos(pitch);
  return S;
}
// A club (origin at its middle, grip on top) held at (hx, hy, hz) by someone facing yaw, tipped by pitch about the hands.
export function held(pool, i, hx, hy, hz, yaw, pitch, len = 0.4) {
  pool.put(i, hx - len * Math.sin(pitch) * Math.sin(yaw), hy - len * Math.cos(pitch), hz - len * Math.sin(pitch) * Math.cos(yaw), yaw, 1, pitch);
}
// A ballistic arc: height after t seconds from y0 at vertical speed vy.
export const arc = (y0, vy, t) => y0 + vy * t - 4.9 * t * t;
// One practice swing, phase p 0..1 (waggle, back, through, finish), by a person at (x, z) whose body faces `base`. dir -1
// swings the wrong way. Reduce Motion: the club stays at the address and the body holds the finish pose.
export function swing(a, club, i, x, z, base, p, F, dir = 1) {
  const back = ease(p, 0.3, 0.6), thru = ease(p, 0.6, 0.75);
  const yaw = base + dir * (p < 0.6 ? 0.8 * back : 0.8 - 1.9 * thru);
  a.pose(p < 0.3 ? 'hips' : p < 0.75 ? 'reach' : 'cheer').put(x, 0, z, yaw, 1, 0, p < 0.3 ? wob(p * 3, 2, 0.06, F) : 0);
  held(club, i, x + 0.3 * Math.sin(yaw), 0.95, z + 0.3 * Math.cos(yaw), yaw, F.calm ? -0.5 : dir * (p < 0.6 ? lerp(-0.5, 2.4, back) : lerp(2.4, -2.4, thru)));
  return yaw;
}
