# Fun Council: a cooler dive (fb2-dive)

A short council (2026-12-04), run on the owner's note: "The diving is better but need to be cooler, like a cave or
something off the side, but needs to be more interesting and entertaining. ask the fun council for more ideas."
Review and design only: the build is in `design/fb2-dive.md`. The owner's firm calls bind: pick the more fun and easier
option for a casual crew of 4, every upgrade crew-wide, one centre text at a time, never describe what isn't built.
**Wave-2 rule on top: performance on the Xbox's Edge is a hard constraint, not a score.** Anything that costs per-frame
work for customers, crowds, props or the HUD, or that needs real lights, is out before voting.

**Worked from:** `design/fb-pond.md` (the pond is already deep, with caustics, shafts, kelp, glints), `web/js/dive.js`,
`scuba.js`, `scubafollow.js`, `creekdive.js`, `design/council-upkeep.md` (format).

## The couch (seven personas, one pad each)

| Seat | Who | What they want from a dive |
|---|---|---|
| **Mo** | 8, the kid | Treasure. Shiny things. Anything that glows. Doesn't read prompts. |
| **Dre** | the competitive friend | A number to beat. "Who got the most?" Hates being gated by a teammate. |
| **Pat** | the chill parent | Pretty, calm, no stress. Short sessions. Hates timers and fail states. |
| **Sam** | the speedrunner | The fast line. Wants a route to learn and a reason to re-run it. Hates waiting. |
| **Ines** | the lore nerd | Secrets, Gary, the glass case. Reads every sign. |
| **Gran** | new to pads, 1 hour a month | One button at a time. Gets lost easily. Needs a landmark. |
| **Lee** | the solo/2P player on a quiet night | It must work with fewer than 4. Not a 4-person puzzle. |

## The ideas (14) and the cuts before the vote

Cost: S about half a day, M a day, L several. Perf: how it would run on the Xbox (A: static meshes, nothing per frame;
B: a little per-frame; C: per-frame work that scales with objects).

| # | Idea | Cost | Perf | Cut? |
|---|---|---|---|---|
| 1 | **A glowing-crystal cave off the side of the pond**, swum into through a mouth in the wall | M | A | |
| 2 | **A stash of lost balls in the cave, restocked every shift** (bigger crew, bigger stash) | S | A | |
| 3 | **A treasure chest at the back that pays the whole crew, once a shift** | S | A | |
| 4 | **A sunken golf cart** on the bed by the mouth, a landmark with the bag still in it | S | A | |
| 5 | **A secret photograph of young Gary** on the back wall behind the chest | S | A | |
| 6 | **An air pocket**: the cave's dome is a place to float up and breathe | S | A | |
| 7 | A current that carries you (a flush tunnel) | M | B | |
| 8 | Eels or fish that bump balls out of your bag | M | **C** | Cut: per-frame AI, and a knock-down mechanic nobody asked for |
| 9 | A race through rings | M | B | |
| 10 | Collect-the-colours: one crystal of each colour for a bonus | M | A | |
| 11 | A sonar ping that points at the stash | S | B | |
| 12 | A giant clam that opens on a rhythm and gates the chest | M | B | |
| 13 | Cave echo and a drip sound | S | A | |
| 14 | Night dive: the crystals brighten at dusk | S | A | |

## The vote (1 to 5, then each seat names their top three)

