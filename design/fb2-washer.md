# fb2-washer: the backpack pressure washer, Y hand item, the knife, and the MOW-E wash fight

## What the owner said
> We should add a backpack pressure washer by the beginning of day 3. we should be able to press y to swap
> weapons/guns/washer/empty hand. (we should have the empty hands be a knife, so you run faster with the knife out like
> in csgo, make it a cool cs go skin.) you can hit people and knock their balls, like they get hit by a ball.
>
> mowe fight is still confusing, we should make that more clear. maybe immediately after we get the backpack pressure
> washer, you fight mowey, then we have to clean it, then its happy, and we were just there to help it anyway. getting
> the backpack will trigger the mowe fight. refresh all the mowe prompts to best describe the fight, dont give any
> information thats old.

## What I built

### 1. The backpack washer (crew-wide)
- `moweSt.pack` is the crew's flag (saved with the MOW-E state, so old saves migrate: any save at Stadium or later, and any
  save that already tamed MOW-E, owns the pack). It arrives on **Club day 3, 6 s into the shift** (`BOSS.PACK_LEAD`), with
  one ALERT line ("Corporate sent a backpack washer.") and a pack sound. It is the same moment MOW-E's fight starts.
- Every Rat wears a **visible backpack** (`people.js`: `packGeo`, one merged vertex-coloured mesh per Rat, built once and
  cached with the other rig parts; `setPack`).
- With the pack the washer is the hand item: **no station grab, no hose limit** (the hose was the station's 86 m leash;
  the pack has none). The old `{t:'wand'}` action stays as a compat alias: with the pack it just swaps the hand.
- The washer sprays only while it is the hand item (`p.wand = pack && hand === 'washer'`), so every spray target (carts,
  mats, fixtures, mates, MOW-E) works unchanged, and the nozzle perks (reach, rate) still apply.
- **The hook for the boots and per-level washables lane:** `web/js/washables.js`, a pure registry (`createWashables()`;
  `crew.washables`). A later lane calls `register(id, { at, r, get, clean, on, ok })` and the spray target
  `w:<id>` reaches it through `crew.wash()` (reach, nozzle scaling, per-Rat accounting). It writes no spray code. The
  API is documented at the top of the file and covered by tests (`test/washer.test.mjs`).

### 2. Y cycles the hand item; the knife
- Y (pad) / Q (keys) -> `swapHand()` -> `{t:'hand'}`; the server owns `p.hand` and cycles **knife -> washer -> knife**
  (`hand.js`: `nextHand`). Before the pack exists there is only the knife and Y does nothing new.
- **Knife out = +17% run speed** (`KNIFE.SPEED 1.17`, in `handSpeedMul`, applied to the client's walk; the server's
  sprint allowance already has 30% headroom so it does not rubber-band).
- **The skin:** an original, code-authored "Fade" gradient (violet -> magenta -> orange -> gold -> cyan, canvas texture on an
  extruded blade, a slow shimmer), first person on the camera, and the same gradient in vertex colours on a mate's knife.
  No Counter-Strike asset or trademarked pattern is used: it is a rainbow gradient we drew.
- **The swing:** RT (pad) or click/Space with nothing in reach to pick up (keys). 0.6 s cooldown, a 0.28 s swing animation,
  a swish and a hit thud. Reach 2 m, forward arc (cos 0.2). The server picks the nearest crewmate in the arc and calls
  **`this.knockDown(victim, 'knife')`**: the shared armour function (`armourHit`) decides hat/mattress/spill; nothing sets
  `p.down` or `p.pocket` by hand. It counts as a knockdown dealt for the night's awards.
- `design/controls.md` was written by the input lane; I added the knife swing row and described the Y hand-item hook.

### 3. The MOW-E redesign (the pack triggers it, you wash it clean, it is happy)
The old fight (shoot a vent, pull a plug, a countdown, a loss) is gone. The new fight, in one sentence on screen:
**"MOW-E · GUNK 100 %"**.
1. The pack arrives (6 s in). MOW-E bursts out of the shed covered in gunk and lashing out. PA: "MOW-E is caked in gunk
   and panicking. Corporate has issued backpack pressure washers."
