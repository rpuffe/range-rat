// Where the scenery trees stand (scenery.js draws them). Pure and THREE-free so a test can check the rule.
// fb4-polish: a tree grew through a County house's roof. Trees near a house footprint are skipped AFTER all their random
// draws, and none is drawn to replace them, so the shared seeded stream (and every other tree, hill and bush) is unchanged.
import { houseClear } from './county.js';

const GREENS = [0x4f7f33, 0x5d8f3a, 0x6b9a3f, 0x3f6f35, 0x78a043];
const AUTUMN = [0xd98a2b, 0xc8692a, 0xe0a33a];
export const CANOPY_R = 2.5;   // the widest canopy's radius per unit of scale (the ball crowns: 2.5 s; cones 2.2 s)
export const TREE_PAD = 1;     // clear air between a canopy and a house's eaves

const blocked = (x, z) => {
  if (x > -36 && x < 16 && z > 6 && z < 50) return true;          // reserved lot
  if (Math.hypot(x - 52, z - 22) < 16) return true;               // clubhouse
  if (x > 12 && x < 42 && z < 20) return true;                    // stand, cart, sign
  if (Math.abs(x) < 68 && z < 12) return true;                    // field and nets
  if (Math.abs(x) < 68 && z < -215 && z > -225) return true;
  return false;
};

// [{ x, z, s, cone, base, hsl: [dh, ds, dl], ph }], drawn from rnd (scenery's seeded stream) in its historic order.
export function treeSpots(rnd, lowDetail = false) {
  const R = (a, b) => a + (b - a) * rnd();
  const N = lowDetail ? 110 : 220;
  // cluster centres
  const zones = [];
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    zones.push([side * R(80, 160), R(-265, 30)]);
  }
  for (let i = 0; i < 8; i++) zones.push([R(-130, 130), R(22, 55)]);
  for (let i = 0; i < 4; i++) zones.push([R(-100, 100), R(-282, -235)]);
  const trees = [];
  let drawn = 0, guard = 0;
  while (drawn < N && guard++ < 6000) {
    const zc = zones[(rnd() * zones.length) | 0];
    const x = zc[0] + (rnd() + rnd() + rnd() - 1.5) * 26;
    const z = zc[1] + (rnd() + rnd() + rnd() - 1.5) * 26;
    if (blocked(x, z)) continue;
    if (Math.abs(x) < 70 && z < 12 && z > -225) continue;
    if (z < -288 || Math.abs(x) > 175) continue;
    if (z > 62) continue;
    const cone = rnd() < 0.55;
    const s = R(0.8, 1.6);
    const pr = rnd();
    const base = pr < 0.09 ? AUTUMN[(rnd() * 3) | 0]
      : pr < 0.17 ? 0xe9a3b8                     // blossom pink
      : pr < 0.23 ? 0xb8662f                     // copper beech
      : GREENS[(rnd() * 5) | 0];
    const hsl = [R(-0.025, 0.025), R(-0.06, 0.08), R(-0.05, 0.06)];
    const ph = R(0, 6.28);
    drawn++;
    if (!houseClear(x, z, CANOPY_R * s + TREE_PAD)) continue;   // fb4-polish: skipped, not replaced
    trees.push({ x, z, s, cone, base, hsl, ph });
  }
  return trees;
}
