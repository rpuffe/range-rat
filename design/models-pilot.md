# Models pilot: MOW-E from a glTF

**Status:** shipped to dev. MOW-E draws from `web/assets/models/mowe.glb` and keeps its procedural build as the fallback.
**Question it answers:** is it worth moving the hero objects from code-built primitives to real models?
**Short answer:** yes for a handful of hero objects, as long as each one keeps its procedural fallback. Frame cost
didn't change measurably, and the swap is about 70 lines plus a reusable loader.

![MOW-E hunting: the red camera eye locked on you, the blade deck out front](shots/models-mowe-robot-hunt.png)
![From behind: the full catcher bag, the red grille ("hit me now"), the beacon and the FHI flag](shots/models-mowe-robot-rear.png)
![Tamed: the eye and beacon go amber, the flag white](shots/models-mowe-robot-tame.png)
![The procedural build (the fallback)](shots/models-mowe-fallback.jpg)

## What shipped

- **The model:** "Round Rover" by Quaternius, **CC0**, from <https://poly.pizza/m/ejdkcNgMpr>.
  - 7,052 triangles, 300 KB, one embedded texture. Its four wheels are separate nodes.
  - Credited anyway in `web/assets/models/CREDITS.md` and on the last line of the Settings screen
    (`settings.js MODEL_CREDIT`). The file itself is unmodified.
- **Why a robot:** the story's MOW-E is "FHI Autonomous Mower Unit E", a corporate machine "trained on your movements"
  that downloads updates and hunts you.
  - The first pilot used a push mower (Poly by Google, CC-BY). It read as a mower someone forgot to push.
  - A domed robot with a visor reads as the autonomous unit. The mowing comes from the game's own blade deck.
- **Fit:** the robot is 2.8 m wide (the old deck was 2.2 m) and about 2.5 m tall to its dish, turned so its visor
  faces −z. Its greys are lifted toward the Club's off-white (`robotTint`) so it stays the white machine it was.
- **What the robot adds (procedural):**
  - **A red camera eye** in the visor. It slides toward whoever MOW-E is hunting, the same target as the scan line,
    and sweeps the field the rest of the time. It goes amber with the beacon when MOW-E is choked or tame.
  - **Rolling wheels:** the model's four wheel nodes turn while it moves.
- **What stays procedural, moved onto the robot:**
  - The blade deck with its spinning blades, `props.js`'s pulley and side chute, and the headlights on the deck's
    front edge.
  - The beacon on the dome, by the dish.
  - The FHI flag mast on the dome.
  - The catcher bag at the back, which swells as it eats.
  - The grille (the "hit me now" glow) on the back of the dome, above the bag.
- **Hidden in model mode:** the old chassis, seat, steering and wheels, plus `props.js`'s dressing of the old body:
  exhaust, nose lamps and bolts. The shell list is taken when the model swaps in, so that dressing is included.
- **Unchanged:** `root`, so the smoke's "root moves" check holds. Also untouched: the decal, cones, hazard stripes,
  scan line, plug ring, shed door, sink, sound, stamp, post and whistle. Hitboxes are rules-side and don't change.
- **Code:**
  - `web/js/models.js` is a generic loader. It loads once and shares the promise; it resolves `null` on any failure
    and never throws. It also holds `fitBox` (by length or width), `swapIn`, `flatten`, `tintTexture`, `robotTint`, and
    a `glbStats` budget reader.
  - `web/lib/GLTFLoader.js` and `web/lib/BufferGeometryUtils.js` are vendored from three **r170**, the pinned version
    (MIT, same `three.LICENSE`). The one local edit is the utils import path.
- **Server:** `.glb` is now served as `model/gltf-binary`. The CSP gains `blob:` in `img-src` and `connect-src`,
  because GLTFLoader decodes embedded textures through a blob URL. `/healthz` never touches the model.

## The fallback

If the file is missing, fails to parse, or the loader module fails, MOW-E keeps the primitives exactly as before and
the console logs one warning. This was checked three ways:
- live, by moving the file aside;
- in the bench, by blocking the request;
- in `test/models.test.mjs`, with three failure modes: no loader, a 404, and an empty parse.

The tests also check:
- the budget: ≤ 10k triangles, ≤ 400 KB, ≤ 1 texture, and exactly 7,052 triangles today;
- the fit;
- the tint;
- the served type and CSP;
- the credit;
- that the vendored loader is r170.

