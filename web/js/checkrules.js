// Range Rat: "Skill Check: Sleight of Paw", the dice-roll parody on Gary's chest (fb4 chest lane, design/fb4-chest.md).
// Pure rules shared by the server (crew.mjs owns the check and every roll) and the overlay (chestcheck.js draws it).
// No DOM, no THREE. Times are in seconds of the server clock.
//
// The beats: the party lines up and buffs one card at a time ('party'), the opener rolls ('ready' -> 'roll'), the first
// roll of the run's first chest always fails ('fail': Use Inspiration?), the reroll always passes ('won': the chest pays).
// Later chests: three cards, quicker beats, an honest first roll that may pass outright, the opener may skip, and a failed
// roll still always offers Inspiration, so the chest always opens. Nobody waits forever: every wait has a timeout.

// The party: a fixed band of costumed rats with parody names. Each card is 8 words or fewer: name, buff, value, line.
export const PARTY = [
  { id: 'shadow', name: 'Shadowfart', cls: 'Cleric', buff: 'Bless', die: 4, line: 'Prays to the Ball Return' },
  { id: 'aster', name: 'Asterooon', cls: 'Vampire Rogue', buff: 'Sneak Peek', die: 4, line: 'Smirks at the lock' },
  { id: 'galale', name: 'Gal-Ale', cls: 'Wizard', buff: 'Enhance Paw', flat: 2, line: 'Waves a glowing orb' },
  { id: 'layzeal', name: 'Lay-Zeal', cls: 'Fighter', buff: 'Action Surge', flat: 1, line: 'Flexes at the chest' },
  { id: 'halsin', name: 'Hal-Sin-Cere', cls: 'Druid', buff: 'Guidance', die: 4, line: 'Becomes a damp ferret' },
];
export const CHEER = { flat: 1, MAX: 3, buff: 'Cheer', line: 'Bubbles encouragingly' };

export const CHECK = {
  DC_MIN: 15, DC_MAX: 18,
  INTRO: 1.8,                 // the DC slams in
  CARD: [1.1, 0.75],          // one card's beat: [first chest, later]
  LATER_PARTY: 3,             // later chests line up three of the five
  ROLL: 3.2,                  // the die spins, slams, the modifiers tally
  WAIT: 12,                   // the opener's wait (to roll, to use Inspiration) before it goes by itself
  WON: 4,                     // SUCCESS stays up this long, then the check is over
  SPIN: 1.2, DROP: 0.45,      // inside ROLL: the spin, then the fall and bounce (the overlay's die; the tally after)
};

export const cardWords = c => `${c.name} ${c.buff} ${buffText(c)} ${c.line}`.trim().split(/\s+/).length;
export const buffText = c => (c.die ? `+1d${c.die}` : `+${c.flat}`);

// Who lines up: all five for the run's first chest, then three, rotating, so it never feels stale.
export function partyFor(first, opened) {
  if (first) return PARTY.slice();
  const k = CHECK.LATER_PARTY, s = ((opened | 0) * 2) % PARTY.length;
  return Array.from({ length: k }, (_, i) => PARTY[(s + i) % PARTY.length]);
}

// A new check. rng: a seeded 0..1 source (the server's). opened: chests opened before this one.
export function newCheck({ seq = 1, by, first, opened = 0, rng, now = 0 }) {
  const dc = CHECK.DC_MIN + Math.floor(rng() * (CHECK.DC_MAX - CHECK.DC_MIN + 1));
  const party = partyFor(first, opened).map(c => ({ id: c.id, name: c.name, buff: c.buff, line: c.line, ...(c.die ? { die: c.die } : { flat: c.flat }), v: c.die ? 1 + Math.floor(rng() * c.die) : c.flat }));
  return { seq, by, first: !!first, dc, party, cheers: [], phase: 'party', at: now, rolls: [], paid: false };
}

export const partySecs = chk => CHECK.INTRO + chk.party.length * CHECK.CARD[chk.first ? 0 : 1];
export const checkMods = chk => chk.party.reduce((s, c) => s + c.v, 0) + chk.cheers.reduce((s, c) => s + c.v, 0);

