// The Rat Shack: the inside of the Rat Cabin, a crew clubhouse. This file is the shared contract (pure: no THREE, no DOM,
// no sim.js import). The server module (server/venues/shack.mjs) validates with it; the view (views/shack.js) and the
// lazily loaded stage (shack/stage.js) draw from it. Tests: test/shack.test.mjs.
//
// Where a Rat inside really is: at the cabin's own spot in the range. The room is the cabin's footprint scaled up ROOM.S
// times about its centre ("bigger on the inside"), so the server's ordinary x and z still say where everyone stands and a
// ball, a cart or MOW-E that reaches the cabin still reaches whoever is in it. Nothing in the range pauses.
import { SHACK, cabinTier } from '../cabin.js';

const CX = (SHACK.x0 + SHACK.x1) / 2, CZ = (SHACK.z0 + SHACK.z1) / 2;
export const ROOM = Object.freeze({
  S: 2.4, cx: CX, cz: CZ, H: 3.0, PAD: 0.3,                       // PAD: a Rat's radius (m, room scale)
  W: +((SHACK.x1 - SHACK.x0) * 2.4).toFixed(3), L: +((SHACK.z1 - SHACK.z0) * 2.4).toFixed(3),   // 7.2 m (x) by 13.92 m (z)
});
// Room coordinates: metres, origin at the middle of the floor. -x is the front wall (the door, facing the plaza), +x the
// back wall (the net), -z the south wall, +z the north wall. The axes are the range's own, so a yaw means the same thing.
export const toRoom = (wx, wz) => ({ x: (wx - CX) * ROOM.S, z: (wz - CZ) * ROOM.S });
export const toWorld = (x, z) => ({ x: CX + x / ROOM.S, z: CZ + z / ROOM.S });
const HW = ROOM.W / 2, HL = ROOM.L / 2;
export const WALL = Object.freeze({ W: -HW, E: HW, S: -HL, N: HL });

