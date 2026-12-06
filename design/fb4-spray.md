# fb4-spray: know what needs spraying, and a County that explains itself

## What the owner said
> anything we need to spray, we should be notifeid about it, or hilighted, or something so we know what needs to be
> cleaned!!! we add stuff to clean, but we should make it easier to know.

> what does the inspector do in the county level, it seems kinda pointless of a level so we should make that more clear,
> or something

Mid-wave the owner approved the County suggestions outright: glowing or ringed hazards with an on-screen hazard counter,
a visible ground circle where the inspector walks with a clipboard over his head, and more slice so the Yards and the
Zoning van come into play.

## 1. Every sprayable thing, and how a player found out before this lane

| thing | where it lives | the dirt | how you found out before |
|---|---|---|---|
| the road sign, the ball return (`stand`), every built mat | `sim.js FIXTURES`, `s.fixtures` | mud 0..1, customers scuff it | mud splotches/texture on the thing (`props.js`, `mud.js`), the Board's pips, CCTV markers (only with the CCTV on), Gary's marks on his inspection, the morning deal (`morning.js`), the Spotless toast when you finish |
| carts | `s.carts[i].mud` | mud per metre driven | the shell's brown tint, "(a cart is muddy)" on the station prompt, the day-2 nudge arrow |
| the weird things (2-3 per venue) | `washrules.js WEIRD`, `WASH_TARGETS` | filthy every morning | their grime colour; a prompt only within 12 m |
| your boots | `p.grime` 0..3 | mud walking, knockdowns | the boots' colour, brown prints, a prompt in the first 3 s with the washer out |
| a mate's boots | same | same | their boots' colour |
| County hazard balls | `b.kind` `hazard` / `hazwet` | a customer ball in the hose's reach | lime-green ball (cyan once sprayed), "N HAZARDS" on the Board, a rally deal below the line |
| MOW-E's gunk | `crew.mower.gunk` | the boss fight | the boss bar across the top, the blobs on it |
| the ball washer's dirty balls | `crew.washer` | balls in the hopper | the washer's front board (cranked, not sprayed) |

Nothing on screen said "these N things need you" across the game: each had its own hint, most of them only once you
were already next to the thing.

## 2. One way to see dirt, everywhere (`web/js/dirtrules.js`, `web/js/views/spraymarks.js`)
One visual language, at every venue, for everything you can spray:

- **In the world: a cyan drop.** A round badge with a water drop floats over each dirty thing, with a pulsing cyan ring
  on the ground under it. A County hazard that has been sprayed (wet) swaps to a **yellow down arrow**: bag it. All the
  drops are one `THREE.Points` (one draw call, a two-icon atlas, about 5 % of the picture's height near and never under
  3.75 % far off, so they read on a TV across the range); all the rings are one `InstancedMesh` (one draw call).
- **On screen: one HUD pill, bottom left.** `➤ 5 TO SPRAY`, its arrow turned toward the nearest marked thing (15°
  steps, written only on change). Muddy boots of your own (2+ layers) add `· BOOTS`, or alone read
  `BOOTS: LOOK DOWN, SPRAY`. At the County during Inspection Hour the pill turns amber:
  `➤ INSPECTION 0:45 · 3 HAZARDS`, its arrow on his patch, the count live (hazards inside his ring right now).
