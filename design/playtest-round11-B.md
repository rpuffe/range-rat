# Playtest round 11, reviewer B: the solo night (1P)

**Verdict: Overall 6.8 (first hour 6.8 · middle 6.8 · late 6.7). My run does not meet the §4.3 bar.** Three things
miss it:
- Overall is under 7.0.
- Four stretch scores are 6.0: Decision density in the first hour, and Clarity and Polish in the middle. The other
  one under 6.5 is late Meaningful features. Every whole-game metric is at 6.5 or higher.
- `__centre.overlaps` was 6, not 0. All six were a fading toast against Gary's chat bubble or a pay float. None
  stacked two readable lines.

I found **no Critical or High**: no softlock, no lost save, and no centre line nobody can read. The solo crew reaches
the ending, and the end card had 0 overlaps.

**The headline: solo Tiered is fixed.** With the new 2-good-days card, the solo chains clear Tiered in **3 / 3 / 3
shifts** (seeds 7 / 11 / 23). From the `tiered1-1p` preset it takes 4 / 3 / 2. In round 10 it was 9 / 12 / 14.
- Solo time to the ending (ladder, Muni = the 4P substitute) is **4:46 / 4:54 / 7:45**. In round 10 it was
  4:31 / 5:08 / 8:49.
- The slow chain is now slow for one reason only: the bot can't pass Gary at the County (39 shifts there on seed 7).

**What I can speak to:**
- **The 1P shapes in the real client, all on a pad** (an emulated standard Xbox pad through the game's own
  `getGamepads()` path, with no keyboard input):
  - Muni day 1 with the hints cleared;
  - the new Muni day 2 mini rush;
  - the Muni day 4 Gary;
  - the Club day 4 Tournament pair, plus two Club Gary visits;
  - Tiered day 1, with Happy Hour;
  - Stadium day 1;
  - Ball No. 1 → the end card → endless days 1 and 2.
- 1P pacing, from my own re-run of the ladder (three seeds).

**What I can't:**
- **One sitting.** At 1P that's 4:46–7:45. I played the beats above in the client and took the long stretches from
  the ladder.
- **A clean hand verdict on solo Gary at the Club.** My scripted hose couldn't clean the two wing mats (bays 10–11; it
  stalled at x ≈ −30.8 and never got in range). Both Club visits ended "Gary found 2 problems". The Muni Gary passed.
  See §4.
- **Throttled perf.**
- **Endless day 3.**

## How I played

**My stack.**
- My own server on :8751 (`RR_DEV=1`) and my own headful Edge (CDP :9751, `--user-data-dir` in my scratchpad).
- The driver is `scripts/bots/pt11b-drv.mjs`: round 10's driver plus pad emulation (`__padTap`, `__padStick`, RT for
  the spray, L-click for sprint).
- The in-page "first-timer" pilot lives in my scratchpad. It follows the yellow arrow, otherwise picks the nearest
  ball and banks at the return.
- An overlap watcher took a shot on every `__centre.overlaps` increment.
- Both are stopped, and the Edge is closed.

**Frame rate.**
- On graphics **Auto** the machine was saturated (three reviewers, bots and another app at 100 % CPU). The game ran at
  **7 fps** (p95 216 ms), and that first Muni day 1 was discarded.
- I switched to the in-game **Low (smoother)** setting, the Xbox tier. From then on: 53–60 fps, p50 16.7 ms, p95
  16.8–17.2 ms.
- Every visual claim below was taken at ≥ 53 fps on Low.

**The clock under load.** The game clock ran at about 0.5–0.8× wall time on this loaded machine. All my in-game
timings are `shiftT` (game seconds), not the wall clock.

**The runs:**

