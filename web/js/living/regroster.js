// The Living World: who the regulars are and which days they come. Pure (no THREE, no DOM; test/living-customers.test.mjs).
//
// A regular is a recognizable character who is NOT a customer: they never take a mat, a bucket or a ball, they only
// stand, sit or stroll somewhere safe behind the yard fence (regulars.js draws them). Who is in is a function of the day
// alone: each one comes every 7 days on its own weekday, so players learn to expect "Lawn Chair Larry on Tuesdays", the
// range has a regular about four days in seven, and never more than two at once. A regular still only shows at the
// venues it likes, and the roster does not look at the venue (so a Muni day with nobody in is just a quiet day).
//
// `pts` is every place the character can be, as polylines (a stroll, a dig site, a bench): the test keeps all of it out of
// the tee line's box and off the customers' gate path.
import { hash } from './clock.js';

export const EVERY = 7;
export const REGULARS = [
  { id: 'larry', name: 'Lawn Chair Larry', venues: [0, 5], phase: 0, pts: [[-46, 12.4]],
    blurb: 'Folding chair, cooler, opinions. Applauds the good ones. His chair has never once held.' },
  { id: 'pearl', name: 'Grandma Pearl', venues: [0, 3], phase: 0, pts: [[-24.4, 8.7], [-22.7, 7.9]],
    blurb: 'Knits on the bench by the yard. Her tiny dog yaps at every goose it can see.' },
  { id: 'deb', name: 'Visor Deb', venues: [0, 5], phase: 2, pts: [[-56, 14], [-12, 14]],
    blurb: 'Power-walks the fence path, laps all shift, has never looked at the range.' },
  { id: 'hank', name: 'Metal Detector Hank', venues: [0, 5], phase: 3, pts: [[67, -12], [71, -12], [71, -42], [67, -42]],
    blurb: 'Sweeps the grass outside the east net. Finds a ball now and then. Always holds it up.' },
  { id: 'twins', name: 'the Twins', venues: [0, 5], phase: 4, pts: [[40, 13], [62, 13]],
    blurb: 'Identical outfits, one stride. Nobody has seen them apart.' },
  { id: 'influencer', name: 'the Influencer', venues: [1, 5], phase: 4, hops: true,   // pts are separate spots (they stroll between them on the fence side of the yard, crossing the gate path in transit)
    pts: [[-18, 14], [-30, 7], [-8.8, 13.6], [56.8, 8]],
    blurb: 'Selfie stick out in front of anything the crew just bought.' },
];
export const BY_ID = Object.fromEntries(REGULARS.map(r => [r.id, r]));

// Who is in on this day (1, 2, ...): zero, one or two regulars.
export const regularsOn = day => REGULARS.filter(r => (((day | 0) % EVERY) + EVERY) % EVERY === r.phase);
export const regularAt = (r, venue) => venue >= r.venues[0] && venue <= r.venues[1];

// Larry's chair folds up on him once a shift, FOLD_DUR seconds, somewhere in the middle of it.
export const FOLD_DUR = 7;
export const larryFold = (day, shiftSecs = 600) => 120 + hash(day, 71) * Math.max(60, shiftSecs - 240);

// The Influencer's selfie spots by the spruce tier that makes the thing new: where they stand, and what is behind them.
export const SELFIE = {
  3: { x: -30, z: 7, ax: -30, az: 8.4 },        // the flower bed at x -30
  4: { x: -8.8, z: 13.6, ax: -5.2, az: 12.5 },  // the lamps by the gate
  5: { x: 56.8, z: 8, ax: 55, az: 4.6 },        // the fountain
};
// Which spot a purchase sends them to: the highest spruce tier newly reached from 3 up, or 0.
export function selfieFor(prevUp, up) {
  const a = prevUp?.spruce ?? 0, b = up?.spruce ?? 0;
  for (let t = 5; t >= 3; t--) if (b >= t && a < t) return t;
  return 0;
}
