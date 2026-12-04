# Wave 3, the fun lane: a fun council on low-hanging fruit

The owner: "Can you look for low hanging fruit to improve? Let's go through some loops with the fun council or map design
to improve some things or make the upgrades more noticeable."

Scope split for this wave: the **vis** lane owns making shop upgrades *visible on the range* (markers, per-tier props, the
"you bought X, look here" reveal). This lane owns how things *feel in use*: sound, particles, the camera, small map
touches the map review left open, and clearer feedback. New code is in new modules (`web/js/fun.js`, `funrules.js`,
`yardnums.js`, `yardnumrules.js`); `main.js` gets five short hook lines.

Binding rules, as ever: one centre text at a time (~8 words), Xbox pad and full screen, 1-4 players with every upgrade
crew-wide, never describe what isn't built, and **Xbox performance first** (no per-frame allocation or DOM writes;
effects pooled and cheap; less or none on Low).

## The council

The designer seats of `council-upkeep.md`: **G** (chair, game design), **E** (economy), **M** (co-op), **L** (level),
**T** (tech and perf), **C** (the casual crew), **Q** (QA). For the play-through they borrow the couch from
`council-dive.md` as a lens: Mo (8, wants shiny), Dre (competitive), Pat (calm, hates noise), Sam (speed), Ines (lore),
Gran (new to pads), Lee (solo/2P).

## Loop 1: the play-through, from the code and the presets

Worked from `main.js`'s event handler, `round2.js`, `sim.js SHOP`, `sweep.js`, `jump.js`, `sfx.js`, `views/county.js`,
`map-review.md` and `fb2-*.md`, and dropped crews via `POST /api/dev/crew` (fresh day 1, `muni3`, `club4`, `county1`)
in headless Edge on an `RR_DEV` server. What the seats found, in the order a crew meets it:

