# Wave 2, the perf lane: the cart crash and the Xbox frame rate

The owner: "huge problems with the cart, the game seems to crash periodically when driving. Gameplay like framerate
are way way way way worse especially on edge on the xbox. Prioritize performance even if graphics get worse."

## 1. The cart crash (fixed)

**Root cause.** The carts lane's square-ball hint (8b219ec) calls `squareHint(b, now)` inside `driveCart()` in
`web/js/main.js`, but main.js only imported `createSquareHint` and never made the instance. The first time the cart's
reels rolled over a square ball (2.5 % of range balls, orange), `driveCart` threw `ReferenceError: squareHint is not
defined`. `frame()` asked for its next frame on its last line, so that one throw stopped `requestAnimationFrame` for
good: the picture froze while the server played on. That is the "crash while driving", and why it was periodic (it
waits for a square ball under the reels). Found by `scripts/xbox-stress.mjs` on its first cart-club run:
`[frame] ... ReferenceError: squareHint is not defined at driveCart (main.js:1413)`.

**Fix.**
- `const squareHint = createSquareHint();` in main.js.
- `web/js/glguard.js` `guardFrame()`: main's frame now asks for the next frame *first*, runs the body in a try/catch,
  still renders the scene on a throw, and logs each distinct error once. Any future throw in a frame is a logged
  glitch, never a frozen game.
- `guardContext()`: a lost WebGL context shows "Graphics reset. One moment...", drops to Low graphics once restored
  ("Back. Graphics set to Low."), and reloads the page after 6 s if it never comes back (the seat rejoins from
  sessionStorage like any refresh). three.js already calls `preventDefault()` on the loss so a restore is possible.
- A test (`test/glguard.test.mjs`) pins the instance and, generally, that every `createX` imported into main.js and
  called as `x(...)` is defined.

**What else was checked (no crash, no leak).** 4-minute drives at Muni (both cart bridges, 4 laps) and at the Club with
the ATV / duck kit (creek wade, pond paddle): no page errors, rejections or context losses besides the above. Heap after
a forced GC grows ~0.6-1.2 MB a minute and is collected (no leak). `renderer.info.memory.geometries` climbs ~20 a minute
at first; `--leaks` traced every one to a geometry made earlier and uploaded the first time it is seen (customer looks,
the cart's mud splotches as mud rises), not to anything created and dropped. Scene object counts stay flat.

## Judgement calls
- The context-loss note is two short TOASTs (not centre text that blocks); Low after a restore is for the session only
  (the saved Graphics setting is untouched).
