# Model credits

## mowe.glb: MOW-E (web/js/mower.js)

- **"Lawn mower"** by **Poly by Google**, licensed under
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Source: <https://poly.pizza/m/1pdSPagFCub> (the original Google Poly upload, 2017).
- 2,628 triangles, one embedded texture, 48 KB.
- Changes: the file itself is unmodified. At load, the game rescales it to MOW-E's ~4 m footprint, turns it to face
  MOW-E's way, flat-shades it, and recolours its red body to the Club's off-white and FHI blue (web/js/models.js
  moweTint). The beacon, flag, catcher bag, grille and headlights drawn on it are the game's own.

The in-game credit is the last line of the Settings screen (web/js/settings.js MODEL_CREDIT).