2. It attacks **everyone**, in turn: a rev-and-dash at the next Rat, then a telegraphed laser volley (lines, a locked
   line, then the beams). Same readable tells as before (they already worked); sidestep and you are fine. A hit goes through
   `knockDown` like every other hit.
3. Between attacks it **coughs**: it stops, no attacks, a safe window (about 3-4 s) to run in and spray. Spraying MOW-E takes
   gunk off a meter (`washGunk`); the crew's spray-seconds needed scale by crew size (30 s for 1-2P up to 100 s at 6P,
   times the nozzle rate). The meter is in the world: **16 gunk blobs on MOW-E and a bar above it**, plus the top-centre
   clock text. Each cough coughs up a few balls; at half there is one line ("Halfway. Keep spraying!").
4. **You cannot fail.** The attacks ramp over 60 s, but at a safety cap (120-135 s by crew size) or at the bell MOW-E shakes
   the rest of the gunk off by itself. (The old design also had no fail; I kept that promise.)
5. Clean: MOW-E **spins, hops and honks for 3.5 s** (happy), the PA thanks the crew, then it **becomes a friendly mower**
   (the existing tame pet: its passes bank balls, the whistle works). The crew earns the bounty and a commendation
   and the Board says "MOW-E CLEAN". "We were just there to help it anyway."
6. The Promotion Day crash (MOW-E 2.0 at the Stadium) is the same fight, a little faster, with its arrival bar.

**Refreshed text** (every one is <= 8 words and describes what the code does): the fight prompts (`wash`, `cough`, `half`,
`needWasher`, `closer`, `thanks`, `shook`), the PA lines (`rogue`, `rogue2`, `crash`, `clean`), the Board, the stamp
("MOW-E CLEAN"), the report row ("washed clean · N balls coughed up · N gold"), the eve line ("Tomorrow: Corporate ships a
backpack washer."), the "Knocked flat. MOW-E can't see through the gunk." line, the night award ("MOW-E Detailer": seconds of
spray on MOW-E), the Y/pack tips. Removed: the vent, the plug and its prompts, the pond splash, the sidestep teaching, the
survive countdown, the vent clonk/gurgle/creak/plug-heartbeat sounds, and the old award key `moweHits`.
`server/crew.mjs` still schedules the boss: `bossAt` (club: the pack lead; encore: AT; crash: PROMO_AT), Gary waits for
`bossSettled`, the Stretch now waits one second longer so Gary and the Stretch never overlap.

## Judgement calls (decide-or-flag list)
1. **Day 3 and the first six seconds.** "By the beginning of day 3" = Club day 3 (`venueDay` index 2, where the MOW-E
   boss already lives), 6 s in so the crew sees the pack arrive before the fight starts. (Earlier days: the knife is
   not offered, because it would be an empty-hand with nothing to swap to.)
2. **The knife only exists with the pack.** Before day 3 there is no Y behaviour change at all. This keeps the early
   game's balance (the knife is a speed boost and a prank) off days 1-2. Recommendation: keep it. If the owner wants
   the knife from day 1, it is a one-line change (`cleanHand`).
3. **Y shares the button with the cart** until the input lane moves the cart to LB (design/controls.md says it will):
   a tap with no cart in reach swaps the hand, a tap at a cart boards it, a hold keeps the old autopilot/drones/
   clock-out meaning. When the cart moves, the hand branch in `cartPress` becomes dead code.
4. **No fail.** The cap is 120-135 s. An idle crew sees the fight to its cap; that is the worst case (it holds the
   Stadium crowd and delays Gary and the Stretch; see the tests).
5. **Knife swing input.** There was no free pad button: RT swings when nothing is in reach to pick up; keys click/Space.
6. **Dormant code kept:** the old loss path (`moweLose`, `lostLine`, the red stamp) stays because the report and the
   rematch tests use it, but nothing in the new fight reaches it (marked DORMANT in `mowe.js`).
7. **The old pump/overheat bot** `scripts/bots/boss.mjs` still encodes the old plug/vent fight and no longer matches: it is
   a balance bot for a design that is gone. Left alone, flagged. A new bot should hose with
   `crew.wash(p, dt, 'mower')` at 3 m.
8. **Presets** (`server/presets/*`) did not change: no prices or goal cards moved, so `make-presets` was not needed.

