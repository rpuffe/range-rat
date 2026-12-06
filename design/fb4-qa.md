# fb4-qa: the wave 4 integration pass

The final pass over everything wave 4 landed (origin/main 4885778). One lane running, one browser at a time, headless
Edge with the Xbox profile (CPU x6, Xbox UA, 1920x1080) unless noted.

## 1. Every flow, then the sweep

**`node scripts/flows.mjs` (all 16), first pass: 134 checks, 5 failed.** Each failure re-run alone:

| flow / check | alone | verdict |
|---|---|---|
| reveal-night: "Tab opens the overnight shop over the report" (and the buy after it) | failed the same way | **real bug**, fixed (3.2) |
| shop: "mostly each on a spot of their own" (3 of 14) | failed again (3 of 15) | **check bug**: it counted the last open spot, which both Rats share by design. Traced: the two Rats do split (spots 0/1, 2/1, 2/3), then share the last. The check now counts only while 2+ spots are open (c303f3c) |
| hands: "collecting: the picker scoops it", "the knife out runs ~17 % faster" (x1.56) | pass (pocket 0 -> 1, x1.168) | **flake**: the plain walk measured 6.15 m against 8.27 m alone, a slow-frame stretch |

After the fixes: reveal-mid, reveal-night, promote, shop, chest, hands all pass (see 5).

**`node scripts/sweep.mjs` (16 presets x Low / High = 32 runs): 29 ok, 3 bad. 0 page errors, 0 context losses, 0
centre overlaps, DOM growth +187 to +356 (under the 400 cap) in every run.**

| run | failure | alone | verdict |
|---|---|---|---|
| county1/low | walk: moved 0.5 m | - | **script**: a story card still up (below) |
| county1/high | jump: peak hop 0.00 m | failed 2 of 2 more | **script**: Space went to a story card. On County's reveal morning Gary's card, then the briefing under the flyover, chain; each card's first 1.2 s eats a press, and `clearCards` gave up after 8 quick Escapes. It now keeps at it until nothing has been up for 1.5 s (c303f3c). After: county1 low and high ok |
| endless/high | cart: "did not board", 1 m from cart0, prompt "" | ok 2 of 2 | **flake**: cart0 was parked (`auto` null) and the prompt empty: the shift had run out while the chase ran |

The cart step pressed **F** (Call since the controls remap). It now presses E (c303f3c). All 32 cart steps that ran
boarded with E.

Frame times (p50 / p95 ms, the whole scripted stretch, so not comparable with xbox-stress): Low 28-58 / 48-97,
High 38-77 / 66-133. Muni3 Low 28 / 48 is the floor, stadiumPromo High 77 / 133 the top.

## 2. The open item: boarding a WayMow cart that drives itself

`design/fb4-bugfix.md` logged "F did not board the cart" on county1 when cart0 was the self-driving cart deep in the
field.
- **The script was stale.** sweep.mjs pressed F; Interact (E / X) boards since the controls remap. Fixed.
- **A player can board a moving WayMow cart.** Probe (`scratchpad` waymow.mjs, county1 with WayMow, 3 runs): after the
  briefing, cart0 harvesting at z -73 to -173, the seat chased it at 9 m/s. In every run the cart stopped as the seat
  closed in (its position froze within 3.2 m: `STOP_R`), the prompt read "E  Drive · hold: lap the Track", one E tap
  boarded (the tap releases inside `AUTO.HOLD_SECS`, so it boards, a hold would switch the mode) and E got out. 3 / 3.
- No game bug. The two earlier "F did not board" failures were the F key plus the chase; nothing to fix server side.

## 3. Cross-lane checks

### 3.1 The hand slots against the vacuum, the chest, the MOW-E washer, the garage
- **Orbital vacuum**: the orbit lane wired it to `canCollect` on both sides and checked it in Edge; the orbital1 sweep
  runs (hand, spray, cart) pass on both tiers.
- **Chest overlay, garage, kitchen**: `swapHand` needs `playing()`, which is false while any of the three is open
  (`menuOpen`); keydown returns before Q / 1-3 while they are open, the wheel checks `playing()`, and `pollPad`
  hands the pad to the overlay first. No path changes the slot under an overlay. The chest, shop (garage) and gas
  flows pass.
- **MOW-E**: boss and bossknife pass (the "washer out" prompt on foot only; the knife whiffs in the no-knock window).

