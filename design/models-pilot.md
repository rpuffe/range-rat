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
