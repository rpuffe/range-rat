# fb2-dive: pump text out, float up with A, Gary's Grotto

Owner, wave 2:
- "The diving is better but need to be cooler, like a cave or something off the side, but needs to be more interesting and entertaining. ask the fun council for more ideas."
- "when diving we should be able to float up when pressing A. i miss that."
- "remove any reference to teammates pumping air because thats not implemented."

The council is in `design/council-dive.md`.

## Item 3 (shipped first): no more "teammates pump air"

**Finding.** The pump was half there: the server and `round2.js` still had a crank, `{t:'pump'}` messages and an air gain
from a Rat on the dock, but the owner never saw it work and the prompt only showed while a mate was already under. Since
the owner calls it not implemented, it is **removed, not hidden**: nothing in the game gives air to a diver except
coming up for it (item 2).

**Removed.**
- `dive.js`: `PUMP`, `pumpGain`. `airStep` keeps its `gain` argument (it now carries the float-up breath).
- `server/crew.mjs`: the pumper loop in `stepPond`, `pumpInput`, the `{t:'pump'}` action, `p.pumping/pumpTurns/pumpHeld/pumpAt`, `pumping` in the snapshot. (`POND.PUMP` in `sim.js` too.)
- `web/js/round2.js`: the pump crank, its capture, its prompt ("Pumping: circle either stick ..."), `pumpBegin/pumpEnd/pumpRate`.
- `web/js/main.js`: the dock prompt "Tap Ⓐ, then circle either stick to pump air to your diver", the press/release hooks and the `pumping` arguments to `scuba.tick`.
- `web/js/scuba.js`: the bubble column that boiled while a mate pumped. The tether line on the bed is now commented as the bag line (it is where the bag line ties off).
- Texts: the Controls screen line "Buddies pump your air" (`settings.js`), the README's "oxygen crank" and "buddy cranking the O2" (the Orbital's crank was already gone, `orbit.mjs`), the "Crank the washer or the dock and Lift air pump" row, `clubdays.js` and `sim.js` comments, and the "Pump air" row of `design/controls.md`.
- Left alone on purpose: the pond *pump* upgrade (a real shop row that clears sunk balls), the gas pump in the machine shop, the washer crank. They are different features that work.

**Test.** `test/scuba.test.mjs`: the two pump tests are replaced by float-up tests (below). `grep -ri "pump air"` now finds nothing in `web/`, `server/`, `README.md`.

## Item 2: float up with A

**Built.** Under the pond (and in the cave), hold the use button and your eye **rises**; let go and it sinks.
- Pure rule `buoyStep` in `web/js/cave.js` (tested): the lift eases in (a satisfying buoyant rise, about 1.1 s from the bed to the surface), stops at the top (the surface in the pond, under the roof in the cave) and sinks back the way the descent always did. A little bob while you hang at the top.
- **At the top you take a breath.** `main.js` sends `{t:'float', on}` only when you arrive at or leave the top; the server (`p.afloat`) stops the air draining and refills a full tank in `FLOAT.BREATH_SECS` = 5 s. It is cleared whenever you stop being under. Floating Rats cannot grab (dive down for that).
- **A tap still grabs.** Use under water grabs the chest, the treasure or a ball in reach at once; if nothing is in reach (or you hold it past 0.3 s) you float. So the prompt reads `Hold Ⓐ  Float up` when nothing is in reach and `Catching your breath` at the top.
- Space, left click and Ⓐ all do it today (they are all "use" in this build). **Hand-off to the input lane:** `design/controls.md` makes A / Space the float button and RT / click the use button, with `inputHooks.floatUp`. `inputhooks.js` was not on main when I shipped, so `floatHeld()` in `main.js` (next to `swimHeld`) is where to OR it in: `swimHeld || inputHooks.floatUp`, and drop the "use also floats" branch in `pressAct` (the block marked `fb2-dive`). Nothing else needs to change.
- There was no separate surface button to keep: you always surfaced by walking out of the water.

**Judgement calls.**
- Air stays a cost of staying down, not a timer to fear: the float is how you refill, so it is also Pat's "sit in the bubble" spot. It is crew-wide by being a rule of the water, not an upgrade.
- The creek dive is excluded (its eye is fixed to the creekbed and the snorkel breaks the surface).

**Tests.** `test/scuba.test.mjs` (the breath arithmetic) and `test/cave.test.mjs` (`buoyStep`; the `{t:'float'}` action stops the drain, refills, only while diving, and is cleared on surfacing).

## Item 1: Gary's Grotto, a cave off the side of the pond

**What it is.** The pond wall has a mouth on its east side (a 30 degree gap, 4.1 m wide). Swim in: a short tunnel (crystals down it that you can see from the middle of the pond), then a chamber about 12 by 9 m with a domed roof, glowing crystals, boulders and stalactites, a **stash of lost balls**, and at the back a **chest** under a framed photograph of young Gary ("GARY, 1987"). Over the mouth is a sign ("GARY'S GROTTO / STAFF ONLY. NOT A CAVE."). On the pond bed by the mouth lies a **sunken golf cart**, bag and clubs still in it, as a landmark.

