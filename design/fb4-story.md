# fb4 story lane: arrival briefings, the flyover, the finds

## What the owner said

> "Can we add some better like story beats for each level as we join it. like maybe we do a camera fly over for the
> yards, and say what we need to do and why it matters. take a pass over the whole game for that. sometimes it
> should be discoverable for the player too."

The owner also said the County "seems kinda pointless", and that it's unclear what the inspector does.

## 1. The audit: each venue's arrival, before this lane

What a crew got on a venue's first morning before this lane:
- the reveal camera (the sign flips; at the Stadium it holds on the Board for the newsreel, at the Orbital on the Lift);
- the venue's PA line;
- the promotion story beat (Gary and Site 13: flavour, not instructions);
- the memo's second line (`VENUE_RULES[v].memo`, "NEW: …");
- the goal card on the Board;
- first-time tips, which fire later, one at a time, when their thing first shows up.

Nothing said **why** a new thing matters, which gauge or goal it moves. The memo line is one card among four centre
texts in the first 20 s, and it's easy to miss.

| Venue | What's new there | What the crew must do | Why it matters (score, money, gauge) | What the game said on arrival |
|---|---|---|---|---|
| **Muni** (0) | everything: the bays, the field, the return | pick up the customers' balls; bank them at the return; hose the sign | every ball banked pays Ball Value; the card: bank 2,000, buy the washer, a huddle for Gary, the daily target 2×, the fee | the cold open (Site 12, probation, Site 13), the welcome PA ("Corporate pays per ball"), then the day-1 checklist (pick, bank, sign, buy), which teaches the loop well |
| **Range Club** (1) | the kitchen, CCTV, Gary's Seal; the pond fills on Club day 2 (treasure, lead balls), creek dive and MOW-E on day 3, the Members' Tournament on day 4 | cook at the counter: fries keep the fryer gauge up; hot dogs FED the crew | fries raise what every ball pays; FED: every banked ball pays up to ×1.25, wearing off; the card: fed 3:00, 2 treasures, Gary's Seal, the target 3×, the fee | PA "Promoted. Range Club. Parking unchanged."; memo "NEW: the kitchen. Fries raise every ball."; the kitchen tip when it opens. Hot dogs and FED were never named on arrival. |
| **Tiered** (2) | three Target Greens at the flags; Bay Utilization (the Board's 4th gauge); TARGET; the Upper Deck's orders and incidents | pick the balls out of the cups; land crew balls in a cup (TARGET flushes the cup to the shooter, +Hustle); serve the deck | the bell's review needs the gauge ≥ 50 % from here on; the card: 8 TARGETs, 24 deck orders, the gutters, the target 3×, the fee | PA "Please be experiential"; memo "NEW: target greens. Land a crew ball there." Bay Utilization and why the cups matter were never said. The deck tip fires on the first order. |
| **Stadium** (3) | the Ping Track (cart ×1.3); Crowd Sentiment (drains over time); souvenir requests (a lit section, a gold beam); pings; the Seventh-Inning Stretch at T−3:30 | answer the lit sections with pink souvenir balls; one Rat drives the Track while teammates ping the cart from a bay | the crowd is the gauge (≥ 50 % at the bell); the card: 6 requests, 12 pings, the second cart, the target 2×, the fee | no PA (the newsreel card instead); memo "NEW: the Ping Track."; the souvenir tip on the first one. The crowd, its drain and the requests were never explained. |
| **County** (4) | the four back Yards past the kerb (customers slice 15 % of shots right: "strays"); Zoning Compliance; green hazard balls on the hose's ground; the Zoning van; Inspection Hour; Drones (to buy) | fetch strays on foot (carts stop at the kerb); spray each hazard, then bag it; keep Zoning above half | Zoning = 1 − strays/30 − hazards/12; under 50 % the van tows 6–12 unpaid balls every 30 s, and the review fails; a hazard bag pays 40 balls (×3 in the inspector's ring); the card: sweep 85 strays, buy drones, pass Gary, the target 2×, the fee | PA "Please do not hit the county"; memo "NEW: the Yards. Spray green hazards, then bag."; the hazard tip on the first hazard; the inspector's ALERT names only his place ("Inspector at the far left Yard!"). **The Yards' point (strays sink Zoning, the van, the review) was never said:** that's why the owner found it pointless. The inspector's rule lived only in feed lines. |
| **Orbital** (5) | the Lift (120 m), the EVA, debris; Orbital Debris; the tether winch; the Last Bucket | ride the Lift; grab debris (mind your air); every Rat rides once | the card is the Last Bucket: every Rat rides, 60 debris, the tether, clear the sky, then Ball No. 1 falls | PA "Earth has been fully retrieved. Please look up."; memo "NEW: the Lift. Ride it to the sky."; the Lift tip. The card's purpose (Ball No. 1) was told only by the Board strip. |