## Tests (`node --test test/`: all pass)
- New `test/washer.test.mjs` (15 tests): hand cycle, knife reach/arc, the registry, gunk washing, no-fail, the happy outro,
  the Board and the snapshot, the 8-word rule, timing, saves/migration, the pack grant, Y in a crew, the knife via the
  shared `knockDown` (hat keeps half), spraying MOW-E.
- **Old-design tests updated or removed (`test/boss.test.mjs`)**: removed the survive-countdown, the vent window/shave,
  the vent clock-drop in a crew, the sidestep-side and the ramp-of-the-vent tests (the old design); updated every
  string (ROGUE -> GUNKED UP, TAMED -> CLEAN, the award, the eve line, the report row), `bossAt` (the Club boss is due at
  6 s), the save shape (adds `pack`), the snapshot keys (adds `gunk`, `cough`, `shook`), the crash update bar (now
  "ARRIVING"; the Club has none), and the idle-crew timing (an idle crew's fight now runs to its safety cap, so the crash
  day's Stretch may be skipped, and the Club fight no longer outlasts Gary's slot). `test/words.test.mjs` points at the new
  lines.
- `test/seam.test.mjs` goldens re-recorded for ONE cause (the backpack starts the fight 6 s in on Club day 3 and an idle
  crew's day plays differently): Club `1876559c` -> `8f52ee5`, snags-off `c5537894` -> `92d29c3f`; the Muni is unchanged.
- `test/stadium.test.mjs`'s lap fixture sets `mowe: {tame, encore}` so the encore fight does not hold the crowd in a test about
  laps.

## Perf (Low tier, headless Edge, CPU throttle 6, 1920x1080, Xbox UA; `scripts/xbox-stress.mjs --scenarios washer`)
Added a `washer` scenario (Club day 3: the seat takes the washer, faces MOW-E at 3 m and sprays for the stretch). The
other lanes' browsers and bots share this machine, so the numbers swing a lot run to run; read them as ranges:

| Build | fps | p50 | p95 | draw calls | note |
|---|---|---|---|---|---|
| before (origin/main, old fight, seat walking) | 28.3, 27.8 | 32 ms | 76 ms | 129-134 | old boss on screen |
| after, spraying MOW-E | 26.3 (profile run), 19.9, 17.9 | 36-54 ms | 79-89 ms | 121-404 | spray + gunk + packs |
| after, loaded machine (a bot swarm from another lane running) | 14.7 | 68 ms | 110 ms | 179 | same code, same scenario |

The CPU profile of the spraying run has no function of mine in its top 30 (the top is three.js `updateMatrixWorld` and
program upload, as for any scene); `pressAct`, the mower view and the knife view are each < 0.2 % self time. What I made
cheap on purpose: the spray reuses the existing 90-droplet pool (`drops`, one Points draw call, no allocation; **2 drops a frame on Low**, 4 on
High; 5 / 8 with the foam cannon); MOW-E's gunk is **one InstancedMesh of 16 blobs** whose `count` changes only when the meter moves a percent; the
bar is two planes, rewritten only when the percentage changes; the top-centre clock rewrites its DOM only when the text
changes; the knife is **3 meshes** with one shared gradient texture, moved with `position.set` (no allocation), hidden
when it is not in hand; the pack is **one merged mesh per Rat from a cached geometry**. The harness itself was hardened (it hid the tab when Edge's first-run
tabs took the front: it now closes them and disables sync/extensions); no change to what it measures.
Screenshots: `design/shots/fb2-washer-knife.jpg` (the Fade knife and the PA line), `design/shots/fb2-washer-spray.jpg`
(spraying toward MOW-E with the gunk clock and the hunt edge).

## Not done / for the owner
- The pack is a plain yellow box with a tank and a wand on the Rats. Cheap and readable; art can improve it later.
- Boots and per-level washables: the registry is the hook; nothing registers yet.
- **Owner questions** (recommendation first): (a) Should the knife exist before day 3? Recommend no. (b) Is an idle crew
  waiting up to ~2 minutes for MOW-E to shake itself clean acceptable? Recommend yes (it never fails); if it feels
  slow, drop `SAFE_BY_N` by 30 s. (c) The knife on a teammate is a prank that costs them their balls: recommend keeping
  it (it is the owner's ask), but a "no friendly fire" crew setting could come later.
