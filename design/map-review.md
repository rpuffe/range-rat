# Map review: every venue, every map-changing upgrade (wave 2, lane `mapreview`)

> Owner: "For the map layout, we should get a map design expert to look at it, and suggest fixes. Dont do anything overly
> hard or game breaking, but we should make adjustments. the expert should look at ALL levels/upgrades, and make
> recommendations."

Judged as a level designer for a casual couch crew of four on a TV, against the core loop (collect in the field, walk or
drive back, bank at the return), wayfinding, clutter, cart routes, spawn and entrance space, readability from the game
camera, and props facing the wrong way.

## Handoff

These are the recommendations I did **not** build, because they overlap another lane or are bigger than S. Each has its
number in the ranked list below.

**To the layout lane** (`fb2-layout2`, `design/fb2-layout.md`):
- **R1. The hub yard is one 9 m strip holding everything.** Your three items (line forward to z -2, toys to RAT CORNER, the
  fountain off the gate) are the right first cut. I did not touch the hub itself.
- **R5. A cart lane through the hub.** It runs from the cart gap (x 28 to 37.5, z 9.5) south to the field. Keep x 30 to 35,
  z -2 to 9 clear of new props, and paint a pale stripe down it. Today the whistle post (31.5, 1.2) stands in it, and the
  washer's right handle (28.9, 3.8) sits on its edge. Carts ghost through hub props, so a clear lane is the only thing
  that keeps the picture clean.
- **R8. The tube's last post** (36.5, -0.8) stands in front of the wash station, in the hub's front lane, and blocks carts
  for 1.3 m. Once the line moves, consider bringing the trunk's last stretch in behind the hub (z > 3) instead of across
  its front. That is `layout.js TUBE_TRUNK`; the posts and the cart rule follow it automatically.
- **R10. Tiered's left crew bay** (-23, 0) sits tight against the deck stairs (x -25 to -19.6, z 2.5 to 5.5). Moving the
  line to z -2 should open this up; check it with a wing customer walking out (`WING_WALK_X`).
- **R12. "KITCHEN" and "SNACK SHED"** are both on the same building from the Club on. The shop row says "Snack shed", and
  the owner says "kitchen". Pick one word everywhere. This is an owner question; I recommend KITCHEN.

**To the carts lane** (`fb2-carts`, `design/fb2-carts.md`):
- **R4. The Stadium jumbotron's right leg is inside your repair shed.** The jumbotron is built in `venues.js` at
  (26, 0, 14), with legs at x 20.6 and 31.4, and it shows from the Stadium on (venue 3+). The leg at (31.4, 14) is inside
  `GARAGE.SHED` (x 28.5 to 37.5, z 11.4 to 15.4). Moving the jumbotron to z 17.5 clears it, but watch two things:
  - the `jumbo` sign in `signs.js` must move with it (pos z 14 - 0.31);
  - `round2.js REVEAL_POSE.BOARD_POS` was tuned so the jumbotron's posts stay out of the Board shot, so re-check that frame.

  I left this to you because it only happens with your shed. Confirmed on `7f4d1ec`: in `fb2-map-stadium-shedjumbo.jpg`
  the right leg comes down through the shed's roof.
- **R6. The old GARAGE sign read mirrored from the hub** (shot `fb2-map-club-cartpark.jpg`, before `7f4d1ec`). The new
  REPAIR SHED header reads correctly. Fixed.
- **R16. The repair shed is hard to pick out from the field.** Here is the review the coordinator asked for, on
  `7f4d1ec`; I did not move the shed.
  - *Finding it.* From spawn and from the return it is easy (`fb2-map-club-shedspawn.jpg`): the open bay, the header and
    the parked carts are right behind the washer. From the field it is hard (`fb2-map-club-shedfield.jpg`, from
    (26, -30)): it sits behind the Board, the return's mast and the field-return tube, so you only see its two carts
    and a header a few pixels high. The todo arrow is the only thing that points at it.
  - Suggestion (S, yours): a tall sign or a mast on the shed's roof that clears the Board. A wrench on a pole at about
    7 m, merged into your shed mesh, would make it read from the field as the return's ball-on-a-tee does.
  - *The route to it.* On foot it is the hub's busiest strip: past the return, the washer and the bank, to the field's
    back edge at z 9 (`fb2-map-club-shedtop.jpg`). By cart it is the cart lane from the field through the fence's cart
    gap (R5). The gap now runs to x 37.5, the shed's width (R9), so both bays are reachable straight on.
  - The pump at (33, 10.3) is reachable from z 9, as your doc says. A Rat standing there blocks nothing.

