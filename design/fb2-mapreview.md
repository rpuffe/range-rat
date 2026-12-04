# fb2-mapreview: the map design review and its small fixes

> Owner: "For the map layout, we should get a map design expert to look at it, and suggest fixes. Dont do anything overly
> hard or game breaking, but we should make adjustments. the expert should look at ALL levels/upgrades, and make
> recommendations."

The review itself is in `design/map-review.md`. It covers every venue, the ranked list R1 to R16, and the Handoff to the
layout, carts and dive lanes. This file logs what I built from it.

## R9: the fence's cart gap now runs to x 37.5
- **Problem.** The second cart's spot is `CART.PARK2` (35, 10), but the gap in the fence was x 28 to 34.5. The post at
  x 35 stood in the middle of the cart, and the rail ran through its reels (`fb2-map-club-cartpark.jpg`).
- **Built.**
  - `spruce.js FENCE.gaps` is now [28, 37.5], the repair shed's width (`GARAGE.SHED`, x 28.5 to 37.5).
  - A new `FENCE_RUNS` lists the solid stretches. `scenery.js` lays its posts, rail and gravel from `FENCE` and
    `FENCE_RUNS`, and so does Spruce up's paint and bunting (`views/spruce.js`). Before, there were three hard-coded
    copies of the gap.
  - After: `fb2-map-after-club-cartpark.jpg`. Both carts sit in the gap, and the next post is at x 37.5.
- **Judgement.** I took the gap to the shed's edge and not wider, so the fence still frames the cart park.
- **Test.** `test/spruce.test.mjs` "map review R9": both parked carts are inside a gap with no post under them, no run
  crosses a gap, and runs plus gaps make up the whole fence.

## R2: crossing markers at every bridge
- **Problem.** At the Muni the creek is dry gravel, and the decks sit 0.2 m proud. From the yard you cannot see the one
  vehicle crossing (`fb2-map-muni-eyebridge.jpg`). Walkers can wade, but a new cart driver can't find the bridge.
- **Built.** `web/js/wayfinding.js crossingMarkers()` is pure and unit-tested.
  - Each cart bridge (the Bridge and the West Bridge) gets four red-and-white gateposts with orange pennants, 4.2 m
    tall. They stand at the span's corners, past the ramps and 0.6 m outside the deck.
  - Each foot crossing (the Plank and the Stones) gets two blue-and-white posts with white pennants, 2.8 m tall.
  - `terrain.js` bakes them into the existing `bridges` mesh, so there is no new draw call or material.
  - After: `fb2-map-after-muni-eyebridge.jpg` (the posts read 90 m out) and `fb2-map-after-muni-bridgeclose.jpg`.
- **Judgement calls.**
  - The posts are scenery: not solid, and nothing in the sim knows about them.
  - The pennants are still (baked), not fluttering. Animating them would cost per-frame work.
  - I used different colours for cart and foot crossings, so a driver learns "red and white means my bridge".
- **Tests.** `test/wayfinding.test.mjs`:
  - the post count per crossing;
  - every post stands on dry fairway at venues 0, 1 and 5, off the deck, out of the channel, in the field and beside
    its own crossing;
  - a cart driving straight over either cart bridge, anywhere in the deck's middle 2.5 m, never comes within 0.8 m of a
    post.

## R3: MOW-E's shed
- **Problem.** The Boss and the tame runs start at `MAP.MOWER_SHED` (-58, 4). During the build-up `mower.js` rattles a
  door 2.2 m east of it, but no building stood there: a door hung in the air in an empty corner
  (`fb2-map-club-mowershed.jpg`).
- **Built.** `wayfinding.js MOWER_SHED_BOX` describes a 6.3 × 5.6 m shed around the start point, open to the east, with
  the door in its east wall.
  - `terrain.js` bakes it into the existing `rock-and-tractor` mesh: floor slab, walls, a lintel over the doorway with a
    hazard stripe, door posts, and a roof with an overhang.
  - It shows at every venue (it is a groundskeeping shed). After: `fb2-map-after-club-mowershed.jpg`.
- **Judgement call.** It is not solid to carts. `test/seam.test.mjs` pins `cartBlocked` at venues 0 and 1 as a golden
  grid, and nobody drives into that corner. Walkers pass through it, as they do every building in the yard.
- **Tests.** `test/wayfinding.test.mjs`:
  - MOW-E's start is inside the shed, and `mower.js`'s door x is on its open east face;
  - the shed is inside the left net and the yard, more than 4 m from the last wing bay and from the Lift;
  - `cartBlocked` is unchanged across its footprint.

