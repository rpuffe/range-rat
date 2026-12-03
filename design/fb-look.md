# Owner feedback lane `look`

Three owner notes from the dev playtest: dusk balls from the cart, brown water on Low, black sign on Low.
Rules and numbers: `web/js/lookrules.js` (pure, `test/lookrules.test.mjs`). Shot tool: `scripts/look-shot.mjs`
(headless Edge over CDP on its own RR_DEV server, pins the sky with `--k`, `--view cart|pond|sign`, `--at x,z,yaw,pitch`).
All shots are headless swiftshader, 1280x720, `design/shots/fb-look-*`, `before` is the commit this lane branched from.

## 1. "at sunset its a bit hard to see the ball when you are driving the cart"
What was there: since council round 11 balls got an emissive lift of 0.35 and x1.25 size past 15 m, but only for the
last 90 s of the shift (a hard switch), and nothing different in the cart, whose chase camera sits well back.
What I built (`duskLevel`, `duskBall`, `liftStep`; `drawBalls` in main.js):
- The lift now ramps in with the sky (`skyK`, so Night Range counts too) from k 0.5 to 0.85, and the old last-90-s rule is kept as a floor.
- In the cart the lift goes 0.35 -> 0.55 and the size boost x1.25 -> x1.7, and it applies to every resting ball past 4 m (not 15 m).
- Cost: nothing new. It is the same material emissive on the same instanced meshes, re-set only when it moves a 0.05 step.
Judgement calls: a marker mesh per ball was rejected (draw calls, and 800 balls). Emissive is white on all ball kinds, so kinds
lose a little tint at dusk; the kind colours still read in daylight when it matters for sorting.
Shots: `fb-look-balls-{before,after}-{low,high}-k{0.9,0.3}.jpg` (k 0.3 is noon: identical, proves no daytime change).
Tests: `test/lookrules.test.mjs` (level ramp, floor, cart vs foot, clamp, lift stepping).

## 2. "The pond and river are brown all the time in lower graphics settings."
What I found: the Low tier (Graphics Low, and Auto on Xbox) lights the creek as a textured Lambert and the pond as a Lambert whose
colour scuba.js drives from Pond Clarity (`waterLook`: clear teal down to murky brown, 0x5b5a2c). I could not reproduce brown in headless
Edge (swiftshader) at any time of day, on either tier, so I could not pin the exact cause on the console's GPU. Likely: sunset-warm
Lambert light on a mid-blue, plus clarity falling as balls sink (the murky end of the ramp IS brown), plus the pond bed showing through
a 0.78 surface. The fix removes all of those on Low rather than chasing one.
What I built (Low only; High untouched):
- Creek: unlit `MeshBasicMaterial` with the same streak texture (still scrolls at the current's speed), opacity 0.92.
- Pond: unlit Basic, a small ripple-sheen canvas texture drifting slowly (one texture, no per-frame work beyond two offset adds), opacity 0.9.
- scuba.js `applyTint` uses `lowPondColor(clarity)` on Low: clear 0x3bb4cc down to a darker blue 0x2a6f8a, never brown. Underwater fog is unchanged.
Judgement call: on Low a dirty pond is a darker blue, not brown. The Clarity meter on the board still tells the story, and brown stays on High where it is part of the joke.
Shots: `fb-look-pond-{before,after}-{low,high}-k{0.9,0.3}.jpg` (High is unchanged, shown as a control). Tests: `lowPondColor`/`lowCreekColor`/`isBlueish` in `test/lookrules.test.mjs`.
