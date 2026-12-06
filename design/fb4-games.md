# fb4 games: the pump and repair minigames (wave 4, minigames lane)

## What the owner said

> "The mini games for filling the gas and for repairing the carts is they should be more involved. Right now, they like
> basically are done by clicking individually, which is kind of sucky. ... make the mini games more fun is the first
> thing that I want to say."

The owner's top priority this wave. Before: GAS was "hold A while a needle swings" (the can the same), FIX was "tap A as
the wrench passes the green, once per bolt", eight times.

## Fun council (short pass)

The bar for every pick: more involved than one button on a timer; full Xbox pad (sticks, triggers, rhythm); also mouse
and keyboard; readable on a TV; seconds, not minutes; easy, fun co-op for 2-4 Rats on one cart; keep PERFECT fill =
TURBO and "a clean fix fixes faster"; the server stays authoritative and rate-limited.

### The pump: three sketches

| # | Design | For | Against |
|---|---|---|---|
| P1 | **Hand pump with a pressure dial.** Work the handle up and down (stick up/down, or LT, RT in turn). Each half-stroke adds pressure; pressure drains as it flows. Low: a trickle. Green: double flow. Over the red: the hose kicks off for a moment and the pressure dumps. | A physical, rhythmic action; the skill is *keeping a steady beat*, not reacting to a needle. Mashing is punished (fun tension), dawdling still trickles (never a softlock). Maps to every device: stick, triggers, W/S, a mouse drag. | Needs a pure pressure model and tuning. |
| P2 | Alternate triggers to a metronome light: LT on the beat, RT on the off-beat. | Pure rhythm, great on a pad. | Keyboard and mouse alternation to a beat feels like a typing test; a metronome on a TV is hard to read at a glance. |
| P3 | Analog throttle: hold RT, keep the flow needle in the green while the line pressure wanders. | Analog feel on a pad. | Keyboard has no analog input; it is still "hold one button", which is what the owner called sucky. |

**Pick: P1**, with P2's trigger alternation folded in as a second way to work the same handle (LT = handle up, RT =
handle down). A steady two strokes a second sits in the green; three and a half a second blows the hose off twice in six
seconds. The report shape to the server is unchanged (`{ secs, sweet }`: seconds of flow and seconds of it in the
green), so `gasFlow`, the rate limit and the PERFECT rule stay exactly as they were.

### The repair: three sketches

| # | Design | For | Against |
|---|---|---|---|
| R1 | **Damage spots.** A worn cart shows 1-4 damage spots on a drawing of it (one per quarter of wear), each its own little job: a **DENT** (a ring closes on it: press A as it lands), a **LOOSE BOLT** (spin a stick round, either way), a **FLAT TIRE** (jack it up: LT, RT in turn). A crew spreads over the spots by itself. | Variety: buttons, sticks and triggers in one repair. Co-op is natural: "you take the tire, I'll get the bolt". A beat-up cart is visibly more work than a dented one. | A new server job model (which spot, how far along). |
| R2 | Whack-a-rattle: rattles pop up around the engine bay; aim with the stick and hit A. | Lively. | Aiming on a TV across a small canvas is fiddly; one action again. |
| R3 | Torque the bolts: spin each bolt to a click, stop before it strips (over-torque). | Tactile on a stick. | One action repeated eight times: the same complaint as before, with a stick. |

**Pick: R1.** Each spot is three clean steps (a sloppy step counts half), so a clean fix is quicker; quality per kind:
a knock on the ring is clean, off it sloppy; a bolt turn in 1.1 s or less is clean; a trigger swap within 0.6 s of the
last is clean. The broken-machine breakdown (`breakdownrules.js`, three "wrench turns") now uses the same bolt spin, so
the old timed-tap wrench is gone everywhere.

## What I built