// The door: the cabin's own front door, from both sides. Yaw 0 looks down -z; forward is (-sin yaw, -cos yaw).
const DOOR_Z = (SHACK.DOOR.z0 + SHACK.DOOR.z1) / 2;
export const DOOR = Object.freeze({
  z: +((DOOR_Z - CZ) * ROOM.S).toFixed(3), w: 1.1, h: 2.05,       // on the room's west wall
  OUT: Object.freeze({ x: SHACK.x0 - 0.75, z: DOOR_Z, yaw: Math.PI / 2 }),     // on the porch, facing the plaza
  IN: Object.freeze({ ...toWorld(-HW + 0.9, (DOOR_Z - CZ) * ROOM.S), yaw: -Math.PI / 2 }),   // just inside, facing the room
  REACH: 1.7, SERVER_REACH: 3.2, AIM: 0.75,                       // m to the door outside; rad off it you may look
});
export const shackOpen = up => cabinTier(up) >= 1;                // it needs walls
// Outside, in reach of the door and looking at it.
export function eyesOnDoor(p) {
  if (!p) return false;
  const dx = SHACK.x0 - p.x, dz = DOOR_Z - p.z, d = Math.hypot(dx, dz);
  if (d > DOOR.REACH || p.x > SHACK.x0) return false;
  return (-Math.sin(p.yaw ?? 0) * dx - Math.cos(p.yaw ?? 0) * dz) / (d || 1) >= Math.cos(DOOR.AIM);
}
// The cabin's walls are solid to a Rat on foot, and the open doorway is the one way through them.
//   inDoorway  the Rat has walked INTO the opening (not just along the wall past it): that steps them inside.
//   pushOut    a Rat in the walls is moved to the nearest outside face. doorOpen and into (this step was mostly toward
//              the door, not along the wall): leave the doorway alone, so a Rat can walk into it. Shut, or sliding
//              past, the doorway is wall like the rest. In place; true if it moved them.
export const WALL_R = 0.3;        // a Rat's radius against the outside of the walls (m)
export const DOOR_STEP = 0.14;    // how far past the wall's face a Rat must push into the opening to be let in (m)
const inSpan = p => p.z > SHACK.DOOR.z0 && p.z < SHACK.DOOR.z1;
export const inDoorway = p => !!p && inSpan(p) && p.x >= SHACK.x0 - WALL_R + DOOR_STEP && p.x <= SHACK.x0 + 0.6;
export function pushOut(p, doorOpen = false, into = true) {
  const x0 = SHACK.x0 - WALL_R, x1 = SHACK.x1 + WALL_R, z0 = SHACK.z0 - WALL_R, z1 = SHACK.z1 + WALL_R;
  if (!p || p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) return false;
  if (doorOpen && into && inSpan(p) && p.x <= SHACK.x0 + 0.6) return false;
  const l = p.x - x0, r = x1 - p.x, s = p.z - z0, n = z1 - p.z, m = Math.min(l, r, s, n);
  if (m === l) p.x = x0; else if (m === r) p.x = x1; else if (m === s) p.z = z0; else p.z = z1;
  return true;
}
// Inside, walking into the door on the room's west wall steps you out. r: where the Rat tried to go (room metres,
// before the walls held them).
export const atInnerDoor = r => !!r && r.x < -HW + ROOM.PAD - 0.02 && Math.abs(r.z - DOOR.z) < DOOR.w / 2 - 0.12;
export const DOOR_HOLD = 0.18;    // s of walking into the inner door before it lets you out (a brush past does not)
// A step that is mostly toward the cabin's front wall (+x), not along it. dx, dz: this frame's move (m).
export const headingIn = (dx, dz) => dx > 1e-5 && dx > Math.abs(dz);
// In front of the doorway, close enough that a held key would carry a Rat into it.
export const atDoorstep = p => !!p && inSpan(p) && p.x > SHACK.x0 - 1.1;
export const nearInnerDoor = r => !!r && r.x < -HW + 1.7 && Math.abs(r.z - DOOR.z) < DOOR.w / 2 + 0.3;
// A door that has just let a Rat through (or just refused them) stays shut to that Rat until they stop walking at it
// for STILL seconds or step clear of it, so a held key cannot carry them back and forth. l: { on, t }; toward: how far
// this frame's step went toward the door (m; <= 0: not at it); clear: they are away from the door. -> still shut?
export const LATCH_STILL = 0.35;
export function latchStep(l, toward, clear, dt) {
  if (!l.on) return false;
  if (clear) { l.on = false; l.t = 0; return false; }
  l.t = toward > 1e-4 ? 0 : l.t + dt;
  if (l.t >= LATCH_STILL) { l.on = false; l.t = 0; }
  return l.on;
}
export const nearDoor = (p, r = DOOR.SERVER_REACH) => !!p && Math.hypot(DOOR.OUT.x - p.x, DOOR.OUT.z - p.z) <= r;
// The world rectangle a Rat inside is held to (the server and the client clamp to the same one).
const PADW = ROOM.PAD / ROOM.S;
export const BOUNDS = Object.freeze({ x0: SHACK.x0 + PADW, x1: SHACK.x1 - PADW, z0: SHACK.z0 + PADW, z1: SHACK.z1 - PADW });
export const inBounds = (p, slack = 0) => !!p && p.x >= BOUNDS.x0 - slack && p.x <= BOUNDS.x1 + slack && p.z >= BOUNDS.z0 - slack && p.z <= BOUNDS.z1 + slack;
export function clampWorld(p) {
  p.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, p.x)); p.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, p.z));
  return p;
}

