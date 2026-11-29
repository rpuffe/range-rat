# Playtest round 11, reviewer A: the sofa crew (4P), Muni day 1 → the ending → endless day 3

**Verdict: whole-game Overall 7.1. This run meets the §4.3 ship bar on items 1, 2 and 4, and fails item 3.**
- **Bar 1 (Overall ≥ 7.0, no metric under 6.5 anywhere): met, just.** Six cells sit exactly at 6.5 (first hour: Pacing, Meaningful features, Decision density; late game: Co-op, One more shift, Decision density); none is under.
- **Bar 2 (no Critical/High open): met.** Both round 10 Highs are much better. What is left of them is a ~0.5 s tail (M1 below), which I rate Medium: every text in it was readable.
- **Bar 3 (`__centre.overlaps` = 0 in every stretch): not met.** First hour 7, middle 2, late game 2 (all in endless; the bank itself 0). Round 10 was 91. Ten of the eleven are the same shape: a toast or hint in its fade-out (opacity 0.42–0.71) while a pay float or Gary's bubble comes back. The eleventh is Gary's bubble on a washer float.
- **Bar 4 (4P reaches the ending): met.** My browser crew banked Ball No. 1 and played endless; my headless ladder at 4P reached the ending in 1:51 and 2:08 (seeds 11 and 7).
- **Bar 5 (throttled perf): not mine.** Unthrottled, my fronted window held 55–60 fps (p95 16.8–33 ms) from Muni day 3 on.

Things I can speak to: 4P from Muni day 1 to endless day 3, bars 1–4 at 4P, and every round 10 A finding.
Things I can't: CPU-throttled perf (C), 1P and 2P.

Build **1a4f6be**. My server ran on :8741 (`RR_DEV=1`), with my own Edge profile over CDP (:9741), fronted.

**The frame rate, labelled honestly.** For Muni days 1–2 the machine was saturated by other ladder runs and my window ran at **7–10 fps** (p95 118–167 ms). Every visual claim from those two days is **unverified**; the text timeline (from `__log`, which samples on a timer) is still good. From Muni day 3 to the end, 55 samples were all ≥ 47 fps (most 58–60.5).

**How I played.**
- **The seats.** Seat 1 was my page on an emulated **standard Xbox pad** (`navigator.getGamepads` faked, so input went through the real `pollPad`). The pad thumb is `scripts/bots/pt11a-page.js` (a copy of round 10's). I used it to: walk and turn on the sticks, Ⓐ for story cards and pickups, Ⓧ to grab the washer and bank, RT to spray (I hosed the day 1 sign myself), D-pad ↑ to open the shop and buy (gear, bays, filler, hard hats), Ⓨ for Ready, and Ⓐ held at the stand for the Last Bucket. Seats 2–4 were `scripts/bots/pt11a-seats.mjs` (round 10's seats, plus a `SEAT_NAMES` env): three HTTP/SSE seats that Ready 1.5 s into every report, and with `--fight` hose MOW-E's back and hold the plug.
- **Continuous:** a new crew (`rangerat.hints.v1` cleared) for **Muni days 1–4**. The bot crew banked 495 of 2,000 balls by day 3 and failed Gary on day 4, so as in round 10 I then jumped by preset (all 4P):
  - `club2` → Club day 2 (Gold Rush + Gary) → day 3 boss, **lost on purpose** (nobody fought) → day 4 rematch, **won** (four hosers, me included) with the new rematch flight;
  - `tiered1` (Happy Hour); `stadiumPromo` (the crash, fought and tamed); `lastbucket-4p` with the seats named Rat0–Rat3 (so the career rows have history) → Ball No. 1 → the bank → the end card → endless days 1–3.
