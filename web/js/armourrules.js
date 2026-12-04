// fb2-armour: what a hit costs. ONE function (armourHit) decides it for every source of hits: a ball, the cart, Gary,
// MOW-E, and the washer lane's knife. The server calls it from Crew.knockDown; the shop text below is built from the
// same numbers, so the text can't drift from the rule. Pure: no THREE, no DOM, imports nothing (sim.js imports this).
//
//   bare Rat       a hit floors you for KNOCK_SECS and every ball you carry goes flying.
//   Hard hats      a hit still floors you, but only for HAT_SECS, and you lose at most half your balls
//                  (rounded down: 60 balls keeps 30, 1 ball keeps its 1). Always on, no recharge.
//   Mattress       the first hit in each MATTRESS_CD seconds does nothing at all (BOING: no fall, no spill; a cart still
//                  on top of you gets BOING_GRACE seconds of nothing more). A hit
//                  inside that window costs a quarter of your balls (rounded down), a HAT_SECS get-up. The mattress
//                  needs the hard hats first (a mattress over a bare head is just a pillow).
export const ARMOUR = { KNOCK_SECS: 2.2, HAT_SECS: 1, HAT_LOSS: 0.5, MATTRESS_LOSS: 0.25, MATTRESS_CD: 12, BOING_GRACE: 1.5 };

// The armour the crew's upgrades give: { hat, mattress } (crew-wide).
export const armourOf = (up = {}) => ({ hat: (up?.hardhat ?? 0) > 0, mattress: (up?.mattress ?? 0) > 0 && (up?.hardhat ?? 0) > 0 });

// One hit. carried = the balls in the victim's hands (the pocket). lastSaveT = when this Rat's mattress last said BOING
// (seconds on any clock, -Infinity or undefined for never); now = the same clock.
// Returns { kind, saved, lose, keep, downSecs, lastSaveT }:
//   kind 'bare' | 'hat' | 'mattress' (a quarter lost) | 'boing' (saved: nothing happened).
export function armourHit({ carried = 0, hat = false, mattress = false, lastSaveT, now = 0 } = {}) {
  const n = Math.max(0, Math.floor(carried));
  const wearsMat = mattress && hat;
  const since = lastSaveT === undefined || lastSaveT === null ? Infinity : now - lastSaveT;
  // Right after a BOING, the same cart, mower or Gary still on top of you can't hit again: a quiet no-op, no second BOING.
  if (wearsMat && since < ARMOUR.BOING_GRACE) return { kind: 'boing', saved: true, quiet: true, lose: 0, keep: n, downSecs: 0, lastSaveT };
  if (wearsMat && !(lastSaveT !== undefined && lastSaveT !== null && now - lastSaveT < ARMOUR.MATTRESS_CD))
    return { kind: 'boing', saved: true, lose: 0, keep: n, downSecs: 0, lastSaveT: now };
  const frac = wearsMat ? ARMOUR.MATTRESS_LOSS : hat ? ARMOUR.HAT_LOSS : 1;
  const lose = frac >= 1 ? n : Math.floor(n * frac);
  return { kind: wearsMat ? 'mattress' : hat ? 'hat' : 'bare', saved: false, lose, keep: n - lose,
    downSecs: hat ? ARMOUR.HAT_SECS : ARMOUR.KNOCK_SECS, lastSaveT };
}

// Shop text, from the numbers above.
const pct = f => `${Math.round(f * 100)}%`;
export const HARDHAT_ROW = { id: 'hardhat', title: 'Hard hats', tiers: [
  { name: 'No hats', desc: `A hit floors you for ${ARMOUR.KNOCK_SECS} seconds and you drop every ball you carry.` },
  { name: 'Hard hats for everyone', cost: 35, desc: `A hit drops at most half your balls (60 carried keeps 30) and you are back up in ${ARMOUR.HAT_SECS} s, not ${ARMOUR.KNOCK_SECS}. Goes CLONK.` },
] };
export const MATTRESS_ROW = { id: 'mattress', title: 'Mattresses', minVenue: 1, needs: 'hardhat', tiers: [
  { name: 'No mattresses', desc: 'Your back is bare. Your hat is doing its best.' },
  { name: 'A mattress, taped on', cost: 5000, minVenue: 1,
    desc: `Every Rat gets one front and back. The first hit every ${ARMOUR.MATTRESS_CD} s does nothing: no fall, no spill. BOING. A hit inside that window drops ${pct(ARMOUR.MATTRESS_LOSS)} of your balls.` },
] };
