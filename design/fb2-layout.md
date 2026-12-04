# fb2-layout: RAT CORNER, a calmer entrance, golfers 2 m further out

## What the owner said
- "All the new fancy things we added for entertainment like the hat rack, we should put those on the right side of the map, on the far side of the kitchen so we can play with them and make them easy to find. make sure they are oriented correctly so it makes sense to players."
- "its really crowded by the entrance, we should move the pretty stuff around more. we should move the golfers a little further into the range, so we have more space to walk behind them."

## 1. RAT CORNER (the fun corner)
A paved plaza east of the snack shed (shed x 42), inside the fence: x 50.6..63, z 0.2..9, reached by a path from the shed's yard
(x 44..50) through a signed green arch, "RAT CORNER / Come and play", facing west (the way you walk up). The constants live in
`web/js/cabin.js` (`CORNER`, `TOYS`); the drawing in `web/js/views/cabin.js`.
- Hat stand, radio, Dimples the mascot and the flag pole moved from the yard by the gate (x 1..9, z 7.6) to an arc round the plaza's
  middle. Each toy's front (local +z) faces the arch (computed from `CORNER.ARCH`), so the mascot's face, the radio's dial and the hat
  stand meet you as you walk in. The Ⓐ trigger is `toyAt()` on the same `TOYS` spots, so the triggers moved with the props. Toys are
  client-only (nothing about them is on the server: grep `server/` finds no cabin position), so no server change.
- The Spruce-up fountain (a Club tier) is the plaza's centrepiece (`FOUNTAIN` = the plaza middle), off the gate.
- The sign, floor and path only exist once a toy or the fountain is owned (two draw calls, built lazily); a crew that never buys pays nothing.
- Landmark: the arch, plus the 6.5 m flag pole once bought. Judgement call: the sign says "Come and play" and names no feature
  (nothing unbuilt is described).
- The Members' Bell is left at the return: it is a timed bonus-round control tied to the return and the board, not a toy.
- Leave-room notes: nothing new in x 26..42 (the cart park and wash pad), and nothing by the pond (the dive lane's cave).
  `design/fb2-carts.md` was not on origin/main when I shipped; the corner is clear of the cart gap (x 28..34.5) by 15 m.

## 2. Entrance decongested
- Gone from the gate: the four toys, the fountain (was at -13, 15), two yard lamp posts (2.5,7 and 9,7 -> -12,7 and 15,7), the
  yard-side arch planters, two of the eight Spruce lamps (now three pairs, staggered clear of the scenery lamps), and the benches and
  bins (18, -14, 48 / 20.5, -9, -16.5, 45.5) which are spread along the fence: benches -40, -24, 47; bins -37.6, -22.5, 14, 50.5.
- Spruce flower beds spread (`BEDS` in spruce.js: -60..-20 every 10, 47, 61) instead of three of them within 12 m of the gate.
- Shadow blobs in props.js follow the moved benches and bins.

## 3. Golfers 2 m further into the range
`web/js/bays.js` now owns `LINE_Z = -2` (the mat centre, was 0), `TEE_Z = LINE_Z - 0.4` (feet and ball start, was -0.4) and
`WALK_Z = LINE_Z + 2.2` (the customers' walkway, was 2.2: it kept its offset, so the strip between it and the yard is 2 m wider and
the Rats' walk behind the golfers is 2 m deeper). Everything tied to the line reads those:
sim `BAYS` (the two crew bays), `launch`, `swingLaunch`, `leadLaunch`, the mat fixtures (mud, hose reach), customers' `PLAY_Z` /
`APPROACH_Z` (so pathing, ball return buckets, the wing's walkway, the Upper Deck's stairs are unchanged), mat meshes and numbers,
the Club awning, posts and dividers (`venues.js`), mud decals, Gary's clipboards, mat-number signs and sign viewers, nudge/tip/morning
targets, `today.js` and the poach bay. The ball return (27, 1.8), the washer, the dispenser and the basket did not move.
Camera framing: nothing is tied to the line except the morning arrow (fixed).
- Tests: `node --test test/` green. Re-recorded for ONE cause (LINE_Z = 0 gives the old fingerprints back): the four seam GOLDENs
  (landings Muni `b432226e`, Club `ee2bce95`, the net-catch slice is exactly 2 m further -z, crew runs `39024192` / `510aa182`,
  snags-off `e5570783`). Tests that hard-coded z 0 / -0.4 / 2.2 now read the constants; the cabin test is rewritten for the corner.

## 5. Perf
No per-frame work was added. Draw calls (when everything is owned): the four toys 23 -> 6 (merged vertex-coloured meshes; only the
thrown hat, the mascot, and the flag cloth are separate), the fountain 5 -> 2, plus 2 for the plaza and arch = about -18. Scenery is
already instanced. Not measured at 6x CPU throttle: the machine's headless Edge renders on software GL (250+ ms frames), so only
call counts are meaningful here; the perf lane owns frame-rate measurement.

## Shots
`design/shots/fb2-layout-{before,after}-overview.jpg`, `-{before,after}-entrance.jpg`, `-corner-approach.jpg`. A `?debug` hook
(`rr.shotCam(camera)` in main.js's frame, one optional call) places the camera for overview shots.

## Left / notes
- `design/map-review.md` (the map expert's handoff) was not on origin/main when I shipped, so none of its items were folded in. The carts shed (GARAGE.SHED, x 28.5-37.5, z 10-15.5, outside the fence) was checked: nothing of mine is in it.