## 2. What I built

### The arrival briefing (`web/js/story.js` `arrive:0`…`arrive:5`)

On a venue's first morning, after the reveal, the PA line and the promotion beat, a 2–4 card briefing plays. It's in
the memo voice, with one Gary line where it fits. The cards:

| Venue | Cards (camera leg) |
|---|---|
| Muni | "Customers hit balls. You pick them up." (the bays → over the field) · "Bank them at the ball return. Per ball." (→ the return) |
| Club | "NEW: the kitchen. Cook at the counter." (the kitchen) · "Hot dogs: every ball pays more. Briefly." (→ the Board) · Gary: "Pond fills tomorrow. Things sink in it." (→ the pond) |
| Tiered | "NEW: target greens. Balls collect in the cups." (Bowl A → Bowl B) · "Full cups sink Bay Utilization. Pick them clean." (Bowl B, close) · "Land a crew ball in a cup: TARGET!" (from the crew bay) · "The Upper Deck orders drinks. Serve them." (→ the deck) |
| Stadium | "The crowd grades you now. It bores easily." (the right stands) · "Lit section? Bring it a pink souvenir ball." (along the rail) · "Drive the Track; teammates ping the cart." (→ the Ping Track) |
| County | "Customers slice into the Yards. Carts can't follow." (over the kerb, down the Yards) · "Strays and green hazards sink Zoning." (to the far end of the Yards) · "Below half, the Zoning van tows balls." (back up the kerb, the van's road) · Gary: "Spray the green ones, then bag them." (across the hose's ground, home) |
| Orbital | "NEW: the Lift. Ride it to the sky." (the platform) · "Grab the debris up there. Mind your air." (up the shaft) · "Finish the card, and Ball No. 1 falls." (→ the sky) |

Every line was checked against the code:
- **Muni:** customers launch, players pick up, and the return pays per ball (`bank`).
- **Club:**
  - The kitchen opens with the promotion (`stationsShown`: `fries.open`), and the kitchen tip says "Use at the counter".
  - A hot dog FEDs the crew: every banked ball pays × fed, up to ×1.25, and it wears off 0.05 every 20 s (`food.js`).
  - The pond fills on Club day 2 (`clubdays.js`), and lead balls and treasure sink there.
- **Tiered:** a resting ball inside a bowl is cupped, Bay Utilization is 1 − cupped/40, pickers and helpers take cupped balls, and a crew ball cupped is a TARGET (`tiered.js`). Deck orders are served at the kitchen (the `deck` tip).
- **Stadium:**
  - The crowd drains 0.0025/s.
  - A lit section's request is answered with a souvenir at the rail (`stadium.js` REQ, SOUV).
  - A crew ball off a driven cart is a paid ping (`crew.mjs ping`).
- **County:**
  - The kerb blocks carts (`kerbBlocked`).
  - Zoning counts strays and hazards (`zoningWith`).
  - Below 0.5 the van tows (`VAN.LINE`).
  - A hazard must be sprayed (wet) before it can be bagged (`HAZ`).
- **Orbital:**
  - The Lift is at `MAP.LIFT`, and the EVA has air (`evaStep`).
  - When the card is complete, the strip reads "Every step done! Ball No. 1 falls." (`goals.js headline`).

### The flyover (`web/js/flyover.js` pure, `web/js/flyview.js` the client, owned by `round2.js`)

- **The path.** Each card is one leg of a fixed path: `FLY_KEYS[venue]` holds cards + 1 camera keys, with Catmull-Rom
  through them. The camera eases toward its card's progress (EASE 2.5/s), so Ⓐ glides on to the next leg and never cuts.
