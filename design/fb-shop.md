# Feedback lane `shop`: the machine shop

> "In level 1 at the end, we should have a machine shop for the golf cart, so we can repair it and add gas. Level 1
> should be just gas, then level 2 we add the repair. This should be a minigame similar to the kitchen. maybe we add an
> upgrade from gas carts to electric so we dont need to do the fill up minigame."  (owner)

Rules live in `web/js/garagerules.js` (pure, tested in `test/garage.test.mjs`). The minigame overlay is
`web/js/garage.js` (the kitchen's style), the pump in the world is `web/js/garageview.js`. The server side is a small
block in `server/crew.mjs` ("the machine shop"): `gasInput`, `fixInput`, `wearAndFuel`, `wearCart`.

I called it the *garage* in code (the upgrade shop already owns `shop` in `sim.js` and `test/shop*.test.mjs`).

## Item 1: gas (Level 1, late)

What it is:
- From **Muni day 6** (`GARAGE.GAS_FROM_DAY`) the picker carts burn gas, and a pump island with a canopy and a GARAGE sign
  stands between the two cart spots. From the Club on, gas is always on.
- A full tank is **80% of a shift of steady driving** (`BURN_SHIFT`). A cart that is standing still burns nothing. The
  tank is **full every morning** (the night crew fills it), so a normal shift never needs the pump; a driver who lives in
  the cart meets it near the bell.
- A low tank (< 25%) slows the cart; an empty tank **limps at half speed**. It never stops, so it can never softlock a
  crew, and the pump is a few metres from the cart park anyway.
- Ⓐ at the pump (on foot, or sitting in a parked cart) opens the **pump minigame**: hold Ⓐ to pump. A pressure needle
  swings; flow doubles while it is in the green. The pump clicks off at full. **A perfect fill** (most of it earned in the
  green, and a real fill, not a top-off) gives the cart **10 s of turbo**.
- 1 to 4 players: every Rat who stands at the pump pumps into the same tank, so four Rats fill it four times as fast.
  The server only takes small rate-limited reports ({cart, secs, sweet}): a lying client is capped by elapsed time.
- Text: one centre line each, all 8 words or fewer, through the `toast` arbiter: "Tank is low. Garage is by the shed.",
  "Out of gas. Limping to the garage.", "Perfect fill. Turbo for ten seconds." The pad prompt and the HUD chip are not
  centre text.

Judgement calls:
- Day 6 is "late in level 1": the cart arrives on day 3, the Muni's promotion is after day 7 or so.
- Fuel resets each morning, not carried over: a gas chore across overnight would be a tax.
- The pump sits next to the cart park rather than across the field: a parked cart is already in reach, so the break is
  15 seconds, not a trek.
- Autopilot carts (Stadium) do not burn gas: gas only runs in `driveTo`, which only a Rat's cart goes through.

## Item 2: repairs (Level 2)

- From the Club on, carts take **wear** (0..1): a **crash** (blocked by an obstacle faster than 4 m/s, at most one a
  second) +0.08, running over a Rat or helper +0.04, MOW-E's shove +0.10. The Muni never wears carts.
- Wear makes the cart **rattly, not broken**: at full wear it is 35% slower. One centre line when it goes rough
  ("Cart is rattling. Visit the garage.").
- Ⓐ at the pump opens the same overlay; if the cart needs both, a two-card menu (GAS / FIX), like the kitchen's.
  **Fix**: tap Ⓐ as the wrench crosses the green. A clean turn clears 12.5%, a slipped one 5%. Eight clean turns clear a full
  wear. Wear is kept day to day (it is not reset overnight), because a repair with no memory is not a job.

## Item 3: electric carts

- A new crew-wide row **"Electric carts"** (`up.electric`, $3,000, from the Club). It turns gas off for every cart: no
  burn, no pump minigame, no tank gauge. The garage keeps its wrench for repairs.
- At the Muni there is no electric row (`minVenue: 1`), so level 1 is gas only, as the owner asked.

## Notes
- Tests: `test/garage.test.mjs` (rules, and the real `Crew`: burn, pump, limp, perfect fill, electric, repairs, the Muni
  never wears, the morning fill).
- Shots: `design/shots/fb-shop-pump.jpg` (the pump in the world, with the prompt), `fb-shop-gas.jpg` (the pump overlay),
  `fb-shop-menu.jpg`, `fb-shop-done.jpg`.

## Item 4: the breakdown event

> Owner (via the coordinator): "The owner wants a breakdown event too", spec = the fun panel's verdict in
> `design/council-upkeep.md` (Part 1, ranked recommendation 2 and 3).

Rules: `web/js/breakdownrules.js` (pure) and `test/breakdown.test.mjs`. Server: `stepBreakdown`, `mendInput`, `mendPay`
in `server/crew.mjs`. The overlay is the shop's own (`garage.js` grew a "machine" mode), the smoke is in `garageview.js`.

- **Three machines only**: the ball washer (hand crank and auto), the bucket filler, the kitchen's auto-peeler (the
  conveyor too). Only machines the crew owns can break. **At most one a shift**, rolled for a random moment between 25% and
  75% of the shift (its own seeded stream: it never touches the game's RNG).
- **When it never fires**: before the Club (see below), in a venue's first two shifts, on a boss day (an untamed Club boss
  makes every Club day from day 3 a boss day), on Promotion Day, while Gary is on site, while any cart is out of gas, or
  while a Rat has just worked the pump or the cart wrench. If it can't fire, it tries again until 90% of the shift and
  then gives up for the day. With the **Service plan** it never fires.
- **The fix**: stand at the machine, Ⓐ opens the shop's wrench overlay: *WRENCH* (three clean turns, a slipped one
  counts half: 5 to 10 s) or *FIX NOW* (pay to skip). Any one Rat, any crew size, pad-friendly. The server rate-limits
  turns to one per 0.3 s per Rat and checks the Rat is within 3 m.
- **It repairs itself at 45 s** (shift time), so nothing can stall a crew, solo included.
- **Pay to skip**: 15% of the last shift's income, floor $10, only if the crew can pay. It is the only money that ever moves.
  No bill, no deduction, nothing taken unless a crew chooses it.
- **Service plan** (`up.service`, $6,000 base, from the Club, crew-wide like every row): one purchase, nothing breaks.
- **Text**: one centre line when it breaks ("The washer is down!", "The bucket filler is down!", "The peeler is down!",
  all 5 words or fewer) and "Fixed. Back in business." to the Rat who fixed it. The machine smokes in the world and the
  pad prompt reads "fix the washer". The cart's wrench prompt is suppressed while a machine is down (one repair loop at a
  time), as the panel asked.

Judgement calls:
- **Club on, not the Muni.** The Service plan is a Club row, and the panel said a crew must always be able to opt out, so a
  Muni crew never meets a breakdown. (The panel's "never in the first two shifts" is enforced at the Club too.)
- **No "fast fix pays a x1.1 bump" reward.** The coordinator's spec leaves it out and it touches the pay formula. The event
  stays a net-neutral chore with a choice.
- **A hand-run kitchen has no machine to break**: the kitchen counts once the electric peeler is bought.
- **What stops while broken**: the washer's hopper and crank, the filler's bucket timer, the peeler's baskets. Everything
  else (customers, pay, Gary) carries on, so a crew that ignores it only loses that one machine for under 45 s.
- Shots: `fb-shop-broken.jpg`, `fb-shop-mendmenu.jpg`, `fb-shop-mend.jpg`, `fb-shop-mended.jpg`.
