// Wave 3, the fun lane (map review R15): where the County's yard numbers go. Pure: yardnums.js builds them.
export const YARD_NUMS = Object.freeze({
  SIGN: Object.freeze({ W: 1.0, H: 0.42, X: 1.2, Y: 1.65, DZ: 8, T: 0.06 }),   // matches views/county.js's board
  LAWN: Object.freeze({ H: 9, IN: 7, DZ: -8 }),   // m tall; m in from the kerb (x); m off the yard's middle (clear of the pool)
});

// Where each yard's number goes: its sign face (both sides of the board) and its lawn number. Pure (test/fun.test.mjs).
export function yardNumberSpots(Y) {
  const edges = [Y.zMax, ...Y.FENCES, Y.zMin], out = [];
  for (let i = 0; i < 4; i++) {
    const z0 = edges[i], z1 = edges[i + 1] ?? Y.zMin, mid = (z0 + z1) / 2;
    out.push({ n: i + 1, sign: { x: Y.xMin + YARD_NUMS.SIGN.X, y: YARD_NUMS.SIGN.Y, z: mid + YARD_NUMS.SIGN.DZ },
      lawn: { x: Y.xMin + YARD_NUMS.LAWN.IN + YARD_NUMS.LAWN.H / 2, z: mid + YARD_NUMS.LAWN.DZ } });
  }
  return out;
}