// ---------------------------------------------------------------- the catalogue
// Everything is cosmetic, bought once by the crew and shared. Nothing here pays, speeds anything up or protects anyone.
// A slot is either a ladder (each tier needs the one before) or a choice (own several, show one: floor, wall).
// cost: for a solo Rat; a crew pays ×(1 + 0.4 per extra Rat), the shop's own crew scale. cabin: the Rat Cabin tier it
// needs. venue: the venue it needs (endless counts as past them all).
// ORDER IS THE WIRE FORMAT: an item's index is its bit in the snapshot. Only ever append.
export const ITEMS = Object.freeze([
  { id: 'seat1', slot: 'seat', tier: 1, cost: 900, cabin: 1, name: 'Proper chairs', line: 'Four chairs. Two of them match.' },
  { id: 'seat2', slot: 'seat', tier: 2, cost: 18_000, cabin: 3, venue: 1, name: 'Leather club chairs', line: 'They sigh when you sit. So will you.' },
  { id: 'fridge1', slot: 'fridge', tier: 1, cost: 6_500, cabin: 2, name: 'Fancy refrigerator', line: 'Two doors. An ice maker. No ice.' },
  { id: 'tv1', slot: 'tv', tier: 1, cost: 2_400, cabin: 2, name: 'Flat screen', line: 'Every channel is golf. So was the old one.' },
  { id: 'tv2', slot: 'tv', tier: 2, cost: 32_000, cabin: 3, venue: 1, name: 'Comically oversized television', line: 'It did not fit. It is in anyway.' },
  { id: 'toilet1', slot: 'toilet', tier: 1, cost: 50_000, cabin: 4, venue: 2, name: 'Gold-plated toilet', line: 'Regional has asked about the invoice. Twice.' },
  { id: 'arcade1', slot: 'arcade', tier: 1, cost: 7_500, cabin: 2, name: 'Arcade cabinet', line: 'PICKER PANIC. The high score is Gary.' },
  { id: 'neon1', slot: 'neon', tier: 1, cost: 1_800, cabin: 2, name: 'Neon sign', line: 'RAT SHACK, in red. The K buzzes.' },
  { id: 'neon2', slot: 'neon', tier: 2, cost: 9_000, cabin: 3, name: 'More neon', line: 'A flamingo with a golf ball. And OPEN-ISH.' },
  { id: 'plants1', slot: 'plants', tier: 1, cost: 350, cabin: 1, name: 'Plants', line: 'Living ones. The dead fern stays, out of respect.' },
  { id: 'plants2', slot: 'plants', tier: 2, cost: 4_000, cabin: 3, name: 'Indoor jungle', line: 'Palms. Hanging baskets. A humidity.' },
  { id: 'lights1', slot: 'lights', tier: 1, cost: 600, cabin: 1, name: 'Warm lamps', line: 'String lights and shades. The tube retires.' },
  { id: 'lights2', slot: 'lights', tier: 2, cost: 22_000, cabin: 3, venue: 1, name: 'Range ball chandelier', line: 'Three hundred balls. None returned.' },
  { id: 'rope1', slot: 'rope', tier: 1, cost: 15_000, cabin: 3, venue: 1, name: 'Velvet rope and red carpet', line: 'Nobody is on the list. Everybody gets in.' },
  { id: 'tank1', slot: 'tank', tier: 1, cost: 28_000, cabin: 3, venue: 1, name: 'Aquarium', line: "The pond's fish, on loan. They look relieved." },
  { id: 'gold1', slot: 'gold', tier: 1, cost: 120_000, cabin: 4, venue: 3, name: 'Solid gold bucket', line: 'On a pedestal. It holds nothing. Perfect.' },
  { id: 'floor.check', slot: 'floor', cost: 450, cabin: 1, name: 'Checkerboard lino', line: 'Diner floor. Squeaks in the wet.' },
  { id: 'floor.turf', slot: 'floor', cost: 1_500, cabin: 2, name: 'Wall-to-wall turf', line: 'Offcuts from bay 4. Do not mow.' },
  { id: 'floor.wood', slot: 'floor', cost: 3_200, cabin: 2, name: 'Hardwood', line: 'Real planks. Mind the spikes.' },
  { id: 'floor.marble', slot: 'floor', cost: 40_000, cabin: 4, venue: 2, name: 'Marble', line: 'Cold, loud and far too nice.' },
  { id: 'wall.cream', slot: 'wall', cost: 400, cabin: 1, name: 'Muni cream and teal', line: 'The clubhouse colours. One coat.' },
  { id: 'wall.red', slot: 'wall', cost: 1_200, cabin: 2, name: 'Scorecard red', line: 'Bold. Hides ketchup.' },
  { id: 'wall.panel', slot: 'wall', cost: 14_000, cabin: 3, venue: 1, name: 'Mahogany panelling', line: 'Smells like a lawyer.' },
  { id: 'wall.gold', slot: 'wall', cost: 60_000, cabin: 4, venue: 3, name: 'Gold leaf', line: 'Subtle was never the plan.' },
]);
export const ITEM_BY_ID = Object.freeze(Object.fromEntries(ITEMS.map(i => [i.id, i])));
export const CHOICE = Object.freeze({ floor: 'concrete', wall: 'plywood' });   // the choice slots and what they start as (free, always owned)
export const CHOICE_NAME = Object.freeze({ concrete: 'Bare concrete', plywood: 'Bare plywood' });
export const SLOTS = Object.freeze([...new Set(ITEMS.map(i => i.slot))]);
const isChoice = slot => Object.hasOwn(CHOICE, slot);
export const optionId = (slot, key) => `${slot}.${key}`;
export const optionKey = id => id.slice(id.indexOf('.') + 1);
export const optionsOf = slot => [CHOICE[slot], ...ITEMS.filter(i => i.slot === slot).map(i => optionKey(i.id))];