| # | Mo | Dre | Pat | Sam | Ines | Gran | Lee | Sum | Cost | Fun per effort |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 Cave and crystals | 5 | 4 | 5 | 3 | 4 | 4 | 4 | **29** | M | high (it is the frame for the rest) |
| 2 Daily restocked stash | 4 | 5 | 3 | 5 | 3 | 4 | 4 | **28** | S | **top**: the "come back tomorrow" |
| 3 Crew-wide chest | 5 | 5 | 4 | 4 | 4 | 5 | 5 | **32** | S | **top**: one clear goal, anyone can open it |
| 4 Sunken golf cart | 4 | 3 | 4 | 2 | 4 | 5 | 3 | **25** | S | high: it is the signpost to the cave |
| 5 Gary's photograph | 3 | 2 | 3 | 1 | 5 | 3 | 3 | **20** | S | good for a first-time beat only |
| 6 Air pocket in the dome | 3 | 4 | 5 | 4 | 3 | 4 | 4 | **27** | S | high: it is the reward for floating up |
| 7 Current | 4 | 3 | 3 | 5 | 2 | 2 | 3 | 22 | M | medium: no fail state, but it steals control |
| 9 Ring race | 4 | 5 | 2 | 5 | 1 | 2 | 2 | 21 | M | a good idea for a second pass |
| 10 Collect the colours | 4 | 4 | 3 | 3 | 4 | 3 | 3 | 24 | M | medium |
| 11 Sonar ping | 3 | 3 | 3 | 4 | 3 | 5 | 4 | 25 | S | good, but the glints and sparkles already do this |
| 12 Giant clam | 3 | 2 | 2 | 1 | 3 | 1 | 2 | 14 | M | low: a timing gate blocks Gran and Pat |
| 13 Echo and drip | 3 | 2 | 4 | 2 | 3 | 3 | 3 | 20 | S | cheap, later (no sound assets yet) |
| 14 Night dive | 3 | 2 | 4 | 2 | 4 | 3 | 3 | 21 | S | cheap, later |

Top three each: Mo 3, 1, 4; Dre 3, 2, 9; Pat 1, 6, 3; Sam 2, 7, 9; Ines 5, 1, 3; Gran 3, 4, 11; Lee 3, 2, 1.

## What the seats said (the bits that changed the build)

**Gran.** "Where is it? Put something in the pond that I can *see* from the middle." That made the sunken golf cart and the
two crystal clusters down the tunnel (glowing, unfogged) part of the build rather than a nice-to-have. A glowing light at
the end of a tunnel needs no reading.

**Dre.** "If the chest needs a teammate I will be furious. If it gives me more than my mates I will gloat." So the chest
opens for anyone, pays the **crew**, and the night's rows show everyone the same share. No gloating, no gating.

**Pat.** "No timers. I want to float up and sit in the bubble and look at the crystals." That made the air pocket a real
place (a full tank in five seconds, nothing drains while you are up there) and killed the clam and the ring race for now.

**Sam.** "A fixed route is a speedrun. A stash that moves every day is a reason to relearn it." So the stash spots are
seeded by the day, not fixed.

**Ines.** "Gary's photograph is only a good beat once." Agreed: the first chest the crew ever opens has a photograph in it
(and pays double). It stays on the wall afterwards as decoration.

**Mo.** "Is there treasure?" Yes, there is a chest, and it glows.

**Lee.** "At 1P the stash must not feel empty." The stash is 5 balls plus 2 per Rat, so 7 at 1P and 13 at 4P.

**Chair (tie-break, perf).** The cave is **one merged mesh with its light baked into the vertex colours**, unlit crystals
that ignore fog (so they read down the tunnel), one additive sprite set, and no real lights and no per-frame
allocation. It is only drawn while you are under, it is frustum-culled, and it thins out on Low graphics.

## Decision

**Build now (fun per effort, all perf class A):** 1 (the cave), 2 (a stash restocked every shift, scaling 1 to 4),
3 (the chest, crew-wide, once a shift), 4 (the sunken golf cart), 5 (the photograph, folded into the first chest),
6 (the air pocket, which is what the float-up rule gives a cave dome).

**Deferred, in this order:** 9 ring race (good for the Dre/Sam seats; needs a scoreboard line), 7 current (Sam's pick;
needs care so it never takes control away from Gran), 11 sonar, 14 night dive, 13 echo and drip.

**Cut:** 8 eels (per-frame AI on the Xbox and a new knock-down rule), 12 clam (a timing gate in a game for a casual crew),
10 colour set (a second collection rule on top of Lost & Found).
