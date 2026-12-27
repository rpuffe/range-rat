// The brick edging of the entrance path: each side is one line, mitred at the corners, and its bricks are cut to fill
// each run from corner to corner. Pure: returns [{ x, z, len, ry }] (test/pathedge.test.mjs).
export const EDGE = Object.freeze({ OFF: 1.13, W: 0.15, GAP: 0.03, STOP_X: 17 });   // m off the centre line, brick width, joint, and where the stand begins

export function edgeBricks(path, step) {
  // The edging stops short of the stand: the path's last leg has none.
  const pts = [...path.slice(0, -2), [EDGE.STOP_X, path.at(-2)[1]]], out = [];
  const dir = pts.slice(1).map(([x, z], i) => { const dx = x - pts[i][0], dz = z - pts[i][1], l = Math.hypot(dx, dz); return [dx / l, dz / l]; });
  for (const side of [-1, 1]) {
    const line = pts.map(([x, z], i) => {
      const a = dir[i - 1] ?? dir[i], b = dir[i] ?? a, k = side * EDGE.OFF / (1 + a[0] * b[0] + a[1] * b[1]);
      // The first corner: the paving runs its own half width past the path's start.
      const back = i ? 0 : EDGE.OFF;
      return [x - (a[1] + b[1]) * k - b[0] * back, z + (a[0] + b[0]) * k - b[1] * back];
    });
    for (let i = 0; i < dir.length; i++) {
      const [ux, uz] = dir[i], [x0, z0] = line[i], len = Math.hypot(line[i + 1][0] - x0, line[i + 1][1] - z0), n = Math.max(1, Math.round(len / step));
      // Each run starts half a brick's width late and ends as much past the corner, so one run fills the corner and the next butts on it.
      for (let j = 0; j < n; j++) { const d = (j + 0.5) * len / n + EDGE.W / 2; out.push({ x: x0 + ux * d, z: z0 + uz * d, len: len / n - EDGE.GAP, ry: Math.atan2(-uz, ux) }); }
    }
  }
  return out;
}
