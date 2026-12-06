# fb4-cabin: the Rat Cabin is a cabin now

## What the owner said
"also the rat cabin thing, its just a yard. we should add a cabin and have the things outside, or something and every upgrade
makes the rat cabin more elaborate"

## What I built
A staff shack at the east end of RAT CORNER, against the right net, its front facing west down the plaza at the arch: arch,
fountain, cabin, in a line. The four toys moved off their arc round the fountain and now stand outside the cabin:

| toy | spot (x, z) | where |
|---|---|---|
| Hat stand | 59.6, 7.1 | on the porch, north end (behind the porch rail from tier 3) |
| Radio | 59.95, 4.5 | on its crate, under the lit window |
| Dimples | 58.6, 1.8 | by the door, beside the porch steps |
| Flag pole | 61.4, 0.75 | beside the south wall, on the side deck |

Constants: `web/js/cabin.js` `SHACK` (walls, door, window, porch, deck), `TOYS`, `cabinLook`, `lookKey`. Drawing:
`web/js/views/cabin.js` `cabinParts`. The Ⓐ trigger is still `toyAt()` on the `TOYS` spots, so the triggers moved with the props.

### Tier progression (every tier adds parts; the test fails if a tier adds fewer than two or drops one without a replacement)
| tier | the cabin | the toy |
|---|---|---|
| 0 (not bought) | a blue tarp on two poles over an upturned bucket | none ("The break room is a tarp and a bucket.") |
| 1 Hat stand | plank walls, a floor, a door; the tarp tied on as the roof, two old tyres holding it down; the bucket moves out front as a seat | hat stand |
| 2 Radio | a pitched tin roof with a rust patch, gables, a stovepipe; a lit window (frame, cross, sill) | radio under the window |
| 3 Mascot | a porch the length of the front, steps, two posts, a porch roof, string lights sagging along its edge (they glow), a rail at the north end, a bench (the bucket becomes its side table) | Dimples |
| 4 Flag pole | a railed side deck along the south wall, green shutters and a green door, the RAT CABIN board over the porch ("Staff only. Mostly.") | flag pole on the deck |

Touches from other crew upgrades (all merged into the same mesh, so they cost no draw calls), each only once the part it hangs
on exists:
- Spruce up, Fresh paint: white corner boards, and the window frame goes white.
- Spruce up, Bunting: a string of flags along the top of the front wall.
- Spruce up, Flower beds: a window box of flowers under the window.
- Club amenities (the covered bays): the porch roof is green-and-white canvas, like the bays' roof, instead of tin.

