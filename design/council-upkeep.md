# Fun Council, upkeep and the slow stretch (post round 14)

A short, two-question council (2026-12-02). Review and design only: no code, tests or presets change. Same seats as
rounds 5-14 (G chair, E, M, L, T, C, Q; ties go to the chair). The owner's firm calls still bind, in particular
"pick the more fun and easier option for a casual crew of 4", every upgrade is crew-wide, one centre text at a time.

**Worked from:** `design/game-design.md` (the shop, the KPI gauges), `council-round1.md` (the Upkeep gauge),
`ladder-round14.md` (headless ladder, 1P/2P/4P x seeds 7/11/23), `web/js/sim.js` (`SHOP`).
**Ran:** nothing new. Every number is read from those files.

**Owner question 1:** "maybe we should ask the fun panel if we should add maintenence costs or electricity for some
of the other stuff."
**Owner question 2:** "It also got a bit slow at the end of level 1, and level 2. Where we had a ton of money, but
no cool stuff to do. mostly because of the gary huddle thing was confusing."

Another lane is building the cart machine shop (gas fill-up in level 1, repairs in level 2, an electric-carts
upgrade that removes the fill-up), a second cart and an ATV. This record is written to sit on top of that.

---

## Part 1. Should purchased things have upkeep?

### 1.0 The fact that frames it

Range Rat **already has upkeep, and it is the nice kind.** The Upkeep gauge (round 1) is chores that only ever
*raise* pay: it never drops below x1.0, it "drains all shift", and "nothing is ever taken away". Hosing, diving and
potatoes are the upkeep. A money-drain upkeep on purchases would be a second, opposite system next to a cozy one.
The money is also not scarce where upkeep would bite: the ladder shows cash at the last bell of 1.0-1.8x the fee
through the Club and Tiered, then 1.5-2.6x the fee from the Stadium on, and $190M in endless. A running cost would
either be too small to feel (a tax nobody reads) or big enough to be a punishment. Neither is fun.

### 1.1 The seats

**G (chair).** "Every purchase in this game is a *toy*: you buy it, it appears on the range, it does a joke. Brent the
ball wash is funny because he is a gift. A monthly bill for Brent is a spreadsheet. A chore that makes you walk to the
machine is gameplay; a deduction on the report is not. The only upkeep I want is the kind you can see and do."

**E (economy).** "Money drain is dead on arrival. At 4P the cash is already 1.5-2.6x the fee from the Stadium and
the shop is mostly bought; a drain does not create a choice, it creates a smaller number. Worse, it re-couples
income to a hidden term, and the whole ladder (113 min at 4P, 2:01 with lobby) is tuned on income. If anything must
cost, make it a *one-off event cost the crew chooses to pay*, and keep it under one shift of income so it never
gates promotion."

