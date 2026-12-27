// fb2-washables: the boots and the weird things to pressure-wash, as plain numbers. Pure: no THREE, no DOM.
// Server: server/venues/washables.mjs. Client: web/js/views/washables.js. Tests: test/washables.test.mjs.
//
// 1. BOOTS. Every Rat's boots show the Rat's existing grime (p.grime, 0..3 layers: knockdowns put it on, spray takes it
//    off). New: walking through mud puts it on too (the creek, the pond's bank, the dry pond flat, any field in rain).
//    A muddy Rat tracks brown prints behind them (client decals, capped). Spray your own boots (the washer out, look
//    down) or a mate's (spray them: a layer every half second).
// 2. THE WEIRD THINGS. Two or three per venue, filthy at every morning, each cleaned by the crew's spray together. A clean
//    one shows its secret and tips the whole crew (a few balls' worth of cash).

// ---- 1. boots --------------------------------------------------------------------------------------------------------
export const BOOTS = {
  LAYERS: 3,             // p.grime runs 0..3 (sim.js gearGrimeFactor, bvtext.js bootsMud)
  STEP: 16,              // m of muddy walking per layer of grime
  RAIN: 0.3,             // rain makes the whole field muddy, at this share of a real puddle's rate
  CLIMB_MAX: 2,          // climbing out of the pond or the creek adds a layer, up to this many (walking mud does the rest)
  POND_BANK: 2.2,        // m: the bank's mud ring reaches this far past the pond's rim
  MIN_STEP: 0.02,        // m: a tick that moved less than this is standing, not walking
  MAX_STEP: 2.5,         // m: a tick that moved more than this was a teleport or a respawn, not walking
  LOOK_DOWN: -0.85,      // me.pitch below this aims the spray at your own boots (was -1.0: nearly the stick's end)
  SHOW_DOWN: -0.7,       // ...and your own boots are drawn from here (fb4-tools: they stand under you; the toes enter the view near -0.8)
  PRINT_EVERY: 1.4,      // m between two prints
  PRINTS: 24,            // the print pool (Low: PRINTS_LOW); the oldest is overwritten
  PRINTS_LOW: 10,
  CLEAN_HEX: 0xf2c230,   // wellies, clean
  MUD_HEX: 0x5a3b22,     // ...caked
};

