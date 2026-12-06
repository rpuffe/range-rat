# Wave 4: knife2 lane (a second knife upgrade)

## What the owner said

Add a second knife upgrade. The existing $60 knife buy becomes a plain, real-life Standard knife (drop point, straight
grip, small guard) in the same over-realistic photo skin as the karambit, keeping today's +17 % run. The Karambit
becomes tier 2: a later, pricier buy that runs +22 %. A crew that already owns the knife keeps its karambit. Everything
that knows about the knife must handle both tiers.

## What I built

- **The row** (`web/js/sim.js` SHOP `knife`, title now "Knives"): tier 1 "A knife each", $60, Muni day 2 (unchanged
  place and price); tier 2 "A karambit each", $2,500, `minVenue: 2` (Tiered). Both are crew rows (×2.2 at 4P: $132 and
  $5,500). Before Tiered the tile reads "Next: A karambit each · Unlocks: Tiered Entertainment Range".
  `perks().knife` is now the tier (0/1/2) instead of a boolean; every existing truthy check still works.
- **Rules** (`web/js/hand.js`): `KNIFE.SPEEDS = [1, 1.17, 1.22]`, `knifeTier`, `knifeName` ('knife' / 'karambit').
  `handSpeedMul` and `handShows` read the tier, so a mate's rig gets `'knife'` or `'karambit'`. `handLine`: "Knife out.
  You run faster." / "Karambit out. You run even faster." The slash prompt says "RT swing the knife" or "... the
  karambit" (`main.js`).
- **The standard knife model** (`web/js/stdknife.js`, new, authored in code like `karambit.js`): a drop-point blade
  (extruded shape), a box crossguard, an 8-sided open stacked-leather grip and an 8-sided pommel. About 100 triangles.
- **Skin** (`web/js/knifeskin.js`): `skinnedStdKnife()` uses the karambit's two materials and two pictures. The blade,
  guard and pommel are one mesh on the blade material (the plate photo, vertex-coloured plain steel grey rather than the
  Fade, bent face normals for the same matcap sweep); the grip is the leather material. No new texture, no new material,
  two draw calls, one shared geometry for every copy.
- **First person** (`web/js/knife.js`): one view, two rigs; `update(..., knife)` picks the model by tier. The karambit's
  pose, hooked slash and twirl are untouched. The standard knife is forward-grip on the left, blade up and leaning
  forward. Its swing is a straight stab (forward and a little in, the blade tipped level); its inspect is a look-over
  (1.5 s: up and in, more upright, a half turn over about the blade and back). The standard knife's meshes are built the
  first time it is shown; the hidden rig costs nothing.
- **Mates** (`web/js/people.js`): every rig has both (`parts.knife` the standard knife, `parts.karambit`), only the
  carried one visible. The standard knife is forward-grip with a straight stab; the karambit's pose and slash are
  unchanged. `main.js setMateGear` passes `'knife'` / `'karambit'` through.
- **Saves** (`server/crew.mjs`): save version 6. `migrateShop`: a save with `v < 6` and `up.knife >= 1` gets
  `up.knife = 2`. Before this lane the row's only tier was the karambit, so every old crew keeps the karambit it bought.
  Saves without a `v` (tests, hand-typed dev saves) are taken as current. Presets are v5 with no knife, so they are
  unaffected (no regeneration needed: no preset owns the row).
- **Unchanged by design, checked for both tiers:** the R3 / V / 3 slot (owning either tier gives the slot), the no-knock
  window and the knockdown (`knifeSwing` reads `perks.knife` truthiness), the giant-carry block. Badges and the end-of-day
  report never mention the knife. The tip (`settings.js`) is now "Knives! V pulls yours out: run faster." (either tier);
  the buy toast names the tier ("You bought: A karambit each"). `upgradevis.js` has the new tier's look.
  `design/controls.md`: "once the crew owns knives: the standard knife, later the karambit".

## Judgement calls

- **Karambit price and venue: $2,500 base at Tiered (venue 2).** The owner asked for roughly $2,000–3,000 at the
  next venue after the Club. Tiered's other crew rows cost $20,000–50,000 (the foam cannon, suits of armour, the gutters),
  and the Club's 4P surplus is about $6–12k a shift (`design/fb-pacing.md`). So $2,500 ($5,500 at 4P) is a fun
  first-morning treat at Tiered, not something to save for. That mirrors the $60 knife, which is a cheap treat on Muni day
  2. I took the middle of the owner's range.
