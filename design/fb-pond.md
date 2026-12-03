# fb-pond: the pond dive (owner feedback)

## Item 2: "if you are in the pond, you shouldnt get hit by a ball"
**Built.** `server/crew.mjs`, ball-vs-player loop: a Rat (or helper) with `p.diving`, `p.creekDiving`, or standing inside the pond circle (`inPond`) is skipped, so a ball passes through (no knockdown, no spill, no bounce). Checking `inPond` as well as `diving` closes the one-tick gap before the server flags a Rat as wet.
**Judgement calls.**
- The creek dive counts as "under water" too: same rule, same reason.
- Other knockdown sources (mower, cart, Gary's cart, customers falling off the deck) are NOT gated. Carts and Gary can't enter the pond (they're stopped at its edge), the mower's pond pass already drops its own pocket, and the owner only asked about balls. `knockDown()` itself is unchanged.
- Balls that land in the pond still sink as before.
**Test.** `test/scuba.test.mjs`: "owner feedback: a ball through a Rat in or under the pond ..." (fails without the fix).
