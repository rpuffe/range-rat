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

## 2. The Xbox frame rate

**How it was measured.** `scripts/xbox-stress.mjs` (§3): headless Edge at 1920x1080, CPU throttled 6x, the Xbox user
agent, 45 s a scenario, the same machine for before and after. Headless Edge renders on the desktop GPU, which is not
throttled, so these numbers are the CPU side (the Xbox's weak spot in Edge); the GPU cuts below (render height, no MSAA,
no shadows) help the console more than they show here. Single runs are noisy: read ±10 % into any one cell.

**Where the time went (6x profile).** three.js's own per-object work (draw calls, `updateMatrixWorld`, program and uniform
setup), not game logic. So the cuts are fewer draws, fewer objects, and fewer DOM and texture writes.

**What changed.**
- A new **Xbox tier** (`perf.js`). Graphics "Auto" on an Xbox UA now means it: Low's cuts plus a 720-row internal render,
  4 full customers, a 20 m near radius, venue animation at 15 Hz, and **dynamic resolution** (`createDynRes`: the render
  scale steps down 0.1 at a time to 0.6 while a second averages over 22 ms, and back up 0.05 after 6 quick seconds).
- **Low** (and the Xbox tier) has **no shadows and no MSAA** now (owner: performance over looks). High is unchanged.
- **Fewer draws.** County yards merged into one mesh per look (`staticmerge.js`, 205 to 66 draws); the cart model's ~70
  meshes merged per colour; an ATV tyre's six knobs are one mesh; the crowd's stand-in figures are one `InstancedMesh`.
- **Less per-frame CPU.** The HUD prompt is worked out at 10 Hz and written only on change; the Board's 1024x512 canvas
  redraws at most twice a second on Low; the sky reuses its colours; `world()` is built once a frame, not once a ball.

**Before / after** (p50 / p95 ms, 6x, 1080p, Xbox UA; "before" is cde9ed0 where Auto meant Low):

| scenario  | before Auto (Low) | after Auto (Xbox tier) | draws before / after |
|-----------|-------------------|------------------------|----------------------|
| cart-muni | 68.5 / 173.6      | 41.8 / 75.0            | 416 / 147            |
| cart-club | 75.5 / 162.8      | 50.1 / 91.6            | 584 / 470            |
| club4p    | 69.1 / 154.7      | 58.3 / 100.1           | 185 / 207            |
| endless   | 99.6 / 177.7      | 58.4 / 100.0           | 397 / 231            |
| mowe      | 100.6 / 178.3     | 66.6 / 108.3           | 218 / 168            |

Worst frames went from 302-625 ms to 167-242 ms. No page errors or context losses in any run. Full rows (p99, worst,
long-frame shares, heap) for Auto, Low and High are in §2a.

### 2a. Full after rows (cd02d91, 45 s each, 6x, 1080p, Xbox UA)

p50 / p95 / p99 / worst ms, then the share of frames over 33 and 50 ms. No run logged a page error, a context loss or a
stalled loop. Heap after a forced GC grew 0.4-1.5 MB a minute (collected, no leak).

| scenario  | Auto (Xbox tier)              | Low                           | High                           |
|-----------|-------------------------------|-------------------------------|--------------------------------|
| cart-muni | 41.8/75.0/99.9/233 · 78%/36%  | 50.0/75.0/100/208 · 86%/42%   | 66.7/108.2/133.2/217 · 99%/72% |
| cart-club | 50.1/91.6/108.4/175 · 96%/53% | 58.3/91.7/108.4/250 · 99%/62% | 66.7/116.7/133.4/250 · 100%/94% |
| club4p    | 58.3/100.1/141.6/242 · 98%/64% | 58.4/91.8/133.2/233 · 99%/74% | 83.2/125/141.7/300 · 100%/98%  |
| endless   | 58.4/100/125/167 · 99%/74%    | 66.6/100/141.8/258 · 100%/78% | 83.3/133.4/158.4/217 · 100%/97% |
| mowe      | 66.6/108.3/141.6/208 · 98%/79% | 66.6/108.3/141.7/292 · 100%/81% | 83.4/133.4/166.6/217 · 100%/100% |
| washer    | 50.1/91.6/116.7/175 · 89%/50% | 50.1/83.5/125/192 · 93%/51%   | 75.1/133.3/158.5/225 · 100%/93% |

Before (cde9ed0), High: p50/p95 91/200 (cart-muni), 43/167 (cart-club), 84/220 (club4p), 110/194 (endless), 61/246 (mowe).
The washer scenario came with the washer lane and has no before row.

The cart-muni run's "scene objects 1125 -> 1275" is a one-off (the same in a 90 s run): the cart's view and the first
customers' looks are built after the clock starts. It sets the script's exit code; it is not a leak.

**Reading it.** Even after, a 6x-throttled desktop CPU is still at 15-21 fps. three.js's per-object cost is most of what
is left: the next cuts are the scenery group (60 draws), the cart's bullseye rings (12 circles a cart), the unmerged
root-level meshes (40-57), the Club tourney (39) and scuba (36) groups, and the glTF customers (33-72).

## 3. scripts/xbox-stress.mjs

Documented at the top of the file. `node scripts/xbox-stress.mjs` starts its own RR_DEV=1 server and a headless Edge,
runs every scenario (cart-muni, cart-club, club4p, endless, mowe, washer) and prints the table above; `--graphics`,
`--throttle`, `--secs`, `--calls`, `--profile`, `--leaks`, `--trail`, `--shot`, `--eval` and `--json` are the knobs.
Exit code 1 on errors, context losses, stalls, or scene or heap growth (the growth check can flag a one-off build-up in
a short run; read the "grew:" line). Harness notes: a fresh headless Edge hides its first game page ~7 s in, so it opens
and drops a warm-up page first; each scenario gets its own window; socket resets are survived.

## 4. smoke.mjs's boss beat

The beat now looks the mower root up on every poll (a root found once was stale after a rebuild), and the browser gets
the anti-throttling flags, so an occluded window no longer drops to ~1 fps. It waits on the server's own boss state, so
it does not care what starts the fight. Not run here (headful, the shared window).

## Commits
- cde9ed0: the cart crash fix, guardFrame / guardContext, the stress script.
- 6722995: the Xbox tier, dynamic resolution, Low without shadows or MSAA, the merges and per-frame cuts.
- cd02d91: stress-script harness fixes.

## More judgement calls
- Auto on an Xbox now means the Xbox tier (was Low). `test/perf.test.mjs` was updated to say so (owner-directed design).
- Low lost its shadows (was: shadows at half rate). High still has them, and Auto still steps them off on a PC.
- MSAA is chosen when the renderer is made, so switching Graphics to High mid-session keeps no MSAA until a reload.
