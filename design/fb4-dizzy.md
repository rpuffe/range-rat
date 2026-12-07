# fb4 dizzy: seeing stars after a golf ball

## What the owner said

"AFTER YOU GET HIT BY A GOLF BALL YOU SHOULD GET DIZZY FOR LIKE 15-20 S"

## What I built

- **The timer is on the server.** A golf-ball knockdown (`Crew.knockDown(p)`, where `by` is `null`) that puts you on the grass sets `p.dizzy = DIZZY.SECS`, which is **17 s**. The clock waits while you are down and runs once you are up, so you get the full 17 s on your feet. The snapshot carries `players[].dizzy` (seconds left, one decimal) only while it is above 0, so mates see it. The client counts it down between snapshots.
- **A re-hit restarts it.** The value is set, never added, so dizziness doesn't stack.
- **The rules are pure** and live in `web/js/dizzyrules.js`. The strength `k` stays at 1 for the first 5 s, then eases (smoothstep) to 0 at 17 s, and every effect scales with `k`:
  - **Camera:** a gentle roll (at most 0.055 rad, about 3°) plus small yaw (0.03) and pitch (0.02) drifts on slow sine waves. It fades with `k`, and the Reduce motion setting cuts it to 30%.
  - **Walking:** the stick or WASD direction swings by a slow wandering angle (at most about 0.35 rad, 20°) and picks up a little sideways drift, but only while you push. Standing still never drifts you. Speed drops by up to 15%. You can't sprint for the first 4 s; Shift is ignored and an L3 click is dropped.
  - **Cart:** a mild steering wobble (at most ±0.3 added to the −1..1 steer). The chase cam doesn't sway.
  - **Water:** no effects in the pond, the cave or the creek. The timer keeps running there, so a swim can still wear it off.
- **What mates see:** a ring of five small yellow cartoon stars circling over the dizzy Rat's head (above the hard hat, under the name tag). It turns, bobs and shrinks as the dizziness fades. The Rat's body also sways gently side to side, which gives a wobbly walk. The roster shows 💫 for a dizzy Rat, the same icon it already shows for a floored one.
- **What I see:** the same ring, small, circling at the top of my own view (it hides in a cart, CCTV, the Deck Cam and the walk-off), plus the sway.
- **Text and sound:** one side-feed line, "Seeing stars. Walk it off." (5 words), when you get up. The BONK toast still has the centre to itself, and no second centre text is added. A synthesized tweet-tweet (`SFX.tweet`: three quick sine chirps) plays when you get up, then every 4.5 s while `k` > 0.25, quieter as it fades.
- **Debug hook:** `POST /api/dev/dizzy {code, name?, left?}` (RR_DEV only). Without `left`, a golf ball hits that Rat through the real `knockDown`, so armour applies. With `left`, it skips the fall and sets the seconds of dizziness left.

## Judgement calls

- **17 s**, the middle of the owner's 15–20.
- **Armour:** a hard hat (CLONK) still floors you, so you are still dizzy. A mattress BOING, a suit CLANG, or a suit hit inside its window keeps you standing, so you get **no** dizziness at all. The rule is "dizzy if you fell": a save should feel like a save, and it gives the armour rows one more thing they buy.
- **Other knockdown sources stay as they were** (knife, cart, Gary, MOW-E): no stars. The owner asked for golf balls. A 17 s wobble after every knife swing would make mate-knifing a griefing tool, and the MOW-E boss fight floors you a lot, so stars there would make the fight muddy.
- **Helpers** (the hired teenagers) are server-run, so they don't get dizzy. Nobody plays them, so the feel doesn't apply.
- **Strength:** tuned so a player still walks where they push. The flow measures 98% of a 1.5 s W-hold going straight ahead while fully dizzy.
- **No new controls**, so `design/controls.md` and the in-game controls data are unchanged.

## Perf (Xbox stress, CPU 6x, 40 s, before and after run back to back)

| scenario | before p50 / p95 | after p50 / p95 | errors before / after |
|---|---|---|---|
| boots | 33.3 / 41.7 | 33.3 / 41.7 | 0 / 0 |
| endless | 58.4 / 91.6 | 58.5 / 91.7 | 0 / 0 |
| club4p | 50 / 75 | 50 / 75 | 0 / 0 |

Nobody is dizzy in those scenarios, so they measure the idle cost. That cost is a few comparisons a frame and no draw calls. The flow also measures the dizzy cost on its own, at 6x CPU on Low. The clear-headed seat ran at p50 41.6 / p95 50 ms. With both seats dizzy (my own stars plus a mate's ring) it was the same, p50 41.6 / p95 50 ms. Each ring is one shared 100-triangle geometry and one shared unlit material, so it costs one draw call while visible.

## Tests

- `test/dizzy.test.mjs` (7 tests, on the real `Crew.tick`):
  - the duration and the fade;
  - the wobble stays playable;
  - a ball knockdown leads to 17 s of dizziness after standing up;
  - a re-hit restarts the timer;
  - armour behaves as chosen;
  - only a golf ball counts;
  - the snapshot carries it for the dizzy Rat only.
- `node scripts/flows.mjs --only dizzy` uses two seats at the Muni and checks:
  - the dev hit floors B with 17 s of dizziness;
  - the side feed shows the line;
  - A sees the stars;
  - B's camera roll stays between 0.01 and 0.07;
  - B still walks ahead;
  - there are no centre overlaps;
  - the stars and the sway are gone at the end;
  - a 6x-CPU frame check with both seats dizzy;
  - there are no errors.
- Shots:
  - `design/shots/fb4-dizzy-view.jpg` (B's view, tilted, with the stars up top);
  - `design/shots/fb4-dizzy-mate.jpg` and `fb4-dizzy-mate-close.jpg` (A looking at B's stars).

## Commits

Committed on the `fb4-dizzy` branch. **Not pushed:** the coordinator held the push because the owner was playing on dev.
