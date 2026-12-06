# fb4 controls: one interact button, hand slots on the number keys (wave 4, controls lane)

## What the owner said

> "we should standardize the interraction button mapping, it seems inconsistant between picking up the pressure washer,
> filling buckets, emptying stuff in te ball return, that kinda thing. keyboard feels clunky."

> "we should have the number keys also be the selection too, like cs go. or the scroll wheel."

The owner approved the controls proposal's defaults before the lane started. The tools lane added two items: a
shallower look-down limit, and backpack owners needing two Y presses to get from empty hands to the washer.

## The map now (design/controls.md "One rule")

| | Xbox pad | Keyboard / mouse |
|---|---|---|
| **Interact**: every fixed thing (bank, fill, crank, pump, kitchen, mend, pour, the wand station, Gary chat, the bell, toys, the whistle, the Lift, Gary's chest, getting into and out of a cart) | X | E |
| **Use**: the hand slot only (pick up, spray, the knife, a grab under the pond) | RT | Click |
| **Next slot** (only slots you own) | Y | Q, 1 / 2 / 3, mouse wheel |
| **Call**, holds only (the clock-out vote, "Drones, here!") | LB | F |
| **Back out** of a latched mode (the crank) | B | Esc (Esc closes the mode before it pauses) |

Tap does a quick thing or opens a mode; hold keeps doing it (fill, chat, haul, the huddle, the WayMow switch). The crank
latches on both devices: tap to grab it, tap again (or B / Esc, or walk off) to let go.

## What I built

1. **One shared pick (3ed4464, no behaviour change).** `actpick.js` holds two ordered lists, `USE` and `INTERACT`, and
   `pickFirst`. `main.js` has one `ACTS` table: each entry has `can`, `say` (the prompt) and `press`. The HUD prompt and
   the button press walk the same list, so the prompt always names what the press will do.
2. **The remap (2e53a0c).**
   - `INTERACT`: leave, unlatch, view, chest, send, mend, chat, whistle, huddle, pour, garage, can, kitchen, crank,
     fill, haul, tube, fieldret, deposit, station, board. `USE`: view, dive, spray, swing, slash, pickup.
   - Slots: `hand.js` `handSlots({pack, knife})`: collection always, the washer with the backpack, empty hands with the
     knife. `nextHand` skips a slot you don't own, `slotKey(n)` maps 1 / 2 / 3, and the server checks the same rule
     (`crew.mjs` `pickHand` / `cycleHand`). A backpack owner now goes collection -> washer in one press.
   - Before the backpack, the wand station is Interact (E / X takes the hosed wand and puts it back).
   - Keyboard: E is Interact (press and release), F is Call, 1 / 2 / 3 pick a slot, the wheel steps it (throttled to
     one step per 140 ms; it works without pointer lock).
   - Pitch floor -1.4 -> -1.05 in all three look paths (mouse, pad, arrows). Shots: `fb4-controls-feet.jpg` and
     `fb4-controls-feet-glance.jpg`.
   - A one-time toast for existing saves ("New controls: E works things, Click uses hands."), shown once per browser
     on day 2+ or venue 1+, when the centre is quiet.
   - The Controls screen gains the one rule at the top of every page, plus the 1 / 2 / 3 and wheel rows.
3. **Gary's chest on Interact (565f517).** The chest lane's skill check landed mid-lane. A grab next to the chest could
   still reach the old chest branch, so RT opened it too. That branch is gone, and the swim prompt at the chest says
   "E  Open the chest". `croll` and `cskip` inside the overlay are unchanged. New flow `chest`.
4. **The button-name lint (6d7c34e).** `scripts/buttonlint.mjs` + `test/buttonlint.test.mjs`: no string in `web/js`
   may hold a pad glyph or name RT / LT / LB / RB / Click / Space / Esc / D-pad / L-click, except `bindings.js` and the
   three files that draw raw pad state. It found 30 strings. All now go through `bindings.js` (new helpers `beatKeys`,
   `cctvHelp` and a `KEY` table for the kitchen's raw keys). Gary's chat line carries an `{interact}` slot instead of
   a glyph that `main.js` swapped at run time.
5. **Keyboard polish.** Esc closes the open mode before it pauses; number keys and the wheel; the E latch. The CCTV
   help now says "C or Esc leave" (Esc always left it; the help didn't say so).
6. **Pad-only RT pickup.** Verified gone: `padBindings` has no `wandA`, and the pick-up runs through the same `USE` list
   on both devices.

## Judgement calls

- **The venue view comes first in both lists.** A venue's own thing (the Lift, the bell, a toy) beats the generic ones
  where they overlap.
- **Mend comes before chat, pour and the rest.** A broken machine is the most urgent thing at a station.
- **The Last Bucket huddle needs `!me.one`.** Whoever carries Ball No. 1 drops it with Interact; they don't join the
  huddle by accident.
- **The wand station comes before boarding a cart.** The station sits beside the cart bay, and a player with a wand in
  view wants the wand.
- **E does nothing inside the garage card.** Space / Enter drive it, as before, so the E that opens the pump can't
  also press a button inside it.
- **The remap toast is per browser,** for day 2+ or venue 1+ only. A brand-new save learns the new map from the start.
- **The wheel works without pointer lock.** A slot change is harmless, and the wheel is how many players reach for it.
- **The treasure grab stays on Use.** It is in your hands (and the floatgrab flow proves a click takes it). Only
  the chest moved.
- **`toggleWand` keeps the old `t:'wand'` packet working** as the station toggle before the backpack and as the cycle
  after it, so an older client can't get stuck.
- **The cabin and WayMow copy say "Interact"** rather than naming a key in shop text.
- **orbit.js still clamps pitch at -1.4 in the EVA.** That is the orbit lane's file and its own camera; I left it alone.
- **The pad sprint tip is now "L-click: press the left stick to sprint."** It drops "Costs stamina" to stay at 8 words
  with the button name from `bindings.js`.

## Owner questions

1. Should the right mouse button be a second Interact? It is free today, and it would keep a mouse hand on the mouse.
2. The treasure under the pond stays on Use (RT / click). Should it move to Interact like the chest?

## Checks

- `node --test test/`: 1724 pass, 0 fail. `freeidents` clean. Preflight clean on every push.
- Headless Edge flows (`node scripts/flows.mjs --only ...`), keyboard and fake pad:
  - hands, handspack, padknife, gas, boss, float, floatgrab, chest, promote, crew, shop, dent, turbo: pass.
  - Two flaky checks that also depend on timing under load, not on input: `shop` "mostly each on a spot of their own"
    (passed on origin/main in the same session, and fails on a fast two-Rat fix with few samples) and `bossknife`
    "mid-fight the knife whiffs" (MOW-E's knock can floor A before the swing). Re-runs pass.
- Flows and tests updated because they encoded the old buttons (named in each commit): bindings, washer, economy,
  landmarks, words, range11, notes, pad, settings, garyvisit; flows gas, dent, turbo, shop, padknife, hands,
  handspack, crew, boss.

## Perf

`node scripts/xbox-stress.mjs` (CPU 6x, Xbox UA), p50 / p95 frame ms, 0 errors in every run. The lane touches input
and the 10 Hz prompt, so I measured the scenarios that press buttons every frame (boots sprays through `pressAct` 20
times a second) or drive.

| scenario | before the lane (3ed4464^) | main just before the remap (b1d83f2) | after (e9a6d80) |
|---|---|---|---|
| boots | 29 / 39.4 | 29.1 / 39.1 | 29.8 / 48.4, 29 / 49.6 |
| cart-muni | 39 / 70.7 | | 39.2 / 67.5 |
| washer | 48.5 / 78.3 | 57.6 / 117.6 | 49.8 / 88.5 |

The boots p95 gap looked real, so I profiled boots back to back, 30 s each, b1d83f2 against e9a6d80: **28.5 / 47.6
against 28.4 / 47.6**, with the same draw calls and the same top-30 self time (three.js, `money`, `bvLine`; no
input or prompt function in it). The gap was the machine drifting between runs, not the lane. Washer swings by
±20 ms p95 run to run on this machine either way.

## Commits

- 3ed4464 the shared pick (no behaviour change)
- 2e53a0c the remap
- 565f517 Gary's chest on Interact, the chest flow
- 6d7c34e the button-name lint and the 30 strings
- e9a6d80 the CCTV help names Esc
- this log
