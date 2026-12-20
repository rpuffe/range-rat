// Owner wave 3 (the `vis` lane, design/fb3-vis.md): every shop upgrade shows on the range. The owner: "If the upgrades do
// something on the map or out in the range, we should have some visual indication. Sometimes like the ball gutters, we
// don't see them and get confused."
//
// Pure: no THREE, no DOM (test/upgradevis.test.mjs). Two jobs:
//   1. VIS: for EVERY shop row and EVERY tier above 0, what a Rat standing on the range sees once it is bought, or the
//      reason there is nothing to see (`why`). The test walks sim.js SHOP and fails on any tier left out.
//   2. The purchase reveal: a tier with an object on the range (`at`) gets a beacon over it once, early in the next
//      shift (or a few seconds after a mid-shift buy), with a short line through the centre arbiter (≤ 8 words).
//
// kind: 'map'   an object on the range (it grows, changes colour or adds a piece per tier)
//       'crew'  on every Rat, or in your hands
//       'actor' it moves about by itself (teenagers, drones): seeing it work is the indication
//       'none'  nothing to see; `why` says so
// had: true when the look existed before this lane; false when views/upgrades.js (or people.js / props.js) added it.
// at(w): where the beacon stands, w = { venue, endless, nMats, pondOpen }; null when the object is not on this map.
import { CART, WASHER, FRIES, LINE } from './sim.js';
import { FIELD_RETURNS, FILLER } from './layout.js';
import { MAP } from './map.js';
import { TUBE } from './dive.js';
import { LINE_Z } from './bays.js';
import { GARAGE } from './garagerules.js';
import { BOUGHT_HINT } from './settings.js';
import { SHACK } from './cabin.js';
import { ROBOT_DOCK } from './robotrules.js';   // fb4-robot

// Where views/upgrades.js builds the new props (shared with at() so the beacon lands on them).
export const SPOTS = Object.freeze({
  GUTTER_SIGN: { x: MAP.BOWLS[0].x + 5.5, z: MAP.BOWLS[0].z + 6.5 },          // in front of Bowl A, facing the bays
  PUMP: { x: TUBE.BOX.x - 0.1, z: TUBE.BOX.z - 1.5 },                          // the pond pump, beside the tube's box on the dock
  AD_BOARD: { x: 10.6, z: 11.2 },                                              // the A-board beside the road sign (sim.js FIXTURES sign: x 14)
  MAST: { x: -30, z: 24 },                                                     // the radio mast, behind the lot
  BLIMP: { x: 30, y: 30, z: -115 },                                            // over the far field, side on to the bays
  CHARGERS: [{ x: GARAGE.SHED.x - GARAGE.SHED.w / 2 + 0.85, z: GARAGE.SHED.z - GARAGE.SHED.d / 2 - 0.4 },
    { x: GARAGE.SHED.x + GARAGE.SHED.w / 2 - 0.85, z: GARAGE.SHED.z - GARAGE.SHED.d / 2 - 0.4 }],
  PLAQUE: { x: GARAGE.SHED.x - GARAGE.SHED.w / 2 + 0.75, y: 2.45, z: GARAGE.SHED.z - GARAGE.SHED.d / 2 - 0.2 },
  PEELER: { x: FRIES.SHED.x + 2.5, z: FRIES.SHED.z + 2.6 },                    // east of the kitchen hut (hut: x 40.5..43.5)
  CONVEYOR: { x: FRIES.SHED.x + 2.5, z: FRIES.SHED.z + 1.1 },
  WINCH: { x: MAP.LIFT.x + 2.6, z: MAP.LIFT.z + 1.4 },                         // beside the Lift's platform
});

