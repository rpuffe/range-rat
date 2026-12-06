# Wave 4: report lane (goals by the shop, spending per Rat, leader badges, the end of day one beat at a time)

## What the owner said

> "we should have the goals to the side of the buy menu. we should track who has. spent the most and how many upgrades
> everyone bought. we should point those things out at the end of day screen, and call out everyone. the end of day
> thing is a little cluttered, so maybe we show each thing individually"

Mid-wave (through the coordinator): "we need a good like bonus or an icon near the name of the person who is doing the
most of some type of activity. like kitchen, ball picker, spender, washer, that kinda thing". The owner then answered
the open question: the bonus is **cosmetic only** (a glow or a crown), no gameplay buff.

## 1. Goals beside the shop

- `shoprules.js shopLayout` puts the venue's goal card in a read-only panel (`aside.shop-goals`, no buttons, so the
  pad's focus walk never lands on it) to the right of the grid. It takes `SIDE.EM` 14 em + 0.8 em gap. The grid is
  measured with the panel's width taken off (`shopGrid({ side })`).
- **720p at normal text: the grid keeps 3 columns** beside the panel (checked in headless Edge: panel 190 px wide,
  right edge 1198 of 1280, bottom 668 of 720, no overflow, 0 focusable elements in it).
- Judgement call: when the grid would drop under 2 columns with the panel (720p at 150% text), the panel stays hidden
  and the shop keeps the whole width. The pause menu's Goals panel still shows the card there.
- "Pick out the goals an upgrade would help with": only the goals a purchase really ticks (the card's `buy` goals:
  the washer, the gutters, the second cart, the drones, the tether winch). Those rows say "✦ in the shop", and focusing
  that tile lights the goal (one class swap per focus change). The tiles already wore ✦ GOAL. I didn't claim softer
  links (a kitchen upgrade "helps" the FED goal) because they aren't strictly true.
- Its own render path: `shopView.goals()` rewrites the panel only when the rows change; a ticking count never rebuilds
  the tiles. Endless has no card, so no panel.

## 2. Spending per Rat (server)

- `spendrules.js`: one tally per Rat **name** (like `careerByName`, so a rejoin keeps it), `{ day, d: {cash, n},
  run: {cash, n} }`. `crew.buy` and `crew.buyPoach` credit the Rat who pressed buy. Kept in the save as
  `spendByName`; an old save has none, so everyone reads zeros (`cleanTallies` also drops junk).
- Judgement call: "today" is the **shop's day** (`shopDay`): a buy at the report counts for tomorrow. So the end of
  day N calls out what was bought the night before plus during day N, and the report you are buying at is not
  half-counted.
- The poach (endless) counts as a purchase: it is money a Rat chose to spend.

## 3. Leader badges (the mid-wave ask)

- `badgerules.js` has ten categories, each with a minimum so nobody leads with 1 ball:

  | Badge | Icon | Stat | Minimum |
  |---|---|---|---|
  | Big Spender | 💰 | money spent today | $1 |
  | Kitchen Boss | 🌭 | portions cooked | 3 |
  | Washer Ace | 💦 | hose sprays landed and fixtures cleaned | 5 |
  | Crank Champ | 🔧 | balls cranked clean | 10 |
  | Cart Hauler | 🚜 | balls scooped while driving (new `p.shift.carted`) | 20 |
  | Ball Picker | ⛳ | balls picked on foot | 20 |
  | Cart Sniper | 🎯 | cart pings | 3 |
  | Pond Diver | 🌊 | dives for balls | 3 |
  | Bucket Brigade | 🧺 | buckets filled | 3 |
  | Rat Flattener | 💥 | knockdowns dealt | 2 |

  The icons stick to emoji from Unicode 11 or older, so the Xbox's Segoe UI Emoji has them all.
- Rules: the server picks the leaders every 2 s (`LEADER_SECS`) during the shift from `p.shift` (reset every morning:
  per day) plus today's spending. The holder keeps a badge on a tie, and a challenger must pass them. A tie at the
  top with no holder there gives the badge to nobody yet. At the report the badges freeze as the bell rang.
- Solo: the same rules, so every badge is yours, but only for the jobs you are actually doing (each has a minimum).
- Where it shows:
  - in the crew list (`#roster`), by the name, with a gold glow;
  - over a crewmate's head: one shared atlas canvas texture, one SpriteMaterial per badge over it, and a row of 4
    sprites per mate made once (`badgeview.js`). `set()` only touches them when that Rat's badges change.
  - The roster is rewritten only when a badge changes hands (it was already keyed).
- When a badge changes hands to someone, the server sends one `badge` event and each client writes one feed note
  ("Sam took 💰 Big Spender"). There is no centre text. Losing a badge to nobody (every morning) is silent.
- The "bonus" is cosmetic, as the owner answered: a gold glow behind the icon. No gameplay effect.
- They feed the callouts: a Rat who isn't the spender or the most-upgrades Rat gets their first badge as their
  callout ("KITCHEN BOSS · 42 portions cooked").

## 4. The end of day, one beat at a time

- `beatrules.js callouts` (server, at the bell, into `report.callouts`) gives every Rat exactly one callout, in this
  order:
  1. BIG SPENDER ("$4.2M on 3 upgrades");
  2. MOST UPGRADES (when that is someone else);
  3. everyone else: their first leader badge, else the ledger's award with its number ("212 balls banked"), else
     SHOWED UP.

  Solo gets one personal line: "YOU BOUGHT 2 UPGRADES · $5,000 today · 7 upgrades this run", or their badge or award.
  It never says "beat yourself".
