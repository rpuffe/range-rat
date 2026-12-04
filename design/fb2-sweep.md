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

## Final pass (sweep2: skeptic re-run after the wave-2 lanes landed)

Method additions: (1) a scope-aware undefined-identifier checker (node `--expose-internals`, acorn) over every `web/`, `server/`, `scripts/`, `test/` file, plus an import/export cross-check (every named import exists in its target): this is how dead references left by removed code are found, not grep. (2) Three skeptical read-only audits (shop and armour; carts, garage and water; report, Board, awards, PA, tips, settings, index.html) that had to find the implementing code for every claim. (3) Greps for the removed MOW-E fight words (plug, vent, laser countdown, survive), buddy air pumping, Y-for-cart and "A to use".

Dead references: the checker found one real crash, `INSPECTOR_LABEL` in `server/venues/county.mjs` (the first sweep removed its export; the county snapshot still read it, so any Club or County crew with the retained Site 13 inspector on the field would have thrown in `snapshot`). Fixed with the literal. The `plugging` ReferenceError the owner hit is already gone from main.js. Everything else the checker lists is a browser global (`addEventListener`, `EventSource`, `AbortSignal`, bot-script helpers).

### First sweep's "for other lanes" list

| item | verdict | evidence |
|---|---|---|
| round2.js "1 turn = 1.5 s of air", "Buddies pump your air" | already gone | no pump/turn strings in web/js or server; hint table has no pump tip |
| haul prompt "haulSecs/1.5" | ok | `HAUL.HOLD_SECS` 1.5 (dive.js:111), round2.js:487 |
| orbit.js PUMP_REACH, orbit.mjs `orbpump` | ok (harmless back-compat) | orbit.js:25 comment is accurate; orbit.mjs:111 swallows old clients, test/orbit.test.mjs:184 |
| morning.js "The pond's full. Dive!" | wrong: fires when the pond is murky | morning.js:90 (`clarity < MORNING.POND`); text now "The pond is murky. Dive!" |
| rally.js "The pond is murky. Dive!", "Glow in the creek! Dive!" | ok | rally.js:231-235 needs 5+ glow snags |
| awards "Deepest Diver" | wrong (counts dives, not depth) | crew.mjs:1729; renamed "Bottom Feeder", "N dives for balls" |
| main.js "MOW-E mows [lane] in 12 s", PA `mower` | unreachable (BOSS.ON is 1) | mowe.js:130, crew.mjs:2227 legacy pass only; left for the owner, see below |
| BOSS_LINES | live ones ok; the DORMANT-tagged ones unreachable | mowe.js:199-232, `tidy` matches BOSS.TIDY, `eve` crew.mjs:2804 |
| "MOW-E's catcher burst" | gone | no such string |
| awards "MOW-E Wrangler" | now "MOW-E Detailer", counts spray seconds | crew.mjs:1119 |
| BREAK_LINES, GARAGE_LINES, "Turbo for ten seconds" | ok | GARAGE.PERFECT_BOOST 10 |
| "Autopilot: lapping the Track", drive prompt "hold Y: lap the Track / harvest" | ok; the prompt now uses the cart button (LB / F) | main.js:754, 2147; bindings.js:29 |
| hard hat "CLONK. Hard hat: back up in N s." | gone; now "CLONK. Dropped N, kept the rest." | main.js:1006, shop text built from ARMOUR |
| settings.js HINTS table | ok, buttons come from bindings.js; `deck` and `mud` fixed (below) | settings.js:70-95 |
| cctv.js help bar omits D-pad | true but incomplete, left | cctv.js:62 vs 155-158 |
| deckcam.js "Ⓑ skip" | understated, not wrong (any pad button skips) | deckcam.js:50 |
| kitchen.js hints | ok, device-aware | kitchen.js:598-632 |
| landmarks / cabin prompts, nudge "hold Ⓐ" | ok: `Ⓐ` is replaced by the Use button on every path | views/landmarks.js:140, cabin.js:55, main.js:2060 |
| huddle "HOLD Ⓐ TOGETHER" | ok: prints RT / CLICK | round2.js:419 |
| storycard / recap close hints | ok | main.js:134, 1714, 1899 |
| hoppertext crank prompt | ok | main.js:1913-1914 |
| index.html lines 48-49, 62, 94 | stale line numbers; static text ok ("Up to 6" = SIM.MAX_PLAYERS) | index.html |
| views/orbit.js "The tether reels you in." | ok: out of air or knocked down | server/venues/orbit.mjs:46, 59, 156 |