const P = (x, z, y = 3) => ({ x, y, z });
const atBowls = w => ((w.endless || (w.venue ?? 0) >= MAP.BOWLS_FROM) ? P(MAP.BOWLS[1].x, MAP.BOWLS[1].z, 2) : null);
const atClub = (x, z, y) => w => ((w.endless || (w.venue ?? 0) >= 1) ? P(x, z, y) : null);
const atPond = w => (w.pondOpen ? P(TUBE.BOX.x, TUBE.BOX.z, 2.2) : null);
const atBay = w => { const m = LINE[Math.max(0, Math.min(LINE.length, w.nMats ?? 10) - 1)]; return m ? P(m.x, LINE_Z, 1.8) : null; };
const atLift = w => ((w.endless || (w.venue ?? 0) >= MAP.LIFT.FROM) ? P(SPOTS.WINCH.x, SPOTS.WINCH.z, 3) : null);
// fb4-orbit: the star named Gary's reveal stands on the Lift (views/landmarks.js tilts the view up from there to the word).
const atStar = w => (!w.endless && (w.venue ?? 0) >= MAP.LIFT.FROM ? P(MAP.LIFT.x, MAP.LIFT.z, 4) : null);
const ret = id => { const r = FIELD_RETURNS.find(f => f.id === id); return () => P(r.x, r.z, 2.6); };
const atCabin = () => P((SHACK.x0 + SHACK.x1) / 2, (SHACK.z0 + SHACK.z1) / 2, 4.6);
const T = (look, had, at = null, line = null) => ({ look, had, at, line });