// The ground that makes boots muddy at this spot. `ground` is what the server knows: { creek, bank, flat, rain, hub }.
// Returns the rate (1 = a puddle): creek water and gravel, the pond's bank and the dry flat are full mud; rain makes the
// field a little muddy; the hub's pavement is never muddy.
export function mudRate(ground = {}) {
  if (ground.hub) return 0;
  if (ground.creek || ground.bank || ground.flat) return 1;
  return ground.rain ? BOOTS.RAIN : 0;
}
// One tick of walking: `acc` is the metres of mud so far toward the next layer. Returns { acc, layers } (layers to add).
export function mudStep(acc, moved, rate) {
  if (!(rate > 0) || !(moved >= BOOTS.MIN_STEP) || moved > BOOTS.MAX_STEP) return { acc: acc ?? 0, layers: 0 };
  let a = (acc ?? 0) + moved * rate, layers = 0;
  while (a >= BOOTS.STEP) { a -= BOOTS.STEP; layers++; }
  return { acc: a, layers };
}
// The boots' colour for a grime level: yellow wellies (0) to caked brown (3). Returns a 0xRRGGBB number.
// fb3-vis: the Crew shoes row (up.shoes) shows as the clean colour: yellow wellies, white sneakers, hot-pink running
// shoes, cyan carbon spikes. Mud still browns them the same way.
export const SHOE_HEX = Object.freeze([BOOTS.CLEAN_HEX, 0xf4f4f4, 0xff4fa0, 0x2ad4ff]);
export const shoeHex = shoes => SHOE_HEX[Math.max(0, Math.min(SHOE_HEX.length - 1, Number(shoes) | 0))];
export function bootHex(level, shoes = 0) {
  const t = Math.max(0, Math.min(BOOTS.LAYERS, Number(level) || 0)) / BOOTS.LAYERS, clean = shoeHex(shoes);
  const ch = s => { const a = (clean >> s) & 255, b = (BOOTS.MUD_HEX >> s) & 255; return Math.round(a + (b - a) * t); };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
// Does a Rat leave a print? Only a muddy one, and only while walking on the ground.
export const leavesPrint = p => !!p && (p.grime ?? 0) > 0 && !p.diving && !(p.down > 0) && !p.helper && (p.online ?? 1) > 0;
// The prompt for a muddy Rat with the washer out (btn: the use button's name). 5 words.
export const bootsPrompt = btn => `Look down, hold ${btn}: rinse boots`;
export const BOOT_LINES = {
  muddy: 'Muddy boots. Look down and spray.',
  filthy: 'Filthy boots lower Clean %. Spray them.',
  caked: 'Caked boots lower Clean %. Spray them.',
  clean: 'Boots spotless.',
};
export const bootLine = level => (level >= 3 ? BOOT_LINES.caked : level === 2 ? BOOT_LINES.filthy : level === 1 ? BOOT_LINES.muddy : null);

// ---- 2. the weird things --------------------------------------------------------------------------------------------
const UNDER_DECK_X = -13.72;   // midway between two of the Upper Deck's legs (deckkit.js), so no post hides it
// venue: 0..5 is the venue; 6 is the endless Owner's range. (x, z) is where it stands in the yard, west of the gate
// (the customers' path runs the other way, east of it, so nothing is in their way); r the extra reach for
// its size; secs the spray-seconds that wash it (at the plain nozzle, one Rat); tip the balls' worth of cash for the crew
// when it is clean; msg the secret it shows (8 words or fewer); grime the colour the dirt is.
export const WEIRD = [
  // the Muni
  { id: 'gary', venue: 0, name: 'Gary statue', x: -15, z: 5.8, r: 1.0, secs: 6, tip: 20, grime: 0x8d9a86, msg: "Gary: 'Looks fine to me.'" },
  { id: 'gnomes', venue: 0, name: 'gnome army', x: -27, z: 5.8, r: 1.4, secs: 8, tip: 25, grime: 0x5a4630, msg: 'The gnomes salute. Nobody asked them.' },
  { id: 'dispenser', venue: 0, name: 'ball dispenser', x: -41, z: 6, r: 0.8, secs: 5, tip: 15, grime: 0x6a5a8a, msg: 'Under the graffiti: FREE BALLS (lie).' },
  // the Club
  { id: 'mosscart', venue: 1, name: 'old golf cart', x: -28, z: 5.6, r: 1.4, secs: 8, tip: 25, grime: 0x4f7a34, msg: 'Under the moss: a 1987 cart.' },
  { id: 'vending', venue: 1, name: 'vending machine', x: -15, z: 6.6, r: 0.8, secs: 6, tip: 20, grime: 0x7fc24a, msg: 'Still sells one sandwich. Do not.' },
  { id: 'crest', venue: 1, name: 'club crest', x: -46, z: 6.2, r: 1.2, secs: 6, tip: 20, grime: 0x6b6f4a, msg: "Members Only. It's just the Rats." },
  // Tiered
  { id: 'bigball', venue: 2, name: 'golf ball monument', x: UNDER_DECK_X, z: 5.8, r: 1.4, secs: 9, tip: 30, grime: 0x6a4a2a, msg: 'The giant ball is still hollow.' },
  { id: 'kegs', venue: 2, name: 'keg stack', x: -29, z: 6.2, r: 1.2, secs: 7, tip: 25, grime: 0x6b8a3a, msg: 'Keg seven is still full.' },
  // the Stadium
  { id: 'scoreboard', venue: 3, name: 'scoreboard', x: UNDER_DECK_X, z: 6, r: 1.6, secs: 9, tip: 30, grime: 0xe8e4d4, msg: 'HOME 0 · PIGEONS 14' },
  { id: 'finger', venue: 3, name: 'foam finger', x: -29, z: 5.8, r: 1.0, secs: 6, tip: 25, grime: 0x5b3a1e, msg: 'We are number one. Apparently.' },
  { id: 'trophy', venue: 3, name: 'trophy', x: -42, z: 6, r: 1.0, secs: 7, tip: 30, grime: 0x3d4a2a, msg: 'Best Mowed Range, 1994. Barely.' },
  // the County
  { id: 'scarecrow', venue: 4, name: 'scarecrow', x: UNDER_DECK_X, z: 5.8, r: 1.1, secs: 7, tip: 30, grime: 0x6a5a2a, msg: 'The scarecrow wears a tiny tie.' },
  { id: 'hydrant', venue: 4, name: 'fire hydrant', x: -28, z: 6.2, r: 0.8, secs: 5, tip: 20, grime: 0x3a3a46, msg: 'It was a gold hydrant all along.' },
  { id: 'seal', venue: 4, name: 'county seal', x: -41, z: 6.2, r: 1.2, secs: 7, tip: 30, grime: 0x4a5a3a, msg: 'County motto: We Tried.' },
  // the Orbital
  { id: 'dish', venue: 5, name: 'satellite dish', x: UNDER_DECK_X, z: 5.8, r: 1.6, secs: 9, tip: 35, grime: 0x7cff5a, msg: 'The dish is picking up Gary.' },
  { id: 'rover', venue: 5, name: 'moon rover', x: -29, z: 5.8, r: 1.3, secs: 8, tip: 30, grime: 0xa6a094, msg: 'The rover left a tiny flag.' },
  { id: 'rock', venue: 5, name: 'space rock', x: -36, z: 6.2, r: 1.2, secs: 7, tip: 30, grime: 0x3ad8a0, msg: 'The rock is warm. It hums.' },
  // the endless range
  { id: 'owner', venue: 6, name: 'golden Owner', x: UNDER_DECK_X, z: 5.8, r: 1.1, secs: 8, tip: 35, grime: 0x8a8a8a, msg: 'The Owner is solid gold. Shh.' },
  { id: 'billboard', venue: 6, name: 'rival billboard', x: -30, z: 7, r: 1.8, secs: 9, tip: 35, grime: 0xc43a3a, msg: 'SITE 13: they copied our sign.' },
  { id: 'piggy', venue: 6, name: 'giant piggy bank', x: -37, z: 5.8, r: 1.3, secs: 8, tip: 40, grime: 0xc8a0c0, msg: 'Something rattles inside. Coins.' },
];
export const WEIRD_BY_ID = Object.fromEntries(WEIRD.map(w => [w.id, w]));
// The venue key the crew is at: the venue 0..5, or 6 on the endless range (the views' venue-of rule is 5, the
// washables' is 6 so the Owner's range has its own).
export const venueKey = s => (s?.endless ? 6 : Math.max(0, Math.min(5, s?.venue | 0)));
export const weirdAt = key => WEIRD.filter(w => w.venue === key);
// The sprayed dirt: `amount` is spray-seconds already scaled by the nozzle. Returns the new dirt 0..1.
export const dirtAfter = (dirt, amount, item) => Math.max(0, Math.min(1, dirt - Math.max(0, amount) / item.secs));
// The crew's tip for a clean one: `tip` balls at today's ball price, to the cent.
export const tipCash = (item, ballPrice) => Math.max(0.01, Math.round(Math.max(0, ballPrice || 0) * item.tip * 100) / 100);
export const DIRT_DONE = 0.02;   // at or under this the thing is clean (it snaps to 0)

// Where nothing of mine may stand: the yard's busy places (design/map-review.md, design/fb2-layout.md).
export const KEEP_OUT = [
  { name: 'repair shed', x0: 28.5, x1: 37.5, z0: 10, z1: 15.5 },
  { name: 'cart lane', x0: 28, x1: 38, z0: -190, z1: 10 },
  { name: 'Rat Corner', x0: 50.6, x1: 63, z0: 0.2, z1: 9 },
  { name: 'the shed yard', x0: 38, x1: 50.6, z0: -2, z1: 10 },
  { name: 'the return and bell', x0: 18, x1: 26, z0: -2, z1: 10 },
  { name: 'the gate and the customer path', x0: -9, x1: 26, z0: 3, z1: 10 },   // the path runs the yard at z 5.5 from the gate (x -3), scenery.js ENTRANCE
  { name: 'the pond and cave', x0: -24, x1: 4, z0: -92, z1: -62 },
];
export const inKeepOut = (x, z, pad = 0) => KEEP_OUT.find(k => x >= k.x0 - pad && x <= k.x1 + pad && z >= k.z0 - pad && z <= k.z1 + pad) ?? null;

// The words: every one is 8 words or fewer and describes what the code does (test/washables.test.mjs).
// The prompt within range of a dirty one: it names the thing and the button (btn: the use button's name).
export const weirdPrompt = (item, btn) => `Hold ${btn}: wash the ${item.name}`;
export const WEIRD_NEAR = 12;   // m: the prompt shows within this of a filthy one
// Recs #7 (fb2-qa UX 3): with the knife out (the backpack owned, the washer not in hand), closer than this to a filthy one,
// the prompt says how to get the washer out (hbtn: the hand button's name, bindings.js 'hand'). Tighter than WEIRD_NEAR, so
// it doesn't sit over "Pick up" from across the yard.
export const WEIRD_KNIFE_NEAR = 6;
export const weirdKnifePrompt = (item, hbtn) => `${hbtn} washer · wash the ${item.name}`;
