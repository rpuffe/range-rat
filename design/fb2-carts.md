# Owner feedback wave 2: the carts lane (gas, wear, the gas can, the repair shed)

> "we should have a gas meter and a repair meter on the carts themselves, or make the carts look more broken instead of the
> repair meter. then we need to bring it back to the shop to fix it, and have a minigame. if gas runs out, we should fill a
> gas can to get it going again. gas shouldnt be a scarce resource, but maybe you would need to fill the cart once per day."
> "we should get a real repair shed."  (owner)

Rules: `web/js/garagerules.js` (pure, `test/garage.test.mjs`). Server: the "machine shop" block in `server/crew.mjs`. Overlay:
`web/js/garage.js`. The shed: `web/js/garageview.js`. On-cart look: `web/js/cartwear.js`. Merge helper: `web/js/boxmerge.js`.

## Where the repair shed stands (for the layout lane)
- **Footprint** `GARAGE.SHED = { x: 33, z: 13.4, w: 9, d: 4 }`: x 28.5 to 37.5, z 11.4 to 15.4 (plus a roof eave about 0.6 m
  further toward the field, to z 10.8). It stands **behind the two cart spots** (x 31 and 35, z 10), open front facing -z.
- **The pump** (`GARAGE.AT`) is at x 33, z 10.3, between the two cart spots, on a small concrete apron. A Rat at the back edge
  of the walkable field (z 9) reaches it.
- It replaces the old pump island at (33, 7.2). Nothing is drawn at z 7.2 any more, so the stand line in front is clear.
- Keep x 28.5 to 37.5 / z 10 to 15.5 free of scenery. Nothing in it is solid except that Rats cannot walk past z 9 anyway; carts
  drive into the bay.

## 1. Gauges and wear on the cart itself
- **Gas gauge**: a small plate on the rear bumper with a bar that is green, amber or red by tank bucket, scaled to the fuel.
  Shown only while the crew's carts burn gas (not electric, not the early Muni).
- **Wear as a broken look, not a meter**: wear buckets (`wearBucket`: under 2% sound, then 15%, 35%, 60%) show 2, 4, 6 then 8
  dark and rust-coloured dents; the 3rd bucket adds a crooked front bumper and a puff of smoke over the hood; the body
  lists to one side more with each bucket. There is **no repair bar in the world or HUD**.
- **Dry cart flag**: a red gas-can sprite over a cart whose tank is empty (so a Rat on foot can see which one).
- **Cost**: per cart one merged dent mesh (a draw range, set only when the bucket changes), one scaled gauge bar (shared
  geometry, 3 shared materials), one smoke mesh (visible only while rough), one sprite (visible only while dry). The shared
  flag texture is drawn once. `update()` compares one integer key and returns; `tick()` only moves the smoke of a rough cart.
  No canvas or texture is touched per frame. Gary's cart does not get it.
- Judgement: the dents are drawn against the 1.4 x 2.4 m body footprint, so they sit right on both the model and the fallback
  box body.

## 2. Gas tuning: about one fill a day, not scarce
- `BURN_SHIFT` 0.8 to **1.0**: a full tank is one shift of *steady* driving. Normal driving (about 55% of the shift moving)
  burns about half a tank a day.
- The tank used to refill free every morning, so nobody ever needed the pump. Now it **carries over the night** and never
  starts a morning under `MORNING_MIN` 0.6. So a crew that drives hard has to top up about once a day, and a crew that drives
  lightly never has to. The pump fill itself is unchanged (6 s empty to full, one Rat; four Rats about 1.5 s).
- Judgement: 0.6 is a floor, not a refill, so a dry cart is a mid-shift event for a heavy driver and never starts a shift dry.

## 3. Out of gas: the cart stops; a gas can gets it going
- **Empty stops the cart** (`fuelSpeed(0)` is 0). It still sputters at 40% speed until the last drop. The server pins a dry
  cart in place (it used to allow a 0.6 m creep per report) and the client treats throttle as 0, reverse included.
