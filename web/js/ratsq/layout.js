// Range Rat² (the mice under the Rat Cabin): every number two modules must agree on. Pure: no THREE, no DOM
// (test/ratsq.test.mjs). The view is views/ratsq.js; the miniature itself (stage.js and friends) is fetched on first use.
//
// Two coordinate frames:
//   the range   metres, the game's own frame. Only HOLE lives there: the mouse hole in the cabin's north wall.
//   the mini    centimetres, its own scene. +x is screen right, the camera sits on +z and looks toward -z, y is up.
//               A mouse stands about 6.5 tall. A real golf ball is 4.27 across, so it comes up to a mouse's chest.
import { SHACK, cabinTier } from '../cabin.js';

// ---------------------------------------------------------------- the way in (range frame, metres)
// Low in the floor slab under the north wall (the slab stands 0.1 m proud of the planks), near the back corner: nobody
// has a reason to walk there. The clues start at the hat stand.
export const HOLE = { x: 62.55, z: SHACK.z1 + 0.1, y: 0.1, W: 0.15, H: 0.17, R: 2.1, AIM: 0.42, NEAR: 14 };   // R: reach (m), AIM: how far off the hole you may look (rad), NEAR: fetch the miniature inside this
export const holeOpen = up => cabinTier(up) >= 1;   // the hole is in the plank wall, so it needs walls
// True when a Rat at p (x, z, with yaw and pitch as main.js keeps them: yaw 0 looks down -z) is in reach and looking at the hole.
export function eyesOnHole(p, eyeY = 1.6) {
  if (!p) return false;
  const dx = HOLE.x - p.x, dz = HOLE.z - p.z, flat = Math.hypot(dx, dz);
  if (flat > HOLE.R) return false;
  const dy = HOLE.y - eyeY, len = Math.hypot(flat, dy) || 1;
  const cp = Math.cos(p.pitch ?? 0), fx = -Math.sin(p.yaw ?? 0) * cp, fy = Math.sin(p.pitch ?? 0), fz = -Math.cos(p.yaw ?? 0) * cp;
  return (fx * dx + fy * dy + fz * dz) / len >= Math.cos(HOLE.AIM);
}
export const nearHole = (p, r = HOLE.NEAR) => !!p && Math.hypot(HOLE.x - p.x, HOLE.z - p.z) <= r;
export const PROMPTS = { peek: 'peek in the mouse hole', closer: 'closer', wider: 'step back', leave: 'stand up' };

// ---------------------------------------------------------------- the miniature's map (cm)
// The service line runs along the back (clubhouse left, ball return centre, bays right), like the Pocket Muni concept.
// The golfers hit TOWARD the camera, so the peas land in the foreground. The felt is the fairway.
export const MINI = {
  FELT: { x0: -42, x1: 42, z0: -30, z1: 52 },            // the green felt strip, striped along z
  BOUNDS: { x0: -60, x1: 60, z0: -56, z1: 58 },          // nobody walks past this
  BAYS: [{ x: 14, z: -35 }, { x: 26, z: -35 }, { x: 38, z: -35 }],   // a golfer stands here, facing +z; the tee is 3 in front
  TEE_DZ: 3,
  RETURN: { x: -4, z: -40 },                             // the thimble hopper under the golf ball on its striped straw
  BANK: { x: -17, z: -44 },                              // the mint-tin cheese vault, fed by the straw pipe from the return
  CLUB: { x: -38, z: -50, w: 20, d: 12, h: 16 },         // the tea-box clubhouse, its front faces +z
  BOARD: { x: 9, z: -52 },                               // the pocket-calculator scoreboard
  RULES: { x: -24, z: -33 },                             // the corporate rules, on a sticky note
  EOTM: { x: -30, z: -43.5 },                            // employee of the month, on the clubhouse wall
  NAP: { x: -27, z: -27 },                               // the slacker's sugar cube
  POND: { x: -22, z: 20, r: 6.5 },                       // a jam-jar lid of water
  GREENS: [{ x: 8, z: 4, r: 4.2 }, { x: -6, z: 32, r: 5 }, { x: 27, z: 24, r: 3.6 }],   // coat buttons with toothpick flags
  CABIN: { x: -52, z: 30, w: 9, d: 6, h: 6 },            // the matchbox Rat Cabin; its even smaller hole faces +x
  HOLE3: { x: -46.5, z: 31 },                            // where a mouse crouches to look into it
  SCOPE: { x: 51, z: 36 },                               // the telescope on its cork, aimed up at a knot hole
  DOCK: { x: 53, z: -10 },                               // MOW-E's dock
  GATE: { x: -64, z: -20 },                              // Gary drives in from here...
  INSPECT: { x: -10, z: -24 },                           // ...and parks here with his clipboard
  CART_PARK: { x: 5, z: -27 },
  CART_LOOP: [[5, -22], [30, -6], [34, 30], [10, 44], [-12, 42], [-36, 34], [-37, 6], [-30, -18], [-8, -24]],   // round the felt, clear of the pond
  WASH: { x: 47, z: -31 },                               // the muddy bay sign the washer keeps cleaning
  STUCK: { x: -30, z: 13 },                              // where the cart bogs down (the pond's rim)
  BALL_R: 0.42, GOLF_R: 2.135, MOUSE_H: 6.5,
};

