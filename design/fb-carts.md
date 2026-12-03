# Owner feedback: the carts lane

Four notes from the owner's dev playtest. "Level 2" is read as the second venue, the Range Club (venue 1).

## 1. "we should add the option to buy 2 golf carts in level 2"
- The cart row's tier 3 ("A second cart") was Stadium-only (venue 3, $300,000). It is now `minVenue: 1` and **$15,000** (x2.2 for four Rats, so $33,000), the Club's money. Crew-wide: one purchase, a fleet of two. Autopilot stays tier 4, a Stadium tier at $250k (test/shop.test.mjs's rule that costs rise already exempted it).
- Judgement: $15k sits between the Back return ($12k) and Pond works tier 2 ($15k). Cheap enough to be a Club-day-2/3 buy, dear enough to be a choice. The goal card's `cart2` stays on the Stadium card (a crew that already owns it just ticks it).
- Tests: test/cart.test.mjs (fleet price and venue), test/cartslane.test.mjs. Commit "Carts 1".

## 2. Square balls
- Fewer: the square is a fixed 2.5% slice of `pickKind` (r 0.10 to 0.125). It was 15% at the Muni and 5% at the Club.
- Distinct colour: orange (`SQUARE_HINT.COLOR`, 0xff6a1a), where it was white like a range ball.
- A clear signal: when a driven cart's reels roll over one it cannot take, a tiny world float says "too square" over the ball (`board.floatText`, not the centre text; once per ball per 8 s, at most one per 2.5 s). Rules in web/js/squarehint.js.
- Tests: test/squarehint.test.mjs; test/kinds.test.mjs and test/feel.test.mjs encoded the old shares and were updated. The Club seam golden was re-recorded for this one cause (restore the 0.15 band and e653c779 comes out again). Commit "Carts 2".

## 3. "we need a bridge on both sides of the river for the cart"
- The creek has two branches (in: left net to pond; out: pond to the Grate). Only the out branch had a cart bridge. Added `cart2`, "the West Bridge", across IN seg 2 at (-23.65, -65), same size as the Bridge (6 x 5 m). The cart can reach the back of the range by either one alone (flood-fill test in test/cartslane.test.mjs). The Plank and Stones stay foot-only. terrain.js draws any `cart` bridge the same way.
- Seam goldens (ball landings, cart grid, Muni crew run) were re-recorded: balls that fell in the creek there land on the deck now. One cause each.

## 4. ATV / duck option
- New shop row `amph` ("ATV / duck kit"), crew-wide, shown once the crew owns a cart (`needs: 'cart'`, Club and up). Tier 1 **ATV tyres** $6,000: every cart drives straight across the creek. Tier 2 **Duck floats** $20,000, from Club day 2 when the pond fills: the pond too. "The river, then the pond", as asked.
- Rules: `cartBlocked(world.amph)` (map.js) lifts the creek block at 1 and the pond block at 2. Rock, tractor, kerb and nets still stop it. Afloat (`cartAfloat`) the cart paddles at 60% speed, on the server (`driveTo`) and the client (`stepCart`). `world()` carries `amph` on both sides.
- Look (web/js/cartamph.js, called from props.js): fat knobbly tyres and a snorkel at tier 1; yellow pontoons and a rubber duck on the roof at tier 2; it bobs and rings the water when afloat. No kit: the old cart model, untouched, including `?classic`. Shots: design/shots/fb-carts-duck-creek.jpg, fb-carts-west-bridge.jpg.
- Autopilot carts use the same `cartBlocked`, so a kit cart harvests across the creek too.
- Not done: no cart mud rinse in the water (the shop lane owns cart state), and no new PA line.

## Shipping and presets
Prices and goal cards: only the cart price/venue changed and a new shop row was added; no goal card changed. The presets are saves, so none were regenerated (see the report). Items were committed separately; they went out in one preflight/push pair to save the serialised preflight queue.