## Perf (headless Edge, CDP CPU throttle ×6, SwiftShader, 1280×720, High, club4 with two carts)
Draw calls and triangles are the numbers that matter here. SwiftShader frame times are dominated by software
rasterising and vary by about ±10%.

| View | Before: calls / tris / avg ms | After: calls / tris / avg ms |
|---|---|---|
| Field from the yard (10, -20) toward the bridges | 152 / 217,143 / 218 | 153 / 220,651 / 238 |
| The hub from the field | 407 / 250,128 / 292 | 402 / 250,280 / 299 |
| The wing corner toward the mower shed | 108 / 184,426 / 192 | 108 / 188,386 / 203 |

- No mesh or material was added: the markers and the shed are vertices in two meshes that were already drawn every
  frame.
- The ±5 calls between runs come from customers and balls, not from these changes.
- About 3.5k triangles were added. There is no per-frame work.

## The coordinator's ask: the repair shed (`7f4d1ec`)
Reviewed in `map-review.md`, under R4 and R16; I did not move the shed.
- From spawn and the return, the shed is easy to find.
- From the field it hides behind the Board, the mast and the tube. My suggestion is a tall roof sign or mast (S, the
  carts lane's call).
- The Stadium jumbotron's right leg comes down through its roof (R4, handed off with the fix).

## Survey method
- A scratchpad script: one `RR_DEV=1` server and one headless Edge.
- `POST /api/dev/crew` with each preset plus the map-changing rows maxed.
- The camera is placed by wrapping `camera.updateMatrixWorld` in `?debug`. Note: setting `scene.fog = null` breaks the
  render loop, so push the fog out instead.

## Round 2: the handoff items, after the layout lane
The coordinator gave this lane the handoff items once the layout lane had shipped (`d422078`, `3d3462d`, `2ef6c3f`).
Rebased onto it and re-checked (shots `fb2-map-v2-*.jpg`).

- **R4, built.** The jumbotron moved from z 14 to z 16.2 (`signs.js JUMBO`, used by `venues.js` and the `jumbo` sign).
  - Judgement call: 16.2, not the 17.5 the review first said. The shed's back wall is at z 15.4; the legs are 0.6 deep, so
    16.2 clears it with a 0.5 m margin. The promotion reveal camera stands at (20, 6, 22) and looks back at (18, 2.5, 8);
    the further back the frame goes, the closer it gets to that camera.
  - Checked by projecting the posts through both reveal cameras: the Board reveal keeps them out of the middle band, and in
    `REVEAL_POS` the left leg stays where it was (about 60% across) and the right leg leaves the frame.
  - Test: `wayfinding.test.mjs` R4 (the legs clear the shed's footprint plus its front eave, and the sign moves with the
    frame).
- **R16, built.** A striped red-and-white mast with a gold ball and a red-and-gold pennant, about 11 m tall, on the shed's
  back-right corner. It is in `garageview.js shedParts()`, so it is merged into the shed's one mesh: no new draw call, about
  300 triangles, shown and hidden with the shed. Judgement call: a mast, not a wrench sign: no text, so it cannot promise
  anything the shed does not do, and it echoes the return's ball-on-a-tee.
- **R11, built.** The dive lane's Gary's Grotto opens off the pond's east wall under water. Two teal-and-white posts with
  pale-gold pennants flank the mouth on the bank (`wayfinding.js caveMarkers`), baked into the wet rails mesh, so they come
  with the water and are never by the Muni's drained pond.
  - Judgement call: on the bank, not a buoy on the water. A buoy would float over the swim route, and the bank posts use
    the same "go between these" language as the crossing gateposts.
  - The creek comes in at about -30° from east, so the south post sits at 16° (the mouth is ±15°), 1 m past the rim: 0.6 m
    clear of the creek's water. Test: `wayfinding.test.mjs` R11.
- **R1, R10: fixed by the layout lane.** **R5, R8: clear after it**, so no change. The cart lane x 30 to 35 is open from
  the cart gap to the field; the tube's last post (36.5, -0.8) is outside it. Judgement call: no painted stripe for R5,
  because it would be one more decal draw call for a lane that already reads.
- **R12** stays an owner question (KITCHEN vs SNACK SHED: player-facing naming). R7, R13, R14 and R15 stay "later".
- Perf: nothing in round 2 adds a mesh or a material; the vertices go into the jumbotron's group (moved, not added), the
  shed's merged mesh and terrain's wet rails.