// The crew's state: own (a Set of item ids), pick ({ floor, wall }). cleanOwn drops junk, unknown ids and a ladder tier
// whose lower tier is missing, so a hand-edited save cannot skip a price.
export function cleanOwn(list) {
  const seen = new Set(Array.isArray(list) ? list.filter(id => typeof id === 'string' && Object.hasOwn(ITEM_BY_ID, id)) : []);
  const out = new Set();
  for (const it of ITEMS) {
    if (!seen.has(it.id)) continue;
    if (!isChoice(it.slot) && it.tier > 1 && !out.has(`${it.slot}${it.tier - 1}`)) continue;
    out.add(it.id);
  }
  return out;
}
export function cleanPick(pick, own) {
  const out = {};
  for (const slot of Object.keys(CHOICE)) {
    const k = pick?.[slot];
    out[slot] = typeof k === 'string' && (k === CHOICE[slot] || own.has(optionId(slot, k))) ? k : CHOICE[slot];
  }
  return out;
}
export const levelOf = (own, slot) => ITEMS.reduce((n, i) => (i.slot === slot && i.tier && own.has(i.id) ? Math.max(n, i.tier) : n), 0);
export const nextIn = (own, slot) => ITEMS.find(i => i.slot === slot && i.tier === levelOf(own, slot) + 1) ?? null;
export const crewScale = n => 1 + 0.4 * (Math.max(1, n | 0) - 1);   // sim.js priceScale, restated (no import: sim.js stays out of this file)
export const priceOf = (item, crewSize = 1) => Math.round(item.cost * crewScale(crewSize));
// Why an item cannot be bought, or null when it can. f: { tier (cabin), venue, endless, cash, crewSize }.
export function buyBlock(own, id, f) {
  const it = Object.hasOwn(ITEM_BY_ID, id) ? ITEM_BY_ID[id] : null;
  if (!it) return 'unknown';
  if (own.has(id)) return 'owned';
  if (!isChoice(it.slot) && it.tier !== levelOf(own, it.slot) + 1) return 'order';
  if ((f?.tier ?? 0) < (it.cabin ?? 1)) return 'cabin';
  if (!f?.endless && (f?.venue ?? 0) < (it.venue ?? 0)) return 'venue';
  if (!(priceOf(it, f?.crewSize) <= (f?.cash ?? 0))) return 'cash';
  return null;
}
// The snapshot's ownership bits, and back.
export const ownBits = own => ITEMS.reduce((b, it, i) => (own.has(it.id) ? b | (1 << i) : b), 0) >>> 0;
export const ownFromBits = bits => new Set(ITEMS.filter((_, i) => (bits >>> i) & 1).map(i => i.id));