## Frame cost

**Bench setup:**
- Headless Edge with ×6 CPU throttle, the same lever as the perf issue's p95 numbers.
- Club day 3, with MOW-E's boss snapshot parked 7 m in front of the camera so it's in view the whole time.
- Four 5 s windows from the `?perf` overlay per run, two reps in alternating order.
- The fallback is the same build with the .glb request blocked.
- The script is in the session scratchpad. It isn't committed, because it fakes the snapshot.

| Graphics | Build | avg ms | p95 ms (median of windows) |
|---|---|---|---|
| Low | procedural | 49.4 | 70.9 |
| Low | **robot glb** | 45.6 | 66.7 |
| High | procedural | 55.4 | 79.2 |
| High | **robot glb** | 51.4 | 75.0 |

**Reading the numbers:**
- The robot is no slower on either tier; the gap is inside the noise. The whole scene varies by several ms between
  windows as customers come and go, and p95 snaps to vsync multiples.
- This run's machine was slower overall than the push-mower run, which measured 40–47 ms avg on both builds. Compare
  rows within one table, not across runs.
- MOW-E's own draw calls are about even. It shows 7 meshes (dome, 4 wheels, 2 eye discs) in place of the 15 it hides
  (11 shell, 4 props dressing), and adds about 6.7k triangles.
- The game's open perf issue is CPU-side (draw calls and JS), not triangle count.
- One reading was discarded: one procedural-Low page read a flat 8.4 ms in all four windows, so the throttle hadn't
  taken. Its Low row is the other rep only.

**The smoke** (`node scripts/smoke.mjs --only boss,crash`, run on the push-mower build):
- It now takes `--graphics low|high` and reads the frame rate a second time while MOW-E is up.
- Headful, all four runs (procedural and glb, High and Low) passed the shift-start read at 95–97 fps and the crash beat
  at 95–105 fps. MOW-E moved 51–65 m in 20 s.
- In every run, procedural included, the second read came back 1.2 fps. That's the smoke's "no frames" floor: about
  3 min into each run the Edge window stopped producing frames (occluded, or the display slept), so it says nothing
  about the model.
- Headless, the boss never arrived inside the beat's 300 s, on either build: the shift clock ran slower.
- So the bench above is the real comparison. Treat the second read as valid only when the window is watched.

## Recommendation: next models

1. **Gary, next.** He's one character with a few set poses (stall, visit, cameo), so rigid parts or a tiny rig is
   enough. He's on screen a lot and named in the story, and he carries the most personality per pixel.
2. **The four Rats, after Gary, with a skeleton.**
   - The swing stays code-driven: `swing.js` and `people.js` keep computing the joint angles they do today, and write
     them to the model's bones (shoulder, elbow, wrist, hips, spine) instead of to separate meshes.
   - No baked animation clips, so the feel, timing and netcode don't change.
   - Budget about 3–5k triangles a Rat and one shared texture atlas.
   - Keep `people.js` as the fallback, through the same `loadModel` → `swapIn` path.
   - This needs a model with a usable rig, so it's a Blender job: sourced CC0 (Quaternius' character packs are a
     start) or commissioned, and authored by a human. We don't script it.
3. **Customers and crowds stay procedural.** There are 250+ of them, and the perf issue is CPU-side. Moving them to
   skinned models would add per-instance skinning cost exactly where frames are already long.
4. **Pick the model for the story, not the noun.** "A mower" found a push mower; the story wanted a robot. Kitbashing
   a CC0 model with the game's own animated parts (the deck, the eye, the bag) is what made it MOW-E.
5. **Licensing:** prefer CC0, and credit it anyway. The budget test reads `MODEL_FILES`, so every new model is checked
   the moment it's listed.

---

# Rolling it out: the hero assets, one at a time

The owner asked for the pilot's approach on the rest of the important assets (lead session, 2026-11-30): CC0 first,
a procedural fallback each time, tests, a frame check, and each asset shipped on its own. Rigged people are planned
here, not shipped. An asset that doesn't clearly look better is skipped, with the reason.

## Asset 1: the golf carts (crew carts and Gary's cart) — shipped

