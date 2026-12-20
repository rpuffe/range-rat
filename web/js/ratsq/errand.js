// Range Rat²: the ball run. Every so often one to three mice leave the hole, follow their own footprints past the hat
// stand, cross the plaza to the near fairway, pick up a ball each and carry it home over their heads. It is the moving
// clue: follow a mouse with a ball and you find the hole.
//
// Pure (no THREE, no DOM; test/ratsq.test.mjs). Where every mouse is, is a function of the shift clock and the day, so
// the whole crew sees the same mouse in the same place and nothing is sent to anyone. The balls are the mice's own:
// no real ball is touched. The meshes are runners.js. Range frame, metres.
import { HOLE } from './layout.js';
import { CORNER } from '../cabin.js';

export const ERRAND = {
  FIRST: 8, EVERY: 36, JITTER: 8,     // s: the first run, a slot per run, and how late in its slot a run may start
  OUT: 3.3, BACK: 2.2,                // m/s: scurrying out, and waddling home under a ball
  GRAB: 1.2, GAP: 0.9, MAX: 3,        // s to pick a ball up; s between one mouse and the next; mice in the biggest run
  DOOR: 0.5,                          // m of path over which a mouse grows out of (and shrinks into) the hole
  STEP: 12,                           // hops per metre
  // Out of the hole, over the mat, back along the footprints, round the porch, down the plaza, across the tee walk.
  WAY: [[HOLE.x, HOLE.z - 0.05], [HOLE.x, HOLE.z + 0.16], [60.4, HOLE.z + 0.4], [58.7, 7.75], [57.5, 5.8], [57.4, 0.4], [56.2, -3.6]],
  SPOTS: [[52, -9], [57.5, -13], [46, -7.5], [49, -16], [59.5, -8], [42, -11]],   // where a ball turns up, on the near fairway's east side
};

const route = spot => {
  const pts = [...ERRAND.WAY, spot], cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
};
export const ROUTES = ERRAND.SPOTS.map(route);
const secsOf = r => r.len / ERRAND.OUT + ERRAND.GRAB + r.len / ERRAND.BACK;
// The longest a run can last, last mouse home.
export const ERRAND_SECS = Math.max(...ROUTES.map(secsOf)) + (ERRAND.MAX - 1) * ERRAND.GAP;

function hash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// The run under way at clock t (seconds into the shift) on this day, written into `out`, or null between runs.
// out: { k: which run, u: seconds into it, n: how many mice, spot: the first mouse's spot }
export function errandAt(t, day, out = {}) {
  const k = Math.floor((t - ERRAND.FIRST) / ERRAND.EVERY);
  if (!(k >= 0)) return null;
  const u = t - (ERRAND.FIRST + k * ERRAND.EVERY + hash(day, k) * ERRAND.JITTER);
  if (u < 0 || u > ERRAND_SECS) return null;
  out.k = k; out.u = u;
  out.n = 2 + Math.floor(hash(day, k + 7919) * (ERRAND.MAX - 1));   // owner feedback: never a lone mouse, it was too easy to miss
  out.spot = Math.floor(hash(day, k + 104729) * ROUTES.length);
  return out;
}

const smooth = v => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));
const onPlaza = (x, z) => x >= CORNER.PLAZA.x0 && x <= CORNER.PLAZA.x1 && z >= CORNER.PLAZA.z0 && z <= CORNER.PLAZA.z1;

// Mouse i of run e, written into P: { on, x, y, z, yaw, s, d, carry }.
// yaw 0 faces +z. s: its size (it grows out of the hole). d: metres from the hole along its path (the hop's phase).
// carry: 0 running out, 0..1 while it lifts the ball, 1 carrying it home.
export function runnerPose(e, i, P = {}) {
  P.on = false;
  if (!e || i >= e.n) return P;
  const R = ROUTES[(e.spot + i * 2) % ROUTES.length], u = e.u - i * ERRAND.GAP, tOut = R.len / ERRAND.OUT;
  if (u < 0 || u > secsOf(R)) return P;
  let d, turn = 0;
  if (u < tOut) { d = u * ERRAND.OUT; P.carry = 0; }
  else if (u < tOut + ERRAND.GRAB) { d = R.len; P.carry = (u - tOut) / ERRAND.GRAB; turn = smooth(P.carry * 1.4 - 0.4) * Math.PI; }
  else { d = Math.max(0, R.len - (u - tOut - ERRAND.GRAB) * ERRAND.BACK); P.carry = 1; turn = Math.PI; }
  let j = 1;
  while (j < R.cum.length - 1 && R.cum[j] < d) j++;
  const a = R.pts[j - 1], b = R.pts[j], seg = R.cum[j] - R.cum[j - 1], k = seg > 0 ? (d - R.cum[j - 1]) / seg : 0;
  P.x = a[0] + (b[0] - a[0]) * k; P.z = a[1] + (b[1] - a[1]) * k;
  P.y = onPlaza(P.x, P.z) ? 0.041 : 0;
  P.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + turn;
  P.s = 0.4 + 0.6 * smooth(d / ERRAND.DOOR);
  P.d = d; P.on = true;
  return P;
}