- **Headless:**
  - `mid.mjs` 4P × seeds 7/11/23 from `club1`, `FIGHT=0 POLICY=pt10a-loseonce BUY=1 TOURNEY=1 WHISTLE=aim POACH=1` (lose the first boss, tame the rematch): the M1 check.
  - `ladder14.mjs chain 4` × seeds 7 and 11, on this build (the lead's ladder doc predates loop 11): calls a minute and the no-call gaps.
- Watcher: `scratchpad/pt11a/watch.mjs` (polls the page, shoots on a text trigger, dumps `__log` and `__centre`).

**Shots** (`design/shots/`, every one at ≥ 47 fps unless marked):
- `pt11-A-muni-d2-minirush.jpg` (**unverified, 9.5 fps**: the Muni day 2 mini rush's beam; the ALERT had faded by the capture)
- `pt11-A-muni-d4-gary-warn.jpg` (the PA alone at Gary's warn)
- `pt11-A-club-goldrush.jpg` (the Club Gold Rush ALERT alone)
- `pt11-A-club-boss-lossline.jpg` ("MOW-E got away. Rematch tomorrow." alone, my Rat in the pond)
- `pt11-A-club-rematch-flight.jpg` (the rematch day's Tournament flight after the tame)
- `pt11-A-crash-stretch.jpg` (the crash day's Stretch, after Gary's verdict)
- `pt11-A-endcard.jpg` (the end card with each Rat's whole game)
- `pt11-A-endless-d3-report.jpg` (endless day 3's report, with the Site 13 race)

## 2. Scores

| Metric | Whole game | First hour (Muni → boss) | Middle (Club d4 → Stadium) | Late (Stadium → endless) | Why (whole game) |
|---|---|---|---|---|---|
| Fun | 7.5 | 7 | 7.5 | 7 | Lose, then win, then a Tournament flight the same day is now the game's best stretch. The Muni is still slow to get going. |
| Clarity | 7 | 7 | 7 | 7 | "DAILY TARGET MISSED: the gauge fell" and one ask at a time on the crash day fixed my two round 10 confusions. The crash day's Stretch is followed 5 s later by "THE CROWD IS BORED" (M3). |
| Text load | 7 | 7 | 7 | 7.5 | One centre text at a time almost everywhere: 11 overlaps all game, 10 of them a fading toast or hint tail. Muni memos are still 11–13 words. |
| Pacing | 7 | 6.5 | 7 | 7 | The mini rush gives Muni day 2 a back half, and the rematch day now ends in a flight. Muni day 1 and the front of day 2 are still 3.5–4 minutes without a call. |
| Co-op | 7 | 7 | 7.5 | 6.5 | Rush, flight, Happy Hour and the Stretch split a 4P crew well. The Last Bucket's hold and endless still ask nothing of the friends. |
| Meaningful features | 7 | 6.5 | 7.5 | 7 | The rematch flight makes losing the boss cost nothing. Washing the mats is still the Muni's whole day. |
| Look & feel | 7 | 7 | 7 | 7.5 | Beams, the crowd, the $∞ flash and the end card. I couldn't stand inside a beam to see the new fade (M4). |
| Polish | 7 | 7 | 7 | 7 | The floats are gone from the centre nearly everywhere, the end card is right. Boot nags still leak through the boss mute (L1). |
| One more shift | 7.5 | 8 | 7.5 | 6.5 | "Rematch tomorrow" is still the hook, and now it pays off twice. Endless is a quiet work loop. |
| Decision density | 6.5 | 6.5 | 7.5 | 6.5 | Muni 0.88 calls/min offered (ladder), endless day 1 had no centre call after the memo. Club day 4 onward is always asking. |
| **Overall** | **7.1** | **6.9** | **7.3** | **6.9** | Every round 10 Medium I raised is fixed or better. The Muni's opening and endless's calm are what keep it near the bar, not over the target. |

## 3. Findings

No Critical. No High.

| # | Sev | Finding | Repro / what I saw / evidence |
|---|---|---|---|
| M1 | Medium (bar 3) | **The hotfix's world-text hide lets go while a toast or hint is still fading.** The pay floats and Gary's bubble come back as soon as the text starts its fade-out, while it is still at 0.42–0.71 opacity, so `__centre` counts an overlap for ~0.5 s. | Every overlap in my run (`__centre.log`, widened zone): Muni d4 `toast (0.56) "Gary's coming: clean up, then huddle." ‖ gary-bubble "Clipboard's ready. Are you?"`; Club d6 ×5 (`toast (0.55) "Full: take them to the ball return" ‖ payfloat "+$82.77 · washer"`, `toast (0.56) "BONK…" ‖ gary-bubble "Mind the pond. Things sink."`, …); rematch `toast (0.71) "MOW-E is loose! Block it. Hose its back!" ‖ payfloat "+$65.28 · washer"`; Tiered `toast (0.42) "Full…" ‖ payfloat "+$1,761 · washer"`; endless d2 `hint (0.65) "Walk in to dive. Buddies pump your air." ‖ payfloat "+$153,117 · washer"`; endless d3 `toast (0.56) "Clean sweep!" ‖ payfloat (0.44) "+$28,165 · washer"`. Each lasts one or two 200 ms samples, too short for a capture, so the texts are from the log. Fix idea: keep `worldTextHidden` true until the toast's fade has finished (or 0.6 s after `centreUp` drops). |
| M2 | Medium (bar 3) | **Gary's bubble and a washer float overlap each other with no toast at all.** The hotfix hides world text only for a DOM centre item, so two world texts can still share the box. | Club d6 at the return: `gary-bubble (1.00) "Mind the pond. Things sink." ‖ payfloat (1.00) "+$32.76 · washer"` (one episode). Fix idea: hide floats while the bubble is shown. |
| M3 | Medium | **On the crash day the Stretch now waits for Gary, and lands in the crowd's judged last two minutes.** One ask at a time holds through Gary, then two asks arrive 5 s apart. | `stadiumPromo` 4P, fought: crash PA t60 → loose t75 → tamed t144 → Gary's warn t181 → "Gary is inspecting" t226 → verdict t276 → **Stretch ALERT t279** → **"THE CROWD IS BORED" ALERT t284** → "The crowd is bored. Lap the Track!" t298. Bell: "Crowd (last 2 min) 3% · Missed: the crowd was bored." DENIED. My bots don't lap the Track, so the miss is partly mine; but the sofa sees a party ALERT and a scolding ALERT back to back. (The ladder's 4P crews still promote at the Stadium in 2 shifts.) Fix idea: while the Stretch is live, hold the "bored" ALERT, and let a Stretch section answered count as crowd. |
| M4 | Medium | **The Muni's opening is still the game's quiet spot.** The mini rush moved day 2's gap from the back half to the front. | Ladder 4P (this build, seeds 7/11): Muni 0.88 calls/min offered; day 1 has one wash call then **240 s** of nothing; day 2 **210 s** (the shift's start to the mini rush at T−2:30); day 3 176–191 s; 2–3 of 4 Muni shifts have a gap over 3 min. In my browser run day 2 was better than round 10: "Spotless sign!" t88 → mini rush t210 (122 s), "Grab the last balls!" t258 → bell t360 (102 s), against 120–147 s at the end of the day last time. |
| M5 | Medium | **Endless day 1 had no centre call after the memo.** | Endless d1 (day 21), 4P: from "Fries are free. For us. — the Rats" (t3) to the bell (t420), `__log` shows nothing in the centre. (Caveat: my own Rat stood idle that shift, so it got no "Full" or BONK toasts; the three seats banked 422 balls.) Endless days 2–3 (my Rat working): only personal toasts (BONK, boots, "Full", "Clean sweep!"), the longest stretch t266 → bell (154 s) on day 3. The ladder's endless runs 2.1 calls/min, almost all deck orders and basket fills: work, not events. The Site 13 race now shows on the report ("Site 13 (est.): $40,767,856 · you: $37,287,743."), never in the shift. Same as round 10's addendum otherwise. |
| L1 | Low | **Boot nags and tips still leak through the boss mute.** | Rematch: "Filthy boots: the range looks dirtier. Hose them." at t200, mid-fight. Crash day: "Your boots are muddy" t126, "Filthy boots…" t132, "Caked boots…" t139: three in 13 s, between "Mowed." and "Pull the plug!". Club d7: "Under the pond. Grab balls before your air runs out." at t206, mid-hunt. |
| L2 | Low | **Early readiers still cut the report to about 20 s, and the pad shop can't finish in it.** | Muni d3: I opened the report's shop and ran a 14-press D-pad sequence; the next shift had started before it ended (nothing bought). I bought in-shift with D-pad ↑ instead, which works. Endless d1: "Ready (3 / 4) · starts in 16s" ~2 s into the report, with a three-star contract to pick. The ending's end card held 46 s, as designed. |
| L3 | Low | **Muni and Club memos over 8 words.** | "Today: 60% clean by the bell. Corporate has sent a teenager to help." (13); "Today: 60% clean by the bell. NEW: gold balls. ×10. Dimples watches." (12); "Today: 45% clean by the bell. MOW-E is downloading an update." (11); endless: "We are Corporate now. Do not tell us." plus a contract line on the same memo. |
| L4 | Low (n=1) | **The Muni Gold Rush share is still high.** | Muni d3 report, 4P: "Gold Rush: 4 of 4 · +$64" of +$406 (16 %). |
| L5 | Low | **Gary's stall line flips between two asks.** | Club d6 and the crash day: "Keep Gary talking: hold Ⓐ!" then, 6 s later, "Stall Gary: ping his cart!". Two different instructions for the same job. |
| L6 | Low (harness?) | **Keyboard glyphs on a pad seat.** | Tiered d12, after a reload, the story cards read "Space next · Esc skip" until the pad was touched. I had started the shift with `rr.startShift()`, so on a real pad the first press would likely fix it. |

### Round 10 findings, re-checked

| R10 | What it was | Now | Evidence |
|---|---|---|---|
| H1 | Pay floats in the centre at 4P (81 of 91 overlaps) | **Better** (not zero) | 8 float overlaps all run (round 10: 81): 7 with a fading toast or hint (M1), 1 with Gary's bubble (M2). Bank → end card 0, crash day 0. |
| H2 | Gary's bubble over his own checklist line | **Better** (not zero) | 3 bubble overlaps, all with a fading toast or a float (M1, M2); none with his checklist line ("Gary checks the mats. Hose them!" never shared). |
| M1 | Losing the first boss costs the 4P crew the Tournament | **Fixed** | Headless lose-then-win, 4P: every seed's rematch day had a flight (member calls 3); Club Tournament days 2 / 3 / 2 for seeds 7 / 11 / 23 (round 10: 0 / 0 / 1). Browser: tamed t206, "Members' Tournament! Grab their balls first!" t250 (`pt11-A-club-rematch-flight.jpg`). |
| M2 | Club day 2 runs the Gold Rush into Gary | **Fixed** | `club2`: rush ALERT t~90, Gary's warn t181. The crew had a minute to walk back (mine still failed Gary: my bots don't tidy). |
| M3 | Crash day: six asks in 45 s | **Better** | Crash → Gary → verdict → Stretch, one at a time. The Stretch now lands next to the crowd's "bored" ALERT (M3 above). |
| M4 | A Happy Hour beam floods the screen pink | **Fixed in code, not seen** | `beamfade.js` (gone inside 1.4 m) is in all three views with a test. My Rat never stood inside a beam during Happy Hour, so I have no shot. |
| M5 | End card shows the last shift ("0 balls · $0") | **Fixed** | "Rat1 1135 balls · $21,407,708 · 39 knockdowns", etc. (`pt11-A-endcard.jpg`). |
| M6 | Tiered report contradicts itself | **Fixed** | "DAILY TARGET MISSED: the gauge fell / Clean 51% · needed 35%". |
| L1 | Nags through the boss mute | Still open | L1 above. |
| L2 | "Fill the bucket basket!" blinks | Better | Shown as a steady checklist line, re-shown a few times a shift; not blinking every 5 s. |
| L3 | Memos over 8 words | Still open | L3 above. |
| L4 | Muni Gold Rush share | Still open | 16 % (n=1). |
| L5 | Early readiers shrink the report | Still open | L2 above. |

## 4. What §4.2 asks everyone to record

**`__centre.overlaps`** (widened zone):

| Stretch | Count | Detail |
|---|---|---|
| First hour: Muni d1–4 (continuous) | 1 | Gary's warn toast fading ‖ his bubble |
| First hour: Club d2 (`club2`) + d3 boss | 6 + 0 | 5 fading toast ‖ washer float or bubble, 1 bubble ‖ float, all on day 2; the boss day 0 |
| Middle: Club d4 rematch | 1 | "MOW-E is loose!" fading ‖ washer float |
| Middle: Tiered d1 | 1 | "Full…" fading ‖ washer float |
| Middle: crash day | 0 | |
| Late: Last Bucket → bank → end card | 0 | |
| Late: endless days 1–3 | 2 | d2: fading hint ‖ washer float; d3: fading "Clean sweep!" ‖ washer float |

First hour **7**, middle **2**, late **2**: **11** in about 2 h 20 of browser play (round 10: 91). No shots of an overlap: each lasts one or two 200 ms samples. The texts are in M1/M2.

**The longest gap with no call** (target: none over 3 min):
- Ladder 4P (this build): Muni **240 s** (day 1), 210 s (day 2), 2–3 of 4 Muni shifts over 3 min; Club **205 s** (day 1); Tiered on: ≤ 92 s.
- Browser: Muni d2 122 s; Club rematch day t303 → bell 117 s; endless d1 417 s (with my Rat idle, see M5), endless d3 t266 → bell 154 s.

**Softlocks and dead ends:** none. Every report started a shift, the Last Bucket huddle completed, the end card held 46 s and Ready started endless day 1.

**Centre lines over 8 words:** the memos in L3. No toast, ALERT or todo over 8.

**Best minute and dead minute:**

| Stretch | Best minute | Dead minute |
|---|---|---|
| First hour | The Club day 3 loss: "MOW-E WINS" → "MOW-E got away. Rematch tomorrow." alone, while my Rat is still under the pond with five balls. | Muni day 1: one wash call, then the day goes by. |
| Middle | The rematch (t141–250): four wands, "Mowed. It was trained on your movements.", "Pull the plug!", "MOW-E TAMED", the pond PA, then 44 s later the members' flight. | Club rematch day after the flight: t303 → bell, nothing. |
| Late | Ball No. 1: carried 39 s to the stand → "Whoever finds this: the range is yours." → the $∞ flash → "No more balls. Every ball mattered." → the end card with each Rat's two hours. | Endless day 1 after the memo (M5). |

**"One more shift?"**
- **After the first boss: yes (8).** The loss line is the hook, and the next day now pays it off twice (the tame and a flight).
- **Leaving the Club: yes (7.5).** Jumped by preset; unverified as a continuous feeling. The rematch day's flight makes the Club's last day feel finished.
- **At endless day 3: a soft yes (6.5).** The day 3 report finally says the race out loud ("Site 13 (est.): $40,767,856 · you: $37,287,743.", "Site 13 this week: 0 of 2 won", "Short of yesterday by $3.7M."), which is a real reason to go again. In the shift itself it is still BONKs, boots and "Full" toasts, and the contract pick still gets about 16 s (L2).

**The heart through-line.** What I saw, in order: the probation memo and "Site 13 is already ahead of you. Somehow." (Muni d1); "Site 13 doubled you. Be more Site 13."; the 1987 tape ("Corporate archive: Ball Retrieval Training, 1987." / "The Rat on the tape looks like Gary.", Tiered d1); Gary's "Saw that lap. Don't tell Regional." and his feed line "Good crew. Better than mine was." (crash day); "INSIDE BALL No. 1 · 1958: Whoever finds this: the range is yours."; endless: "Gary loosens his tie. He grabs a bucket." It reads as one story about Gary. Not seen (presets skipped them): "I raked this pond once", "I was a Range Rat", the Lift, the star and the case.
- **Ball No. 1 lands**, and the end card now reads as the crew's two hours, which is what it needed.
- **Site 13 and Dimples stay funny without crowding:** one card each ("Site 13's fries are crispier. We checked.", "Dimples is now dimpl. Lowercase. Experiential.", "Dimples now has a mascot. It is Dimples.", "Dimples is retiring. He finally makes eye contact.").

## 5. Top 5 for the owner

1. **Close the last of the centre box (M1, M2): it's the only bar item this run fails.** Keep the floats and Gary's bubble hidden until a toast has *finished* fading (or ~0.6 s after `centreUp` drops), and hide floats while the bubble is up. That takes my run from 9 to 0.
2. **Give the Muni's first minutes a call (M4).** Day 1's 240 s and day 2's 210 s before the mini rush. For example a T−3:00 "a customer wants a bucket" or the Dimples cart crossing the far field on day 1, and move day 2's mini rush earlier (T−3:30) or add a second, smaller one.
3. **On the crash day, let the Stretch and the crowd agree (M3).** While the Stretch is live, hold "THE CROWD IS BORED", and count an answered Stretch section as crowd.
4. **Give endless one event (M5).** Round 10's idea still stands: one ALERT when Site 13 passes the crew ("Site 13 just passed you. For research."), and hold Ready until the contract is picked (L2).
5. **Mute boot nags and tips for the whole fight (L1)**, and trim the three Muni/Club memos to 8 words (L3).
