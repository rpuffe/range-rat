# fb2-armour: hard hats that work, and the mattress

**Owner said:** "the hard hats should be much better, like they protect from one hit, or maybe you lose only half your
balls. people got pissed when they had 60, then they lost all of them at once. Maybe we have an additional upgrade
where the players have a mattress taped to them for protection, something more absurd."

## For other lanes: ONE shared hit function
`armourHit({ carried, hat, mattress, lastSaveT, now })` in `web/js/armourrules.js`. The server's `Crew.knockDown(p, by)`
calls it, so **anything that hurts a Rat must call `this.knockDown(p, by)`** (balls, cart, Gary, MOW-E already do; the
washer lane's knife hits should too, e.g. `this.knockDown(victim, 'knife')`). It returns the armourHit result
(`{ kind: 'bare'|'hat'|'mattress'|'boing', saved, lose, keep, downSecs }`) and pushes a `knock` event carrying
`armour` (and `lost`). Never set `p.down` or empty `p.pocket` by hand for a hit.

## The rule (judgement call: both ideas, combined)
| Armour | A hit does |
|---|---|
| nothing | floors you 2.2 s, every ball spills |
| Hard hats (35) | floors you 1 s; **at most half your balls spill, rounded down** (60 keeps 30; 1 ball keeps its 1) |
| Mattress (5000, Club on, needs hats) | **the first hit every 12 s does nothing: BOING**, no fall, no spill, no mud, no knockdown stat. A hit inside that window costs 25% of your balls and a 1 s get-up |

- Why half-and-always for the hat (not "absorb one hit, recharge"): a casual crew needs the rule to be readable in one
  line and never to fail silently, and the owner's actual complaint was losing all 60.
- Why a 12 s window for the mattress: it saves you from a stray ball but not from standing in the line of fire; it also
  makes a BOING a visible event, not a permanent shield.
- A cart, Gary or MOW-E still on top of you after a BOING gets 1.5 s of quiet (`BOING_GRACE`), else the same overlap would
  knock you the very next tick and the mattress would be pointless against them.
- The mattress needs the hard hats first (`needs: 'hardhat'`: the row is hidden until the hats are owned; and
  `armourOf` ignores a mattress without hats, so a stray save can't give a half-armour state).
- **No speed penalty.** It would need the server's walk-bound check, the client's movement and the sprint bar to agree for a
  joke; the look carries the comedy. Skipped on purpose.
- Price 5000: between "The new wing" (4000) and "Covered bays" (8000), a Club purchase with a few Club days of cash, well
  under the 15 000 second cart. The three bots that skip ahead have it in their starting upgrades.

## What shipped
- `web/js/armourrules.js`: constants, `armourHit`, `armourOf`, and both shop rows (`HARDHAT_ROW`, `MATTRESS_ROW`) so the
  text is built from the same numbers the rule uses. `sim.js` lists them in the shop and `perks().armour` carries `{hat, mattress}`.
- `server/crew.mjs` `knockDown`: partial spill (the pocket keeps `keep`, its weight scaled to match), BOING path, event.
- Client: `BOING!` pink float + a spring sound (`SFX.boing`) on a save, `CLONK!` on a hat or mattress hit with
  "Dropped N, kept the rest." for the Rat hit; the mattress is one merged mesh (two ticking-striped slabs and a duct-tape
  band, shared geometry, visibility toggled only on change) on every Rat, rigged and classic. No per-frame cost.
- Shop text (hats): "A hit drops at most half your balls (60 carried keeps 30) and you are back up in 1 s, not 2.2. Goes CLONK."
  (mattress): "Every Rat gets one front and back. The first hit every 12 s does nothing: no fall, no spill. BOING. A hit
  inside that window drops 25% of your balls."
- Tests: `test/armour.test.mjs` (the 60-with-a-hat-keeps-30 case, odd counts, the mattress window and grace, the shop row
  gating, the text matching the numbers, and the real `Crew.knockDown` path). `test/hardhat.test.mjs` updated: the hat's text changed.

## Left / notes
- Only the Rat model look of the rigged mattress is untuned (sized from the vest's shell); the classic fallback is exact.
- Presets regenerated (bots do not buy the mattress; the chain's saves come out without it, so a tester buys it at the Club for 5000).