- **Flow**: a Rat on foot at the pump (hold Ⓐ, the same needle and the same feel as the pump) fills a **gas can**. It holds
  40% of a tank and takes about 2.4 s of pumping (1.2 s if the needle stays in the green). Then they carry it to the cart
  (the can is only on offer while some cart is dry) and press Ⓐ within 3.2 m of a cart under half a tank to pour: +40%, enough
  to reach the pump. One can per Rat, one pour per can, and the can is dropped each morning.
- **Teaching it**: the driver gets one centre line when the tank runs dry ("Dry! Fill a gas can at the shed."). Everyone on foot
  gets "Cart out of gas. Fill a can." once when a cart goes dry. The prompt line reads "Ⓐ: fill a gas can" at the pump, then
  "Carrying gas · take it to the dry cart", then "Ⓐ: pour the gas into the cart" beside it. A mate carrying the can has a small
  red can in hand. The red can flag marks the cart in the world.
- **Electric carts skip all of it** (`gasOpen` is false: no burn, no flag, no gauge, no can, no stall). The shed still repairs.
- The breakdown event still holds off while any cart is dry (`cartOut`).

## 4. Repair: the loop is now visible
Cart gets dented and smokes, so a Rat drives it into the shed's bay, stands at the pump (or sits in the cart) and presses Ⓐ:
"Ⓐ: repair the cart". The existing wrench minigame runs (tap Ⓐ as the wrench hits the green, eight clean turns clear a full
wear). When the last bolt turns, the dents and smoke vanish, the **mud is washed off too** ("shiny"), and one line says "Cart
fixed. Good as new." The overlay's FIX card now says LIKE NEW, DENTED or BEAT UP rather than a percentage.

## 5. The repair shed
Authored in code from merged boxes and primitives (`shedParts()`): slab, hazard-striped bay mouth, planked back and side
walls, posts and a sign header, a pitched roof with an eave, a pegboard of tools, a workbench with a vise, toolbox and wrench,
a parts shelf, a tyre stack and a leaning tyre, two oil drums, a trolley jack, and the gas pump on its island with bollards
and a red can. **One merged mesh + one sign plane** (a canvas drawn once), no lights. It appears when the shop opens (Muni
day 6 for gas, the Club for repairs) and is hidden before.

## Prompts and text checked
- Shop rows: "Gas carts" and "Electric carts" in `sim.js` now describe the once-a-day fill, the can, and the electric skip.
- Centre lines (all 8 words or fewer, `test/garage.test.mjs`): low, dry, stalled, canned, poured, rough, fixed, perfect.
- Removed the stale "limps to the garage" and "A full tank lasts most of a shift" text. Old names ("garage", "GARAGE" sign) are
  now "repair shed" in every string the player sees.

## Perf
- Draw calls in the same Club shot, high graphics, headless swiftshader: before 171 calls / 203,547 tris (pump island,
  canopy and a canvas sign as separate meshes), after 171 calls / 194,458 tris (the whole shed is two meshes). The shed is
  fewer triangles than before and costs no more calls.
- Per frame per cart: one integer compare. No allocation, no DOM, no per-frame texture work.
- Crash hunt: I read the cart paths (`applyCarts`, `driveCart`, `cartmodel.apply`, the server `driveTo`) and found no leak:
  `setReels` rebuilds only when the width changes, the cart model's shell material is cloned once per cart, and
  `applyCarts` builds a view once per cart. The only per-frame allocations in cart code are the existing
  `material.color.set` calls (no allocation). I changed no driving physics beyond the dry-tank stop.

## Tests
`test/garage.test.mjs`: dry tank stops the cart, a pour gets it going, the can (fill, carry, pour, one at a time, electric has
none), the morning minimum and carry-over, the bucket thresholds, repair washes mud. The old "empty limps" and "new shift fills
the tank" tests encoded the previous design and were rewritten for the new one.

## Left for the owner / follow-ups
- Whether the dry cart should flash for the *driver* in the HUD as well as the centre line: not done (one centre line only).
- Gauges are on the rear bumper, so the driver sees them only in the rear view; the driver gets the low-gas prompt text instead.
