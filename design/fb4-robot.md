# fb4-robot: GERALD, the range robot

## What the owner said

> "can we also add a robot that helps crank the ball washer, and walksa round and sprays stuff? this should be an
> expensive upgrade, like the self driving cars."

Later, about animation: give it real, readable, cheap procedural animation (walk, crank, spray, idle, and personality
beats), skipped or simplified on Low and far from the camera.

## What shipped

### 1. The row: GERALD, range robot (Machines tab)

- `web/js/robotrules.js` `ROBOT_ROW`: id `robot`, one tier, **$300,000** (×2.2 for four Rats, like every crew row), **Stadium
  on** (`minVenue: 3`), `needs: 'washer'` (nothing to crank without one). Listed in `sim.js` SHOP after the pressure
  washer row; `shoprules.js` puts it on the Machines tab.
- Judgement call, price and place: the Autopilot (the self-driving carts) is the cart row's tier 4 at $250,000 at the
  Stadium. Gerald sits beside it, a little dearer ($300,000), at the same venue, so it is "expensive, like the self
  driving cars". A row of his own rather than a washer tier 4: the washer row's tiers change the ball price, and a robot
  that also walks and sprays is not a better washer.
- Shop text (true to the code): "Cranks the ball washer at a third of a Rat's speed. Never knocked down. He stops for
  Rats." The spraying is not in the text because it is not built yet (see "Left to do").

### 2. Who he is

Gerald: a lanky, upright cream robot with a Corporate-blue band, a screen face with two cyan eyes, an orange antenna
light, a GERALD chest badge, a grey water tank on his back, stubby legs and big feet. MOW-E is a low, wide, angry
mower; Gerald is a polite butler who speaks about himself in the third person. Lines (each ≤ 8 words, in the feed, at
most one every 40 s per client):

- first crank of a shift: `Gerald: "Cranking. Please hold."` / `Gerald: "Turning the handle. Gerald loves handles."`
- stopping for someone: `Gerald: "Excuse me. Gerald coming through."` / `Gerald: "Pardon. Gerald will wait."`
- the purchase reveal (upgradevis, through the centre arbiter): "Meet Gerald, your new range robot." with the beacon on his
  dock.

### 3. He helps crank (server: `server/venues/robot.mjs`, rules: `robotrules.js`)

- When **6 or more** dirty balls wait in the hopper (`ROBOT.CRANK_AT`), he walks to a free handle and cranks until the
  hopper is empty. A handle is taken when a Rat stands within 1.8 m of it or cranked it in the last 0.4 s; he keeps his
  side while it stays free, moves to the other one when a Rat takes his, and waits when both are taken.
- **The numbers:** Gerald cranks **0.8 balls a second**. A Rat cranks up to 2.5 (1 just holding the handle). So he is
  about a third of a Rat at full spin and slower even than a Rat who just holds the handle; a Rat on the other handle
  still adds all of theirs. With Brent (the industrial washer, 5 a second) he adds 16%; with the hand-crank washer he is
  the slow background crank that keeps the hopper from piling up while everyone is out in the field. Judgement call:
  help, not a replacement. The crew's own cranking stays three times better.
