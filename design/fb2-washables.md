# fb2-washables: muddy boots you can spray off, and weird things to pressure-wash at every venue

## What the owner said
> We cant clean boots. we should have boots, and the ability to spray them off.
> We should add more weird things to powerwash as we get to each level.

## What was really there (found first)
- A Rat's boots were `p.grime` (0..3 layers). Only a **knockdown** put grime on (`knockDown` -> `addGrime(+1)`), spray took it off, and it
  fed the crew's Clean % (`bvtext.js bootsMud`). There was **no visible boot at all**, only a toast, so nobody could see them or
  knew to clean them.
- The self-rinse existed (`crew.wash(p, s, 'self')`) but the client only aimed it when `me.pitch < -1.0` (the stick's end is -1.4), and
  the prompt "look down to rinse your boots" showed only on the old no-backpack keyboard branch. So with the backpack, nothing said it.
- **A main.js bug on origin/main** (not mine, fixed here as its own commit): `!plugging` in the jump block references a variable the
  washer lane deleted with the plug. It threw a ReferenceError every frame ("[frame] kept running after"), which skipped everything
  after it in the frame (walking, the position sync, spray). Removed.

## 1. Boots
- **Visible boots on every Rat**: yellow wellies that turn brown with the Rat's grime (`bootHex(level)`, 0..3). One shared vertex-coloured
  geometry (`washmodel.js bootGeo`), one material per Rat for the tint, on the rig's Foot bones (and the shins on the classic model).
  Set from the snapshot's `p.grime` for every mate (`people.js setBoots`, called in `main.js`'s mate loop).
- **Your own boots**: two boots stand a metre ahead of you while you look down (`BOOTS.SHOW_DOWN` -0.55). The spray aims at them below
  `BOOTS.LOOK_DOWN` -0.85 (was -1.0), so on a stick it is a normal downward look. The same boots go brown -> yellow as the washer rinses.
- **Where mud comes from** (server, `server/venues/washables.mjs`): a layer per 16 m walked on mud (the creek's gravel, the pond's bank, the Muni's dry
  pond flat), a layer when you climb out of the pond or creek (never past 2 by climbing), and a rainy day makes the whole field muddy at
  30 % of that rate. The hub and yard are never muddy. Knockdowns still add one. Everything still resets each morning.
- **Spray them**: your own (washer out, look down, hold Use: a layer per 1.5 s of spray) or a mate's (spray them: a layer per 0.5 s, the
  existing Hose a Friend). "Boots spotless." and a glint on the last layer.
- **The consequence (judgement call)**: muddy boots **track brown prints** behind the Rat: one pooled InstancedMesh (24 prints, 10 on Low), one
  draw call, a print every 1.4 m of walking placed from the snapshot (no per-frame work), the oldest overwritten. I chose this over
  "slow you slightly": a slowdown is a hidden penalty on a crew game balanced for four, while prints are a fun readable trail to the pond
  and cost nothing in play. The existing Clean % pressure (`bootsMud`) is unchanged, so the boots already matter a little.
- **Text matches the code**: the toast only fires when boots got dirtier (the event now says `up`), and says what works ("Muddy boots. Look down and spray.",
  "Filthy/Caked boots lower Clean %. Spray them."); the prompt for the first 3 s with the washer out and muddy boots is "Look down, hold RT: rinse
  boots" (button from `bindings.js`). The old "look down to rinse your boots" string is gone. Low tier: a clean Rat wears no extra boots (the shoes are
  already merged in); only muddy boots are drawn.

## 2. The weird things (2 or 3 a venue, `washrules.js WEIRD`)
| Venue | Things |
|---|---|
| Muni | Gary statue (pigeons), gnome army (mud-caked), ball dispenser (graffiti) |
| Club | old golf cart (moss), vending machine (slime), club crest |
| Tiered | golf ball monument, keg stack |
| Stadium | scoreboard (bird poo), foam finger, trophy |
| County | scarecrow, fire hydrant (a gold one under it), county seal |
| Orbital | satellite dish (alien goo), moon rover, space rock |
| Endless | golden Owner statue, rival billboard, giant piggy bank |