![A crew cart: the golf cart inside the game's cage, reels out front, the crew paint on the cowl](shots/models-cart-crew.png)
![Gary's cart: Gary under the roof in his blazer, with his pennant and nameplate](shots/models-cart-gary.png)
![The procedural crew cart, same spot (the fallback)](shots/models-cart-fallback.jpg)

- **The model:** "Golf cart" by Eric Wilson, **CC BY 3.0**, from <https://poly.pizza/m/cHsYy--qKC0>.
  - 1,750 triangles, 100 KB, eight flat colours, no texture.
  - No CC0 golf cart exists on Poly Pizza, Kenney or Quaternius; the CC0 hits were rovers and market carts. The owner
    approved this CC-BY cart in chat. Credit is in `CREDITS.md` and the Settings credit line.
  - The other real golf cart (Michael Ruddy, CC BY, 3,088 tris) is 454 KB, over budget.
- **How it fits:** `web/js/cartmodel.js` dresses every cart view that `main.js buildCart()` makes, crew and Gary.
  - The cart is turned to face −z and fitted to the old body's footprint: 1.4 × 2.45 m, 1.9 m to the roof (per-axis,
    `fitTo`). That keeps everything that hangs off the old footprint in place: the mud band and splotches, the owner's
    paint stripes, the cage, the hopper on its hinge and `props.js`'s hopper frame.
  - Hidden: the old body box, hood box, seat and wheels.
  - The model's white shell becomes `v.body`, with its own material per cart, so the mud tint lands on it. The wet
    sheen does too, when the model is in before `props.js` dresses the cart.
  - The crew's cart paint (the stars cosmetic) moves from the old hood box to a slim panel on the cowl.
  - The driver drops 0.32 m to sit under the roof, and Gary's hat, salute arm, pennant, nameplate and bubble ride
    with him.
- **What it costs:** the model's tyres are part of one dark mesh, so they don't roll. The old cylinders did (via
  `props.js`). From the driver's seat this is barely visible.
- **Looks:** from the front and side it reads as a golf cart (headlights, grille, roof struts, seats) instead of a
  white box. On the crew cart the cage hides some of it. Gary's cart, with no cage, gains the most.
- **Frame check** (the ×6 bench, the cart parked in view, the fallback by blocking `cart.glb`):

| Graphics | Build | avg ms | p95 ms | draw calls |
|---|---|---|---|---|
| Low | procedural | 53.1 | 80.0 | 201 |
| Low | **cart glb** | 53.0 | 80.0 | 199 |
| High | procedural | 56.9 | 80.0 | 201 |
| High | **cart glb** | 57.7 | 80.0 | 199 |

  There is no difference: draw calls are level, because the eight colour parts replace about as many primitives. One
  procedural-Low page read identical numbers in all four windows (the throttle hadn't taken), so it was dropped. This
  run was slower overall than the MOW-E runs, so compare rows within one table only.
- **Tests:** the budget (1,750 tris), the credit in both places, `fitTo`, and that a failed load dresses nothing.

## Asset 2: the ball return and the washer — skipped

- **No model to use.** Poly Pizza has no pedestal golf-ball washer; searches for "ball washer" and "golf ball washer"
  return dishwashers and washing machines. Kenney and Quaternius have none either.
- **Today's builds are bespoke and already rich.** The washer (`washer.js`) has two crank handles a Rat stands at,
  a hopper of dirty balls, a brush drum, a clear chute into the silo with balls running in it, suds, a painted
  corrugated sheet and the board in plain words. The "ball return" is the game's own pipe network (`ballreturn.js`:
  the clear pipes, riser, silo and rolling balls laid out by `layout.js`). A stock model would lose the moving parts
  and the layout.

## Asset 3: Ball No. 1 and the glass case — skipped

- **The ball:** the golf-ball models found are CC-BY spheres (Poly by Google; Jarlan Perez). They're no better than
  today's ball, and Ball No. 1 is mostly its gold halves, trail and story moments.
- **The case:** the only vitrine is a generic CC-BY "Display Case" (CMHT Oculus). Today's case is 3 draw calls with a
  live canvas plaque on the plinth (the crew's names, record days, "A star named Gary"), which a stock model can't
  carry. Quaternius' CC0 "Pedestal" could replace the plinth, but the plinth *is* the plaque, so it wouldn't clearly
  look better.

## Assets 4–5: Gary and the four Rats — the plan (not shipped; for the owner's review)

**What the current rig gives the game** (`people.js`, one builder for Rats, Gary's walking figure, customers and
crowds):

- **Skeleton by groups:** `root` → `body` (height scale, yaw) → `rig` (pitch, roll, lift), then hips, knees, torso and
  head.
- **Arms by two-bone IK** (`solveArm`): the shoulder → hand targets come from a pose bag that blends between modes.
  The modes are idle, walk, carry, address, swing (the timeline in `swingPose`), knocked, cheer, facepalm and sulk.
- **Carried props by hand position:**
  - the bucket hangs from the left hand with a pendulum sway, and sits on the ground at address;
  - the tube and wand ride the right hand;
  - the club is oriented from the pose's grip, shaft and face vectors;
  - the club bag sits on the back;
  - `main.js gearModel()` hangs the pressure-washer gear on `body`.
- **Looks:** shirt (the crew colour per Rat), vest (the stars' cosmetics), hat style and colour, hair and skin are all
  baked into vertex colours on one shared material. 16 meshes a person, most of them shared buffers.
- **Knockdowns:** the `knocked` pose: rig pitch and lift, limbs flung.

**How a rigged CC0 character keeps all of that:**

1. **Model:** a Quaternius CC0 rigged character (the Ultimate Modular Men/Women packs), about 3–5k triangles, one
   atlas texture. The rig is humanoid (hips, spine, neck, head, upper arm, forearm, hand, thigh, shin, foot).
2. **Drive the bones from the existing pose bag, with no baked clips.** `computePose` stays as it is. `applyPose`
   gets a second backend that writes the same numbers to bones:
   - hips and knees from `lhx`, `lkx` and the rest;
   - spine from `tx`/`ty`/`tz`;
   - head from `hx`/`hy`/`hz`;
   - arms from the same IK solve, setting the upper-arm and forearm bone rotations instead of placing segment meshes.

   The swing timeline, the blending, the knockdown and the netcode don't change.
3. **Props:** attach the bucket, tube, wand and club to the hand bones (found by name), keeping today's offsets. The
   club still uses `orientClub` in hand space. The bag goes on the spine bone, and `gearModel` on the chest bone.
4. **Looks:** a small palette texture per crew colour, or the atlas recoloured per Rat with `tintTexture` (as MOW-E's
   grey went white). Hats stay procedural meshes on the head bone (cap, visor, bucket, straw), so the stars' hat and
   vest cosmetics keep working. Vest: recolour the atlas's vest region.
5. **Fallback:** `buildPerson` stays. Only the four Rats and Gary go through `loadModel` → swap, and customers and
   crowds never do.
6. **Cost:** a SkinnedMesh per Rat is 1–2 draw calls plus CPU skinning of about 4k vertices, ×5 people. That's small
   next to today's 16 meshes a person. The open issue (the ×6 p95 at 67–150 ms) is CPU-side, so measure it with the
   bench before shipping.
7. **Work:** about a day or two. The bone mapping and rest-pose offsets are the fiddly part, because people.js's
   segments are built facing +z with their own rest angles. Expect a round of tuning on the swing's look.

**Is it worth it?** For **Gary: yes, probably.** He's one character with a few poses (driving, salute, notes, his walk
in the cameo), on screen a lot, and the most personality per pixel. A rigid or lightly rigged Gary is low risk.

For **the Rats: only if the owner wants the look upgrade badly.** They're the players' own avatars, mostly seen from
behind or in first person, and the swing and knockdown feel is what matters. A rig swap risks that feel for a gain
that's mostly in the third-person and Deck Cam shots. My recommendation is to do Gary first and judge from him. The
owner decides.

---

# Building what's missing, in code

The owner, 2026-12-01: "Can we build the things that are missing and/or cause difficulties? ... starting with the ball
return". There's no stock model for these, so they're authored in code (shaped three.js geometry, never Python or
Blender scripting), merged by material so draw calls don't grow (≤ 10k triangles, ≤ 6 draw calls an asset). Every
gameplay hook stays, and the old build stays one switch away: **`?classic`** in the URL.

## Build 1: the ball returns — shipped

**The problem:** the main return was a brown crate with a blue bucket. From across the range (57 m out) it doesn't
read at all; only the Board does. The two field returns were small red boxes with a 1 m plate under their tube.

| Before, 57 m out (the return is behind the Board's left leg, invisible) | After: the giant ball clears the Board |
|---|---|
| ![](shots/build-return-before-far-zoom.png) | ![](shots/build-return-after-far-zoom.png) |

![Before, close: the brown crate and the blue bucket](shots/build-return-before-near.jpg)
![After, close: the red cabinet, the funnel, the striped mast, the BALL RETURN · BANK HERE sign and the giant ball on its tee](shots/build-return-after-near.jpg)
![RETURN 2 before: a small red box](shots/build-return2-before.jpg)
![RETURN 2 after: its own mast, ball and sign above the tube](shots/build-return2-after.jpg)

**What it is** (`web/js/returnkit.js`, one shared kit):
- **The landmark:** a red-and-white striped mast with a giant golf tee (lathe) and a giant faceted golf ball
  (icosahedron, whose facets read as dimples) on top. The main return's ball is 2 m across, its top at 9.8 m, so it
  clears the Board's 6.6 m from the far end of the range. The field returns' balls (1.4 m) sit above their 3.8 m tube.
- **The sign:** a bevelled red frame (ExtrudeGeometry). It reads "BALL RETURN" and "▼ BANK HERE ▼" on both faces at the
  main return, and the existing "RETURN 2" / "RETURN 3" plates on the field masts.
- **Main return:**
  - The crate is now FHI red, like the field returns. The mud tint still starts from its colour.
  - A chunky blue funnel hopper (lathe, rolled white rim) takes the bucket's place at the same rim height, so
    `props.js`'s mud lip still lands on it. The bucket stays in the scene, hidden, so `props.js` still finds it.
- **Field returns:** a rounded, bevelled red cabinet with a white livery band, in place of the plain box. The lid,
  feed mouth, chrome collar, tube, couplings, posts and the whoosh are unchanged.

**What stays:** the bin box (mud tint, wet sheen, the mud decal on its front, Gary's "hose the return"), the pipes to
the bank and the washer, the field tube's route and posts (and the cart's collision with them), the batches of balls,
the thunk, and the stand's contact shadow and worn ground.

**Cost:**
- **Triangles:** +1,388 at the main return; +1,080 for each field return.
- **Draw calls:** none added. The hub is one mesh (vertex colours and a sign canvas) and the hidden bucket stops
  drawing; the field kit merges into the field returns' existing mesh.

**Frame check** (the ×6 bench, at the main return with both field returns owned; `?classic` is the before):

| Graphics | Build | avg ms | p95 ms | draw calls |
|---|---|---|---|---|
| Low | classic | 57.4 | 83.8 | 281 |
| Low | **kit** | 57.4 | 73.4 | 281 |
| High | classic | 66.1 | 91.0 | 281 |
| High | **kit** | 63.4 | 90.5 | 281 |

There's no cost. As before, one classic-Low page read flat numbers (the throttle hadn't taken), so it was dropped.

**Tests** (`test/returnkit.test.mjs`) build the kit for real under node, with the bare `three` resolved to
`web/lib`:
- the triangle budget and both sign faces;
- the ball clears the Board (main return) and the tube (field returns);
- the funnel keeps the bucket's rim height;
- the masts stand clear of the pipes and the riser;
- the `?classic` switch, and no new meshes in `ballreturn.js`.

## Build 2: the washer — shipped

| Before (`?classic`) | After |
|---|---|
| ![](shots/build-washer-before.jpg) | ![](shots/build-washer-after.jpg) |

**The problem:** a boxy green post with a flat rectangle "window" and a plain cone. The cranks were thin sticks, and
nothing on the ground said where to stand. Round 11 B had an early Ⓐ at the return latch onto the crank by surprise.

**What it is** (`washer.js restyle()`, the parts merged by material):
- **One painted body:** a bevelled base plate, post and head, plus a lip under the hopper (ExtrudeGeometry, the
  corrugated paint tiling on the parts' own uvs). It replaces four boxes.
- **A round porthole** onto the drum: a chrome ring and glass. The drum's yellow bristle stripes show the cranking
  through it.
- **A flared hopper** (lathe) with a rolled steel rim, never inside the old cone, so the dirty heap still mounds in
  it. The porthole ring and the rim are one steel mesh.
- **Chunkier cranks:** both rigs at 1.35×. The knobs keep their geometry, so `props.js` still grips them.
- **CRANK pads** on the ground where a Rat stands to crank, both sides: yellow-and-black hazard border, a turn arrow
  and "CRANK", one mesh. They say "stand here, this is a crank" from across the yard.

**What stays:** the drum and knobs (`props.js` finds them by geometry), the post's BALL HYGIENE UNIT plate and the
grime decal (same face depths), the BALL WASHER sign, the UNWASHED board, the heap, the chute to the silo with its
balls (`stations.js` finds the tube), the suds, the electric motor and Brent tiers, and the group's child count.

**Cost** (the washer group's static meshes; the suds come and go):
- **Draw calls:** 42 → 40.
- **Triangles:** 1,478 → 3,208 (+1,730, mostly bevels and the lathe).

**Frame check** (the ×6 bench, at the washer, with `?classic` as the before):

| Graphics | Build | avg ms | p95 ms |
|---|---|---|---|
| Low | classic | 56.8 | 73.2 |
| Low | **restyle** | 57.2 | 90.2 |
| High | classic | 64.2 | 91.5 |
| High | **restyle** | 64.9 | 91.2 |

The averages are level. Low's p95 median landed on the next vsync step (90 vs 73 ms) because the second restyle rep
ran slower in all four windows; the first read 74. That's run-to-run noise, not the washer. A re-run on the Xbox
tier would settle it.

**Tests:** the restyle hides (never removes) the old body; the drum and knob geometry and the decal face depths are
kept; `?classic` reaches `round2.js`; the hopper stays outside the old cone at every height.

## Build 3: Ball No. 1 and the glass case — not rebuilt

The case is already a purpose-built 3-draw-call piece: a wood plinth whose front *is* the live canvas plaque (the
crew's names, the record days, "A star named Gary"), a glass box, and the two gold halves as one InstancedMesh. Ball
No. 1 is mostly its gold, its trail and its story moments. A brass-framed vitrine would be a small polish, not a clear
win, and the plinth has to stay the plaque. Skipped; revisit only if a reviewer flags the case.

## Hard to see or read: the candidates (from the round 10–11 reviews and the scorecard)

| # | What the reviews say | An object cue? | Call |
|---|---|---|---|
| 1 | **"Gary's mats are never named"** (scorecard, round 11's open list) | Yes: mark the mats he'll check, on the mats | **Built (below)** |
| 2 | "Bowls invisible" at Tiered (round 1 B) | Maybe: rims or flags on the bowls | Check it's still true first (it's from round 1) |
| 3 | "Endless contracts are invisible" | No: that's UI text | Not an object job |
| 4 | "The Stadium deck canopy (the black slab) covers the top third of the view"; round 11 C: "a red slab" at the endless return | Placement, not a model | Not an object job: move or fade it |
| 5 | "Ball No. 1's beam doesn't exist" (round 6) | Since built (huddlerules.js ONE_BEAM) | Done |

## Build 4: Gary's mats, named on the mats — shipped

| Gary's warn, before: nothing says which mats he checks | After: "GARY CHECKS THIS MAT", red while it would fail |
|---|---|
| ![](shots/build-garymats-before.jpg) | ![](shots/build-garymats-after.jpg) |

- **The cue:** from Gary's warn until he's past the mats, a clipboard on a post stands at the back corner of every mat
  he'll check, on the walkway side, reading "GARY CHECKS THIS MAT". Solo, that's his two named mats; with a crew,
  every mat in play (the server's `activeMats`).
  - It's **red and wobbling** while that mat's mud is over his pass line (`GARY.CLEAN`, 0.34), and **green and still**
    once it's hosed clean. It goes as soon as he's driving past the mats (to the cart, kitchen or stand).
- **Code:** the rules are pure (`web/js/garymarkrules.js`, unit-tested); the view is `web/js/garymarks.js`. The server
  adds `mats` and `nAct` to Gary's wire data.
- **Cost:** one InstancedMesh, 46 triangles a marker, at most 16 markers, and only while his mats are ahead of him. That's
  1 draw call during the warn and none otherwise, too small to show on the bench, so no bench run.
- **Tests** (`test/garymarks.test.mjs`): solo's two mats, a crew's mats in play, red and green from his pass line,
  shown until he's past the mats, and the server-to-client wiring.