- His crank goes through `crew.washBalls(n, 'robot')` (the same pay path as a Rat's crank), and he marks his handle in
  `crew.cranking`, so the washer's handle spins at his rate on every screen.
- He walks round the washer's box (never through it) going from one handle to the other (`viaWasher`).
- When the hopper empties he **lingers at his handle for 12 s** (`ROBOT.LINGER`), head swivelling, and cranks again
  the moment a ball lands; then he walks home. Without this, Brent (5 a second) emptied the hopper in a second and
  Gerald paced dock-to-washer every few seconds (seen in the Low-tier check).
- No crank when the washer is broken (a breakdown), outside the working shift, or with no washer.

### 4. A good co-worker

- **Never knocked down.** He is not in `crew.helpers`, so ball hits, carts, Gary's cart and MOW-E never touch him.
  Judgement call: a robot that falls over would just stop helping; the comedy is in the hop and the lines instead.
- **Stops for people:** anyone on foot (Rats not driving, down or diving, and the teenagers) within 1.8 m and in front
  of him: he waits (the startled hop and an "Excuse me"). After 4 s of waiting he side-steps to his right for a second
  and tries again. Someone standing right in him (closer than 0.6 m, a Rat on his handle) doesn't stop him: walking
  off is the fix.
- **Cheap:** stepped on the server at 20 Hz with a re-plan every 1 s (`ROBOT.REPLAN`); the snapshot is
  `s.mods.robot = { x, z, yaw, m, s }`, ~60 bytes, null until owned. The client allocates nothing per frame.

### 5. The look and the animation (`web/js/views/robot.js`)

The torso (body, band, hip ring, tank, shoulder hubs, badge) is merged by `staticmerge.js`; the head, the two arms and
the legs are groups. Every animation is a transform on one of those:

| state | what moves |
|---|---|
| walk | legs swing ±0.55 rad, the body bobs 5 cm and waddles ±0.07 rad |
| crank | the left arm reaches level to the handle's hub; its wrist turns with the washer handle's own angle (`washer.js` `CRANK_ANG`, written by the washer's tick), so his grip rides the knob |
| spray | (ready for the spray part) the right arm pitches its yellow nozzle at the target, a mist cone pulses |
| idle | the head swivels slowly, the eyes blink every 2.5-5.5 s, the antenna light stays on (it blinks while he works) |
| wave | a Rat within 3 m while he walks or idles: the right arm goes up and wags (once every 10 s) |
| startled hop | he switches to waiting: a 25 cm hop, both arms up, wide eyes |
| happy spin | something he sprayed comes clean (`spotless` / `washed` events by `robot`): one eased full turn |

On Low graphics, or further than 40 m from the camera, only his position and heading move.

### 6. Checked in headless Edge

A scratch CDP script (`scripts/cdpkit.mjs` openPage, `stadium1` with `robot: 1`):

- Hand-crank washer: he waits at his dock until the hopper reaches 6, walks to the R handle (about 1.5 s), cranks at
  0.8 (the snapshot's `rateR` is 0.8, so the handle spins at his rate). A Rat pinned on his handle: within 4 s he is
  cranking the L handle instead, having walked round the washer. 0 page errors.
- Bought mid-shift (`{t:'buy', id:'robot'}`): he appears at his dock, the reveal beacon stands over it
  (`design/shots/fb4-robot-buy-reveal.jpg`), and he goes to work. 0 centre overlaps.
- Low graphics with Brent: he cranks, lingers, goes home; position only, no limb animation. 0 page errors.
- Shot sequences: the crank from behind (`fb4-robot-crank0..2.jpg`, his arm on the far side reaching the handle) and
  from the field side (`fb4-robot-front0..2.jpg`: badge, eyes, the crank arm out to the hub); Low:
  `fb4-robot-low-crank0.jpg`. The spray sequence waits for the spray part.
- Draw calls in the same view, Gerald shown vs hidden: **308 vs 300** (11 meshes: the torso, head, eyes, bulb, two arms,
  wrist, mist, two legs; one vertex-coloured material, each moving part merged to one draw).

## Perf

`node scripts/xbox-stress.mjs --scenarios endless,washer --secs 40` (6× CPU throttle, Xbox UA), origin/main in a scratch
worktree vs this branch with the new `--up '{"robot":1}'` flag (it gives a preset an upgrade it lacks). The machine was
at 100 % CPU with the other wave-4 lanes' tests and browsers the whole time, so every number swings ±40 % run to run;
the A/B was interleaved to share the noise:

| run | endless p50 / p95 (ms) | washer p50 / p95 (ms) | errors |
|---|---|---|---|
| main #1 | 38.7 / 159.1 | 57.5 / 216.7 | 0 |
| Gerald #1 | 78.2 / 157.7 | 59.1 / 159.8 | 0 |
| main #2 | 95.7 / 194.4 | | 0 |
| Gerald #2 | 60.1 / 130.4 | | 0 |
| main #3 | 76.2 / 130.4 | | 0 |
| Gerald #3 | 89.2 / 150.0 | | 0 |

No difference shows above the noise (main ranges 39-96 p50, Gerald 60-89). The washer scenario is at the Club, where
Gerald doesn't exist (his view is created from venue 3), so it is unchanged by construction. What he costs, measured
directly: **+8 draw calls** when he is in view (308 vs 300, the same frame with him hidden), 11 meshes, no lights, no
shadows, no per-frame allocation; limbs not animated on Low or past 40 m. Server: one walk step and one free-handle check
a tick, a re-plan a second, a ~60-byte snapshot. The baseline table in the wave rules (endless 50 / 89) could not be
reproduced on this loaded machine by main itself.

## Tests

`test/robotrules.test.mjs`: the row (venue, price next to the Autopilot, crew scaling, needs a washer, Machines tab),
the crank as help (under half a Rat, under a held handle, exactly 0.8 a second over 10 s), the free handle (a Rat
standing at or cranking a handle; his own crank doesn't count; both taken), facing the washer, round the washer, when he
cranks, blocked in front only, walk / wait / step aside, and every line ≤ 8 words.

## Left to do

- **Spraying.** The spray lane (fb4-spray) is building the one list of "things that need spraying"
  (`web/js/dirtrules.js`); it had not landed on origin/main when this shipped. The plan, so as not to build a second
  registry: build `collectDirty`'s `src` on the server (fixtures' mud, the carts, the washables registry's weird things),
  pick the most worthwhile entry in the yard (z > -12) that no spraying Rat is near (the claim idea), walk to 3.5 m and
  spray it through `crew.wash` / the washables registry at half a plain nozzle, never `mower`. The view's spray arm and
  mist are already in.
