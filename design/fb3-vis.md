# fb3-vis: every upgrade shows on the range (owner feedback wave 3, the `vis` lane)

## What the owner said
"If the upgrades do something on the map or out in the range, we should have some visual indication. Sometimes like
the ball gutters, we don't see them and get confused, but it's not currently visible to the players." They also want
upgrades to feel more noticeable in general.

## What I built
- **`web/js/upgradevis.js`** (pure): `VIS`, one entry per shop row and per tier above 0. Each entry says what a Rat
  sees once the tier is bought (`look`), whether that look existed before this lane (`had`), where a beacon should
  stand (`at`), and a short reveal line. A tier with nothing to see carries a `why`. `test/upgradevis.test.mjs` walks
  sim.js `SHOP`, so a new row or tier without a look or a reason fails the build.
- **`web/js/views/upgrades.js`** (a venue-0 view): the new range props. Each tier builds once, the first time the crew
  owns it. A tier is one merged vertex-coloured mesh (`boxmerge.js`) plus, when it has words, one mesh of label quads
  on a shared canvas atlas. So it costs at most 2 draw calls, uses no lights, and does no work per frame.
- **The purchase reveal**: on a `buy` event, the tier joins a small queue (`createRevealQueue`).
  - **When it shows**: 6 s into the next shift, or 3 s after a buy made mid-shift.
  - **What shows**: a gold additive beam and a bobbing arrow over the thing for 7 s, a ping, and one line of at most
    8 words through `showMemo`. That is the MEMO slot of the centre arbiter, so it waits its turn behind the story card
    and PA lines.
  - **Limits**: one beacon at a time, and at most 4 queued. If two tiers of one row are bought overnight, only the
    newer one is revealed. The beacon is the only per-frame work, and it runs only while it is up.
- **Crew looks**:
  - **Shoes**: the Crew shoes row recolours every Rat's boots (`washrules.js SHOE_HEX`): yellow wellies, then white
    sneakers, hot-pink running shoes, and cyan carbon spikes. Mud still browns them.
  - **Dive gear**: the personal dive gear row puts a dive mask up on each Rat's forehead, so crewmates can see it.
    Its frame is yellow for the scuba tank, teal for twin tanks and orange for the scooter. Before this, `dive.js`
    said "kit: what mates see you wearing", but nothing drew it: a diver is drawn only as the surface boil.
  - **Wand**: the nozzle in your hands changes per tier of the wand row (`upgradevis.js NOZZLE`).
- **Covered bays**: the Club's bay roof and valance now go on only when the Covered bays upgrade is bought
  (`venues.js setCovered`). Until then the bays have bare posts and a beam.
- `scripts/look-shot.mjs --up '{"gutters":1}'` adds upgrades to a preset, for shots.

