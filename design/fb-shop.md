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