**Rules (all in `web/js/cave.js`, pure, plus a small `stockCave/openChest` in `crew.mjs`).**
- Opens with the pond (Club day 2). No new save field except `caveChests` (chests ever opened).
- **A reason to come back every shift:** each shift the **first diver to swim in** lays the stash, `5 + 2 x Rats` plain lost balls (7 at 1P, 13 at 4P, max 14) at spots seeded by the day, so the route changes; unpicked balls stay and are topped up, never doubled. They are ordinary sunk balls (grab, bag, send up) but are **not** counted as pond clutter (no Pond Clarity change, not in the save), and the pond pump upgrade leaves them alone.
- **The chest** refills every shift and pays **the whole crew**: 100 x BV into the wallet, and the night's rows show every online Rat an equal share. Anyone can open it, alone or with a crew; no teammate is needed. The **first one ever** pays 200 x BV (the same as a Lost & Found treasure) and has the photograph in it. The toast names the day's haul ("Gary's rainy-day fund", "Unclaimed expenses, 1987", "A pirate's pension" ...).
- **The air pocket:** the dome rises about 0.85 m above the tunnel roof, so floating up in the chamber is a breath in the cave itself; you do not have to leave.
- **Wet only if you came in under water:** a Rat walking on the grass over the cave is not diving. Server: `wet = inPond || (diving && inCaveOnly) || creekDiving`; the client mirrors it for the swim speed and the underwater view.
- Balls cannot hit a diver in the cave (same rule as the pond, fb-pond item 2).
- Gasping out of air pops you up on the dock as before, with the bag spilled back.

**Scales 1 to 4.** The stash scales with the crew; the chest is crew-wide and needs one Rat. Nothing needs a mate to be at the dock.

**Perf (the hard constraint).**
- Draw cost: one merged, vertex-coloured, unlit rock shell (floor, walls, roof, boulders, stalactites; the crystals' light is baked into its colours, so **no real lights**), one unlit crystal mesh with fog off (so the crystals read as beacons down the tunnel), two small additive sprite sets (crystal halos, the chest's glow), the sign, the photograph, the cart and the chest (closed and open, one shown). About 6 to 9 extra draw calls and about 5k triangles while you are under; **0 from the shore and 0 while any of it is out of frame (frustum-culled)**.
- Per frame while under: one opacity wobble on two uniforms and the clamp for the sprite size; no allocation, no per-ball or per-Rat work. The buoyancy step is a few multiplies.
- The cave interior is darker and shorter-sighted than the pond (fog 7.5 m, near-black teal), one `scene.fog` change that already ran every frame.
- Low graphics: fewer crystal clusters and two crystals per cluster, no boulders or stalactites.
- Measured in headless Edge with `Emulation.setCPUThrottlingRate 6` (software GL, a shared and noisy machine, so read the *calls and triangles*, not the fps): the underwater scene is about 141 calls and 200k triangles with the cave culled; facing the mouth +9 calls, in the chamber +6 calls and about +2 to 5k triangles. The frame rate at 6x moved by less than the run-to-run noise (about 16 to 26 fps for the same view in the same session, with the cave on or off). The 200k-triangle baseline is the perf lane's.
- DOM: nothing new per frame. The chest toast is one `toast()` on one event.

**Judgement calls.**
- The floor is the pond bed's height (-3.0), so the tunnel runs on from the pond, balls rest at the same height, and `bedAt` needs no change.
- The mouth is a gap in the pond-wall cylinders (`WALL_ARC` in `cave.js`, used by the wall mesh in `main.js` and the wall caustics in `scuba.js`), closed above the tunnel roof by a lintel so you never see the sky through it.
- Stash balls are plain range balls: gold and lead stay the Deep End's job, so the cave never competes with Lost & Found.
- A fixed, small chest pay (100 x BV) rather than something that scales with the crew: it is crew-wide already, and it must not out-earn the shift.
- I did not add sound (no new assets): the echo and the drip are on the council's deferred list.

**Deferred (council order).** Ring race, a current, sonar, night dive, echo and drip.

**Why lazy.** Laying it at shift start changed the seeded goldens in `seam.test.mjs` (ball ids), and a crew that never dives should pay nothing for the cave. Laid on first entry, no seeded bot run changes, and the goldens were left alone.

**Tests.** `test/cave.test.mjs` (11): geometry sits where it should (mouth on the wall, tunnel meets the chamber, clear of the dock, creek and Deep End); dry on the grass above; the dome and the eye heights; `buoyStep`; the stash scales 1 to 4 and every spot is in the rock, off the chest, and not overlapping; the chest's pay and name; the server lays the stash on first entry, tops up, does not count the stash as clutter, none at the Muni; cave pickups; the chest pays once a shift, 2x the first time, crew-wide, and only beside it.

**Shots** (`design/shots/fb2-dive-*.jpg`, headless Edge, club2 preset, 960x540): `1-pond-east` (the cart by the mouth, the glow at the end of it), `2-mouth`, `3-tunnel`, `4-chamber`, `4b-chamber-floor`, `5-chest` (the photograph over it), `6-float` (floating under the dome as the chest is opened), `7-chest-open`.
