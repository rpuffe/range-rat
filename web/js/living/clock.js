// The Living World's clock. Pure (no THREE, no DOM; test/living.test.mjs).
//
// Everything alive on the range that is not gameplay (the ducks, the leaves, the customer who throws his club, the
// raccoon) is placed by a function of two numbers every seat already shares: the shift clock (seconds into the shift)
// and the day. So the whole crew sees the same goose in the same place, and nothing is sent to anyone.
// In the lobby there is no shared clock, so each screen runs its own; nothing there matters to anyone else.

const mix = (a, b) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
};
// [0, 1) from two or three integers. The same numbers on every machine.
export const hash = (a, b) => mix(a, b) / 4294967296;
export const hash3 = (a, b, c) => mix(mix(a, b), c) / 4294967296;
// An integer in [0, n).
export const pick = (n, a, b, c = 0) => Math.floor(hash3(a, b, c) * n);

// The clock the living world runs on: the shift clock in a shift, this screen's own seconds in the lobby, -1 otherwise
// (the report card, the morning memo: nothing is staged then).
export const livingClock = (crew, sceneT) => (crew?.phase === 'shift' ? crew.shiftT ?? 0 : crew?.phase === 'lobby' ? sceneT : -1);
// Venue 0..5 (endless counts as 5, like views/registry.js).
export const venueOf = crew => (crew?.endless ? 5 : crew?.venue ?? 0);

// A repeating slot: one thing may start in each EVERY-second slot, up to JITTER seconds late. S: { FIRST, EVERY,
// JITTER, SALT }. Writes { k: which slot, u: seconds since that slot's thing started (negative: not yet) } into out.
// Returns null before the first slot.
export function slotAt(t, day, S, out = {}) {
  const k = Math.floor((t - S.FIRST) / S.EVERY);
  if (!(k >= 0)) return null;
  out.k = k;
  out.u = t - (S.FIRST + k * S.EVERY + hash3(day, k, S.SALT ?? 0) * (S.JITTER ?? 0));
  return out;
}

// The breeze: a direction that wanders a little round the day's prevailing wind, and a strength 0..1 with slow swells
// and the odd gust. out: { x, z: unit direction it blows toward, k: strength }.
export function windAt(t, day, out = {}) {
  const base = hash(day, 911) * Math.PI * 2;
  const a = base + 0.45 * Math.sin(t * 0.071 + day) + 0.15 * Math.sin(t * 0.23);
  const swell = 0.5 + 0.5 * Math.sin(t * 0.11 + day * 1.7), gust = Math.max(0, Math.sin(t * 0.37 + day * 0.9) * Math.sin(t * 0.083));
  out.x = Math.sin(a); out.z = Math.cos(a);
  out.k = Math.min(1, 0.22 + 0.38 * swell + 0.5 * gust * gust);
  return out;
}

export const clamp01 = v => (v <= 0 ? 0 : v >= 1 ? 1 : v);
export const smooth = v => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));
// 0 outside [a, d], 1 inside [b, c], eased between: an actor's fade or a pose's weight over a stretch of a script.
export const window4 = (u, a, b, c, d) => smooth((u - a) / Math.max(1e-6, b - a)) * (1 - smooth((u - c) / Math.max(1e-6, d - c)));

// A point d metres along a polyline. R: { pts: [[x, z], ...], cum: [...], len } (from route()). Writes { x, z, yaw }
// (yaw 0 faces +z, the same as the mice in ratsq/errand.js).
export function route(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
}
export function along(R, d, out = {}) {
  d = Math.max(0, Math.min(R.len, d));
  let j = 1;
  while (j < R.cum.length - 1 && R.cum[j] < d) j++;
  const a = R.pts[j - 1], b = R.pts[j], seg = R.cum[j] - R.cum[j - 1], k = seg > 0 ? (d - R.cum[j - 1]) / seg : 0;
  out.x = a[0] + (b[0] - a[0]) * k; out.z = a[1] + (b[1] - a[1]) * k;
  out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
  return out;
}
