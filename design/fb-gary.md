# fb-gary: the horn huddle and the hard hats

Lane `gary`, owner feedback round. Two items, shipped separately.

## 1. The huddle

**Owner said:** remove the huddle, or have Gary wait at the ball return blowing an annoying horn until we all
congregate, then a more-than-slightly-rude motivational message, then leave. Also: the huddle confusion made the end
of level 1 and 2 slow (money, nothing to do); show a sign while he honks ("huddle at the ball return, Gary's waiting").
Fun panel: solo never passes the Muni huddle (14/14 days); top pacing pick is a ring, a count, a plain pass line.

**What made the old huddle confusing**
- Nothing asked you to do it. The only cue was a 5 s "GARY 3 · 2 · 1" and a generic "clean up, then huddle" line.
- It was a snapshot: he arrived, looked at who was within 8 m *that instant*, and left. Walking over a second late
  scored nothing, and nobody had been told that mattered.
- The failure was silent: no count, no "who is missing", just a lost Seal and a goal that did not tick.
- Solo had an extra wall: the lone Rat (or the bot) had to be at the return at that instant, so the Muni goal never ticked.

**What I built** (`web/js/garyhorn.js` pure rules, `server/crew.mjs` stepGary, `main.js`, `round2.js`, `huddle.js`, `sfx.js`)
- At the ball return Gary parks and honks an air horn (synthesised, `SFX.airhorn`), every 3.2 s shrinking to 1.2 s,
  longer and sharper each time, a second stabbing honk from blast 3.
- Signals while he honks (all at once, nothing stacked): one centre sign picked per visit from a pool of 6 ("HUDDLE AT
  THE BALL RETURN. GARY'S WAITING.", "Gary's tapping his watch. Ball return."), held up the whole time (each blast
  refreshes it); his bubble getting crosser ("ALL TO THE RETURN!" ... "MY HORN IS TIRED!"); the Board "GARY · ALL TO THE
  RETURN · 2/4"; the existing ring slots fill per Rat; a gold column over the ball return that swells on each blast;
  a screen-edge chevron toward the return for any Rat still away.
- It ends the instant the last Rat is in the 8 m ring (an idle Rat counts as there after 20 s, existing rule), or at a
  22 s timeout, so an AFK or stuck Rat never blocks the crew. Everyone already there: no horn at all.
- Then one rude motivational line (12 in the pool, <= 8 words, PG) in the centre and his bubble for ~3 s, then the verdict
  and he leaves. The result (commendations, Seal) follows as the normal verdict text, and a feed line "Huddle: 3/4 at
  the ball return. Gary saw you / noticed." is the plain pass line.
- The 3-2-1 board count no longer runs while he honks or talks (garyEta returns null once he has started speaking).
- Never stalls the shift: worst case is ~22 s + 3.2 s at the return, and the rest of the shift runs the whole time.

**Judgement calls**
- Solo is instant and counts as a huddle (no horn, speech only): there is nobody to gather, and this removes the
  softlock. Side effect: a solo pass always earns the Seal and the huddle goal. I judged that fairer than the old state.
- Timeout 22 s: long enough to walk 40 m with a sprint, short enough to not feel like a stall.
- A timeout is a "no huddle" (no Seal, 1 commendation), as before; the old `huddleHolds` 10 s dive wait is replaced by this.
- Sign text is per visit, not rotating per blast, so it does not flicker.

**Tests:** `test/garyhorn.test.mjs` (gather/timeout/idle/solo/horn cadence/copy lengths and the real Crew: honk, speech,
verdict order; solo far away passes; walking in mid-honk ends it). Updated old tests that encoded the instant verdict:
`garycrew` (a crew needs everyone; the "without" case now uses a second Rat who is away), `round2` (steps until the
verdict), and the countdown tests keep passing because the count stops once he talks.

## 2. Hard hats

**Owner said:** "hardhats are unclear how they work."

**What they do:** they cut knockdown time (2.2 s to 1 s). Nothing said so, nothing showed it.

**What I built**
- Shop text: "Hard hats: back up in 1 s, not 2.2. Goes CLONK." (numbers come from `SIM.KNOCK_SECS` / `SIM.HARDHAT_SECS`; one test pins them to the real perk).
- A yellow hard hat on every Rat once bought, on the rigged model (attached to the Head bone) and on the classic fallback.
- When a ball (or cart/Gary/mower) floors someone with the hats: a metallic CLONK instead of the BONK, a "CLONK!"
  floating over the Rat, and a toast to you "CLONK. Hard hat: back up in 1 s." The quick get-up is the existing 1 s timer.

**Tests:** `test/hardhat.test.mjs`.