**To the dive lane:**
- **R11. The cave needs a marker you can see from the dock.** The dock (-12, -68.5) is the pond's only landmark, and it is
  on the near shore. If the cave mouth is underwater off the side, it needs something above the surface on that side
  (a buoy, or a post with a pennant like the bridge markers below), or nobody will find it. If you build it as a static
  mesh, merge it into terrain's baked `bridges` or `rock-and-tractor` mesh (`terrain.js`), so it adds no draw call.

**For later (M/L, design-level):**
- **R7. Half the balls land left of centre, but the only near bank is at the far right** (the return, x 27). The mean
  walk from a landing to the return is 68 m; with both field returns it is 47 m. A "Left return" in the left-near zone
  (around (-30, -40), across the creek's inflow) would cut the worst walks. It is a new crew-row tier, a tube, posts and
  an economy check: M/L.
- **R13. The Orbital Lift** (-44, 5) is 71 m from the return, and riding it is the venue's core action. Bringing the Lift
  in to around x -30 would mean moving the wing bays: L.
- **R14. No hub map or "you are here"** for a fresh crew. The CCTV overview covers the field, not the yard.

## What I built (phase 2)
S effort, low risk, outside the hub, the line, the toys, the shed and the cave. None of them adds a draw call; the
details, shots and perf numbers are in `design/fb2-mapreview.md`.
- **R2.** Crossing markers: striped gateposts with pennants at both cart bridges, and a shorter post at the Plank and the
  Stones.
- **R3.** MOW-E's shed: a real shed at (-58, 4), so the Boss comes out of a building and not out of a door hanging in
  the air.
- **R9.** The fence's cart gap now runs to x 37.5, so the second cart (35, 10) no longer parks on a fence post.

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
| R1 | Decongest the hub: line forward, toys to a corner, fountain off the gate | M | med | **layout** (its 3 items) | layout lane |
| R2 | Crossing markers: gateposts and pennants at both cart bridges, a post at the Plank and the Stones (baked into the bridges mesh) | S | low | none | **built** |
| R3 | A real mower shed at MOWER.SHED, so MOW-E comes out of a building (baked into terrain's props mesh; scenery, so not solid: the seam goldens pin cartBlocked) | S | low | none | **built** |
| R4 | Move the Stadium jumbotron out of the repair shed (z 14 to 17.5; the `jumbo` sign; re-check the Board reveal pose) | S | low | **carts** (shed) | carts lane |
| R5 | A clear, striped cart lane from the cart gap to the field; move the whistle post off it | M | low | **layout** (hub) | layout lane |
| R6 | The mirrored GARAGE sign | S | none | **carts** | fixed (7f4d1ec) |
| R7 | A Left return for the left-near zone | M/L | med (economy) | none | later |
| R8 | Route the tube's last stretch behind the hub, not across its front; drop the post at (36.5, -0.8) | S/M | low | **layout** (hub) | layout lane |
| R9 | Widen the fence's cart gap to x 37.5 so cart 2 doesn't sit on a post | S | low | touches `spruce.js FENCE` (layout edits nearby lines) | **built** |
| R10 | Tiered's left crew bay clear of the deck stairs | S | low | **layout** (line) | layout lane |
| R11 | A surface marker for the dive cave | S | low | **dive** | dive lane |
| R12 | One name for the kitchen | S | none | owner question | open |
| R13 | Bring the Lift closer to the return | L | med | none | later |
| R14 | A yard map or "you are here" board for new crews | M | low | none | later |
| R15 | Yard numbers on the County lawns | S | low | none | later |
| R16 | A tall roof sign or mast on the repair shed so it reads from the field over the Board | S | low | **carts** (shed) | carts lane |

## Core-loop numbers
These are flight-only landing points for 4,000 customer balls (`sim.js launch`, the old ten mats, no roll):
- the mean carry is z -58, and x runs from -36 to 37;
- half the balls land left of x 0;
- the mean walk from a landing to the return is **68 m**, 16 s at the base walking speed;
- with both field returns owned, the walk to the nearest bank point is **47 m**;
- the same balls to a hypothetical return at the line's middle (0, 1.8) would be 61 m. The return's far-right spot costs
  about 6 m a trip on average, and about 30 m for a left-side pile. That is why R7 matters more than the hub's own
  distances.