**M (co-op).** "A bill is a shared number nobody owns, so nobody acts on it: perfect chore-tax. A *breakdown* is a
shout: 'the washer's down, who's got the wrench?' That is the co-op beat we want, and solo can answer it too because
it is a short job, not a wait. Two rules: it must be a job one Rat can do in under ~10 s, and it must never stop a
solo Rat from banking (1P already fails Gary's inspection 3-4 times a visit; do not add a second wall)."

**L (level).** "Visible machines are the range's charm. A machine that sputters, smokes, then gets a wrench-hit and
roars back is readable from 40 m on an Xbox. A cost line in a menu is invisible. Give breakdowns a *place*: the thing
itself, with a smoke puff and a ping."

**T (tech).** "A money drain is two lines. A breakdown is a state machine per machine, per crew size, per save,
with the server owning it and the client mirroring it. It is allowed (the Tournament and Gold Rush pattern gives us
the shape), but it is not free, and it touches `crew.mjs` and the hot files. Ship ONE, reuse it everywhere. No
per-machine bespoke code."

**C (casual crew).** "We love the 'oops' stuff. We hate being told off for having bought something. If the electric
washer starts charging me per ball I will stop buying the electric washer. If the electric washer sometimes goes
'bzzzt' and we all pile in to whack it, that is a story we tell tomorrow."

**Q (QA).** "Every failure state is a softlock candidate. A broken machine during the Last Bucket, or during a boss,
or when Gary is on site, or at 1P with no one free, must resolve itself. Breakdowns need a cooldown, a fail-safe
auto-repair, and to be off during bosses, Promotion Day and the first two shifts of any venue."

### 1.2 Alternatives the panel weighed

| Option | Verdict |
| --- | --- |
| **A. Per-shift or per-ball running cost** (electricity, maintenance bill) | **Never.** Chore tax, invisible, anti-purchase. |
| **B. Per-machine repair bill** ("pay $X to fix the washer") | **No** as a standing cost. Only as an optional skip (see D). |
| **C. Breakdown as a quick minigame** (whack/wrench the machine) | **Yes, small.** One shared event, at most one per shift. |
| **D. "Pay to skip" on that event** (pay a small fee, the machine is fixed now) | **Yes.** Turns a chore into a *choice*: your time or your cash. Cash is plentiful late, time is plentiful early, so the right answer shifts with the stage. |
| **E. "Electric" upgrades that remove a chore** | **Yes, best of all.** Upkeep sold as a *reward*. |
| **F. Maintenance contract** ("Service plan": one purchase, no breakdowns ever) | **Yes** as the cash sink that opts out of C for crews who hate it. |
| **G. Upkeep as decay of the existing gauge** | Already shipped (mud, divots). Do not add more decay. |

### 1.3 Votes

Question: "Add a running money cost (electricity or maintenance) to purchased things?"

| Seat | Vote |
| --- | --- |
| G | No |
| E | No |
| M | No |
| L | No |
| T | No (cheap to build, wrong to ship) |
| C | No |
| Q | No |

**7-0 against any running money drain.**

Question: "Add occasional breakdown events as a small minigame, with pay-to-skip?"

| Seat | Vote |
| --- | --- |
| G | Yes, but only for 3 machines, never more |
| E | Yes, if the skip fee is under a shift's income and never scales to promotion |
| M | Yes, if one Rat can fix it in ~10 s and solo is never blocked |
| L | Yes |
| T | Yes, one shared module |
| C | Yes, in moderation |
| Q | Conditional: auto-repair, cooldown, off in bosses, off in the first two shifts of a venue |

**6-0 yes, 1 conditional (Q's conditions are adopted).**

Question: "Make 'electric' upgrades that *remove* a chore?"

**7-0 yes.** This is the panel's favourite direction in Part 1.

### 1.4 Ranked recommendation (Part 1)

1. **Electric means "one less chore" (the principle, zero cost).** Every "electric" or "automatic" upgrade removes
   a task and costs a one-off price. This is already how the game works (Electric washer, Electric peeler, the
   bucket filler, Brent). Keep it. The cart shop's *electric carts* upgrade is exactly this and should stay a clean
   win: no fill-up, no breakdown, and a small gain (quiet cart, a hum). Do not give electric a downside.
2. **Breakdown event: "Out of order" on three machines only.** The ball washer line (hand-crank, electric and
   Brent), the bucket filler, and the kitchen's peeler/conveyor. Shape:
   - at most **one** per shift, rolled at a random time between 25% and 75% of the shift, never in the first two
     shifts of a venue, never on a boss day, Promotion Day, the Tournament flight or while Gary is on site;
   - the machine stops, smokes and pings; the centre text is one line, e.g. "The washer is down!";
   - fix: one Rat uses the pressure washer's wand or walks up and presses Use three times (a wrench-hit, "BONK");
     about 5-10 s, no skill check, works with a pad; one Rat is enough at any crew size;
   - **auto-repair after 45 s** so no one can be blocked, solo included;
   - **pay-to-skip:** a prompt at the machine "Fix now: $X"; X = **15% of the last shift's income, floor $10** (so
     it is about "a few minutes of a Rat's time", never a gate);
   - fixing it fast pays a tiny reward (a 20 s x1.1 price bump), so the event is a net positive when answered;
     a crew that ignores it only loses the output of that one machine for under 45 s.
3. **The Service plan (cash sink, no tax).** One shop row, one tier per venue from the Club: "Service plan: nothing
   breaks, the mechanic waves." Price roughly one shift of income at that venue. Buying it turns off item 2. It
   gives the late-game cash a use *and* lets a crew who hate breakdowns opt out. Crew-wide, like every row.
4. **Landmarks, lights and the Board never break.** They are decoration or UI. No upkeep.

### 1.5 What to never add

- No per-shift, per-ball or per-minute fee on any purchase (electricity, maintenance, insurance, rent).
- No decay that *removes* a purchase (rust takes the washer back). Chores only raise pay; nothing is ever taken
  away. That rule has held for 14 rounds.
- No upkeep on ball returns, lights, landmarks or the kitchen as a *bill*. The kitchen's breakdown is the same
  event as the washer's, not a separate system.
- No breakdowns during bosses, MOW-E, Gary's visit, the Tournament, Promotion Day, the Last Bucket or the report.
- No breakdown that can stop solo play or block a promotion. Everything auto-repairs.
- No more than three breakable machines, and no more than one breakdown a shift.
- No upkeep that scales with crew size in a way that punishes a 4-Rat crew for being a 4-Rat crew.

### 1.6 How it interacts with the cart machine shop

The cart lane gives us the one proven upkeep: gas in level 1, repairs in level 2, an electric upgrade to remove the
fill-up. The panel's view:

- **That lane already spends the upkeep budget for the cart.** Do not add a cart breakdown *event* on top of the
  repairs; one maintenance loop per vehicle.
- **Keep gas and repairs as work, not bills.** Fill-up is a visit to the pump (a place, a pose, a sound). Repairs
  should be an in-world job. If the shop charges for either, charge a *small* one-off per visit and let the crew
  skip it by doing the job themselves.
- **Electric carts are the model for the rest:** one price, one less chore, no new downside. The same rule should
  hold for the ATV: if it needs fuel, it should have an electric version that does not.
- **Make the washer breakdown a *reuse* of the cart shop's repair interaction** (same prompt, same wrench-hit, same
  "pay to skip" button), not a second implementation. T's rule: ship one repair grammar.
