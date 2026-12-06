# Wave 4: answers lane (the owner's answers to the wave 4 questions)

The owner approved five answers. Each section says what he asked for, what I built, the judgement calls, and the checks.
Tests: every behaviour change has a test that failed on `origin/main` (b3c7389) before the fix (run in a detached
scratch worktree of main with the new test files copied in; the two test files whose imports name new exports were run
with those imports stubbed, so each test failed on its own assertion).

## 1. The right mouse button is a second Interact

- `main.js`: the canvas `mousedown` with button 2 calls `interactPress()`, `mouseup` with button 2 calls
  `interactRelease()`, so the holds (fill a bucket, chat to Gary, haul, the WayMow switch) work on it exactly like E,
  and a tap latches the crank like E. The canvas swallows `contextmenu`.
- Mouse look, pointer lock and the bay's mouse swing are untouched: the look reads `mousemove` only, the bay swing's
  `pointerDown` already ignores any button but the left (`swing.js`), and a right press with the pointer not locked
  locks it like a left press does. In the CCTV the right button does nothing (E doesn't either there).
- Shown on the Controls screen's keyboard page as "E / Right click" (`bindings.js` `keyRow`, which only the Controls
  page and `design/controls.md` read), so every prompt still names E (`btn('interact', 'key')` is unchanged; the flows'
  prompt checks read "E"). The wheel's old row folds into "Q / Wheel" the same way.
- Flow: `hands` puts the wand back at its station with a right click.

## 2. The pond treasure moved to Interact (X / E), like Gary's chest

- `actpick.js` INTERACT gains `treasure` (after `chest`, before `send`: beside the treasure X takes it before it sends
  the bag up). `main.js` ACTS.treasure takes it (floating too, as before: the server allows it); `act()` (Use) no longer
  sends `{t:'treasure'}`, and the dive's grab only grabs balls.
- The prompt: "Ⓧ  Take the <name>" / "E  Take the <name>", and with the treasure in reach no second "Send up" on the same
  button. Controls: the swimming page's X row reads "Treasure, chest, send bag up"; `design/controls.md` updated.
- Flow: `floatgrab` (afloat over the treasure): the prompt names E, a click does not take it, E does.

## 3. Gerald hoses dirty WayMow carts at the ball return

What the QA probe saw: two WayMow carts at mud 1.0 harvesting out in the field, never in the yard, so "2 TO SPRAY" stayed
while Gerald idled. Two more things in the code: a WayMow cart tipping at the return rinsed itself at once
(`crew.mjs`, playthrough 5 C5), so there was never a parked muddy cart for him; and a harvesting cart only comes home
when its hopper is full.

