// Round 12: the story beats. Two threads through the venue ladder (design/game-design.md "Round 12: story beats"):
//   1. the heart: Gary from Regional was a Range Rat here in 1987, and Ball No. 1 (the founder's, 1958) never came down;
//   2. the comedy: Fairway Holdings' memos, the rival crew Site 13 (always ahead, until FHI acquires it), and Dimples'
//      rebrands.
// Pure: no THREE, no DOM. server/crew.mjs decides when a beat plays (once per crew, the save's `story` list) and emits
// { t: 'story', id }; web/js/storycard.js shows its cards. Every line is 8 words or fewer (say.js wordCount).
//
// A card: { who, line, head?, ...opts }. who: 'MEMO' (the Office of Ball Value, Dimples' seal), 'GARY', 'PA' or 'CAPTION'
// (plain narration). head: an optional header that replaces the speaker's own (the founder's note).
// Council round 11 opts: secs (auto-advance), grace (presses ignored before), min (on screen at least this long: an
// earlier press or skip is kept and acts at min), photo ('sepia' | 'circled': founder.js draws the 1958 photo in the
// card), style ('note': the note from inside Ball No. 1).
// A beat: { id, trigger: { kind, venue }, cards, delay? }. kinds: 'cold' (day 1, the first shift), 'promo' (a venue's
// reveal morning), 'mid' (one later morning at the venue), 'note' (at the bank, inside Ball No. 1), 'epilogue' (the
// first Under New Management morning). delay: seconds the beat waits after it is queued (the note waits for the crack).

export const WHO = Object.freeze({
  MEMO: 'FAIRWAY HOLDINGS · OFFICE OF BALL VALUE',
  GARY: 'GARY FROM REGIONAL',
  PA: 'FAIRWAY HOLDINGS · CORPORATE PA',
  CAPTION: '',
});
export const STORY = Object.freeze({
  CARD_SECS: 4,       // a card auto-advances after this, so four Rats never wait on one
  GRACE_SECS: 0.4,    // a press this soon after a card shows is ignored (a mashed Ⓐ can't skip a card unread)
  MID_FROM: 2,        // the mid-venue beat: from the venue's second morning
  MAX_WORDS: 8,
});

const card = (who, line, head, opts) => ({ who, line, ...(head ? { head } : {}), ...(opts ?? {}) });
const M = line => card('MEMO', line), G = (line, opts) => card('GARY', line, null, opts), C = (line, head, opts) => card('CAPTION', line, head, opts);
const A = line => card('MEMO', line, null, { cue: 'fly' });   // fb4 story: an arrival's first card waits for the reveal camera
// Council round 11 #4: the note card. Ⓐ works after 2 s, it moves on by itself at 7 s, and it stays at least 5 s.
// The bank, in seconds from the 'banked' event (round2.js): the confetti and the roar at 0, the hush (floods off,
// ambience ducked) at HUSH, the crack (0.6 s hinge, then the paper rises 0.4 m) at CRACK, the note card at NOTE, and
// the $∞ finale when the note's beat ends (or at NOTE + WAIT if it never shows: a save that already saw it).
export const BANK_SEQ = Object.freeze({ HUSH: 1.2, CRACK: 2.0, NOTE: 2.8, WAIT: 14 });
// DELAY: the note waits in the queue while the bank's confetti, the hush and the crack play.
export const NOTE = Object.freeze({ GRACE: 2, MIN: 5, SECS: 7, DELAY: BANK_SEQ.NOTE });