// ---------------------------------------------------------------- shared switches and one-off sounds
// TOGGLES are crew-wide switches everyone inside sees (the snapshot's `on` bits). PULSES are one-off moments everyone
// inside hears. Both are forgotten at the bell.
export const TOGGLES = Object.freeze(['tv', 'fridge']);
export const PULSES = Object.freeze(['bell', 'vend', 'flush', 'arcade', 'dart', 'putt']);
export const toggleBit = id => 1 << TOGGLES.indexOf(id);
export const isOn = (bits, id) => !!((bits | 0) & toggleBit(id));
export const RATE = Object.freeze({ ACT: 0.15, BOOK: 1 });   // s between a Rat's shack actions, and between book requests

// The two little games keep a best per Rat. A round of darts is three balls; a putting streak is putts holed in a row.
export const GAMES = Object.freeze({ darts: { max: 150 }, putt: { max: 99 } });
export const cleanScore = (game, n) => (Object.hasOwn(GAMES, game) && Number.isInteger(n) && n >= 0 && n <= GAMES[game].max ? n : null);

// ---------------------------------------------------------------- the room's map
// Fixed spots, room metres. The set (shack/set.js) builds at these; the view picks the one you are looking at.
export const AT = Object.freeze({
  WINDOW: { z0: -1.2, z1: 1.68, y0: 0.95, y1: 2.1 },                       // west wall: the cabin's own lit window
  BOARD: { z: -2.5, w: 1.5, h: 1.0, y: 1.55 },                             // west wall: the corporate notice board
  TV: { z: 3.75, y: 1.5 },                                                 // west wall, north of the window
  TABLE: { x: -0.55, z: 3.75 },
  STALL: { x1: -2.0, z0: 5.35, doorX0: -3.25, doorX1: -2.4 },              // the bathroom: the north-west corner
  TOILET: { x: -2.8, z: 6.45 },
  COUNTER: { x0: -1.85, x1: 0.35, d: 0.6 },                                // north wall
  BELL: { x: -0.2, z: HL - 0.3 },
  FRIDGE: { x: 0.95, z: HL - 0.42 },
  VEND: { x: 2.15, z: HL - 0.42 },
  HOLE: { z: HL - 0.75, y: 0.09 },                                         // east wall baseboard, by the north corner
  LOCKERS: { z0: 0.6, n: 6, w: 0.65, d: 0.5 },                             // east wall
  BENCH: { x: 2.35, z: 2.55, len: 2.6 },
  CABINET: { z0: -3.0, z1: -0.2, d: 0.45, h: 2.3 },                        // east wall: the trophy cabinet
  WORK: { z0: -5.35, z1: -3.4, d: 0.7 },                                   // east wall: the workbench
  DARTS: { x: -1.6, y: 1.62, r: 0.42, oche: -4.55 },                       // south wall
  PHOTOS: { x0: 0.25, x1: 3.3, y: 1.75 },                                  // south wall
  GREEN: { x0: -0.45, x1: 3.3, z0: -HL + 0.2, z1: -HL + 1.05, tee: 0.0, cup: 2.85 },
  ARCADE: { x: -2.95, z: -6.2, ry: Math.PI / 4 },
  ROPE: { x0: -HW + 0.2, x1: -0.6, sign: { x: -1.9, z: DOOR.z + 1.15 } },                                       // the carpet in from the door
  TANK: { x: 0.9, z: -1.55, len: 2.0, d: 0.55 },
  GOLD: { x: 0.9, z: -3.75 },
  LAMPS: [{ x: 0, z: -4.4 }, { x: 0, z: 0 }, { x: 0, z: 4.2 }],
  PLANTS: [{ x: -3.2, z: 2.05 }, { x: 3.2, z: 0.2 }, { x: 2.95, z: 5.25 }],
});
export const lockerZ = i => AT.LOCKERS.z0 + (i + 0.5) * AT.LOCKERS.w;
export const SEATS = Object.freeze([   // { x, z, yaw (the way you face), y (eye drop) }
  { x: AT.TABLE.x - 0.95, z: AT.TABLE.z, yaw: -Math.PI / 2 }, { x: AT.TABLE.x + 0.95, z: AT.TABLE.z, yaw: Math.PI / 2 },
  { x: AT.TABLE.x, z: AT.TABLE.z - 0.95, yaw: Math.PI }, { x: AT.TABLE.x, z: AT.TABLE.z + 0.95, yaw: 0 },
  { x: AT.BENCH.x, z: AT.BENCH.z - 0.7, yaw: Math.PI / 2 }, { x: AT.BENCH.x, z: AT.BENCH.z + 0.7, yaw: Math.PI / 2 },
]);
export const SEAT_DROP = 0.55;   // m the eye comes down when you sit