- With Gerald bought (`robotOwned`), a WayMow cart no longer rinses itself at the tip. After it tips it waits at the
  return (`autopilot.js`, `ctx.hose`) until it is Spotless or `CART_HOSE.WAIT` (40 s) has passed, then rinses itself as
  before (so a busy Gerald never strands it). His hose takes about 25 s on a filthy cart (0.5 x a Rat's rate).
- A parked cart at the return goes first for him (`SPRAY.WORTH.parked` 1.5, above a mat's 1), and he leaves a mat for
  it (`robot.mjs pickSpray`: a parked cart pre-empts his current target).
- Judgement call: with Gerald, a harvesting cart at mud `CART_HOSE.HOME_AT` (0.9) drives home for his hose, like a
  lapping cart's rinse trip (one at a time, `returnBusy`). Without this the carts in the QA probe would still never
  reach him and the marks would never drop. It costs a filthy harvester one trip (it tips what it has while there).
- The spray marks and the HUD count read the carts' mud, so they drop as he cleans (the test counts cart0's mark: 1,
  then 0). The Spotless goes to the feed as "Gerald hosed a cart. Spotless." (unchanged).
- Without Gerald nothing changes (a test pins the instant self-rinse).

## 4. The knife on its own button, Call of Duty style

- Pad: **R3** (right stick click) pulls the knife out; R3 again puts it away and goes back to the slot it came from
  (`hand.js knifeToggle`). RT swings while it's out. R3 is read in `padbind.js` (`knife`), which ignores it while
  driving, in the CCTV and whenever the crew-bay swing is on (`swing.enabled`: the right stick is the club there, and a
  hard push through a swing can click it). L3 stays sprint.
- Keyboard: **V** does the same; 3 still picks the knife.
- **Y / Q / the wheel** swap collection <-> the washer only (`hand.js cycleSlots`, `nextHand`): two slots, one press
  each. From the knife they go to collection (the server's `nextHand` agrees, so the `{t:'hand', dir}` packet needs
  no change). R3 / V send `{t:'hand', to}`; the server's `pickHand` checks ownership and `setHand` keeps the
  "Both paws on the ball." block (a giant in hand), so both sides block it; the client shows the toast.
- No knife owned: R3 / V do nothing, with no toast and no prompt (`knifeToggle` returns null).
- Prompts that named Y for the knife: the knife's 4 s hint is now "RT swing the karambit · R-click put it away" /
  "Click swing the karambit · V put it away"; the Karambits tip is "Karambits! R-click pulls yours out: run faster."
  The washer hint near a weird thing (recs #7) and the MOW-E "washer out" prompt now only name Y when Y really gives the
  washer (collecting); with the knife out in the fight the prompt is "R-click: put the knife away first", or
  "R-click: washer out, then spray MOW-E" when the knife came out of the washer. The shop's tier 0 for the Karambits
  row said "The empty-hand slot holds nothing." (no such slot without a knife now): "No knives: Nobody carries a knife
  yet."
- `bindings.js`: PAD.R3 "R-click", the `knife` action (R3 / V), labels for `hand` and `slot`; the Controls pad
  diagram draws the R3 dot and lists it on the right; `scripts/buttonlint.mjs` now also catches a hard-coded "R-click".
- `design/controls.md`: the rule line, the on-foot table, the hooks, and three rows in the history table. The README's
  controls table was years stale (A picks up, Y boards the cart, sprint on the right stick): it now matches the map
  and points at `design/controls.md`.
- A real test bug on the way: in `test/washer.test.mjs` five assertions about picking a slot by name had been glued
  onto a comment line, so they never ran. They run now, with the knife / carry cases added.
- Flows: `padknife` takes the knife out with R3 (and checks R3 away, Y / Y, R3 back to the washer), `hands` uses V and
  checks Q never reaches the knife and V with no knife does nothing, `handspack` checks Q swaps two and V comes back to
  the washer; `toHand(b, 'hands')` presses V (crew, bossknife). `scripts/cdpkit.mjs` learned KeyV.

## 5. The owner's decisions, checked against the code

| Decision | What the code did | Changed? |
|---|---|---|
| Existing saves see each venue's arrival briefing once (real crews) | No: the story lane dropped its catch-up (`design/fb4-story.md` §3); a save past its venue's reveal never saw it | **Yes**: `story.js arriveDue({ catchUp })`. The server passes `catchUp` only when it loads a stored save (`server.mjs loadCrew`); new crews, skip-ahead test crews (`test`), dev presets (`/api/dev/crew`) and node tests never get it. It waits for a quiet morning (no reveal, cold open, mid beat, boss, Promotion Day or Last Bucket: one story a morning) and holds the clock like a reveal's briefing (ARRIVE.CAP, released when everyone is done). Once: the beat id goes in the save's story list. |
| The knife stays a $60 buy for old Club crews | Yes: `sim.js` Karambits tier 1 is $60 (crew-size scaled), and nothing grants `up.knife` from the backpack | No |
| Keep the crown for the most badges, and the "SHOWED UP" callout | "SHOWED UP" was there (`beatrules.js`). The crown was not built: the report lane had offered it as "an easy next step" | **Yes** (the crown): `badgerules.js crownOf` (a crew of 2+, at least two badges, a clear lead; a tie crowns nobody); it rides first in the badge row over a mate's head (one more cell on the badge atlas, `badgeview.js`) and in the crew list (`rowIcons`). Cosmetic only, nothing per frame. |
| County slice chance stays 0.25 | Yes: `county.js SLICE.CHANCE` 0.25 | No |
| Gerald leaves the washables to players | No: he washed the weird things (`SPRAY.WORTH.weird` 0.8, the robot lane's open question) | **Yes**: no `weird` worth, and his dirty list no longer builds them; the old test ("he washed the scoreboard") is flipped to "the scoreboard stays filthy, he idles". |

## Checks

- `node --test test/`: 1749 pass, 0 fail. `node --expose-internals scripts/buttonlint.mjs`: clean.
- Fail-before: the new and changed tests (washer cycle / `knifeToggle`, bindings fb4 answers, pad R3 + wiring + the
  Karambits hint, controls INTERACT, robotrules weird things / `wayCrew` hose, report4 crown, story catch-up, recs
  viewLine) each failed on `origin/main` b3c7389, as described at the top.
- Flows: `hands, handspack, padknife, boss, bossknife, chest, float, floatgrab` 62 checks, 0 failed; after the last
  Controls change `crew, hands, handspack, padknife, floatgrab` 54 checks, 0 failed.
- Xbox stress (`boots,washer,club4p`, 40 s, p50 / p95 ms, 0 errors): boots 28 / 40 (baseline 29 / 48), washer
  39.7 / 79.5 (38 / 76), club4p 40 / 77.7 (40 / 70). Nothing here runs per frame but the autopilot's wait and Gerald's
  pick, so the spread reads as run-to-run noise.
- The keyboard Controls page overflowed the top at 1080p on main already (six narrow columns wrapped every label).
  The keys are now 0.72em in a wider grid with tighter rows, and the right-click / wheel rows fold into "E / Right
  click" and "Q / Wheel": the title sits at 13 px and Back at 1023 of 1080.
- Shots: `design/shots/fb4-answers-knife-keys.jpg`, `fb4-answers-knife-pad.jpg` (the knife prompt on each device),
  `fb4-answers-controls-keys.jpg`, `fb4-answers-controls-pad.jpg`, all under 50 KB.
