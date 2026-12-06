// fb4-spray: what needs spraying, in one list, so the crew can see it (owner: "anything we need to spray, we should be
// notified about it, or highlighted"). Pure: no THREE, no DOM. The view is web/js/views/spraymarks.js; the tests are
// test/dirtrules.test.mjs.
//
// The sprayable things, and the line where each one is "dirty enough to mark" (on) and "clean again" (off). Between the
// two a marked thing stays marked, so a half-sprayed mat keeps its marker until it is Spotless (the server's 0.05 snap):
//   fixtures (the road sign, the ball return, each built mat): marked once the Board's pip turns amber (PIP.GREEN, Gary's
//     pass mark), cleared at Spotless.
//   carts: marked at CART_ON mud (the autopilot rinses there too), cleared at Spotless.
//   the weird things (washrules.js WEIRD): filthy every morning, cleared at DIRT_DONE.
//   County hazard balls: a dry one is "spray it" (the drop), a sprayed (wet) one is "bag it" (the arrow), until bagged.
//   your own boots: grime BOOTS_ON or more counts on your HUD line (they have no place on the map: look down and spray).
// MOW-E's gunk has its own boss bar and is not listed here.
import { PIP } from './bvtext.js';
import { DIRT_DONE } from './washrules.js';

export const DIRT = {
  FIX_ON: PIP.GREEN,   // a fixture's mud over this: its pip is amber, mark it
  CART_ON: 0.5,        // a cart's mud over this
  OFF: 0.05,           // Spotless (server/crew.mjs snaps mud at or under this to 0)
  BOOTS_ON: 2,         // grime layers (0..3): "filthy" boots (washrules BOOT_LINES)
  MAX: 40,             // markers at most (the pools' size)
  EVERY: 0.2,          // s between two rebuilds of the list (5 Hz; the markers never move except a cart's)
  NOTE_GAP: 30,        // s between two "newly dirty" feed lines (mats cross the line all shift: no nagging)
  HAZ_GAP: 45,         // s between two hazard lines (they come in bursts at the County)
  QUIET: 8,            // s after the shift starts (or the venue changes) with no lines: the morning's mud is not news
};

// Kinds, in the order of the markers' look: 0 the spray drop (cyan), 1 the bag arrow (yellow).
export const KIND = { FIX: 'fix', CART: 'cart', WEIRD: 'weird', HAZ: 'haz', WET: 'wet' };
export const iconOf = kind => (kind === KIND.WET ? 1 : 0);
export const ICON_HEX = [0x3fd8ff, 0xffd23f];

// Is it dirty enough to mark? `was`: it was marked a moment ago (hysteresis).
export const markOn = (was, level, on, off = DIRT.OFF) => (was ? level > off : level > on);

// The heights the drop floats at over each fixture (m): the sign's board, the return's hopper, a mat.
const FIX_Y = { sign: 3.8, stand: 2.8 }, MAT_Y = 1.5;
const FIX_R = 1.2;   // the ground ring's radius under a fixture (the mats are 1.1 m apart from their neighbours' rings)