export const VIS = {
  // ---- Crew
  gear: { kind: 'crew', tiers: [null,
    T('Every Rat carries a retriever tube', true),
    T('Every Rat carries a range bucket', true),
    T('A push picker rolls ahead of every Rat', true)] },
  shoes: { kind: 'crew', tiers: [null,
    T('White sneakers on every Rat (High graphics)', false),
    T('Hot-pink running shoes on every Rat (High graphics)', false),
    T('Cyan carbon spikes on every Rat (High graphics)', false)] },
  hardhat: { kind: 'crew', tiers: [null, T('A yellow hard hat on every Rat', true)] },
  mattress: { kind: 'crew', tiers: [null, T('A mattress taped on every Rat', true)] },
  suit: { kind: 'crew', tiers: [null, T('A suit of armour and helmet on every Rat', true)] },
  knife: { kind: 'crew', tiers: [null, T('A plain fixed-blade knife in every Rat\'s empty hand', false), T('A Fade karambit in every Rat\'s empty hand', true)] },   // fb4-knife2
  helpers: { kind: 'actor', tiers: [null,
    T('A teenager walks the range picking up', true), T('Two teenagers', true), T('Three teenagers', true), T('Four teenagers', true)] },
  dive: { kind: 'crew', tiers: [null,
    T('A dive mask up on the forehead, yellow frame (crewmates see it)', false),
    T('The mask frame turns teal', false), T('The mask frame turns orange', false)] },
  wand: { kind: 'crew', tiers: [null,
    T('The wand nozzle turns yellow (fan)', false),
    T('The wand nozzle turns green and longer (turbo)', false),
    T('A white foam nozzle and a wide foam cone', false)] },
  // ---- Machines
  washer: { kind: 'map', tiers: [null,
    T('The ball washer appears on the return pipe', true, () => P(WASHER.x, WASHER.z, 2.6)),
    T('A motor, a 240V plate and a status lamp', true, () => P(WASHER.x, WASHER.z, 2.6), 'The ball washer has a motor now.'),
    T('Brent: a steel hood, brushes and a beacon', true, () => P(WASHER.x, WASHER.z, 2.6), 'Meet Brent, the industrial ball wash.')] },
  robot: { kind: 'actor', tiers: [null,
    T('Gerald the robot cranks the washer and hoses the yard, docked beside it', false, () => P(ROBOT_DOCK.x, ROBOT_DOCK.z, 3.2), 'Meet Gerald, your new range robot.')] },
  filler: { kind: 'map', tiers: [null,
    T('The old bucket filler by the basket', true, () => P(FILLER.x, FILLER.z, 2.4), 'New: a bucket filler by the basket.'),
    T('The bucket machine replaces it', true, () => P(FILLER.x, FILLER.z, 2.4), 'The bucket filler got an upgrade.')] },
  shed: { kind: 'map', tiers: [null,
    T('The kitchen opens: the boards come off', true, () => P(FRIES.SHED.x, FRIES.SHED.z, 2.8)),
    T('An electric peeler beside the kitchen', false, () => P(SPOTS.PEELER.x, SPOTS.PEELER.z, 2.4), 'New: an electric peeler by the kitchen.'),
    T('A fry conveyor beside the kitchen', false, () => P(SPOTS.CONVEYOR.x, SPOTS.CONVEYOR.z, 2.4), 'New: a fry conveyor by the kitchen.')] },
  returns: { kind: 'map', tiers: [null,
    T('RETURN 2 across the creek, its tube on stilts', true, ret('field'), 'New: the Far return, across the creek.'),
    T('RETURN 3 by Blue, its tube joins the first', true, ret('back'), 'New: the Back return, out by Blue.')] },
  pond: { kind: 'map', tiers: [null,
    T('A red FHI tube box on the dock', false, atPond, 'New: a red tube box on the dock.'),
    T('A green pump on the dock, its hose in the pond', false, atPond, 'New: the pond pump, on the dock.')] },
  gutters: { kind: 'map', tiers: [null,
    T('Cyan pipes link the three greens; cyan collars on the cups and pins', false, atBowls, 'New: gutter pipes link all three greens.')] },
  service: { kind: 'map', tiers: [null,
    T('A green SERVICE PLAN plaque on the repair shed', false, atClub(SPOTS.PLAQUE.x, SPOTS.PLAQUE.z, 3.4), 'Service plan: see the plaque on the shed.')] },
  // ---- Carts
  cart: { kind: 'map', tiers: [null,
    T('The caged picker cart at the cart park', true, () => P(CART.PARK.x, CART.PARK.z, 2.8)),
    T('Enormous gang reels on the cart', true, () => P(CART.PARK.x, CART.PARK.z, 2.8), 'Enormous reels on the picker cart.'),
    T('A second cart beside the first', true, () => P(CART.PARK2.x, CART.PARK2.z, 2.8), 'A second cart, parked beside the first.'),
    T('WayMow: a spinning sensor on every cart; empty carts drive themselves', true)] },
  amph: { kind: 'map', tiers: [null,
    T('Every cart wears ATV tyres', true, () => P(CART.PARK.x, CART.PARK.z, 2.8), 'ATV tyres on every cart now.'),
    T('Every cart wears duck floats', true, () => P(CART.PARK.x, CART.PARK.z, 2.8), 'Duck floats on every cart now.')] },
  electric: { kind: 'map', tiers: [null,
    T('Two green chargers at the repair shed; no fuel gauge on the carts', false, atClub(SPOTS.CHARGERS[0].x, SPOTS.CHARGERS[0].z, 2.6), 'New: cart chargers at the repair shed.')] },
  drones: { kind: 'actor', tiers: [null, T('Two drones fly the Yards', true), T('Four drones', true)] },
  tether: { kind: 'map', tiers: [null,
    T('A yellow winch by the Lift, its cable up the tower', false, atLift, 'New: the tether winch, at the Lift.')] },
  // ---- Range
  build: { kind: 'map', tiers: [null,
    T('Two new bays (fresh turf, gold numbers)', true, atBay), T('Two more bays', true, atBay, 'Two new bays on the line.'),
    T('The new wing and its awning', true, atBay, 'The new wing is built.')] },
  ads: { kind: 'map', tiers: [null,
    T('An A-board ad beside the road sign', false, () => P(SPOTS.AD_BOARD.x, SPOTS.AD_BOARD.z, 2.6), 'New: an ad board by the road sign.'),
    T('A radio mast behind the lot', false, () => P(SPOTS.MAST.x, SPOTS.MAST.z, 4), 'New: a radio mast behind the lot.'),
    T('A RANGE RAT blimp over the far field', false, () => P(SPOTS.BLIMP.x, SPOTS.BLIMP.z, SPOTS.BLIMP.y - 11), 'Look up: your blimp is flying!')] },
  amen: { kind: 'map', tiers: [null,
    T('The green roof goes on over the bays', false, atClub(0, LINE_Z, 4), 'New: a roof over the bays.')] },
  landmark: { kind: 'map', tiers: [null,
    T("The Members' Bell by the return", true), T('The dimpl Tap Wall on the deck', true), T('Launch racks on the stand roof', true),
    T("Site 13's inspector, in his jacket", true), T('GARY in stars over the Lift, and a plaque at its base', true, atStar)] },
  spruce: { kind: 'map', tiers: [null,
    T('White posts and rails on the yard fence', true), T('Bunting over the fence', true), T('Planters along the fence', true),
    T('Lamp posts on the lot path', true), T('A fountain in Rat Corner', true)] },
  // fb4-cabin: the cabin grows each tier (cabin.js cabinLook; tier 0 is a tarp and a bucket). A beacon over it, no line:
  // the buy's own feed line (cabin.js CABIN_LINES) already says what came.
  cabin: { kind: 'map', tiers: [null,
    T('The Rat Cabin gets plank walls; a hat stand by the door', false, atCabin), T('A tin roof, a lit window, a radio under it', false, atCabin),
    T('A porch with string lights; Dimples the foam gopher', false, atCabin), T('A side deck, a RAT CABIN sign, a flag pole', false, atCabin)] },
  owner: { kind: 'map', tiers: [null,
    T('Site 12 in the crew colours', true),
    { look: null, had: true, why: 'A scoring rule (the Hustle cap ×3), shown on the HUD multiplier' },
    T('A bronze Rat statue by the bank', true)] },
  poach: { kind: 'none', why: 'A once-a-day deal, not a thing: Site 13 regulars hit here today', tiers: [null, null] },
};

