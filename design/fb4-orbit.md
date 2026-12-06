# fb4-orbit: the space vacuum, the space rock, a star named Gary

Lane log for wave 4's orbit lane (branch `fb4-orbit`).

## Owner asks

- "for the orbit, we should have a space vaccuum. so we can pick up the balls in the orbital level"
- "the space rock is covering some other stuff right now too"
- "the star named gary is not super clear what we bought"

## 1. The space rock

**What was wrong:** the Orbital's washable weird thing, the space rock (`web/js/washrules.js`, venue 5), stood at x -42. That is on the Lift's platform, against the tower and on top of the spot where the plaque now goes. The endless range's piggy (x -45) had the same problem, because the Lift stands there too.

**The fix:**
- The rock moves to x -36 and the piggy to x -37. Both now sit on open grass east of the platform.
- `test/orbit.test.mjs` adds a check that keeps every weird thing from venue 5 onward clear of the platform, the tower and the tether winch.
- The rock has nothing to do with the star, which is 175 m up.

**Shots:**
- `fb4-orbit-rock-before.jpg`: the rock is the green lump on the platform.
- `fb4-orbit-rock-after.jpg`
- `fb4-orbit-rock-after-eva.jpg`

## 2. A star named Gary

**Why it wasn't clear:** the old star was a 5x7 dot word standing upright. From the range you saw it edge-on, and from the EVA you saw it from below. Nobody could read GARY.

**What changed:**
- **The letters** (`web/js/landmarks.js` `starStrokes`, drawn in `web/js/views/landmarks.js`):
  - GARY is a flat constellation over the Lift: 30 glow points and 24 faint lines, about 3.2 m letters, at y 175.
  - It faces down and is turned so it reads from the range (east of the Lift) and from the EVA.
  - Cost: one Points draw and one LineSegments draw, additive, no fog, `sizeAttenuation` off so it stays crisp at distance.
  - In endless it stays upright by the glass case, at half size.
- **The purchase reveal:**
  - `views/upgrades.js` now fires an `rr-reveal` event when an upgrade is revealed. The star listens for it.
  - The reveal tilts your view up to the star for 2 s, and Gary's PA line plays: "A star. Named Gary. I'll allow it."
  - The upgrade's look text (`upgradevis.js`) now says what you get: "GARY in stars over the Lift, and a plaque at its base". The reveal beacon is at the Lift.
- **The plaque:** a post with an angled brass plate at the Lift's base, reading "A STAR NAMED GARY" and "★ look up ★". It is hidden in endless.
- **Tests:** `test/orbitstar.test.mjs` covers the stroke structure, the size, the placement, clearance of the tower, and that the reveal happens at the Lift (and not in endless).

**Shots:**
- `fb4-orbit-star-ground.jpg`: the reveal tilt, from the range.
- `fb4-orbit-star-plaque.jpg`
- `fb4-orbit-star-eva.jpg`

## 3. The space vacuum

**The rules** (`web/js/orbit.js` `VAC`, pure):
- While you float out of the car, hold RT or left click.
- Every 0.35 s, the server takes the nearest debris piece inside a forward cone: 5 m long, 0.5 rad half-angle, plus 1.2 m right at the mouth.
- The piece goes into your bag. The dive tier's bag size (10 / 15 / 25 / 40) still caps it, and air still runs out.
- If the cone is empty, the timer stays armed, so the next piece that drifts in goes straight away.
- **The server is authoritative.** The client only sends `{t:'vac', on}`, renewing it every 0.3 s. The hold lapses 0.8 s after the last renewal, so a dropped release can't leave a vacuum stuck on.
- Rate limit: one piece per 0.35 s per Rat, whatever the client sends.

**The look** (`web/js/views/orbitvac.js`):
- A chunky gunmetal nozzle with orange fins, a flared orange mouth, a dark throat, a glowing cyan ring, a canister and a hose. It replaces the retriever while you float.
- Crewmates see the same nozzle, 1.7x bigger, in their hands. Their ring glows while they suck (`mods.orbit.r[id][4]`).
- Each piece the server takes flies from its spot into the nozzle that took it, wobbling and shrinking, then pops with a kick and a flash of the ring.
- A cone of pale motes streams into your mouth while you hold.