- **Reuse, not a new system.**
  - It is the main camera, moved after main.js places it and blended in over 1 s and out over 0.8 s. That's the Deck
    Cam's pattern and its letterbox (8 % bars).
  - The edge label reads "FLYOVER · any button skips" (bottom left). It's never centre text: the briefing's cards are
    the one centre text.
  - The first card waits on a new cue, `'fly'`, through the existing reveal cue mechanism (`storycard.js cueHold`,
    up to 3 s). So the flight starts once the reveal camera, including its Board and Lift shots, has let go.
- **Inputs.**
  - Ⓐ, Space, Enter or a click: the next card.
  - Any other pad button or key: skip the briefing on this client. The card's first-card grace still eats a press in
    the first 1.2 s, so a mashed button can't skip it unread.
  - The pad and the walk are eaten while it flies (`r2.capturing`).
  - It never touches the pointer lock or full screen. Esc is no longer needed to skip (any key does).
- **When it doesn't fly.** It doesn't take the camera while you're driving, diving, up the Lift or in a menu (deckcam
  `cutPlan`'s rule). The cards still play.
- **Cost.** No meshes, no lights, no per-frame allocation. When it's over, `tick()` is one null check.

### The held clock (judgement call: the safe moment)

The briefing plays on the reveal morning, before the shift clock runs. The server holds the clock with the reveal's
own `revealT`, which already stops the clock and the customers. It holds until every Rat online has finished or
skipped the briefing; each client sends `{ t: 'arrived' }` when its beat ends. It never holds past `ARRIVE.CAP` (45 s),
so a Rat who never saw it can't stall the crew, and a Rat who leaves is dropped from the wait. It counts the Rats who
are done, not a list taken at the start: on a crew loaded straight into its reveal morning (a preset, a resumed save),
the morning runs before any stream connects, and a list taken then was empty and let go at once. A stream that blips
for under 5 s (`ARRIVE.GONE`) still counts as here. The reveal's own 6 s
still runs out, then a 0.5 s breath. So nobody loses shift time to the flyover, and a crew that skips it loses nothing
either.

The Muni's day 1 has no reveal and **no hold**. Day 1 has no daily target, so the ~8 s flight costs nothing there.
Holding it would also have stalled every server test and bot that starts a fresh crew. It plays after the cold open
and before the welcome PA, and the checklist waits for that PA as before.

### What's left to discover (the finds)

