// Map review (design/map-review.md R2, R3): cheap wayfinding props, as plain numbers. No THREE, no DOM; terrain.js
// bakes them into meshes it already draws (the bridges, the rock and the tractor), so they cost no draw call.
// Nothing here is solid: walkers and balls pass through, as with every other piece of scenery.
import { MAP } from './map.js';

// R2: crossing markers. At the Muni the creek is dry gravel and the decks sit 0.2 m proud, so from the yard you cannot
// see where the crossings are. Each cart bridge gets four striped gateposts with a pennant on top, one at each corner
// of the span, beyond the ramps and just outside the deck's width (a cart on the deck clears them). Each foot crossing
// (the Plank, the Stones) gets one shorter post at each end, on the same side.
export const MARKER = {
  CART: { H: 4.2, OUT: 1.4, SIDE: 0.6 },    // m: height; past the span's end (the ramps reach 1.2); outside the deck's edge
  FOOT: { H: 2.8, OUT: 0.7, SIDE: 0.45 },
  PENNANT: { W: 1.1, H: 0.6 },
};
// [{ id, x, z, h, kind: 'cart' | 'foot', yaw }]: yaw is the bridge's (local +X runs across the creek).
export function crossingMarkers(bridges = MAP.BRIDGES) {
  const out = [];
  for (const b of bridges) {
    const M = b.cart ? MARKER.CART : MARKER.FOOT;
    const ends = [-1, 1], sides = b.cart ? [-1, 1] : [1];
    for (const e of ends) for (const s of sides) {
      const across = e * (b.len / 2 + M.OUT), along = s * (b.w / 2 + M.SIDE);
      // local X (across) -> (-uz, ux); local Z (along) -> (ux, uz) (map.js bridge frames)
      out.push({ id: b.id, x: b.x + -b.uz * across + b.ux * along, z: b.z + b.ux * across + b.uz * along, h: M.H, kind: b.cart ? 'cart' : 'foot', yaw: b.yaw });
    }
  }
  return out;
}

// R3: MOW-E's shed. The Boss and the tame runs start at MAP.MOWER_SHED, and mower.js rattles a door 2.2 m east of it
// (facing +x) during the build-up, but nothing stood behind that door. A plain shed around the start point, open to the
// east: the door sits in its east wall.
export const MOWER_SHED_BOX = (() => {
  const { x, z } = MAP.MOWER_SHED, door = x + 2.2;
  return { x0: x - 4.2, x1: door - 0.05, z0: z - 2.8, z1: z + 2.8, H: 3.0, DOOR: { x: door, W: 2.6, H: 2.2 } };
})();
