// Pacing lane (fun panel, design/council-upkeep.md #2): the Rat Cabin, four silly toys a crew can buy and poke at between
// calls. Pure: no THREE, no DOM, DELIBERATELY no sim.js import (sim.js appends CABIN_ROW to SHOP).
//
// One crew row, four tiers. Each tier adds a toy AND builds the cabin up a step (cabinLook, below). Toys are a one-off price, crew-wide (everyone sees them), and pay NOTHING: no pay rule, no
// upkeep, no timer, nothing a solo Rat has to answer. Ⓐ beside a toy plays with it (the view, local to your screen;
// sound is the whole joke). The prompt is a handful of words and only shows when you stand at a toy.
//   1 Hat stand      toss a hat in the air, catch it        4 Flag pole   run the pennant up and down (Club)
//   2 Radio          one button, one tune, a new one each time
//   3 Mascot         Dimples the foam gopher: a high-five, a wobble, a line
export const CABIN = { HATS: 1, RADIO: 2, MASCOT: 3, FLAG: 4 };

export const CABIN_ROW = {
  id: 'cabin', title: 'Rat Cabin', minDay: 3, tiers: [
    { name: 'No cabin', desc: 'The break room is a tarp and a bucket.' },
    { name: 'Hat stand', cost: 120, minDay: 3, desc: 'Plank walls for the Rat Cabin, and a stand of silly hats by the door. Interact at it tosses one. Walk in the door: the Rat Shack is inside.' },
    { name: 'Radio', cost: 300, minDay: 3, desc: 'A tin roof, a lit window and a tinny radio under it. Interact at it plays a tune.' },
    { name: 'Mascot', cost: 800, minDay: 4, desc: 'A porch with string lights, and Dimples the foam gopher by the door. High-five him.' },
    { name: 'Flag pole', cost: 2_500, minVenue: 1, desc: 'A side deck, a RAT CABIN sign and a flag pole. Interact at it runs the pennant up.' },
  ],
};
export const cabinTier = up => Math.max(0, Math.min(CABIN_ROW.tiers.length - 1, (up?.cabin ?? 0) | 0));
export const hasCabin = (up, tier) => cabinTier(up) >= tier;

// Owner wave 2 (layout lane): "put the fun stuff on the right side of the map, on the far side of the kitchen, easy to find,
// oriented so it makes sense". RAT CORNER is a paved plaza east of the snack shed (x 42, z 8.25), inside the fence. You walk
// up to it from the west (the yard path along the shed) through a signed arch at its west edge.
// Owner wave 4 (fb4-cabin): "the rat cabin thing, its just a yard. we should add a cabin and have the things outside ... and
// every upgrade makes the rat cabin more elaborate". The cabin (SHACK) stands at the plaza's east end, against the right net,
// its front facing west down the plaza at the arch. The fountain (Spruce up) moved 2.5 m west to make room: arch, fountain,
// cabin, in a line. The toys stand OUTSIDE the cabin: the hat stand on the porch, the radio under the window, Dimples by the
// door, the flag pole beside the south wall. A toy's trigger (toyAt, TOY_R) is its own spot.
export const CORNER = {
  x: 55, z: 4.6,                                // the courtyard's heart, between the arch and the cabin (the fountain, if owned)
  ARCH: { x: 49.6, z: 4.6, W: 4.0, H: 3.2 },    // the sign across the way in (faces west)
  PLAZA: { x0: 50.6, x1: 63, z0: 0.2, z1: 9 },  // the paving, and a path from the shed's yard (x 44..)
  PATH: { x0: 44, z0: 3.5, z1: 5.7 },
};
// The cabin's walls: x0 is its front (faces -x, the arch), x1 its back (0.7 m short of the right net at x 64.5);
// z0..z1 its south and north walls (the fence's flower beds start at z 7.95). Openings are z spans on the front wall.
export const SHACK = {
  x0: 60.3, x1: 63.3, z0: 1.6, z1: 7.4, H: 2.3,  // H: the eave
  DOOR: { z0: 2.2, z1: 3.05, h: 1.95 },
  WINDOW: { z0: 4.0, z1: 5.2, y0: 1.0, y1: 1.75 },
  PORCH: { x0: 59.1, h: 0.22 },                  // the porch runs the whole front, x0..SHACK.x0
  DECK: { z0: 0.3 },                             // the side deck runs the south wall, PORCH.x0..SHACK.x1, z0..SHACK.z0
};
const spot = (x, z) => ({ x, z, yaw: +Math.atan2(CORNER.ARCH.x - x, CORNER.ARCH.z - z).toFixed(3) });   // yaw: local +z (its front) points at the arch
export const TOYS = {
  [CABIN.HATS]:   spot(59.6, 7.1),     // on the porch, north end
  [CABIN.RADIO]:  spot(59.95, 4.5),    // on its crate, under the window
  [CABIN.MASCOT]: spot(58.5, 0.8),     // south of the porch steps, out of the view from the door
  [CABIN.FLAG]:   spot(61.4, 0.75),    // beside the south wall (on the side deck, once there is one)
};
export const TOY_R = 1.9;
export const atToy = (p, kind) => !!p && !!TOYS[kind] && Math.hypot(p.x - TOYS[kind].x, p.z - TOYS[kind].z) <= TOY_R;
// Which owned toy a Rat stands at (nearest wins), or 0.
export function toyAt(p, tier) {
  let best = 0, bd = TOY_R;
  for (let k = 1; k <= Math.min(tier, 4); k++) { const t = TOYS[k], d = p ? Math.hypot(p.x - t.x, p.z - t.z) : Infinity; if (d <= bd) { bd = d; best = k; } }
  return best;
}

