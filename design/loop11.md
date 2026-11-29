# Loop 11: polish quick wins, the quiet first hour, the first-boss lockout, tuning

The owner's pick after the round 10 review (Overall 6.7) and its hotfix (5127c7f): the cheap, sure fixes the reviewers
named, then a fresh three-reviewer scorecard (playtest round 11). Tests: `test/loop11.test.mjs` (plus updated
`goldrush`, `tourney` and landmark tests).

| # | From | Change | Where |
|---|---|---|---|
| 1 | A M5 | The end card shows each Rat's **whole game** (balls, cash, knockdowns), kept by name across saves (`careerByName`), not the last shift's ledger. | `server/crew.mjs`, `round2.js showEndCard` |
| 2 | A M6 | A clean-enough day that failed the gauge says so: "DAILY TARGET MISSED: the gauge fell". | `bvtext.js targetStamp` |
| 3 | A M4 | Event beams (Happy Hour, the Gold Rush, the Tournament) shrink away as the camera comes within 3 m and are gone inside 1.4 m, so no view turns into a flat pink or gold wash. | `beamfade.js`, the three views |
| 4 | C #5 | A rejoin mid-event names the event: "Joined day 16, 4:00 left. MOW-E's loose!" (also Tournament, Happy Hour, Gold Rush and Gary). | `joinline.js` |
| 5 | A M2 | On a Club Gary day the Gold Rush is done **60 s** before Gary's warn (was 5 s). | `goldrush.js RUSH.GARY_PAD` |
| 6 | A M3 | The Stadium's Stretch waits while Gary is warning or driving (it still gives up at T-2:00), so the crash day has one ask at a time. | `server/venues/stadium.mjs` |
| 7 | C #5 / A #5 | **Muni day 2 mini rush:** one gold ball (two at 3P+) at T-2:30, never on a Gary day. ALERT: "A gold ball! Beat Site 13's cart!" It fills day 2's back-half silence. | `goldrush.js RUSH.MINI`, `server/venues/goldrush.mjs` |
| 8 | A M1 | **Lose, then win:** a boss rematch day that would have been a Tournament day, with no flight seen yet, gets one flight after the fight (no later than T-1:15). | `tourney.js rematchFlight`, `server/venues/tourney.mjs` |
| 9 | B #2 | Solo Tiered needs **2** good days, not 3 (2P+ unchanged). | `goals.js CARDS[2]` `n1` |
| 10 | C #7 | Landmarks 3 and 4 are cheaper, so a 2P crew can buy them at their own venue: fireworks $5M → $1.8M base, the inspector $20M → $8M. | `landmarks.js` |

Not done, and why:
- **A Club day 1 pond call:** the pond opens on Club day 2, so there's nothing to dive for on day 1.
- **The 1.1 s endless-morning hitch:** this needs a profile, not a quick fix.
- **Restoring a mid-shift save duplicates that shift's cash:** this is a save-format change, so it gets its own pass.
- **CPU ×6 perf:** this waits on the real Xbox numbers.

Presets are regenerated for the new prices and the solo Tiered card.
