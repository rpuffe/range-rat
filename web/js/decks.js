// How high the boards are under a spot: the bridges, their ramps and the pond's jetty. Pure. For drawing only: the rules
// (sim.js, map.js) treat every deck as flat ground at 0, so balls, Rats and carts are lifted onto the boards here.
import { MAP } from './map.js';
import { POND } from './sim.js';

export const DECK = Object.freeze({ CART: 0.27, RAMP: 1.15, PLANK: 0.26, JETTY: 0.325, JETTY_W: 1.1, JETTY_IN: 2.4, JETTY_OUT: 1.2 });

export function deckY(x, z, pondOpen = false) {
  if (z > -45 || z < -112) return 0;   // every deck is in this band
  for (const b of MAP.BRIDGES) {
    if (b.id === 'stones') continue;   // stepping stones: gaps between them
    const dx = x - b.x, dz = z - b.z;
    if (Math.abs(dx * b.ux + dz * b.uz) > b.w / 2) continue;
    const past = Math.abs(dz * b.ux - dx * b.uz) - b.len / 2;   // metres beyond the end of the boards
    if (past <= 0) return b.cart ? DECK.CART : DECK.PLANK;
    if (b.cart && past < DECK.RAMP) return DECK.CART * (1 - past / DECK.RAMP);
  }
  const jz = z - POND.DOCK.z;
  return pondOpen && Math.abs(x - POND.DOCK.x) <= DECK.JETTY_W && jz >= -DECK.JETTY_IN && jz <= DECK.JETTY_OUT ? DECK.JETTY : 0;
}
