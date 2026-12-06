// Council round 13 #4 (builder 2): Range landmarks, one thing worth buying at every venue. Pure: no THREE, no DOM, and
// DELIBERATELY no sim.js import (sim.js appends LANDMARK_ROW to SHOP, the DRONES_ROW / OWNER_ROW rule: a cycle otherwise).
//
// One crew row, one tier per venue, bought in order (the Club's before the Tiered one). Each is a visible build that
// stays at every later venue, like the bays, and most of them add a call:
//   1 Club     The Members' Bell     ring it (Ⓐ) for a bonus round, once a shift, T-6:00..T-1:30: a Tournament flight
//                                    at the Club, a Happy Hour at Tiered (council round 14 #3a); sound only from the Stadium
//   2 Tiered   The dimpl Tap Wall    every third deck order pours itself
//   3 Stadium  Stretch fireworks     the Stretch lights one more section; all answered: GRAND SLAM (+0.10 crowd)
//   4 County   Site 13's inspector   a second Inspection Hour at T-5:30 (45 s, ×4 in his patch)
//   5 Orbital  A star named Gary     five stars spelling GARY over the Lift (nothing in play: it's the heart)
// Prices are base × priceScale (4P ×2.2), as for every crew row. Council round 13 §4a (E): the Club and Tiered tiers fit
// inside the 4P surplus at the venue's last bell, so buying one never delays the promotion there.
export const LANDMARK = { BELL: 1, TAP: 2, FIREWORKS: 3, INSPECTOR: 4, STAR: 5 };

export const LANDMARK_ROW = {
  id: 'landmark', title: 'Range landmarks', minVenue: 1, club: 'tourney', tiers: [
    { name: 'No landmarks', desc: 'The range is a range. Corporate likes it that way.' },
    // Council round 14 #3a (builder 3): $15k -> $10k base ($22k at 4P), so it fits Club day 4's last-bell surplus more often.
    { name: "The Members' Bell", cost: 10_000, minVenue: 1, club: 'tourney', desc: 'A brass bell by the return. Ring it for a bonus round, once a shift. Later it rings for the big moments.' },
    { name: 'The dimpl Tap Wall', cost: 200_000, minVenue: 2, desc: 'A neon tap wall on the deck. Every third deck order pours itself, so the cook can step away.' },
    { name: 'Stretch fireworks', cost: 1_800_000,   // loop 11 (C #7): was 5M; a 2P Stadium's surplus (~$2.6M) buys it there
      minVenue: 3, desc: 'Launch racks on the stand roof. The Stretch lights one more section, and every answer fires a rocket. All of them: GRAND SLAM.' },
    { name: "Site 13's inspector", cost: 8_000_000,   // loop 11 (C #7): was 20M; inside a 2P County's surplus (~$15M)
      minVenue: 4, desc: 'On retainer, still in their jacket. A second Inspection Hour at T-5:30: 45 s, ×4 in his patch.' },
    { name: 'A star named Gary', cost: 60_000_000, minVenue: 5, desc: 'The word GARY in stars over the Lift. It does nothing. It is for Gary.' },
  ],
};
export const landmarkTier = up => Math.max(0, Math.min(LANDMARK_ROW.tiers.length - 1, (up?.landmark ?? 0) | 0));
export const hasLandmark = (up, tier) => landmarkTier(up) >= tier;

// ---- 1. the Members' Bell -----------------------------------------------------------------------------------------
// A brass bell on a post by the return. At the Club, Ⓐ within R rings a bonus flight, once a shift, while the shift has
// FROM..TO s left and no flight is out. Council round 14 #3a: at Tiered (venue 2) it rings a bonus Happy Hour on the same
// window (server/venues/happyhour.mjs; `live`: a Happy Hour is on). From the Stadium it rings itself (sound only) for the
// venue's peak and at the bank.
export const BELL = { POST: { x: 21.5, z: 6.6 }, R: 2.2, FROM: 360, TO: 90 };
export const atBell = p => !!p && Math.hypot(p.x - BELL.POST.x, p.z - BELL.POST.z) <= BELL.R;
// Can the bell be rung now? left: seconds to the bell; rung: already rung this shift; live: a flight (or Happy Hour) is out.
export const BELL_VENUES = [1, 2];                                // where Ⓐ rings it for a bonus round
export const bellOpen = ({ left, rung = false, live = false, venue = 1, endless = false }) =>
  BELL_VENUES.includes(venue) && !endless && !rung && !live && left <= BELL.FROM && left >= BELL.TO;