### 3.2 The end-of-day beats ate Tab (fixed, 0fbbf84)
The beats eat every key so Space / Esc go to them. Tab did nothing on the report for up to 16 s, and the reveal-night
flow failed on it. Tab now ends the beats and opens the report's shop (design/controls.md updated). reveal-night passes.

### 3.3 The arrival flyover against the purchase reveal and the trophy beacon (fixed, 3b60ebc)
Probe (arrival.mjs): a Club crew with its card done buys Ads overnight, Sign, Next, County morning.
- **Before**: the beacon lit at 0.1 s of shift and burned its 7 s under Gary's card and the briefing, before the flyover
  had started. The server holds the clock for the briefing; the reveal queue ran on wall time. Nobody would see it.
  The trophy beacon rides the same queue.
- **Fix**: `createRevealQueue().step(dt, phase, held)` stands still while held; `views/upgrades.js` passes
  `ctx.screenHeld()` (a story card up, or the reveal / flyover camera) and pauses a lit beacon's countdown too.
  Test: `test/upgradevis.test.mjs` "the reveal queue waits out a held screen", red before, green after.
- **After**: the beacon lights at 6.6 s of shift, after the briefing, beside the morning memo. 0 centre overlaps,
  0 errors. The end-of-day beats (report lane) played and gave way to the report as before.

### 3.4 Gerald against the spray markers and the WayMow carts
Probe (gerald.mjs, stadium1 with Gerald and WayMow, 150 s of shift, standing out of the way):
- He went for exactly what the marks showed: mat 0, mat 1, then the rest of the yard; the count fell 7 -> 6 -> 5 ->
  4 -> 3 -> 2 as he went, and the feed said "Gerald hosed mat 2. Spotless." No centre text from him.
- The 2 marks left were the two WayMow carts at mud 1.0, out in the field. He leaves them (yard only, by design) and
  stands idle. Noted, not changed: a Rat sees "2 TO SPRAY" with Gerald idle beside them. Owner question 2.
- The carts harvested z -40 to -180 the whole time and never came within 46 m of him, so the stop-for-Gerald rule
  didn't come up in play; `test/polish-gerald.test.mjs` covers it.
- 0 overlaps, 0 errors.

### 3.5 The Last Bucket giants against the hand slots (fixed, c64b8a9)
You pick a giant up only with the collection slot, but once it was in your arms Q / 1-3 / the wheel still changed
slot: the karambit out (x1.17 speed over the x0.7 carry) and a swing with a giant in your arms.
- **Call**: the carry forces the collection slot. A giant is two-handed; it keeps the "heavy" carry heavy and is the
  easier rule to read.
- Server `setHand` refuses while `p.one`; the client's `swapHand` says "Both paws on the ball." (a toast through the
  arbiter). Test: `test/giant.test.mjs` "carrying a giant locks the hand slot on collection", red before, green after.
- A knife-wielding mate can still knock a carrier down (the giant drops where they stood; anyone can carry it). Left
  as is: it is the same rule as a golf ball, and the finale lane already handles the drop.

### 3.6 One centre text at a time
Every flow and all 32 sweep runs: 0 overlaps on the `__centre` watch. The arrival probe and the Gerald probe: 0.

### 3.7 Every prompt names the right binding
- `test/buttonlint.test.mjs` keeps every pad name in `bindings.js`; I grepped `web/js` and `server` for keyboard keys
  written into strings: only comments, the kitchen's device-specific lines, and the keyboard sprint tip ("Hold Shift").
- Read in Edge: "E  Drive · hold: lap the Track", "Q  Switch to collecting", "E  Grab the pressure washer" /
  "E  Put the washer back", the Last Bucket banner from `btnOf('interact')`, the beats' "Space next · Esc to the
  report". The pad versions go through the same `B(id)` and the padknife, shop and crew flows read them.