export const BEATS = Object.freeze([
  // ---- the Muni (venue 0): the cold open is its arrival ---------------------------------------------------------
  { id: 'cold', trigger: { kind: 'cold', venue: 0 }, cards: [
    M('Welcome to Site 12. You are on probation.'),
    M('Every ball hit since 1958 is outstanding.'),
    M('Site 13 is already ahead of you. Somehow.'),
  ] },
  { id: 'mid:0', trigger: { kind: 'mid', venue: 0 }, cards: [
    C('Found behind the shed: a photo, 1958.', null, { photo: 'sepia' }),   // council round 11 #7: the photo, drawn
    C('The founder, mid-swing. The ball never landed.'),
    M('Site 13 doubled you. Be more Site 13.'),
  ] },
  // ---- the Range Club (1) ------------------------------------------------------------------------------------------
  { id: 'promo:1', trigger: { kind: 'promo', venue: 1 }, cards: [
    G('The Club. I raked this pond once.'),
    M('Site 13 made the Club last week.'),
    M('Dimples now wears a monocle. For the members.'),
  ] },
  { id: 'mid:1', trigger: { kind: 'mid', venue: 1 }, cards: [
    C('Club minutes, 1958: the founder’s ball, still airborne.'),
    G('Don’t dive the north end. Just don’t.'),
    M('Site 13’s fries are crispier. We checked.'),
  ] },
  // ---- Tiered (2) ----------------------------------------------------------------------------------------------------
  { id: 'promo:2', trigger: { kind: 'promo', venue: 2 }, cards: [
    C('Corporate archive: Ball Retrieval Training, 1987.'),
    C('The Rat on the tape looks like Gary.'),
    M('Dimples is now dimpl. Lowercase. Experiential.'),
  ] },
  { id: 'mid:2', trigger: { kind: 'mid', venue: 2 }, cards: [
    G('That tape is not me. Watch your bays.'),
    M('Site 13 reports 140% Bay Utilization.'),
    M('Corporate did not know that was possible.'),
  ] },
  // ---- the Stadium (3) -----------------------------------------------------------------------------------------------
  { id: 'promo:3', trigger: { kind: 'promo', venue: 3 }, cards: [
    C('The jumbotron plays a 1958 newsreel. By mistake.'),   // council round 11 #7: and it does (round2.js, founder.js)
    G('Nice jumbotron. Don’t get a big head.'),
    M('Site 13 sells tickets to its jumbotron.'),
  ] },
  { id: 'mid:3', trigger: { kind: 'mid', venue: 3 }, cards: [
    G('Saw that lap. Don’t tell Regional.'),   // council round 12 9.13: one "off the record", not two
    M('Dimples now has a mascot. It is Dimples.'),
  ] },
  // ---- the County (4): FHI acquires Site 13; Gary says it ----------------------------------------------------------
  { id: 'promo:4', trigger: { kind: 'promo', venue: 4 }, cards: [
    G('I was a Range Rat. Here. 1987.', { min: 5 }),   // council round 11 #7: Gary's confession goes first
    M('FHI has acquired Site 13. Welcome, colleagues.'),
    M('Their numbers were, it turns out, estimates.'),
  ] },
  { id: 'mid:4', trigger: { kind: 'mid', venue: 4 }, cards: [
    C('County records, 1958: “small, dimpled, still rising.”'),
    G('Club Champion, ’87. Then came the clipboard.'),
    M('Dimples has been rezoned. Dimples is a park.'),
  ] },
  // ---- the Orbital (5) -----------------------------------------------------------------------------------------------
  { id: 'promo:5', trigger: { kind: 'promo', venue: 5 }, cards: [
    G('I always wanted to see it.'),
    C('Gary rides the Lift. Tie flapping.'),
    M('Dimples has been rebranded as a moon.'),
  ] },
  { id: 'mid:5', trigger: { kind: 'mid', venue: 5 }, cards: [
    C('Up here, one ball glints: FHI · 1958.', null, { photo: 'circled' }),
    G('He hit it so we’d keep looking.'),
    M('Former Site 13 asks to borrow the Lift.'),
  ] },
  // ---- fb4 story: the arrival briefings (one per venue, its first morning; a flyover rides each, flyover.js) -------
  // What's new, what to do, why it matters. Each card is one leg of the venue's camera flight (FLY_KEYS: cards + 1
  // keys). Card 0 waits for the reveal camera to let go (cue 'fly'). Every line is checked against the code (fb4-story.md).
  { id: 'arrive:0', trigger: { kind: 'arrive', venue: 0 }, cards: [
    A('Customers hit balls. You pick them up.'),
    M('Bank them at the ball return. Per ball.'),
  ] },
  { id: 'arrive:1', trigger: { kind: 'arrive', venue: 1 }, cards: [
    A('NEW: the kitchen. Cook at the counter.'),
    M('Hot dogs: every ball pays more. Briefly.'),
    G('Pond fills tomorrow. Things sink in it.'),
  ] },
  { id: 'arrive:2', trigger: { kind: 'arrive', venue: 2 }, cards: [
    A('NEW: target greens. Balls collect in the cups.'),
    M('Full cups sink Bay Utilization. Pick them clean.'),
    M('Land a crew ball in a cup: TARGET!'),
    M('The Upper Deck orders drinks. Serve them.'),
  ] },
  { id: 'arrive:3', trigger: { kind: 'arrive', venue: 3 }, cards: [
    A('The crowd grades you now. It bores easily.'),
    M('Lit section? Bring it a pink souvenir ball.'),
    M('Drive the Track; teammates ping the cart.'),
  ] },
  { id: 'arrive:4', trigger: { kind: 'arrive', venue: 4 }, cards: [
    A('Customers slice into the Yards. Carts can’t follow.'),
    M('Strays and green hazards sink Zoning.'),
    M('Below half, the Zoning van tows balls.'),
    G('Spray the green ones, then bag them.'),
  ] },
  { id: 'arrive:5', trigger: { kind: 'arrive', venue: 5 }, cards: [
    A('NEW: the Lift. Ride it to the sky.'),
    M('Grab the debris up there. Mind your air.'),
    M('Finish the card, and Ball No. 1 falls.'),
  ] },
  // ---- fb4 story: the finds. One card the first time a crew stumbles on something the briefings never mention ------
  // (server/crew.mjs stepFinds / storyBeat). Proximity finds are FIND_SPOTS below; the County's two come from its module.
  { id: 'find:rock', trigger: { kind: 'find', venue: 0 }, cards: [C('A 1962 boulder in a necktie. Dimples, early.')] },
  { id: 'find:grate', trigger: { kind: 'find', venue: 1 }, cards: [C('The Grate: where the creek leaves its balls.')] },
  { id: 'find:gnome', trigger: { kind: 'find', venue: 4 }, cards: [C('The Gnome has watched every slice since 1971.')] },
  // Just in time, not up front: the first Inspection Hour (after its ALERT), and the first bag in his ring (×3).
  { id: 'find:inspect', trigger: { kind: 'find', venue: 4 }, delay: 4, cards: [M('Inspection Hour: clear the hazards in his ring.')] },
  { id: 'find:triple', trigger: { kind: 'find', venue: 4 }, cards: [M('Bagged under inspection: triple pay. He’s thrilled.')] },
  // fb4 secrets: one hidden prop each at Tiered, the Stadium and the Orbital (views/secrets.js draws them; design/fb4-secrets.md).
  { id: 'find:post', trigger: { kind: 'find', venue: 2 }, cards: [C('“GARY WAS HERE, ’87.”', 'CARVED IN AN OLD BAY POST')] },
  { id: 'find:binos', trigger: { kind: 'find', venue: 3 }, cards: [C('Site 13’s binoculars. Still focused on our Board.')] },
  { id: 'find:mulligan', trigger: { kind: 'find', venue: 5 }, cards: [C('The founder’s mulligan, 1958. Also never landed.')] },
  // ---- the note: at the bank, in the huddle, before the $∞ finale (council round 11 #4) ---------------------------
  { id: 'note', trigger: { kind: 'note', venue: 6 }, delay: NOTE.DELAY, cards: [
    C('“Whoever finds this: the range is yours.”', 'INSIDE BALL No. 1 · 1958', { style: 'note', pos: 'high', grace: NOTE.GRACE, min: NOTE.MIN, secs: NOTE.SECS }),
  ] },
  // ---- the epilogue: the first Under New Management morning (its clock holds while it plays) --------------------
  { id: 'epilogue', trigger: { kind: 'epilogue', venue: 6 }, cards: [
    C('Gary loosens his tie. He grabs a bucket.'),
    M('Dimples is retiring. He finally makes eye contact.'),
    C('The sign is repainted. Under New Management.'),
  ] },
]);
export const BEAT_BY_ID = Object.freeze(Object.fromEntries(BEATS.map(b => [b.id, b])));
export const BEAT_IDS = Object.freeze(BEATS.map(b => b.id));