| Run | What | Result |
|---|---|---|
| New crew, hints cleared, pad only | Muni days 1–2 | Day 1's checklist was done by T+134 s (sneakers bought by pad). Day 2: the mini rush gold ball, **got 1 of 1**. Target hit. |
| `muni.mjs 1 7`'s day-4 morning snap (a real 1P save) | Muni day 4, Gary | All clean by T+202. Verdict at T+303: "Gary approves. +1 commendation". No huddle (my pilot wandered off the ring). |
| `club4-1p` (Club day 4) | Tournament + Gary | Flight 1: both members' balls in 25 s (92 m out), banked. Gary: 2 problems. Members' balls 2 of 4. |
| same crew, Club day 9 | Gary's return visit | 2 problems again (sign at 0.34 when he came; two wing mats I couldn't hose). |
| `tiered1-1p` | Tiered day 1, first ~110 s | The card reads "Hit the daily target 2×". Happy Hour fired at T+90 for 1P. |
| `late11` 1P save (seed 7) | Stadium day 1, first ~95 s | Requests and Track explained; "The crowd is booing" by T+80. |
| `lastbucket` with 1 Rat online | Ball No. 1 → bank → end card → endless day 1 | Picked up 118 m out in 23 s, banked solo. **0 overlaps** through the end card. Clock in by Ⓐ. |
| `endless` +1 day | Endless day 2, first 41 s | 0 overlaps. "Today's target: whatever." |
| Headless: `ladder14.mjs chain 1 {7,11,23}`, plus an uncapped County continuation; `leg … tiered1-1p` × 3 | The whole 1P road | See §3. |

## 1. Scores (1P)

| Metric | Whole game | First hour | Middle | Late | Why (whole game) |
|---|---|---|---|---|---|
| Fun | **7** | 7 | 7 | 7 | The day 2 gold ball and the member pair are real sprints solo. Ball No. 1's 118 m walk home lands. |
| Clarity | **6.5** | 7 | 6 | 7 | Day 1's checklist is still excellent. Solo Gary still never says which two mats; "Gary checks the sign. Hose it!" nags at 0.32, under the pass line. |
| Text load | **7** | 7 | 7 | 7 | One centre item at a time. But the morning memos run 13–16 words (§3). |
| Pacing | **6.5** | 6.5 | 6.5 | 6.5 | Solo Tiered dropped from 9–14 shifts to 3. Muni still has a 240 s no-call day, and the Club has 190–207 s gaps (ladder). |
| Co-op (1P scaling) | **7** | 6.5 | 7 | 6.5 | The 1P shapes are fair: a 40 s gold clock, a 41.6 s member pair, a 2-day Tiered card, 90 s Gary, solo Ball No. 1. The 1P Stadium still answers only about 1.1 calls a minute. |
| Meaningful features | **6.5** | 6.5 | 7 | 6 | The Tournament, Happy Hour and the gold rush all pay solo. Late cash ($255M) has nothing to buy. |
| Look & feel | **7** | 7 | 7 | 7 | The beams, the Stadium, the end card over the ball. The endless spawn still frames a post. |
| Polish | **6.5** | 7 | 6 | 6.5 | No softlock or lost save. 6 overlaps, a stale Gary line, and on the title Ⓐ lands on the name box. |
| One more shift | **7** | 7 | 7 | 6.5 | Leaving the Club no longer means a Tiered grind. Endless is "whatever." |
| Decision density | **6.5** | 6 | 7 | 6.5 | Muni is 0.88 calls/min offered. Tiered on is dense (2.4–3.8). |
| **Overall** | **6.8** | **6.8** | **6.8** | **6.7** | Solo is fair and now has no grind of its own. What's left is quiet minutes, Gary's mats, and text that's a bit long. |

## 2. Findings