- They are `crew.washables` registrations (`w:<id>` reaches them through `crew.wash`, reach, nozzle scale, per-Rat accounting: no new spray code).
  Server-authoritative and **crew-wide**: the dirt is one number per thing, every Rat's spray counts, so 1P can do them (5-9 s each) and 4P do
  them in seconds.
- **Daily refresh**: everything is filthy again at each morning (`startShift`).
- **Reward**: clean one -> a sign over it shows its secret (a sprite shown only then, <= 8 words), a jingle, and the **whole crew is tipped** (balls' worth of
  cash at today's price: 15-40 balls, `tipCash`), shared in the night's rows. The report gets a row "Weird things washed · N" with the tips.
- **Where**: the west yard, past the gate (x -15 .. -46, z about 6, in front of the fence path). I first put one at the gate and a screenshot showed it
  standing in the customers' path (the path runs east from the gate at z 5.5), so everything moved west of x -9. Clear of the repair shed, the cart lane, Rat Corner,
  the bays, the cave (`KEEP_OUT` + a test). Findability: with the washer out and nothing filthy near, one edge chevron points to the nearest, once a
  shift; within 12 m the prompt names it ("Hold Click: wash the old golf cart").
- **Perf**: each thing is ONE merged non-indexed vertex-coloured mesh (a few hundred to ~2k vertices), all **sharing one Lambert material**, no lights, no shader patch.
  The dirt is a per-vertex mask (top faces dirtiest), re-coloured on the CPU only when the server's dirt number changes (while it is sprayed, at most the snapshot
  rate), so there is **no per-frame cost**. Low builds coarser models (fewer segments). The sign is a sprite that only draws when clean.

## Controls
No new binding. `design/controls.md` gets one row: washer out + look down + Use = rinse your boots.

## Perf numbers (headless Edge, 1920x1080, CPU x6, Xbox UA, Auto -> the Xbox tier; `scripts/xbox-stress.mjs`, new scenarios `washables` and `boots`)
Baseline = origin/main plus the one-line `plugging` fix, same machine, same minute, 40 s each (other lanes share the machine; read as ranges):

| Scenario | build | p50 | p95 | >33 ms | draw calls |
|---|---|---|---|---|---|
| washables (Club, spraying at the old cart) | base | 44.8 | 71.2 | 86 % | 210 |
| | this | 45.7 | 71.5 | 88 % | 196 |
| boots (Muni, muddy walk, prints, boots on, items in view) | base | 28.0 | 48.8 | 29 % | 105 |
| | this | 29.4 | 54.0 | 33 % | 98 |

Within noise; the draw-call count did not rise (the 3 things + prints + boots are 5 calls, the rest is the scene's own swings). The Club scene itself is the perf lane's problem
(p50 45 ms at x6 with or without this).

## Tests
`test/washables.test.mjs` (13): the mud maths and boot colours, every line <= 8 words and matching the real mechanic, 2-3 things per venue with a model each and none
in a keep-out zone, the dirt/tip maths, the module and view wiring, the crew washing together (events, tip once, ledger share, snapshot, report row), reach and
venue gating, the morning refresh, the nozzle perk, each venue's own things (and endless), mud from the creek / pond flat / climbing out / rain, rinsing your own and a mate's
boots, and the cheapness checks (one pooled InstancedMesh, one shared material, no lights, Low switches). Full suite green.

## Not done / for the owner
- The things are simple code-built shapes (boxes, cylinders, ellipsoids); art can improve later. Sounds reuse the existing clean jingle and glint.
- The County's yards (x > 64) and the Stadium's jumbotron itself are not washables: the jumbotron stands outside the fence at the repair shed; a "scoreboard" in the yard is the bird-poo'd one.
- **Owner question**: is the tip too generous or stingy? 15-40 balls' worth per thing, 2-3 things a shift. Recommend keeping it: it is a small reward for walking to the yard.