// The beat for a trigger at a venue (null if none). The Muni has no reveal: its arrival is the cold open.
export function beatFor(kind, venue = 0) {
  if (kind === 'promo' && venue === 0) kind = 'cold';
  return BEATS.find(b => b.trigger.kind === kind && (kind === 'epilogue' || kind === 'note' || b.trigger.venue === venue)) ?? null;
}

// The save's seen list: known ids only, no duplicates (an old save has none: every beat is still to come). Council
// round 11: the note was the epilogue's first card, so a save that saw the epilogue has seen the note.
export function cleanStory(a) {
  const out = [...new Set(Array.isArray(a) ? a : [])].filter(id => typeof id === 'string' && Object.hasOwn(BEAT_BY_ID, id));
  if (out.includes('epilogue') && !out.includes('note')) out.push('note');
  return out;
}
// The first endless morning's clock holds while the epilogue's cards play (council round 11 #4): its card count × the
// card time, plus a breath. 3 cards × 4 s + 2 = 14 s.
export const EPILOGUE_HOLD = BEAT_BY_ID.epilogue.cards.length * STORY.CARD_SECS + 2;

// ---- the triggers (the server's morning, after the reveal and Today are dealt) -----------------------------------
// The cold open: day 1 at the Muni, a real crew (a skip-ahead test crew never sees it).
export const coldDue = ({ day, venue, endless = false, test = false }) => !endless && !test && day === 1 && venue === 0;
// The mid-venue morning: the first morning from the venue's second on that is NOT Promotion Day, has no Today modifier
// (the memo already carries Today's line: one text at a time), is not a reveal morning, and is not the Last Bucket's
// morning. A crew promoted before such a morning comes skips that venue's mid beat (the promotion beats stand alone).
export function midDue({ venue, venueDay, endless = false, promoDay = false, today = null, reveal = false, lastBucket = false, boss = false }) {
  // Council round 12 9.13: the Stadium's encore (MOW-E 2.0) lets its mid beat play: it ends ~20 s in, the warn is at 111 s.
  // Council round 13 #3c: the Stadium Promotion Day that MOW-E 2.0 crashes plays it too (the crash warns at 180 s).
  if (endless || reveal || (promoDay && !(boss && venue === 3)) || today || lastBucket || (boss && venue !== 3) ||   // council round 11: the MOW-E boss owns its day
      !(venueDay >= STORY.MID_FROM)) return null;
  return beatFor('mid', venue)?.id ?? null;
}