| # | Sev | Finding | Repro | Evidence |
|---|---|---|---|---|
| N1 | **Med** | **Gary's chat bubble shares the centre with a toast or a pay float.** A pad Ⓐ near a parked Gary (picking up a ball) starts a chat. By design (hotfix H2) the chat bubble stays up, so a fading toast or a pay float sits under it. | `club4-1p`, Club day 8, from T+308 (Gary parked); Club day 9 | 4 of my 6 overlaps. Examples: `gary-bubble: Mind the pond. Things sink.` against `toast (0.70): Gary's coming…`, against `payfloat +$0.58 a ball`, and against `toast (0.71): BONK.` (`pt11-B-ov-VGPE-d9-1.jpg`). Each lasted only a frame or two: by the time the watcher's shot landed, only one text was left. |
| N2 | Med | **Pay floats still leak during a toast's fade.** The hotfix hides floats while a centre item is up, but a float born while a toast fades (opacity 0.55) still counts as an overlap. | Endless day 1, T+41; Club day 9, T+323 | `payfloat +$103,540 · washer` against `toast (0.55): Your boots are muddy` (`pt11-B-ov-UEAV-d21-3.jpg`); `payfloat +$158` against the "Second flight!" toast (`pt11-B-ov-VGPE-d9-2.jpg`). In round 10 this was 15 + 5. |
| R3 | Med | **Solo Gary still doesn't say which two mats he checks** (round 10 #3, **still open**). `gary.mats` isn't on the wire, and the arrow points at your nearest mat. | Club day 4 | At his warn, mats 0–5 and 10–11 were all at 0.74–0.77. "Gary checks the mats. Hose them!" stayed up from T+201 to T+282 and flipped to "All clean" only after mats 0 and 2 were done. Mat 1, at 0.77, wasn't one of his, and nothing told me so. |
| R1 | Med (tooling) | **The solo bots still can't pass Gary** (round 10 #1, **still open**). `muni.mjs` at 1P: huddle 0/1 on 14 of 14 days, every seed. `late11` at 1P: County pass 0/1 for 12 shifts on every seed. | `ladder14.mjs chain 1 7` | County took 13 / 16 / 39 shifts once uncapped (round 10: 5 / 9 / 31). Every 1P ladder time past the Club is pessimistic. |
| N3 | Low–Med | **Morning memos over 8 words.** | Every venue's opening | Muni day 2: "Today: 60% clean by the bell. Corporate has sent a teenager to help." (13 words). Muni day 4 (13). Club day 4: "Gary visits today. 50% clean by the bell. Members' Tournament today. Site 13 entered anyway." (15). Club day 9 (16). Tiered day 1 (14). The County memo is unchanged (round 10 #6, **still open**). |
| R5 | Low | **"Gary checks the sign. Hose it!" while the sign already passes** (round 10 #5, **still open**). | Club day 9, T+236 | Sign at 0.32 (the pass line is 0.34), and the line was still up. |
| R4 | Low | **The ring wait** (round 10 #4, **still open**, softened by existing lines). | Muni day 4 | "All clean. Meet Gary at the return!" at T+202, verdict at T+303: about 100 s. Mats then drift back over 0.34 in the ring, and the line flips to "Hose them!" at T+247 while he is still in his warn. "Stall Gary: ping his cart!" did show at T+284 on Club day 9. |
| R8 | Low | **The endless spawn faces a post** (round 10 #8, **still open**). | `lastbucket` → bank → Clock in | `pt11-B-endless1-spawn.jpg`: slot 0 at (29.4, 4), yaw 0.14. A post covers the left third of the frame, and the day-1 story card sits over the case. |
| N4 | Low | **Pad on the title: the first Ⓐ focuses the name box.** On Xbox that opens the system keyboard. "Start a crew" needs a D-pad ↓ first. The lobby and the report are fine (Ⓐ focuses, then Ⓐ clicks). | A new crew, pad only | Focus log: `f0: (none) | afterA: name | down: create`. |
| N5 | Low (preset) | **The end card's per-Rat line reads "Solo · 1 ball"** when the seat's name isn't in `careerByName`. | `lastbucket` preset with a "Solo" seat | `pt11-B-endcard-solo.jpg`. A real crew keeps its names, so this is probably a preset artefact only. |
| R9 | — | **The end card's early press** (round 10 #9): **fixed / not reproduced**. | End card | On a pad, Ⓐ focused "Clock in tomorrow", and the next Ⓐ started endless day 1. |

## 3. What §4.2 asks everyone to record

**`__centre.overlaps` per stretch** (widened zone). The watcher shot each one about 150 ms late, so the shots show
the survivor only. The `__centre.log` entries are the evidence.

| Stretch | Overlaps | What |
|---|---|---|
| First hour: Muni days 1, 2 and 4 (whole shifts) | **0** | — |
| Middle: Club day 8 (whole shift) | 3 | All Gary's chat bubble against a toast or a pay float (N1) |
| Middle: Club day 9 (whole shift) | 2 | Bubble against the "BONK" toast; the "Second flight" toast against a pay float |
| Middle: Tiered day 1 (~110 s), Stadium day 1 (~95 s) | 0 | — |
| Late: Ball No. 1 → bank → end card | **0** | — |
| Late: endless day 1 (~67 s), endless day 2 (41 s) | 1 | A washer pay float against a fading toast (N2) |

**The longest gap with no call** (1P ladder, this round):
- Muni: 240 s on day 1, 250 s on day 3.
- The Club: 190–207 s (one shift in each chain).
- The Orbital: 112 s (seed 7).
- Tiered, the Stadium and the County: ≤ 60 s.

In the client:
- Club day 9 (a Gary day with no Tournament) had only two nudges, at T+44 and T+134, between the memo and Gary's
  warn at T+181.
- The Muni day 2 mini rush now fills that day's back half: the drop came at T+210 of 360.

**Calls a minute, 1P (offered / answered, pooled):**

| Muni | Club | Tiered | Stadium | County | Orbital | Endless |
|---|---|---|---|---|---|---|
| 0.88–0.96 / 0.33–0.42 | 1.46–1.54 / 0.52–0.59 | 2.4–2.7 / 1.0–1.4 | 3.7–3.8 / 1.1–1.3 | 3.0–3.2 / 1.3 | 2.1–2.8 / 0.8–1.1 | 2.2–2.4 / 1.2–1.6 |

**Shifts per venue, 1P** (seeds 7 / 11 / 23, Muni = the 4P substitute): Club 8 / 14 / 9, **Tiered 3 / 3 / 3**,
Stadium 6 / 4 / 5, County 39 / 13 / 16, Orbital 2 / 2 / 2.

**Softlocks and dead ends:** none. One trap: an early Ⓐ at the return latched me onto the washer crank ("Cranking…
Ⓐ lets go") while Ball No. 1 was falling. Ⓑ freed me. That's by design, but on that day it's a trap.

**Centre lines over 8 words:** the memos in N3. The PA and story lines are all ≤ 9.

**The best and the dead minute of each stretch:**
- **The first hour.** Best: Muni day 2, T+210, "A gold ball! Beat Site 13's cart!" (7 words). I sprinted, got it at
  T+238, and the bell report read "Gold Rush: 1 of 1" (`pt11-B-muni2-gold-end.jpg`). Dead: Muni day 4, T+45 → T+142,
  with no centre text at all, picking.
- **The middle.** Best: Club day 4 flight 1. Both members' balls were 92 m out on a 41.6 s clock, I picked them up in
  25 s, and banked them (`pt11-B-club4-member.jpg`). Dead: the ring wait on a Gary day (R4).
- **The late game.** Best: Ball No. 1, the 118 m walk home, the note "Whoever finds this: the range is yours.", then
  "Site 12 is yours" (`pt11-B-endcard-solo.jpg`). Dead: endless day 2's "Today's target: whatever.", with nothing
  new to chase.

**One more shift?**
- **After the first-hour stretch:** yes. I did not replay the boss this round; I'm going on the Muni days 1–4 card.
  Day 2's gold ball is a real hook for a solo first-timer.
- **After leaving the Club:** **yes, now.** Tiered is 3 solo shifts (Happy Hour on day 1), not 9–14 with the card
  stuck on one row.
- **Endless day 3:** not reached. Endless days 1–2 are a pleasant lap with no new pull.

**The heart through-line, solo, as I saw it:**
1. The founder's 1958 photo (Muni day 2).
2. "Gary. Regional Manager. He has a clipboard." (Muni day 4).
3. Tiered's "Corporate archive: Ball Retrieval Training, 1987", then "The Rat on the tape looks like Gary."
4. The Stadium's "Nice jumbotron. Don't get a big head."
5. The Orbital's "He hit it so we'd keep looking."
6. Ball No. 1's note.
7. "Gary loosens his tie. He grabs a bucket."

It reads as one story in order. Site 13 ("Site 13 doubled you. Be more Site 13.", "Former Site 13 asks to borrow the
Lift.") and Dimples ("dimpl. Lowercase. Experiential.", "finally makes eye contact") stay funny side notes. Solo,
Ball No. 1 lands after about 5 hours (the ladder's median), not 2.

## 4. Solo Gary this round

- **The Muni (day 4):** a 90 s warn at T+180. Sign, return and mats were all clean by T+202. Verdict at T+303:
  **pass, +1 commendation**. No huddle, because my pilot drifted off the ring to pick balls.
- **The Club (days 8 and 9):** at both warns, 8 of the 12 solo bays sat at 0.74–0.77.
  - Each inner mat took 4–7 s to hose from 0.77.
  - My script could not reach the wing mats (10–11): it stalled at x ≈ −30.8 and never got in spray range.
  - The sign was at 0.34 on day 9 when Gary checked it.
  - Both visits: "Gary found 2 problems."
  - I mark this **unverified**: my tooling, not the game, is the likely limit. In round 10 a hand routine passed the
    Club Seal first time.
- **What would decide it:** a human pad pass at Club day 4 with the bays built out (12). Whether the wing mats are
  reachable for a solo hose needs checking (`WASH.RANGE` 7 m, wing at x −28 to −48).

## 5. Top 5 for the owner

1. **Name solo Gary's two mats.**
   - Put `gary.mats` on the wire, and point the "Gary checks the mats" arrow (and a small ring) at those two.
   - Clear a stop's line at the pass line (0.34), not at Spotless.
   - That's round 10 #3 and #5. Both are still open, and they're the biggest solo clarity gap left.
2. **Keep the centre clean around Gary and the floats.**
   - Don't start a Gary chat from a pickup Ⓐ (only when facing him, within 1.5 m, with nothing to pick up), or hide
     toasts while he chats.
   - Treat a fading toast as "up" for `worldTextHidden`.
   - That closes 5 of my 6 overlaps.
3. **Cut every morning memo to ≤ 8 words.** For example:
   - "Gary today. 50% clean. Members' Tournament!";
   - "Today: 60% clean. Kyle's here to help.";
   - "Today: 35% clean. NEW: target greens.";
   - "Today: 35% clean. NEW: the Yards."
4. **Fix the solo bots' Gary routine before quoting 1P times.**
   - Hose `gary.mats`, the sign, the cart and the return in his route order during the warn, then hold the ring.
   - Do it in `muni.mjs` and `late11.mjs`. The 1P County is 13–39 bot shifts, and Muni never passes.
5. **Endless for one Rat:**
   - aim slot 0 down-range, clear of the post;
   - give endless a solo target or a bucket-list line in place of "Today's target: whatever." from day 2;
   - give the $255M bank something to buy.

**Shots** (`design/shots/`):
- `pt11-B-d1-checklist.jpg`;
- `pt11-B-muni2-gold-end.jpg`;
- `pt11-B-club4-member.jpg`;
- `pt11-B-club4-report.jpg`;
- `pt11-B-tiered-happyhour.jpg`;
- `pt11-B-stadium-d1.jpg`;
- `pt11-B-endcard-solo.jpg`;
- `pt11-B-endless1-spawn.jpg`;
- the overlap shots `pt11-B-ov-VGPE-d9-1.jpg`, `pt11-B-ov-VGPE-d9-2.jpg` and `pt11-B-ov-UEAV-d21-3.jpg`. They were
  taken about 150 ms after each overlap; the log text is the evidence.

**Script:** `scripts/bots/pt11b-drv.mjs`, round 10's driver plus pad emulation.