- **Do not stack.** On a shift where the cart needs gas and the washer breaks, the crew has two chores; that is
  fine once, annoying every shift. The rolled breakdown is therefore **skipped if the cart is already out of fuel
  or in the shop**, and the cart's repair prompt is suppressed during a machine breakdown.
- **Electric carts and the Service plan stack cleanly:** both are "pay once to stop a chore". They are different
  stories (a vehicle upgrade vs a service contract) and should not share a row.

---

## Part 2. The slow stretch at the end of level 1 and through level 2

### 2.1 What the ladder says

Rows are 4P, seeds 7 / 11 / 23 (`ladder-round14.md`). Level 1 = the Muni, level 2 = the Club.

| Venue | Shifts | Minutes | Cash at the last bell | Fee | Calls offered / answered (per min) |
| --- | --: | --: | --: | --: | --- |
| Muni | 4 (4/4/4) | 24 | ~$9-10k | $5,500 | 0.79-0.88 / 0.33-0.42 |
| Club | 4-5 | 28-35 | ~$111k-128k | $110k | 1.34-1.57 / 0.63-0.78 |
| Tiered | 3 | 21 | ~$1.6-1.7M | $1.32M | 2.9-3.7 / 1.9-2.5 |

Facts that match the owner's feeling:

1. **Muni:** two thirds of shifts have a stretch over 3 minutes with no call (day 1 is the worst: one call at 0:00,
   then 240 s of nothing). Calls offered are under 1 a minute; answered under 0.5. The bar is 1.5.
2. **The Muni's whole shop is cheap and bought by day 3.** Everything priced at the Muni tops out at $1,500 (the
   wide reels). With ~$9.5k in the bank at the last bell against a fee of $5.5k, the crew has bought out the
   catalogue before the promotion, and the surplus has no sink.
3. **The Club is fee-gated, not rich**, but the thing to buy there is thin. The rows that exist: the Back return
   ($12k), Covered bays ($8k), the Bucket machine ($400), Industrial ball wash ($6k), the snack-shed tiers
   ($200-$2,000). Everything else at Club prices is a hundred dollars or so. The big decisions (bays, the pond
   tube) are one-off and quickly done. A crew that is up to $100k at the end of the Club has done all of it.
4. **Club shifts have one 190-250 s no-call stretch each chain** and the Muni's quiet is worse. The rate and the
   gaps are the slowness; the cash is just where it shows.
5. **Solo has a separate wall: Gary.** 1P never passes the Muni huddle on all three seeds (14/14 days, the
   `huddle` goal never done), fails the Club seal 13-20 shifts, and a solo crew that misses the inspection "has
   nothing to do except replay the day" (ladder finding 1).