// What you cannot walk through: [x0, z0, x1, z1] rectangles, for this look ({ own }).
export function solidsOf(own) {
  const E = HW, N = HL, L = AT.LOCKERS, C = AT.CABINET, Wk = AT.WORK, St = AT.STALL;
  const out = [
    [AT.TABLE.x - 0.5, AT.TABLE.z - 0.5, AT.TABLE.x + 0.5, AT.TABLE.z + 0.5],
    [St.x1 - 0.06, St.z0, St.x1 + 0.06, N], [-HW, St.z0 - 0.06, St.doorX0, St.z0 + 0.06], [St.doorX1, St.z0 - 0.06, St.x1, St.z0 + 0.06],
    [AT.COUNTER.x0, N - AT.COUNTER.d, AT.COUNTER.x1, N],
    [AT.FRIDGE.x - 0.5, N - 0.85, AT.FRIDGE.x + 0.5, N], [AT.VEND.x - 0.55, N - 0.85, AT.VEND.x + 0.55, N],
    [E - L.d, L.z0, E, L.z0 + L.n * L.w], [AT.BENCH.x - 0.2, AT.BENCH.z - AT.BENCH.len / 2, AT.BENCH.x + 0.2, AT.BENCH.z + AT.BENCH.len / 2],
    [E - C.d, C.z0, E, C.z1], [E - Wk.d, Wk.z0, E, Wk.z1],
    [AT.TOILET.x - 0.28, AT.TOILET.z - 0.3, AT.TOILET.x + 0.28, N],
  ];
  if (own.has('arcade1')) out.push([AT.ARCADE.x - 0.5, AT.ARCADE.z - 0.5, AT.ARCADE.x + 0.5, AT.ARCADE.z + 0.5]);
  if (own.has('tank1')) out.push([AT.TANK.x - AT.TANK.len / 2, AT.TANK.z - AT.TANK.d / 2, AT.TANK.x + AT.TANK.len / 2, AT.TANK.z + AT.TANK.d / 2]);
  if (own.has('gold1')) out.push([AT.GOLD.x - 0.3, AT.GOLD.z - 0.3, AT.GOLD.x + 0.3, AT.GOLD.z + 0.3]);
  return out;
}
// Hold a point (room metres) inside the walls and out of the furniture. In place; returns it.
export function clampRoom(p, solids, r = ROOM.PAD) {
  p.x = Math.max(-HW + r, Math.min(HW - r, p.x)); p.z = Math.max(-HL + r, Math.min(HL - r, p.z));
  for (const [x0, z0, x1, z1] of solids) {
    if (p.x <= x0 - r || p.x >= x1 + r || p.z <= z0 - r || p.z >= z1 + r) continue;
    const l = p.x - (x0 - r), rr = (x1 + r) - p.x, d = p.z - (z0 - r), u = (z1 + r) - p.z, m = Math.min(l, rr, d, u);
    if (m === l) p.x = x0 - r; else if (m === rr) p.x = x1 + r; else if (m === d) p.z = z0 - r; else p.z = z1 + r;
  }
  return p;
}

