// Pacing lane (fun panel, design/council-upkeep.md #2): the Rat Cabin, four silly toys a crew can buy and poke at between
// calls. Pure: no THREE, no DOM, DELIBERATELY no sim.js import (sim.js appends CABIN_ROW to SHOP).
//
// One crew row, four tiers. Toys are a one-off price, crew-wide (everyone sees them), and pay NOTHING: no pay rule, no
// upkeep, no timer, nothing a solo Rat has to answer. Ⓐ beside a toy plays with it (the view, local to your screen;
// sound is the whole joke). The prompt is a handful of words and only shows when you stand at a toy.
//   1 Hat stand      toss a hat in the air, catch it        4 Flag pole   run the pennant up and down (Club)
//   2 Radio          one button, one tune, a new one each time
//   3 Mascot         Dimples the foam gopher: a high-five, a wobble, a line
export const CABIN = { HATS: 1, RADIO: 2, MASCOT: 3, FLAG: 4 };

export const CABIN_ROW = {
  id: 'cabin', title: 'Rat Cabin', minDay: 3, tiers: [
    { name: 'No cabin', desc: 'The break room is a bucket.' },
    { name: 'Hat stand', cost: 120, minDay: 3, desc: 'A stand of silly hats by the gate. Ⓐ tosses one. Nobody has ever caught one.' },
    { name: 'Radio', cost: 300, minDay: 3, desc: 'A tinny radio on a crate. Ⓐ plays a tune. Not the same one.' },
    { name: 'Mascot', cost: 800, minDay: 4, desc: 'Dimples the foam gopher. High-five him. He has been waiting.' },
    { name: 'Flag pole', cost: 2_500, minVenue: 1, desc: 'A flag pole in the yard. Ⓐ runs the pennant up. Pride, mostly.' },
  ],
};
export const cabinTier = up => Math.max(0, Math.min(CABIN_ROW.tiers.length - 1, (up?.cabin ?? 0) | 0));
export const hasCabin = (up, tier) => cabinTier(up) >= tier;

// The toys sit in the yard between the customers' path (z 5.5) and the fence (z 9.5), right of the gate (-3, 9.5).
export const TOYS = {
  [CABIN.HATS]:   { x: 1.0, z: 7.6 },
  [CABIN.RADIO]:  { x: 3.8, z: 7.6 },
  [CABIN.MASCOT]: { x: 6.6, z: 7.6 },
  [CABIN.FLAG]:   { x: 9.2, z: 7.6 },
};
export const TOY_R = 1.9;
export const atToy = (p, kind) => !!p && !!TOYS[kind] && Math.hypot(p.x - TOYS[kind].x, p.z - TOYS[kind].z) <= TOY_R;
// Which owned toy a Rat stands at (nearest wins), or 0.
export function toyAt(p, tier) {
  let best = 0, bd = TOY_R;
  for (let k = 1; k <= Math.min(tier, 4); k++) { const t = TOYS[k], d = p ? Math.hypot(p.x - t.x, p.z - t.z) : Infinity; if (d <= bd) { bd = d; best = k; } }
  return best;
}

// Short prompts: the glyph + a few words (centre.js allows ~8).
export const TOY_PROMPT = { [CABIN.HATS]: 'Ⓐ: toss a hat', [CABIN.RADIO]: 'Ⓐ: change the tune', [CABIN.MASCOT]: 'Ⓐ: high-five Dimples', [CABIN.FLAG]: 'Ⓐ: run up the flag' };
export const promptFor = (kind, btn) => (TOY_PROMPT[kind] ?? '').replace('Ⓐ', btn);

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
export const CABIN_LINES = ['', 'A hat stand! Business casual.', 'A radio! Bring your own taste.', 'Dimples is here. He is foam.', 'A flag pole! It has a pennant.'];
export const cabinLine = level => CABIN_LINES[Math.max(0, Math.min(CABIN_LINES.length - 1, level | 0))];
