# Map review: every venue, every map-changing upgrade (wave 2, lane `mapreview`)

> Owner: "For the map layout, we should get a map design expert to look at it, and suggest fixes. Dont do anything overly
> hard or game breaking, but we should make adjustments. the expert should look at ALL levels/upgrades, and make
> recommendations."

Judged as a level designer for a casual couch crew of four on a TV, against the core loop (collect in the field, walk or
drive back, bank at the return), wayfinding, clutter, cart routes, spawn and entrance space, readability from the game
camera, and props facing the wrong way.

## Handoff

After the layout lane shipped (`d422078`, `3d3462d`, `2ef6c3f`) the coordinator gave the handoff items to this lane.
I re-checked every one against the new layout (RAT CORNER at x 50.6 to 63, the calmer entrance, the line at z -2).
Shots `fb2-map-v2-*.jpg` are the re-check. What is still open:

**Owner question:**
- **R12. "KITCHEN" and "SNACK SHED"** are both on the same building from the Club on. The shop row says "Snack shed", and
  the owner says "kitchen". Pick one word everywhere. I recommend KITCHEN. Not changed: it is player-facing naming.

**For later (M/L, design-level):**
- **R7. Half the balls land left of centre, but the only near bank is at the far right** (the return, x 27). The mean
  walk from a landing to the return is 68 m; with both field returns it is 47 m. A "Left return" in the left-near zone
  (around (-30, -40), across the creek's inflow) would cut the worst walks. It is a new crew-row tier, a tube, posts and
  an economy check: M/L.
- **R13. The Orbital Lift** (-44, 5) is 71 m from the return, and riding it is the venue's core action. Bringing the Lift
  in to around x -30 would mean moving the wing bays: L.
- **R14. No hub map or "you are here"** for a fresh crew. The CCTV overview covers the field, not the yard: M.
- **R15. Yard numbers on the County lawns**: S, but it is new player-facing text on a venue I did not change; left.

**Re-checked and closed without a change:**
- **R1. Decongest the hub.** The layout lane's three items did it: the line is forward at z -2, the toys and the fountain
  are in RAT CORNER, the entrance is calmer (`fb2-map-v2-club-hubtop.jpg`, `-hubright`, `-corner`).
- **R5. A cart lane through the hub.** With the line at z -2, x 30 to 35 from the cart gap to the field is clear: the
  wash pad is flat, and the whistle post (31.5, 1.2) stands only during MOW-E events. I did not paint a stripe: it would
  be one more decal draw call for a lane that already reads.
- **R8. The tube's last post** (36.5, -0.8) is outside the cart lane (x 30 to 35) and clear of the line. Rerouting the
  trunk behind the hub would move `TUBE_TRUNK` and the cart rule for no gain now.
- **R10. Tiered's left crew bay** is at z -2 with the line, clear of the deck stairs (`fb2-map-v2-tiered-stairs.jpg`).

## What I built (phase 2)
S effort, low risk. None of them adds a draw call: each is merged into a mesh that was already drawn. The details, shots
and perf numbers are in `design/fb2-mapreview.md`.
- **R2.** Crossing markers: striped gateposts with pennants at both cart bridges, and a shorter post at the Plank and the
  Stones (in terrain's `bridges` mesh).
- **R3.** MOW-E's shed: a real shed at (-58, 4), so the Boss comes out of a building and not out of a door hanging in
  the air (in terrain's props mesh; visual only, the seam goldens pin `cartBlocked`).
- **R4.** The Stadium jumbotron moved from z 14 to z 16.2 (`signs.js JUMBO`, the `jumbo` sign follows), so its right
  leg no longer comes down through the repair shed's roof (`fb2-map-r4-shedjumbo.jpg`). Not further back: the promotion
  reveal camera stands at z 22. The Board reveal and `REVEAL_POS` frames were re-checked by projecting the posts: no
  worse than before.
- **R9.** The fence's cart gap now runs to x 37.5, so the second cart (35, 10) no longer parks on a fence post.
- **R11.** Two teal-and-white posts with pennants on the pond's east bank flank Gary's Grotto's mouth, so it can be found
  from the dock (`fb2-map-r11-cavedock.jpg`). They are in the wet rails mesh, so they come with the water (the Club on).
- **R16.** A striped mast with a red-and-gold pennant, about 11 m tall, on the repair shed's back corner, so the shed
  reads from the field over the Board and the tube (`fb2-map-r16-shedfield.jpg`). It is merged into the shed's mesh.
- **R6** was fixed by the carts lane (`7f4d1ec`).

### The repair shed review (asked for by the coordinator, on `7f4d1ec`; the shed was not moved)
- *Finding it.* From spawn and from the return it is easy (`fb2-map-club-shedspawn.jpg`). From the field it was hard
  (`fb2-map-club-shedfield.jpg`, from (26, -30)): it sits behind the Board, the return's mast and the tube. R16's mast
  fixes that.
- *The route to it.* On foot, past the return, the washer and the bank, to the field's back edge at z 9
  (`fb2-map-club-shedtop.jpg`). By cart, up the clear lane at x 30 to 35 through the fence's cart gap, which now runs
  to x 37.5 (R9), so both bays are reachable straight on.
- The pump at (33, 10.3) is reachable from z 9. A Rat standing there blocks nothing.

## How the survey was done
- Headless Edge against a local `RR_DEV=1` server.
- A crew made from each preset (`muni3` day 1, `muni4`, `club4`, `tiered1`, `stadium1`, `county1`, `orbital1`,
  `endless`), with every map-changing row maxed on top:
  - Spruce up 5, Rat Cabin 4, the venue's landmark;
  - the second cart, the ATV/duck kit, the pond works, both field returns, the gutters, drones and the tether.
- An overview camera placed by a debug hook. Fog was pushed out for the high shots only.
- The eye-level shots use the player's 1.65 m eye.
- Shots are in `design/shots/fb2-map-*.jpg`, each 30 to 70 KB.

## Per venue

As found on `7f4d1ec`, before the layout lane. The Handoff section above says what changed since.

### The early range (Muni, days 1 to 4)
Shots: `fb2-map-muni1-hubtop.jpg`, `fb2-map-muni1-eyefwd.jpg`, `fb2-map-muni-eyebridge.jpg`, `fb2-map-muni-eyeblue.jpg`,
`fb2-map-muni3-hubback.jpg`.

**What works**
- The return is easy to find. The striped mast with the giant ball on its tee and the BALL RETURN sign is the single best
  landmark on the map: you can read it from Blue, 145 m out (`eyeblue`).
- The three flags give the field a clear near/middle/far structure.
- The approach to the return from the field is wide open.

**Problems**
1. *The hub yard is one strip.* Between the mats (z 0) and the fence (z 9.5) sit, from x 14 to 44:
   - the customers' path, the basket, rack and dispenser;
   - the Bell, the return, the washer, the Board and silo, the whistle post;
   - the wash station, the pump island, the cart park and the kitchen.

   Walkers are held to z ≤ 9, so this 9 m strip is the whole hub, and customers, crew and carts share it. (R1:
   layout lane.)
2. *Crossings are invisible at eye level.* At the Muni the creek is dry gravel, so from the yard there is nothing to see:
   no water line, and decks that sit 0.2 m proud (`eyebridge`: the Cart Bridge, 90 m out, is not visible at all). A
   driver learning the cart on day 3 or 4 cannot find the one vehicle crossing without already knowing where it is.
   (R2, built.)
3. *Spawn faces the crew bay.* A Rat clocks in at (23, 2) looking at the field over the crew bay's orange mat and flag
   (`eyefwd`). That is fine, and a good first view of the field.
4. *The Rat Cabin toys* (day 3 on) stand along the customers' path by the gate, and the hat stand is 4 m from the arch.
   (Layout lane.)

### The Club (venue 1)
Shots: `fb2-map-club-hubtop.jpg`, `fb2-map-club-hubright.jpg`, `fb2-map-club-hubback.jpg`, `fb2-map-club-field.jpg`,
`fb2-map-club-pond.jpg`, `fb2-map-club-cartpark.jpg`, `fb2-map-club-kitchen.jpg`, `fb2-map-club-mowershed.jpg`.

**What works**
- The pond reads well up close: the dock is on the near shore, the Lost & Found case is beside it, and the Delta's
  foam ring is visible.
- The West Bridge (-23.65, -65) gives the left half a cart crossing.
- The kitchen reads from the hub with its sign.

**Problems**
1. *The hub doubles up.* The Club adds the awning, two club flags by the Board, the kitchen sign, Spruce up's beds,
   lamps and fountain, the second cart, the field-return tube and the Bell, all in the same strip.
   - The fountain at (-13, 15) and the lamps are outside the walkable field. They read as the lot's, not the range's.
     The layout lane is moving the fountain to RAT CORNER.
2. *The second cart parks on the fence* (`cartpark`). Its spot is (35, 10), but the cart gap in the fence is x 28 to
   34.5, so the post at x 35 is in the middle of the cart and the rail runs through its reels. (R9, built.)
3. *The GARAGE sign reads mirrored* from the hub (`cartpark`). (R6: the carts lane's new shed replaces it.)
4. *The cart's way out is a slalom.* From the gap (x 28 to 34.5) south it passes:
   - the washer's right handle (28.9, 3.8);
   - the whistle post (31.5, 1.2);
   - the wash station (36, 3);
   - the tube's last post (36.5, -0.8).

   Only the post is solid; the cart drives through the rest. (R5, R8: layout lane.)
5. *The field-return tube runs across the hub's front at head height* (y 2.8 to 3.5 m) on its way into the return
   (`kitchen`: a post and the tube fill the view from the field toward the kitchen). It is a striking landmark in the
   field, but it fences off the hub's front. (R8.)
6. *MOW-E comes out of nothing.* `MOWER.SHED` (-58, 4) has no building. During the build-up `mower.js` shows a door
   quad there, hanging in mid-air with nothing behind it (`mowershed`: the corner is empty). The Boss fight is the
   Club's set piece, and its entrance should be readable. (R3, built.)
7. *Plank and Stones.* Both are foot-only and nearly flat, so they are invisible until you are on them. Walkers can wade
   (half speed), so this is wayfinding rather than a block. (R2, built.)

### Tiered (venue 2)
Shots: `fb2-map-tiered-hubback.jpg`, `fb2-map-tiered-stairs.jpg`.

**What works**
- The Upper Deck reads as a big, obvious second level.
- The target greens are clear circles from anywhere.

**Problems**
1. *The deck's only stairs are at its far left end* (x -25). That is fine for play: the deck is the loungers' place, and
   the cook pours at the kitchen, so no Rat needs to climb it. No action.
2. *The left crew bay (-23, 0) is wedged under the stairs' foot.* (R10: layout lane.)

### The Stadium (venue 3)
Shots: `fb2-map-stadium-field.jpg`, `fb2-map-stadium-hubback.jpg`.

**What works**
- The Ping Track is a strong, readable shape.
- The stands frame the field without entering it.
- The jumbotron towers over the hub and reads from anywhere.

**Problems**
1. *The jumbotron's right leg* (31.4, 14) will stand inside the carts lane's repair shed. (R4, handed off.)
2. *The Track's near edge* (z -9.5) is 10 m from the mat line. When the line moves to z -2 that becomes 7.5 m, still
   clear. No action.

### The County (venue 4)
Shot: `fb2-map-county-yards.jpg`.

**What works**
- The Yards read clearly as four lawns with picket fences and gates.
- The kerb is visible as a strip.
- The Gnome and the pool are findable.

**Problems**
1. The four yards look identical except for the third yard's pool and Gnome. The mailboxes (x 90) are the only per-yard
   marks, and they are too small to tell apart from the field. A painted number on each yard's lawn, a decal merged into one mesh,
   would help callouts. That is S, but the County's views are the County's; later.
2. The tube's posts (x 50) run along the kerb side. Fine: the cart fits between them (9 m apart).

### Orbital (venue 5) and endless
Shots: `fb2-map-orbital-lift.jpg`, `fb2-map-endless-hubtop.jpg`.

**What works**
- The Lift's tower is the tallest landmark in the game, and you can see it from everywhere.

**Problems**
1. *The Lift is 71 m from the return.* (R13, later.)
2. *Endless adds the FOR SALE sign* (10, 11) outside the fence, by the gate. It is fine where it is.

## Ranked recommendations

Effort: S is under an hour, M is up to a day, L is more. Risk is the chance of breaking play or another lane.

| # | Recommendation | Effort | Risk | Overlap | Status |
|---|---|---|---|---|---|
| R1 | Decongest the hub: line forward, toys to a corner, fountain off the gate | M | med | **layout** (its 3 items) | layout lane (d422078) |
| R2 | Crossing markers: gateposts and pennants at both cart bridges, a post at the Plank and the Stones (baked into the bridges mesh) | S | low | none | **built** |
| R3 | A real mower shed at MOWER.SHED, so MOW-E comes out of a building (baked into terrain's props mesh; scenery, so not solid: the seam goldens pin cartBlocked) | S | low | none | **built** |
| R4 | Move the Stadium jumbotron out of the repair shed (z 14 to 16.2; the `jumbo` sign; re-check the Board reveal pose) | S | low | **carts** (shed) | **built** |
| R5 | A clear, striped cart lane from the cart gap to the field; move the whistle post off it | M | low | **layout** (hub) | clear after layout; no stripe |
| R6 | The mirrored GARAGE sign | S | none | **carts** | fixed (7f4d1ec) |
| R7 | A Left return for the left-near zone | M/L | med (economy) | none | later |
| R8 | Route the tube's last stretch behind the hub, not across its front; drop the post at (36.5, -0.8) | S/M | low | **layout** (hub) | clear after layout; no change |
| R9 | Widen the fence's cart gap to x 37.5 so cart 2 doesn't sit on a post | S | low | touches `spruce.js FENCE` (layout edits nearby lines) | **built** |
| R10 | Tiered's left crew bay clear of the deck stairs | S | low | **layout** (line) | fixed by layout (line at z -2) |
| R11 | A surface marker for the dive cave | S | low | **dive** | **built** |
| R12 | One name for the kitchen | S | none | owner question | open |
| R13 | Bring the Lift closer to the return | L | med | none | later |
| R14 | A yard map or "you are here" board for new crews | M | low | none | later |
| R15 | Yard numbers on the County lawns | S | low | none | later |
| R16 | A tall roof sign or mast on the repair shed so it reads from the field over the Board | S | low | **carts** (shed) | **built** |

## Core-loop numbers
These are flight-only landing points for 4,000 customer balls (`sim.js launch`, the old ten mats, no roll):
- the mean carry is z -58, and x runs from -36 to 37;
- half the balls land left of x 0;
- the mean walk from a landing to the return is **68 m**, 16 s at the base walking speed;
- with both field returns owned, the walk to the nearest bank point is **47 m**;
- the same balls to a hypothetical return at the line's middle (0, 1.8) would be 61 m. The return's far-right spot costs
  about 6 m a trip on average, and about 30 m for a left-side pile. That is why R7 matters more than the hub's own
  distances.
