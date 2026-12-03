# fb-mowe: the MOW-E boss fight, rebuilt as a timed survival with a laser

## What the owner said
> "the mowe thing was confusing as hell. i like the lazer, but it should be maybe a time thing, not a spray thing. We should make mowe more agressive, but we shouldnt fail. but it should attack everyone"
>
> "or make it more clear how to actually defeat it" (added later)

## What was built (`web/js/mowe.js`, `server/crew.mjs`, `web/js/mower.js`, `web/js/main.js`)
The fight is **owner-directed**, so the old spray fight's tests were rewritten rather than patched.

- **A timed survival.** After the unchanged 15 s build-up the crew just outlasts MOW-E: 60 s for 1-2 Rats, 65 s for 3, 70 s for 4-5, 75 s for 6 (`BOSS.FIGHT_BY_N`). No wand, no spray meters, no HP, no plug, no cart stall.
- **No fail state.** When the clock runs out (or the bell / a clock-out comes first) MOW-E "overheats and powers down": the existing win (stamp, catcher fountain, gold, bounty, commendation, limp into the pond). `fled`/`moweLose` is no longer reachable from the fight; it stays in the code as a dormant path.
- **It attacks everyone.** A cycle is `rev -> charge -> (second charge from 50 % at 3P+) -> laser aim -> fire -> vent`. Each charge and each laser volley picks the next Rat round-robin (`nextTarget`: skips drivers, divers, Rats aloft, absent and flattened Rats). The target is in the snapshot, so the existing scan line and red screen-edge pulse show who is being hunted.
- **The laser is the star, and fair.** The aim shows flat red strips on the ground that are the real danger zone (`LASER_HALF` 0.9 m each side, 70 m long). They track the target, then stand still for the last 0.6 s (they turn solid and pulse), then fire (white-hot, 0.5 s). A Rat on a beam is knocked down with the existing knockdown (so hard hats help); nothing hurts during the telegraph; sidestepping works. The target is always on a beam, so you have to move.
- **It ramps** with fight progress: beams 1 -> 2 -> 3 (a crew of 1-2 tops out at 2), the aim tell 1.7 -> 1.1 s, the charge's rev 1.0 -> 0.6 s, charge speed 6.5 -> 9 m/s, the vent window 4.5 -> 3.5 s. Solo and duo get a 20 % longer tell and a 15 % longer vent; the encore is 10 % faster with a 10 % shorter tell.
- **One obvious way to win sooner (the vent).** After every volley MOW-E overheats for ~4 s: a big orange hatch glows on its back under a tall light pillar, the Board and the HUD clock turn orange (`VENT OPEN`), and the first time the centre says "It's overheating! Hit the glowing vent!". **A golf shot** (any ball a Rat has hit from a bay, in the air or rolling, within 3.2 m of MOW-E and under 4.5 m high) knocks a chunk off the clock: 10 s solo/duo, 9 s at 3P, 8 s at 4-5P, 7 s at 6P (`SHAVE_BY_N`). Each Rat counts once a window and a window takes 2 hits (1 solo); then the vent clunks shut. The HUD clock flashes green with a floating "-8 s", there's a clonk, and the feed names who hit it. The Wrangler award now counts vent hits.
- **Clarity.** One centre line at the start: "Survive 60 s! Shoot its glowing vent!" (the seconds are the real length). Then the HUD countdown (top centre, "MOW-E 0:50") and the Board banner ("MOW-E · SURVIVE · 0:50" / "VENT OPEN"). The build-up's PA caption is unchanged. One more line the first time the vent opens (once a fight); later windows teach themselves with the glow.
- **Reward.** The catcher payout is the same (it vacuums resting balls within 4 m every 0.3 s as it charges, so the harvest's reward survives without a harvest) plus a **tidy bonus**: a crew with at most one knockdown a Rat earns the bounty x1.5 ("Tidy crew bonus: bounty x1.5."). A flattened crew still wins, just without it.

## Judgement calls (the owner is away)
1. **Shoot the vent, no new verb.** It's a golf game and shots are the natural verb, so no wand and no new button. Balls hit from a bay near MOW-E's arena (6-56 m out) are easy to aim, and the vent only opens where MOW-E stands, inside the near arena. A generous 3.2 m reach compensates for the aim disc.
2. **The timer is the guarantee; the vent is the shortcut.** Two hits a window are capped so a 4-Rat crew cannot finish in one window: a perfect crew wins in about 40 s of the 70 s, a hopeless one still wins at 70 s.
3. **Smaller crews get bigger chunks**, not shorter fights, since they shoot less.
4. **The dormant loss path** (`moweLose`, the red stamp, the rematch scoreline) stays in the code and tests, unreachable. Removing it touches Gary's wait, the report and the saves (shared with other lanes); a clean-up for later.
5. **The plug / meter / sidestep client code** in `mower.js` and `main.js` (`canPlug`, the meter ring) is now dormant too (nothing sets those phases or snapshot fields). Left in to keep shared-file edits small.
6. **A pocket spill still goes in the catcher** when a Rat is flattened (existing behaviour, up to 12 balls).
7. **Stale bot scripts**: `scripts/bots/boss.mjs`, `pt7a-boss.mjs`, `moweobs.mjs` and `make-presets.mjs`'s FIGHT drive the old wand fight; presets are unchanged (the save shape did not change), so I did not regenerate them. `scripts/smoke.mjs`'s crash beat now looks for the start line / win stamp instead of the loss line.

## Tests
`test/boss.test.mjs`: the spray, crossfire, plug, cart-stall, cap and loss-by-clock tests are replaced; new tests cover the timer and countdown, no failure (idle, flattened, all down, the bell), targeting everyone (round-robin and the skips), the laser telegraph/lock/fire and the sidestep, the ramp, the vent (reach, once a Rat, the cap, solo, closing, finishing the clock), the crew integration (start line, hit event, no wand), and the 8-word lines. `test/huddle.test.mjs` (no harvest/plug phases) and the three Club goldens in `test/seam.test.mjs` (the idle seeded Club run plays the new fight) are updated.

## Shots
`design/shots/fb-mowe-*.jpg`: `warn`, `start-line`, `charge-rev`, `laser-aim`, `laser-locked`, `laser-fire`, `vent-open`, `powered-down` (headless Edge, low graphics, a dev crew from the `club2` preset on Club day 3).
