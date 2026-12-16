// The Living World: moments, the rules. Pure (no THREE, no DOM; test/living-moments.test.mjs).
//
// Every minute or two something funny happens somewhere across the range: a shopping cart gets away, a goose has words
// with the groundskeeper, a raccoon steals a hot dog. It is a plain background gag: nothing to click, nothing paid, no
// text. The crew sees the same one at the same moment because it is a function of the shift clock and the day.
//
// When: one slot about every 95 s after the first 35 s, the start jittered inside the slot, and about three slots in four
// stage something. A moment lasts at most 25 s and the jitter is 30 s, so two never overlap and a 4-7 minute shift
// shows two to four.
// Which: each (day, venue) deals the library like a deck of cards, so a day never repeats a moment until the deck runs
// out, and the first card of a new deck is never the last card of the old one. Venue-only entries are only in that
// venue's deck. While the real Gary is on site no Gary moment is staged (that slot is skipped).
import { slotAt, hash3 } from './clock.js';

export const SCHED = { FIRST: 35, EVERY: 95, JITTER: 30, SALT: 4417, GATE: 0.75 };

// id, title, venues: [min, max], secs (8..25), where, at: [x, z] (the middle of the stage: the distance cull uses it),
// gary: true when it is Gary himself, blurb: one plain line for a reviewer.
export const MOMENTS = [
  { id: 'cart-runaway', title: 'Runaway shopping cart', venues: [0, 5], secs: 20, where: 'lot', at: [-20, 28], blurb: 'A shopper lets go of a cart in the lot; it speeds up, he dives for it and misses, and it rolls out of town.' },
  { id: 'goose-chase', title: 'Goose versus groundskeeper', venues: [0, 5], secs: 22, where: 'fairway', at: [0, -16], blurb: 'The groundskeeper chases a goose across the fairway, then the goose turns round and chases him back.' },
  { id: 'club-throw', title: 'The helicopter club', venues: [0, 5], secs: 21, where: 'fairway', at: [-55, -20], blurb: 'A golfer lets go of his club mid-swing; it helicopters downrange and he does the walk of shame to fetch it.' },
  { id: 'pond-fall', title: 'Into the pond', venues: [0, 5], secs: 23, where: 'pond', at: [-6, -76], blurb: 'A golfer reads his phone at the water\'s edge, windmills, and goes in (mud at the Muni); he climbs out squelching.' },
  { id: 'cart-tower', title: 'The tower on the cart', venues: [0, 5], secs: 22, where: 'fairway', at: [0, -26], blurb: 'A golf cart carries a ridiculous tower of crates and an umbrella; it sways, drops a crate and keeps going.' },
  { id: 'raccoon-hotdog', title: 'Suspicious raccoon', venues: [0, 5], secs: 18, where: 'shack', at: [46, 5], blurb: 'A raccoon peeks from behind the trash can, steals a hot dog off the snack counter and scales the fence with the cook after it.' },
  { id: 'gary-dance', title: 'Gary, unobserved', venues: [0, 5], secs: 25, where: 'lot', at: [32, 28], gary: true, blurb: 'Gary practises his golf swing and a victory dance by the clubhouse, notices you watching, and straightens his tie.' },
  { id: 'hat-chase', title: 'Hat on the wind', venues: [0, 5], secs: 20, where: 'fairway', at: [10, -18], blurb: 'A gust takes a golfer\'s hat; it cartwheels across the fairway with him diving after it.' },
  { id: 'dog-ball', title: 'Dog with a ball', venues: [0, 5], secs: 22, where: 'fairway', at: [0, -22], blurb: 'A dog runs off with a ball, a kid in pursuit; the dog runs rings round her and takes the ball home.' },
  { id: 'pizza-tower', title: 'Pizza tower', venues: [0, 5], secs: 22, where: 'lot', at: [10, 34], blurb: 'A courier hurries a wobbling tower of pizza boxes to the clubhouse; the top three fly off and he scoops them up.' },
  { id: 'sprinkler-rogue', title: 'Rogue sprinkler', venues: [0, 5], secs: 20, where: 'fairway', at: [20, -20], blurb: 'A sprinkler pops off its pipe and spins round the fairway; the groundskeeper chases it and gets soaked.' },
  { id: 'gull-fries', title: 'Seagull and the fries', venues: [0, 5], secs: 20, where: 'lot', at: [30, 38], blurb: 'A golfer strolls along with a carton of fries; a gull dives out of the sky and snatches it.' },
  { id: 'mole-line', title: 'Whack-a-mole', venues: [0, 5], secs: 20, where: 'fairway', at: [-10, -16], blurb: 'A mole pops up along a line of molehills, always one hill ahead of the groundskeeper, then behind him.' },
  { id: 'balloon-escape', title: 'Escaped balloons', venues: [0, 5], secs: 22, where: 'lot', at: [-20, 36], blurb: 'A kid lets go of a bunch of balloons; they drift up and away on the wind while she watches, then trudges off.' },
  { id: 'kite-stuck', title: 'Kite on the windsock', venues: [0, 5], secs: 24, where: 'sky', at: [60, -8], blurb: 'A kid\'s kite loops, snags on the windsock pole, then tugs free and soars off.' },
  { id: 'umbrella-flip', title: 'Umbrella gust', venues: [0, 5], secs: 19, where: 'lot', at: [-14, 36], blurb: 'A gust turns a parasol inside out and carries its owner off the ground; he lets go and it tumbles away.' },
  { id: 'lawn-chair', title: 'Lawn chair collapse', venues: [0, 5], secs: 19, where: 'lot', at: [10, 38], blurb: 'A golfer settles into a folding chair, waves, and the chair folds up with him in it.' },
  { id: 'wedding-photo', title: 'Wedding photo, interrupted', venues: [1, 5], secs: 24, where: 'lot', at: [-26, 34], blurb: 'A couple pose for the photographer; a goose waddles into the shot and chases the groom out of it.' },
  { id: 'band-lost', title: 'The lost drummer', venues: [3, 3], secs: 24, where: 'fairway', at: [0, -30], blurb: 'A marching-band drummer marches in a perfect line, alone, about-faces at the water, checks his sheet and marches off the other way.' },
  { id: 'bees-chase', title: 'Bees', venues: [0, 5], secs: 18, where: 'fairway', at: [0, -20], blurb: 'A golfer runs in zigzags waving his arms with a cloud of bees on his heels.' },
  { id: 'drone-crash', title: 'Drone nosedive', venues: [0, 5], secs: 20, where: 'fairway', at: [0, -30], blurb: 'A kid\'s drone zips about, stalls, and crashes in a puff of smoke; she runs to fetch the bits.' },
  { id: 'sheep-streak', title: 'The streaking sheep', venues: [4, 4], secs: 18, where: 'fairway', at: [0, -24], blurb: 'A freshly shorn sheep sprints across the fairway; the farmer chases it with the empty fleece.' },
  { id: 'tractor-race', title: 'Tractor race', venues: [4, 4], secs: 20, where: 'fairway', at: [0, -44], blurb: 'Two farmers race tractors across the far fairway, swapping the lead in clouds of dust.' },
  { id: 'ufo-ball', title: 'One ball, please', venues: [5, 5], secs: 20, where: 'sky', at: [10, -60], blurb: 'A flying saucer drifts in, beams up a single golf ball, wobbles with satisfaction and zips away.' },
  { id: 'skunk-bench', title: 'Skunk clears a bench', venues: [0, 5], secs: 22, where: 'yard', at: [-24, 7], blurb: 'Two golfers chat on a bench until a skunk wanders up; a green cloud clears the bench and the skunk takes it.' },
  { id: 'mascot-trip', title: 'Dimples takes a tumble', venues: [0, 5], secs: 16, where: 'lot', at: [10, 38], blurb: 'Dimples, the golf ball in a necktie, waves to the lot, trips over a cone and rolls away, then dizzily trudges off.' },
  { id: 'turtle-jam', title: 'Turtle traffic jam', venues: [0, 5], secs: 25, where: 'lot', at: [0, 46], blurb: 'A very slow turtle crosses the back road and three golf carts queue up behind it, honking.' },
  { id: 'members-swing', title: 'Members\' synchronised swing', venues: [1, 2], secs: 20, where: 'fairway', at: [-4, -16], blurb: 'Three club members swing in unison, one always a beat late, until his swing goes the wrong way.' }
];
export const IDS = MOMENTS.map(m => m.id);
const BY_ID = new Map(MOMENTS.map((m, i) => [m.id, i]));
export const momentIndex = id => BY_ID.get(id) ?? -1;
export const momentById = id => MOMENTS[BY_ID.get(id)] ?? null;
export const allowedAt = (i, venue) => venue >= MOMENTS[i].venues[0] && venue <= MOMENTS[i].venues[1];