// ---- fb4 story: the arrival briefing and its held clock ----------------------------------------------------------
// When: the venue's reveal morning, after that venue's promotion beat, so its flyover starts once the reveal camera
// lets go; the Muni's on day 1, after the cold open (like the cold open, never for a skip-ahead test crew).
// Once per crew (the save's story list). fb4 answers (owner): an existing save already past a venue's reveal sees its
// briefing once too, on its next quiet morning (catchUp), but only a real crew: never a skip-ahead test crew, a dev
// preset (RR_DEV /api/dev/crew) or a node test (the server passes catchUp only when it loads a stored save).
export function arriveDue({ venue = 0, day = 1, endless = false, test = false, reveal = false, seen = [], catchUp = false }) {
  if (endless || !(venue >= 0 && venue <= 5)) return null;
  const id = 'arrive:' + venue, had = Array.isArray(seen) ? seen.includes(id) : !!seen?.has?.(id);
  if (had) return null;
  if (venue === 0) return coldDue({ day, venue, endless, test }) ? id : null;
  return reveal || (catchUp && !test) ? id : null;
}
// The shift clock holds (the reveal's paused clock, crew.revealT) from the reveal until every Rat online has finished
// or skipped the briefing (the client's { t: 'arrived' }), CAP s at most (a Rat who never saw it can't stall the crew).
// TAIL: the breath after the last Rat is done, so the camera is home before customers swing. GONE: a Rat offline this
// long has left (a blip in a Rat's stream doesn't count as leaving).
export const ARRIVE = Object.freeze({ CAP: 45, TAIL: 0.5, GONE: 5 });
// Is everyone done? done: the ids that have reported (a Set; null: no hold); here: the ids still here. Only they
// count, and nobody here means wait (a crew's morning can run before its Rats' streams connect: they join it).
export const arriveDone = (done, here) => !done || (here = [...here]).length > 0 && here.every(id => done.has(id));

