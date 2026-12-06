// The finale cinematic's pure rules (owner wave 4, design/fb4-finale.md). The owner: "we should generate a video of the
// finale thing, the ownership changing, the rats, the teenagers, all the things we bought, then go into the gold ball
// at the end."
//
// Pure: no THREE, no DOM (test/giant.test.mjs). finale.js plays the shots this builds: a letterboxed camera over the
// scene as it stands (no new assets), a short caption per shot (≤ 8 words), cuts between shots.
//   deed   the entrance arch flips to Range Rats LLC (the ownership change)
//   rats   a slow orbit of the crew round the return, every giant home
//   crowd  a dolly along the mats past the regulars
//   teens  the hired teenagers where they stand (only when the crew hired some)
//   tour   one stop per upgrade the crew bought that stands on the range (upgradevis.js VIS: its `at`)
//   gold   the push into Ball No. 1, gilded, home on the return
import { VIS } from './upgradevis.js';
import { SHOP, SIM } from './sim.js';
import { homeSpot } from './giantrules.js';

export const FINALE = Object.freeze({
  DEED: 5, RATS: 6, CROWD: 5, TEENS: 4, STOP: 2.6, GOLD: 6,   // seconds per shot
  MAX_STOPS: 9,                                      // the tour's cap (a crew that bought everything: 9 stops)
  CUT: 0.3,                                          // s of black at each cut
  GRACE: 1,                                          // s before a press may skip (a held Ⓐ from the note never does)
  BAR: 0.11,                                         // the letterbox bars, a fraction of the screen height each
  MAX_WORDS: 8,
});
// The longest the cinematic can run (dayend.js ENDCARD_AT holds the ending report's Ready this long, plus the rest).
export const FINALE_MAX = FINALE.DEED + FINALE.RATS + FINALE.CROWD + FINALE.TEENS + FINALE.MAX_STOPS * FINALE.STOP + FINALE.GOLD;

// The places (x, y, z). ARCH: scenery.js ENTRANCE.gate under the arch's sign board (y 5.45; its words face the car
// park, +z); MATS_Z: bays.js LINE_Z; the first ten mats run x -18..18.
export const ARCH = Object.freeze({ x: -3, y: 5.45, z: 9.5 });
const MATS_Z = -2;
const TEEN_R = 8;   // m: teenagers this close together share the teens shot

export const CAPS = Object.freeze({
  deed: 'Site 12: Under New Management.',
  rats: 'The Range Rats. Owners now.',
  crowd: 'The regulars. Still swinging.',
  teens: 'The teenagers. Paid in pizza.',
  gold: 'Ball No. 1. Home at last.',
});
const words = s => String(s).trim().split(/\s+/).filter(w => w && w !== '·').length;
export const capOk = s => words(s) <= FINALE.MAX_WORDS;
const shortCap = s => String(s).trim().split(/\s+/).slice(0, FINALE.MAX_WORDS).join(' ');

// What this crew bought that stands on the range: [{ id, tier, name, at: { x, y, z } }], in shop order.
// up: the save's `up`; w: { venue, endless, nMats, pondOpen } (upgradevis.js at()).
export function boughtStops(up = {}, w = {}) {
  const out = [];
  for (const [id, v] of Object.entries(VIS)) {
    const t = Math.max(0, Math.floor(Number(up?.[id]) || 0));
    if (!t) continue;
    const tier = v.tiers[Math.min(t, v.tiers.length - 1)], at = tier?.at?.(w);
    if (!at) continue;
    const name = SHOP.find(r => r.id === id)?.tiers?.[t]?.name ?? tier.look;
    out.push({ id, tier: t, name: shortCap(name), at: { x: at.x, y: at.y ?? 2, z: at.z } });
  }
  return out;
}

// The tour's order: nearest-neighbour from `from`, at most MAX_STOPS (the first ones in shop order are kept: the
// basics the crew bought first, then the big-ticket ones).
export function tourOrder(stops, from = { x: 0, z: 0 }, max = FINALE.MAX_STOPS) {
  const left = stops.slice(0, max), out = [];
  let p = from;
  while (left.length) {
    let bi = 0, bd = Infinity;
    left.forEach((s, i) => { const d = Math.hypot(s.at.x - p.x, s.at.z - p.z); if (d < bd) { bd = d; bi = i; } });
    p = left[bi].at; out.push(...left.splice(bi, 1));
  }
  return out;
}

const V = (x, y, z) => [x, y, z];
// A stop's camera: from the bays' side for things out on the field, from the range's side for things by the building.
function stopShot(s) {
  const { x, y, z } = s.at, field = z < -20;
  const off = field ? [0, 4, 9] : [3, 3.2, -8];
  return { id: 'stop:' + s.id, secs: FINALE.STOP, cap: s.name, kind: 'dolly',
    a: V(x + off[0] * 1.25, y + off[1] * 1.15, z + off[2] * 1.25), b: V(x + off[0] * 0.8, y + off[1] * 0.85, z + off[2] * 0.8), look: V(x, y - 0.6, z) };
}

