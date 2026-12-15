// Pacing lane (fun panel, design/council-upkeep.md #5): "Spruce up", a visible cash sink for the late Muni and the Club.
// Pure: no THREE, no DOM, DELIBERATELY no sim.js import (sim.js appends SPRUCE_ROW to SHOP: a cycle otherwise).
//
// One crew row, five tiers. Each purchase changes the range you can see, is crew-wide, costs once and never again (no
// upkeep, no decay: design/council-upkeep.md 1.5). It does NOT touch the pay: Curb Appeal is the grime on the
// fixtures, and a permanent term there would make a rich crew's Upkeep unlosable. It is a toy that looks like money.
//   1 Fresh paint        white-washed posts and rails along the yard fence                (Muni day 3)
//   2 Bunting            a string of flags over the yard fence                             (Muni day 3)
//   3 Flower beds        planters along the fence and by the return                        (Muni day 4)
//   4 Lamp posts         a lit lamp-lined path from the lot to the gate                    (Club)
//   5 The fountain       a fountain in the yard, the thing the members photograph          (Club)
// Prices are base x priceScale (4P x2.2). The Muni tiers sit inside the Muni's 4P last-bell surplus (about $4k); the
// Club tiers are priced to fit the Club's thin surplus a tier at a time, and stay open at every later venue.
export const SPRUCE = { PAINT: 1, BUNTING: 2, FLOWERS: 3, LAMPS: 4, FOUNTAIN: 5 };

export const SPRUCE_ROW = {
  id: 'spruce', title: 'Spruce up', minDay: 3, tiers: [
    { name: 'As found', desc: 'The range looks like a range. Chipped, mostly.' },
    { name: 'Fresh paint', cost: 100, minDay: 3, desc: 'White rails. The fence tips its caps when you bank balls or finish a wash job.' },
    { name: 'Bunting', cost: 350, minDay: 3, desc: 'Flags do the wave when the crew banks balls or washes a yard oddity.' },
    { name: 'Flower beds', cost: 900, minDay: 4, desc: 'Planters jump for joy on deposits and finished wash jobs.' },
    { name: 'Lamp posts', cost: 4_000, minVenue: 1, desc: 'The path lights put on a colour show when you bank or finish a wash job.' },
    { name: 'The fountain', cost: 8_000, minVenue: 1, desc: 'Walk up to the fountain in Rat Corner. The duck sticks the landing. Usually.' },
  ],
};
export const spruceTier = up => Math.max(0, Math.min(SPRUCE_ROW.tiers.length - 1, (up?.spruce ?? 0) | 0));
export const hasSpruce = (up, tier) => spruceTier(up) >= tier;

// What the purchase says (a feed line, never a centre text: the arbiter keeps one).
export const SPRUCE_LINES = ['', 'Fresh paint! Corporate noticed.', 'Bunting! It is a party now.', 'Flower beds! Very Club.', 'Lamp posts! Lit up at night.', 'A fountain! The members are weeping.'];
export const spruceLine = level => SPRUCE_LINES[Math.max(0, Math.min(SPRUCE_LINES.length - 1, level | 0))];

// The fence the paint and bunting follow (scenery.js: posts every 2.5 m on z 9.5, gaps at the entrance and the cart).
// Map review R9: the cart gap runs to x 37.5, the repair shed's width (garagerules.js GARAGE.SHED), so the second cart's
// spot (sim.js CART.PARK2, x 35) is in the gap and not on a post.
export const FENCE = { z: 9.5, x0: -65, x1: 65, step: 2.5, gaps: [[-8, 2], [28, 37.5]] };
// The fence's solid stretches between the gaps, [centre x, length]: scenery.js lays its rail and gravel on these.
export const FENCE_RUNS = (() => { const out = []; let a = FENCE.x0; for (const [g0, g1] of [...FENCE.gaps, [FENCE.x1, FENCE.x1]]) { out.push([(a + g0) / 2, g0 - a]); a = g1; } return out; })();
export const fenceXs = () => { const out = []; for (let x = FENCE.x0; x <= FENCE.x1 + 0.01; x += FENCE.step) if (!FENCE.gaps.some(([a, b]) => x > a && x < b)) out.push(x); return out; };
// Lamps line the customers' path (scenery.js ENTRANCE.path runs x -3 from z 31 to the gate at 9.5).
// Layout lane: three pairs, not four, staggered clear of scenery.js's own lamp posts (-5.2 / -0.8 at z 17, -0.8 at 25).
export const LAMPS = [[-5.2, 12.5], [-0.8, 12.5], [-5.2, 21], [-0.8, 21], [-5.2, 29.5], [-0.8, 29.5]].map(([x, z]) => ({ x, z }));
// Layout lane: the fountain is RAT CORNER's centrepiece (cabin.js CORNER), off the crowded gate; fb4-cabin moved it 2.5 m west for the cabin.
export const FOUNTAIN = { x: 55, z: 4.6, r: 2.2 };
// Flower beds along the fence, spread out and away from the gate (and off RAT CORNER's toys at x 53..55).
export const BEDS = [-60, -50, -40, -30, -20, 47, 61];