// ---- fb4 story: the proximity finds (one card, once per crew, the first time a Rat walks up to it on shift) ------
export const FIND_SPOTS = Object.freeze([
  { id: 'find:rock', venue: 0, x: 34, z: -150, r: 4.5 },     // map.js ROCKS dimples: the 1962 boulder in a necktie
  { id: 'find:grate', venue: 1, x: 63, z: -114, r: 4.5 },    // map.js GRATE: where the outflow's balls pile up
  { id: 'find:gnome', venue: 4, x: 84, z: -128, r: 3 },      // map.js YARDS.GNOME, in Yard 3
  // fb4 secrets: each prop stays from its venue on, so its find does too (`to`: the last venue it counts at).
  // The post stands under the Tiered deck between two legs, off the customers' walks and clear of the weird things;
  // the binoculars lie inside the left net past the crowd rail's end; the mulligan floats at the EVA disc's rim behind
  // the Lift tower, 120 m up. Its x, z are off the field (z > 9): only a Rat floating in the disc (orbit.js clampDisc,
  // R 11) gets that close.
  { id: 'find:post', venue: 2, to: 5, x: -9.5, z: 5.0, r: 2 },
  { id: 'find:binos', venue: 3, to: 5, x: -63.2, z: -127, r: 2.5 },
  { id: 'find:mulligan', venue: 5, x: -44, z: 15.3, r: 2.2 },
]);
export const FIND_BY_ID = Object.freeze(Object.fromEntries(FIND_SPOTS.map(s => [s.id, s])));
// The mulligan's height: a little over the EVA's eye line (orbit.js ORBIT.TOP 120; debris floats ±1.5 round it).
export const MULLIGAN_Y = 120.4;
// The first spot found by any of these Rats ([{ x, z }]) at this venue that the crew hasn't seen, or null.
export function findAt(rats, venue, seen) {
  for (const s of FIND_SPOTS) {
    if (venue < s.venue || venue > (s.to ?? s.venue) || seen.has(s.id)) continue;
    for (const p of rats) if (Math.hypot(p.x - s.x, p.z - s.z) <= s.r) return s.id;
  }
  return null;
}

// ---- Gary's visit lines, by venue (reuses his visits: no new mechanic) -----------------------------------------------
// hello: his bubble while he's parked at the gate for his warning (world text, not centre text).
// bye: the feed line after his verdict (edge text). The clipboard tyrant warms to a quiet ally up the ladder.
// Venue 5 (the Orbital) has no Gary visits; he's on the Lift.
export const GARY_HELLO = Object.freeze(['Clipboard’s ready. Are you?', 'Mind the pond. Things sink.', 'Experiential. Right. Show me.',
  'The crowd’s watching. So am I.', 'Right. Let’s see the county.', 'I always wanted to see it.']);