// Builds the marker list into `out` (an array of reusable slot objects, grown up to DIRT.MAX) and returns how many.
//   src: { fixtures: { id: mud }, built(id) -> bool, fixturePos: { id: { x, z, r } }, carts: [{ mud, x, z }],
//          weird: [{ id, x, y, z, r, dirt }], balls: iterable of { id, x, z, rest, kind }, county: bool }
//   prev: a Set of the keys marked last time (hysteresis); it is NOT changed here.
// A slot: { key, kind, x, y, z, r, cart (index or -1) }. Keys: the fixture's id, 'cart0'.., the weird thing's id, the
// hazard ball's id (numbers: they never collide with the string keys).
export const CART_KEYS = Object.freeze(Array.from({ length: 8 }, (_, i) => 'cart' + i));
export function collectDirty(src, prev, out) {
  let n = 0;
  const slot = () => {
    if (n >= DIRT.MAX) return null;
    let s = out[n]; if (!s) { s = { key: null, kind: null, x: 0, y: 0, z: 0, r: 1, cart: -1 }; out[n] = s; }
    n++; s.cart = -1; return s;
  };
  const fx = src.fixtures ?? {};
  for (const id in fx) {
    const p = src.fixturePos?.[id];
    if (!p || (src.built && !src.built(id)) || !markOn(prev?.has(id), fx[id] ?? 0, DIRT.FIX_ON)) continue;
    const s = slot(); if (!s) return n;
    s.key = id; s.kind = KIND.FIX; s.x = p.x; s.z = p.z; s.y = FIX_Y[id] ?? MAT_Y; s.r = id.startsWith('mat') ? FIX_R : Math.min(2, p.r ?? FIX_R);
  }
  const carts = src.carts ?? [];
  for (let i = 0; i < carts.length && i < CART_KEYS.length; i++) {
    const c = carts[i], key = CART_KEYS[i];
    if (!c || !Number.isFinite(c.x) || !markOn(prev?.has(key), c.mud ?? 0, DIRT.CART_ON)) continue;
    const s = slot(); if (!s) return n;
    s.key = key; s.kind = KIND.CART; s.x = c.x; s.z = c.z; s.y = 2.6; s.r = 1.9; s.cart = i;
  }
  for (const w of src.weird ?? []) {
    if (!markOn(prev?.has(w.id), w.dirt ?? 0, DIRT_DONE, DIRT_DONE)) continue;
    const s = slot(); if (!s) return n;
    s.key = w.id; s.kind = KIND.WEIRD; s.x = w.x; s.z = w.z; s.y = Math.max(1.6, (w.y ?? 1) * 2 + 1); s.r = Math.min(2.2, (w.r ?? 1) + 0.4);
  }
  if (src.county && src.balls) for (const b of src.balls) {
    if (!b?.rest || (b.kind !== 'hazard' && b.kind !== 'hazwet')) continue;
    const s = slot(); if (!s) return n;
    s.key = b.id; s.kind = b.kind === 'hazwet' ? KIND.WET : KIND.HAZ; s.x = b.x; s.z = b.z; s.y = 0.9; s.r = 0.6;
  }
  return n;
}

// ---- the words (every one 8 words or fewer, and each says what the code does) ----------------------------------------
// The HUD line: "3 TO SPRAY", "3 TO SPRAY · BOOTS", "BOOTS: LOOK DOWN, SPRAY"; null with nothing to do.
export function countLabel(n, boots = false) {
  if (n > 0) return `${n} TO SPRAY${boots ? ' · BOOTS' : ''}`;
  return boots ? 'BOOTS: LOOK DOWN, SPRAY' : null;
}
// During the County's Inspection Hour the same line is the inspection's: "INSPECTION 0:45 · 3 HAZARDS".
const clock = t => { t = Math.max(0, Math.ceil(Number(t) || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
export const inspectLabel = (t, n) => `INSPECTION ${clock(t)} · ${n | 0} HAZARD${(n | 0) === 1 ? '' : 'S'}`;
// How many hazards (dry or wet) lie in his patch ({ x, z, r }).
export function hazardsIn(patch, balls) {
  if (!patch) return 0;
  let n = 0;
  for (const b of balls ?? []) if (b?.rest && (b.kind === 'hazard' || b.kind === 'hazwet') && Math.hypot(b.x - patch.x, b.z - patch.z) <= patch.r) n++;
  return n;
}

// The feed line when something newly gets dirty (one at a time; several at once: one line for all of them).
export const NOTE = {
  mat: 'A mat got muddy. Spray it.',
  sign: 'The road sign got muddy. Spray it.',
  stand: 'The ball return got muddy. Spray it.',
  cart: 'A cart got muddy. Hose it down.',
  haz: 'Hazard ball landed! Spray it, then bag it.',
  many: n => `${n} new things to spray. Follow the drops.`,
};
export function noteText(kind, key, count = 1) {
  if (count > 1) return NOTE.many(count);
  if (kind === KIND.HAZ) return NOTE.haz;
  if (kind === KIND.CART) return NOTE.cart;
  if (kind === KIND.FIX) return key === 'sign' ? NOTE.sign : key === 'stand' ? NOTE.stand : NOTE.mat;
  return null;   // the weird things are dirty from the morning: never "newly" dirty
}
// The rate limit. gate: { last, lastHaz } (seconds, mutated on a yes). Returns true when a line may go now.
export function noteDue(gate, now, haz) {
  if (now - (gate.last ?? -Infinity) < DIRT.NOTE_GAP) return false;
  if (haz && now - (gate.lastHaz ?? -Infinity) < DIRT.HAZ_GAP) return false;
  gate.last = now; if (haz) gate.lastHaz = now;
  return true;
}
