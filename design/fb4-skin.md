# Wave 4: skin lane (the karambit's "realistic skin")

## What the owner said

"Can we put a realistic skin over the knife? i feel like just that one overly textured item, like a jpeg or something
would be way way way more funny"

The joke: the whole game is flat low-poly, and the karambit alone wears an absurdly photographic texture, like a picture
pasted onto it.

## What I built

`web/js/knifeskin.js` (new) skins the karambit from `karambit.js`. It doesn't change the shape.
- **Blade:** a photo of a rusty diamond-tread steel floor plate ("Metal Plate", Poly Haven), laid flat across the
  claw's face (one repeat per 16 cm, so the tread diamonds come out about 1.3 cm). The wave 2 Fade colours (violet at
  the hilt, through magenta, orange and gold, to cyan at the tip) are vertex colours that tint the photo's brightness, so
  it still reads as "the Fade", now on visible tread plate and rust.
- **Grip and finger ring:** a brown leather photo ("Brown Leather", Poly Haven) in its own colours. The grip's UVs are
  narrowed so the leather is not squashed on the slim grip.
- **Shine:** a 64 px matcap drawn once on a canvas (bright sky, dark horizon band, floor bounce, a hot white spot), with
  a white glint added where it's hottest. The blade's flat faces get bent normals (a fake grind), so the shine sweeps
  across the blade as it turns: the twirl and the swing flash. This adds no new reflection pass. The knife is unlit, as
  the old Fade knife was.
- **One copy of everything:** one set of geometries, materials and textures, made on first use. The first-person knife
  (`knife.js`) and every mate's knife (`people.js`, still 2.2x size) share it. The first-person knife went from three
  meshes to two; a mate's from one mesh to a group of two.
- **Every graphics tier gets the same skin.** The textures are already small: 512 px for the blade (43 KB) and 256 px
  for the grip (7 KB), about 50 KB in total. They load once. Checked on the Xbox tier: same look.
- The twirl, the swing, their timings, and the knife's place in your hand and in a mate's hand are unchanged. Only the
  first-person blade's old 0.9 Hz gradient "shimmer" is gone: the photo is fixed to the blade, and the matcap glint now
  does the moving.

Text: the shop row ("A Fade claw knife with a finger ring. ...") and the Upgrades view ("A Fade karambit in every Rat's
empty hand") are still true, so I left them alone.

## Textures: sources and licence

- **"Metal Plate"** and **"Brown Leather"**, both by Rob Tuytel, from Poly Haven:
  <https://polyhaven.com/a/metal_plate> and <https://polyhaven.com/a/brown_leather>. Both pages show CC0 and the author.
  The licence page says "Our assets are all licensed as CC0". No account and no sign-in were needed: the 1K diffuse
  JPGs came straight from the Poly Haven file API.
- Downloaded into their own new, empty folder. Resized in headless Edge's canvas, driven from node (no python): blade
  1024 to 512 px at q0.82, grip 1024 to 256 px at q0.80. Saved in `web/assets/textures/`.
- Credited in a new "Textures" section of `web/assets/models/CREDITS.md`, in its format (the author in bold after "by",
  a CC0 creativecommons.org link). The credits parser picks Rob Tuytel up, so the join screen and Settings line is now
  "3D models and textures: Quaternius, Eric Wilson, Rob Tuytel (CC0 1.0 / CC BY 3.0)".

## Judgement calls

- **Rusty diamond tread plate for the blade**, not clean brushed steel. It's the funniest "pasted JPEG": unmistakably a
  photo, unmistakably of the wrong thing. The Fade tint keeps the colours the owner knows.
- **The Fade tints the photo's brightness** (most of the photo's own colour gives way) rather than sitting under a
  multiply. A multiply over the dark green-brown plate turned muddy and lost the Fade.
- **Leather for the grip**, the one "real" material a knife grip has. Its brown is the photo's own.
- **The credits label became "3D models and textures:"**. The line names Rob Tuytel, who made no 3D model, so the old
  label would have been untrue. `credits.test.mjs` pinned the old label; I updated it (a design change, said in the
  commit).
- **No new shop or tip text.** Every line about the knife is still true, and the look is better found than announced.
- **Unlit everywhere.** It glows the same in shade and sun, like the old Fade knife. That suits "pasted on" and costs
  nothing.

## Checks

Shots (Club, two seats, `node scripts/knife-shot.mjs <prefix>`, high tier):
- Before: `design/shots/fb4-skin-before-{fp,twirl,swing,mate}.jpg`.
- After: `design/shots/fb4-skin-after-{fp,twirl,swing,mate}.jpg`.
- The same shots on the Xbox tier (not kept) show the same skin.
- 0 page errors.

Tests: `test/knifeskin.test.mjs` (new) checks:
- the two textures are JPEGs, at most 1024 px, and at most 200 KB together;
- both are credited, with Rob Tuytel in the parser's format;
- the blade is violet at the hilt and cyan at the tip, and the photo UVs span its face;
- every karambit shares one set of geometries and materials.

`test/credits.test.mjs` now expects the new label. The skin builds without a DOM, so the node tests that build people
still pass.

## Perf: knife out, `node scripts/xbox-stress.mjs --scenarios boots,club4p --secs 40 --knife`

`--knife` is new in this lane. The crew owns Karambits, and after setup the seat keeps its knife out. In club4p the
three bot seats do too (`pt11a-seats.mjs --hand hands`; an `--eval` at the end read `hands,hands,hands,hands`). So the
first-person knife and three mates' knives are on screen. "Before" is a scratch worktree of `origin/main` (362515d)
with only those two script changes copied in. The runs were interleaved. Other lanes were building and testing on this
machine at the same time, so the numbers swing a lot between identical runs.

| run | boots p50 / p95 | club4p p50 / p95 | errors |
|---|---|---|---|
| before, 1 (while the test suite ran) | 39.6 / 69.6 | 88.3 / 196.4 | 0 |
| after, 1 | **28.2 / 40.2** | 50.1 / 108.2 | 0 |
| before, 2 | 19.5 / 127.6 | 48.6 / 96.4 | 0 |
| after, 2 (club4p only) | - | 124.8 / 345.5 | 0 |
| before, 3 (club4p only) | - | 80.1 / 150.1 | 0 |

- Every run had 0 errors.
- The before and after ranges overlap in both scenarios. The noise between identical runs (club4p 48 to 125 ms) is far
  bigger than anything this change could cost.
- What the change does cost:
  - **Draw calls:** the first-person knife went from 3 to 2. Each mate's knife went from 1 to 2 (+3 with three mates
    holding knives).
  - **Textures:** +2 (two photos and a matcap, minus the old fade canvas), about 50 KB of JPEG, loaded once.
  - **Shaders:** two small programs, compiled once.
  - **CPU per frame:** none added. The first-person shimmer's per-frame texture offset is gone.
- boots run 1 after (28 / 40) is under the wave baseline (29 / 48).
