# Models pilot: MOW-E from a glTF

**Status:** shipped to dev. MOW-E draws from `web/assets/models/mowe.glb` and keeps its procedural build as the fallback.
**Question it answers:** is it worth moving the hero objects from code-built primitives to real models?
**Short answer:** yes for a handful of hero objects, as long as each one keeps its procedural fallback. Frame cost
didn't change measurably, and the swap is about 60 lines plus a reusable loader.

![MOW-E from the glb, on Low](shots/models-mowe-glb-side.jpg)
![The procedural build, same scene (the fallback)](shots/models-mowe-fallback.jpg)
![From behind: the full catcher bag, with the red grille ("hit me now") showing above it](shots/models-mowe-glb-rear.png)

## What shipped

- **The model:** "Lawn mower" by Poly by Google, **CC BY 3.0**, from <https://poly.pizza/m/1pdSPagFCub>.
  - 2,628 triangles, 48 KB, one embedded texture, no normals (flat-shaded at load).
  - We searched Kenney, Quaternius and Poly Pizza for a CC0 ride-on or robot mower and found none, so the owner chose
    this CC-BY one.
  - Attribution is in `web/assets/models/CREDITS.md` and on the last line of the Settings screen
    (`settings.js MODEL_CREDIT`). The file itself is unmodified.
- **The look:** it's a push mower, so MOW-E now reads as a mower driving itself with nobody at the handle, which suits
  "MOW-E Goes Rogue".
  - At load, its red body is recoloured to the Club's off-white, with FHI blue for the darker reds (`moweTint`).
  - It's fitted to the old ~4 m footprint and turned to face −z.
- **What stays procedural:** every part the game animates or lights, moved onto the model.
  - The beacon (blink, red/amber) sits on top of the handle; the FHI flag on its mast is on the handle.
  - The headlights are at the nose.
  - The catcher bag swells out of the model's grey catcher.
  - The emissive grille, the "hit me now" glow, sits between the handle uprights so a full bag can't hide it. In the old
    build a full bag did hide it from behind.
- **Hidden in model mode:** the old shell (chassis, seat, wheels, the deck and its blades). Their spin and bob still
  run, at no cost.
- **Unchanged:** `root`, so the smoke's "root moves" check holds. Also untouched: the decal, cones, hazard stripes,
  scan line, plug ring, shed door, sink, sound, stamp, post and whistle.
- **Code:**
  - `web/js/models.js` is a generic loader. It loads once and shares the promise; it resolves `null` on any failure
    and never throws. It also holds `fitBox`, `swapIn`, `flatten`, `tintTexture`, and a `glbStats` budget reader.
  - `web/lib/GLTFLoader.js` and `web/lib/BufferGeometryUtils.js` are vendored from three **r170**, the pinned version
    (MIT, same `three.LICENSE`). The one local edit is the utils import path.
- **Server:** `.glb` is now served as `model/gltf-binary`. The CSP gains `blob:` in `img-src` and `connect-src`,
  because GLTFLoader decodes embedded textures through a blob URL. `/healthz` never touches the model.

## The fallback

If the file is missing, fails to parse, or the loader module fails, MOW-E keeps the primitives exactly as before and
the console logs one warning. This was checked three ways:
- live, by moving the file aside (third shot above);
- in the bench, by blocking the request;
- in `test/models.test.mjs`, with three failure modes: no loader, a 404, and an empty parse.

The tests also check:
- the budget: ≤ 10k triangles, ≤ 200 KB, ≤ 1 texture, and exactly 2,628 triangles today;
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
- The script is in the session scratchpad. It isn't committed, because it fakes the snapshot.

| Graphics | Build | avg ms | p95 ms (median of windows) | MOW-E draw calls |
|---|---|---|---|---|
| Low | procedural | 39.7 | 59.0 | 16 shell meshes |
| Low | **glb** | 40.8 | 59.6 | 1 mesh |
| High | procedural | 47.0 | 64.3 | 16 |
| High | **glb** | 46.1 | 64.8 | 1 |

**Reading the numbers:**
- There is no difference outside the noise. The whole scene varies ±2 ms between windows as customers come and go, and
  p95 snaps to vsync multiples (50, 60, 70 ms).
- Unthrottled on Low, the same view is 9.6 ms (glb) against 9.9 ms (procedural).
- The swap trades ~15 fewer draw calls for MOW-E (×2 with shadows) against ~2.3k more triangles. That's the right
  trade for this game, whose open perf issue is CPU-side (draw calls and JS), not triangle count.
- One reading was discarded: the first procedural-Low page read a flat 9.9 ms in all four windows, so the throttle
  hadn't taken.

**The smoke** (`node scripts/smoke.mjs --only boss,crash`):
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
   - Budget about 3–5k triangles a Rat and one shared texture atlas, so the four cost about as much as one MOW-E.
   - Keep `people.js` as the fallback, through the same `loadModel` → `swapIn` path.
   - This needs a model with a usable rig, so it's a Blender job: sourced CC0 or commissioned, and authored by a human.
     We don't script it.
3. **Customers and crowds stay procedural.** There are 250+ of them, and the perf issue is CPU-side. Moving them to
   skinned models would add per-instance skinning cost exactly where frames are already long.
4. **Licensing:** prefer CC0. If a hero model has to be CC-BY, as this one is, add it to `CREDITS.md` and the Settings
   credit line. The budget test reads `MODEL_FILES`, so every new model is checked the moment it's listed.
