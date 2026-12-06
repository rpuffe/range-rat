# fb4-polish: the tree in the County roof, join-screen credits, and the WayMow line

## 1. The tree in the County house roof
**Asked**: the spray lane's houses behind the County back yards (`design/fb4-spray.md` section 5) had a scenery tree
growing through a roof corner. Move or skip it, and any other tree on a house, with a small local rule.

**Built**
- Tree placement moves out of `createScenery` into a pure, THREE-free `web/js/treespots.js treeSpots(rnd, low)`: the same
  code, the same seeded stream, the same draws in the same order. `scenery.js` maps the result to colours.
- `web/js/county.js houseFootprint(h)` / `houseClear(x, z, r)`: each house's ground footprint from the pure
  `houseLayout`, with the roof's eaves (0.45 m) and the porch (1.7 m toward the net). A tree is skipped when its widest
  canopy (2.5 x its scale) plus 1 m of air would touch one.
- On main it removes two trees, both at house 1 (cream, yard 1): a round one through the roof's back corner, and a cone
  whose trunk stood inside the house (hidden by the walls). Checked in the live scene by reading the scenery's instance
  matrices against the footprints: two hits on main, none after (the only other instances near the houses are the
  birds, 0.09 m).

**Judgement calls**
- **Skip, don't replace.** A skipped tree has already taken all its random draws, and none is drawn in its place, so the
  shared stream that feeds the hills, bushes and flowers after the trees is untouched: every other tree stays where it
  was (the shots match tree for tree). The cost: 218 trees instead of 220 (108 on Low).
- The rule applies at every venue (the scenery is built once), but the trees it drops stand past x 97, behind the
  County's houses, where no other venue looks.
- Left alone: trees standing inside the yards' own lawns (x 70 to 96). They don't touch a house and weren't asked about.

**Tests**: `test/treespots.test.mjs`: across 400 seeds and both tiers, no canopy touches a house; skipping takes no extra
draws; `houseClear` blocks a house centre and an overhanging canopy and passes open ground.