// Everything you can walk up to: { id, kind, x, z, r (reach), slot? (what the Use button buys here), n? (which one) }.
// x, z is the thing itself (you look AT it); the view takes the nearest one in reach that you are facing.
export function spotsOf(own) {
  const E = HW, s = [];
  const add = (id, kind, x, z, r = 1.6, extra = {}) => s.push({ id, kind, x, z, r, ...extra });
  add('door', 'door', -HW, DOOR.z, 1.5);
  add('board', 'board', -HW, AT.BOARD.z, 1.9);
  add('tv', 'tv', -HW, AT.TV.z, 2.6, { slot: 'tv' });
  SEATS.forEach((c, i) => add(`seat${i}`, 'seat', c.x, c.z, 1.0, { n: i, ...(i < 4 ? { slot: 'seat' } : {}) }));
  add('sign', 'sign', AT.STALL.x1, (AT.STALL.z0 + HL) / 2 - 0.25, 1.4);
  add('toilet', 'toilet', AT.TOILET.x, AT.TOILET.z, 1.5, { slot: 'toilet' });
  add('bell', 'bell', AT.BELL.x, AT.BELL.z, 1.4);
  add('fridge', 'fridge', AT.FRIDGE.x, AT.FRIDGE.z, 1.6, { slot: 'fridge' });
  add('vend', 'vend', AT.VEND.x, AT.VEND.z, 1.6);
  for (let i = 0; i < AT.LOCKERS.n; i++) add(`locker${i}`, 'locker', E - 0.25, lockerZ(i), 1.5, { n: i });
  add('cabinet', 'cabinet', E - 0.2, (AT.CABINET.z0 + AT.CABINET.z1) / 2, 2.1);
  add('floors', 'swatch', E - 0.3, AT.WORK.z0 + 0.5, 1.5, { slot: 'floor' });
  add('walls', 'swatch', E - 0.3, AT.WORK.z1 - 0.5, 1.5, { slot: 'wall' });
  add('darts', 'darts', AT.DARTS.x, -HL, 3.0);
  add('photos', 'photos', (AT.PHOTOS.x0 + AT.PHOTOS.x1) / 2 + 0.5, -HL, 2.4);
  add('putt', 'putt', AT.GREEN.tee, AT.GREEN.z0 + 0.4, 1.3);
  add('arcade', own.has('arcade1') ? 'arcade' : 'site', AT.ARCADE.x, AT.ARCADE.z, 1.7, { slot: 'arcade' });
  if (levelOf(own, 'neon') < 2) add('neon', 'wire', -HW, AT.WINDOW.z1 + 0.35, 1.3, { slot: 'neon' });   // a wire in the wall: nothing to do but buy
  add('plant', 'plant', AT.PLANTS[0].x, AT.PLANTS[0].z, 1.2, { slot: 'plants' });
  if (levelOf(own, 'lights') < 2) add('lamp', 'switch', -HW, DOOR.z + 1.0, 1.2, { slot: 'lights' });
  if (!own.has('rope1')) add('rope', 'site', AT.ROPE.sign.x, AT.ROPE.sign.z, 1.2, { slot: 'rope' });
  add('tank', own.has('tank1') ? 'tank' : 'site', AT.TANK.x, AT.TANK.z, 1.5, { slot: 'tank' });
  add('gold', own.has('gold1') ? 'gold' : 'site', AT.GOLD.x, AT.GOLD.z, 1.3, { slot: 'gold' });
  return s;
}
// The spot a Rat at pose (room x, z, yaw) is using: in reach, in front (within `aim` rad), the best-aimed one wins.
export function focusOf(pose, spots, aim = 0.95) {
  let best = null, score = -Infinity;
  const fx = -Math.sin(pose.yaw ?? 0), fz = -Math.cos(pose.yaw ?? 0);
  for (const sp of spots) {
    const dx = sp.x - pose.x, dz = sp.z - pose.z, d = Math.hypot(dx, dz);
    if (d > sp.r) continue;
    const dot = d < 0.05 ? 1 : (fx * dx + fz * dz) / d;
    if (dot < Math.cos(aim)) continue;
    const sc = dot * 2 - d / sp.r;
    if (sc > score) { score = sc; best = sp; }
  }
  return best;
}

// The look the set is built from, and the key it is rebuilt on. s: the snapshot; mine: s.mods.shack.
export function lookOf(s, mine, low = false) {
  const own = ownFromBits(mine?.o ?? 0);
  return { own, pick: cleanPick({ floor: mine?.f, wall: mine?.w }, own), tier: cabinTier(s?.up), low: !!low };
}
export const lookKey = L => `${ownBits(L.own)}|${L.pick.floor}|${L.pick.wall}|${L.tier}|${L.low ? 'L' : 'H'}`;
