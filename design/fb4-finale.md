# Wave 4: finale lane (the Last Bucket and the finale)

The owner: "The last day feels funny. We should clear all the existing balls, then have one final ball for each person
playing. They should be extra big, they fall from the sky slow, they hit the ground and make the screen shake like an
earth quake. then each player picks up one ball each, and brings it home. then we get the finale. we should generate a
video of the finale thing, the ownership changing, the rats, the teenagers, all the things we bought, then go into the
gold ball at the end."

## What it does now

1. **The clear.** When the Last Bucket starts (as before: the last ball of the run is out, or the sky clears), every
   ball on the range lifts off and drifts up and away (a cloud of up to 600 points, 2.4 s, with a rising chime,
   `giants.js lift`, `SFX.liftAway`). The server deletes them (`gone {lift: true}`).
2. **The giants.** 2.6 s later one giant ball per Rat online falls (1-4, `giantrules.js giantCount`), 4x a range ball,
   from 55 m at a terminal 5.5 m/s (about 10 s), 1.4 s apart so each landing is its own. Ball No. 1 (the founder's,
   gold, with its glow and beam) falls first; Nos. 2-4 are plain white giants. They land in a fan in front of the mats,
   short of the creek, clear of the pond and the flags.
3. **The landing.** Each hits dead (no bounce) with a low THUD (`SFX.thud`, louder the nearer you are), a dust ring and
   a puff, and an earthquake: a 1.1 s smooth wobble of the camera (13 Hz, falling off with the square of time, scaled
   by distance). Reduce motion turns the shake off; the dust and the sound stay.
