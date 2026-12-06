# fb4 secrets lane: a hidden find at Tiered, the Stadium and the Orbital

Spoilers below. Commit titles stay vague on purpose, so `git log` doesn't give the finds away.

## What the owner said

The owner asked for per-venue story beats where "sometimes it should be discoverable for the player too". The story
lane (`design/fb4-story.md`) shipped finds for the Muni (the Rock), the Club (the Grate) and the County (the Gnome, and
the inspector's ×3). Tiered, the Stadium and the Orbital had none. The owner approved: "Yes, add secrets", even with new
props.

## What I built

One find per venue. Each is a small prop that looks like part of the scenery. Walking up to it (on the Orbital, floating
up to it) plays one card, once per crew. That uses the story lane's own mechanism, with no new system:
- `story.js FIND_SPOTS` holds the spot;
- `crew.stepFinds` checks it twice a second on shift;
- `storyBeat` saves it in the crew's `story` list;
- `storycard.js` shows the card.

| Venue | The prop | Where | How it's found | The card |
|---|---|---|---|---|
| **Tiered** | An old timber bay post, capped, with a band. On High, "GARY WAS HERE ’87" is carved on its face, readable from a metre or two. | Under the Upper Deck, between two of its concrete legs (−9.5, 5.0), off the walkway. | Walk within 2 m. | CARVED IN AN OLD BAY POST / “GARY WAS HERE, ’87.” |
| **Stadium** | Site 13’s binoculars, in their jacket slate (`RIVAL_LOOK`), lying in the grass with the lenses toward the Board. | Inside the left net, just past the left stand’s end and the crowd rail (−63.2, −127). | Walk within 2.5 m. | Site 13’s binoculars. Still focused on our Board. |
| **Orbital** | An ivory 1958 ball with a faded brown band. It looks like the debris ring’s balls from afar, but it never tumbles and the vacuum never takes it. | On the EVA, at the disc’s rim behind the Lift tower (10.3 m out, +z), at eye height (y 120.4). | Float within 2.2 m. | The founder’s mulligan, 1958. Also never landed. |

### How each fits the story threads

- **The post:** it ties to "Gary was a Rat in 1987". Tiered's promotion beat shows the 1987 training tape, and its mid
  beat has Gary deny it ("That tape is not me."). The post is the proof. It sits in the one corner of the venue where
  the old Muni's bays would have stood.
- **The binoculars:** they tie to Site 13, always ahead with numbers nobody can check. At the County, FHI acquires them
  and "Their numbers were, it turns out, estimates." The binoculars on our Board are the hint of how. They lie at the
  end of the stand that faces the Board.
- **The mulligan:** it ties to Ball No. 1, the founder's 1958 ball that never came down. He hit a second one as well.
  It's a gentle joke that doesn't touch the ending: Ball No. 1 still falls, and the note is unchanged.

### Hiding them, without spoilers

- No briefing, tip, PA, shop or credit text mentions any of them. The only text is the card, shown after the find.
- **The post** is a short wooden post among the deck's concrete legs, mostly hidden behind the mats. Its carving is a
  few pixels from anywhere but up close.
- **The binoculars** are a dark lump by the net, about 0.35 m long (`fb4-secrets-binos-before.jpg`).
- **The mulligan** reads as one more piece of debris until a Rat notices it won't come into the vacuum.

## Judgement calls

- **The Stadium's find isn't a foam finger.** The suggested "lost souvenir" idea was a Site 13 foam finger, but the
  Stadium already has a foam finger washable ("We are number one. Apparently."). I used the binoculars instead:
  - they're a different joke;
  - they set up the County's "estimates" reveal;
  - they're still a lost Site 13 item by the stands.
- **Not "under the stands".** The stands stand past the net (x ±75), where no Rat can walk, so the binoculars lie just
  inside the net at the stand's end instead.
- **The Orbital's ball isn't "Ball No. 2".** The finale already names its giant balls "Ball No. 2..4" ("Pick up Ball
  No. 2"), so the card calls it "the founder's mulligan" and never gives it a number.
- **No "far out of the disc, full tank only" mechanic.** That would mean changing `clampDisc` and the air rules in
  `orbit.js`, which the orbit lane owns and is reworking for the vacuum. The mulligan sits inside the existing disc at
  its rim, past the debris ring's outer edge (10.2 m). The ground can't reach it: the nearest field point is 6.3 m
  away, so the find needs no "aloft" flag.
- **The post went through two spots before this one.**
  - (−13.7, 5.3) stood against the Tiered weird thing (the golf ball monument at −15, 5.8).
  - (5.9, 5.4) stood on the customers' way in (`customers.js ENTRANCE_PATH`, z 5.5).
  - (−9.5, 5.0) is now covered by a test: it is clear of the entrance path, every mat's way out, the weird things at
    every venue, the bell, the cart parks, the Rock and the tractor.
- **They stay up the ladder.** The post (Tiered on) and the binoculars (Stadium on) are props that stay at every later
  venue, like the deck and the stands. So `FIND_SPOTS` gained an optional `to`, the last venue a find counts at, and
  both count through venue 5. A crew that misses one can still find it later. The story lane's three are unchanged
  (no `to`: their own venue only), and the mulligan is the Orbital's alone.
- **No reward and no cosmetic.** The card is the payoff:
  - nothing changes the economy;
  - nothing needs explaining;
  - nothing could be described wrong.
  See the open question below.

## Cost

- **Meshes.** Each prop is one merged, vertex-coloured mesh (`boxmerge.js mergeParts`), plus a small carved texture on
  the post on High.
- **No tick.** Matrices are frozen. Visibility is set only when the venue changes (`onSnapshot` compares a number).
- **Draw calls.** At most one draw call per prop, and only while it's on screen.
- **Low.** It drops the post's carving, its band and its foot. It also drops the binoculars' lenses, eyepieces and
  strap, and uses fewer segments on the ball.
- **Server.** Nothing new: three more entries in the find check that already runs twice a second.

### Perf (`xbox-stress --scenarios boots,endless --secs 40`, CPU ×6, headless; endless shows all three props)

Interleaved A/B against origin/main (base, this lane, base, this lane), frame p50 / p95 in ms, 0 errors in every run:

| scenario | main #1 | lane #1 | main #2 | lane #2 | baseline |
|---|---|---|---|---|---|
| boots | 29.8 / 48.7 | 29.2 / 39.6 | 29.0 / 47.3 | 29.7 / 48.6 | 29 / 48 |
| endless | 58.8 / 89.1 | 60.0 / 99.2 | 66.4 / 95.6 | 58.9 / 86.2 | 50 / 89 |

The spread within one build (endless p50 58.8 to 66.4 on main) is bigger than any gap between builds. Other lanes were
running Edge and node on this machine, which is also why endless sits above its 50 ms baseline on both builds.

## Checks

- **Tests.** `test/secrets.test.mjs` (10 tests) covers:
  - each find's trigger: inside the radius only, from its venue through `to`, once;
  - the server firing each once: the post on foot at Tiered, the binoculars at the Stadium and again at the County for
    a crew that missed them, and the mulligan on the EVA but never from the ground;
  - the placement, as listed under the post's judgement call above;
  - for the binoculars, that they're off the crowd rail, the Track and the greens;
  - for the mulligan, that it's past the debris ring and inside the disc.

  `test/flyover.test.mjs`: its "find spots sit on their map things" check now covers only the story lane's three spots.
  The new ones are props of their own and are placed by the new tests. The card word limits are already enforced by
  `test/story.test.mjs`.

  `node --test test/`: 1732 pass, 0 fail.
- **Headless Edge, each find, High and Low** (`tiered1`, `stadium1`, `orbital1`; the briefing skipped):
  - a shot before the find, then a walk (or ride and float) to it;
  - the card came up with its line each time;
  - 0 page errors and 0 server errors in all six runs.

  Shots: `design/shots/fb4-secrets-{post,binos,mulligan}-{before,card}.jpg`.

## Open owner question

Should a find also unlock a cosmetic for the crew's locker (`today.js` LOOKS)? Examples: Gary's ’87 cap, a Site 13
lanyard. **My recommendation:** not now. The cards land well on their own, and a locker entry shows up in the overnight
locker for the whole crew, which spoils the find for whoever didn't see it happen.

## Commits

- `55f6f0f`-era first commit (see `git log --grep "fb4 secrets"`): the finds, the props view, the tests.
- This log and its shots.