| Moment | What the code does today | Seat |
|---|---|---|
| **Day 1, the first buy** (Sneakers, $15, the day-1 checklist's "buy" step) | A 1.4 s toast "You bought: Sneakers" (a mate gets a feed line). **No sound at all**: the `buy` case in `main.js` plays nothing, and the shop UI plays nothing either. | C: "I spent money and the game didn't notice." |
| **Walking in sneakers** | `my.walk` goes up 15 % a tier. In first person nothing else changes: no sound, no view change. Sprint is ×1.75 for longer. | Sam: "Carbon spikes feel like loafers with a bigger number." |
| **The loafers** | The shop says "Range-issue loafers: They squeak." Nothing squeaks. | Ines: "That's an owner-rule miss: it describes a thing that isn't there." |
| **The retriever tubes** | The shop says "Click, click, click." Picks ×1 to ×4 are silent (the sweep blip starts at ×5, deliberately: round 11's audio-fatigue rule). | Q: same rule miss. Pat: "keep it quiet, though." |
| **The hop (A)** | `stepJump` returns `'launch'` / `'land'`; `main.js` throws the result away. A silent float up and down. | Mo: "Jumping should go *thump*." |
| **A big bank** (a full push picker, 60, at `muni3`) | The rattle (20+ balls) and the HUD's count-up pop. Nothing happens **at the return** in the world, where the crew is looking. | L: "The payoff is in the corner of the screen, not on the range." |
| **A cart's hopper** (150+ at `club4`) | Same: the rattle, and the balls roll down the pipe. | Dre: "My 300-ball haul looks like Gran's 25." |
| **A goal finished** | An ALERT ("Goal done! ...") and `SFX.cash(6)`. Nothing in the world. | Mo, C: "It's a gold star moment with no gold star." |
| **Cart TURBO** (a ping's prize, ×1.6 for 20 s) | A toast. The chase cam doesn't change, so 60 % faster reads as "a bit faster". | Sam. |
| **The County's yards** (`county1`) | Four lawns of almost the same green; a "Yard N" sign on a post by each gate end, but **every board is blank** (map review R15 left the numbers "later"). | Gran: "Which one am I in?" M: "We can't call 'strays in 3'." |
| The huddle, Gary, the bell, the stamp | Already loud and legible (confetti cannons, stamp, bell, PA). | G: leave them. |

### The ideas, scored

Fun is the seven seats' 1-5 summed (max 35). Cost S is under half a day. Perf: **A** static or pooled, nothing per frame
when idle; **B** a little per frame; **C** per-frame DOM or per-object work.

| # | Idea | Fun | Cost | Perf | Verdict |
|---|---|---:|---|---|---|
| 1 | **The till**: every purchase rings (yours loud, a step higher per tier, a flourish on a row's top tier; a mate's a quiet ching) | 29 | S | A | **Build** |
| 2 | **Speed you can feel**: sprinting widens the view, more for every shoe tier; a whoosh on the first step; TURBO widens the chase cam | 28 | S | A | **Build** |
| 3 | **The haul**: a fountain of gold coins over the return for a bank of 40+ (a picker or a cart), bigger for bigger hauls | 30 | S | A | **Build** |
| 4 | **Goal confetti**: a finished goal card pops confetti in front of every Rat | 27 | S | A | **Build** |
| 5 | **The hop lands**: a soft thud and a small dip of the eye | 24 | S | A | **Build** |
| 6 | **The gear talks**: the tube clicks, the bucket plunks (below ×5 only), the loafers squeak when you stop | 25 | S | A | **Build** (it makes two shop lines true) |
| 7 | **Yard numbers**: YARD N on the blank boards, a big painted number on each lawn (R15) | 22 | S | A | **Build** |
| 8 | Footsteps on every step, per shoe | 17 | S | A | Cut: audio fatigue (round 11 expert #4); #6's stop-squeak is the cheap version |
| 9 | Screen shake on big moments | 15 | S | A | Cut: motion sickness on a TV, fights the centre text |
| 10 | A DOM speed-line vignette while sprinting | 20 | S | **C** | Cut: per-frame DOM on the Xbox; #2 does it in the projection |
| 11 | Dust puffs at teammates' feet when they sprint | 21 | M | B | Deferred: sprint is not on the wire; needs a snapshot field |
| 12 | A chime when the crew can first afford the next tier | 19 | S | A | Deferred: the shop nudge and tips already say it; more noise for Pat |
| 13 | A cart horn on a button | 22 | S | A | Cut: a new binding (the input lane owns the map), and four horns in 4P |
| 14 | Promotion fireworks over the range | 24 | M | B | Deferred: the venue reveal exists and reveals are the vis lane's |
| 15 | A sparkle at the machine you just bought | 26 | S | A | Not ours: the vis lane's "look here" reveal |
| 16 | A splash when you hop into the Rat Corner fountain | 18 | M | A | Deferred: the fountain is a Spruce-up tier only some crews own |

**Votes.** 1-7 passed 7-0 except #6 (6-1: Pat, "only if it's quiet and rare"; adopted: no sound from ×5, one every
60 ms at most, the squeak only on a stop after ~1 s of walking and not within 2.2 s of the last) and #2 (6-1: Q, "TV
motion sickness"; adopted: capped under 10 degrees, eased, and off with Settings > Reduce motion).

**The chair's rules for the build** (T): one module, one rule file with tests, no DOM, one pooled `Points` for the coins
(72 points, one draw only while coins fly, half on Low), the goal's confetti from the existing shared pool, sounds as short
Web Audio one-shots on the SFX bus (so the SFX volume, mute, the PA duck and the underwater muffle all apply), and the
projection rebuilt only while the view's width is changing.

## Loop 2: built, checked, measured

### What was built

| # | Win | What it does now | Where |
|---|---|---|---|
| 1 | **The till** | Every purchase rings: a drawer clunk and a three-note ching, a whole tone higher for each tier of the row you reach, plus a flourish when you buy a row's top tier. A mate's buy is one quiet ching (with their existing feed line). No new text. | `fun.js event`, `funrules.buyChime`, `sfx.till` |
| 2 | **Speed you can feel** | Sprinting widens the view by 4 degrees in loafers, +1.5 a shoe tier (8.5 in carbon spikes); eased out fast and back slowly. The first step of a sprint whooshes, higher and quicker on better shoes. A cart on TURBO widens the chase cam 7 degrees. Off with Settings > Reduce motion. | `funrules.fovKick / easeFov`, `sfx.dash` |
| 3 | **The haul** | A Rat's own bank or a cart's hopper of 40+ balls throws gold coins over the ball return: 18 coins at 40, +14 per doubling, 72 at most, half on Low; at most one fountain every 1.5 s. Helpers, machines, MOW-E and drones don't trigger it. | `funrules.haulCoins`, `fun.js createCoins` |
| 4 | **Goal confetti** | A finished goal card pops confetti 4 m in front of every Rat (110 points, 45 on Low, from the shared pool), under the goal's existing ALERT line. | `fun.js event` |
| 5 | **The hop lands** | A soft thud and an eye dip of about 6 cm over 0.22 s when the hop lands. | `funrules.hopDip`, `sfx.land` |
| 6 | **The gear talks** | Retriever tubes click and range buckets plunk on your own pickups ×1 to ×4 (the sweep's blip takes over at ×5, as before); at most one every 60 ms. Loafers squeak when you stop after about a second of walking, at most every 2.2 s. These make two existing shop lines true ("Click, click, click.", "They squeak."). Hands and push pickers sound as before. | `funrules.gearSound / stepSqueak`, `sfx.tubeClick / plunk / squeak` |
| 7 | **Yard numbers** (map review R15) | The four blank County sign boards now read YARD 1-4 on both faces, and each lawn has a big cream number, painted flat, read from the kerb, clear of the pool and the Gnome. One canvas atlas, two materials, folded into the County's static merge. | `yardnums.js`, `yardnumrules.js`, one line in `views/county.js` |

`main.js` changes: an import, `createFun(...)` and a reused frame-state object, `fun.event(e)` after `feelEvent(e)`,
`fun.pick()` beside `sweep.pick` in `grab()`, `fun.hop(stepJump(...))`, and the `funSt` fill plus `fun.tick(dt, funSt)`
after the camera is placed. Nothing else in the hot files.

### The council's re-check (headless Edge, own `RR_DEV` server, presets)

- **Speed** (`muni3`, carbon spikes): the view went 70 to 78.5 degrees while sprinting and back to 70.05 1.5 s after
  letting go. Sam: "Now spikes feel like spikes." Q: under 10 degrees, eased, and off with Reduce motion: passes.
- **The haul** (`muni3`, a 150-ball cart bank fired at the return): the first coins (0.14 m) were specks from the
  hub. *Tweak:* bigger coins (0.24 m), a higher, slower arc from the top of the return. Mo and Dre: landed.
  Shot: `design/shots/fb3-fun-haul-coins.jpg`.
- **Goal confetti**: the first burst launched up and out of frame in 0.2 s, behind the morning memo. *Tweak:* it starts
  0.9 m above the eye, 4 m ahead, with a low launch and a wide spread, so it hangs mid-screen under the centre text.
  Shot: `design/shots/fb3-fun-goal-confetti.jpg`.
- **The hop**: sampled the eye height through a landing: 1.65, dips to 1.589, back to 1.65.
- **Yard numbers** (`county1`): the first placement put Yard 3's number in the paddling pool (caught by the new test).
  *Tweak:* every number sits 8 m towards the yard's far fence. Shots: `design/shots/fb3-fun-yard2-lawn.jpg`,
  `design/shots/fb3-fun-yard2-sign.jpg`.
- **The till, the click, the plunk, the squeak, the whoosh, the thud**: headless Edge has no speakers, so these were
  checked by their code paths (no page or console errors across every run) and their rules' tests, not by ear. They
  play on the SFX bus, so the SFX slider, mute, the PA duck and the underwater muffle apply. *Owner: worth one listen on
  the TV; every level is in `sfx.js`'s wave 3 block.*
- **TURBO's wider chase cam**: checked by the rule's tests only (a ping prize could not be forced from the page).

### Perf

`scripts/xbox-stress.mjs --secs 45` (CPU throttle 6, 1080p, Xbox UA, Graphics Auto = the Xbox tier), each scenario run on
a clean `origin/main` checkout (3ed773e) and then on this branch, back to back. p50 / p95 / p99 ms:

| scenario | origin/main | fb3-fun | errors |
|---|---|---|---|
| cart-muni | 41.5 / 66.8 / 100 | 33.3 / 75.1 / 125 | 0 |
| cart-club | 41.7 / 91.7 / 141.6 | 49.9 / 75 / 91.7 | 0 |
| club4p | 50 / 75 / 91.6 | 50 / 75 / 100 | 0 |
| endless | 58.3 / 91.6 / 108.4 | 58.3 / 91.7 / 116.7 | 0 |

Single runs move ±10-20 % in either direction (the frame times come in 8-17 ms steps); there is no consistent shift.
The stress scenarios rarely fire the new effects, so a **juice storm** was measured too: `muni3`, CPU throttle 6, the
Xbox UA and tier, 1080p; 20 s idle, then 20 s with a 150-ball haul, a goal, a top-tier buy and a landing every 1.6 s
while sprinting on and off (rAF deltas):

| | p50 | p95 | p99 |
|---|---|---|---|
| idle | 33.3 | 58.2 | 91.6 |
| storm | 33.3 | 50.0 | 58.4 |

No measurable cost. The coin pool is one draw call only while coins fly; the confetti uses the existing pool; the
projection is rebuilt only while the view's width changes; no DOM.

### Judgement calls

- **One module, two commits.** The six feel wins share `fun.js`, one rules file and the same five hook lines, so they
  shipped as one commit (each listed and tested on its own, each tunable from `FUN`); the yard numbers are their own
  commit. Six commits of the same 20-line file would have been six preflights for no review gain.
- **No new centre text.** Every win is sound, a particle, or the camera. The goal confetti sits under the existing goal
  line; nothing else speaks.
- **The squeak and the click make two shop lines true** rather than rewording the shop (owner rule: never describe what
  isn't there). The squeak is the rare version (on a stop, not every step) because of round 11's audio-fatigue rule.
- **The haul's threshold is 40** so a range bucket (25) never triggers it and a full push picker (60) or any cart does.
- **Coins over the return, not over the Rat**: the return is where the crew looks and where the balls go; a mate at the
  hub sees your haul land.
- **Goal confetti in front of each Rat's own camera** (not at one spot), so every Rat in a 4P crew sees it wherever they are.
- **The TURBO kick is chase-cam only** (7 degrees): a cart is already fast and the camera is behind it.
- **Debug handle**: `window.__rrFun` exists only with `?debug`, for headless checks; no player can reach it.
- No prices, goals or presets changed.

### Rejected or deferred (with the recommendation)

- **Footsteps on every step**: cut (audio fatigue). The stop-squeak and the sprint whoosh cover it.
- **Screen shake**: cut (motion sickness on a TV; fights the centre text).
- **A DOM speed-line vignette**: cut (per-frame DOM on the Xbox). The wider view does the job in the projection.
- **Dust at teammates' feet when they sprint**: deferred. Needs a `sprint` bit in the snapshot; then it is a small pooled
  puff. Recommend for a later wave if the crew asks "is my mate sprinting?".
- **An "you can afford the next tier" chime**: deferred; the shop nudge and tips already say it.
- **A cart horn on a button**: cut (a new binding; the input lane owns the map; four horns in 4P).
- **Promotion fireworks over the range**: deferred to the vis lane (the venue reveal is theirs).
- **A sparkle at the machine you just bought**: not this lane's (vis owns the "look here" reveal).
- **A splash in the Rat Corner fountain**: deferred (the fountain is a Spruce-up tier only some crews own).
- **Map review R7 (a Left return)** and **R13 (move the Lift)**: still "later": economy and layout changes, not
  low-hanging fruit.

### Tests

`test/fun.test.mjs` (11 tests): the view's kick per shoe tier, its cap and Reduce motion; the easing settles exactly; the
hop's dip; who and how much triggers the haul (and Low); the goal confetti fits the shared pool; the till's notes; the
gear sounds below ×5 and the two shop lines they make true; the squeak's rules; the rate gate; main.js's four hooks are
live calls and `fun.js`'s frame tick has no DOM or allocation; the yard numbers sit in their own yards, clear of the
pool and the Gnome, and are added before the County's merge.
