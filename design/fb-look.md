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
