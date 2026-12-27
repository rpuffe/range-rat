# Model credits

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