export const GARY_BYE = Object.freeze(['Noted. Everything is noted.', 'Not bad. Don’t tell Regional.', 'Back in my day: one mat.',
  'Good crew. Better than mine was.', 'You’d have liked 1987.', 'Keep the sky clear, Rats.']);
const clampV = v => Math.max(0, Math.min(5, Math.floor(Number(v) || 0)));
export const garyHello = venue => GARY_HELLO[clampV(venue)];
// Council round 12 9.15: his next Club sign-off after the crew beat MOW-E, once (the caller passes the flag and clears it).
export const GARY_BYE_MOWE = 'Saw the mower. Off the record: nice.';
export const garyBye = (venue, moweWon = false) => (moweWon && clampV(venue) === 1 ? GARY_BYE_MOWE : GARY_BYE[clampV(venue)]);

// ---- the card sequence (the client's overlay model; pure, injectable clock) ------------------------------------------
// A beat plays one card at a time: press() advances (after the grace), skip() ends the beat, tick() auto-advances
// after CARD_SECS. Beats that arrive while one plays wait their turn. Returns the card showing, or null.
// Council round 11: a card's own secs / grace / min override the defaults; a press or skip inside a card's min is
// kept and acts when the min is reached; a beat's delay holds it in the queue (not ready) until it has passed.
export function createStoryModel({ now = () => Date.now() / 1000, secs = STORY.CARD_SECS, grace = STORY.GRACE_SECS } = {}) {
  const queue = [];   // [{ b, at }]: at = when it may begin
  let beat = null, i = 0, at = 0, want = null;
  const cur = () => (beat ? beat.cards[i] : null);
  const secsOf = c => c?.secs ?? secs, graceOf = c => c?.grace ?? grace, minOf = c => c?.min ?? 0;
  function start() { const q = queue.shift(); beat = q?.b ?? null; i = 0; at = now(); want = null; return cur(); }
  function next() { i++; at = now(); want = null; if (!beat || i >= beat.cards.length) { beat = null; return null; } return cur(); }
  function end() { beat = null; i = 0; want = null; return null; }
  return {
    // Queue a beat by id (unknown ids and a beat already queued or playing are ignored). True if queued.
    add(id) {
      const b = BEAT_BY_ID[id];
      if (!b || beat?.id === id || queue.some(q => q.b.id === id)) return false;
      queue.push({ b, at: now() + (b.delay ?? 0) }); return true;
    },
    get pending() { return queue.length; },
    get ready() { return queue.length > 0 && now() >= queue[0].at; },   // the next beat's delay has passed
    get beat() { return beat; },
    get index() { return i; },
    get card() { return cur(); },
    get up() { return !!beat; },
    get secs() { return secsOf(cur()); },   // this card's auto-advance time (the card's bar)
    get canPress() { return !!beat && now() - at >= graceOf(cur()); },
    // Start the next queued beat (the adapter calls this when say.js grants the turn).
    begin() { return beat ? cur() : start(); },
    press() {
      const c = cur();
      if (!beat || now() - at < graceOf(c)) return c;
      if (now() - at < minOf(c)) { want ??= 'next'; return c; }
      return next();
    },
    clear() { queue.length = 0; return end(); },   // the shift they belong to is gone
    skip() {
      const c = cur();
      if (beat && now() - at < minOf(c)) { want = 'skip'; return c; }
      return end();
    },
    tick() {
      if (!beat) return null;
      const age = now() - at, c = cur();
      if (want && age >= minOf(c)) return want === 'skip' ? end() : next();
      if (age >= secsOf(c)) return next();
      return c;
    },
  };
}
