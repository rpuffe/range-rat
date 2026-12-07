# fb4 dragon: the daily dragon fly-by

## What the owner said

"Can we have a derpy dragon fly above us randomly like once a day. it doesnt need to be intrusive but we need to notice it."

## What I built

A cameo, with no reward, no input and nothing that blocks play.

**When it flies** (`web/js/dragonrules.js`, `server/crew.mjs` `stepDragon`)
- Once a shift (an in-game day). Each morning `startShift` plans a moment between 25 s in and 75 % of the shift, and always at least 28.5 s before the bell. The moment is seeded from the crew's key and the day, so it changes every day. It uses its own hash, so the crew's rng and every seeded golden are untouched.
- When that moment comes, the server waits for the first clear tick. It never flies:
  - off shift (lobby, the report or end card);
  - during a venue reveal or arrival flyover (`revealT`), or the Last Bucket / ending;
  - during a MOW-E boss fight or its warning;
  - within 18 s of a story card being dealt (`storyAt`, set in `storyBeat`);
  - with nobody online, or in the first 25 s.
- If waiting would push the pass too close to the bell, it skips that day. Either way it happens at most once a day.
- It sends one `{ t: 'dragon', x, z, dir, secs }` event over the stream that every Rat on the crew shares. `x, z` is the middle of the online Rats and `dir` says which side it comes from. Every client flies the same path from that event.
- Each client times its pass by the wall clock, not the frame `dt`. `main.js` caps `dt` at 50 ms, so a slow Xbox frame would otherwise stretch the pass and put that player behind the rest.
- If a story card, the reveal or flyover camera, CCTV, the Deck Cam or the chest overlay has this Rat's screen, their pass waits for it to close. A wait under 1.5 s is caught up, so they still see it in step with the crew. After 10 s it drops for that Rat only.

**What it looks like** (`web/js/dragon.js`, procedural; no download, so no credit needed)
- A chubby lime-green dragon about 6 m long, with a pale-yellow tum.
- Huge googly eyes whose pupils each roll their own way, and a pink tongue flopping out of the side of its grin.
- Stubby horns and three back spikes. Orange stub wings, about a quarter of the size they would need, flap at 6.5 Hz and are held up so they show side-on.
- Four dangling legs that paddle, and a wagging tail.
- It turns its head to gawp at the crew as it goes, so the face reads.
- The flight takes 8.5 s. It crosses the range about 36–66 m downrange of the crew and 9.5 m up, swinging in close at the middle and back out. It bobs, wobbles (rolls) and does one lazy loop-the-loop at 56–70 % of the pass. At 32 % and 80 % it hiccups: a little jolt and a grey puff of smoke from its snout.
- It never passes straight overhead, because a Rat looking downrange would miss it there. It always sits in the upper third of a normal view, above the bays and the field, so it clears play.

**What it sounds like** (`web/js/sfx.js` `dragonHonk`, `dragonHic`, synthesized)
- A distant, low-passed honk-roar about 1 s in: a wobbly sawtooth "HONK" that sags into a gargly "rawwk" over a breathy growl, panned to where it is.
- A quieter second honk on the way out.
- A squeaky "hic" with each puff.

**Noticing it.** There is one side-feed line, never centre text: "Wait... is that a dragon up there?" (7 words, in the left news feed, 3 s, orange). The flow checks that no other text about it appears anywhere on screen and that the centre arbiter sees no overlaps.

**Xbox cost**
- About 2,000 triangles from one shared 10×7 sphere, one 7-sided cone and one 2-triangle wing, using 7 materials. All Lambert and Basic, the programs the scene already compiles.
- No lights, no shadows, no per-frame allocation.
- `dragon.js` is a dynamic import, loaded on the first fly-by. The model is built when a pass starts, and all 3 geometries and 7 materials are disposed of when it ends. Between passes the per-frame cost is one `dragon?.tick` null check.

**Test hooks**
- `POST /api/dev/dragon {code, dir?}` (RR_DEV only) forces a fly-by for every Rat on the crew, through the real event path.
- `rr.flyDragon(e)` plays one locally.
- `rr.dragon` exposes `on`, `live`, `t`, `tris` and `freed`.