// The Pocket Muni palette (the concept art's saturated toy colours). Hex numbers.
export const PAL = {
  felt: 0x4fb43a, feltDark: 0x3f9c30, dirt: 0x7a5a3c, dirtDark: 0x5b4029, wall: 0x6f6257, wood: 0xb98a55, woodDark: 0x7a5636,
  red: 0xe2422e, redDark: 0xb3301f, cream: 0xf6ecd2, white: 0xfaf7ee, yellow: 0xf6c231, orange: 0xf08a24, teal: 0x2fa58c, green: 0x2f8f4e,
  blue: 0x3b8fe0, sky: 0x6cc4f0, pink: 0xf29bb5, tin: 0xb9c2c8, steel: 0x8d979e, black: 0x23201e, cheese: 0xf7c331, pea: 0x8ed04a,
  glow: 0xffd98a, bulbs: [0xffe9a8, 0xffb36b, 0xfff4d6, 0xff8f6b, 0x9fe0ff],
  fur: [0xb9b2a8, 0x8a6f58, 0xe9dfcf, 0x5d5754, 0xd9a066, 0xf3f0ea, 0x9a8f86, 0xc98f6a],   // grey, brown, cream, charcoal, ginger, white...
};

// ---------------------------------------------------------------- the cast
// One row per mouse. `staff` mice wear the crew's colours (lookOf, below); golfers are customers and dress themselves.
// show.js gives each role its routine; a bit borrows mice by role and hands them back.
export const ROLES = [
  { id: 'picker', staff: true, home: [20, 20] },     // walks the felt with a thimble, tips it into the return
  { id: 'driver', staff: true, home: [5, -27] },     // drives the matchbox cart round CART_LOOP
  { id: 'washer', staff: true, home: [47, -27] },    // sprays the muddy sign at WASH
  { id: 'banker', staff: true, home: [-13, -40] },   // counts cheese at the vault, clipboard in hand
  { id: 'slacker', staff: true, home: [-27, -27] },  // asleep on a sugar cube until Gary shows up
  { id: 'rookie', staff: true, home: [0, 10] },      // new, easily distracted, usually carrying the wrong thing
  { id: 'golferA', staff: false, home: [14, -35] },
  { id: 'golferB', staff: false, home: [38, -35] },
];
export const GARY = ROLES.length;      // one more mouse slot: a larger rat in a tie, off stage until his bit
export const MICE = ROLES.length + 1;

// The scripted bits. `gap`: seconds of ordinary work after it before the next one may start.
export const BITS = [
  { id: 'bigball', gap: 8 },   // a mouse staggers under a real golf ball
  { id: 'cheese', gap: 8 },    // two mice argue over a wedge; a third walks off with it
  { id: 'gary', gap: 10 },     // the inspection: the slacker pretends to work
  { id: 'bonk', gap: 7 },      // a pea floors a mouse: stars
  { id: 'mowe', gap: 12 },     // MOW-E goes rogue; pressure washers
  { id: 'stuck', gap: 8 },     // the cart bogs down; three mice push
  { id: 'stare', gap: 6 },     // one mouse notices you
  { id: 'scope', gap: 6 },     // the telescope, and what it sees upstairs
  { id: 'hole3', gap: 8 },     // the even smaller mouse hole
  { id: 'heist', gap: 8 },     // a cheese payment goes missing
  { id: 'yawn', gap: 8 },      // it is catching: one yawn goes round the whole staff
];
export const BIT_IDS = BITS.map(b => b.id);
export const BIT_FIRST = 5;            // s of calm before the first bit of a visit
// A shuffled deck of bit ids: every bit plays once before any repeats, and a reshuffle never opens with the bit that
// just closed the last one. rng: () => [0, 1).
export function createDeck(ids = BIT_IDS, rng = Math.random) {
  let pile = [], last = null;
  const shuffle = () => {
    pile = ids.slice();
    for (let i = pile.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pile[i], pile[j]] = [pile[j], pile[i]]; }
    if (pile.length > 1 && pile[pile.length - 1] === last) [pile[0], pile[pile.length - 1]] = [pile[pile.length - 1], pile[0]];
  };
  return { next() { if (!pile.length) shuffle(); return (last = pile.pop()); }, get left() { return pile.length; } };
}

