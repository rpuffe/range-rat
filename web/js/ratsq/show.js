// Range Rat²: the show (PLACEHOLDER: the character pass replaces this file; the contract below stays).
//   createShow({ mice, props, world, sfx, rng }) -> { reset(look), tick(dt, t, cam), force(bitId), pause(), state() }
//     reset(look)   a new visit: dress the staff (layout.js shirtFor), put everyone at work, deal a fresh deck of bits
//     tick          cam = { fx, fz, dist, zoom, x, y, z }: where the viewer is looking (the stare bit uses it)
//     force(id)     start a bit now (tools/ratsq-demo.html ?bit=, and the screenshots)
//     state()       { bit: id | null, t, played: [ids] } for tests and the demo's readout
import { MINI } from './layout.js';

export function createShow({ mice }) {
  let T = 0;
  return {
    reset() { T = 0; },
    tick(dt) { T += dt; mice.m.forEach((s, i) => { if (s.on) { s.x += Math.sin(T * 0.7 + i) * 4 * dt; s.z += Math.cos(T * 0.5 + i * 2) * 4 * dt; s.yaw = T + i; } }); },
    force() {}, pause() {}, state: () => ({ bit: null, t: T, played: [] }),
  };
}