// One deck: the moments allowed at this venue, shuffled for (day, venue, block). Cached; a handful of small arrays.
const decks = new Map();
function rawDeck(day, venue, block) {
  const key = (day * 8 + venue) * 65536 + block;
  let d = decks.get(key);
  if (d) return d;
  if (decks.size > 32) decks.clear();
  d = [];
  for (let i = 0; i < MOMENTS.length; i++) if (allowedAt(i, venue)) d.push(i);
  const salt = (day * 8 + venue) | 0;
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(hash3(salt, block, i + 900) * (i + 1)); const t = d[i]; d[i] = d[j]; d[j] = t; }
  decks.set(key, d);
  return d;
}
// The card for slot k. A deck's last card is swapped with the one before it when it would be the next deck's first.
function cardAt(day, venue, k) {
  const n = rawDeck(day, venue, 0).length, b = Math.floor(k / n), i = k - b * n, d = rawDeck(day, venue, b);
  if (i === n - 1 && n > 1 && d[i] === rawDeck(day, venue, b + 1)[0]) return d[n - 2];
  if (i === n - 2 && n > 2 && d[n - 1] === rawDeck(day, venue, b + 1)[0]) return d[n - 1];
  return d[i];
}

// The moment playing at clock t, or null. out: { id, i, k, u, seed } (u: seconds into it). garyHere: the real Gary is on
// site, so a Gary moment's slot stays empty.
export function momentAt(t, day, venue, out = {}, garyHere = false) {
  if (!slotAt(t, day, SCHED, out)) return null;
  if (hash3(day, out.k, SCHED.SALT + 1) >= SCHED.GATE) return null;
  const i = cardAt(day, venue, out.k), m = MOMENTS[i];
  if (out.u < 0 || out.u >= m.secs || (garyHere && m.gary)) return null;
  out.i = i; out.id = m.id; out.seed = Math.floor(hash3(day, out.k, SCHED.SALT + 2) * 1e9);
  return out;
}
// The moment staged for slot k whether or not it is playing (the tests count them), or -1.
export function slotMoment(day, venue, k, garyHere = false) {
  if (hash3(day, k, SCHED.SALT + 1) >= SCHED.GATE) return -1;
  const i = cardAt(day, venue, k);
  return garyHere && MOMENTS[i].gary ? -1 : i;
}