// ---------------------------------------------------------------- what the mice copy from upstairs (cosmetic only)
const hex = s => (typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s) ? parseInt(s.slice(1), 16) : null);
export const CHEESE_PER_DOLLAR = 0.01;   // the mice bank a crumb for every hundred dollars upstairs
// crew: the server snapshot (read only). Returns plain data the miniature can paint from; nothing here is ever sent back.
export function lookOf(crew, { venueName = '', low = false, calm = false } = {}) {
  const players = (crew?.players ?? []).filter(p => !p.helper).slice(0, 6);
  const up = crew?.up ?? {};
  const staff = players.map(p => ({ name: String(p.name ?? 'Rat').slice(0, 12), shirt: hex(p.color) ?? PAL.orange }));
  if (!staff.length) staff.push({ name: 'Rat', shirt: PAL.orange });
  const day = Math.max(1, crew?.day | 0), top = players.length ? players[day % players.length] : null;   // the board is rehung every morning
  return {
    crew: (typeof crew?.title === 'string' && crew.title.trim() ? crew.title.trim() : 'The Night Shift').slice(0, 34),
    day, venue: venueName || 'Muni Range',
    cheese: Math.max(0, Math.floor((crew?.cash ?? 0) * CHEESE_PER_DOLLAR)),
    staff, star: (top?.name ?? staff[0].name).slice(0, 12),
    hat: (up.hat ?? 0) > 0, armour: (up.suit ?? 0) > 0 ? 2 : (up.mattress ?? 0) > 0 ? 1 : 0,
    cabin: cabinTier(up), bunting: (up.spruce ?? 0) >= 2, flowers: (up.spruce ?? 0) >= 3,
    returns: up.returns ?? 0, carts: Math.max(1, (crew?.carts?.length ?? 1) | 0), mowe: !!crew?.mower || (crew?.venue ?? 0) >= 1,
    low: !!low, calm: !!calm,
  };
}
// The staff mouse in role slot i wears player (i mod crew size)'s shirt.
export const shirtFor = (look, i) => look.staff[i % look.staff.length].shirt;
// The miniature's signs are repainted only when this changes.
export const lookKey = L => [L.crew, L.day, L.venue, L.star, L.cabin, +L.bunting, +L.flowers, +L.hat, L.armour, L.staff.map(s => s.shirt).join('.'), +L.low, +L.calm].join('|');

// ---------------------------------------------------------------- the camera (mini frame)
// You look from the mouse hole's side. The left stick slides the focus over the range, the look stick orbits a little,
// and Use steps through three distances. Everything eases; `calm` (Reduce Motion) snaps instead.
export const CAM = {
  FOV: 36, NEAR: 2, FAR: 700,
  HOME: { fx: 0, fz: -6, yaw: 0, pitch: 0.46 },
  DIST: [150, 88, 44],                       // wide, mid, close
  YAW: [-0.7, 0.7], PITCH: [0.2, 0.95],
  FOCUS: { x0: -52, x1: 52, z0: -50, z1: 44 }, FOCUS_Y: 5,
  PAN: 55, ORBIT: 1.4, EASE: 5,              // cm/s at full stick (scaled by distance), rad/s, 1/s
  TUNNEL: { x: 0, y: 9, z: 205, secs: 1.1 }, // the glide in starts here, inside the wall
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const newCam = () => ({ ...CAM.HOME, zoom: 0, dist: CAM.DIST[0], glide: 0 });
export const zoomStep = c => { c.zoom = (c.zoom + 1) % CAM.DIST.length; return c.zoom; };
// input: { panX, panZ (-1..1), yaw, pitch (rad to add this frame) }. Mutates and returns c.
export function stepCam(c, input, dt, calm = false) {
  const k = c.dist / CAM.DIST[0], cy = Math.cos(c.yaw), sy = Math.sin(c.yaw);
  const px = (input?.panX ?? 0) * CAM.PAN * k * dt, pz = (input?.panZ ?? 0) * CAM.PAN * k * dt;
  c.fx = clamp(c.fx + px * cy + pz * sy, CAM.FOCUS.x0, CAM.FOCUS.x1);
  c.fz = clamp(c.fz - px * sy + pz * cy, CAM.FOCUS.z0, CAM.FOCUS.z1);
  c.yaw = clamp(c.yaw + (input?.yaw ?? 0), CAM.YAW[0], CAM.YAW[1]);
  c.pitch = clamp(c.pitch + (input?.pitch ?? 0), CAM.PITCH[0], CAM.PITCH[1]);
  const goal = CAM.DIST[c.zoom];
  c.dist = calm ? goal : c.dist + (goal - c.dist) * (1 - Math.exp(-dt * CAM.EASE));
  c.glide = calm ? 1 : Math.min(1, c.glide + dt / CAM.TUNNEL.secs);
  return c;
}
// Where the eye is for a camera state: out[0..2] = position, out[3..5] = look-at. No allocation.
export function camPose(c, out) {
  const cp = Math.cos(c.pitch), ex = c.fx + Math.sin(c.yaw) * cp * c.dist, ey = CAM.FOCUS_Y + Math.sin(c.pitch) * c.dist, ez = c.fz + Math.cos(c.yaw) * cp * c.dist;
  const g = c.glide >= 1 ? 1 : 1 - Math.pow(1 - c.glide, 3), T = CAM.TUNNEL;
  out[0] = T.x + (ex - T.x) * g; out[1] = T.y + (ey - T.y) * g; out[2] = T.z + (ez - T.z) * g;
  out[3] = c.fx; out[4] = CAM.FOCUS_Y; out[5] = c.fz;
  return out;
}