- **Newly dirty: one feed line** (never the centre slot), e.g. "A mat got muddy. Spray it.", "Hazard ball landed!
  Spray it, then bag it.", several at once "3 new things to spray. Follow the drops." At most one every 30 s, hazard
  lines at most every 45 s, and none in the first 8 s of a shift (the morning's mud is not news).
- **Clean: a burst.** When a marked thing leaves the list (sprayed Spotless, or a hazard bagged) a cyan ring bursts
  outward from it and fades (two pooled meshes). It lands with the existing Spotless toast and jingle, the weird
  thing's secret sign, or the hazard's bag line, so no new sound was added.

What counts (`dirtrules.js`):

| thing | marked at | cleared at |
|---|---|---|
| sign, return, each built mat | mud over `PIP.GREEN` (0.34): the Board's pip just turned amber | Spotless (0.05, the server's snap) |
| a cart | mud over 0.5 (the autopilot's rinse line) | Spotless |
| a weird thing | dirty (from the morning) | `DIRT_DONE` |
| a County hazard | it lies there (drop while dry, arrow while wet) | bagged or written off |
| your boots | 2+ layers (HUD only: they have no place on the map) | under 2 |

Left out on purpose: MOW-E (the boss bar already is its marker) and mates' boots (they move every frame; their owner
sees their own `· BOOTS` instead).

### Judgement calls
- **Hysteresis**: a mat is marked when its pip turns amber but stays marked until it is Spotless, so a half-sprayed mat
  doesn't lose its drop, and the burst lands with the Spotless toast instead of a moment early.
- **The feed, not the centre**: mats cross the line all shift. A centre line for each would break "one centre text at a
  time"; the feed line plus the HUD count is enough, rate-limited.
- **Rings stay on Low.** The Xbox runs Low, and the rings are what read on the ground at range (the hazards above all).
  They are one draw call. The perf numbers below are with them on.
- **A view, not main.js**: `views/spraymarks.js` is a venue-0 view (one line in `views/index.js`); it reads
  `ctx.crew()`, `ctx.balls()`, `ctx.cartViews` and `WASH_TARGETS`. No main.js edit.

## 3. The County explains itself
What the Board already showed: the Zoning gauge with `ZONING 62% · 7 HAZARDS`, and during his visit
`INSPECTION · NEAR MIDDLE · 0:45` (`bvtext.js kpiNoteOf`). The ALERT named his place, a screen-edge chevron pointed at
him once, a white beam stood over him, and his patch was a thin white ring (4 % of its radius wide), hard to see past
20 m. Hazard balls were lime green with nothing else on them.

Built (`web/js/views/county.js`, plus section 2):
- **Hazards glow and count**: every hazard gets the cyan drop and ground ring (a yellow bag arrow once sprayed), and
  the HUD pill counts them with everything else.
- **His patch**: a broad amber ring (10 % of the radius) with a faint amber floor inside, pulsing as before; one more
  mesh, a child of the ring.