// The shot list. o: { up, w, helpers: [{ x, z }] (the hired teenagers where they stand now), stand }.
export function finaleShots({ up = {}, w = {}, helpers = [], stand = SIM.STAND } = {}) {
  const shots = [];
  shots.push({ id: 'deed', secs: FINALE.DEED, cap: CAPS.deed, kind: 'dolly', a: V(ARCH.x - 1.5, 2.2, ARCH.z + 17), b: V(ARCH.x, 3.4, ARCH.z + 9), look: V(ARCH.x, ARCH.y - 0.4, ARCH.z) });
  shots.push({ id: 'rats', secs: FINALE.RATS, cap: CAPS.rats, kind: 'orbit', c: V(stand.x, 1.1, stand.z), r: 7, h: 2.6, a0: -2.2, a1: -0.9 });
  // The regulars: a dolly along the mats from the field side, the camera low, the golfers turning past.
  shots.push({ id: 'crowd', secs: FINALE.CROWD, cap: CAPS.crowd, kind: 'dolly',
    a: V(-14, 1.9, MATS_Z - 8), b: V(10, 2.1, MATS_Z - 8), look: V(-8, 1.1, MATS_Z), lookB: V(16, 1.1, MATS_Z) });
  // The teenagers, where they stand, from the field side. They spread out over the range, so the shot frames the
  // biggest bunch (the teen with the most others within TEEN_R, and those others), never the empty middle of them all.
  const hs = helpers.filter(h => Number.isFinite(h?.x) && Number.isFinite(h?.z));
  let from = { x: 10, z: MATS_Z - 8 };
  if (hs.length) {
    const near = h => hs.filter(o => Math.hypot(o.x - h.x, o.z - h.z) < TEEN_R);
    const bunch = hs.map(near).reduce((a, b) => (b.length > a.length ? b : a));
    const cx = bunch.reduce((a, h) => a + h.x, 0) / bunch.length, cz = bunch.reduce((a, h) => a + h.z, 0) / bunch.length;
    shots.push({ id: 'teens', secs: FINALE.TEENS, cap: CAPS.teens, kind: 'dolly', a: V(cx - 3, 2.6, cz - 9), b: V(cx - 1, 2.0, cz - 6), look: V(cx, 1.0, cz) });
    from = { x: cx - 1, z: cz - 6 };
  }
  for (const s of tourOrder(boughtStops(up, w), from)) shots.push(stopShot(s));
  const g = homeSpot(1, stand);
  shots.push({ id: 'gold', secs: FINALE.GOLD, cap: CAPS.gold, kind: 'dolly', a: V(g.x + 3, 2.8, g.z - 7), b: V(g.x + 0.3, 0.55, g.z - 1.05), look: V(g.x, 0.3, g.z) });
  return shots;
}
export const finaleSecs = shots => shots.reduce((a, s) => a + s.secs, 0);

// Which shot plays at t seconds (and how far through it, 0..1); null once it's over.
export function shotAt(shots, t) {
  let t0 = 0;
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    if (t < t0 + s.secs) return { i, shot: s, k: Math.max(0, (t - t0) / s.secs), t0 };
    t0 += s.secs;
  }
  return null;
}

const ease = k => { const u = Math.max(0, Math.min(1, k)); return u * u * (3 - 2 * u); };
const lerp3 = (a, b, k, out) => { out[0] = a[0] + (b[0] - a[0]) * k; out[1] = a[1] + (b[1] - a[1]) * k; out[2] = a[2] + (b[2] - a[2]) * k; return out; };
// The camera for a shot at k (0..1): { pos, look }, written into `out` (no allocation per frame).
export function shotPose(s, k, out = { pos: [0, 0, 0], look: [0, 0, 0] }) {
  const e = ease(k);
  if (s.kind === 'orbit') {
    const a = s.a0 + (s.a1 - s.a0) * e;
    out.pos[0] = s.c[0] + Math.cos(a) * s.r; out.pos[1] = s.c[1] + s.h; out.pos[2] = s.c[2] + Math.sin(a) * s.r;
    out.look[0] = s.c[0]; out.look[1] = s.c[1]; out.look[2] = s.c[2];
    return out;
  }
  lerp3(s.a, s.b, e, out.pos);
  if (s.lookB) lerp3(s.look, s.lookB, e, out.look); else { out.look[0] = s.look[0]; out.look[1] = s.look[1]; out.look[2] = s.look[2]; }
  return out;
}

// A skip: any button pressed (an edge: up at the start, down now) after GRACE s. pressed: the buttons down now (a Set
// or array of names); held0: those down when the cinematic started (they must be let go first).
export function skipPressed(t, pressed, held0 = new Set()) {
  if (t < FINALE.GRACE) return false;
  for (const b of pressed ?? []) if (!held0.has(b)) return true;
  return false;
}