- `daybeats.js` plays `beatPlan` over the report: the result (the day's +$, balls banked, the bank, the daily target
  stamp), the goal card (when there is one), then one beat per Rat. Each beat auto-advances: 3.2 s, 3.2 s, and up to
  2.6 s per Rat. The whole run is capped at **16 s**, under the report's 20 s Ready countdown, at every crew size from
  1 to 6 (tested). A 3-crew run is 14.2 s (measured 14.5 s in Edge); 4 or more Rats share the 16 s cap.
- Controls: A / Space / Enter / a click shows the next beat now on that client; B / Esc goes straight to the report
  (the summary). It is client-only: the server and the crew's Ready countdown never wait for it.
- One centre text: the card asks `centre.js` for a held priority-0 claim, so it waits behind a story card and nothing
  else draws over it. `daybeats` is in `CENTRE.ZONE`, so `__centre` counts it. Measured: 0 overlaps through every beat.
- Ready: the beats count as a card for `readygate.js`, so the A / Space that skipped the last beat never readies
  (1.5 s grace, then a fresh press). When the beats end, focus goes to the report's primary (Sign when the card is
  done, else Ready). The run lane's Sign → Ready focus move and the arrow keys are untouched.
- Rejoin: the beats play once per tab per day (sessionStorage). A reload or rejoin mid-sequence goes straight to the
  report. The ending's report has its own end card, so no beats there, and `smoke.mjs`'s end-card rejoin is untouched.
- Less clutter on the summary: the report's "The ledger" sheet (three rows of "Present — Corporate" on most nights) is
  now "Tonight's callouts": one line per Rat with their callout. Old reports without callouts keep the ledger.
- Perf: the DOM is written once per beat (a 100 ms timer checks the clock), with no per-frame work and no layout reads.
- `cdpkit.mjs`: `STATE.beats`, and `reportNext` presses Esc while the beats are up, so `sweep` and `flows` still play
  the report like a keyboard player.

## Checks

- `node --test test/`: 1610 pass, 0 fail after the last rebase. `server.test.mjs` "a crew: create, join, stream,
  shift, pick up, report" timed out in two earlier runs while other lanes loaded the machine, on origin/main too
  (checked in a clean worktree), so it is flaky under load rather than caused by this lane.
- `make preflight` clean.
- New: `test/report4.test.mjs` (12 tests) and `test/shopgoals.test.mjs` (2: the 720p layout, the panel rows) covering the tallies, the badges (minimums, ties, solo, news), the
  callouts (crew and solo), the beat budget at 1–6 Rats, skipping, and the server (buyer credit, save and old save,
  the leader timer, events, the bell's callouts).
- Headless Edge (3 seats on `muni3` via the RR_DEV crew API; Rob bought 2, Sam 1, Kim none):
  - the 💰 badge showed in Kim's roster and over a mate's head, and the feed said "Sam took 💰 Big Spender";
  - the shop's goals panel fit at 720p;
  - the callouts were BIG SPENDER Sam $1,800, MOST UPGRADES Rob 2 upgrades, and SHOWED UP Kim;
  - all 5 beats auto-advanced with 0 centre overlaps, then focus landed on Ready;
  - a seat reloaded mid-beats came back to the report;
  - all three readied with `reportNext` and the morning started;
  - there were no page or server errors.
- Solo (`tiered1-1p`): focusing the gutters tile lit "Buy the ball-return gutters"; the night's callout was "YOU
  BOUGHT 1 UPGRADE"; Space skipped the result beat.
- Shots: `design/shots/fb4-report-shop-goals.jpg`, `-shop-goal-lit.jpg`, `-beat1..5.jpg`, `-summary.jpg`,
  `-solo-rat.jpg`.

## Perf (Xbox profile: `node scripts/xbox-stress.mjs --scenarios club4p,cart-club --secs 40`, CPU 6x)

| run | club4p p50 / p95 | cart-club p50 / p95 | errors |
|---|---|---|---|
| origin/main (before) | 88.8 / 180.1 | 40.2 / 149.8 | 0 |
| this lane, run 1 | 67.8 / 140.2 | 69.7 / 130.3 | 0 |
| this lane, run 2 | 100.2 / 274 | 20.2 / 287.7 | 0 |

The machine was shared with several other lanes' servers and browsers, so these numbers swing 2–3x run to run, far
above the table's baselines in both trees. They show no errors, and nothing that tracks the change. What the code
adds:

- **Per frame**: one boolean copy per mate (the badge row follows the name tag's hush visibility).
- **Per snapshot**: one `badgesOf` per mate. The sprites are touched only when that Rat's badges change.
- **The roster**: rewritten only when a badge changes hands (it was already keyed).
- **The server**: one leader pass every 2 s.
- **Textures**: one atlas canvas, with up to 10 texture windows over it (`tex/min` 7.4 in club4p is those
  first-time inits, capped at 10).
- **The beats and the goals panel**: they write the DOM only on a beat change or a goal-row change.

## Open for the owner

- The badges' bonus is cosmetic (a glow), as answered. A **crown** for whoever holds the most badges is an easy next
  step if the glow reads too quietly on the TV.
- Kim's "SHOWED UP · Corporate noticed" is the line for a Rat who did nothing that counts. Recommend keeping it: it's
  the game's tone, and it still calls everyone out.