- `web/js/garagegames.js` (new, pure): the pump's pressure model (`pumpStep`, `strokeStep`), the bolt spin tracker
  (`spinStep`: either direction, a centred stick keeps its angle so W, D, S, A in turn spin it too), the jack
  (`jackStep`), the dent ring (`ringPhase`, `knockQ`) and the co-op spot picker (`pickSpot`). Pinned by
  `test/garagegames.test.mjs` (rhythm vs mashing vs dawdling, fill time, the spin on stick and keys, the jack, the
  ring's window, four Rats over four spots).
- `web/js/garagerules.js`: the repair job, shared by client and server: `repairJob`, `spotCount`, `spotKinds`,
  `repairTurn`, `jobWear`, `jobFor`, `spotDone`, `jobDone`. The old `fixAmount` / `fixWear` / `fixTurn` /
  `FIX_GOOD` / `FIX_OK` are deleted. Also `flowOf` (the pump's flow, used by `gasFlow` and the card), `tallyAdd`
  (the PERFECT tally, `crew.mjs gasInput`) and `gasBank` (below).
- The pump's rate limit is now a small bank of real time (`gasBank`, used by `gasInput` and `canInput`): two reports
  that land together both count in full, and a Rat can never claim more pumping than the time that passed plus
  `GAS_SLACK`. The old per-report cap (`since + GAS_SLACK` on every report) trimmed bunched honest reports and let a
  liar claim the slack again on every report.
- `web/js/garage.js`: rewritten in the same overlay style. One `gather()` turns pad, keyboard and mouse into one frame's
  gestures (handle height, stick vector, side, act, next spot); each game reads only those. Hints name every button
  through `bindings.js` (`btn` / `PAD`), never a hard-coded key.
- `server/crew.mjs fixInput`: the report is now `{ cart, spot, q }` (the only shape change). It runs `repairTurn`, stores
  the job on the cart (`c.rep`), and the snapshot carries it (`cartWire` `rep`, only while a repair is in progress) so
  the whole crew shares one job. Same rate limit (`FIX_GAP`), same `fixed` event and mud wipe.
- `bindings.js`: context `garage` ("Pump and repairs") with `gpump`, `gspin`, `gjack`, `gknock`, `gspot`, `gleave`;
  `controlsui.js` gets a sixth page, "Pad: pump, repairs", and the keyboard page five columns.
- RR_DEV only: `POST /api/dev/crew { carts: [{ fuel, wear }] }` sets the carts' tank and wear when the crew's first shift
  starts (`crew.devCarts`), so the checks can start at the pump with a beat-up cart. `cdpkit.devCrew` passes it.
- `main.js garageCart`: the pump serves the nearest cart that *needs a job*. A sound cart parked nearer the pump used to
  hide a dented one (the old dent and turbo flows parked beside the pump and got the wrong cart).
- `scripts/flows.mjs`: `garageBot` (plays the card like a player from `rr.garage.debug()`, by real key events or the fake
  pad), the gas / dent / turbo flows moved onto it, and a new `shop` flow.

## "Card says LIKE NEW, server says DENTED", for good

The card and the server both count every step with `repairTurn`, from the same job (`c.rep` rides on the snapshot).
`jobWear` keeps the wear at or above `WEAR_MIN` (DENTED) until the last spot is done, then it is exactly 0. On top of the
shared sum, the card never declares the fix itself: it shows my steps at once, takes the server's job as it is once the
server has had time to see them (0.9 s after my last report), and shows ALL TIGHT only when the server's wear is 0. A
refused report (jitter under the rate limit) can only make the card catch up to the server, never run ahead of it.
`test/garage.test.mjs` replays every wear from 0.02 to 1.00 with four clean/sloppy mixes against the real `Crew` and
asserts card == server after every step, and that 0 comes exactly when every spot is done.

The pump had the same class of bug, and it showed up in headless Edge under load: the card summed its own flow and
called the tank FULL while the server, having trimmed a bunched report, held 0.89. Now the pump card's gauge stops at 97 %
until the server's fuel (or my can, from the snapshot) says full, the pump keeps working until then, and PERFECT is
read from the server's TURBO on the cart. Together with `gasBank`, honest pumping is never trimmed in the first place.

## Controls (for the coming controls pass)

| Game | Pad | Keyboard | Mouse |
|---|---|---|---|
| Pump (tank and can) | Left or right stick up and down; or LT, RT in turn | W / S (or Up / Down) in turn | Drag the handle up and down |
| Dent | A | Space (also E, Enter) | Click |
| Loose bolt (also a broken machine) | Either stick round, either way | W, D, S, A (or arrows) round in turn | Drag circles round the bolt |
| Flat tire | LT, RT in turn (or left stick left, right) | A / D (or Left / Right) in turn | Drag side to side |
| Next damage spot | LB / RB, D-pad left / right | Tab (Shift+Tab back) | Click the spot on the cart |
| Menu card (GAS / FIX) | D-pad or left stick, A | A / D or arrows, Space / Enter / E | Click |
| Leave | B | Esc | |

Opening the shop is unchanged (Use: RT / click at the pump).

## Judgement calls

- **Either-way bolts.** Righty-tighty only would be more "real", but a casual crew on a sofa will spin it the wrong way;
  the easier option wins. A reversal resets the turn in progress (stick jitter under 0.05 rad does not).
- **Sloppy still counts.** A missed knock or a slow turn is half a step, never zero: nothing can stall a crew.
- **Dawdling still fills.** Under the green the pump trickles at the old 1x rate; only the kick-off stops it, for 0.8 s.
- **Spot kinds come from the wear** (`spotKinds(w0)`), so the same job always has the same spots on every screen with
  no extra server state, and a beat-up cart (4 spots) always has a dent, a bolt and a tire.
- **Co-op assignment is automatic**: each Rat starts on the first free spot from their place among the Rats at the shop
  (`pickSpot`), skipping spots a mate is on (`rep.by`); LB / RB / Tab / a click move on. Pumping co-op is unchanged: every
  Rat on the pump adds to the same tank, and the card says "+1 RAT PUMPING".
- **Keyboard spot switch is Tab**, not Q / E: E is an action key in the coming console/PC map (the lead's note), and
  Q / E paging would collide with it. Logged for the controls pass.
- **Wear falls with every step** (not only when a spot is finished), so the gauge and the cart's speed reward progress.
- **The breakdown's three "wrench turns" are now three bolt spins**, so there is one repair vocabulary. Its server rule
  (`mend`, `HIT_GAP`) is unchanged.

## Checks

- `node --test test/`: all green (1584 + the new tests).
- `node scripts/flows.mjs --only shop` (headless Edge, RR_DEV, `club4` preset, carts at fuel 0.3 / wear 0.95):
  - keyboard: the pump fills the tank in 3.6 s with a steady rhythm, never kicks off, PERFECT (TURBO); four damage spots
    (tire, dent, bolt, tire) fixed in 9.4 s; ALL TIGHT only once the server agrees; the card closes after.
  - pad (fake standard-mapping pad, sticks / triggers / A only): the same, 3.9 s and 9.2 s.
  - crew of two (keyboard + pad) on one beat-up cart: each on a spot of their own, both did steps, fixed in 3.2 s.
  - 0 page or server errors.
- Shots: `design/shots/fb4-games-{menu,pump-key,pump-pad,fix-dent,fix-bolt,fix-tire,done,coop,can}.jpg`.

## Perf

The overlay is built lazily on first open and `tick()` returns at once while it is closed: no per-frame cost in play.
Open, it is one 2D canvas redraw a frame (as before) and no DOM writes.

The machine was heavily loaded by other lanes' runs the whole time (the same base tree measured 38 / 69, then 48 / 140,
then 110 / 419 on cart-muni within an hour), so the frame times below are noise-bound; the draw calls, which do not depend
on load, are the like-for-like check. Back to back, base (04d2662, a scratch worktree) then this branch, 30 s, `--calls`:

| scenario | base p50 / p95 ms | fb4-games p50 / p95 ms | base calls | fb4-games calls | errors |
|---|---|---|---|---|---|
| cart-muni | 47.9 / 140.2 | 38.6 / 125.3 | 387 | 381 | 0 / 0 |

Earlier 40 s runs (cart-muni, cart-club): base 38.2 / 69.1 and 47.0 / 87.6; this branch 40.1 / 127.2 and 40.0 / 196.7,
0 errors in all. The scene-group draw counts match group for group (the cart, crowd and scenery groups are identical): the
shop adds nothing to the 3D scene, and nothing runs per frame while its overlay is shut. The one per-frame change in play
is `garageCart` filtering the carts by `garageJobs`, which only runs when a Rat is standing at the pump.
