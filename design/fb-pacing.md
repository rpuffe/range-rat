# Owner feedback lane: pacing (the slow end of level 1 and level 2)

Owner: "It also got a bit slow at the end of level 1, and level 2. Where we had a ton of money, but no cool stuff to do."
Source: `design/council-upkeep.md` Part 2 (items 5, 2 and 4 of its list, in the coordinator's order). Each item shipped on its own.

## Measurements (headless ladder bots, `scripts/bots/ladder14.mjs chain`, BUY/TOURNEY/WHISTLE policies on)

Before = main at the start of the lane (b13d5a9). After = main with Spruce up, the Rat Cabin and lost-and-found.
The bots buy off their own wishlists, so they never buy the new rows: the cash column is the crew's surplus the sinks
are meant to soak up; the calls columns show lost-and-found (the one item that changes the call stream).

| Crew / seed | Venue | Cash at last bell (before / after) | Fee | Calls/min offered (b / a) | Longest no-call gap, s (b / a) | Gaps over 3 min (b / a) |
| --- | --- | --- | --: | --- | --- | --- |
| 4P seed 7 | Muni | $9,522 / $10,110 | $5,500 | 0.88 / 0.79 | 240 / 240 | 3 / 3 |
| 4P seed 7 | Club | $116,680 / $121,541 | $110,000 | 1.65 / 1.60 | 205 / 135 | 1 / 0 |
| 2P seed 11 | Muni | $3,914 / $6,552 | $3,500 | 0.74 / 0.79 | 240 / 240 | 3 / 2 |
| 2P seed 11 | Club | $292,327 / $97,980 | $70,000 | 1.51 / 1.64 | 247 / 120 | 1 / 0 |

Read these with care: the bots are chaotic (one changed id shifts every later roll; the Muni rows moved with no Muni code
change, because other lanes' work landed on main in between, and the 2P Club went from 9 shifts to 6). The reliable signals:
- Cash at the fee: the Muni surplus is $4.0k at 4P and about $3.0-3.4k at 2P. The Muni rows cost $2,970 (Spruce, tiers 1-3)
  and $2,684 (Cabin, tiers 1-3) at 4P, so a crew can buy about one set before the promotion and the rest at the Club.
  The Club's 4P surplus is thin ($6-12k), so the $8.8k lamps and $17.6k fountain at 4P are Tiered-and-later buys for most
  crews, or a Club crew that decides the range should look good more than it needs a quick promotion (their call).
- Longest gap at the Club: 205 s down to 135 s (4P), 247 s down to 120 s (2P); gaps over 3 minutes at the Club 1 to 0 both times.
  The Muni is unchanged: its 240 s gap is Day 1's (one call at 0:00, then nothing), and the panel said not to add anything to Day 1.
- Calls a minute: roughly flat on the Club (1.65 to 1.60, 1.51 to 1.64). Lost-and-found adds 2 to 4 calls on every quiet Club
  day, so the rate rises on the days it fires, but the bot plays a different Club each time (different mixes of fries,
  treasure, members), so the whole-venue figure is within noise. It is a gap-filler, not a rate-raiser.
- Answered a minute: the bot never answers a ball (as with the Gold Rush), so humans' answer rate is unmeasured.

## 1. Spruce up (the visible cash sink). Shipped: 6a25e29
Built: shop row `spruce` (`web/js/spruce.js`, view `web/js/views/spruce.js`), five crew-wide tiers, each visible on the range:
paint (white posts and rails on the yard fence, $100), bunting ($350), flower beds ($900) from Muni day 3/4; lamp posts along
the lot path ($4,000) and a fountain in the yard ($8,000) from the Club. Prices x priceScale (x2.2 at 4P).
Judgement calls:
- Purely cosmetic. The panel said "a small Curb Appeal lift", but Curb Appeal is the mud on fixtures, and a permanent term
  would make Upkeep unlosable for a rich crew. It looks like money and does nothing else.
- The Muni tiers total $1,350 base ($2,970 at 4P): inside the 4P last-bell surplus, so they never gate the promotion.
- Each tier is built only when owned (zero cost for a crew that never buys) and is then one InstancedMesh or one merged mesh;
  the only per-frame work is the fountain's 24 spray points. No upkeep, no decay, nothing for a solo Rat to do.
- The purchase line goes to the feed, not the centre (the one-centre-text rule).
Shots: `design/shots/fb-pacing-spruce-fence.jpg` (paint, bunting, flower beds), `fb-pacing-spruce-fountain.jpg` (fountain, lamps).
Tests: `test/spruce.test.mjs`.

## 2. The Rat Cabin (silly toys). Shipped: 7c74628
Built: shop row `cabin` (`web/js/cabin.js`, view `web/js/views/cabin.js`), four crew-wide toys in the yard right of the gate, each
one button, no pay: hat stand ($120, Muni day 3: toss a hat), radio ($300, day 3: five tunes, never the same twice running),
mascot ($800, day 4: Dimples the foam gopher wobbles and says a line), flag pole ($2,500, Club: run the pennant up and down).
Judgement calls:
- Local play, shared look. The toys are visible to everyone (the row is crew-wide), but the play (the hat's arc, the tune, the
  wobble) runs on your own screen, so nothing is sent to the server and a solo crew has nothing to wait on. A toy never pays,
  never has a timer and never counts as a call.
- Prompts show only while you stand at an owned toy (glyph plus three or four words), through the views `prompt`/`use` hooks.
- The Muni set is $1,220 base ($2,684 at 4P).
- The mascot reads as a bear in the engine's low-poly shape. Left as is; a mesh swap later is one function.
Shot: `design/shots/fb-pacing-cabin-toys.jpg` (the flag pole and the mascot).
Tests: `test/cabin.test.mjs`.

## 3. The Club lost-and-found. Shipped: b8423be
Built on the Gold Rush's machinery (`web/js/goldrush.js` LOST/lostDay/lostTimes/lostSpots, `server/venues/goldrush.mjs` dropLost):
on every Club day except day 2 (the Gold Rush) and except boss, Gary and Promotion Days, a member loses a ball twice a shift
(shiftT 60 and 195 on a full shift; 1 ball solo and at 2P, 2 from 3P). A gold-kind ball lies where it fell under the rush's beam
and clock (50 s, 60 s solo); carry it to any return for a tip (a gold ball, x10). Site 13's cart takes what nobody finds. Centre
text: "A member lost a ball! Go find it!" (7 words); report row: "Lost and found: 2 of 2 · +$130".
Judgement calls:
- Club day 1 is included. Day 1 has the longest Club dead stretch (205 s). The ball and its beam are the Gold Rush's, already
  taught at the Muni, so there is nothing new to explain.
- Boss days (day 3 on until MOW-E is tame) are skipped: the boss is its own call stream. Gary days are skipped too.
- No van, no loft, no pond ball: a lost ball just lies on the field. A visit missed costs nothing ("0 of 2. Sorry, members." on the report).
- 60 and 195 sit between the Tournament's flights (120, 270) and the Gold Rush's drop (240); `lostTimes` keeps 20 s clear of Last Call.
Tests: `test/lostfound.test.mjs`. Shot: none (it is the Gold Rush's beam and clock, shot by the smoke run's `rush` beat).

## 4. Practice Range bay minigame
Not built, by the coordinator's change of scope: a new `golf` lane owns the Rats' own golfing and pay-for-accuracy rules.
Nothing of it exists in this lane.

## Left for later / notes
- The cabin's play is local. If the owner wants the crew to see each other's hats and hear each other's tunes, the cost is a
  `cabin` action in `server/crew.mjs` and an event the view re-plays: small, but it touches the hot file.
- Presets were not regenerated: no existing price and no goal card changed (new rows only; the bots never buy them).
- `test/server.test.mjs` "a crew: create, join, stream, shift, pick up, report" failed twice in full-suite runs on a loaded
  machine (other lanes' tests and preflights running) and passes alone; unrelated to this lane.
