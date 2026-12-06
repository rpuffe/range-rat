// fb4 story: the arrival flyover. On a venue's first morning (the Muni: day 1) its arrival briefing (story.js
// 'arrive:N', 2–4 cards) plays over a short letterboxed camera flight past what's new there. Each card is one leg of
// a fixed path of camera keys (FLY_KEYS[venue]: cards + 1 of them, Catmull-Rom through them), so the camera is over
// the thing its card names; Ⓐ moves on to the next card and the camera glides on, any other button skips the lot.
// It is the main camera, moved after main.js placed it (the deck-cam pattern: the next frame puts it back), blended
// in and out over IN / OUT s. No meshes, no lights, nothing per frame once it's over (flyview.js holds no state then).
// The server holds the shift clock until every Rat's briefing is over (story.js ARRIVE), so nobody loses time to it.
// Pure: no THREE, no DOM (test/flyover.test.mjs). web/js/flyview.js is the client adapter, round2.js owns it.
import { STORY } from './story.js';

export const FLY = Object.freeze({
  IN: 1.0,                 // s: the player's view → the flight
  OUT: 0.8,                // s: the flight → the player's view, after the briefing's last card (or a skip)
  EASE: 2.5,               // 1/s: how fast the camera catches up with its card (a press glides, it never cuts)
  CARD_SECS: STORY.CARD_SECS,
  BARS: 0.08,              // the letterbox, as the Deck Cam's
});
export const FLY_LABEL = Object.freeze({ pad: 'FLYOVER · any button skips', kb: 'FLYOVER · any key skips' });

const K = (px, py, pz, lx, ly, lz) => Object.freeze({ p: Object.freeze([px, py, pz]), l: Object.freeze([lx, ly, lz]) });
// Per venue: key i → key i + 1 is card i's leg. p: the camera; l: where it looks. World metres (map.js, sim.js).
export const FLY_KEYS = Object.freeze({
  // the Muni: the bays and the field (the customers' balls), then the ball return (SIM.STAND 27, 1.8)
  0: Object.freeze([K(0, 14, 22, 0, 0, -40), K(-6, 26, -55, 6, 0, -120), K(36, 8, -12, 27, 1.2, 2)]),
  // the Club: the kitchen (FRIES.SHED 42, 6), the Board (its FED chip), the pond (POND -12, -78)
  1: Object.freeze([K(30, 9, -12, 42, 2.5, 6), K(48, 5, -3, 42, 2.5, 6), K(19, 5.5, 6, 26, 5.2, 7.2), K(-4, 14, -60, -12, 0, -78)]),
  // Tiered: Bowl A from above, Bowl B (26, -76) close, the crew bay (23, -2) looking out at it, the Upper Deck (z 2.4)
  2: Object.freeze([K(0, 24, -15, -4, 0, -48), K(14, 16, -55, 26, 0, -76), K(20, 8, -66, 26, 0, -76), K(23, 3.5, 5, 26, 0, -76), K(6, 6, -14, 0, 3, 2.4)]),
  // the Stadium: the right stands, along the crowd rail (stadium.js SOUV x 64), then the Ping Track (map.js TRACK 0, -24)
  3: Object.freeze([K(10, 18, 0, 55, 4, -60), K(40, 8, -50, 64, 4, -70), K(40, 6, -80, 64, 4, -60), K(-30, 10, -6, 0, 0, -26)]),
  // the County: over the kerb (x 64.5) into the Yards, down them, back up the kerb (the van's road), across the hose's
  // ground short of it (county.js HAZ: the hazards lie there), home over the mats
  4: Object.freeze([K(44, 16, -18, 80, 0, -60), K(56, 12, -70, 84, 0, -110), K(62, 7, -125, 64, 0, -45), K(60, 9, -60, 30, 0, -30), K(30, 9, -8, 30, 0, -40)]),
  // the Orbital: the Lift's platform (map.js LIFT -44, 5), then up its shaft to the sky
  5: Object.freeze([K(-30, 5, -8, -44, 3, 5), K(-34, 8, -14, -44, 30, 5), K(-24, 30, -26, -44, 80, 5), K(-10, 45, -40, -44, 120, 5)]),
});
export const flyKeys = venue => FLY_KEYS[venue] ?? null;
// The venue of an arrival beat id ('arrive:4' → 4), or null.
export function flyVenueOf(id) {
  const m = /^arrive:(\d)$/.exec(String(id ?? ''));
  return m && FLY_KEYS[+m[1]] ? +m[1] : null;
}

// Catmull-Rom through the keys at u (0..keys - 1, clamped): writes out.p and out.l ([x, y, z] each). Returns out.
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export function flyPose(keys, u, out = { p: [0, 0, 0], l: [0, 0, 0] }) {
  const n = keys.length - 1;
  const uu = Math.max(0, Math.min(n, u)), i = Math.min(n - 1, Math.floor(uu)), t = uu - i;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n, i + 2)];
  for (let j = 0; j < 3; j++) {
    out.p[j] = cr(k0.p[j], k1.p[j], k2.p[j], k3.p[j], t);
    out.l[j] = cr(k0.l[j], k1.l[j], k2.l[j], k3.l[j], t);
  }
  return out;
}

// A flight for `venue` begun at second t0. index/cardAt: the card showing and when it showed; endAt: the beat's end.
export const newFly = (venue, t0) => ({ venue, t0, u: 0, index: 0, cardAt: t0, endAt: null });
// The story card's 'rr-story' events (storycard.js) drive it: a card moves the target, the beat's end lets go.
export function flyStory(st, d, now) {
  if (!st || flyVenueOf(d?.id) !== st.venue) return;
  if (d.phase === 'card' && Number.isFinite(d.index)) { st.index = d.index; st.cardAt = now; }
  else if (d.phase === 'end' && st.endAt == null) st.endAt = now;
}
const smooth = x => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
// Advance to second `now` (dt: the frame). Mutates st.u. → { w: the blend toward the flight 0..1, done }.
export function flyStep(st, now, dt) {
  const n = FLY_KEYS[st.venue].length - 1;
  const target = Math.min(n, st.index + Math.max(0, Math.min(1, (now - st.cardAt) / FLY.CARD_SECS)));
  st.u += (target - st.u) * (1 - Math.exp(-FLY.EASE * Math.max(0, dt)));
  const inW = smooth((now - st.t0) / FLY.IN), outK = st.endAt == null ? 0 : (now - st.endAt) / FLY.OUT;
  return { w: inW * (1 - smooth(outK)), done: outK >= 1 };
}

// May this Rat's camera fly? Not while driving, diving, up the Lift, or in a menu (the cards still play: cutPlan's rule).
export const flyOk = (me = {}) => !(me.driving || me.diving || me.lift || me.menu);
// Inputs while it flies: Ⓐ / Space / Enter / a click is the card's "next"; any other pad button or key skips the beat.
export const NEXT_KEYS = Object.freeze(['Space', 'Enter', 'NumpadEnter']);
export const keySkips = code => !NEXT_KEYS.includes(code);
export const padSkips = (pressed, aIndex) => (pressed ?? []).some((b, i) => i !== aIndex && (typeof b === 'object' ? b?.pressed : b));
