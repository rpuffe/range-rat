# fb4-auto: the autopilot lane (owner feedback wave 4)

## What the owner said

> "The automation for the carts. So when the carts like drive themselves, it looks like they're kind of like following
> each other. We should vary the cart automation so they go to places where there are more balls. Right now it's kind
> of like all over the place. It should go to where it notices that there are more balls and pick those up for all of
> those things."

## Every self-driving actor (grep: autopilot, auto, drone, helper, mower)

| actor | where | how it chose before | this lane |
|---|---|---|---|
| Autopilot carts (Stadium on, cart row tier 4) | `web/js/autopilot.js`, `server/venues/stadium.mjs` | lap mode by default, every cart on the same oval; harvest = the nearest ball | **patches + claims; harvest by default; lap spacing** (item 1, 2) |
| Drones (County on) | `web/js/county.js`, `server/venues/county.mjs` | dispatch zone, then strays, then the nearest unclaimed ball | item 3 |
| Teenagers (crew helpers) | `server/crew.mjs` `stepHelpers` | the nearest unclaimed ball | item 3 |
| MOW-E (tame pass, the boss) | `web/js/mowe.js` | already goes for the richest spot (`richest`, `tameRun`), and there is only one | unchanged |
| Gary, customers, Old Tom | various | not collectors | out of scope |

## Item 1: carts go where the balls are, one patch each

**What I built.** A new pure module, `web/js/spread.js`, that every collector can share:
- **Grid.** Scoopable balls go into 10 m cells. Each non-empty cell is an "area": its 3x3 block (30 m across), with the
  block's ball count (a splitter counts 3) and centroid.
- **Score.** `balls / (distance + 30 m)`. A thick patch a bit further away beats a lone ball next door. A patch across
  the range has to be a lot thicker to win.
- **Claims.** An area whose centre is within 30 m of another cart's claimed patch (or of a driven cart) is off the
  table. The claim started at 20 m, which is spread.js's default and is still what the drones and teenagers use. In
  the browser, early in a shift, the balls are all near the bays and 20 m let the carts work neighbouring patches,
  11–13 m apart. A 90 s bench over 3 seeds: at 20 m, 7 of 270 samples were under 12 m apart and the median gap was
  33 m; at 30 m, 2 / 270 and 46 m, with no fewer balls carted.
- **Nothing left.** If nothing unclaimed is left, the cart tips what it has at the return, then cruises the Ping Track
  until a patch opens (item 3). It never trails the other cart.