## Judgement calls
- **No bonus.** It's a pure cameo. A spotting achievement would need a "look at it" check on every seat, plus a new rule to describe. The owner asked only that we notice it, and the feed line and honk do that. Nothing in the game claims it does anything.
- **Lower than "above us".** The first version flew 15 m up, 30 m out. At the Club the spawn view is a little nose-down and under the wash shed's roof, so it was out of frame. Now it's at 9.5 m and 36 m out. That reads as "up in the sky over the range" in both venues and still clears the bays.
- **Path is shared, not per camera.** All clients fly the same world path, crossing in front of the crew's middle, facing downrange (−z). A Rat looking the other way, or deep in the field, may only hear it. That's acceptable for a cameo that should "not be intrusive".
- **"Once a day" means once a shift.** The plan is in memory, not saved. A server restart mid-shift loses that shift's fly-by, which is harmless.
- **Sound not heard.** It is wired, but headless Edge has no audio output, so I could not listen to it. The honk is built from the same oscillator and filter primitives as the other synthesized cues.

## Tests
- `test/dragon.test.mjs` (8 tests). It covers the plan's window and seeding, every block reason, the step (waits, flies once, never again that day, gives up near the bell), and a real `Crew` on a fake clock. On that crew there is exactly one fly-by per shift, over the Rats, and a new one the next day. A boss fight and a fresh story card hold it, and it comes after. It also checks the path (altitude, never overhead, the loop, two hiccups, 6–10 s) and that the feed line is 8 words or fewer.
- It also boots the real server (RR_DEV). A forced fly-by reaches both Rats' streams as the identical event.
- `node --test test/`: 1764 pass, 0 fail (with the 8 new ones).
- `node --expose-internals scripts/buttonlint.mjs`: clean.
- `node scripts/flows.mjs --only dragon`: 17 checks, 0 failed. It runs at the Muni and the Club with two seats. Both fly it within 0.05 s of each other, the feed says it, no other text appears, there are no centre overlaps, and afterwards it's out of the scene with 10 resources freed. There are no page or server errors.

## Perf
See the table below (`node scripts/xbox-stress.mjs --scenarios boots,endless,club4p --secs 40`, before on origin/main, after on this branch). The stress scenarios never trigger a fly-by. So the flow also measures one pass at 6× CPU on the low tier: the 8 s before versus the pass itself.

The machine was busy the whole time (other lanes' preflights; about 84 % CPU from outside these runs), so every number is above the wave 4 table, base runs included. I ran two before/after pairs back to back. No fly-by fired in any stress stretch (`--eval`: `rr.dragon` never loaded), so these measure the dormant path, which is one null check per frame and one cheap server step per tick.

p50 / p95 frame ms (6x CPU, Xbox UA, 1920x1080):

| scenario | wave 4 table | before (run 1) | after (run 1) | after (run 2) | before (run 2) |
|---|---|---|---|---|---|
| boots | 29 / 48 | 25 / 50 | 33.4 / 65.3 | 32.5 / 69.3 | 32.6 / 64 |
| endless | 50 / 89 | 58.6 / 96.6 | 67.5 / 180.7 | 68.9 / 143.2 | 64 / 157.7 |
| club4p | 40 / 70 | 56.8 / 97.8 | 54.8 / 98.4 | 57.6 / 116.3 | 52.5 / 106.3 |

All of them had 0 errors. In run 2 (back to back), after and before sit within each other's spread. The swing between the two before runs (boots 25 → 32.6, endless p95 97 → 158) is larger than any before/after gap.

The pass itself, from the dragon flow (Club, low tier, 6x CPU, one seat of two), comparing the 8 s before with the 7.5 s pass:
- run 1: p95 175.5 → 181.9 ms, p50 69.1 → 68.3 (the machine was busy);
- run 2: p95 60 → 60.8 ms, p50 41 → 41.6 (quieter).

That is within noise.

## Shots
- `design/shots/fb4-dragon-muni-mid.jpg`: the normal Muni view at mid-pass.
- `design/shots/fb4-dragon-muni-close.jpg`: a full-size crop of the face.
- Also `-in`, `-loop` and `-seatb` (the second seat's view at the same moment), and the same set for the Club.