### Fixed in this pass

| string | verdict | evidence |
|---|---|---|
| Garage card hints "A to start · B to leave", "Hold A to pump" | wrong on a keyboard (A steers left): now device-aware | garage.js:120-121 vs the new `hint()`; kitchen.js:598 is the model |
| "Hold RT: fill up / repair the cart" shown to a pad driver | wrong: RT is the throttle while driving | main.js:1913; prompt now says "LB get out, then RT: fill up" |
| "Under the pond." toast when ducking in the creek | wrong | crew.mjs:1752 sends `creek:true`; main.js dive toast |
| "Hold Ⓐ Float up" in the creek | wrong: the creek has no float up, you walk out sideways | main.js:1471 skips the swim branch, creekdive.js:34 |
| Creek tip "The creek is divable now" on Club days 1-2 | wrong: opens Club day 3 | creekdive.js:15; tips.js `creekNear` now needs `creekOpen` |
| Dive scooter "Swim 1.3x faster" | misleading: 1.3x walking, about 1.7x twin tanks | dive.js DIVE_TIERS swim 0.75 vs 1.3 |
| Pond pump "Diving becomes the Deep End and the treasure" | wrong: the pond opening gates those, not the pump | crew.mjs:1785, 1870 |
| Tether winch "400 m tower" | wrong | map.js:92 LIFT TOP 120 |
| A second cart "One laps for the crowd, one harvests" | wrong at the Club (the Track is Stadium+; laps need Autopilot) | map.js TRACK.FROM 3, sim.js Autopilot row |
| Award "Fry Lord, N served" | unit wrong (fry units from beer too): "N portions" | crew.mjs:1681 |
| Award "Most Sprayed, N things hosed" | wrong unit: renamed "Hose Hero", "N sprays landed" | crew.mjs:1141, 1164, 1183 |
| Award "Cart Magnet, N pings" | credits the shooter: renamed "Ping Pro", "N cart pings" | crew.mjs:1258 |
| Tip "Fill their orders. Rounds count double." | wrong: 25 BV vs 10 BV | server/venues/deck.mjs:58; now "A round pays 2.5x." |
| Tip "Muddy mat? Y: pressure washer" | before the backpack Y only works at the cart bay | main.js:1326; now "Y at the cart bay: washer." |
| `HAND_LINES` tip/knife/washer/swing | removed: no callers, `swing` named the wrong button | hand.js (only `pack` is shown, main.js:976) |
| design/controls.md "plug", "Y is shared with the cart" | stale | doc edited |
| "Ⓨ held" comments for the cart/drones/autopilot | stale comments (button is LB / F) | autopilot.js, county.js, main.js, sim.js, stadium.mjs, county.mjs |
| `INSPECTOR_LABEL` read after removal | ReferenceError on the server | county.mjs:286 |

### Left for the owner or another lane (checked, not changed)

- Dormant MOW-E code that can never show (BOSS.ON is 1): the legacy `mower` PA line, "MOW-E mows N in 12 s" toast, `lost*`, `kept`, `warranty`, `eotm`, `rematchEve`, `crashLeft` lines. Safe to delete in one commit if the owner agrees; tests and `scripts/bots/*` (old boss bots) still mention the plug phase.
- sfx.js `unplug()` and its comments ("the plug", "a shot clonks off the vent"): sound names only, not shown.
- Ball washer shop descs quote Muni dollars ($1/$2/$3); at the Club the real per-ball value is scaled by the venue rate. True where it is bought.
- `shoprules.js` TAB_OF leaves Mattresses and Suits on the Range tab while Hard hat is on Crew (armour ladder split): ui lane call.
- Dead perk keys `knockSecs` and `truck` in sim.js `perks()` (no readers, not shown).
- Presets still carry the old award names in their saved nights; regenerating is churny (the generator is not deterministic), the recap only displays them.
- Lore: County story says FHI acquired Site 13, endless later has the crew "acquire" it. Flavour.
- Hard-coded wording nit: cctv.js help omits the D-pad and the 1-3 feed keys.
