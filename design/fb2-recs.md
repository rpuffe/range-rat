# fb2 recs: the owner's "do the best recommendation for each"

Owner: "Go for it. Do the best recommendation for each." One section per item: what changed, the evidence, the commit.
Shots are headless Edge (SwiftShader) at 1280x720 and 1920x1080, graphics High (at Low, headless captures tile the
canvas; that is a capture artifact, not a game bug, and the report shots at Low are fine).

## 1. The bottom prompt under centre text

**Changed.** The prompt ("Hold Click: wash the Gary statue", "RT  Pick up") used to hide while any centre item showed
(round 7 #3), so the morning memo or a toast hid the wash prompt at 4 of 7 venues. `web/js/promptgate.js` decides:
`hide` for a full centre card or modal (priority 0: story, note, epilogue, end; any `CARD` or `STAMP`, such as the bell's stamp
or MOW-E CLEAN); `check` for a memo, PA card, ALERT, toast or tip, where the prompt stays up unless that item's box meets the
prompt's band (2.2 lines tall, 0.4 em of air); `show` for nothing up or the checklist (it sits top left). main.js measures
once per item, per text change and per resize, inside the prompt's existing 10 Hz tick, so there is no per-frame DOM
read or write.

**Evidence.** test/promptgate.test.mjs (the gate, the say queue, the 720p/1080p layout boxes, main.js no longer hides on
`sayer.busy()`). In the browser, the morning memo is up and the prompt shows under it: at 720p the memo spans y 101-231 and
the prompt starts at y 418; at 1080p the memo spans 151-338 and the prompt 626-658.
Shots: `design/shots/fb2-recs-prompt-memo-720p.jpg`, `design/shots/fb2-recs-prompt-memo-1080p.jpg`; the knife-hint shot
(item 7) shows the prompt under the Club's morning memo too.

**Commit.** eedb9dc

## 2. Gas: a full tank lasts about half a shift of normal driving

**Changed.** `GARAGE.BURN_SHIFT` 1.0 -> 0.33: a full tank is a third of a shift of non-stop driving, so about half a shift
at normal duty. `MORNING_MIN` stays 0.6, because a cart starts the day at least 60 % full, which is about a fifth of a shift of
steady driving before the first fill. The shop line now reads "A tank lasts about half a day. Fill up at the repair shed; a
dry cart stops until someone brings a gas can." test/garage.test.mjs was rewritten for the new tank.

**Evidence.** A real `Crew` at the Club (a scratch sim, not committed), one cart, a seeded driver:

| driver | runs dry |
|---|---|
| steady (100 % of the time driving) | at about 35 % of the shift |
| busy (55 % duty) | once a shift, at 0.45-0.65 of it (pinned in test/garage.test.mjs) |
| very busy (75 % duty) | twice |
| light (40 % duty) | once, late |
| fills at the low-gas line | never |

**Commit.** fc3561a

## 3. Kept as built

The mattress ($5,000), the suit ($25,000), the cave chest payout, the washable tips, and golfers 2 m further in. No code
changed.

## 4. The washer and the knife

**No behaviour change needed.** The knife already exists only with the backpack. The server refuses the swing, the hand
item gives no speed, the blade is not drawn, a mate's blade needs the pack, and every knife hint is gated on `me.pack`.
Knife hits on teammates stay. The idle-crew MOW-E wait of about 2 minutes stays. This is now pinned so it can't regress.

**Evidence.** test/recs.test.mjs "recs #4" (a Club day 2 crew without the pack: `knifeSwing` false, no knockdown,
`knifeOut` false, speed x1; source checks on the four client gates).

**Commit.** 6e92970

## 5. KITCHEN everywhere a player reads it

**Changed.** The snack shed and the kitchen are one building, and the player now reads KITCHEN everywhere. The changes:
- the eave board is painted KITCHEN;
- the shop row is "Kitchen", with the tiers "Boarded up" and "Kitchen" ("Reopens the kitchen. Fries raise what every ball
  pays.");
- the tip reads "Kitchen open!";
- the prompt reads "The kitchen is boarded up".

Code ids (`shed`, `shed.sign`) are unchanged. The hut's own sign (`shed.sign`) now shows only at the Muni (`to: 0`). From
the Club on, the eave's KITCHEN board covers it, so the hut has one board at every venue. I missed the food test's shop
line in the first commit, so it has its own follow-up commit.

**Evidence.** test/recs.test.mjs "recs #5": no "snack shed" in any string literal in web/js, server or index.html; the shop
row; exactly one hut board at each of venues 0-6. test/food.test.mjs reads the new shop line.

**Commits.** ea652f0, ed713f5 (food test)

## 6. Deleting the dormant MOW-E code

**Changed.** I grepped every identifier first. Afterwards, a scope-aware undefined-identifier check plus a named-import
cross-check ran over all 372 files in web/, server/, scripts/ and test/ (acorn via `node --expose-internals`, as in the
fb2-sweep "Final pass"). It finds nothing new: its 33 findings are the page globals bot scripts set (`rr`, `__stick`,
`__tap`, `__pixAt`, `__pixR`) and a `createServer` in two old bots, all already there on origin/main. That check is how I
found that the tame pass still called the deleted `pickLane`.

Removed:
- the loss path: `moweLose`, `lostLine`, the red lost stamp and `slamT`, the 'fled' phase (server dispatch, client
  branch, the fled door), `rematchNext`, the `lost` field of the save;
- the dormant BOSS_LINES: `lost`, `lostLater`, `crashLeft`, `huntSolo`, `rematchEve`;
- `BOSS.ON` and the whole old daily lane pass: `mowerDue`, `newMower`, `stepMower`, `pickLane`, `stepMoweLegacy`,
  `scoreBoard`, `promoNear`, `STANDS_EXIT`, the lane decal and cones;
- the "MOW-E mows [lane] in 12 s" toast;
- the PA `mower` line;
- `scripts/bots/boss.mjs` (nothing imported or ran it; the comment in `pt7a-boss.mjs` that pointed at it now names itself).

`cleanMowe` now returns `{ tame, encore, pack?, beat?, memo? }`; an old save with `lost >= 2` still counts as tamed.

Kept:
- the tame pass's fallback lane (`MOWER.LANES`, the old six lanes, richest first, ties to the first, the same as the old
  `pickLane(balls, () => 0)`), so the seam goldens are unchanged;
- the tourney's `rematchFlight` (a Tournament-day rule, not loss-only).

**Tests updated** (also listed in the commit):
- boss.test: the loss tests and lines are removed, and it asserts there is no `moweLose` and no `lost` field;
- mower.test: cut down to the menu and Gary tests;
- cart.test: the legacy honk test is removed;
- feel.test: uses `bossDay`;
- words.test: asserts the removed lines are undefined;
- washer.test: the clean save has no `lost`;
- seam.test: comments only.

**Left alone (judgement):**
- bots pt7a, moweobs, pt10a/pt11a-seats and pt10a-loseonce still mention 'fled' as strings. That is harmless.
- `pt7a-boss.mjs` reads `MW.behind`, `MW.coolLeft` and `MW.inRing`, which origin/main already doesn't export. It was a stale
  bot before this pass, and I did not fix it.

**Commit.** f190875

## 7. Small UX fixes

**Changed.**
- *"Y washer" with the knife out:*
  - The condition is the backpack, the knife in hand (not the washer), within 6 m of a dirty washable (`WEIRD_KNIFE_NEAR`),
    and no ball in reach.
  - The prompt reads "Ⓨ washer · wash the vending machine" ("Q washer" on the keyboard).
  - The views registry's `prompt(btn, ibtn, hbtn)` takes the hand button; main.js passes it only in that case.
- *No "Hold RT to spray" while spraying:* a blank line comes before every spray line while `spraying || rtSpray`.
- *DENTED is a warning:*
  - The garage's job line is amber (`--accent` #ffb347; design/ui-style.md has no separate warning colour) for DENTED or a
    tank that is only partly full.
  - It is red for BEAT UP or a tank under `GARAGE.LOW` (garagerules.js `jobTone`). It used to be green for every job.
- *Report rows:*
  - "Unwashed at the bell  37 · missed $1,284.50" (it was "Unwashed at the bell: 37 (missed washer bonus $1,284.50)").
  - The quota bonus reads " · +$4.24".
  - A row is `flex-wrap: wrap` and its value is `margin-left: auto`, so a long row drops its whole value to the next line,
    right-aligned, instead of breaking mid-phrase.

**Evidence.**
- test/recs.test.mjs "recs #7".
- Shots:
  - `design/shots/fb2-recs-knife-hint-720p.jpg`: the Club with the backpack; the prompt "Q washer · wash the vending
    machine" under the morning memo.
  - `design/shots/fb2-recs-garage-dented-720p.jpg`: a 62 % tank and DENTED, both amber.
  - `design/shots/fb2-recs-report-720p.jpg` and `design/shots/fb2-recs-report-1080p.jpg`: a real end-of-shift report.
    The row "Unwashed at the bell 37 · missed $1,284.50" was added in the page to show the long case. The real report
    had "1 · missed $28.28". The quota row "DAILY TARGET MISSED: nothing was banked / Clean 83% · needed 50%" wraps as a
    whole value.

**Commit.** 26c9928

## 8. Perf: the people.js geometry cache

**Changed.** Every new customer look (its colours and build) used to add part geometry to a module cache that never shrank.
Now:
- Each entry counts the live people wearing it. `crowd.js` calls `releasePerson` when it drops a person or downgrades its
  rank, and that also disposes the person's boot material.
- Once the cache passes `GEO_CACHE.CAP` (256), entries nobody wears are disposed, oldest first.
- Entries made outside a person build are pinned.
- A live person's geometry is never disposed.
- `window.rr.geoCacheStats()` (debug only) reports the cache.

**Evidence.** test/peoplecache.test.mjs: 600 new looks stay under the cap, nothing a live person wears is disposed, and two
people in one look share their parts. `node scripts/xbox-stress.mjs --scenarios cart-club --secs 300 --leaks`, against origin/main (f3ed895) in the same run:

| 300 s cart-club | origin/main | recs |
|---|---|---|
| renderer geometries | 431 -> 572 (+141) | 432 -> 550 (+118) |
| geo/min (gate 25) | 28.1 (over) | 23.6 |
| top people.js "leak" sites | x19, x19, x17 | x14, x13, x13 |
| p50 / p95 ms | 58.3 / 91.6 | 50.1 / 91.6 |
| heap/min, errors | 0.39 MB, 0 | 0.39 MB, 0 |
| drive | 4 laps, stuck 0 | 4 laps, stuck 0 |

What still grows is the cache filling towards its cap (up to 256 unworn looks are kept, by design) and `buildCart`
geometry (x13-14 on both). The first recs run spent most of its 300 s stuck (2 laps, stuck 53): the new tank ran the bot's
cart dry. Its dev crew now has free gas (`/api/dev/crew` `freeGas: true`, RR_DEV only; commit 42bfd81), and the table is the
re-run.

**Commit.** d739df3

## Done criteria

- `node --test test/`: 1537 pass, 0 fail (origin/main had 1542; the deleted legacy and loss tests outnumber the new ones).
- `node scripts/smoke.mjs` (headful): SMOKE OK, 22 passed, 0 failed.
- `node scripts/xbox-stress.mjs --secs 45`, p50 / p95 frame ms against origin/main before this pass (CDP throttle 6):

| scenario | origin/main p50 / p95 | recs p50 / p95 | errors |
|---|---|---|---|
| cart-muni | 41.1 / 70 | 41.7 / 75 | 0 |
| cart-club | 48 / 82.2 | 50 / 83.3 | 0 |
| club4p | 55.5 / 87.2 | 50.1 / 91.6 | 0 |
| endless | 59.5 / 97.7 | 58.3 / 91.7 | 0 |
| mowe | 55.9 / 95.8 | 58.4 / 100 | 0 |
| washer | 50.1 / 91.7 | 50 / 83.4 | 0 |
| washables | 49.6 / 73.8 | 49.9 / 75 | 0 |
| boots | 30.8 / 55.7 | 33.2 / 50 | 0 |

The worst single change is about +8 % (boots p50, cart-muni p95); several scenarios are faster. These numbers come in
16.7 ms frame steps at throttle 6, so this is within run-to-run noise and inside the 10 % budget.

- `make preflight`: clean.

## Judgement calls

- #1: only priority 0, `CARD` and `STAMP` hide the prompt. The memo, PA card, alerts, toasts and tips are measured, not hidden
  outright. The checklist never hides it.
- #2: BURN_SHIFT 0.33 (the owner's "about half a shift of normal driving" at about 55 % duty); MORNING_MIN kept at 0.6.
- #5: the hut's own sign is hidden from the Club on, rather than repainted, so there is one board per venue.
- #6: I kept the tame fallback lane (unchanged goldens) and the tourney rematch flight. I left the stale `pt7a-boss.mjs`
  and the 'fled' strings in old bots alone.
- #7: amber is `--accent`, because there is no warning variable. The knife hint radius is 6 m (the wash prompt's is 12 m),
  so it doesn't fire across the deck.
- #7: the report shot adds one long row in the page, because a seeded crew rarely ends with a full hopper.
- #8: the cap is 256 entries, about 14 full figures of distinct looks plus the staff. Entries built outside a person build
  are pinned rather than counted.
- #2 / #8: the stress bot's dev crew burns no gas (`freeGas`, RR_DEV only), rather than teaching the bot to refuel, so the
  cart scenarios keep measuring driving.
- The food test fix (ed713f5) is its own commit, not folded into the KITCHEN commit, so history is not rewritten.
