# fb-pond: the pond dive (owner feedback)

## Item 2: "if you are in the pond, you shouldnt get hit by a ball"
**Built.** `server/crew.mjs`, ball-vs-player loop: a Rat (or helper) with `p.diving`, `p.creekDiving`, or standing inside the pond circle (`inPond`) is skipped, so a ball passes through (no knockdown, no spill, no bounce). Checking `inPond` as well as `diving` closes the one-tick gap before the server flags a Rat as wet.
**Judgement calls.**
- The creek dive counts as "under water" too: same rule, same reason.
- Other knockdown sources (mower, cart, Gary's cart, customers falling off the deck) are NOT gated. Carts and Gary can't enter the pond (they're stopped at its edge), the mower's pond pass already drops its own pocket, and the owner only asked about balls. `knockDown()` itself is unchanged.
- Balls that land in the pond still sink as before.
**Test.** `test/scuba.test.mjs`: "owner feedback: a ball through a Rat in or under the pond ..." (fails without the fix).

## Item 1: "The diving in the pond, we should make this cooler, like the pond is deeper."
**What was already there** (so not rebuilt): caustic net on bed and wall, six light shafts, silt motes, breath bubbles, kelp, fish, a tinted fog that thickens in the Deep End, torch glints for lead and gold.
**Built.**
- A deeper bowl: `POND.BOTTOM` -1.1 to -3.0 m, Deep End floor -4.5 to -8.5 m (`sim.js`, `dive.js`; the mirrored `PD_POND`/`POND_DEEP.SHELF` follow, pinned by tests). The wall, bed, kelp (taller), wall caustics and light shafts (now long enough to reach the bed) scale to the new depth in `scuba.js`.
- A descent that reads as depth (`main.js`): on entering the water the eye sinks from the surface to the bed over about 1.5 s with an ease-out, instead of snapping to the shelf. Surfacing is unchanged.
- Depth-aware water (`dive.js waterLook(clarity, x, z, y)`): the deeper the eye, the darker the tint (toward near-black blue) and the shorter the fog distance (up to 30 percent, stacking with the Deep End's halving). `scuba.js` passes the eye height.
- Balls glinting on the bottom: plain sunk range balls now wink silver within 8 m in any direction (nearest 16, `scubafollow.pickSparkles`, one extra `Points` draw, the same glint shader with a `SILVER` define). Lead and gold keep their gold torch glints.
**Low graphics.** No new always-on cost: the sparkles run at 10 Hz and are cut to 6 points on Low; shafts stay off on Low; the descent and fog changes are free.
**Judgement calls.**
- Kept the bed flat at one depth (not a sloped bowl) so every server and test rule that rests balls at `POND.BOTTOM` stays simple; the Deep End is the "deeper still" part.
- Did not touch the surface height (y 0.03), the pond centre (-12, -78) or radius 8, so the `carts` lane's amphibious ATV footprint is unchanged. What changed is only the bed depth; the ATV drives on the surface, so nothing for it to adapt to.
- Seen from above the pond is still a flat teal disc (not shaded darker toward the middle); left as-is to keep the water material alone.
- Existing saves keep only the sunk-ball count (`pondSunk`); the balls are re-created at `bedAt` on load, so nothing migrates.
**Shots** (headless Edge, club2 preset): `design/shots/fb-pond-before-*.jpg` vs `fb-pond-after-*.jpg` (shelf, looking down, towards the Deep End, in it). The after shots show the far wall and a surface a long way overhead, with shafts; the Deep End is nearly black.
**Tests.** `test/scuba.test.mjs`: the Deep End pins updated to -3 / -8.5 (old numbers encoded the old depth), plus "the pond is deep", "water darkens with depth" and "plain sunk balls sparkle".