- **One wording gap** (owner question 3): with the backpack and Karambits, from the washer the cycle is washer -> knife
  -> collection, so "Q  Switch to collecting" (and the Orbital's "Q vacuum out") takes two presses. On the keyboard 1
  does it in one.

## 4. Fixes shipped

| commit | what | test |
|---|---|---|
| c64b8a9 | giants take both hands: no slot change while carrying | giant.test.mjs |
| 0fbbf84 | Tab during the day's beats opens the report's shop | reveal-night flow |
| 3b60ebc | purchase / trophy reveals wait out story cards and the flyover | upgradevis.test.mjs, arrival probe |
| c303f3c | sweep boards with E, clearCards waits out chained beats, the shop flow's spread check | sweep county1, flows shop |

`node --test test/`: 1736 pass.

## 5. Checks after the fixes
- `node scripts/flows.mjs --only reveal-mid,reveal-night,promote,shop,chest,hands`: 70 checks, 0 failed.
- `node scripts/sweep.mjs --presets county1 --no-night`: low and high ok (cart boarded with E: 18.5 m and 37.8 m).
- The arrival probe after 3b60ebc: as in 3.3.
- `node --test test/`: 1736 pass, 0 fail.

## 6. Perf
`node scripts/xbox-stress.mjs --scenarios boots,club4p,endless --secs 40` on the fixed tree, the machine quiet:

| scenario | p50 | p95 | baseline p50 / p95 | errors |
|---|---|---|---|---|
| boots | 27.8 | 39.9 | 29 / 48 | 0 |
| club4p | 40 | 69.6 | 40 / 70 | 0 |
| endless | 49.5 | 87.8 | 50 / 89 | 0 |

The fixes add no per-frame work beyond one boolean read in the upgrades view's tick (`screenHeld`); the rest runs on a
key press.

## Owner questions
1. **Giants and the knife**: I made the carry lock the slot on collection (no karambit while carrying). If a knife run
   with a giant should be a thing, it is one line in `crew.mjs setHand` and one in `main.js swapHand`.
2. **Gerald and muddy WayMow carts**: he cleans the yard only, so two filthy self-driving carts stay marked while he
   idles. Recommendation: let a WayMow cart that is tipping at the return count as "in the yard" for him, so he hoses
   it while it is parked there.
3. **"Switch to collecting" from the washer** takes two Y presses once the crew owns the backpack and Karambits.
   Recommendation: with a ball (or the Orbital's vacuum) in reach, Y goes straight to collection; or the keyboard
   prompt names 1.

## The owner's Xbox playtest checklist (in play order)
Play as a crew of 2-4 if you can; each line says what to look for.

1. **Muni, day 1-2, pad**: X works every fixed thing (bank, fill, the wand station), RT picks up, Y cycles the slots.
   Keyboard: E, Click, Q and 1 / 2 / 3 / the wheel. The prompts name the button you are on.
2. **Buy Karambits (Muni day 2)**: Y to the knife, the twirl, you run faster; a swing knocks a mate flat; your boots
   just show at the bottom when you look down.
3. **End of a shift**: the beats play one at a time (A next, B to the report). Tab on the keyboard goes straight to the
   shop. Buy something with a range prop.
4. **Next morning**: its gold beacon lights about 6 s in. If a trophy was won (cabin tier 2+), a beacon over the cabin
   window and a feed line.
5. **Club, the pump and the garage**: X at the pump; the pump rhythm (a PERFECT fill gives TURBO); fix a dented cart
   with a mate and see you each take your own spot.
6. **MOW-E boss**: the washer prompt on foot, the gunk slap solo, a knife swing at a mate whiffs mid-fight.
7. **Gary's chest under the pond**: X opens the d20 skill check; A rolls, mates in the cave cheer; B closes your view.
8. **Promote to the County**: Gary's card, then the briefing flies over the range (any other button skips it). Your
   overnight buy's beacon must come AFTER the flyover, not under it.
9. **WayMow (cart row tier 4)**: the carts head for the thick patches and split the range, the roof sensor spins;
   stand in front of one: it stops ("waits politely"), a tap of X gets you in, a hold switches lap / harvest.
10. **County spray marks**: the ring and arrow on what needs spraying; the count falls as you clean.
11. **Stadium, GERALD**: he hoses what the marks show in the yard, cranks when the hopper fills, says "Excuse me" and
    walks round you; WayMow carts stop for him.
12. **Orbital**: the vacuum only runs with the collection slot out; Gary's star; the space rock.
13. **The Last Bucket, 2+ players**: the range lifts away, one giant per Rat falls with a thud and a shake. Pick one up
    and press Y: it stays on collection ("Both paws on the ball."). Walk them home, hold X together, watch the
    cinematic (any button skips after a second).
14. **Throughout**: never two centre texts at once; nothing drops out of full screen; the frame rate while driving.
