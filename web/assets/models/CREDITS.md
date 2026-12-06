# Model credits

## mowe.glb: MOW-E (web/js/mower.js)

- **"Round Rover"** by **Quaternius**, public domain under
  [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). No attribution is required; we credit it anyway.
- Source: <https://poly.pizza/m/ejdkcNgMpr> (from Quaternius' Ultimate Space Kit).
- 7,052 triangles, one embedded texture, 300 KB.
- Changes: the file itself is unmodified. At load, the game fits it to MOW-E's 2.8 m width, turns it to face MOW-E's
  way, flat-shades it, and lifts its greys toward the Club's off-white (web/js/models.js robotTint). The mowing deck,
  red camera eye, beacon, FHI flag, catcher bag, grille and headlights on it are the game's own.

The in-game credit is one line, on the join screen's Credits button and as the last line of the Settings screen. It shows only the authors and licences, read from this file (web/js/credits.js;
no titles, files or venues there, so nothing is spoiled). Keep each author in bold after "by", and each licence as a
creativecommons.org link.

## cart.glb: the crew carts and Gary's cart (web/js/cartmodel.js)

- **"Golf cart"** by **Eric Wilson**, licensed under
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The owner approved this CC-BY model (no CC0 golf cart
  was found on Poly Pizza, Kenney or Quaternius).
- Source: <https://poly.pizza/m/cHsYy--qKC0> (the original Google Poly upload, 2017).
- 1,750 triangles, flat colours (no texture), 100 KB.
- Changes: the file itself is unmodified. At load, the game turns it to face the carts' way, fits it to the old cart
  body's footprint (1.4 × 2.45 m, 1.9 m tall), and flat-shades it. The cage, bullseyes, gang reels, hopper, crew paint
  panel, driver and Gary's pennant on it are the game's own.

## rat.glb and gary.glb: the Rats and Gary (web/js/rigmodel.js, web/js/people.js)

- **"Man"** (rat.glb, the four Rats) and **"Man in Suit"** (gary.glb, Gary), both by **Quaternius**, public domain under
  [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). No attribution is required; we credit them anyway.
- Sources: <https://poly.pizza/m/HMnuH5geEG> (Man) and <https://poly.pizza/m/mQnGoME1ez> (Man in Suit).
- 1,852 and 2,058 triangles; 221 KB and 280 KB; a shared 31-bone humanoid skeleton and flat-colour materials.
- Changes: the baked animation clips are stripped (`node tools/glbstrip.mjs in.glb out.glb`; the game drives the bones from
  its own pose code), nothing else. At load the game scales each to 1.75 m, gives every person its own materials (the
  Rat's crew colour on the shirt, a skin and a hair colour), and poses the bones from the procedural rig.
- `web/lib/SkeletonUtils.js` is three r170's (MIT, like the other vendored files), used to clone a skinned model per person.

## Textures

### karambit-blade.jpg and karambit-grip.jpg: the karambit's photo skin (web/assets/textures, web/js/knifeskin.js)

- **"Metal Plate"** (karambit-blade.jpg, the blade) and **"Brown Leather"** (karambit-grip.jpg, the grip and finger
  ring), both by **Rob Tuytel**, public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
  (Poly Haven: "Our assets are all licensed as CC0"). No attribution is required; we credit them anyway.
- Sources: <https://polyhaven.com/a/metal_plate> and <https://polyhaven.com/a/brown_leather> (the 1K diffuse / albedo
  JPGs).
- Changes: resized in headless Edge's canvas from 1024 px to 512 px (blade, 43 KB) and 256 px (grip, 7 KB), re-saved as
  JPEG. At draw time the blade shader keeps mostly the plate photo's brightness and tints it with the Fade colours; the
  leather keeps its own colours. Both get a baked matcap shine (web/js/knifeskin.js).