**Sound** (`web/js/sfx.js`):
- `vacLoop`: band-passed noise plus a low hum, with a rush that rises on each pop.
- `vacPop`: a rising tone and a click per piece, pitching up through a run.
- Both play on a new `suitBus` that skips the EVA's muffle filter, because the vacuum is in your own suit.

**Cheap:**
- One InstancedMesh holds 12 flying pieces.
- One Points cone holds the motes: 36, or 14 on Low. It is only drawn while you hold.
- Materials are shared. No lights, and nothing is allocated per frame.

**Judgement calls:**
- **The one-at-a-time grab is retired.** The server ignores `{t:'grab'}`. Holding the vacuum does everything a click did, and two ways to do one job is worse. The binding label now reads "Grab; EVA: vacuum (hold)", and `design/controls.md` has a Space vacuum row.
- **Reach is 5 m, and the bag is still the limit.** The Orbital is limited by supply: debris drifts up at 1 piece every 12 s, plus 10% of shots, and the tether winch takes 1 every 8 s. So a faster pickup mostly makes a trip feel good, and the shift length barely moves.
- **No Vacuum Mk II.** A bigger cone would only speed up something that is already limited by the bag and the supply. The tether winch is the Orbital's crew-wide upgrade row and still earns its price, so a second row here would be a line that isn't true.

**Numbers:**

From `late11` bot runs from Orbital day 1, seed 7 (debris through the EVA / through the winch per shift):

| crew | grab: shift 1 / shift 2 | vacuum: shift 1 / shift 2 | finale opens, day 2 |
|---|---|---|---|
| 4P | 90/48, 48/23 | 92/46, 44/19 | grab T-236, vacuum T-262 |
| 2P | 83/46, 64/25 | 83/46, 56/19 | |
| 1P | 65/50, 35/14 | 66/45, 23/11 | grab T-305, vacuum T-325 |

- The Orbital still takes 2 full shifts at every crew size.
- The winch still takes about a third of the pieces, so it stays worth buying.

From a single-trip simulation:
- On a sparse sky (12 pieces), the vacuum is 1.4–1.9x faster than a perfect grab-clicker:
  - mask: 0.94 → 1.75 pieces/s
  - twin tanks: 0.89 → 1.58 pieces/s
- On a dense sky the two are about even (2.73 vs 2.88 pieces/s).
- Every trip ends when the bag is full.

**Headless Edge check** (orbital preset, me plus a mate on Low):
1. Both of us rode up.
2. The prompt read "Hold Click vacuum (0/10)   E  Ride down".
3. After 1.5 s of holding, my bag had 4 and the mate's had 5. A sweep filled mine to 10.
4. On release the nozzle closed.
5. I rode down with 10 in my pocket and banked them at the stand, leaving 0.
6. No page or server errors.

**Shots:**
- `fb4-orbit-vac-stream.jpg`: a piece in flight into the nozzle.
- `fb4-orbit-vac-mate.jpg`: a crewmate's nozzle, seen in third person.

## Hand slot (fb4-tools)

fb4-tools' three-slot hand landed on origin/main while this lane was shipping, so the vacuum is wired to it:

- The vacuum is the ball-collection slot in the EVA. The check is their `canCollect(hand)` from `web/js/hand.js`, on both the server (`server/venues/orbit.mjs` `vacuum`) and the client (`views/orbit.js`). There is no hand system of this lane's own.
- With the washer or the empty hands / knife out, the nozzle is put away, holding does nothing, and the prompt reads "Q vacuum out   E  Ride down" (button names come from `bindings.js`).
- Crewmates only show a nozzle when their own slot is ball collection.
- Test: `the vacuum only runs with the ball-collection slot out` in `test/orbit.test.mjs`.
- Checked in headless Edge: Q -> washer -> hands kept the bag at 0 while holding; Q back to collecting and a 1.2 s hold took 3.

## Tests and perf

- `node --test test/` passes. `server.test.mjs` once flaked under parallel browser load and passes on its own.
- Perf (`xbox-stress`, 40 s): 0 errors in every run (endless, washables, boots). The machine was shared with other lanes' browsers (about 60 Edge processes), so frame times were noise: origin/main itself measured endless p50/p95 100/236 ms against the 50/89 baseline, and back-to-back runs swung 2x either way. Draw calls in endless matched (195-215 here). The vacuum adds nothing outside the EVA (its motes and flyers draw only while used); the star is 2 draws.