4. **The carry.** Anyone picks up any giant (Use). You carry one at a time, at 0.7 of your speed. Walking into the return
   puts it home (no button); it sits in an arc on the return's field side. The banner counts: `BALLS HOME · 2/4 · GRAB
   ONE`, or `BALL NO. 3 → THE RETURN · 2/4` while you carry one. Solo it reads as before (`BALL NO. 1 → THE RETURN`).
5. **The huddle, then the bank.** When every giant is home the huddle opens (everyone holds Use for 3 s, unchanged) and
   the bank plays as before: the hush, the crack, the founder's note from inside Ball No. 1.
6. **The finale cinematic** (`finale.js`, `finalerules.js`): letterboxed, in-engine, 30-49 s, a caption per shot (8
   words or fewer), a dip to black at each cut, a music bed (`SFX.finaleMusic`).
   - deed: the entrance arch from the car park; it flips to FAIRWAY HOLDINGS · RANGE RATS LLC ("Site 12: Under New
     Management.");
   - rats: a slow orbit of the crew round the return, every giant home ("The Range Rats. Owners now.");
   - crowd: a dolly along the mats past the regulars ("The regulars. Still swinging.");
   - teens: the hired teenagers, the biggest bunch of them (only if the crew hired any; "The teenagers. Paid in pizza.");
   - tour: one 2.6 s stop per upgrade the crew bought that stands on the range (upgradevis.js VIS `at`), named by its
     shop tier, nearest-neighbour order, at most 9;
   - gold: a push-in to Ball No. 1, whole and gilded, home on the return ("Ball No. 1. Home at last.").
   Then the $∞ flash and the end card, as before, then endless. Any button, key or click skips to the end card on your
   own screen only, after a 1 s grace; a button held from the huddle must be let go first (`design/controls.md`).
7. **Disconnects.** A Rat who drops mid-carry drops their giant where they stood (as Ball No. 1 always did); anyone can
   carry it. A giant that is somehow neither home, on the field nor in hands falls again (self-heal). The count is
   fixed when the Last Bucket starts; a late joiner gets no giant of their own but can carry any.

## Judgement calls

- **Ball No. 1 is giant No. 1.** It is the gold one, it falls first, and the founder's note still comes out of it at the
  bank. The other giants are white so No. 1 still reads as the special one.
- **Every giant is homed by walking it in**, and the huddle (hold Use together) stays as the last beat once all are
  home. It keeps the "everyone together" moment and the smoke bank flow (walk Ball No. 1 to the return, hold) unchanged.
- **The count is the Rats online when it starts**, not the save's crew size: a solo player in a 4-player save gets one
  ball, not four to ferry alone.
- **The golden ball is Ball No. 1 gilded**, not the statue: the statue costs 300M and is endless-only, so no crew owns
  it at the first bank.
- **The deed shot is from the car park**: the arch's words face the lot (from the range they read backwards).
- **No new assets**: the cinematic is a camera over the scene as it stands. It costs nothing when not playing.

## The video

`design/shots/fb4-finale.webm` (VP9 + Opus, 1280x720, about 2 min 15 s, 11 MB): a 4-Rat Last Bucket on an endless save that
owns most upgrades, recorded in headless Edge by `scripts/finale-video.mjs` (canvas `captureStream` + `MediaRecorder`,
the DOM overlays drawn over each frame, the game's audio). Three bot Rats fetch giants 2-4 over HTTP while the recording
seat walks Ball No. 1 home; then the huddle, the bank, the note, the cinematic and the end card. Stills:
`design/shots/fb4-finale-1-lift.jpg`, `-2-land.jpg`, `-3-carry.jpg`, `-4-deed.jpg`.

Rerun: `node scripts/finale-video.mjs [--out f.webm] [--size 1280x720] [--kbps 950] [--headful]`.

## Tests

`test/giant.test.mjs` (pure + server): the count per crew size, drop spots, the slow fall lands dead in about
`fallSecs`, carry speed, home spots clear of the washer, all-home/missing/lost, banner word counts, the full server flow
for 1-4 Rats (clear, falling, need, one at a time, carried until the last is home, huddle, bank, credit), a Rat leaving
mid-carry, the cinematic's shot list (order, caps, 30-60 s, no teens shot without teens, the teens shot on the biggest
bunch), poses, skip. The older ending tests now carry every giant home before the huddle.

## Perf

`node scripts/xbox-stress.mjs --scenarios boots,endless,club4p --secs 40`, 0 errors everywhere. The machine was
loaded by other lanes' browsers and tests the whole time, so the frame times are far above the wave's baselines on both
sides; read them as A/B under the same load, not as absolutes.

| run | boots p50/p95 | endless p50/p95 | club4p p50/p95 | calls (b/e/c) |
|---|---|---|---|---|
| origin/main (e1e58ea) | 49.7 / 77.3 | 60.1 / 119.8 | 70.1 / 159 | 101 / 359 / 209 |
| this lane, rebased (cae22c9) | 29.6 / 108.4 | 79.2 / 129.9 | 107.1 / 254.6 | 101 / 362 / 406 |
| club4p again, this lane | | | 85.4 / 129.8 | 227 |
| club4p again, origin/main | | | 106.8 / 256.1 | 395 |
| club4p a third time, this lane | | | 38.5 / 87.9 | 177 |

The draw calls swing with where the walking seat looks when the sample is taken (club4p: 209-406 on either tree). The
lane adds nothing outside the Last Bucket: the giants' meshes and light are built on the first giant drawn, the
placement is skipped unless a Last Bucket is on, and the cinematic's DOM is idle until it plays. Ending.js lost the old
Ball No. 1 mesh, trail and landing code.

The server test `a crew: create, join, stream, shift, pick up, report` timed out now and then in full runs: under this
load the first customer ball can land after the 5 s test shift ends. It fails the same way on origin/main (2 of 3 runs
in an A/B), so it is not this lane's.

## Commits

- 0758be2 Last Bucket: clear the range, one giant ball per Rat, carry them home, then the finale
- cae22c9 scripts/finale-video.mjs: record the Last Bucket and finale to a webm
- this log, the video and the stills

## For the owner

- The huddle still follows the carry. Cut it (bank the moment the last giant is home) if it feels like one step too many.
- A late joiner gets no giant of their own. Should one fall for them?
- The cinematic plays its own music bed; the game's audio is in the video.
- A skip only skips your own screen; the others keep watching.
