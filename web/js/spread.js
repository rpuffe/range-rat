// Go where the balls are, and don't bunch up (owner feedback wave 4, the autopilot lane: design/fb4-auto.md).
// The owner: the self-driving carts "look like they're following each other ... it should go to where it notices that
// there are more balls". Every self-driving collector (autopilot carts, the County's drones, the teenagers) picks an
// AREA the same way: the balls are bucketed into a coarse grid, each non-empty cell scores the balls in its 3x3 block
// (what it can scoop round there) over the distance to it plus K (so a thick patch beats a lone ball next door, but a
// patch across the range has to be a lot thicker), and an area another actor of the same kind has claimed (its centre
// within CLAIM_R) is off the table. The actor then takes the nearest ball inside its area (AREA_R of the centre), and
// picks a new area once its own has none left.
// Cost: the grid is O(balls) and is rebuilt at most once every REGRID s per kind (the caller caches it); a pick is
// O(areas) plus one O(balls) scan. Nothing runs on the client.
// Pure: no THREE, no DOM, no sim.js. Tests: test/spread.test.mjs.

export const SPREAD = {
  CELL: 10,       // m: the grid's cell (an area is a cell's 3x3 block, 30 m across)
  K: 30,          // m: the distance handicap: score = balls / (distance + K)
  CLAIM_R: 20,    // m: an area whose centre is this close to another actor's claimed centre is taken
  AREA_R: 12,     // m: the balls round an area's centre that count as "in" it
  REGRID: 1,      // s: how stale a cached grid may get
  EMPTY_SECS: 2,  // s: an area found empty is skipped this long (the cached grid may still list it)
};

const KEY = 1 << 12, OFF = 1 << 11;   // cells -2048..2047 each way: the range is a few hundred metres
const keyOf = (i, j) => (i + OFF) * KEY + (j + OFF);

// The areas: one per non-empty cell, its block's ball count (n, a splitter counts 3) and the block's centroid (x, z).
// ok(b) says which balls this kind of actor takes.
export function ballAreas(balls, ok, cell = SPREAD.CELL) {
  const cells = new Map();
  for (const b of balls) {
    if (!ok(b)) continue;
    const i = Math.floor(b.x / cell), j = Math.floor(b.z / cell), k = keyOf(i, j), w = b.kind === 'splitter' ? 3 : 1;
    const c = cells.get(k);
    if (c) { c.n += w; c.sx += b.x * w; c.sz += b.z * w; } else cells.set(k, { i, j, n: w, sx: b.x * w, sz: b.z * w });
  }
  const out = [];
  for (const [key, c] of cells) {
    let n = 0, sx = 0, sz = 0;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const o = cells.get(keyOf(c.i + di, c.j + dj));
      if (o) { n += o.n; sx += o.sx; sz += o.sz; }
    }
    out.push({ key, n, x: sx / n, z: sz / n });
  }
  return out;
}

// How good an area is from `from`: the balls there over the trip there (plus K).
export const areaScore = (from, a, k = SPREAD.K) => a.n / (Math.hypot(a.x - from.x, a.z - from.z) + k);

// The best area from `from` that nobody else has claimed. claims: [{ x, z }] (the other actors' area centres, and
// anything else to keep clear of, such as a driven cart). skip: Map key -> until. Returns { key, n, x, z } or null.
export function pickArea(from, areas, { claims = [], claimR = SPREAD.CLAIM_R, skip = null, t = 0, k = SPREAD.K } = {}) {
  let best = null, bs = -Infinity;
  for (const a of areas) {
    if (skip && (skip.get(a.key) ?? -1) > t) continue;
    if (claims.some(c => c && Math.hypot(c.x - a.x, c.z - a.z) < claimR)) continue;
    const s = areaScore(from, a, k);
    if (s > bs) { bs = s; best = a; }
  }
  return best;
}

// The nearest ball ok() takes within r of the area's centre.
export function nearestIn(from, balls, ok, area, r = SPREAD.AREA_R) {
  let best = null, bd = Infinity;
  for (const b of balls) {
    if (Math.hypot(b.x - area.x, b.z - area.z) > r || !ok(b)) continue;
    const d = Math.hypot(b.x - from.x, b.z - from.z);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

// One actor's next ball. mem ({ area?, areaSkip? }) is the actor's own memory: it keeps its area while the area has a
// ball for it, else marks it empty and picks again (a few tries, so one call stays cheap). o: { areas, claims, t, k,
// claimR, areaR }. Returns the ball or null (nothing left that is not someone else's).
export function spreadPick(from, mem, ballsIn, ok, o = {}) {
  const t = o.t ?? 0, balls = Array.isArray(ballsIn) ? ballsIn : [...ballsIn];   // (an iterator is read once)
  if (t < (mem.areaT ?? -Infinity)) { mem.area = null; mem.areaSkip = null; }   // a new shift's clock: forget yesterday
  mem.areaT = t;
  for (let tries = 0; tries < 4; tries++) {
    if (!mem.area) {
      mem.area = pickArea(from, o.areas ?? [], { claims: o.claims, claimR: o.claimR, skip: mem.areaSkip, t, k: o.k });
      if (!mem.area) return null;
    }
    const b = nearestIn(from, balls, ok, mem.area, o.areaR);
    if (b) return b;
    (mem.areaSkip ??= new Map()).set(mem.area.key, t + SPREAD.EMPTY_SECS);
    mem.area = null;
  }
  return null;
}

// A per-kind cache of the areas, rebuilt at most every REGRID s. cache: any object the caller keeps.
export function cachedAreas(cache, t, balls, ok) {
  if (!cache.areas || t - cache.t >= SPREAD.REGRID || t < cache.t) { cache.areas = ballAreas(balls, ok); cache.t = t; }
  return cache.areas;
}
