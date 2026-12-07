# fb4 eggs: the dragon's warning growl and its dragon eggs

## What the owner said

"Dragon eggs, the dragon should drop limited time special dragon egg balls that look really badass and are only available for a limitedtime. The dragon should like growl and warn before it flys"

## What I built

### The warning (`web/js/dragonrules.js` `DRAGON.WARN`, `server/crew.mjs` `stepDragon` / `warnDragon`, `web/js/sfx.js` `dragonGrowl`)
- When the day's fly-by is due, the server checks the dragon lane's block rules once, as before. When they pass, it sends one `{ t: 'dragonwarn', dir, secs: 5 }` to every Rat. The pass itself (`{ t: 'dragon' }`) follows **5 s** later on the server clock. Every client gets the same event at the same moment.
- A warned pass is committed. Only the bell or an empty crew calls it off, and the plan leaves room for the bell: the plan and the give-up check both now allow `WARN + PASS + ROOM` (33.5 s) before the bell, so a warning never starts a pass that can't fly. If a story card turns up during the 5 s, each Rat's own screen still holds their pass, as the dragon lane built it.
- **The sound:** a deep, distant rumbling growl, synthesized, about 3 s long, panned to the side it will come from. It's two detuned low sawtooths (55 and 58 Hz) plus an octave, sagging in pitch through a low-pass that opens and closes, with a fast throaty flutter, a noise rumble under it, and a silly little upward "hrrm?" at the end. It's clearly a warning, but it's still the derpy one.
- **The line, merged:** there is one side-feed line for the whole event, and it comes with the growl: "A dragon is growling somewhere over the hills..." (8 words, orange, never centre text). The old pass line ("Wait... is that a dragon up there?") is gone: one line, moved to the warning. When the first egg drops, the feed says "Dragon eggs! Grab them before they vanish!" That's a different beat about 8 s later, so they never stack.
- On the warning each client also loads `dragon.js` and compiles the egg shaders (`eggs.warm`), so nothing hitches when the pass starts.

### The eggs (`web/js/eggrules.js`, `server/crew.mjs` `flyDragon` / `stepEggs`)
- **How many:** 3 for a crew of 1 or 2, 4 for three, 5 for four (`EGG.COUNT`, by Rats online).
- **Where from:** each egg drops at its own moment in the middle 40 % of the pass (32–72 %, while the dragon is over the range), from the dragon's actual pose at that moment, 1.2 m under its middle, with a little upward toss so it tumbles out.
- **Where to:** a spot 35 % of the way from under the dragon towards the crew's middle, nudged up to 6 m (seeded). That puts them about 15–35 m downrange of the crew. Each spot must be:
  - inside the nets, with a 6 m margin;
  - on open fairway, at least 2.5 m clear of the creek and its gravel or mud;
  - at least 6 m clear of the pond's edge;
  - clear of the Tiered bowls.

  If a spot fails, it walks towards the crew until one passes, and falls back to just in front of the crew's middle. The velocity is solved so the arc lands on that spot. The ball physics has no drag, so it's exact until the bounce.
- **The nets catch everything,** so an egg only lets go while the dragon is over the field. If the whole pass is outside the nets (the crew standing deep by the back net), it drops from the nearest point inside.
- **The landing:** a new `KIND_PHYS.egg` (bounce 0.16, keep 0.25, roll ×6) lands it with a thud. It stays within about 1 m of where it hit. Tested with the real `advanceBall` on 480 drops across five venues and six crew positions: every one rests within 3 m of its spot, on fairway, in bounds, out of the pond.
- **Synced:** the server spawns each egg as a ball of kind `'egg'` through `addBall`, so every client gets the same `spawn` event (ids, start, velocity) and the same `rest` event. The spawn carries `life` (seconds left), and `welcome` does too for a Rat who joins mid-pass.
- **Value:** `KIND_W.egg = 25`, against gold's 10. It's worth 25 range balls at whatever the venue pays: about $130 at the Muni day 4's $5.20 a ball, and it scales with every venue's rate like every other kind. A pass is 75–125 balls' worth, a nice spike for a shift but not a payday that skips a venue. It goes through every Rat route unchanged: the pocket (`pickup`), a Rat's cart reels and the cart jackpot, the dive bag, deposit, the field returns and the tube.
- **Limited time:** each egg lasts its fall plus **50 s** on the grass (`EGG.LIFE`). For the last **10 s** it blinks, 2 blinks a second rising to 8, and shakes harder. Then the server removes it with `{ t: 'gone', pop: 1 }` and each client plays a puff of sparks and a soft "fwump". An uncollected egg is lost.
- **End of shift:** every egg on the field (grass, pond or creek) goes at the bell, in a puff. A growl or a pass left over never carries into the next morning. No save change.