- **Sweep and re-plan.** The cart takes the nearest ball within 12 m of its patch's centre, ball by ball. When none is
  left, it marks the patch empty (2 s, so a stale cached grid can't send it back) and picks again.
- **Reachability.** It still checks each ball with `clearDrive` and skips the creek and the pond's balls for 12 s, as
  before.
- **Cost.** The grid is rebuilt at most once a second, and only when a cart re-plans (`cachedAreas`, kept on the
  Stadium state). A pick is O(areas) plus one O(balls) scan, which is the same order as the old `harvestTarget`.
  Nothing runs on the client.

**Server bench.** I used `scratchpad/auto-bench.mjs`: a real `Crew` from a preset, one player parked out of the way,
20 Hz for 180–240 sim s. The bench measures the server tick and the venue modules' tick, the balls the carts carted,
and the straight-line gap between the two carts, sampled once a second. `base` is origin/main.

| scenario | build | module tick (ms, mean) | balls carted | gap p50 | samples < 12 m apart |
|---|---|---|---|---|---|
| endless, harvest, 4 seeds | base | 0.080 | 287 (mean) | — | 257 / 960 (27 %) |
| endless, harvest, 4 seeds | fb4 | 0.082 | 320 (mean, +11 %) | 61–75 m | **5 / 960 (0.5 %)** |
| stadiumPromo, harvest, 3 seeds | base | 0.108 | 307 (mean) | 5–26 m | 224 / 540 (41 %) |
| stadiumPromo, harvest, 3 seeds | fb4 | 0.124 | 349 (mean, +14 %) | 34–61 m | **21 / 540 (4 %)** |
| stadiumPromo, lap, 3 seeds | base | 0.065 | — | **0.2–1.6 m** | 455 / 540 (84 %) |
| stadiumPromo, lap, 3 seeds | fb4 | 0.068 | — | 29–31 m | 28 / 540 (5 %) |

The whole server tick stays at 0.43–0.55 ms either way, on a desktop CPU.

The lap row was the owner's complaint, exactly. On main, two lapping carts end up on top of each other within about
70 s and stay there. They stop for the same teenager, and then they run in lockstep. With this lane, the remaining
"under 12 m" samples are brief crossings: one cart pops off the Track to rinse at the return and crosses the other's
path at the north bend.

## Item 2: harvest by default, and lapping carts space out

**The call: harvest is the default.** The owner asked for carts that "go to where … there are more balls and pick those
up". Lapping is one hold of LB / F away, as before.
- **Crowd credit.** Lapping gave +0.03 a lap, capped by the autopilot ceiling (council round 12 #2a). That cap was
  added because the lapping autopilot held the Stadium crowd on its own at 1P and 2P. Harvest still gives crowd
  credit through pings: a ping on an autopilot cart pays +0.08 wherever it is.
- **Fun.** I judged a cart that visibly hoovers up the thickest patch, while the other works the far side, the more
  fun of the two. It also saves the crew real walking, and the Stadium crowd is still the crew's job.

**Lap spacing (`lapSpacing`).**
- Each lapping cart looks at the nearest other lapping cart ahead of it on the oval.
- It keeps an even share of the lap: half a lap for two carts. The leader runs flat out. A cart closing in slows to as
  little as ×0.4, and one within 10 m behind waits.
- Two carts that start nose to tail end up on opposite sides within about a minute (tested).
- **Rinse trips.** Only one lapping cart goes for a rinse at a time (`returnBusy`), so they don't queue at the return
  together.

**Words changed to match.**
- The shop row (`sim.js`).
- The upgrade-visual line (`upgradevis.js`).
- The client's assumed default mode (`main.js` `nearAutoMode`).
- The snapshot's default.

**Tests.** `test/spread.test.mjs` is new. It covers:
- grid counts;
- scoring;
- claims;
- the sweep and re-plan;
- the cache;
- `lapSpacing`;
- a cart picking the patch over the lone ball;
- two carts on different patches that never trail each other;
- the creek skip;
- two lapping carts spreading out;
- a Stadium crew's two carts harvesting by default from different patches.

I updated four tests that encoded lap-as-default: in `test/autopilot.test.mjs`, the lap and stop tests now ask for
`newAuto('lap')`, the crowd-lap test sends both carts lapping first, and the hold test now goes harvest → lap →
harvest. I also updated `test/playtest5.test.mjs` C9: the mode that carries over the night is now lap. These are
design changes the owner asked for, not weakened tests.

## Item 3: the same rule for the drones and the teenagers

**The teenagers** (`crew.mjs` `stepHelpers`): each one goes for the thickest patch no other teenager has claimed, then
ball by ball through it. If every patch is claimed, it falls back to the nearest ball, as before, so a teenager is never
left standing.
- From the County on, they still stay off the lawns.
- K is 8 m: they walk, so distance has to weigh heavily. With the carts' 30 m they wandered off to far patches and
  picked about 30 % fewer balls.

**The drones** (`county.mjs`): the dispatch zone and the strays still come first, because those are the Zoning KPI's
balls. Below that, each drone takes the thickest unclaimed patch, with K 25 m, and falls back to the nearest ball.

**MOW-E** already goes for the richest spot (`richest`, `tameRun` in `mowe.js`), and there is only one, so it is
unchanged.

**An autopilot cart with no patch of its own.** If the other cart holds the only patch, or the field is empty, the cart
cruises the Ping Track instead of sitting still. It is spaced like a lapper and gets no lap credit. Before this, it sat
wherever it was, and in the browser that reads as broken.

**Endless bench** (4 drones, 3 teenagers, 2 carts; seeds 1–3, 240 s, harvest). Per-kind pickups come from the `gone`
events. "Spread" is the mean distance from each actor to the nearest other actor of the same kind.

| build | teenagers' spread | drones' spread | total balls picked (all kinds, mean) |
|---|---|---|---|
| base | 19 m | 31 m | 873 |
| fb4 (teen K 8, drone K 25) | 27 m | 35 m | 876 |

So the gain is spread at no throughput cost. Cart pickups rose and drone pickups fell by about the same amount: on a
busy field it is zero-sum.

**GOLDEN.** `test/seam.test.mjs`'s Club pair is re-recorded, for one cause: the teenagers' patch picking. I checked it
by applying only the `crew.mjs` and `spread.js` change to origin/main, which gives exactly the new values. The Muni run
has no teenagers and is unchanged.

## Item 4: WayMow (the owner's new ask, via the coordinator)

> "make the self-driving carts a joke about Waymo. Use a parody, not the real brand ... a spinning roof sensor on the
> cart; a shop description in the game's corporate-memo voice; a PA or feed line when one politely waits for a
> pedestrian."

**Names I chose.**
- **WayMow.** The cart row's tier 4, formerly "Autopilot". The toasts now read "WayMow: harvesting." and "WayMow:
  lapping the Track."
- **"Way more balls."** The tagline, at the end of the shop line.

There are no logos. The real brand is never named in player-facing text; only the code comments call it "a robotaxi
parody".

**Shop line (`sim.js`).** "Corporate has licensed self-driving from a company it won't name. Empty carts drive to the
thickest balls, split the range, and stop for anyone on foot. Ping one from a bay. Hold LB or F at one to lap the Ping
Track. Way more balls." Each claim is built and tested:
- the thickest-patch harvest;
- the claims that split the range;
- the stop for people on foot (`STOP_R`, 3.2 m);
- pings on a self-driving cart;
- the LB / F hold.

**Roof sensor (`web/js/waymow.js`).**
- **Look.** A white base, a dark cap and one red eye, on the front of the roof, so the roof's bullseye stays clear for
  pings.
- **Cost.** It is 3 meshes per cart: shared geometry, 2 Lambert/Basic materials, no lights.
- **When it shows.** It is hidden until the crew owns WayMow. It spins only while that cart is driving itself, which
  costs one rotation per frame per cart and nothing else.

**The wait line.** A cart that was driving and stops for someone on foot puts out a feed line: "A WayMow cart waits
politely for Pat." Teenagers count as people on foot, so the line names them too.
- **Rate.** One line per cart at most every 25 s (`AUTO.WAIT_EVERY`).
- **PA.** The first time it can, it plays once ever: "A WayMow cart has stopped for a pedestrian. Corporate would like
  it noted that this was the cart's idea." The card reads "A WayMow cart yielded. Its own idea." (7 words). It follows
  the PA's usual spacing and cap.
- **Screen space.** The feed is not the centre text, so the one-centre-text rule is untouched.

**Other text updated.**
- `design/controls.md`: the LB / F hold at a cart switches its WayMow between harvest and lapping. The binding itself is
  unchanged.
- The upgrade-visual line.

**Tests.** `test/waymow.test.mjs` covers:
- the shop words matching the behaviour;
- `waitFor` naming who it waits for;
- a Stadium crew where a driving cart stops for Pat and gives one feed line and one PA, with no second line inside
  25 s.

## Checked in headless Edge

`scripts/auto-watch.mjs` starts its own RR_DEV server and a headless Edge (Xbox UA, CPU ×6), drops a crew from
`stadiumPromo` (cart row tier 4, so WayMow is owned), parks the seat behind the bays, and logs both carts every few
seconds. It then saves shots, including a top-down map of the trails, drawn in the page.

**The run.** 240 s of wall clock, which is 114 s of shift on the loaded machine; 58 samples, every 4 s.
- Both carts harvested the whole time, and both roof sensors were showing.
- **Cart 1** worked the dense patches between the bays and the Track (z −35 to −75).
- **Cart 2** went to the back of the range (z −90 to −150) and worked its way back.
- **Gap.** Median 39 m apart. 1 sample of 58 was under 12 m, at the very start, while both left the cart park.
- **Load.** At the bell of the stretch they held 92 and 90 balls.
- **Errors.** 0 page errors.

**WayMow in the real client.** I stood 6.5 m in front of a self-driving cart. It drove up, stopped, and the feed read
"A WayMow cart waits politely for Sweep."

**Shots.**
- `design/shots/fb4-auto-map.jpg`: the top-down trails over the balls, with the Ping Track in tan.
- `design/shots/fb4-auto-roof.jpg`: the sensor on a cart waiting for the seat.

## Performance

**Server.** The bench above is a real `Crew` at 20 Hz. The whole server tick stays at 0.4–0.55 ms on a quiet desktop
CPU, before and after, and the venue modules' share moved from 0.08 to 0.08–0.12 ms.

Later runs were on a heavily loaded machine (about 90 node and Edge processes from the other lanes), so I compared CPU
profiles instead of wall time. The autopilot's share of the server's CPU was:
- **base** (harvest): 7.7 % (`autopilot` 5.0 + `stepAutopilot` 2.7);
- **fb4**: about 8.5 % (`autopilot` 3.9 + `stepAutopilot` 2.6 + `canScoop` 0.9 + `spreadPick` 0.6, plus `ballAreas`
  and `nearestIn` under 0.6 each).

That is within noise. The grid is built at most once a second, and only when something re-plans.

**Client.** The only per-frame work added is `tickSensor`: a visibility check, plus one rotation on each undriven cart
while the crew owns WayMow. There is no new DOM per frame: the feed line is written once, on the event.

**`xbox-stress --scenarios endless --secs 40`**, alternating base and fb4, two runs each, on the loaded machine:

| build | p50 | p95 | errors |
|---|---|---|---|
| base run 1 | 143.3 | 338.3 | 0 |
| fb4 run 1 | 70.2 | 130.2 | 0 |
| base run 2 | 163.6 | 262.2 | 0 |
| fb4 run 2 | 69.7 | 164.9 | 0 |

These are 2–3× the wave baselines (endless 50 / 89) for both builds, because of the machine load, so they show no
regression and 0 errors and not much else. A quiet-machine run is worth redoing.