// Every tier of a row has a look or a reason. -> [{ id, tier, look, had, why }]
export function visRows(shop) {
  const out = [];
  for (const item of shop) {
    const v = VIS[item.id];
    for (let t = 1; t < item.tiers.length; t++) {
      const s = v?.tiers?.[t];
      out.push({ id: item.id, tier: t, kind: v?.kind ?? null, look: s?.look ?? null, had: s?.had ?? null, why: s?.why ?? v?.why ?? null });
    }
  }
  return out;
}

// ---- the purchase reveal ----------------------------------------------------------------------------------------------
export const REVEAL = Object.freeze({
  START: 6,       // s into a shift before the first reveal (the morning memo goes first)
  AFTER_BUY: 3,   // s after a mid-shift buy
  SECS: 7,        // the beacon's life
  GAP: 2,         // s between two reveals
  MAX: 4,         // reveals queued at most (the newest win): a big overnight shop is not a parade
  WORDS: 8,
});

// What to reveal for a buy: { id, level, at, line } or null. A tier whose first tier already has its own just-bought
// tip (settings.js BOUGHT_HINT: the washer, the kitchen, the cart, the tube, the gutters, the bays) keeps the beacon and
// drops the line, so the crew never reads two lines about one thing.
export function revealFor(id, level, w = {}) {
  const s = VIS[id]?.tiers?.[level];
  if (!s?.at) return null;
  const at = s.at(w);
  if (!at) return null;
  const line = BOUGHT_HINT[id] && level === 1 ? null : s.line ?? null;
  return { id, level, at, line };
}

// The queue: push() on a buy, step() every frame. step returns a buy to reveal now (the caller resolves it with
// revealFor at that moment, so the map it lands on is the current one), or null.
export function createRevealQueue() {
  let q = [], shiftT = 0, wait = 0, wasShift = false;
  return {
    push(id, level, phase) {
      q = q.filter(e => e.id !== id);                 // two tiers of one row overnight: the newest says it
      q.push({ id, level });
      if (q.length > REVEAL.MAX) q = q.slice(-REVEAL.MAX);
      if (phase === 'shift' && wait < REVEAL.AFTER_BUY) wait = REVEAL.AFTER_BUY;
    },
    // held: a story card or the reveal / flyover camera has the screen (fb4-qa): the queue and its wait stand still.
    step(dt, phase, held = false) {
      if (phase !== 'shift') { wasShift = false; return null; }
      if (held) return null;
      if (!wasShift) { wasShift = true; shiftT = 0; wait = Math.max(wait, REVEAL.START); }
      shiftT += dt;
      if (wait > 0) { wait -= dt; return null; }
      const e = q.shift();
      if (!e) return null;
      wait = REVEAL.SECS + REVEAL.GAP;
      return e;
    },
    get size() { return q.length; },
  };
}

// Exported for the shop's description check (test): a row's look at a tier, or null.
export const visOf = (id, tier) => VIS[id]?.tiers?.[tier] ?? null;

// The pressure washer's nozzle in your hands, by the wand row's tier (props.js): colour, radius and length factors.
// Hose red; the fan nozzle yellow and wide; the turbo green and long; the foam cannon a fat white bell.
export const NOZZLE = Object.freeze([
  { c: 0xd23a2a, r: 1, l: 1 },
  { c: 0xf2c230, r: 1.5, l: 1.4 },
  { c: 0x37d67a, r: 1.2, l: 3 },
  { c: 0xf4f4f4, r: 2.3, l: 2.4 },
]);