6. **The huddle is the confusing part.** The owner names it as the cause. It is the first thing a new crew must
   *understand* (gather round the return when Gary arrives, 8 m ring, GARY 3-2-1), it is the first thing that makes
   the report fail a goal, and at 1P it is the thing the bot cannot do. A reader who does not know what the huddle
   asks for sits in a dead stretch, with money in the bank and nothing to point at.

> G: "It is not that there is no content. There is no content *at the moment the crew is idle with cash*. The
> first two venues give you the fewest calls in the game exactly when the player is figuring out the rules."

### 2.2 What the other lanes already cover

| Lane | What it adds in this stretch | Gap that remains |
| --- | --- | --- |
| **Cart shop (gas level 1, repairs level 2, electric carts)** | A new *place to go* in level 1 (the pump) and a new job in level 2 (repairs); an upgrade the crew can chase; a small cash sink. | Only touches the cart. Only helps crews who are driving. Nothing for the Rats on foot. |
| **Second cart** | At $300k (Stadium) it lands far *after* the slow stretch. | Not in level 1 or 2 at all. |
| **ATV** | A new vehicle to buy and drive. If it unlocks in level 2 it is the headline cash sink. | One more thing to buy, still no event, and the Gary huddle stays confusing. |
| **Gold Rush (round 14, Muni day 3 and Club day 2)** | Calls in the exact dead stretch. | Bot never answers it; humans' reaction is unmeasured. Keep it. |

So the cart lane gives the crew a vehicle-shaped answer. The panel's gap list is: **a reason to stop and watch, a
reason to spend on the Rats rather than the cart, an event on the dead days, and a better huddle.**

### 2.3 Recommendations (ranked)

All of these are small, reuse a shipped pattern (Tournament, Gold Rush, the beacons, the caddie cart), keep one
centre text at a time, and are crew-wide. Prices are base (solo) prices, x2.2 at 4P.