**Shots**: `design/shots/fb4-polish-tree-before.jpg` (the dark tree at the house's back corner) and
`design/shots/fb4-polish-tree-after.jpg` (gone; everything else the same).

## 2. Asset credits on the join screen
**Asked**: every asset author credited on the join screen; full credits stay in `web/assets/models/CREDITS.md`.
Firm rule: no spoilers, only authors and licences.

**Built**
- `web/js/credits.js` (pure): `parseCredits(md)` reads the authors (bold after "by") and licences (creativecommons.org
  link text) from CREDITS.md; `creditsLine` makes `3D models: Quaternius, Eric Wilson (CC0 1.0 / CC BY 3.0)`.
- `server/server.mjs` parses CREDITS.md once at start and serves `GET /api/credits` (`{ line }`), so CREDITS.md stays
  the single source with no build step (the Dockerfile already copies `web/`).
- The title card: a quiet **Credits** button beside Controls unfolds that one line (`web/js/creditsui.js`). It stays
  hidden if the line can't be fetched. It's a plain button: on a fake Xbox pad, D-pad down walks Start, Skip, the
  code box, Controls, and right reaches Credits; A opens it. The text is body size (17 px at 720p).
- CREDITS.md gets a note: the join line comes from this file, authors in bold after "by", licences as CC links.

**Judgement calls**
- A button that unfolds the line, not an always-on line: it keeps the title card uncluttered and is still one press away.
- The button text names no pad button, so nothing to route through `bindings.js`.
- **Not changed: the Settings screen's credit line** (`settings.js MODEL_CREDIT`). It names models and what they are
  ("MOW-E", "Gary", "Round Rover"). Two other lanes' tests pin it, and the owner's rule was about the join screen.
  Open question below.

**Tests**: `test/credits.test.mjs`: every bold author in CREDITS.md (read without the parser) and every CC licence is in
the line; the line contains none of the CREDITS.md titles, asset file names or stems, the names in its section headings
(MOW-E, Gary, the Rats), the venue names from `sim.js VENUES`, or "WayMow"/"boss", as whole words.

**Shot**: `design/shots/fb4-polish-credits.jpg` (the title card at 1280x720 with Credits open).

## 3. The WayMow line names players only (owner decision, mid-wave)
**Asked**: "A WayMow cart waits politely for <name>." must name players only, never the hired teenagers or helpers. The
cart still stops for everyone.

**Built**: `web/js/autopilot.js waitLineName(who, players)` names who the cart waits for only if that is one of the
crew's own player objects; `server/venues/stadium.mjs` uses it. A helper gets the nameless line
"A WayMow cart waits politely." (already in `main.js`). The stopping is unchanged.

**Test**: `test/waymow.test.mjs`: the rule (player named, teenager not, a copy not, null not), and in play a driving
cart that meets a helper puts out one nameless line and stays put.

## 4. Gerald animates on the Xbox (from the robot lane's results)
**Asked**: Low (the Xbox's auto tier) and anything past 40 m moved only Gerald's position, so Xbox players never saw
him animate, and the owner asked for animation. Keep his full animation on Low within about 20 m.

**Built**: `web/js/robotrules.js ROBOT_ANIM_M { high: 40, low: 20 }` and `robotAnimates(d2, low)`; `views/robot.js`
uses it in place of `perf.low || d > 40`. His animations are transforms on a few merged parts plus the mist cone, and
at most one Gerald is near the camera, so the added cost on Low is a handful of matrix updates while you stand by him.

**Test**: `test/polish-gerald.test.mjs`: animated within 20 m on Low and 40 m on High, position-only past each.

## 5. WayMow carts stop for Gerald
**Built**: `server/venues/stadium.mjs` adds an owned Gerald (the robot module's state, `robotOwned(crew.up)`) to who
an autopilot cart waits for. The feed line names players only (section 3), so a wait for Gerald is a nameless line
at most once per cart per 25 s, as before: no new spam.

**Judgement call**: an unbought Gerald's state still exists at the dock; it is gated on `robotOwned`, so no cart stops
for a robot that isn't there.

**Tests**: `test/polish-gerald.test.mjs`: a driving cart stops for an owned Gerald in its path, and the one line it
says carries no name (fails with the stadium change removed); a crew without Gerald drives on through his state.

## Perf
Nothing per frame was added for items 1 to 3: the trees lose two instances, and the title card gets one button and
one line, written once. Item 4 adds Gerald's transforms on Low within 20 m. Numbers below.

## Commits
See the final report.

`node scripts/xbox-stress.mjs --secs 40` (CPU 6x, Xbox UA, auto tier), p50 / p95 ms, 0 errors in every run. Other lanes
were running stress and preflight on this PC at the same time, so the noise is huge: the same main build measured endless
at 48 and then 90 ms p50. Runs alternated main (508fc84) and this branch:

| scenario | main run 1 | branch run 1 | branch run 2 | main run 2 |
|---|---|---|---|---|
| washer | 78.7 / 202.9 | 78.9 / 138.9 | | |
| endless | 48.3 / 146.5 | 78.5 / 178.4 | 49.1 / 237.9 | 90.1 / 153.9 |
| boots | 40.1 / 68.8 | 29.2 / 69.1 | | |

An earlier branch run before the Gerald change: boots 38.6 / 69.8, cart-club 67.2 / 125.8, washables 80.1 / 137.9.
No difference shows above the noise, and draw calls are unchanged (the tree instances share their draw).

## Commits
- `01b4161` the tree rule; `3a4f6c1` + `4761b46` the join credits; `7582b71` WayMow names players only;
  `5a1863f` Gerald on Low and carts stop for him; `cd32b9a` this log.

## Open question
The Settings screen's credit line (`settings.js MODEL_CREDIT`) still names the models and what they are (MOW-E, Gary,
"Round Rover"). Recommendation: switch it to the same spoiler-free line as the join screen and move the per-model
detail into CREDITS.md only (two tests in `models.test.mjs` / `people-rig.test.mjs` pin the old wording).