### Shop text (every line is true of the build)
- 0: "The break room is a tarp and a bucket."
- 1: "Plank walls for the Rat Cabin, and a stand of silly hats by the door. Click or RT tosses one."
- 2: "A tin roof, a lit window and a tinny radio under it. Click or RT plays a tune."
- 3: "A porch with string lights, and Dimples the foam gopher by the door. High-five him."
- 4: "A side deck, a RAT CABIN sign and a flag pole. Click or RT runs the pennant up."
- Buy lines (`CABIN_LINES`, the feed): "The cabin has walls! And hats." / "A roof, a window, a radio!" / "A porch! And Dimples. He is foam." / "A deck, a sign, a flag! Fancy."
- `upgradevis.js` VIS: the cabin rows describe the new looks, and each tier now gets a purchase beacon over the cabin (no
  centre line: the buy's feed line already says what came).

### Judgement calls
- **Where:** the plaza's east end (x 59.1..63.3 with porch and eaves, z 0.3..7.7). Nothing there before; it is 0.7 m short of
  the right net (x 64.5) and clear of the fence's flower beds (z 7.95+). The return (27, 1.8), the cart park (31..35, 10), the
  kitchen (42, 6) and the bays (x ≤ 18 and the wing to the west) are all 15+ m away; checked from above at the Stadium, the County
  and endless (`fb4-cabin-over-*.jpg`). Gary's van path runs outside the fence (z 14).
- **The fountain moved 2.5 m west** (spruce.js `FOUNTAIN` x 57.5 → 55, `CORNER.x` with it) so there is a 1.3 m walkway between
  its basin and the porch. It is still the plaza's centrepiece between the arch and the cabin.
- **Tier 0 is visible from day 1:** a tarp and a bucket in the empty corner (one draw call). It is the shop's joke made real
  and tells you the corner will be something. The plaza, path and arch still appear only once a toy or the fountain is bought.
- **The radio sits on its crate under the window**, not inside it: it stays reachable from the porch and the toy code did not
  change.
- **The tier names are unchanged** (Hat stand, Radio, Mascot, Flag pole): the descriptions now lead with the cabin step.
- **Walkers pass through the cabin**, as they do every building in the yard (no new collision): nothing to get stuck on.
- **"Staff only. Mostly."** on the sign names no feature.

### Controls (left for the controls pass)
I did not touch `TOY_PROMPT` or `promptFor` (same shape, same `Ⓐ` placeholder). The shop descriptions keep their existing
"Click or RT" clauses word for word; the controls lane should route those through the bindings helper along with the prompts.

## Perf
Static, no per-frame cost: the cabin is one merged vertex-coloured Lambert mesh, plus one unlit mesh for the window pane and
the bulbs (from tier 2), plus the tier-4 sign plane: at most 3 draw calls. The toys now share one material. It is rebuilt only
when `lookKey` changes (the cabin tier, a touch, or the graphics tier), checked by a string compare on each snapshot. Low graphics
drops the plank seams and the crooked board and halves the bulbs, bunting, flowers and rail balusters. No lights.

What it costs (measured in the page, `rr.scene`):

| | draw calls | triangles |
|---|---|---|
| tier 0 (tarp and bucket) | 1 | about 110 (counted from its parts) |
| tier 4 + every touch, High: the cabin | 3 (solid, glow, sign) | 1,722 |
| tier 4 + every touch, Low: the cabin | 3 | 1,146 |
| the cabin view in all (cabin + 4 toys + plaza and arch), High | 10 | 3,180 |

Before this lane a fully bought corner was 7 draw calls (the hat stand, radio, mascot and flag pole, the flag cloth, the plaza,
the arch sign; the thrown hat is hidden until tossed): the cabin adds 3 at most, 1 at tier 0.

`node scripts/xbox-stress.mjs --scenarios boots,club4p --secs 40` (6x CPU throttle, Xbox UA), all 0 errors. **The machine
was at 100% CPU from the other wave-4 lanes the whole time, so these frame times are noise**: the same club4p build ran at
p50 90 and 155 ms back to back. The presets own no cabin, so I also ran them with `up.cabin` forced to 4.

| run | boots p50 / p95 | club4p p50 / p95 | errors |
|---|---|---|---|
| origin/main (6b1961c) | 60.1 / 158.2 | 69.3 / 128 | 0 |
| this branch (tier 0 in the presets) | 69.2 / 141 | 68.2 / 158.6 | 0 |
| this branch, cabin 4 + Spruce 5 forced | 39.6 / 89.7 | 110.1 / 329.9 | 0 |
| A/B club4p, cabin 0 / cabin 4, run 1 | | 155.2 / 443.8 vs 128.3 / 378 | 0 |
| A/B club4p, cabin 0 / cabin 4, run 2 | | 90.2 / 178.9 vs 48.9 / 139.9 | 0 |

The A/B pairs (same build, only `up.cabin` differs, interleaved) show no cost above the noise: the cabin-4 run was the
faster one both times. The honest claim is the static one above: at most 3 more draw calls and about 1.7k triangles, nothing
per frame. Re-measure on a quiet machine if the perf lane wants frame times.

## Tests
`test/cabin.test.mjs`: the toys stand outside the cabin, 2.5 m apart, facing the way in, clear of the fountain; the cabin is on
the plaza, short of the net and the flower beds, far from the return, the carts and the kitchen; every tier adds at least two
parts and drops one only for its replacement; touches appear only when their part exists; unrelated upgrades never change
`lookKey`; every shop line and VIS look names what its tier adds. `signs.js` registers the RAT CABIN board.

## Shots
`design/shots/fb4-cabin-before.jpg` (the old arc), `-t0..t4.jpg` (each tier from the arch, Muni day 3), `-touches-dusk.jpg`
(tier 4 with every Spruce tier and the covered bays, at dusk), `-low.jpg` (Low graphics), `-over-{stadium1,county1,endless}.jpg`.