- **The clipboard**: a clipboard badge (a sprite, one shared material) over his head, on both inspectors (FHI and
  Site 13's man on retainer).
- **The readout**: while he's on site the HUD pill turns amber, `➤ INSPECTION 1:12 · 3 HAZARDS`, its arrow on his
  patch; the count is the hazards inside his ring right now (the Board's `n` is the count when he arrived).

### More slice (owner-approved)
`SLICE.CHANCE` 0.15 -> 0.25 (`web/js/county.js`). Measured with a seeded 420 s County shift, Rats idle, nobody visiting
the Yards (`node` over `server/crew.mjs`, seed 2; hazards off to isolate the strays, i.e. a crew that bags its hazards):

| slice | crew | Yards share | vans a shift | first van | s under the line |
|---|---|---|---|---|---|
| 0.15 | 1 | ~4.5 % | 2 | 3:37 | 60 |
| 0.15 | 4 | ~4.5 % | 3 | 1:43 | 91 |
| 0.25 | 1 | ~7.5 % | 5 | 2:08 | 274 |
| 0.25 | 4 | ~7.5 % | 6 | 1:02 | 326 |

At 0.15 a crew that bags hazards could ignore the Yards for half a shift; at 0.25 one Rat's Yards errand (or the
drones) is part of the job. The cleanup has no customer balls, so the bell's Zoning (the Tiered+ gauge rule) can be won
back. Prices and goal cards didn't change, so the presets were not regenerated. `test/county.test.mjs` pins the new
band (6-10 %; it was 3-7 %).

## 4. Checked in headless Edge
`spray-scr/check.mjs`-style CDP runs (Xbox UA, auto graphics = the Xbox tier):
- muni4: `5 TO SPRAY` (the stand, the sign once its pip turned amber, the three weird things), drops over each;
  `design/shots/fb4-spray-muni-drops.jpg`.
- county1: hazards came and went (`6 TO SPRAY` .. `11 TO SPRAY`), a "2 new things to spray. Follow the drops." feed
  line, and at T-3:30 the pill turned `INSPECTION 1:14 · 3 HAZARDS`, its arrow straight up when facing his patch;
  `design/shots/fb4-spray-county-inspect.jpg`, `design/shots/fb4-spray-county-hazards.jpg`. No page errors.
- Tests: `test/dirtrules.test.mjs` (the list, the hysteresis, the cap, the words <= 8, the rate limit); the full suite.

## 5. Houses behind the back yards (owner: "we dont see houses, but we see backyards. can we fix that?")
`web/js/views/countyhouses.js`, layout `web/js/county.js houseLayout` / `HOUSE`, test `test/countyhouses.test.mjs`.
- One house at the far end of each of the four yards, **past the right net** (back wall at x 98.8, the net at 96.5),
  so nothing a ball, a drone, the van or a stray can reach. 16 m wide, 9 m deep, centred on its yard.
- Each faces its yard: a back door with a step and a warm patio light, windows either side (a row upstairs on the
  two-storey ones), a gable roof, a chimney or an AC unit, a back porch (deck, posts, a little roof) or a patio (a slab
  and two chairs). Four wall colours: cream, sky blue, terracotta, sage.
- Cost: every box is vertex-coloured on one shared Lambert material (the lights on one shared unlit one), built into
  the County's static group, so `mergeStatic` folds all four houses into two draw calls. Low skips window trims,
  chairs, porch posts and the AC grille.
- Judgement call: the first cut was 24 m wide and read as barracks; 16 m reads as a house. A scenery tree (from
  `scenery.js`'s random side zones) grows through one roof corner; I left `scenery.js` alone (shared file).
- Shots: `design/shots/fb4-spray-houses-mats.jpg` (from the mats), `design/shots/fb4-spray-houses-above.jpg`,
  `design/shots/fb4-spray-houses-close.jpg`. Draw calls in that County scene: 153 with the houses (they merged).

## 6. Perf
`node scripts/xbox-stress.mjs --scenarios washer,washables,endless,club4p --secs 40` (6x CPU, Xbox UA). The machine
was saturated by the other wave-4 lanes (CPU at 100 %, ~60 Edge and ~40 node processes), so frame times swung 2-3x
between identical runs. Interleaved A/B on a scratch worktree of the base commit, p50 / p95 ms:

| scenario | base 1 | spray 1 | base 2 | spray 2 | baseline at start (quieter) |
|---|---|---|---|---|---|
| washer | 80.5 / 387 | 88.9 / 218 | 97.2 / 217 | 39.7 / 137 | 39.6 / 69.6 |
| washables | 115 / 280 | 170 / 300 | 58.6 / 110 | 160 / 575 | 40.3 / 67.9 |
| endless | 129 / 370 | 48.0 / 233 | 87.2 / 198 | 20.0 / 221 | 49.5 / 88.3 |
| club4p | 69.9 / 277 | 49.6 / 117 | 48.8 / 151 | 147 / 384 | 40.0 / 77.2 |

No signal either way under that load; every run had 0 errors. So I measured the cost directly instead:
- **Draw calls**: +2 (the drops, the rings) at every venue, +2 more for a moment while a burst plays; the houses merge
  into the County's static draws (153 calls in the County shot with them).
- **Per frame**: two uniforms (the pulse), a burst's scale while one plays, and a check of each muddy cart's pose.
  No allocation, no DOM.
- **5 Hz rebuild** (node, 800 balls at the County, 40 markers): 228 µs with the first cut's change signature (a
  string built each rebuild); replaced by a slot-by-slot compare: **12 µs**, no allocation. The HUD writes only on change.
