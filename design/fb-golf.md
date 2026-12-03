# fb-golf: easier hitting, and a small accuracy bonus

## What the owner said
"Instead of grabbing balls, we should be able to pick up a bucket of balls like a customer, or just hit balls without
having to collect them. We should make money if we get close to the target, but not enough to throw off the economy."
Follow-up: if there is a better idea than the Rat bucket and the ~10% cap, use it, and say why.

## How a Rat golfed before
Pick up loose balls (pocket of 3+), walk to one of the two crew bays (`BAYS`, separate from customers' mats), flick. The
ball is real: it pings the driven cart (Hit the Cart), is a TARGET in a Tiered+ bowl, or is "on the green" before that,
then somebody collects it again. With an empty pocket you could not swing at all ("Bring balls to hit them").

## What I built
1. **Free range swings (instead of a Rat bucket).** At a crew bay with an empty pocket you just swing. `Crew.swing`
   tees a free range ball (`b.free`). A carrying Rat still hits their pocket balls first, so Hit the Cart, TARGETs, on
   the green, chores, ball returns and the cart pickup are all untouched.
2. **A free ball is gone where it lands** (`Crew.rangeShot`): it never banks, never flushes a cup, never adds Hustle,
   never pings (cage only rattles), never sinks into the pond or floats down the creek, can't be picked up or eaten
   by the mower. So the ball economy cannot inflate and there is nothing new to collect.
3. **Accuracy pay** (`web/js/golfrules.js`, pure): distance from the landing spot to the nearest flag (`MAP.BOWLS`)
   gives a closeness 0..1 (0 at 1.25 bowl radii). Pay = `$12 x venue rate x closeness^2`, "Pin high!" / "Close!" / "Near"
   (under 0.2 pays nothing and floats nothing). A world float "+$12 Close!" at the landing spot, a cash sound for the
   shooter, and one toast the first time ("Close to a flag pays a little"). The bay hint line replaces "Bring balls to
   hit them" with "Flick to swing · land close to a flag". No new centre text.
4. **The cap.** One shared pool per shift: `$10 x venue rate + 7% of the shift's other income so far`; every shot pays
   `raw x room / pool` (diminishing) and never more than `room`, so the pool is approached, never passed.

## Why this beats the Rat bucket
- A bucket is a second inventory: grab it, count it, run out, go back. The owner's complaint was the chore.
  A free ball has no state, nothing to forget, and works on the pad with the same swing as before.
- It needs no reserved mat and no basket (the basket is the customers' scarce resource; Rats would compete with them).
  The crew bays were never customer mats, so nobody is starved.
- Free balls that stay on the range would have been free money the first time they are banked (the ball economy is
  tuned on supply); free balls that vanish cannot move it.
- The pool tracks the shift's own income, so it scales by venue and by shift without a per-venue table to maintain
  (Muni day 1 earns ~$350 and day 3 ~$4,700 in the ladder; a fixed fraction of a guess would be wrong at one of them).

## Judgement calls
- Pocket balls first, free balls only when the pocket is empty (keeps the cart game working).
- Pocket balls get no accuracy pay (they already pay as TARGETs or on the green): no double dipping.
- Pool is shared by the crew, not per Rat: 4 Rats empty it sooner, they cannot take more. At 1-4 players the total
  is identical by construction (test `server 1P..4P`).
- 7% rather than 10%: the floor gives a slow day-1 Muni about 10%; after that it is ~7%.

## Economy check
Muni 4P seed 7 bot ladder, earned per shift (days 1-4): $351 / $1,756 / $4,940 / $4,701. Maximum pool at those:
$34.6 / $133 / $356 / $339 = 9.9% / 7.6% / 7.2% / 7.2% (a Rat firing ideal shots all shift, which also means not
working, so the real net is below that). Test `test/golf.test.mjs` runs an ideal shot for a full shift at 1-4 Rats:
total accuracy pay never exceeds the pool, and the pure test sweeps venues 0-5 with 400 perfect shots each.
No ladder re-run was needed: nothing in the bots hits free balls, and no price or goal card changed (presets unchanged).

## Tests / commit
`test/golf.test.mjs` (9 tests). See the git log for the commit.
