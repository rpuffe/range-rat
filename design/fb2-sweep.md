# fb2 sweep: stale and unbuilt player-facing text

Owner: "do a full sweep for old information/audio prompts/other stuff that's not implemented, because that's confusing."
Method: inventory every player-facing string (say/toast/memo/PA/tips/shop/goals/Board/recap/awards/server events), find the code that makes it true, compare numbers, buttons, venue/day gates. Fix, remove, or mark ok. Flavour jokes with no mechanical claim were not chased. Audio is all synthesised (sfx.js, ambience.js, pa.js chime + browser TTS); `web/assets` holds only 4 .glb models, so there are no audio files.

## Verdicts (changes)

| string / item | file | verdict | evidence |
|---|---|---|---|
| Fan nozzle "A wider spray" | sim.js SHOP wand | fixed (dropped the claim) | `washReach` is [7,7,9,9,9] (sim.js perks): tier 1 is the same reach, only x1.5 rate |
| `BUCKETS.BALLS_CLUB: 40` | sim.js | removed | no reader; the silo drains `BALLS` 30 (basket.js siloFill) |
| PA lines square, gold, lead, splitter, bouncy, stadium | pa.js | removed | `DEBUT_PA` only fires for glow (crew.mjs debutHit); stadium venue has `pa: null` (sim.js VENUE_RULES) |
| DEBUT_PA table, 'stadium' in PA_BIG | crew.mjs | trimmed | same |
| "Quotas hit" end-card row | ending.js | fixed ("Daily targets hit") | game says "daily target" (bvtext.js targetStamp) |
| friesCard/dogCard/beerCard/fedFloat/tabFloat/fedRow/friesGain | bvtext.js | removed | zero callers |
| STATUE_PA, POND_MURKY | owner.js, rally.js | removed | zero references |
| "Five stars spelling GARY" | landmarks.js | fixed ("The word GARY in stars over the Lift. It does nothing.") | views/landmarks.js:29-35 draws four letters |
| BELL_WAIT, TAP_TICKET, INSPECTOR_LABEL, inspectAlert, inspectHaz | landmarks.js, county.js | removed (+ test edits) | zero player-facing callers |
| "Missed: Upkeep under the target." | main.js | fixed ("not clean enough") | bvtext.js "clean" wording |
| "+N for Fry Satisfaction", "A basket of fries (stock/20)" | main.js | fixed ("in the fryer", "Fryer: n/20") | the `fries` event also fires for hot dog and beer serves |
| "Curb Appeal is up", "cart pays full price again" | main.js | fixed | one-price change: cart mud only lowers Clean % |
| MENU_ALL, MENU_VENUE | menu.js | removed | zero references |
| Client `case 'kit'` ("New Hire Kit") | round2.js | removed | no server event `kit`; the kit is a gear floor (crew.mjs) |
| Server events fillbusy, clockedout, unboard, tip, spotlessRange, contract echo | crew.mjs | removed (+ test asserts adjusted) | no client handler; state is read from snapshots instead |

## Verified ok (selection; mechanical claims)

Shop: gear pocket 3/8/25/60 (sim.js gearPerks); ads 25/55/100% (swingGapMult); shoes +15% per tier; covered bays half scuff (crew.mjs scuff x0.5); fries 10 s / 3 s (autoFry); filler 20 s / 10 s (machineSecs); washer $1/$2/$3 and 1 / 5 balls a second (perks.washAuto); turbo reach 9 m, foam cone 2 m (WASH.FOAM_R); cart 150/300 (cartCap); helpers carry 8 (HELPER_POCKET). Awards counters (13) all incremented in crew.mjs. Tomorrow lines, promo panel, rally lines, Gary stall/seal/chat, Gold Rush, Happy Hour, Tourney, stretch, drones, tether, gutters, spruce, cabin (see the lane reports in git history for file:line). Every server `t:` event has a client handler except `huddle` (kept: a test asserts it).

## For other lanes (final pass: confirm)

- Dive: round2.js pump prompt "1 turn = 1.5 s of air" and haul "haulSecs/1.5"; settings.js:76 tip "Buddies pump your air" (pump IS built today, dive lane is removing it); orbit.js PUMP_REACH stale comment; orbit.mjs 'orbpump' no-op case; morning.js "The pond's full. Dive!", rally.js "The pond is murky. Dive!", "Glow in the creek! Dive!", awards.js "Deepest Diver".
- Mower/boss: main.js:781 "MOW-E mows [lane] in 12 s" (legacy BOSS.ON=0 path only; confirm reachable), BOSS_LINES, "MOW-E's catcher burst", awards.js "MOW-E Wrangler", PA `mower` line (legacy pass only).
- Carts/garage: main.js BREAK_LINES, GARAGE_LINES, "Autopilot: lapping the Track", drive prompt "hold Y: lap the Track / harvest"; the `tip`/`unboard` server events were removed (test/cart.test.mjs updated), cart lane please confirm.
- Hard hat: main.js "CLONK. Hard hat: back up in N s."
- Button hints (input lane): settings.js HINTS table, main.js checklist and prompts using Click/E/F, cctv.js help bar (omits D-pad feed step), deckcam.js "Ⓑ skip" (any button skips), kitchen.js hint strings, landmarks/cabin prompts, huddlerules HOLD glyph, nudge.js "hold Ⓐ", storycard/recap close hints, hoppertext washer crank prompt, index.html:48-49, 62, 94.
- views/orbit.js:168 toast "The tether reels you in." (trigger not verified).
- Lore: County story says FHI acquired Site 13, endless later has the crew "acquire" it (owner.js). Flavour, owner's call.

## Method (re-run for the final skeptic pass)

```
# string inventory (node script: quoted strings with spaces, >=14 chars) per file
grep -nE "toast\(|say\(|feed\(|speak\(" web/js/main.js
# PA lines with no caller
grep -rnoE "pa\('[a-zA-Z]+'|pa\.say\('[a-zA-Z]+'|\bpa: '[a-zA-Z]+'" server/*.mjs server/venues web/js | sed -E "s/.*'([a-zA-Z]+)'.*/\1/" | sort -u    # diff against Object.keys(PA_LINES); also DEBUT_PA in crew.mjs
# server events vs client handlers
grep -rhoE "events\.push\(\{ *t: *'[A-Za-z]+'" server        # each type needs case 'x' / e.t === 'x' in main.js, round2.js, views/*.js
# exported text helper with zero callers
grep -rlw <exportName> web server test
# shop numbers
grep -nE "gearPerks|perks\(|machineSecs|BUCKETS|washAuto|swingGapMult|autoFry" web/js/sim.js
# audio: files and cues
find web/assets -type f ; grep -rwn "<cue>" web server test    # also SFX\[ and optional-chained SFX.name?.()
# stale terms
grep -rniE "pump|air\b|Upkeep|Curb Appeal|Fry Satisfaction|quota" web/js server --include=*.js --include=*.mjs
node --test test/
```