- **No new grip texture.** The owner said to download one only if needed. A stacked-leather grip is a real, classic
  fixed-blade design, so the standard knife reuses the karambit's leather photo. That means no download, no new credit,
  and no extra texture memory on the Xbox. The two knives still read differently: a straight grey steel blade with a
  guard and pommel against the karambit's violet-to-cyan claw and ring. CREDITS.md and the join-screen credits are
  unchanged because no file was added.
- **The plate photo on a plain blade.** I reused the blade JPEG (the owner's suggestion). Its rusty tread diamonds show
  through the steel grey, and the JPEG-pasted-on look is the joke.
- **The tip stays one tip.** The "knife" hint fires once, at the first buy. The karambit's arrival is told by the buy
  toast and the new "Karambit out. You run even faster." line. I added no second hint.

## Tests

- `test/knife2.test.mjs` (new): the +17 % / +22 % speeds and `knifeTier`; `handShows` / `handLine` / `knifeName` by tier;
  the shop row (title, tiers, $60, Tiered lock, prices, the 4P scale, maxed); the save migration (v5 1 → 2, v6 1 stays 1,
  a reloaded save does not step twice, a fresh crew buys standard then karambit); both tiers knock a mate down. It was red
  before the change: hand.js had no `knifeTier`, `knifeName` or `KNIFE.SPEEDS`.
- `test/knifeskin.test.mjs`: the standard knife has two meshes on the karambit's materials, one geometry, under 300
  triangles, and still only two pictures.
- `test/giant.test.mjs`: the giant-carry lock runs for both tiers.
- I updated tests that encoded the old design: the save is v6 (economy, goalcard, round2, scuba), and `KNIFE.SPEEDS[1]`
  replaces `KNIFE.SPEED` (washer).

## Flows, stress, shots

**Flows** (`node scripts/flows.mjs --only hands,handspack,padknife,bossknife,crew`): 61 checks, 60 passed on the first
run. The failure was `handspack`'s boots check (looking down, it found no boot meshes under you). It passed on a rerun,
on this branch and on a detached origin/main checkout. It is a timing flake in that check, unrelated to the knife. All
the knife checks passed:
- **hands:** the tile sells "A knife each" (17%) first, then shows "Next: A karambit each · Unlocks: Tiered". "Knife out"
  and "Click swing the knife" appear. The standard model shows. Running is **x1.175** (8.24 m to 9.68 m in 1.5 s).
- **handspack:** a v5 save with knife 1 loads as `up.knife 2`. The karambit model shows. Running is **x1.214** (8.25 m to
  10.02 m).
- **padknife:** "RT swing the knife · R-click put it away", with the tier 1 model.
- **bossknife** (standard knife): the no-knock window holds.
- **crew** (an old save): A sees the karambit in B's hand, not the standard knife.

`node --test test/` passes; `node --expose-internals scripts/buttonlint.mjs` is clean.

**Stress** (`node scripts/xbox-stress.mjs --scenarios boots,washer,club4p --secs 40`, p50 / p95 ms, 0 errors in every
run). Several lanes share the machine, so I ran origin/main back to back as the control:

| scenario | baseline | main | this branch | branch, standard knife out (`--knife 1`) |
|---|---|---|---|---|
| boots | 29 / 48 | 28.1 / 41.2 | 28.3 / 47.6 | 28.2 / 47.2 |
| washer | 38 / 76 | 47.1 / 86.9 | 46.0 / 86.4 | 48.5 / 86.4 |
| club4p | 40 / 70 | 40.1 / 70.6 | 40.0 / 77.7 | 48.8 / 79.6 |

Knife out, like for like (washer, club4p): main with the karambit is 48.5 / 86.2 and 47.8 / 79.1; this branch with the
karambit (`--knife 2`) is 48.0 / 87.7 and 48.3 / 79.2. The branch matches main. Washer runs above its baseline on main
too (machine load). One pre-existing thing I didn't chase: any `--knife` run shows about 400 calls and about
1,400 geometries a minute in washer, on main as well. The knife-out seat never sprays in that scenario, so it plays a
different game. It is not the knife model.

**Shots** (design/shots, each 28–36 KB): `fb4-knife2-std-fp`, `-std-inspect` (mid look-over, turned up and over),
`-std-stab`, `-std-mate` (a mate holds the standard knife), `-karambit-fp`, `-karambit-inspect` (mid twirl),
`-shop-muni` (after the $60 buy: the karambit locked till Tiered), `-shop-tiered` (the karambit for sale, $2,500 solo).
Made with `node scripts/knife-shot.mjs <prefix> --tier 1|2` and `--shop`.

## Commits

- the code change (see git log, "fb4 knife2: ...")
- this log and the shots