Each find is a one-card beat, once per crew (the save's `story` list), the first time it happens. It's a small payoff,
never an instruction up front.

| Venue | Explained on arrival | Just in time (first time it happens) | Left to discover (payoff) |
|---|---|---|---|
| Muni | pick up, bank (+ the day-1 checklist) | the tips (wand, crank, mud…) | **the Rock**: walk up to it → "A 1962 boulder in a necktie. Dimples, early." (new); the gnome army washable (its existing message); Hit the Cart's prizes |
| Club | the kitchen, hot dogs/FED, the pond tomorrow | the pond, dive and creek tips | **the Grate**: walk up to it → "The Grate: where the creek leaves its balls." (new: a real pile spot); the north-end cave (Gary's hint, its chest); the treasures' own lines |
| Tiered | the greens, Bay Utilization, TARGET, deck orders | the deck tip, the gutters tip | **the deck incident**: over-serve and a lounger falls (the mugs warn "CUT THEM OFF"; the Deck Cam and the once-ever PA are the payoff) |
| Stadium | the crowd and its drain, requests, Track + pings | the Stretch ALERT, the souvenir tip | **laps lift the crowd** (each lap's feed line "A lap of the Track! The crowd approves."); KNOCKDOWN CAM |
| County | Yards and strays, Zoning, the van, spray-then-bag | **Inspection Hour**: the first one, after its ALERT → "Inspection Hour: clear the hazards in his ring." (new) | **the inspector's ×3**: the first bag in his ring → "Bagged under inspection: triple pay. He's thrilled." (new; only on a ×3 bag, never the retainer's ×4); **the Gnome**: walk up → "The Gnome has watched every slice since 1971." (new); CLEAN SWEEP (existing feed and chime) |
| Orbital | the Lift, debris and air, the card's point | the Lift tip | the EVA's once-ever PA; the glinting 1958 ball (the mid beat) |

How the finds are triggered:
- **Proximity finds** (`story.js FIND_SPOTS`) are checked twice a second on shift (`crew.stepFinds`), for Rats not
  driving.
- **The County's two event finds** come from `server/venues/county.mjs`.

## 3. Judgement calls

- **The briefing goes after the promotion story beat, not before.** The Stadium's newsreel and the Orbital's "Gary
  rides the Lift" are timed to the reveal's shots. Putting the briefing after them leaves those untouched. It reads as
  story first, then orders.
- **The clock holds until everyone's done, with a 45 s cap,** rather than for a fixed time. A fixed time would make a
  crew that skips wait.
- **No replay for saves already past a venue's reveal.** I built a "catch-up" (an old save would get the briefing on
  its next quiet morning), then dropped it. The perf scenarios and flows load preset saves through `/api/dev/crew`,
  which aren't marked as test crews, so catch-up would have started a flyover and a held clock in them. The owner can
  see any arrival by skipping ahead to its promotion preset (club1, tiered1, stadium1, county1, orbital1).
- **The inspector is explained when he first arrives,** not up front. The arrival already has four cards, and the
  first Inspection Hour comes at T−3:30 with its own ALERT; the card is queued 4 s behind the ALERT so they don't
  stack. His ×3 pay is left to discover, with a payoff card.
- **The Muni gets a two-card flyover too.** Day 1 also has the checklist, so it's kept short. It runs on the clock,
  since day 1 has no target.

## 4. Checks

- **Tests.** `node --test test/`: 1590 pass, 0 fail before the rebase. 11 new tests in `test/flyover.test.mjs`, plus
  arrival-hold and find tests in `test/story.test.mjs`. Two reveal-morning tests in `test/round2.test.mjs` now expect
  the arrival hold (`ARRIVE.CAP`), and two cold-open / promotion tests expect `arrive:N` after the beat. That's the
  owner's new design, not a weakened test.
- **Headless Edge, every venue** (`muni` fresh save, then `club1`, `tiered1`, `stadium1`, `county1`, `orbital1`).
  Each shows the promotion cards, then the flyover with its cards, the camera on the spline's legs, and then the
  player's view back. On every reveal morning the clock held (`revealT` counting down from 45, `shiftT` ≈ 0) until
  the briefing ended, then ran. On the Muni the clock runs (no hold, by design). 0 page errors, 0 server errors. Full
  screen and pointer lock are never touched (no code path calls them). Only the edge label and the story card show:
  no centre text.
- **The bug this check caught.** The first pass held in `club1` and `county1` but let go at once in `tiered1`,
  `stadium1` and `orbital1`. The wait list was taken when the morning ran, and on a crew loaded straight into its
  morning nobody's stream had connected yet, so the list was empty. The fix: the hold counts Rats who are done and
  waits for everyone here, and nobody here means wait. A test covers it ("the morning runs before the stream
  connects"). On the re-run all three hold.
- **The Gnome find**, walked to on `county1`: its card came up ("The Gnome has watched every slice since 1971.").
- **Shots** (about 16–22 KB each): `design/shots/fb4-story-{muni,club1,tiered1,stadium1,county1,orbital1}-fly.jpg`.
  Each is taken mid-flight with a card up. `fb4-story-county1-gnome.jpg` shows the find card.
- **Perf, the flyover itself** (`county1`, CPU ×6, headless). Frame p50/p95 in ms: before it 87/185, during it
  80/150, after it 100/146. A run with the briefing already seen, over the same stretch: 90/127. The flight costs
  nothing visible. It adds no meshes, and its DOM is two bars and a label.
- **Perf, `xbox-stress --scenarios boots,club4p --secs 40`.** 0 errors in every run. The numbers are not usable:
  other lanes were running about 30 Edge and 30 node processes on this machine. An interleaved A/B against
  origin/main (two rounds each, after the rebase) gave boots p50 39/47 (main) vs 70/20 (this lane), and club4p 78/70
  (main) vs 60/88 (this lane). The spread within one build is bigger than any gap between builds. Neither preset is a
  reveal morning, so the flyover never runs in them. The only new idle work is one null check a frame on the client
  and a find check twice a second on the server. Baselines: boots 29/48, club4p 40/70. These need a re-run on a quiet
  machine.