### The look (`web/js/eggs.js`)
- A black obsidian egg, 0.48 m tall (a golf ball is 0.04 m: this is a dragon's egg), with a scaled shell and branching orange-yellow magma cracks.
  - The shell's scale texture and the cracks' emissive texture are two small canvases, drawn once and seeded.
  - It uses Phong for a glossy shell highlight.
  - The emissive pulses slowly (one uniform for every egg).
- Around it:
  - a soft orange halo, a billboard turned to the camera;
  - a thin heat-shimmer beam, 6 m, so it reads from across the range;
  - embers drifting up off it;
  - a soft scorch on the grass.
- Falling, it's drawn 1.6× bigger, tumbles and trails embers. Landing gives a burst of sparks and a thud.
- Far eggs grow with distance the way the balls do (×1 out to 22 m), so they read from the stand.
- It looks like nothing else on the range: every other ball is a small pale or coloured sphere.

### Feel
- Landing: `SFX.eggThud`, a heavy thud and a crackle, quieter with distance.
- Grabbing one:
  - `SFX.eggGrab`, a low magma whoomph and a bright rising arpeggio (for the grabber);
  - one feed line, "Dragon egg! Worth 25 balls. Bank it!" (yours) or "Bea grabbed a dragon egg!" (everyone else's).
- Expiry: `SFX.eggPop` and the spark puff.
- **Judgement call:** the special moment is the grab, not the deposit. A pocket mixes an egg into one weight (`pocketW`): a knockdown spills it as plain balls, and the field returns and the tube send it home with everything else. So a reliable "egg banked +$X" line would mean threading an egg count through every bank path. "Worth 25 balls" at the grab is true on every route. The bank pays it through the normal cash pop.

### Who takes eggs
- **Rats only:** on foot (the pocket and the push picker), in a Rat-driven cart (the reels and the PING jackpot), and diving (the bag).
- **Machines skip them, on purpose:** the race to grab an egg is the fun, and a teenager quietly pocketing one would steal it.
  - the teenagers (`stepHelpers` `takes`);
  - the County drones (`droneTarget`, and the drones' spread pick);
  - the WayMow autopilot carts (`canScoop`);
  - MOW-E, both the tame passes and the boss's eating (`eatable`) and its raking (`rakeable`);
  - the Zoning van (`vanPick`);
  - the pond pump;
  - the Tiered bowls (`onRest`: an egg never cups).
- **Falling eggs:**
  - never floor anyone, so no dizzy spell from a dragon egg;
  - never PING a cart;
  - never stall Gary.
- Others need nothing:
  - County hazards only turn `'range'` balls;
  - greens need a Rat's shot;
  - Last Bucket's lift clears eggs like any ball;
  - a dive bag dropped when the air runs out re-sinks an egg with no timer, and it goes at once (lost, as an uncollected egg is).

## Judgement calls (summary)
- **The warning is 5 s,** the middle of the owner's 4–6 s.
- **One line for the event,** with the warning. The egg line is a separate beat when they fall.
- **Eggs land 15–35 m out,** not under the dragon at 36–66 m. That's reachable in a few seconds on foot.
- **25× value, against gold's 10.**
- **50 s life,** plus a 10 s flicker inside it.
- **Machines skip eggs.**
- **The grab is the special moment.**
- **The dev route now growls first.** `POST /api/dev/dragon {code, dir?}` runs the real warning path. `{now: true}` flies at once with no growl (the dragon flow's perf pass uses it). A forced pass marks the day's own plan done, so a flow never sees two.
- **The growl was not heard.** Headless Edge has no audio out. It's built from the same oscillator, filter and noise primitives as the other synthesized cues (the noise buffer is 1 s, so the rumble is five overlapping bursts).

## Tests
- `test/eggs.test.mjs` (10 tests):
  - **The warning:** it comes 5 s before the pass (±0.1 s), with the side; a boss fight and a fresh story card hold it; a warned pass is never called off; once a day.
  - **Room for the warning:** the plan and the bell allow for it, and a real 120 s shift still clears the bell.
  - **The drops (480 cases with the real physics):** count, seeding, from the dragon's pose, and resting within 3 m of the spot on fairway, in bounds, out of the pond, near the crew.
  - **A real crew (1, 2 and 4 Rats):** the right count, each dropped from under the dragon, with life about 50 s. Each is gone at its own time (±0.1 s) in its own puff.
  - **The bell:** eggs vanish at the bell.
  - **Pay:** an egg pays `KIND_W.egg` through the pocket, the deposit (cash plus washer credit = 26 balls' worth for an egg and a range ball) and the cart reels.
  - **Machines:** MOW-E, WayMow, the drones and the van skip eggs, and a real teenager walks past an egg to a range ball.
  - **The flicker:** it speeds up.
  - **The lines:** 8 words or fewer, and the warning says "dragon".
  - **The real server (RR_DEV):** both Rats' streams carry the identical warning, pass and egg spawns, warning first.
- Updated, each for one cause:
  - `test/dragon.test.mjs`: the story-card hold now waits the extra `WARN` s.
  - `test/council.test.mjs`: `KIND_W` gains `egg: 25`.
  - `test/tiered.test.mjs`: the upper-deck shot filter ignores eggs (they fall from 9 m, and they are no customer's).
  - `test/seam.test.mjs`: the Muni crew-run golden is re-recorded for one cause, the eggs (its 90 s shift sees the pass). A new test proves `EGGS.ON = 0` gives the old `39024192` again. The Club run never sees a pass (its boss day and cards hold it) and is unchanged.
- `node --test test/`: 1782 pass, 0 fail.
- `node --expose-internals scripts/buttonlint.mjs`: clean.
- `node scripts/flows.mjs --only dragon,eggs`: 38 checks, 0 failed (dragon 17, eggs 21; the last eggs-only rerun after a probe fix: 21/21). The dragon flow now checks the side line at the growl, and its perf pass uses `{now: true}`. The new eggs flow (two seats, Muni day 4):
  - the dev route growls; both feeds show the line together; no dragon yet;
  - the pass follows 4.8 s later;
  - 3 eggs (2 Rats) land on the same ids and spots on both pages, each with about 39–41 s left when checked;
  - they're drawn; B grabs one with Use, and both feeds say so;
  - B banks it at the return (cash went up; the rest waits as washer credit);
  - the rest blink in their last 5 s, then go on both pages and nothing is drawn;
  - no egg or dragon text outside the side feed, no centre overlaps, no page or server errors.

## Perf
`node scripts/xbox-stress.mjs --scenarios boots,endless,club4p --secs 40` (6x CPU, Xbox UA, 1920x1080). Before is the base commit (`2434640`, a detached scratch worktree), after is this branch. The machine was shared with other lanes. The stress scenarios never trigger a fly-by, so this measures the dormant path: one kind check per ball in `drawBalls`, an `eggs.draw` that returns at once, and a `stepEggs` gate on the server.

p50 / p95 frame ms, all 0 errors:

| scenario | before (03:13) | after (03:55) | before (04:00, right after) | before (04:05) | after (04:08, right after) |
|---|---|---|---|---|---|
| boots | 33.1 / 41.7 | 25 / 50.1 | 25 / 50.1 | | |
| endless | 58.4 / 83.3 | 58.3 / 91.7 | 49.9 / 80.2 | 49.5 / 79.8 | 49.5 / 80 |
| club4p | 50 / 75 | 50 / 91.7 | 48.6 / 79.6 | 47.1 / 78.6 | 40.5 / 79.6 |

The first after run came in about 11 ms high on endless and club4p p95. The reversed pair (before then after, back to back) is identical: endless 79.8 vs 80, club4p 78.6 vs 79.6. The first gap was the machine.

**Eggs out, on low at 6x CPU** (club4 seat, two forced passes for 6 eggs, more than a full crew's 5): `eggs.draw` costs **0.14 ms a frame** (measured by wrapping it, 832 frames). Frame times with the eggs out vs. after deleting them: p50 38.7 / 38.7, p95 59.5–66.9 vs 57.2–66.2. That's the same.

**The eggs flow, A at 6x CPU on low** (Muni):
- the 8 s before: p50 39.1 / p95 58.3;
- the pass: p50 48.3 / p95 68.7;
- the eggs on the grass: p50 47.8 / p95 58.5.

The pass includes the dragon itself and B's seat on the same machine. Across four runs the before-pass p95 ranged 50–58 and the pass 66–75. The dragon lane saw the same swing. The clean A/B above is the egg number to trust.

**Xbox shape:**
- Built once, on the first warning.
- 5 draw calls for any number of eggs: 4 instanced meshes and 1 Points.
- 2 canvas textures (256×128) and 1 dot texture (32²).
- No new lights or shadow casters.
- No per-frame allocation (the egg list and the instanced-mesh list are reused).
- Hidden while no egg is out.
- Server: a `stepEggs` gate that returns at once unless an egg is out or falling.

## Shots
All from the normal player view (headless Edge, low tier, 1920x1080 at half scale; crops at full scale):
- `design/shots/fb4-eggs-warn.jpg`: the warning moment: the line in the side feed, no dragon yet.
- `design/shots/fb4-eggs-drop.jpg`, `fb4-eggs-drop2.jpg`: the dragon dropping eggs: one falling with its glow, one landing in a spark burst. The day-4 PA card is the game's own.
- `design/shots/fb4-eggs-field.jpg`: the eggs on the range from the mats (the beams read across the field).
- `design/shots/fb4-eggs-near.jpg`, `fb4-eggs-close.jpg`: an egg on the grass, close up.
- `design/shots/fb4-eggs-flicker.jpg`, `fb4-eggs-flicker-view.jpg`: an egg in its last seconds.

The look took three passes. The first had cracks too wide (it read as orange marble), a hard-edged sphere glow, square embers and a beam too bright. The second had thinner cracks, a soft billboard halo and round embers. The third had more, finer cracks, a darker shell, a soft scorch and the halo lifted clear of the grass.