// What the cabin looks like: every tier builds on the last (views/cabin.js draws exactly these parts).
//   0  a blue tarp on two poles over an upturned bucket          ("The break room is a tarp and a bucket.")
//   1  plank walls, a door, the tarp tied on as a roof (two tyres hold it down), the hat stand
//   2  a pitched tin roof, a lit window, a stovepipe, the radio
//   3  a porch with steps, a porch roof and string lights, a bench, Dimples
//   4  a railed side deck, shutters, the RAT CABIN sign over the porch, the flag pole
// Other crew upgrades leave small touches, each only once the part it hangs on exists:
//   Spruce up: Fresh paint -> white corner trim; Bunting -> flags along the eave; Flower beds -> a window box
//   Club amenities (the covered bays) -> the porch roof is green canvas, like the bays' roof
export const LOOK_TIERS = {
  tarp: [0, 0], bucket: [0, 4], walls: [1, 4], door: [1, 4], tarpRoof: [1, 1], tyres: [1, 1],
  roof: [2, 4], window: [2, 4], stovepipe: [2, 4],
  porch: [3, 4], porchRoof: [3, 4], lights: [3, 4], bench: [3, 4],
  deck: [4, 4], shutters: [4, 4], sign: [4, 4],
};
export function cabinLook(tier, up = {}) {
  const t = Math.max(0, Math.min(4, tier | 0)), L = {};
  for (const [k, [a, b]] of Object.entries(LOOK_TIERS)) L[k] = t >= a && t <= b;
  const spr = up?.spruce ?? 0;
  L.trim = L.walls && spr >= 1;
  L.bunting = L.walls && spr >= 2;
  L.windowBox = L.window && spr >= 3;
  L.canvas = L.porchRoof && (up?.amen ?? 0) >= 1;
  return L;
}
// The cabin is rebuilt only when this changes (its tier, a touch, or the graphics tier).
export const lookKey = (tier, up, low) => { const L = cabinLook(tier, up); return `${tier}${low ? 'L' : 'H'}${+L.trim}${+L.bunting}${+L.windowBox}${+L.canvas}`; };

// Short prompts: the glyph + a few words (centre.js allows ~8).
export const TOY_PROMPT = { [CABIN.HATS]: 'toss a hat', [CABIN.RADIO]: 'change the tune', [CABIN.MASCOT]: 'high-five Dimples', [CABIN.FLAG]: 'run up the flag' };
export const promptFor = (kind, btn) => (TOY_PROMPT[kind] ? `${btn}: ${TOY_PROMPT[kind]}` : '');   // btn: the Interact button (bindings.js)

// Radio tunes: bell frequencies, 6-8 notes each, never the same one twice in a row.
export const TUNES = [
  [523, 659, 784, 659, 523, 784], [587, 587, 698, 784, 698, 587, 523], [392, 523, 659, 523, 392, 330, 392],
  [659, 622, 659, 622, 659, 494, 587, 523], [440, 523, 440, 659, 523, 440],
];
export const nextTune = (n = 0) => (n + 1) % TUNES.length;
export const TUNE_STEP = 0.2;   // s between notes

export const MASCOT_LINES = ['Dimples: "Up top!"', 'Dimples: "I am a gopher."', 'Dimples: "Foam is a lifestyle."', 'Dimples: "Nobody asked. I came."', 'Dimples: "Hole in one. Hole in two."'];
export const mascotLine = n => MASCOT_LINES[((n | 0) % MASCOT_LINES.length + MASCOT_LINES.length) % MASCOT_LINES.length];
export const HAT_COLOURS = [0xe0463a, 0xf2c230, 0x3a8fd9, 0x57b560, 0xd96bb0];
export const FLAG = { UP: 2.6, TOP: 6.2, BOTTOM: 2.2 };   // s to run it, m of pole
export const CABIN_LINES = ['', 'The cabin has walls! And hats.', 'A roof, a window, a radio!', 'A porch! And Dimples. He is foam.', 'A deck, a sign, a flag! Fancy.'];
export const cabinLine = level => CABIN_LINES[Math.max(0, Math.min(CABIN_LINES.length - 1, level | 0))];
