# fb4-bugfix: the promote flow, the flows and sweep pass, and three text fixes

## 1. promote fails at "the shift runs out" (the asked bug)

**Reported** (tools lane, design/fb4-tools.md): `node scripts/flows.mjs --only promote` passed at db53d6a and fails on
origin/main at "the shift runs out".

**Reproduced**: it passed on f358d33, but only just. The flow allows `left + 40` s of wall time for the shift to end. The
150 s shift took 185 s. A trace of `rr.crew.shiftT` every 5 s showed the game clock running at a steady **0.82 x wall
time**: no pause, no stall, no Last Bucket or reveal hold.

**Cause: not a wave 4 commit.** `server/server.mjs` advanced every crew a fixed 0.05 s per `setInterval(50)` callback,
and nobody checked that callbacks really come every 50 ms. On Windows they come every 62-80 ms, depending on the system
timer resolution other processes set:
- a bare `setInterval(50)` measured **0.62 x** real time;
- with Edge running, the server measured 0.82 x.

So a 150 s shift lasted 180-240 s. The flow needs at least 0.79 x, so it passed on a quiet PC and failed on a busy
one. The tools lane saw the failure when "the PC was at 100 % CPU from other lanes".
- **Bisect not run, on purpose.** The tick loop is unchanged from db53d6a to origin/main (only the dev endpoints in
  server.mjs changed). The tick cost is unchanged too: club4 runs 0.28 ms p50 per tick now vs 0.37 ms at db53d6a, both
  far under 50 ms (a scratch bench of `Crew.tick` over a full shift). A bisect of a load-dependent timing failure would
  name whichever commit happened to run on a busy minute.
- **Judgement call: fix the game, not the flow.** The shift length is a game rule, and the server is where it broke.
  Locally, every shift ran 20-40 % long, which skews every timing check and playtest on this PC. In production, Node's
  interval drift and tick cost stretch shifts a little too.

**Fix** (`server/clock.mjs`, server.mjs's loop):
- Each callback runs the ticks that the elapsed wall time owes, a fixed 50 ms each, and carries the remainder.
- It catches up at most 4 ticks at once. After a longer stall the backlog is dropped, not fast-forwarded.
- The sim still steps a fixed 0.05 s per tick, so the physics don't change.
- The browsers still get one send every 2 ticks: a send happens when the tick count crosses an even boundary.

**Evidence**:
- After the fix, the same trace: 145.6 s left, and the report came up at 149 s of wall time (1.0 x).
- promote passes. The full suite passes (below).
- `test/clock.test.mjs`: a 150 s shift is 150 s of wall time with callbacks every 62.5 ms and every 80 ms; an on-time timer
  runs exactly one tick per callback; a stall catches up at most 4 ticks. With one tick per callback (the old loop), the
  first two tests read 120 s and 93.75 s.
- **Perf**: server-side only. The tick cost is unchanged, and there is no client change, so the Xbox frame times can't move.

## 2. The whole flows suite and the sweep

The flows ran with the clock fix, at the same time as a sweep (heavy load):

| run | result |
|---|---|
| `flows.mjs` (all 15) | 127 / 128. dent failed: under load the cart parked 11.4 m from the pump, so "Use" had nothing to open |
| `flows.mjs --only dent`, alone | 6 / 6 (parked 0.9 m, the garage opens, LIKE NEW) |
| `sweep.mjs` muni3, club4, county1, stadium1, lastbucket, Low (under load) | 3 bad: club4 sprint, county1 cart, stadium1 cart; plus overlaps |
| club4, county1, stadium1 again, alone | club4 ok, stadium1 ok; county1 cart failed again |
| county1 alone x3 more (instrumented) | cart passed all 3; 1 overlap in one run |

Each failure:
- **dent, club4 sprint, stadium1 cart: load, not a bug.** p50 frame times were 190-310 ms under load; alone they pass.
  No commit is to blame.
- **county1 cart (intermittent, 2 of 5 runs): "F did not board the cart", 1 m from cart0.** It fails only when cart0 is the
  autopilot cart, roaming deep in the field (z -100 and -185 in the two failures). In passing runs cart0 sat parked.
  The sweep chases cart0 by moving `rr.me` at 9 m/s. Since 6b1961c, "autopilot carts go where the balls are", the County
  cart no longer laps the Track: it heads for the balls, so the chase runs a long way. Where it broke between the chase
  and the server's board check isn't proven. **Logged, not fixed.** It needs the server-side position at the moment F
  is pressed; the debug patch for that is described here, not shipped. Owner: the autopilot/WayMow area (6b1961c,
  7c50e40, e1e58ea) or whoever owns sweep.mjs.
- **Centre overlaps, a pay float against a toast, hint or PA card**: "+$N · washer" against "Hazards out!", "The crowd is
  bored"; "CLONK!" against the washer hint. Instrumented, the quiet overlap lasted **1 sample of 579**, and the other quiet
  runs had 0. Floats hide every frame while any centre item is up (`board.hideFloats(popsHidden())`). A toast shown by an
  SSE handler between frames can be sampled before the next frame hides the floats, and slow frames widen that gap. It
  looks like a watcher race, not a visible overlap. No wave 4 commit introduced it. **Logged.** Suggestion for the
  centrewatch owner: count an overlap only when it holds across two painted frames. I didn't change the check (rule 4:
  never weaken a test).
- muni3 and lastbucket: ok. lastbucket's night step is skipped by design (the finale holds the clock).

## 3. The Settings credit (coordinator, the owner's no-spoilers rule)

- **Asked**: Settings opens before play, and its `MODEL_CREDIT` named MOW-E, Gary and "Round Rover". Use the join
  screen's spoiler-free line.
- **Built**: Settings shows the same line ("3D models: Quaternius, Eric Wilson (CC0 1.0 / CC BY 3.0)") from GET
  /api/credits. `creditsui.js creditsText` fetches it once for both screens. The line stays hidden if the fetch fails.
- **Tests**: models.test and people-rig.test pinned the old wording ("Round Rover", "Man in Suit", "Golf cart"). That's a
  design change, so they now pin the authors and licences. credits.test's no-spoiler check now also scans settings.js.
  It fails on the old file.
- **Checked** in headless Edge: the Settings line reads as above, and the join screen's Credits button still fills
  (design/shots/fb4-bugfix-settings-credit.jpg).
- Commit 129a128.

## 4. Two County lines (coordinator, from design/fb4-story.md)

- **The hazard bag feed** said "Inspected: triple!" even when the Site 13 retainer paid x4 (`INSPECT2.PAY`). The hazbag
  event now carries the pay, and `county.js hazbagLine` says triple or quadruple (or "xN" for anything else).
- **The inspector's ALERT** said "... Yard!", but his patch is on the hose's ground, short of the kerb. It now reads
  "Inspector on the near middle ground!" (6 words). game-design.md is updated; the dated logs are left as history.
- **Tests** (`test/countylines.test.mjs`):
  - a real County crew bags inside an x3 patch and an x4 retainer patch. The event's pay, the line, and the bank's ratio
    against a bag outside all agree.
  - the ALERT never says Yard, in 8 words or fewer.
  - every hazard spot, the first patch, the second visit's anchors and the default centre are short of the kerb.
  - late11.test pinned the old ALERT wording (a design change).
- Commit a7f149b.

## Commits
- 129a128 Settings credit: the join screen's spoiler-free line
- a7f149b County lines: the real multiplier, the inspector on the ground
- Server clock: run the ticks wall time owes
- this log
