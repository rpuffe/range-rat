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
- **Claims.** An area whose centre is within 20 m of another cart's claimed patch (or of a driven cart) is off the
  table. If nothing unclaimed is left, the cart tips what it has at the return rather than trail the other cart.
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