## Audit
Columns: the upgrade, its tier, the effect (read from the code), the visual before this lane, the gap, and the fix.
Tiers that `VIS` marks `had: true` already showed on the range or on the Rats; I read each one's mesh code (props.js,
ballreturn.js, people.js, cartamph.js, views/*). The 21 marked "Added" had nothing on the range or on the Rats.

| upgrade | tier | effect (code) | current visual (before fb3-vis) | gap | fix |
|---|---|---|---|---|---|
| gear | 1 Ball retriever tubes | pocket 8, reach 2.0 | Every Rat carries a retriever tube | no | — |
| gear | 2 Range buckets | pocket 25 | Every Rat carries a range bucket | no | — |
| gear | 3 Push pickers | pocket 60, auto-scoop 1.1 m | A push picker rolls ahead of every Rat | no | — |
| build | 1 Two new bays | +2 bays | Two new bays (fresh turf, gold numbers) | no | — |
| build | 2 Two more bays | +2 bays | Two more bays | no | — |
| build | 3 The new wing | +2 bays (the wing) | The new wing and its awning | no | — |
| cart | 1 Caged picker cart | cart: scoop 150, unload at return | The caged picker cart at the cart park | no | — |
| cart | 2 Wide gang reels | reels 4.2 wide, 300, speed 11 | Wider gang reels on the cart | no | — |
| cart | 3 A second cart | a second cart | A second cart beside the first | no | — |
| cart | 4 Autopilot | undriven carts lap the Ping Track | An empty cart laps the Ping Track by itself | no | — |
| amph | 1 ATV tyres | carts cross the creek | Every cart wears ATV tyres | no | — |
| amph | 2 Duck floats | carts cross the pond | Every cart wears duck floats | no | — |
| electric | 1 Electric carts | no gas, no pump minigame | nothing on the range | yes | Two green chargers at the repair shed; no fuel gauge on the carts |
| service | 1 Service plan | no machine breakdowns | nothing on the range | yes (and the shop text promised it) | A green SERVICE PLAN plaque on the repair shed |
| shed | 1 Kitchen | opens the kitchen (fries) | The kitchen opens: the boards come off | no | — |
| shed | 2 Electric peeler | auto-peel a basket every 10 s | nothing on the range | yes | An electric peeler beside the kitchen |
| shed | 3 Fry conveyor | a basket every 3 s | nothing on the range | yes | A fry conveyor beside the kitchen |
| returns | 1 The Far return | Far return: feed balls, bank in 6 s | RETURN 2 across the creek, its tube on stilts | no | — |
| returns | 2 The Back return | Back return by Blue | RETURN 3 by Blue, its tube joins the first | no | — |
| helpers | 1 One teenager | 1 teen picks up (8 at a time) | A teenager walks the range picking up | no | — |
| helpers | 2 Two teenagers | 2 teens | Two teenagers | no | — |
| helpers | 3 Three teenagers | 3 teens | Three teenagers | no | — |
| helpers | 4 Four teenagers | 4 teens | Four teenagers | no | — |
| washer | 1 Hand-crank washer | balls bank $2 once cranked | The ball washer appears on the return pipe | no | — |
| washer | 2 Electric washer | $3, auto-wash 1/s | A motor, a 240V plate and a status lamp | no | — |
| washer | 3 Industrial ball wash | auto-wash 5/s | Brent: a steel hood, brushes and a beacon | no | — |
| wand | 1 Fan nozzle | clean 1.5x | nothing on the range | yes | The wand nozzle turns yellow (fan) |
| wand | 2 Turbo nozzle | clean 2x, reach 9 m | nothing on the range | yes | The wand nozzle turns green and longer (turbo) |
| wand | 3 Foam cannon | foam: every fixture in a 2 m cone | nothing on the range | yes | A white foam nozzle and a wide foam cone |
| filler | 1 Old bucket filler | a bucket every 20 s | The old bucket filler by the basket | no | — |
| filler | 2 Bucket machine | a bucket every 10 s | The bucket machine replaces it | no | — |
| amen | 1 Covered bays | mats scuff half as fast | nothing on the range | yes (the Club roof was always up) | The green roof goes on over the bays |
| dive | 1 Scuba tank | 40 s air, bag 15 | nothing on the range | yes | A dive mask up on the forehead, yellow frame (crewmates see it) |
| dive | 2 Twin tanks and a dive light | 70 s air, bag 25, light | nothing on the range | yes | The mask frame turns teal |
| dive | 3 Dive scooter | swim 1.3x, bag 40 | nothing on the range | yes | The mask frame turns orange |
| pond | 1 Pneumatic ball tube | feed balls at the dock box, bank 6 s later | nothing on the range | yes (and the shop text promised it) | A red FHI tube box on the dock |
| pond | 2 Pond pump | clears a sunk ball every 8 s | nothing on the range | yes | A green pump on the dock, its hose in the pond |
| gutters | 1 Ball-return gutters | a TARGET drains all three cups; Stadium on: cups drain 1/s | nothing on the range | yes | Cyan pipes link the three greens; cyan collars on the cups and pins |
| drones | 1 Two drones | 2 drones collect strays (County) | Two drones fly the Yards | no | — |
| drones | 2 Four drones | 4 drones | Four drones | no | — |
| tether | 1 Orbital tether winch | reels in debris every 8 s | nothing on the range | yes | A yellow winch by the Lift, its cable up the tower |
| owner | 1 Crew colours | colours (set by Ball No. 1) | Site 12 in the crew colours | no | — |
| owner | 2 The Owner's Hustle | Hustle cap x3 in endless | null | no object by design: A scoring rule (the Hustle cap ×3), shown on the HUD multiplier | None needed |
| owner | 3 The statue | statue | A bronze Rat statue by the bank | no | — |
| landmark | 1 The Members' Bell | Bell: bonus round once a shift | The Members' Bell by the return | no | — |
| landmark | 2 The dimpl Tap Wall | Tap Wall: every 3rd deck order pours itself | The dimpl Tap Wall on the deck | no | — |
| landmark | 3 Stretch fireworks | Stretch +1 section, rockets | Launch racks on the stand roof | no | — |
| landmark | 4 Site 13's inspector | second Inspection Hour | Site 13's inspector, in his jacket | no | — |
| landmark | 5 A star named Gary | nothing (for Gary) | GARY in stars over the Lift | no | — |
| spruce | 1 Fresh paint | decor only | White posts and rails on the yard fence | no | — |
| spruce | 2 Bunting | decor only | Bunting over the fence | no | — |
| spruce | 3 Flower beds | decor only | Planters along the fence | no | — |
| spruce | 4 Lamp posts | decor only | Lamp posts on the lot path | no | — |
| spruce | 5 The fountain | decor only | A fountain in Rat Corner | no | — |
| cabin | 1 Hat stand | toy (no pay) | A hat stand in Rat Corner | no | — |
| cabin | 2 Radio | toy | A radio on a crate | no | — |
| cabin | 3 Mascot | toy | Dimples the foam gopher | no | — |
| cabin | 4 Flag pole | toy | A flag pole | no | — |
| poach | 1 Poach a regular | Site 13 regulars here today, their target -5% | — | no object by design: A once-a-day deal, not a thing: Site 13 regulars hit here today | None needed |
| ads | 1 A sign by the road | customers swing 25% more | nothing on the range | yes | An A-board ad beside the road sign |
| ads | 2 Radio spot | 55% more | nothing on the range | yes | A radio mast behind the lot |
| ads | 3 A blimp | 2x | nothing on the range | yes | A RANGE RAT blimp over the far field |
| shoes | 1 Sneakers | walk +15%, sprint 2.75 s | nothing on the range | yes | White sneakers on every Rat (High graphics) |
| shoes | 2 Running shoes | walk +30%, sprint 4 s | nothing on the range | yes | Hot-pink running shoes on every Rat (High graphics) |
| shoes | 3 Carbon spikes | walk +45%, sprint 5.25 s | nothing on the range | yes | Cyan carbon spikes on every Rat (High graphics) |
| hardhat | 1 Hard hats for everyone | a hit drops at most half, up in 1 s not 2.2 | A yellow hard hat on every Rat | no | — |
| mattress | 1 A mattress, taped on | first hit every 12 s ignored | A mattress taped on every Rat | no | — |
| suit | 1 A suit of armour each | first hit every 6 s ignored, stay up | A suit of armour and helmet on every Rat | no | — |

**Summary:** 68 tiers across 28 rows.
- **21 gaps, all 21 fixed:**
  - gutters
  - pond ×2
  - ads ×3
  - electric
  - service
  - kitchen peeler and conveyor
  - tether
  - covered bays
  - shoes ×3
  - wand ×3
  - dive gear ×3
- **2 tiers have nothing to show, by design:** the Owner's Hustle (a scoring cap) and the daily poach.
- **Thin spots I left as they were:** helpers and drones are moving actors, so watching them work is the indication.
  Autopilot (cart 4) has no static marker; the cart driving itself is the tell.

### The gutters (the owner's example)
**Before**, owning the gutters drew only a pale cyan ring, 0.25 m wide, round each cup, flat on the ground. From the
bays, 50 to 140 m away, it was invisible.

**Now**:
- cyan pipes (r 0.32 m) run cup to cup, A to B to C;
- each cup has a cyan collar;
- each 10 m pin has a 2.6 m cyan sleeve, which reads from the bays;
- a LINKED GUTTERS sign stands in front of Bowl A, facing the bays.

Shot: `design/shots/fb3-vis-gutters.jpg`.

## Truthfulness fixes (shop text)
- **Service plan**: "Nothing breaks. The mechanic waves." There is no mechanic in the game. Now: "Nothing breaks. A
  SERVICE PLAN plaque goes up on the repair shed."
- **Gutters**: "Linked pipes under every green" was invisible. It also did not say that from the Stadium on they
  drain by themselves (`tiered.js guttersDrain`). Now: "Cyan pipes link the three greens. A TARGET drains all three
  cups. From the Stadium on they drain on their own too."
- **Pond works, tier 1**: the text already promised "A red FHI box on the dock". No box was drawn, so I added one.
- **Covered bays**: the text now says the roof goes on: "A roof goes on over the bays. Mats scuff half as fast."
- Two tests pinned the old strings (`test/shop.test.mjs`, `test/tiered.test.mjs`). They now pin the new ones.

## Judgement calls
1. **Covered bays hides the Club's roof until bought.** The awning was always up at the Club, so buying "Covered bays"
   changed nothing you could see. Bare posts and a beam beforehand make the purchase obvious. The downside is that an
   unbought Club looks a little barer.
2. **A tier that already has a first-time tip keeps the beacon but drops its line.** Those tips are `settings.js
   BOUGHT_HINT`: the washer, the kitchen, the cart, the tube, the gutters and the bays. Dropping the line means the
   crew never reads two lines about one thing.
3. **The reveal uses the memo slot, not a new modal.** It queues behind story cards and PA lines, and it is pad-free:
   nothing needs pressing.
4. **Overnight buys are capped at 4 reveals, newest first.** A big overnight shop should not turn into a parade.
5. **Shoes are visible on High graphics only.** On Low, a clean Rat wears no boot meshes, and that perf rule stays.
   Mud still shows.
6. **The wand nozzle changes in your own first-person hands only.** Crewmates' wands keep the shared cached geometry.
   Tinting theirs means a material per Rat, which is not worth it.
7. **Electric carts leaves the gas pump in place.** I added green chargers but did not hide the pump: it is in the
   repair shed's single merged mesh (garageview.js). This is logged as open.
8. **Ads are decor that matches the row's names.** Tier 1 is an A-board by the road sign, tier 2 a radio mast behind
   the lot, tier 3 a RANGE RAT blimp, static over the far field.
9. **No reveal for crew looks, actors, landmarks, Spruce up or the Cabin.** The last three already announce their
   buys on their own.

## Perf
`node scripts/xbox-stress.mjs --scenarios endless,cart-club --secs 40` (headless Edge, CPU 6×, Xbox UA, auto graphics)

| scenario | when | p50 (ms) | p95 (ms) | p99 (ms) | worst (ms) | >33 ms | >50 ms | fps | draw calls (last frame) | errors |
|---|---|---|---|---|---|---|---|---|---|---|
| endless | before | 58.3 | 91.7 | 108.4 | 192 | 93.2% | 59.8% | 17.5 | 254 | 0 |
| endless | after | 58.2 | 83.3 | 108.3 | 225 | 88.9% | 53.5% | 18.4 | 242 | 0 |
| cart-club | before | 49.9 | 75 | 83.4 | 233 | 88.9% | 33.9% | 20.6 | 187 | 0 |
| cart-club | after | 41.7 | 75 | 83.4 | 200 | 82.1% | 29% | 21.7 | 220 | 0 |
| club4p | after only (it exercises the crewmates' shoes and dive masks) | 50 | 75 | 91.7 | 208 | 82.6% | 38.4% | 20.7 | 215 | 0 |

- **Frame times**: within run-to-run noise or better.
- **Draw calls**: this is a snapshot of the last frame, so it moves with where the camera ends up.
  - cart-club owns the A-board, the mast, the pond tube and the kitchen's peeler and conveyor. Each owned tier adds
    at most 2 draw calls; together that is about 10.
  - The cart-club rise (+33) is mostly the cart loop ending somewhere else: endless owns more of the new props and
    fell by 12.
- **No per-frame work** is added outside the 7 s beacon. On Low graphics the props stay, because they are the
  indication, but they cast no shadows and use a half-size label atlas.

## Shots
- `design/shots/fb3-vis-gutters.jpg`: the gutter pipes, pin sleeves and sign at Tiered.
- `design/shots/fb3-vis-yard.jpg`: the chargers and the SERVICE PLAN plaque at the repair shed.
- `design/shots/fb3-vis-kitchen.jpg`: the fry conveyor and the peeler beside the kitchen.
- `design/shots/fb3-vis-pond.jpg`: the FHI tube box and the pond pump on the dock.
- `design/shots/fb3-vis-roof.jpg`: the Club bays without Covered bays (bare frame).
- `design/shots/fb3-vis-reveal.jpg`: the RANGE RAT blimp, with the reveal beacon under it.

## Tests
- `test/upgradevis.test.mjs` checks:
  - coverage of every row and tier;
  - reveal lines are at most 8 words, and every line has a spot;
  - each tier added by this lane has a spot;
  - the queue's timing and cap;
  - every shoe and nozzle tier has its own colour;
  - prop placement;
  - the shop text matches what is shown.
- `node --test test/`: all pass.

## Left open
- The gas pump still stands with electric carts (judgement call 7).
- There is no static marker for autopilot.
- Crewmates' wand nozzles do not change.
