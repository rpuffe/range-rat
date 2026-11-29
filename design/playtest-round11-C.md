# Playtest round 11, reviewer C: two friends and the stress test (2P)

Build `1a4f6be` (loop 11 on the round 10 hotfix). Played 2026-11-28/29, about 2 h 40 min of wall time.

**Verdict: Overall 7.0 (first hour 6.8 · middle 7.2 · late game 7.0). My run does NOT meet the §4.3 ship bar.** It is
0.2 up on round 10 (6.8), and round 10's only High game bug (the ending-rejoin softlock) is fixed.

| §4.3 item | My run | |
|---|---|---|
| 1. Overall ≥ 7.0, no metric < 6.5 | 7.0 whole game. But **first-hour Pacing 6.0 and Decision density 6.0**, and **Polish 6.0** (whole game and late game) | ✗ |
| 2. No Critical / High | No game High left. The ending rejoin is **fixed** at 1P and 2P. Perf ×6 is still a High against ship-bar item 5 (#1) | ✗ (perf only) |
| 3. `__centre.overlaps` = 0 | Text on text: 0 in the first hour and the late game. **The middle still has 5 Gary-bubble overlaps on seat 2** (#2). Raw counter: 0–3 pay-float overlaps a seat a moment (#3) | ✗ |
| 4. Every crew size reaches the ending | 2P reaches it on 3 seeds (5, 13, 29) at 2:15–2:22 of shift time. I banked the Last Bucket in the client 4 times | ✓ |
| 5. Perf: p95 ≤ 20 ms with the CPU ×6 | Fails at all six points: 67–150 ms (§3) | ✗ |

**What I can speak to:**
- 2P pacing and calls from Muni day 1 to endless day 5;
- the late game and endless;
- Site 13's week and the poach (headless);
- quit and rejoin at the six moments, in the browser and headless;
- save → restore;
- perf;
- whether a 2P crew buys the fireworks at the Stadium and the inspector at the County.

**What I can't:**
- **No real pad, no human hands.** As in round 10, the browser seats were scripted pickers. Each ran a small in-page autoplayer (nearest ball, Ⓐ pickup, walk to the return, Ball No. 1 first), driven through my `navigator.getGamepads` pad shim. Ⓐ on both seats readied the lobby and the report on Muni days 1–2, and clocked the crew in from the end card. So Fun, Co-op and Decision density are partly judgement over the bot numbers.
- **Not seen in the browser:** a Tournament flight that was still live when a seat rejoined (it ran out during the perf pass; covered headless), and Gary's middle lines ("I raked this pond once", "I was a Range Rat", the Lift, the star). The pickers never answered the Stretch, so I never saw GRAND SLAM.
- **Chain 1's perf numbers are discarded.** My moment script left windows open between runs, and with the other two reviewers' Edges the frame rate fell to 20–34 fps. I re-ran every perf point with clean windows (59 fps lobby); §3 has only those numbers. The visuals from chain 1's mid-bank run were under 20 fps, so they're **unverified**; the end card itself was re-checked at 59 fps.

**How I played:**
- **Headless:** `ladder14.mjs chain 2 <seed>` on seeds 5, 13 and 29, with `BUY=1 TOURNEY=1 WHISTLE=aim POACH=1 EVENTS=1`. Muni day 1 → endless day 5. Plus `pt11c-restore.mjs`, the quit and save → restore check at five moments.
- **Client:**
  - My own server on :8761 (RR_DEV=1), and a headful Edge on CDP :9761 with its own profile.
  - Seat 2 opened on `127.0.0.1:8761`, so it gets its own renderer process and seat 1's ×6 throttle measures seat 1 alone. Round 10 used a second Edge for this.
  - A new crew from `POST /api/crew` with hints cleared played Muni days 1–2. The other moments started from the presets.
- **Scripts:**
  - `scripts/bots/pt11c-endrejoin.mjs`: the round 10 #1 repro, now 1P or 2P, with an `early` option that reloads inside the Ready hold.
  - `pt11c-moment.mjs`, `pt11c-muni.mjs` and `pt11c-restore.mjs`.
  - `pt11c-lib.mjs`, copied from pt10c, on :8761 / :9761.

---

## 1. Scores

| Metric | Whole | First hour | Middle | Late → endless | Why (whole game) | R10 |
|---|---|---|---|---|---|---|
| Fun | 7.0 | 6.5 | 7.5 | 7.0 | The boss, Happy Hour, the crash and the bank all land. Muni day 1 and mid-Stadium "crowd is bored" stretches stay flat. | 7.0 |
| Clarity | 7.5 | 7.5 | 7.5 | 7.5 | A rejoin now names the event ("MOW-E's loose!", "Happy Hour's on!") and a rejoin at the ending gets its card and button back. | 7.0 |
| Text load | 7.5 | 7.5 | 7.0 | 8.0 | One centre text at a time almost everywhere. Gary's bubble still sits over toasts on seat 2 at the Club (#2). | 7.5 |
| Pacing | 7.0 | 6.0 | 7.0 | 7.5 | 2P runs 4 / 6–7 / 4 / 2 / 2 / 2 shifts. The mini rush is in, but Muni day 1 still has 240 s with no call and day 2 has 210 s. | 7.0 |
| Co-op | 6.5 | 6.5 | 7.0 | 6.5 | The 2P bank ("hold together") and the rejoin both work. Two Rats still can't cover a 4-ball flight or a 3-section Stretch. | 6.5 |
| Meaningful features | 7.5 | 7.0 | 7.5 | 7.5 | Landmarks 3 and 4 are now bought at their own venue at 2P (3 of 3 seeds), and the Stretch lights a third section. | 7.0 |
| Look & feel | 7.5 | 7.5 | 7.5 | 7.0 | The beams, the stamps and the end card look good. The endless day 1 view has a red slab across a third of the screen (#9). | 7.5 |
| Polish | 6.0 | 7.0 | 6.5 | 6.0 | The softlock and the 1.1 s endless hitch are gone. Perf ×6 is still 4–8× over the bar, and a restore still loses the crash and duplicates cash. | 5.5 |
| One more shift | 7.0 | 7.0 | 7.5 | 7.0 | "Tomorrow: MOW-E's rematch. Grab a wand early." still hooks. In endless, Site 13 acquired a regular once a seed. | 7.0 |
| Decision density | 6.5 | 6.0 | 7.0 | 6.5 | Muni offers 0.75–0.88 calls a minute (a gold call on day 2 now). From Tiered on it's 2.7–4.5, but endless is mostly deck orders. | 6.5 |
| **Overall** | **7.0** | **6.8** | **7.2** | **7.0** | A middle that holds, a late game that no longer breaks on a reconnect, and a first hour that is still quiet. | 6.8 |

---

## 2. Findings

| # | Sev | Finding | Repro / evidence |
|---|---|---|---|
| 1 | High (ship bar 5) | **Perf with the CPU ×6 still misses p95 ≤ 20 ms everywhere: 67–150 ms.** Unthrottled it's 16.8 ms p95 (vsync) at every point, with no hitch. The bank got much better (409 → 67 ms). The Stretch and the boss are about the same as round 10. Happy Hour and the endless case are worse (72 → 150 ms, 159 → 133 ms). Graphics Low doesn't fix it. The best result is ×4 on Low, at 50–67 ms. | §3. `pt11c-moment.mjs` PERF lines. Clean windows, 59 fps in the lobby. |
| 2 | Med | **Gary's bubble still overlaps toasts on seat 2 (Club day 4, a Gary + Tournament day).** That's 5 episodes, "Mind the pond. Things sink." over "Gary's coming: clean up, then huddle.", "Under the pond…" and "Surfaced. Bank what you found.", with the toasts at opacity 0.42–1.0. Seat 1 had 0, and a rerun of the same day had 0 on both seats. Better than round 10 (≥ 9), but not 0. It may be the "except during a chat" exception from hotfix A H2, but my picker doesn't chat. | `m-tourney` seat 2 `__centre.log`. **No shot:** sampler only. |
| 3 | Med | **Pay floats still share the centre with centre text** (`payfloat … · washer`, and once `+$89.79 · 1`). That's 0–3 per seat per moment, in 9 of 13 runs, for example "Under the pond…" (1.00) + "+$72.37 · washer" (1.00), and "Ball washer: hold Click…" (1.00) + "+$89.79 · 1" (1.00). Hotfix A H1 says these hide while any centre item is up. At 2P they don't always: the washer's float stays at 1.00 under a toast or hint. Smoke treats them as warnings, but they count against ship-bar item 3. | `CENTRE seat 1/2` in `m-boss`, `m-boss2`, `m-tourney2`, `m-happy2`, `m-stretch`, `m-bank2`. |
| 4 | Med | **Save → restore still duplicates the shift's cash and loses the crash** (round 10 #4, still open; loop 11 deferred it). Mid-boss: the morning had $6.1k; the mid-shift save holds $10.2k, and the restored day is replayed from $10.2k. The Promotion Day save has `mowe.encore: true`, so the restored Promotion Day runs `tame:done` with **no MOW-E 2.0**. The bank restore replays Ball No. 1's fall. Everything restores and reaches the bell. | `pt11c-restore.mjs`. |
| 5 | Low–Med | **The first hour is still quiet at 2P.** Muni day 1: one call (wash), then 240 s with nothing, on 3 of 3 seeds. Muni day 2: the mini rush fires at T-2:30 (`pt11-C-muni2-minirush.jpg`, alone in the centre), but the longest gap is still 210 s (was 231). Club day 1: 209–247 s. In the client, Muni day 1 showed no new centre item from T30 to T188. It pays "+$16" on day 2, which reads as a taste, and that's fine. | Ladder seeds 5 / 13 / 29; `m-muni`. |
| 6 | Low–Med | **The 2P Club still takes 6–7 shifts** (seeds 5 / 13 / 29: 6 / 7 / 6). The fee is done by day 5 or 6, and Gary's seal comes 1–2 days later. Round 10 #6, still open. | Ladder. |
| 7 | Low | **Landmark 4 is bought at the County but only on its last day, and its second Inspection Hour never showed.** Fireworks: bought at the Stadium on 3 of 3 seeds (day 16–17, the Promotion Day). It was live for that day's Stretch on 2 of 3 (3 sections; seed 29 bought after the Stretch). The inspector: bought on County day 2 on 3 of 3. But the bot's County counter reads `insp 1` on both days, so the second hour at T-5:30 never ran at the County. Round 10 #7: **better**, but the inspector is still bought too late to be seen at its own venue at 2P. | `LANDMARKS bought: d16 v3 tier 3 · d18 v4 tier 4` (seeds 5, 29); the `STADIUM` / `COUNTY` lines in `late.out`. |
| 8 | Low | **No rejoin line after the crash on Promotion Day.** Seat 2 came back at T258 to "THE CROWD IS BORED" only. Seat 1 came back at T277 to nothing in the centre. The other moments all got "Joined day N, m:ss left. …". | `m-promo`. |
| 9 | Low | **Endless day 1's view at the return is a red slab** covering the left third of seat 1's screen 20 s in (the Rat is inside or behind something red by the stand). Round 10 had Gary dead centre here. **Unverified cause** (the picker had moved once). | `pt11-C-endless1-moment.jpg`. |
| 10 | Low | **"↑ Fill the bucket basket!" blinks.** It re-shows every 10–15 s while the basket is empty: 11 times in 134 s on Stadium day 1, and 6 times before the Club flight. That's a centre line flashing in and out of a quiet minute. | `m-stretch`, `m-tourney` timelines. |
| 11 | Low | **Long centre lines:** the toast "Under the pond. Grab balls before your air runs out." (10 words) and the hint "Pink souvenir balls: carry them to the crowd rail." (9). Both are the same as round 10. | `__cLog.long`. |
| 12 | Info | **Earlier venues' hints fire mid-boss and mid-Stretch** on a cleared-hints profile ("Snack shed open!", "New cart!", "Red box on the dock…"). That's round 10 #9. It's mostly an artefact of starting from a preset; a real crew sees these earlier. | timelines. |

**Softlocks and dead ends: none.**
- **The round 10 #1 softlock is fixed.** At 1P and 2P, with every seat reloaded at the end card (3 s after it, and inside the Ready hold), the card comes back with "Clock in tomorrow" focused. Ⓐ on the pad clocked the crew in to endless day 1, 29–30 s after the card.
- Every other quit and rejoin restored the same seat, in the same shift, with the moment live.

**Centre lines over 8 words:** only the two in #11.

---

## 3. Perf: `?perf` p95 with the CPU throttled ×6 (clean windows, seat 2 in its own process)

Seat 1 was fronted at 1280×800 CSS. The window is my rAF sampler over 8 s plus the overlay's 5 s.

| Point (2P) | Unthrottled p95 (worst) | ×6 Auto/High p95 (p50) | ×6 Low p95 | ×4 Low p95 | R10 ×6 High | Bar ≤ 20 |
|---|---|---|---|---|---|---|
| The Stretch with fireworks (3 sections lit) | 16.8 (20.9) | **87.1** (66.7) | 115.7 | 66.5 | 108.4 | ✗ |
| Boss phase 2 (Club day 3, hunt) | 16.8 (16.8) | **100.0** (50.0) | 116.8 | 66.7 | 72.3 | ✗ |
| A Tournament flight (Club day 4) | 16.8 (31.6) | **116.6** (66.6) | 83.4 | 66.6 | 70.4 | ✗ |
| Happy Hour (Tiered) | 16.8 (21.8) | **150.0** (116.6) | 100.1 | 50.1 | 71.8 | ✗ |
| The return with Ball No. 1 → the bank | 16.8 (16.8) | **66.7** (50.0) | 116.7 | 66.7 | 409.2 | ✗ |
| The return with the case (endless day 1) | 16.8 (16.8–22.8) | **133.4** (66.7) | 83.4 | 66.7 | 158.7 | ✗ |

Caveats on these numbers:
- Three reviewers' Edges were running on this machine, so the ×6 numbers may read high.
- They're quantised to vsync steps (16.7 / 33 / 50 / 67 ms).
- The 1.1 s endless-morning hitch (round 10 #8) **did not recur**: the worst frame was 16.8–22.8 ms at T+20.

---

## 4. Quit, rejoin and save → restore (2P)

| Moment | Live: both seats away 30 s (headless) | Browser: seat 2, then seat 1 quit and rejoin | What the rejoin says | Save → restore (headless) |
|---|---|---|---|---|
| Mid-boss (Club day 3, hunt) | ✓ The hunt runs on | ✓ | "Joined day 7, 3:19 left. MOW-E's loose!" (`pt11-C-boss-rejoin2.jpg`) **fixed** | ✓ The boss comes back. Cash duplicated (#4) |
| Mid-Tournament | ✓ | ✓ (the flight ended while away) | "Pick up balls." / "Gary's coming. Huddle!": right, since no flight was out | ✓ |
| Mid-Happy Hour | ✓ | ✓ | "Joined day 12, 3:03 left. Happy Hour's on!" **fixed** | ✓ |
| The crash day (Stadium Promotion Day) | ✓ | ✓ | No line (#8) | Restores **without the crash** (#4) |
| Mid-bank | ✓ Ball No. 1 waits | ✓ Seat 1 reloaded mid-carry, and the bank finished (under 20 fps: unverified) | — | ✓ Ball No. 1 falls again |
| **After the bank, at the end card** | — | ✓ **Fixed.** 1P, 2P, and 2P inside the hold: the card and its button come back, and Ⓐ starts endless day 1 (`pt11-C-endrejoin2p-early-after.jpg`, `pt11-C-endrejoin1p-endless1.jpg`) | — | — |

---

## 5. What everyone records

**`__centre.overlaps`** (text on text; raw count including pay floats in brackets):

| Stretch | Runs | Seat 1 | Seat 2 |
|---|---|---|---|
| First hour: Muni days 1–2 (new crew), Club day 3 boss ×2 | 3 | 0 (3) | 0 (6) |
| Middle: Club day 4 Tournament + Gary ×2, Tiered Happy Hour ×2 | 4 | 0 (4) | **5** (7), #2 |
| Late: Stadium Stretch, the crash, the bank ×2, end card ×2, endless day 1 | 7 | 0 (2) | 0 (1) |

No overlap shots: they're sampler-only.

**Longest gap with no call** (the 2P bots on seeds 5 / 13 / 29):
- Muni: day 1 **240 s** (every seed), day 2 **210 s**, day 3 120–197 s, day 4 120–174 s.
- Club: **209–247 s** (day 1), then ≤ 120 s.
- Tiered ≤ 60 s · Stadium ≤ 55 s · County ≤ 60 s · Orbital ≤ 86 s · Endless ≤ 60 s.

So the 3-minute target still fails on Muni days 1–2 and Club day 1.

**The 2P ladder** (shifts at Muni / Club / Tiered / Stadium / County / Orbital, then calls a minute offered / answered):

| Seed | Shifts | Ending | Muni | Club | Tiered | Stadium | County | Orbital | Endless |
|---|---|---|---|---|---|---|---|---|---|
| 5 | 4 / 6 / 4 / 2 / 2 / 2 | 135 shift-min (2:24) | 0.83 / 0.38 | 1.76 / 1.07 | 3.27 / 1.07 | 4.47 / 3.33 | 2.70 / 2.06 | 2.61 / 2.07 | 2.16 / 1.87 |
| 13 | 4 / 7 / 4 / 2 / 2 / 2 | 142 (2:32) | 0.88 / 0.42 | 1.49 / 0.86 | 3.06 / 0.89 | 4.11 / 2.84 | 2.84 / 2.27 | 3.07 / 2.30 | 2.58 / 2.38 |
| 29 | 4 / 6 / 4 / 2 / 2 / 2 | 135 (2:24) | 0.75 / 0.29 | 1.38 / 0.57 | 2.81 / 0.96 | 3.97 / 2.91 | 2.77 / 2.13 | 2.73 / 2.11 | 2.33 / 2.10 |

**Landmarks at 2P (loop 11 #10):**

| Seed | Bell (Club) | Tap Wall (Tiered) | Fireworks | Inspector | Star |
|---|---|---|---|---|---|
| 5 | d9 | d13 | **d16, Stadium** (Promotion Day, Stretch 1/3) | **d18, County** (last day) | d20 Orbital |
| 13 | d9 | d14 | **d17, Stadium** (Promotion Day, Stretch 0/3) | **d19, County** (last day) | d21 Orbital |
| 29 | d9 | d13 | **d16, Stadium** (after the Stretch, 0/2) | **d18, County** (last day) | d20 Orbital |

**Yes on both counts:** a 2P crew now buys the fireworks at the Stadium and the inspector at the County. Their effect at their own venue is thin, though (#7).

**Site 13's week and the poach** (endless days 1–5):
- 1–2 poaches a seed: seed 5, $13M; seed 13, $13M and $15M; seed 29, $14M and $15M.
- Acquired **once on every seed**, on endless day 4–5.
- The race isn't decided by a purchase.

**Best and dead minutes:**

| Stretch | Best minute | Dead minute |
|---|---|---|
| First hour | Club day 3: "MOW-E is loose! Block it. Hose its back!" → "MOW-E WINS" stamp → "MOW-E got away. Rematch tomorrow.", then the report's "Tomorrow: MOW-E's rematch. Grab a wand early." | Muni day 1, T30–T188: only the washer todo |
| Middle | Happy Hour: "Happy Hour! Drinks, and fetch the greens!" alone, with the pink beam (`pt11-C-happy-moment.jpg`) | Club day 4, T12–T120: "Fill the bucket basket!" blinking, waiting for the flight |
| Late | Reload at the end card → "Site 12 is yours" comes back → Ⓐ → "Gary loosens his tie. He grabs a bucket." | Stadium day 1, T75–T209: the basket todo blinking 11 times under "the crowd is bored" until the Stretch (`pt11-C-stretch-moment.jpg`) |

**"One more shift?"**
- **After the first boss: yes.** The rematch eve line is still the best hook in the game.
- **After leaving the Club: yes.** The 1987 tape ("Corporate archive: Ball Retrieval Training, 1987." → "The Rat on the tape looks like Gary.") and Happy Hour arrive together on Tiered day 1.
- **At endless day 3: a soft yes.** A poach and Site 13 keep the race alive. The shift itself is mostly deck orders.

**The heart through-line:**
- **What I saw in the client:**
  - Muni: "Every ball hit since 1958 is outstanding." and "The founder, mid-swing. The ball never landed."
  - Tiered: the 1987 tape cards.
  - The Stadium: Gary's "Saw that lap. Don't tell Regional."
  - Endless day 1: "Gary loosens his tie. He grabs a bucket.", "Dimples is retiring. He finally makes eye contact." and "The sign is repainted. Under New Management."
- That reads as one thread, from the founder's ball to Gary picking up a bucket.
- **The ending lands, and now survives a reconnect.** "Balls Outstanding: 0." is on the card after a reload (`pt11-C-endrejoin2p-early-after.jpg`).
- **Not seen in the browser:** "I raked this pond once", "I was a Range Rat", the Lift line, the star and the case.
- **Site 13 stays funny and short** ("Site 13 is already ahead of you. Somehow.", "Site 13 doubled you. Be more Site 13."). Dimples gets one card a venue and doesn't crowd Gary.

---

## 6. Round 10 → round 11: what happened to my findings

| R10 | Finding | Now |
|---|---|---|
| #1 High | Rejoin at the ending softlocks | **Fixed** (1P, 2P, and inside the hold; `pt11c-endrejoin.mjs`) |
| #2 High | Perf ×6 | **Still open.** The bank is much better (409 → 67 ms); the rest are 87–150 ms |
| #3 Med | Gary's bubble over the todo or toasts | **Better** (≥ 9 → 5, all on seat 2 in one run, 0 on the rerun), still open |
| #4 Med | Restore duplicates cash and drops the crash | **Still open** (deferred in loop 11) |
| #5 Low–Med | Rejoin says "Pick up balls" mid-event | **Fixed** for the boss and Happy Hour. The crash day shows no line (#8) |
| #6 Low–Med | 2P Club takes 6 shifts | **Still open** (6 / 7 / 6) |
| #7 Low–Med | Landmarks 3 and 4 a venue late | **Better.** Both are bought at their venue; the inspector is only bought on the County's last day and its second hour never showed |
| #8 Low | 1.1 s endless-morning hitch | **Fixed** in my runs (worst frame ≤ 22.8 ms) |
| #9 Low | Old hints mid-boss | Still there (preset artefact, #12) |
| #10 Info | The crash's loss line | Holds: "MOW-E 2.0 left. It took the bunting." stays up 4 s. The Stretch now waits for Gary (T282, after his verdict) |

---

## 7. My top 5 for the owner

1. **Set the perf bar against the real Xbox, then cut script per frame.** At ×6, Happy Hour (150 ms) and the endless case (133 ms) are the worst points. If the Xbox runs nearer ×4, today's 50–67 ms on Low is the number to cut. Profile the Tiered deck, the customers and the per-frame centre and perf samplers first.
2. **Make the floats and Gary's bubble obey the centre at 2P.** Hide an already-live washer float when a toast or hint arrives, not only floats born after it. Check why seat 2's Gary bubble ignored a toast on Club day 4. Add a 2P Club Gary day (club4-2p) to smoke's overlap gate.
3. **Saves keep the morning.** A mid-shift save should write the clock-in cash and `mowe`, so a restore replays the day without duplicating it, and a restored Promotion Day keeps MOW-E 2.0.
4. **One more call on Muni day 1 and Club day 1 at 2P.** Something small at T-2:00 on Muni day 1, like the day 2 gold ball. Also stop "Fill the bucket basket!" re-showing every 10 s: show it once, then let the Board chip carry it.
5. **Let the inspector reach its own County.** At 2P it is bought only on the last County day, after T-5:30. Price it at about $6M, or let the bot and the crew see it on County day 1's overnight shop. Also give the crash-day rejoin its "Joined day N… MOW-E 2.0's loose!" line.