// One roll. attempt 0: the first roll (the first chest's always fails; later, honest). attempt 1: Inspiration, always passes.
// Returns { d, mods, total, pass }. A nat 20 always passes, a nat 1 always fails.
export function rollFor(chk, attempt, rng) {
  const mods = checkMods(chk), dc = chk.dc, out = d => ({ d, mods, total: d + mods, pass: d === 20 || (d !== 1 && d + mods >= dc) });
  if (attempt >= 1) {   // Inspiration: a nat 20 or a clear pass (the run's first chest: always the nat 20)
    if (chk.first || rng() < 0.5) return out(20);
    const d = dc - mods + 2 + Math.floor(rng() * 4);
    return d >= 2 && d <= 19 ? out(d) : out(20);
  }
  if (chk.first) {      // the owner's script: a near miss or a comedic nat 1
    if (rng() < 0.5) return out(1);
    const d = dc - mods - 1;
    return d >= 2 && d <= 19 ? out(d) : out(1);
  }
  return out(1 + Math.floor(rng() * 20));
}

// The opener's and the crew's inputs. Returns true when the check changed.
//   roll    the opener rolls (ready), or uses Inspiration (fail)
//   cheer   another Rat adds a cheer, once each, while the party is up or the opener is about to roll
//   skip    the opener skips the show (later chests only): straight to a pass
export function checkAct(chk, act, who, now, rng, name = 'A Rat') {
  if (!chk || chk.phase === 'won') return false;
  if (act === 'roll' && who === chk.by && (chk.phase === 'ready' || chk.phase === 'fail')) return roll(chk, now, rng);
  if (act === 'cheer' && who !== chk.by && (chk.phase === 'party' || chk.phase === 'ready') && chk.cheers.length < CHEER.MAX && !chk.cheers.some(c => c.who === who)) {
    chk.cheers.push({ who, name: String(name).slice(0, 14), v: CHEER.flat });
    return true;
  }
  if (act === 'skip' && who === chk.by && !chk.first && chk.phase !== 'roll') {
    chk.rolls.push(rollFor(chk, 1, rng)); chk.skipped = true;
    chk.phase = 'won'; chk.at = now;
    return true;
  }
  return false;
}
function roll(chk, now, rng) {
  chk.rolls.push(rollFor(chk, chk.phase === 'fail' ? 1 : 0, rng));
  chk.phase = 'roll'; chk.at = now;
  return true;
}

// The clock: moves the timed beats on. Returns 'won' the moment the chest should pay, 'done' when the check is over, else
// true if the phase changed, else null.
export function checkTick(chk, now, rng) {
  if (!chk) return null;
  const t = now - chk.at;
  if (chk.phase === 'party' && t >= partySecs(chk)) { chk.phase = 'ready'; chk.at = now; return true; }
  if ((chk.phase === 'ready' || chk.phase === 'fail') && t >= CHECK.WAIT) return roll(chk, now, rng);   // never a dead end
  if (chk.phase === 'roll' && t >= CHECK.ROLL) {
    chk.at = now;
    if (chk.rolls.at(-1).pass) { chk.phase = 'won'; return 'won'; }
    chk.phase = 'fail'; return true;
  }
  if (chk.phase === 'won' && !chk.paid) return 'won';   // a skip lands here straight from an input
  if (chk.phase === 'won' && t >= CHECK.WON) return 'done';
  return null;
}

// The snapshot's copy: everything the overlay draws, plus how far into the beat the server is (a rejoin picks it up).
export const checkWire = (chk, now) => (chk ? {
  seq: chk.seq, by: chk.by, first: chk.first, dc: chk.dc, phase: chk.phase, t: +Math.max(0, now - chk.at).toFixed(2),
  party: chk.party, cheers: chk.cheers.map(c => ({ name: c.name, v: c.v })), rolls: chk.rolls, ...(chk.skipped ? { skipped: true } : {}), ...(chk.fee != null ? { fee: chk.fee } : {}),
} : null);