| # | What | Where | Cash sink | Fun | Ease |
| --- | --- | --- | --- | --- | --- |
| 1 | **Make the huddle a gift, not a test.** A day-1 "Gary arrives" cue: a gold ring on the ground at the return, a one-line prompt "Stand in the ring!", a visible count of Rats inside (3/4), and the pass screen shows "Huddle: 3/4 in the ring, he saw you" so the miss has a face. Solo: the ring needs only the one Rat. | Muni day 1-4, Club | none | **High** (turns the biggest confusion into a clear, cheerful beat) | **Easy** (UI and text only, reuse `HUDDLE_R`; no economy change) |
| 2 | **"Rat Cabin" / lounge: the unlock of cosmetic and silly toys.** A new shop row, one tier per level: a hat stand, a radio, a mascot, a flag pole. Each is a one-off $200-$3,000 crew-wide toy that does a small joke (hats on the crew, a radio that plays one tune, a mascot that waves at customers). | Muni from day 3, Club | **Yes**, a few thousand dollars | Medium-high (toys are this game's currency) | Easy to Medium (models + one line each; no logic) |
| 3 | **Practice Range (a minigame).** A bay beside the crew bays with a target ring: hit the ring 3 times in a row, the next ball is worth $X more for 20 s. Shown as a visible score above the bay. Pairs with Hit the Cart. | Muni day 3+, Club | none (earns) | **High** (the one thing a Rat can *do* between calls) | Medium (reuses the bay swing and a ring) |
| 4 | **Lost-and-found / Pro-shop window.** At the Club, a window where a regular drops off a lost item (a ball, a hat, a hat that is a ball). Return it for a tip and a line; Site 13 and Dimples sometimes show up. A call, once a shift, in the dead stretch. | Club, 1 a shift | none (earns) | Medium-high (comedy; the owner's firm call is that Site 13 and Dimples are the comedy) | Medium (reuses the Gold Rush call + beacon) |
| 5 | **A "Spruce up" shop row: paint, bunting, sign upgrades.** Spending cash makes the range *look* different and lifts Curb Appeal by a small, permanent amount (not a big number). Three tiers at the Muni ($150, $600, $2k), two at the Club ($10k, $50k). | Muni, Club | **Yes**, the main sink | Medium (visible, owner-positive) | Easy (mostly art; reuses the Curb Appeal fixture) |
| 6 | **The ATV as the Club's headline buy.** If it can be bought in level 2, give it a price that uses the surplus ($20k-$60k at 4P): it should be the thing the crew saves up for at the end of the Muni. | Club | **Yes** | **High** | Cart lane (already building) |
| 7 | **Shop-day (Sundays): the crew votes on one free upgrade, for a day.** A one-day "trial" of a high tier (the Brent wash, the blimp). Cash never decreases; it is a taster that shows what the next buy does. | Muni day 4, Club | none | Medium | Medium |
| 8 | **Service plan (from Part 1).** The first thing in the shop that costs a "shift of income". | Club | **Yes** | Low (it is a choice, not a fun) | Easy |

**Ranked by fun (highest first):** 1, 6, 3, 2, 4, 5, 7, 8.
**Ranked by ease (easiest first):** 1, 8, 5, 2, 6 (other lane), 3, 4, 7.
**Recommended order to build** (fun x ease): **1, 5, 2, 3, 4, 8, 7.** The ATV (6) is a given; the cart lane owns it.

**The panel's one-line summary for each:**
- **#1, the huddle gift.** The only item here that fixes the thing the owner named. Do it first. A clear ring, a
  count, and one line of feedback. Nothing else on the list matters if the first Gary visit is a mystery.
- **#5, Spruce up.** The simplest real cash sink: visible, permanent, no ongoing cost, and it raises the thing the
  Board already shows (Curb Appeal).
- **#2, the Rat Cabin.** Cheap toys are the game's voice. Four rows of silly things that do nothing useful but make
  the crew laugh are worth more than a fifth tier of the washer.
- **#3, Practice Range.** The only activity on the list a Rat can do *on foot* in the quiet minutes.
- **#4, Lost-and-found.** Fills the 3-minute no-call gap with a call that is a joke, not a chore.

### 2.4 What not to do about the slow stretch

- **Do not raise the Muni or Club fees to soak up the cash.** The ladder has the fee already at 1.0-1.8x of the last
  bell, and the climb is 113 min at 4P. A higher fee is a longer slow stretch.
- **Do not lengthen the Muni to add content.** It is already four shifts of 6 minutes; the slow part is the call
  rate, not the clock.
- **Do not solve idle cash with upkeep.** (Part 1, 7-0.)
- **Do not add a second Gary check in the Muni** to give the crew something to do. Make the one check legible.
- **Do not add anything the first shift of the Muni needs to explain.** Muni day 1 already has the checklist.

### 2.5 Votes on Part 2

| Question | G | E | M | L | T | C | Q | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Fix the huddle clarity first | Y | Y | Y | Y | Y | Y | Y | **7-0** |
| Spruce up (a visible cash sink) | Y | Y | Y | Y | Y | Y | Y | **7-0** |
| Rat Cabin (silly toys) | Y | Y | Y | Y | Y | Y | Y | **7-0** |
| Practice Range minigame | Y | N | Y | Y | N | Y | Y | **5-2** (E: balance; T: a new hot file) |
| Lost-and-found call | Y | Y | Y | N | Y | Y | Y | **6-1** (L: the pro-shop window is a new prop) |
| Raise fees to soak cash | N | N | N | N | N | N | N | **0-7** |
| ATV as the Club's headline buy | Y | Y | Y | Y | Y | Y | Y | **7-0** (the cart lane owns it) |
| Service plan | Y | Y | N | Y | Y | N | Y | **5-2** (M, C: only if it is optional and cheap) |

---

## Verdict

1. **No running costs, ever.** 7-0. Electricity, maintenance and rent are a chore tax on a game whose Upkeep is
   already a bonus. "Electric" stays a reward: it removes a chore.
2. **If anything breaks, make it a three-machine event, at most one a shift:** washer, bucket filler, kitchen.
   A 5-10 s fix, auto-repair at 45 s, optional pay-to-skip at ~15% of a shift's income, and a Service plan to opt
   out. Reuse the cart shop's repair interaction. Off in bosses, Gary visits, Promotion Day and a venue's first two
   shifts.
3. **The cart shop is the right amount of upkeep for a vehicle.** Do not duplicate it for machines; make electric
   carts the pattern (pay once, lose a chore, no downside).
4. **The slow stretch is clarity first, sinks second.** Fix the Gary huddle (a ring, a count, a plain pass screen),
   then add visible cash sinks (Spruce up, the Rat Cabin toys, the ATV) and one on-foot activity (Practice Range).
5. **Never** raise fees to absorb cash, add bills, or add anything that can stop a solo crew.

> G: "A range where the machines talk back is a game. A range that sends you a bill is a job."