// Council round 14 #3a: the bell's state on the wire (1 open, 2 rung, 0 shut) from the venue's bonus-round module: the
// Tournament at the Club (s.mods.tourney.bell), Happy Hour at Tiered (s.mods.happyhour.bell, the same shape).
export const bellStateOf = s => (s?.venue === 2 ? s?.mods?.happyhour?.bell : s?.venue === 1 ? s?.mods?.tourney?.bell : 0) ?? 0;
export const BELL_PROMPT = btn => `${btn}: ring the Members' Bell`;   // 4 words + the Interact button (bindings.js)

// ---- 2. the dimpl Tap Wall ----------------------------------------------------------------------------------------
// Every EVERY-th deck order (the 3rd, 6th, ...) pours itself the moment it's placed: paid as a served beer.
export const TAP = { EVERY: 3 };
export const tapPours = k => (k | 0) > 0 && (k | 0) % TAP.EVERY === 0;   // k: the shift's order count, 1-based

// ---- 3. Stretch fireworks -----------------------------------------------------------------------------------------
// The Stretch lights EXTRA more section (3 at 1-2P, 4 at 3P+). Each answered section fires a rocket over its stand; all
// answered is a GRAND SLAM: a volley and +SLAM crowd. Later venues: a volley at the bank.
export const FIREWORKS = { EXTRA: 1, SLAM: 0.10 };
export const GRAND_SLAM = 'GRAND SLAM!';   // the jumbotron and the feed

// ---- 4. Site 13's inspector, on retainer --------------------------------------------------------------------------
// A second Inspection Hour at T-5:30 (AT s left), SECS long, ×PAY in his patch (the first stays at T-3:30, ×3).
export const INSPECT2 = { AT: 330, SECS: 45, PAY: 4, LATEST: 260 };
export const inspect2Due = ({ left, done = false }) => !done && left <= INSPECT2.AT && left > INSPECT2.LATEST;
export const INSPECTOR_MEMO = "Site 13's inspector works for us now.";   // 7 words (builder 4's memo note slot)

// ---- 5. a star named Gary ----------------------------------------------------------------------------------------
// fb4-orbit (owner: "the star named gary is not super clear what we bought"): a constellation, face down, 70 m across
// at 175 m (55 m over the EVA, so the word fills the view from the disc and reads from the bays), centred on the Lift's
// tower (MAP.LIFT, the tower 1.9 m behind the car), which runs up the gap between A and R. UNIT: metres per grid step of
// starStrokes over the Lift; ENDLESS_UNIT over the glass case (the case shot frames ~35 m, as before).
export const STAR = { x: -44, y: 175, z: 6.9, UNIT: 3.2, ENDLESS_UNIT: 1.6 };
// GARY's strokes, letter by letter, in a grid 4 wide and 6 tall (x right, y up), letters 6 apart. The Lift's tower runs
// up the gap between A and R. -> { stars: [[x, y]] (each corner once), segs: [[a, b]] }, centred on 0, 0.
const STROKES = {
  G: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 3], [2, 3]]],
  A: [[[0, 0], [0, 4], [2, 6], [4, 4], [4, 0]], [[0, 3], [4, 3]]],
  R: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[2, 3], [4, 0]]],
  Y: [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]],
};
export function starStrokes(word = 'GARY') {
  const stars = [], segs = [], seen = new Set(), w = word.length * 6 - 2;
  [...word].forEach((ch, k) => {
    for (const line of STROKES[ch] ?? []) {
      const pts = line.map(([x, y]) => [k * 6 + x - w / 2, y - 3]);
      pts.forEach((p, i) => { const key = p.join(); if (!seen.has(key)) { seen.add(key); stars.push(p); } if (i) segs.push([pts[i - 1], p]); });
    }
  });
  return { stars, segs };
}
export const STAR_LINE = "A star. Named Gary. I'll allow it.";    // Gary's next bubble (7 words)
export const STAR_PLAQUE = 'A star named Gary';                    // endless: the glass case's plaque line
// Council round 14 #5c (builder 3): the card on the tier-5 buy (priority 2, the next centre item): 8 words with his name.
export const STAR_CARD = `Gary: '${STAR_LINE}'`;
// The endless case shot tilts up to the star over the case (views/landmarks.js puts it at y STAR_TILT.Y in endless) and
// back: from AT s into the case shot (just after its 1.5 s move), UP s up, HOLD, UP s down: 2 s in all, inside the
// shot's 7.5 s floor (revealclock.js). round2.js; caserules.js starTiltWeight.
export const STAR_TILT = Object.freeze({ Y: 34, AT: 1.6, UP: 0.6, HOLD: 0.8 });

// ---- the money check (council round 13 §4 verify, the bots) --------------------------------------------------------
// "Nothing worth buying": no unbought, unlocked tier anywhere costs ≤ SHIFTS shifts of income.
export const WORTH_SHIFTS = 2;
export const worthBuying = (price, shiftIncome) => price != null && shiftIncome > 0 && price <= WORTH_SHIFTS * shiftIncome;
