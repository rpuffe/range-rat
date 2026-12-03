# Owner feedback lane: pacing (the slow end of level 1 and level 2)

Owner: "It also got a bit slow at the end of level 1, and level 2. Where we had a ton of money, but no cool stuff to do."
Source: `design/council-upkeep.md` Part 2. Items shipped one at a time. (Notes are filled in as each ships.)

## 1. Spruce up (the visible cash sink)
Built: shop row `spruce` (`web/js/spruce.js`, view `web/js/views/spruce.js`), five crew-wide tiers, each visible on the range:
paint (white posts and rails on the yard fence, $100), bunting ($350), flower beds ($900) from Muni day 3/4; lamp posts along
the lot path ($4,000) and a fountain in the yard ($8,000) from the Club. Prices are x priceScale (x2.2 at 4P).
Judgement calls: purely cosmetic (the panel said "small Curb Appeal lift" but Curb Appeal is mud on fixtures, a permanent
term would make Upkeep unlosable for a rich crew); the Muni tiers total $1,350 base ($2,970 at 4P) so all three fit the 4P last-bell
surplus (~$4k) and never gate the promotion; each tier is built only when owned (zero cost for a crew that never buys), then one
InstancedMesh or merged mesh; the only per-frame work is the fountain's 24 spray points. No upkeep, no decay, nothing for solo to do.
Shots: `design/shots/fb-pacing-spruce-fence.jpg`, `fb-pacing-spruce-fountain.jpg`. Tests: `test/spruce.test.mjs`.

## 4. Practice Range bay minigame
Not built. The coordinator moved it to a new `golf` lane (the Rats' own golfing and pay-for-accuracy). Nothing of it exists here.
