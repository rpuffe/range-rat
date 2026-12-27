# App notes

App-owned: `make upgrade` never touches this file. Record what an agent
needs to know about this app that the platform contract doesn't cover:
how to run and verify it locally, gotchas, and decisions.

## Xbox visual checks

- Use Graphics Auto with an Xbox user agent. Explicit Low skips the console
  profile's 720-row internal cap and dynamic resolution (web/js/perf.js).
- Use `?perf&pace` for frame times and shift reports. The desktop stress
  script simulates console load. Verify controller focus and frame pacing
  on Xbox Edge as well.
- `node scripts/xbox-stress.mjs --scenarios club4p,cart-muni --secs 180`
  uses Metal on macOS and Direct3D on Windows. Use `--trail` to inspect
  the two bridge crossings. Short cart runs can include Gary's arrival
  in the scene growth metric.
- Native anti-aliasing is set on WebGL context creation. Settings > Anti-aliasing
  overrides the tier after a reload. Use `--aa on` or `--aa off` with
  `scripts/xbox-stress.mjs` to compare the same graphics profile. Auto
  requests multisampling on High only. The settings panel reports the
  actual browser context and flags pending changes.
- With Node 26, use `node --test test/*.test.mjs` to expand the test files.

## Controller menus

Every card works with the controller alone: the D-pad or left stick moves
focus, A confirms, B backs out, LB / RB page. `pollPad` in `web/js/main.js`
does this for every card through `navTargets` and `navPick` in
`web/js/pad.js`, so a new card needs focusable buttons and nothing else.
Give its main button `data-primary`.

Edge on Xbox has two modes. In "game controls" the page gets the Gamepad
API. In the default browser mode the sticks drive a cursor and the D-pad
arrives as key events. `web/js/padkeys.js` turns those key events (the
arrows and Enter on an Xbox, Windows' gamepad keys anywhere) back into pad
buttons, and `readPad` merges them with the real pad, so both modes run the
same code. On a PC the arrows and Enter stay keyboard keys.

The shop opens three ways: D-pad up in a shift, the Shop button on the
report and the lobby, and Shop on the pause card.

`node scripts/padnav-check.mjs` drives every card on the real game three
times: a gamepad, key events only, and a PC keyboard and mouse. It also
fails if any control on a card cannot be reached or traps focus. Run it
through a symlink from a worktree, as for `ratsq-check.mjs` below. Add
`--trace` to print each press. On a console, load the game with `?padlog`:
the overlay prints the buttons, the last key event and the focused control.

## Pocket Muni

The selected visual reference is `design/concepts/muni/b-pocket-muni.png`.
`web/js/pocketmuni.js` builds the clubhouse frontage, cart attachments and
push picker. Each rigid assembly uses a single vertex-coloured mesh. Picker
clones share geometry and materials, so animate transforms per player.
Keep the cart reel width tied to `cartReel` in `sim.js` and the hopper
contents parented to the tipping hinge.

Venue colours and landmarks live in `web/js/venueart.js`. IDs 0–5 follow
the venue ladder and 6 is the crew-owned range. The entrance and upper
deck marquee share a canvas updated by `scenery.setArch(name, id)` for
the deed reveal. Keep the awning trim in the Covered bays upgrade and
scale the west section with the purchased bays. Only replace owned
geometry on a venue change, since the primitive meshes share buffers.

Crew carts use `web/js/municart.js`. Keep ride animation on the visual model
and wheels so the pickup reel, camera and tipping hinge follow the actual
cart pose. The four targets share two draws and mud patches use one
instanced mesh per cart. Gary shares the chassis in
`web/js/garyfig.js`.

Gary can trail a player during the warning. The server picks once per visit
using an independent seeded draw in `server/garyspot.mjs`. The detour uses
the existing cart coordinates and finishes at the gate before the timed
inspection. Only actual inspection stops allow chat. The snapshot's
`inspecting` flag cues the clipboard for everyone.

The crew and nearby golfers use the Pocket Muni proportions in
`web/js/people.js`. The seated driver is baked from the same parts on a
change of driver or outfit. Gary uses the same face buffers. Distant
golfers share one instanced mesh. The projected shadows in
`web/js/groundshade.js` share a bounded instance buffer. Nearby golf
balls take the remaining slots after players and landmarks.

Hitting stations in `web/js/baykit.js` share six instanced batches at most
across the line, wing and Upper Deck. Keep the original ground mat boxes
as direct scene children for the wash shader in `props.js`. A single number
mesh labels the turf and both sides of each sign. The tray and tee are
visual indicators of the customer's remaining balls. The bucket itself
comes from the shared pool in `ballreturn.js`.

The utility meshes in `web/js/utilitykit.js` attach pipe collars and
highlights to the existing glass tubes. Keep the tube path and radius
available for the dirt overlay, and parent the clean ball instances to the
washer outlet so station visibility hides them too. The silo float uses
`siloLevelY`, shared with both delivery chutes. Low and Xbox use 56
triangles per silo ball instead of 140, with the same capacity and fill.

The kitchen and garage each batch the fixed building into one mesh
(`kitchenFront` in `pocketmuni.js` and `shedParts` in `garageview.js`).
The kitchen tray uses one instanced mesh. Its visible count follows
the current fry stock in `main.js`. Keep sign positions in sync with
`signs.js` and the venue layouts when moving a counter or awning.

`web/js/landscape.js` builds the fairway and yard in a single opaque
mesh. Both mowing directions and the darker shoulders use vertex colours.
Keep the tee walk aligned with `WALK_Z` in `bays.js`. The planters are
instanced only at the flower tier of Spruce up.

For pressure washing, `visibleMud` in `web/js/mud.js` boosts the last
visible patches for rendering only. The reticle reads the server value
through `washProgress`, with the same 0.05 finish line as the server.
Xbox Auto uses the existing clean masks on the targeted mat, sign or
return and the small droplet pool. Keep the feedback independent of
the server wash rate.

The shared ground shadow batch includes the carts, MOW-E and washable
props. Generate prop contact points once in local coordinates from the
primitive list. Submit the vehicle and crew shadows before nearby balls
so a pile of balls cannot exhaust the buffer first.

MOW-E uses the indexed parts in `web/js/mowekit.js` and a local wash
volume. The server locks each attack before it fires. Keep the striped
charge lane and its swept collision on the same path in `mowe.js`.
An unprotected hit sends the landing position and a flight origin in
the downed player's snapshot. Interpolate the camera and crew models
only. The existing armor saves, recovery and wash timers still apply.
The fight itself is under "The MOW-E fight" below.

The first-person gear lives in `web/js/equipment.js` and `pocketmuni.js`.
Keep camera-local collectors and the washer cached across hand changes.
`props.js` mounts the spray and hose using the washer's named anchors.
Only the push picker is world-space. Its local grip pivots about the axle,
leaving the rotating drum, ball instances and crew poses independent.

Keep first-person hands and sleeves out of view. The starter tier leaves
the camera clear. `web/js/carrymotion.js` handles the tool poses, ball
flights and optional pad pulses. The HUD always uses the live inventory.
Play a local pour on a confirmed deposit or tube feed. The later tube
payout must not empty a new load. Xbox Auto caps flight visuals at 24
instances, with at most 12 per pour. Reduce Motion skips these effects.

`web/js/park.js` bakes shade into tree and cloud vertices. `parkHills` builds the
skyline as one mesh: three ridges with small woods on the nearest. Keep the
near ridge a warm, bright green and let only the far ones go hazy blue.
Keep the fairway's `macro` low in `main.js`: blotchy grass reads as dirt. Use the denser
crown only beside the yard. The return landmarks project into the same
bounded ground shadow buffer as the players. The first lobby frames have
no crew upgrades yet, so field returns default to tier zero.

The simple golfers (`distantGolfer` and `golferMaterial` in `pocketmuni.js`)
hold two pairs of arms in one mesh, hanging and on a club. The instanced
`aPose` picks one, leans the body and turns the swing in the shader, so
all of them stay one draw. Away from the mat the same angle swings the legs
and arms, stepped by the distance walked, and a baked golf bag shows on
the walk in and out. Their colours come from `seedColors`, the same
draw `buildPerson` makes, so a golfer keeps their clothes when `rank` in
`crowd.js` gives them a full figure. `rank` counts height and what is
behind the camera, and swaps one figure a pass.

Full Pocket Muni characters in `web/js/people.js` share nine expression
buffers. The face is one child mesh of the procedural head, so headgear
swaps keep the expression and seated drivers still bake to one draw.
Distant golfers use the existing simplified model. Only named yard washes
trigger a smile, since hopper wash batches also emit `washed`.

Pocket Muni crew gear uses the cached, vertex-coloured meshes in
`web/js/workwear.js`. Keep the seated driver merged and refresh it on
armor tier changes. `saveSecs` is the remaining free-save cooldown on
the server. A value of zero means ready. The field is absent without
the mattress upgrade. Reduce Motion skips the impact animations.

The yard oddities use a separate wash rule. Their meter reads the crew's
integer dirt percentage from `mods.washables.d` and reaches clean at zero
after the server applies `DIRT_DONE`. The one under the Upper Deck stands
at `UNDER_DECK_X`, midway between two of its legs. Each model uses one indexed draw and
a local 32³ byte rinse volume in `washcoat.js`. Exact jet tracks stay local.
The crew shares progress, completion and the tip. The Xbox washables
scenario aims at the Club cart using its coordinates in `washrules.js`.
Full dirt is thick mud in big blotches over a thin film (`washcoat.js`).
Keep the real colours showing through both, or every oddity reads as a
hay bale. The jet has to clear the film too.

Spruce up celebrations reuse the crew's deposit and named wash events.
A plain hopper wash also sends `washed`, without an item id. Keep it out
of the celebration trigger. The fountain also reacts when the first
player approaches, resetting after everyone leaves the outer radius.

## Cart care (breakdown popups and the drive-up shed)

`web/js/cartcare.js` holds the rules (pure, `test/cartcare.test.mjs`). `fuelWatch` in `web/js/main.js` runs them once
a frame. Nothing was added to `driveCart` or `sim.js`.

The driver gets a popup when the cart goes `rough` (`wearTone`) and when the tank goes `low` and `empty`
(`fuelState`). A first dent is not a popup. Each cart tells me a stage once a shift (`careState` is kept by cart), so
getting out and back in says nothing, and first climbing into a cart that is already bad says so at once. A repair or
a fill forgets the stage. `careStep` only asks. `fuelWatch` calls `careMark` once the ALERT has really been on screen
(`shownAt`), because the centre queue drops a line that waited 15 seconds behind a story card. The sound, the
screen-edge chevron and, for `rough` and `low`, the bobbing arrow over the shed (`careTarget`, through `renderTodo`)
start when it shows. Mates get one feed line, only when somebody else's cart goes `rough`.

Stopping a cart that needs the shop inside the service spot (`DRIVEUP.R` from the pump, under `DRIVEUP.SLOW` for
`DRIVEUP.DWELL`) opens the pump and repair card with the driver still seated. In the seat the Interact button is
"Get out", which is why the driver used to have to step out. The server never needed that: `gasInput` and `fixInput`
in `server/crew.mjs` take reports from the driver of a cart at the pump. The spot is disarmed by climbing in and by
each opening, and armed again `DRIVEUP.LEAVE` metres away, so a cart boarded in its bay opens nothing and closing the
card (B / Esc) keeps it shut. The pump opens only under half a tank (`DRIVEUP.FUEL`), because the carts' own parking
bays are inside the spot. On foot, Interact at the pump works as before. The card does not open by itself while a
story card is up, and it closes at the bell. The shed hint in the prompt gives way to a dry tank and a full hopper.

`node scripts/cartcare-check.mjs --shots <dir>` drives all of it on the real game, once with a pad and once with a
keyboard. Run it through a symlink from a worktree, as for `ratsq-check.mjs` below. Its scripted driver goes in
straight lines: keep its routes off the tee line, where it runs customers over and dents the cart.

## Range Rat² (the mouse hole)

A hidden mouse hole in the Rat Cabin's floor slab (north wall, back corner;
`HOLE` in `web/js/ratsq/layout.js`) opens a miniature range run by mice.
It is never named on the HUD, map, shop or tips. Keep it that way.

`web/js/views/ratsq.js` owns the entrance, the fade and the input. The
miniature (`web/js/ratsq/stage.js` and the modules it imports) is fetched
with a dynamic import when a Rat first comes within `HOLE.NEAR` metres,
and built once. While you look in, `main.js` draws `views.stage()` instead
of the range, so only one scene is ever drawn. Nothing is sent to the
server. Everything shared between the modules is in `layout.js` (pure,
`test/ratsq.test.mjs`).

The set (`world.js`, `set.js`, `signs.js`, merged by `kit.js`) is six draw
calls: every sign shares one canvas atlas, and the cheese and incident
counters have a small canvas of their own. Each mover in `props.js` is one
skinned mesh whose bones are its moving parts. Every mouse is a row of
instances in shared InstancedMeshes (`mice.js`, `castkit.js`): outfit,
face and held item are variants baked into the same geometry and picked
per instance. Clips are pure functions in `clips.js`. Add a bit by adding
a row to `BITS` and a script to `BIT_SCRIPTS` in `bits.js`. The cast's
budget (12 draws, 9k triangles, 5k on Low) is pinned in
`test/ratsq-show.test.mjs`. Xbox Auto builds the Low set.

The ball run is the moving clue. Every 36 seconds or so, two or three mice
leave the hole, fetch a ball each from the near fairway and carry it home.
`errand.js` (pure) places them from the shift clock and the day, so the crew
sees the same mice and nothing is sent. The balls are the mice's own: no
real ball is touched. `runners.js` draws them as three InstancedMeshes,
hidden between runs. Keep `ERRAND.WAY` on the footprints and clear of the
porch. `--run` on the check script pictures a run and reports its cost.

`node scripts/ratsq-check.mjs --shots <dir>` takes the pictures on the
real game; `--perf` measures frames, draw calls and leaks in and out.
The dev server refuses any path with a dot-folder in it, so from a
worktree under `.claude/` run it through a symlink:
`ln -s "$PWD" /tmp/rr`, then
`NODE_OPTIONS="--preserve-symlinks --preserve-symlinks-main" node /tmp/rr/scripts/ratsq-check.mjs ...`.

## The finale's cast

The bell has already sent everyone home when the cinematic plays, so it brings its own people (`playFinale` in
`web/js/round2.js`). `crowd.stage(n)` puts regulars on the mats from the crowd shot to the end. `lineUp` builds the
crew in front of the return for the owners' shot, this screen's own Rat included, and hides the real mates and the hired
help until the cut.

## Shift jobs

Every shift the crew is dealt two or three easy REQUIRED jobs (bank some balls, hose a few things, serve a few fries) and one
to three OPTIONAL jobs that pay cash the moment they are done. Nothing is blocked and no cash is taken for a missed required
job: the report names it and that is all (the owner turned a streak bonus down).

The table is `JOBS` in `web/js/jobs.js` (pure, no THREE, no DOM): one row per kind with its count, its unlock test `open(f)`,
its words and, for an optional job, its `share`. `dealJobs` deals from `hash32` of the crew key and the day, never the crew's
rng, so a reload deals the same list and no seeded test shifts. To add a job, add one row to `JOBS` and its counter to `READ`
in `server/venues/jobs.mjs` (a stat the crew already keeps, or a `st.hits` bump from the `serve` or `ping` hook). Never count
from `crew.events` in a module's tick: other modules push after it and the server flushes the list every second tick, so
about half are missed. Every job counts what the Rats do themselves, from the players' own `p.shift` rows (hand deposits, scoops by a cart a Rat
drives, balls a Rat cranks through the washer), never the crew-wide `stats.deposited`, `carted` or `scrubbed`: hired help,
autopilot carts and the washer's motor raise those for a crew standing still. The washer job is dealt only while the washer
is the hand-crank one with no GERALD. One Rat at the Muni or the Club is asked for 30 banked balls at most. Their counts are about half of what bot Rats bank at that venue; the big haul is twice that. Unlocks and the crew size are read once at the morning; a purchase or a late joiner mid-shift does not change
today's list. The Orbital has no jobs and the endless range deals like the County.

An optional job pays `payFor` = `rewardFor(bv, venue, crew) * share` (half on a venue's first day), fixed at the morning so the HUD's figure is the figure paid, paid through
`crew.payCash`, with `crew.stats.jobCash` and one `job` event (required jobs push the same event with pay 0). A day's
optional jobs come to about 3 to 10 percent of a shift's income; tune a `share` if a measurement says otherwise.

The server module is `server/venues/jobs.mjs` (a venue module: `crew.mjs` is untouched). It is saved as `save.mods.jobs`
`{ seen, paid }` and only when one is not empty, so an untouched save is byte-identical. `seen` lists the explore
jobs the crew has done once: an unseen explore job is dealt first, so "Go inside the Rat Cabin" shows up the shift after the
crew buys the cabin (never on day 1, which has one slot). `paid` is what today's optional jobs have paid, so a day played
again after a restart does not pay twice. The view is `web/js/views/jobs.js`: a HUD list low on the left, a panel on the pause card (no focusable
controls), a toast per finished job, and the end-of-shift lines. A finished job leaves the HUD list and stays on the pause card. It does nothing per frame. The report card is drawn a moment
before the views hear a snapshot, so the view puts its lines in once if the card did not print them.

`node scripts/jobs-check.mjs --shots <dir> [--size 1280x720]` plays a short shift on the real game and takes the three pictures.
It fails if the list covers another HUD piece. Run it through a symlink from a worktree, as for `ratsq-check.mjs`.

Job text never names the mouse hole. The cabin's inside is "the Rat Cabin" and nothing else, in every row, toast and report
line (`test/jobs.test.mjs` reads them all).

## Gary's review in cash

Gary's verdict also pays or fines on the spot, by how many of his stops failed (`GRADES` in `web/js/garypay.js`, pure):
none pays 1.5 times what a goal pays (`rewardFor`), one pays 0.75, two pays nothing, three is a fine of 0.25 and four a fine
of 0.5. A fine never takes the crew below $0 (`crew.payCash`). The commendations and the Seal are unchanged.
`server/venues/garypay.mjs` watches Gary's own state (done, with the stand checked), not the `verdict` event, which is
pushed after the module's tick. A fine never takes more than the shift has earned so far. His cash is paid at most once
in two days (`save.mods.garypay.day`), so leaving his goal open to bring him back daily earns nothing, and a day played
again is not paid twice. The view
(`web/js/views/garypay.js`) says it in the verdict's own alert and on the report.
`scripts/jobs-check.mjs --gary --day 5 --secs 300` waits for his verdict on the real game (a fine); add `--clean` and
the script hoses the sign and the stand first, for a payout. His cash is whole dollars; a fine cut short by the $0 floor
says its cents.

## The Rat Shack (inside the Rat Cabin)

Walk in the cabin's open front door (cabin tier 1 on) to step inside a crew clubhouse. Interact at the door does the
same. Inside, walk into the door, press Interact at it, or press Back to step out. Each side of the door latches shut
to a Rat it has just let through or refused, until they stop walking at it or step clear (`latchStep`), and only a step
mostly toward the door counts as walking in (`headingIn`), so a held key or a slide along the wall cannot loop them.

The cabin's walls are solid to a Rat on foot (`pushOut` in `web/js/shack/rules.js`, applied in the view's `clamp`). The
doorway is the one gap, and it is wall too while the Shack is shut (the bell, MOW-E's fight). This is client side only:
carts, Gary and MOW-E are steered by the server and still pass through. The toys and the hidden hole stand outside the
walls (`test/shack.test.mjs` pins that). The cabin's exterior draws its door swung open (`views/cabin.js`).

A Rat inside really stands in the cabin's footprint: the room is that footprint drawn `ROOM.S` (2.4) times bigger about
its centre (`web/js/shack/rules.js`), walked at 1/S speed. So the server's ordinary x and z still say where everyone
is, balls, carts and MOW-E still reach them, and no position protocol was added. `toRoom` and `toWorld` convert.

`web/js/views/shack.js` owns the door, the fade, the prompts and the server calls. The room (`web/js/shack/stage.js`
and what it imports) is fetched with a dynamic import when a Rat first comes within 16 m of the door, and built once.
While you are inside, `main.js` draws `views.stage()` instead of the range, so only one scene is drawn. `main.js` does
not know the Shack exists (`test/shack-set.test.mjs` pins that).

The room is two static draws: one merged mesh with the lighting baked into its vertex colours (`bake` in `set.js`,
drawn unlit) and one mesh of painted faces on a single 2048 canvas atlas (`atlas.js`, `signs.js`). The two lights in
the stage exist only for visiting crewmates' avatars. What moves (fridge door, TV picture, bell, dart and putt balls,
aim ring, power needle, cabinet pointer, fish) is one small mesh each in `stage.js`. Budgets are pinned in
`test/shack-set.test.mjs` (20k triangles High, 10k Low; Xbox Auto builds Low). Add a wall or floor by adding a row to
`ITEMS` and a colour function to `FLOORS` or `WALLS` in `set.js`.

Crewmates inside are re-parented into a holder group in the room's scene and shifted to the scaled spot, so `main.js`
keeps moving them in range coordinates. From outside they are not drawn. A seated crewmate is re-posed just before the
draw (`stage()` in the view), because `main.js` poses every mate standing.

The server side is one venue module, `server/venues/shack.mjs`; `crew.mjs` is untouched. It decides who is inside,
validates and charges every purchase, relays the shared switches (TV, fridge door), seats and one-off sounds, and keeps
the Shack's memory. Actions are `{ t: 'shack', k }` with `k` one of `in`, `out`, `buy`, `pick`, `tog`, `pulse`, `sit`,
`score`, `book`. Each kind has its own rate limit. The per-tick snapshot is small (`s.mods.shack`: ownership bits,
the two picks, the switch bits, who is inside). Lockers and trophies come in one `book` event, sent on request.

Purchases (`ITEMS` in `rules.js`) are cosmetic only: no perk, pay or upgrade tier may ever hang off one
(`test/shack.test.mjs` asserts the item keys). An item's index is its bit on the wire, so only append to `ITEMS`.

The no-exploit rules live at the top of `server/venues/shack.mjs`: nothing pauses or pays inside, a knockdown lands
as usual and throws you out the door, the Shack shuts for MOW-E's fight and at the bell, you get in only at the door on
foot mid-shift, and the server holds a Rat inside to the footprint.

Save: everything is under `save.mods.shack` (`own`, `pick`, `hist`, `rats`). Nothing else in the save changed and the
save version did not move. A save without the key loads as an empty Shack. The milestones it had already passed are
stamped day 0 and read "Before the Shack kept records". `hist` is the day each milestone was reached. `rats` holds the
per-Rat counters `careerByName` never kept (`RAT_KEYS` in `history.js`), counted from the first shift on this build.
Almost everything shown is read from existing save fields (`totals`, `careerByName`, `trophies`, `lostFound`, `mowe`).

`node scripts/shack-check.mjs --shots <dir>` takes the pictures on the real game (`--look bare|mid|full`), `--perf`
measures frames, draw calls and leaks in and out, and `--mp` runs two seats through the room together. From a worktree
under `.claude/`, run it through a symlink as for Range Rat² above. After a script moves a Rat by setting `rr.me`, the
server needs a moment to believe the walk before the door will open (`serverAt` in the script).

## Stadium stands

`web/js/stands.js` builds each stand as one merged mesh and its 140 fans as
one InstancedMesh, so a stand is two draw calls. The fans' matrices are
written once. Their bob, wave and raised arms run in the vertex shader from
`uT` and `uBob` (`live.fans` in `venues.js`), which `tick` sets from
`crowdBob`. Do not add a per-frame matrix loop. Both meshes keep real
bounds so a stand that is off screen is not drawn. Xbox Auto builds the low
fan (48 triangles, no arms). The budgets are pinned in
`test/stands.test.mjs`. Seat colours follow the three actual request zones per side in
`stadium.js`. The gaps are neutral. When a request changes, read the
static seat transforms in `souvreq.js`. High uses the fans' own arms via
`aRequest` and Xbox uses the pooled request arms.

## The Orbital's Lift

`web/js/lift.js` builds the mast, the boarding pad and the car as one
merged mesh each on one shared material, so the Lift is three draw calls
plus the instanced warning lights. The winch is a list of parts that
`views/upgrades.js` merges into its own mesh. The car's ceiling comes
first in its index. While the camera is inside the car, its
`onBeforeRender` draws only the ceiling, so a rider's view stays clear.
Keep the roof flat at `LIFT_ART.ROOF` (Gary stands there) and the mast's
radius unchanged (the star named Gary frames it). The budgets are pinned
in `test/lift.test.mjs`.

## The Upper Deck and the bay dividers

`web/js/deckkit.js` merges the deck's legs, back wall, bay posts, striped
beam, rail and stairs into one mesh. The floor stays its own mesh in
`venues.js` for its wood texture. It is solid from below, where the frame
carries a painted ceiling. Do not fade it: the mats, bags and golfers on
top then float in mid-air. The bay
dividers are one InstancedMesh of a small merged panel, and
`live.setBays` still sets its count. Keep the bay openings clear between
the low rail and the beam. The budgets are pinned in
`test/deckkit.test.mjs`. The panels on the stairs' sides (`stairSide`) are
flat faces inside the treads' overhang, so the stairs are no wider. Low
gets fewer of them.

## The washer's nozzles

`web/js/nozzlekit.js` gives the pressure washer one nozzle shape a tier of
the wand row: the red stub, the wide yellow fan, the long green turbo and
the foam cannon with its bottle. Each is one small cached mesh, and
`props.js` swaps the geometry when the tier changes. The colours still come
from `NOZZLE` in `upgradevis.js`. The dive gear has no model of its own:
mates see a mask whose frame colour follows the tier (`people.js`).

## Headset (`?vr`)

`?vr` adds an Enter VR button and lets three.js drive the frame loop.
A Quest's own browser gets the same without the switch (`isQuest`), and
`?novr` turns that off. Anywhere else nothing changes. `web/js/vr.js` parents the camera to a rig.
Each frame `begin()` resets the rig, so the game's camera code runs as on
a screen, and writes the head's yaw and pitch into `me`. `place()` then
gives the rig the game camera's position and yaw, and three.js puts the
head on top. Pitch and roll from the game are dropped on purpose. The
right stick turns in 30 degree snaps. The pure rules are in
`web/js/vrrules.js`.

The controllers hang off `hands`, a group that keeps the rig's last pose
and is never reset, so the game can ask where a hand is mid-frame. The
tool hand carries `fpGear`. `vr.aim()` is that hand's ray, and the
washer sprays along it. A pick-up takes the ball in reach nearest the
spot that hand points at (`vr.point`), so the server's reach rule is
untouched. `tactile()` and the spray pulse the tool hand, and a
knock-down pulses both.

The buttons are `XR_BTN` in `vrrules.js`. The tool hand does things:
trigger uses what you hold, A is Interact (and the pad's A, which floats
you up in water), B backs out, the grip swaps what you hold, the stick's
click is the knife. The other hand is the extras: trigger brakes the
cart, grip is Call, X opens the shop, Y the pause card. With a card up
`XR_CARD` applies instead: A is only OK, the grips page, X is nothing.
When a card opens or closes, `pads()` reports no buttons until all are
let go. The PA card is a line on the board, not a card: it must not take
the hands. `vrWords` rewrites the HUD's pad glyphs as these names.

At a bay the tool hand holds a club. Hold the trigger and swing: the
hand's best speed the way you aim is the power (`armStrike`, 5 m/s is
full), and the strike goes through `swing.strikeBy` like a mouse or
stick swing, with a fixed loft because the head looks down at the ball.
A fast move of the hand calls `knifeSlash`, whose own rule decides. Driving, `place()` sits the rig in the cart's seat facing the
way it drives (`seat` in `createVR`), not on the chase camera. Jump is
off while presenting. Floating up in water is separate and stays.

During a flyover (`cine`) the rig always follows the game's camera and
the briefing card rides with the rig. The driver's own model is hidden
from its driver. A view that draws its own scene (`views.stage()`) is
drawn through `vr.stageCam`, an eye parked at that view's camera: its
camera has no parent, so the headset would otherwise sit at the scene's
origin.

`touches()` in `vr.js` adds body gestures that repeat what a button
does, so nothing depends on them: the tool hand on the watch opens the
shop, and the tool hand behind the head swaps what you hold. The cart's
engine hums in both hands while it moves. All three exist only while
presenting.

Settings shows three more rows with `?vr`: turning (snap or smooth),
the comfort vignette, and the tool hand. Left swaps the two controllers
whole in `xrPad`, and `dress()` moves the tool and the arm with the
watch. The watch shows the cash, the clock and the shop and menu buttons.

A headset cannot show HTML. `web/js/vrpanel.js` paints the open card
(`menuRoot()`, a story card, the day's beats) into a texture through an
SVG `foreignObject` with the page's own stylesheets, so a new card needs
nothing extra. The laser maps a hit back to the page and focuses or
clicks the real element. The kitchen, garage and chest overlays draw on
a canvas of their own, so `games()` in `vr.js` shows that canvas as a
screen ahead of you. The stick and buttons play them. The laser does not. The prompt board and the watch read the HUD's text by element
id five times a second.

Each controller wears a glove, and the tool hand a plain sleeve, so both
hands always show. The first shift in a headset runs a walkthrough: one
control at a time on a sign above the prompt board, each ticked off by
doing it (`COACH` in `vrrules.js`, `coach()` in `vr.js`). It is kept in
`localStorage` as `rr-vr-coach`. In a headset the Controls card shows
the two hands (`vrControlsHtml`) and a button that starts the
walkthrough again. Keep its words clear of button glyphs and key names:
`test/buttonlint.test.mjs` reads them.

Tipping the tool hand over (`tipped` in `vrrules.js`) pours what I carry
into the bucket, a tube or a field return, through the same actions the
Interact button runs. Looking at a hand shows a tag naming its buttons
(`handTags`, `looksAt`).

Comfort rules, all in `place()` and `begin()` in `vr.js`:

- A view that is not from my own eyes (`cine()`, or the game's camera
  more than `VR.AWAY` from me and not looking my way, while I am not
  driving) is shown as still
  views with a fade to black between. The rig never rides a moving
  camera. Do not go back to following it.
- `eyeFix` holds my eyes at the game's eye height wherever the headset
  put its origin. A change that lasts (sitting down) is put right behind
  a blink to black, never slid. The
  fake headset starts at zero, so only a real one shows a wrong origin.
- Cards open along `gaze()`, where the head really faces, and come back
  in front if left behind. Card and mini-game screens are at most 1.25 m
  tall.

Settings > Graphics has a fourth choice in a headset, `headset`: the
Xbox tier with more full golfers from further away (`profileFor`).
Auto on a Quest is still the Xbox tier.

`node scripts/vr-check.mjs --shots <dir>` drives the mode with a fake
headset (run it through a symlink from a worktree, as for
`ratsq-check.mjs`). `--lefty` runs it left-handed. It proves the wiring only. Frame rate and comfort
need a real headset.

Graphics Auto gives a Quest's browser the Xbox tier (`isQuest` in
`web/js/perf.js`). Add `--quest` to the check to build that tier.

## Ground flicker and walkers

The ground plane has a polygon offset that pushes it back in depth. The
fairway lies 5 mm above it, and from a height the two flickered: about
6,900 pixels a frame from 60 m up, 35 with the offset. Keep the offset
when changing the ground material.

Flat layers on the grass are ordered by `polygonOffsetUnits`, because a centimetre of height is not enough from the
Lift: the rough (-2), the target greens (-4), the Ping Track (-5, -6), the County lawns (-6), the yard numbers (-7), the
ground shadows (-8). Give a new layer its own step, and keep it under `SHADE_Y` (`groundshade.js`) or it hides shadows.
Keep `polygonOffsetFactor` at -2 for all of them. A bigger factor pulls the layer toward the eye when it is seen at a low
angle, and shadows then paint over balls, boots and the shed's floor.

The rules treat a bridge as flat ground at 0. `deckY` in `web/js/decks.js` says how high its boards are, and `main.js`
lifts balls, Rats, carts and their shadows by that much when it draws them. Change it with the bridges in `terrain.js`.

Other players and the hired help are drawn by `web/js/walkers.js`, one
snapshot behind and at a steady pace between the server's ten snapshots
a second. Easing toward the newest spot made them lunge and slow.

## The jumbotron and the Owner's statue

`web/js/jumbokit.js` merges the Stadium jumbotron's frame into one mesh.
The screen stays a separate plane, because `views/stadium.js` finds it by
its plane geometry and draws on it. Keep the legs at `JUMBO.LEG` and inside
`JUMBO.D` (the repair shed stands behind one), and keep the space under the
cabinet open: the promotion reveal looks through it.

`web/js/statuekit.js` builds the Owner's statue as one indexed mesh. Xbox
Auto gets the low build. The name plate hangs at `PLINTH.PLATE_Y` on the
plinth's flat front face. The budgets for both are pinned in
`test/jumbokit.test.mjs`.

## The car park and the Mower Shed

`web/js/lotkit.js` builds the car park as two draws: the paint (bay lines,
arrows, the cars' shade) and everything that stands up (six cars, kerbs,
wheel stops, cones, the P sign). Keep the paint a decal with a stronger
offset than the asphalt's in `scenery.js`. Without it the asphalt draws over
the lines, which is how they went missing before. Add a car with a row in
`CARS`, or a shape with a row in `KIND`. The customers' path and the walk to
the cars at the bell cross the lot, so nothing taller than the kerb may stand
on them. The living moments use the aisle too.

`web/js/shedkit.js` is one mesh laid over the plain shed that `terrain.js`
bakes on `MOWER_SHED_BOX`. Its loft hangs past the walls to hide the old lid.
Keep the doorway and the middle of the floor clear: MOW-E starts there and
`mower.js` hangs its rattling door in the opening. Nothing in either kit is an
obstacle.

Both use `web/js/toyparts.js`: flat panels, panes laid on a leaning face, and
block letters (`lettering`) for a sign with no texture and no draw call of its
own. The old cars' 72 random draws are still burned in `scenery.js`, so the
flowers and birds keep their places. The budgets are pinned in
`test/lotkit.test.mjs`.

`node scripts/scenery-check.mjs --shots <dir>` pictures all three pieces from
fixed spots and prints the cost of each view (`--ua xbox --graphics auto` for
the Xbox build, `--dusk <file>` for the real walk to the cars). Run it through
a symlink, as for `ratsq-check.mjs`.

## The downrange targets and yardage boards

`web/js/targetkit.js` paints a bullseye on each target green and builds the
striped flagpoles, the dashed rings and the 100/150/200 boards. The three
bullseyes are one mesh (`terrain.js`). Its rings sit side by side at one
height and never overlap, so they cannot flicker. It sits above the mown
circles in `scenery.js`; keep `TARGET.R` equal to the radii there. The
dashed rings are one opaque mesh (`props.js`, off on Xbox Auto). Keep the
pennants named `flag-<id>`, because `views/greens.js` waves them, and keep
the poles in `flagMeshes.poles`, because Tiered hides them. Nothing here is
an obstacle and `MAP.FLAGS` is unchanged. The budgets are pinned in
`test/targetkit.test.mjs`.

## The creek's dressing

`web/js/creekkit.js` adds the stones on Dimple Creek's banks, the reed
clumps, the pond's dirt bank and the foot plank's boards as one merged mesh
(`terrain.js`). The bank is 7 cm high and open where the creek runs through. It is
scenery only: nothing in it is in the rules. Stones stay out of the water
and under `DRESS.STONE_H`, and nothing is placed near a bridge or in the
pond. The pond's stones (`shoreSpots`) also keep off the jetty and the east
side, where divers use the grotto. The seed is fixed so every client sees the same creek. The budget is
pinned in `test/creekkit.test.mjs`.

## The County's yards, the rock and the tractor

`web/js/countykit.js` builds the four lawns, the kerb, fences, mailboxes, the
Gnome, the pool and the drones. `views/countyhouses.js` gives the houses as
parts for the same mesh, with detail on the yard side only. The whole set is
three draws: the lawns (a decal with a polygon offset, or they flicker from the
tee), everything that stands, and the painted words (`yardnums.js`). The lawn's
stripes sit side by side and never overlap. A drone is a body, one instanced
mesh of four rotors and a basket. All drones share geometry and materials.

`web/js/fieldkit.js` builds Dimples Rock and the Old Tractor, which share one
mesh with MOW-E's shed in `terrain.js`. Keep each as big as its circle or box in
`map.js`. The budgets are pinned in `test/countykit.test.mjs` and
`test/fieldkit.test.mjs`.

A `mergeParts` part with no `color` keeps its geometry's own vertex colours.

## The Living World

`web/js/views/living.js` keeps one clock and runs four systems under
`web/js/living/`. Everything shared is a function of the shift clock and
the day (`clock.js`: `hash`, `slotAt`, `windAt`), so the crew sees the same
goose in the same place and nothing is sent. Reactions to a nearby player
(a goose hissing, a frog diving, a customer's nod) are local to a screen.
Nothing touches a real ball, the economy or the save.

- Wildlife (`wildrules.js`, `wildkit.js`, `wildlife.js`): ducks, a duck
  family, geese, squirrels, perched birds, butterflies and bees, frogs and
  one rare visitor on about a day in three. Squirrels need the near trees
  from `ctx.scenery.shadeTrees`.
- Breeze (`breezerules.js`, `breezekit.js`, `breeze.js`): leaves, pond
  rings, lily pads and fish, the road behind the lot at z 46, and one cheap
  effect per venue. Leaves, rings and bugs move in the vertex shader. The
  bunting and flower beds sway through an `onBeforeCompile` patch found by
  the names `spruce-bunting` and `spruce-flowers` in `views/spruce.js`.
- Moments (`momentrules.js`, `momentcast.js`, `moments.js`,
  `momentscripts*.js`): 28 little scenes, one about every 95 seconds, three
  slots in four, dealt like a deck so a day does not repeat one. Add a
  moment with a row in `MOMENTS` and a script of the same id. A Gary moment
  never plays while the real Gary is on site.
- Customers (`custbits.js`, `regroster.js`, `regulars.js`): bits on the
  real customers through `crowd.setBits`, which only replaces the pose of a
  customer who is addressing the ball. A real swing always wins. The
  regulars are toy figures on a seven-day roster and never take a mat.

Every animal, prop and person is a rigid vertex-coloured toy on the one
material from `toykit.js`. A pool with nothing on it is not drawn, so an
idle system costs no draw calls. People are flipbook actors from
`toyfolk.js` (one mesh, a few poses, no bones). Graphics Low and Xbox Auto
build fewer and simpler copies and slow far updates. Reduce Motion removes
hops, spins, flashes and sway. Budgets and determinism are pinned in
`test/living*.test.mjs`.

`node scripts/living-check.mjs --shots <dir>` pictures the tour and every
moment on the real game. `--perf` compares frames, draw calls and triangles
with the living world on and muted in the same page. `--day N` picks who is
in. Run it through a symlink, as for the check script above.
`rr.living.force(id, seconds)` holds a moment, `rr.living.mute(true)` turns
everything off, and `?noliving` never builds it.

## Cart feel and seeing double

The cart's handling numbers are in `CART` in `web/js/sim.js`: `TURN`,
`BRAKE`, `COAST`, and the sprint (`SPRINT`, `SPRINT_SECS`, `SPRINT_ACCEL`).
The sprint is the driver's own bar in `main.js`, as on foot: the server only
leaves room for it in `driveTo`. A ping boost and the sprint never stack
(`cartBurst`). The first cart has the 4.2 m reels and the reel upgrade has
7.5 m ones (`cartReel` in `perks`). The reel model is drawn from that width,
so change the number only.

Half of golf-ball knockdowns leave a Rat seeing double
(`web/js/concussrules.js`). The server draws it from its own hash, never the
shared rng, and sends the seconds left as `double`. `concussview.js` copies
the finished frame at half size onto a 2D canvas over the game and shifts
it. It exists only while concussed and is off in a headset. Reduce Motion
holds the second image still.

## The MOW-E fight

The rules are pure and live in `web/js/mowe.js`: `BOSS` holds the numbers and
`FIGHT` the three stages. `server/crew.mjs` (`stepBossFight`) runs them and
`web/js/mower.js` draws the snapshot. The stage follows the gunk left (two
thirds, one third) or the fight's clock (40 s, 80 s), whichever is further
on, so a crew that only watches still meets all of it. Each stage loops its
own `SCRIPT` of attacks and starts with a roar.

- Charge: tracks one Rat, locks, then dashes down the striped lane. One,
  two, then three in a row.
- Clippings (`lob`): one clump at every Rat on foot and a few beside them.
  Each lands on its marked circle. `spinlob` at stage 3 puts a ring of
  them just outside the blades.
- Blades (`spin`): a marked disc `SPIN_R` wide, then everyone inside is hit.
  It only spins when a Rat is within `SPIN_NEAR`. Otherwise it charges.
- Laser: 1, 3, then 5 lines (1, 2, 3 for a crew of one or two).
- Cough: the breather, shorter each stage.

Keep every attack decided and locked on the server and shown for its whole
warning. New draws use `h01`, a hash, never the crew's shared `rng`: the
seeded goldens in `test/seam.test.mjs` play this fight with an idle crew
and move whenever the fight's timing does.

There is still no fail state (the owner: "we shouldn't fail"). A fight the
crew does not finish ends at `SAFE_BY_N` or the bell: MOW-E shakes the rest
off, is tame all the same, and `bossPayout` pays no bounty and no gold. A
knockdown no armour saved puts `REGUNK` spray-seconds back on the meter.
`GUNK_BY_N` is the spray the crew needs. MOW-E 2.0 wears `ENCORE_GUNK`
times as much. The server washes with `capped`: the meter cannot empty
faster than `MIN_SECS`, however many Rats spray and whatever the nozzle.
The hired help draw no clumps and their knockdowns do not count against
the clean bonus. The view builds `BEAMS_MAX` laser strips: raise it with
`beamCount`.

The boss is drawn `FIGHT.SIZE` times the pet (1.6, 1.75, 1.9). The lane's
half width (`KNOCK_R`), the washer's extra reach (`BODY_R`) and the ground
shadow follow that. The teeth, bull bar, stacks and horns are one merged
mesh and the blades another (`mowekit.js`), shown only in the fight. Every
round warning on the grass is an instance of one disc (`mowe-marks`) and
the clumps are one instanced mesh (`mowe-clumps`), so the fight adds four
draw calls at most. `mower.js` exposes `shake`. `main.js` moves the eye by
it, and skips it in a headset and with Reduce Motion on.

`node scripts/bots/mowefight.mjs` plays scripted fights on the pure rules
and prints who wins, how long it takes and what hit them.
`test/mowefight.test.mjs` uses the same bots: a Rat who watches is almost
never hit, a competent crew wins inside the clock, and an idle one gets no
bounty. Retune against that table.

`node scripts/mowe-check.mjs --shots <dir>` pictures every stage and attack
on the real game (`--crew 4 --spray` for a crew that wins). `--perf` reports
the draw calls and triangles of the frame and of MOW-E's own objects on
Xbox Auto. Run it through a symlink, as for `ratsq-check.mjs`.

## The closed pond and the last-minute clock

The pond fills on Club day 2 (`clubdays.js`). Until then `terrain.js` shows
its own `pond-closed` group (mud flat, tape, sign), switched by
`terrain.setPond` from the snapshot's `pond.unlocked`. Do not put it back in
the `dry` group: that group hides at the Club's first day, when the creek
starts running, and the pond was bare grass for a day. The breeze's lily
pads, ripples and fish follow the same flag.

`web/js/lastminute.js` draws the big clock for the last 60 seconds of a
shift. It is one HTML element, written once a second.

## The Visitors (the saucer and the mileage claim)

Every few days a saucer takes one Rat to the back fence and leaves a claims
adjuster there. The walk back is paid as mileage. The rules, the numbers and
the safety list are at the top of `web/js/uforules.js` (pure,
`test/ufo.test.mjs`).

The server side is one venue module, `server/venues/ufo.mjs`, last in
`MODULES` so its morning can read the other modules' event days. `crew.mjs`
and `main.js` are untouched (`test/ufokit.test.mjs` pins that). It draws from
its own hash of `crew.todayKey` and the day, never `crew.rng`. A visit needs
day 3 or later, three days since the last one, and a morning that belongs to
nothing else (Gary, MOW-E, Promotion Day, a venue's first morning, a Gold
Rush, the finale). Mid-shift it also waits out Gary, the dragon, a story
card, a breakdown and any live event. To add a new big event, add it to
`eventDay` or `eventLive` in the module.

An ordinary Tournament day is not an event day: every Club day from the
fourth is one, so blocking them kept the saucer away from the Club for good.
The visit waits out a flight instead (`flightBusy`). Do not block a whole day
for anything that happens on most days of a venue: `test/ufo.test.mjs` runs
forty days at each venue and fails if one gets no visits.

A pick who keeps escaping the beam cannot keep the saucer overhead. It locks
on to `UFO.PICKS` Rats at most and searches `UFO.SEARCH` seconds in all,
then leaves.

The Rat is moved once, at the lift: the server puts them at `UFO.DROP` and
holds them there with the `clamp` hook until they are set down. Everything
else is drawing. Pockets, cash and the quota are never touched. The bell ends
a visit wherever it is and pays a filed claim what it has accrued.

Actions are `{ t: 'ufo', k }` with `k` one of `file`, `sign` and the dev-only
`force` (needs `RR_DEV`). The snapshot `s.mods.ufo` exists only while a visit
is on. The save is `save.mods.ufo` (`last`, `n`): a save without it has never
been visited, and a visit in progress is not saved. The cash paid is also
counted in `crew.stats.ufoCash`, which `crew.mjs` sums into
`save.totals.ufoCash` like every stat. A save without it reads as zero.

`web/js/views/ufo.js` draws from the snapshot. The models
(`web/js/ufokit.js`) are a dynamic import on the first snapshot of a visit,
and the group is in the scene only until it ends: five meshes, three
materials, no lights. On Xbox Auto that is 1,648 triangles. On a screen the
taken Rat's camera rides the beam through the view's `camera` hook. With
Reduce Motion or in a headset the view is never moved: a small black sphere
round the eye fades in for the trip. Mileage counts walking only
(`stepClaim`): a cart ride pauses it, and the speed limit is a budget that
refills, because positions arrive in steps.

`node scripts/ufo-check.mjs --shots <dir>` forces a visit with two seats,
plays the claim through the real Interact key and prints the cost. `--calm`
checks Reduce Motion. Run it through a symlink, as for the check scripts
above. `rr.ufo.force()` starts one from the console on a dev server.

The claim's line on the report is a view line (`reportLines` in `web/js/views/ufo.js`, from the `row` event sent at the
bell). It is not a module report row, because only two of those show.

## The drinking game

An opt-in mode for adults playing together. It is off unless a crew turns it on, and off means off: no events, no
snapshot key, no save key, and the pause menu is as it was. The switch is one checkbox in the lobby, a row in
Settings, and (once on) a button on the pause menu that opens the rules card. It is crew-wide and saved with the crew.

The rules and the pacing are `web/js/drinks/rules.js` (pure, `test/drinks.test.mjs`). A **take** is a sip for the Rat
it happened to. A **give** is a sip to hand out: the giver steps a strip of names (the D-pad's left and right, or the
bracket keys) and after `PICK_SECS` it goes to the name shown, which starts as a random other Rat. With one Rat to
give to it goes at once, and a solo Rat is never offered one.

There are seven rules, on three ideas: you got wrecked (a ball, MOW-E or Gary's cart flattens you; you run out of air),
you wrecked a friend (you run one over or knife one, and you drink), a hero moment you hand out (a JACKPOT on the cart,
the pond chest or a treasure), and the two things everyone sees (the dragon, a failed inspection). Every rule is a
moment the whole couch can see. The first build had twelve, and the kitchen, the washer, plain cart pings and the
cabin door read as random chores: do not bring them back. Add a rule with a row in `RULES`, a line in `WHY`, and a
trigger in the server module, and keep the list short enough to remember without the card.

The dragon's round: the growl puts "grab an egg" on every screen, the module follows each egg by ball id from its
`spawn` to its `gone`, and when the last egg is gone, or everyone playing has one, each Rat with no egg takes a sip.
Everyone with an egg is a `safe` event and nobody drinks. The bell drops an open round.

`LIMITS` holds the caps: one sip per Rat every 45 seconds and six a shift, one give-out earned every 30 seconds and
six a shift. The words say "sip", never an amount (the test checks). "I'm sitting this out" keeps one Rat out of every
moment without turning the mode off. It is kept by name in the save.

`server/venues/drinks.mjs` is a venue module that only listens. It uses the `knockDown` and `ping` hooks and
reads everyone else's events from `crew.events` in its tick. That list is swapped at every flush, so the module
finishes the old list before it starts the new one (`scan`). It never touches a ball, the cash, a goal or the game's
seeded dice (the stand-in pick has its own). Actions are `{ t: 'drinks', k }` with `k` one of `on`, `out`, `to`, `wait`
and the dev-only `force` (needs `RR_DEV`). Events are `{ t: 'drinks', k }` with `k` one of `on`, `out`, `give`, `sip`,
`pass`, `dragon`, `safe`. The snapshot
(`s.mods.drinks`, absent while off) is `{ on, out?, g?, t? }`: who sits out, the gives in hand, and at the report the tally.

`web/js/views/drinks.js` is HTML only: the banner under the crew list (its own element, so it never pushes a memo or
the PA out of the centre), the picker strip, the `#drinks` card, the lobby row and the report's tally. The picker is
not a card on purpose: it must not take the controls from a Rat who is driving or underwater. The picker reads the
give in hand from the snapshot, not the event. `main.js` knows only that `drinks` is a card (two lists).
`settings.js` has `addRow` for a feature's own rows.

`node scripts/drinks-check.mjs --shots <dir>` runs three seats through it on the real game (through a symlink from a
worktree, as for `ratsq-check.mjs`). The dev routes `/api/dev/dragon` and `/api/dev/dizzy` are the dragon and the
knockdown, and the `force` action is the jackpot.

## Fairway Futures (the betting board)

From the Stadium on, the crew can stake the bank on yes/no markets about the shift. The house (Fairway Holdings)
takes the other side of every trade, so it works solo. The rules, the prices and the safety list are at the top of
`web/js/market/rules.js` (pure, `test/market.test.mjs`).

There are two kinds of market and the board labels them. **Honest** ones nobody can cheaply decide (the saucer, the
dragon's side, a seeded share price): the house knows the real chance and adds `MKT.VIG`. **Insider** ones the crew
can throw on purpose (miss the target, fail Gary, walk into MOW-E, a named Rat sees double, burnt orders). Fixing
them is the feature, not a bug. Four things keep it from being free money: the side you can throw is priced as if
you will, the price climbs with each lot the crew buys (`slip`), each side takes only `lots` lots from the whole
crew, and Compliance audits a crowded winning insider book one time in `AUDIT_IN`. `fixTable()` prints what a tidy
and a lazy fix net, in lots. `THROW` holds the cost of each throw: the target's and Gary's were measured with bots,
the other three are estimates, so re-tune `yesP`, `lots` and `slip` if play shows a throw is cheaper. Add a market with a row in `MARKETS`, a line in
`listFor`, and its observation in the server module. An insider row also needs a `THROW` entry.

A lot is 1% of a reference shift (`lotFor`: yesterday's income, or half the best shift ever on the day a crew is
reloaded, because yesterday's income is not saved). A Rat may stake
`PLAYER_LOTS` lots a shift, counted by name, and the whole crew `CREW_LOTS`, so extra names do not raise the ceiling. 

Every insider price follows the crew's own record (`recordOdds`), so no side is a gift to a crew that ends up on it
anyway. The module keeps, for each insider market, a fading count of how it came out, staked on or not, and how many
listings ago it last came out YES (saved as `r`). YES costs the most of three things: the listed price, how often it
has come out YES plus `EDGE`, and `HOT`, which makes a market dear for four listings after a YES. NO always costs
`PMAX`: it is the side a crew delivers by simply doing its job, so any cheaper price pays a crew that throws one day
and plays straight the next. Before there is a record the house assumes the dear side for every crew alike (`PRIOR`).
Do not price anything from who is connected or who worked: a first build did, and a second name online for the last
second before the bell bought Gary YES at 20c instead of 80c.

So a fix has a rhythm. A crew that throws the same market on a rota pays `HOT` prices, and the best rota on all five
markets together is worth about two lots a shift after the throws' costs (`test/market.test.mjs` pins it). The Gary
and MOW-E fixes open only after a few clean visits: two for Gary at the County, four boss days for MOW-E. Gary's
Stadium price needs about thirteen clean visits, so in practice his fix is a County one. Gary's YES has a second
listed price from the County on (`late`), because the Seal he withholds is worth far less of a shift there.

What the bots measured (36 crews, 456 shifts, then 12 runs of each throw): with no throw, no insider side is worth
more than a third of a lot on a day it lists. A tidy target fix nets about nothing at the Stadium and +3.6% of the
day at the County, a tidy Gary fix +2.4% at the County. A lot is 1% of yesterday, and a Stadium crew earns a sixth
more each day, so fixes are thinner there. The harness is not in the repo: it was `scripts/bots/late11.mjs` with
policy files that record each book's prices and outcome.

`server/venues/market.mjs` sits just before `ufo` in `MODULES` (`ufo` stays last). It polls crew state each tick and
uses the `knockDown` and `serve` hooks. It never scans `crew.events`, except to read the side of a fly-by forced with no growl (a dev route). It settles in `reportRows`, the one hook that
runs after the review is judged, and returns no rows. Winnings go to `crew.cash` only, never `crew.stats.cash`.
Trading is open in the lobby (the listings that do not wait on the morning) and for the first quarter of the shift.
A market whose event never had its chance is voided and refunded. Actions are `{ t: 'market', k: 'buy', id, side }`.
Events are `{ t: 'market', k }` with `k` one of `buy`, `res`, `no`, `boot`. The snapshot `s.mods.market` is rebuilt
only when a book changes. The save is `save.mods.market` (`d`: the last day settled, so a replayed day lists
nothing; `net`; `k`; `open` and `od`: the stakes a restart gives back and their day; `r`: the record). A restart gives back
open and winning stakes only, never a side that had already lost. A day whose shift has begun is saved as settled,
staked on or not: its honest outcomes are seeded by the day, so a restart must not sell them again.

The share price, the named Rat and the audit are drawn from `k`, a secret the server makes for each crew and never
sends. Do not draw them from `crew.todayKey`: it is a hash of the crew code, so a player could work them out. The
dragon's side and the saucer's day are the game's own draws and still come from it.

Gary's market is priced against his review in cash (`garypay.js`). If that grading changes, change `THROW.gary`
and re-tune.

`web/js/views/market.js` is HTML only: the `#market` card (opened from the lobby and the pause card), the ticker
strip and the settlement sheet on the report. `main.js` knows only that `market` is a card (two lists). The ticker
stays quiet for markets the bell itself settles.

`node scripts/market-check.mjs --shots <dir>` runs two seats through it on the real game and throws the fries
market (through a symlink from a worktree, as for `ratsq-check.mjs`). `scripts/padnav-check.mjs` drives the board
with a controller at the end of each pass.

## Golf Ball Slots

A one-armed bandit on Rat Corner's paving, from the Range Club on, played with the crew's in-game cash. It stands
outside on purpose: the clubhouse is behind the fence and cannot be walked to, and the Rat Shack keeps its rule that
nothing inside pays. The Shack's `ITEMS` and its tests are untouched.

The rules, the pay table and the safety list are at the top of `web/js/slots/rules.js` (pure, `test/slots.test.mjs`).
All three reels carry the same strip of 20 stops (`STRIP`), so there are 8,000 equally likely results and the return
is an exact number: 92.075%, with a win of some size on 36% of pulls and the jackpot (three gold balls, 200 chips)
on 1 pull in 8,000. `returnOf()` computes it. The test fails if an edit to `STRIP` or `PAYS` leaves 90% to 94%, and
it pins the exact figure, so change the table and that line together.

The three chips are sized from the venue's ball rate times its goal reward (`stakesFor`), rounded down to 1, 2 or 5
times a power of ten, and fixed at the opening bell. The top chip is capped so the jackpot is never more than half
the fee of the next promotion (`topChipMax`; the Orbital and the endless range use the last fee). Sized from the
ball rate alone, the late venues' chips ran away: a $10M jackpot against a $3M fee. Each Rat may stake six top chips and pull 30 times a shift
(`LIMITS`), counted by name so leaving and rejoining does not reset it. The crew as a whole may stake one Rat's
limit for each Rat clocked in (`houseCap`, six at most), so a new name or a second screen is not a new limit.

The server side is one venue module, `server/venues/slots.mjs`, placed before `ufo` (which must stay last).
`crew.mjs`, `sim.js` and `main.js` are untouched. A live crew's result comes from `node:crypto` (`draw`), never
`crew.rng`. Keep it that way: the snapshot shows every result, and a seeded stream could be worked out from a few
pulls and played with the big chip only on winners. `drawStops` is the seeded draw, used when a test sets `st.salt`. The stake leaves `crew.cash` at the pull and the prize is paid
when the reels stop, or at the bell if that comes first. One spin runs at a time. A pull carries the Rat's pull
count as their screen knew it, so a message sent twice is stale. A win is cash in the bank only: it is not in
`crew.stats`, a Rat's career, a goal or the quota. The report card gets one line, "Golf Ball Slots: $X in, $Y
out.", through the view's `reportLines` from the `day` event. It is not a module report row: only two of those show,
and the machine must not push out an event's.

Actions are `{ t: 'slots', k }` with `k` one of `spin` and the dev-only `rig` (needs `RR_DEV`). Events are
`{ t: 'slots', k }` with `k` one of `spin`, `end`, `no`, `day`. The snapshot `s.mods.slots` is `{ k, s?, l?, p? }`: the
chips, the spin in progress (who, the stops, its clock), the line it left, and what each Rat has staked today. The
save is `save.mods.slots` (`n`, `jp`: pulls and jackpots ever, and `open`, the stake of a spin still turning, which a
restart gives back). A save without it has never pulled.

`web/js/views/slots.js` draws from the snapshot, so every Rat round the machine sees the same reels. The model
(`web/js/slots/kit.js`) is a dynamic import inside `SLOTS.LOAD` metres and in the scene only inside `SLOTS.SHOW`:
five draws at rest (cabinet, lever, the three drums as one InstancedMesh, the two signs on one canvas, the bulbs),
a sixth while gold balls pour out. On Xbox Auto that is 784 triangles at rest. The budgets are pinned in
`test/slotskit.test.mjs`. The drums are real: `rotation.x = stop × REEL.STEP`, and the rows above and below the line
are what is next on the strip. The timing (`TIMING`, `reelAt`) is shared with the server, which pays `SETTLE`
seconds after the last drum stops. When the first two drums match, the third runs `TEASE` longer.

Only Interact pulls. The use button is the hand's (a click or the trigger picks up, sprays and swings), so it must
never spend cash: do not give the view a `use()`. Interact pulls only while a pull would go through: at a limit,
short of cash or while a mate spins, the prompt goes and the button is the game's again. The cabinet is solid to a
Rat on foot (`pushOut` in the view's `clamp`, client side like the Rat Cabin's walls). It never pushes north, where
the fence is, so a Rat who lands inside it is stood beside it. The pad's left and right, or the bracket keys,
step the chip. The panel on the
right is one HTML element with no buttons, so it is not a card and takes no focus. Reduce Motion keeps the bulbs
steady, pours no balls and never washes the screen gold. In a headset the machine, the prompt and the pull work,
but the HTML panel is not shown (the pay table is painted on the cabinet) and the chip cannot be stepped.

`node scripts/slots-check.mjs --shots <dir>` plays a loss, a returned stake, a win and the jackpot with two seats
through the real Interact key, checks the bank after each and prints the cost. `--calm` runs it with Reduce Motion.
Run it through a symlink, as for the check scripts above. `rr.slots.rig('jackpot')` sets the next result on a dev
server.

## Words on the screen

The owner finds many popups too much. Before adding a line, ask whether the player can already see it. If a sound, a model,
a banner or the HUD says it, add no words. Say a thing in one place: an alert or the feed, never both.

- `web/js/quiet.js` limits repeats: `once.today(key)` (once a shift), `once.ever(key)` (once a browser) and `feedOften` in
  `main.js` (at once, then at most once a minute with the count it held back).
- `feed()` counts the same words on the line that is still up ("×2") instead of stacking a copy.
- Gary's verdict and his cash are one alert (`verdictLine` in `garypay.js`). The view updates it in place by its key.
- A piece at the top centre goes in the shared column (`stackTop` in `web/js/topstack.js`), never at its own fixed `top`.
- A box a view adds to the end-of-shift report goes in `#report-left` or `#report-extra`. Only what is inside the report's
  `.split` is shrunk to fit.
- The betting ticker speaks only when somebody on the crew has a stake, and the settlement shows only when somebody bet.
- `body.jobs-up` and `body.slots-open` say the job list or the slots panel is up, so other pieces can move clear.

`#net` ("Reconnecting…") sits outside `#hud`, so it shows over the lobby and every card. `body.cine-on` is set during a
reveal, a flyover and the security cameras: hide a HUD piece there with that class. An open menu hides the job list, the
PA card and the lobby under it (the `:has` rule in `web/index.html`), so a new card that opens over them joins that list.
Shop words that state a number are checked against the rules in `test/polishwords.test.mjs`. Never quote a dollar price
per ball: it differs by venue.

At a crew bay the pad's right stick is the club, and a sideways push turns the view (`aimTurn` in `web/js/pad.js`).

## Server rules that are easy to break

- A player has two clocks in `server/crew.mjs`. `posAt` is the last position report and feeds the speed limit. `movedAt`
  is the last real activity (moved, looked, acted, or the cart moved) and decides who counts as idle in a huddle. A parked screen keeps
  reporting its position, so never read `posAt` as activity.
- A signature is needed from every Rat who is online or dropped less than 8 seconds ago (`signers`, `SIGN_BLINK_MS`). Use `signedByAll` and do not count players
  by hand, or one Rat who left the room holds up the crew.
- A module holds off a cart breakdown with the `breakdown` hook (return false). The tournament and the Visitors use it.
- A player's `shift` row outlives the player. A module that adds up the crew's work must keep the rows of Rats who left
  (`st.work` in `server/venues/jobs.mjs`), or the count drops when somebody disconnects.
- A save taken mid-shift stores the day as not yet played, so a restart replays it. Anything paid or drawn during a day
  must be safe to meet twice.
- Names are used as object keys. `cleanName` rewrites the ones that are properties of every object (`constructor`).

## Signs and boards

`web/js/signkit.js` holds the toy frames: the Ball Value board's cabinet (`board.js`) and the standing signs (POND in
`terrain.js`, COUNTY LINE and FOR SALE in `venues.js`, LINKED GUTTERS in `views/upgrades.js`). A frame and its posts are
one vertex-coloured mesh. A standing sign's face is `twoFaces`, one quad a side, so it reads from behind too: never use
one DoubleSide plane for words, because its back is mirrored. Posts end inside or under the board, never in front of it.

Write words with `paintLines`, which shrinks a line until it clears the margin. The Ball Value board's two posts stand
as a pair under its middle: further out, one runs through the silo and the other through `FILL_POINT`, where a Rat
fills the baskets. `frameColor` paints the cabinet only (the endless crew's colour). Graphics Low and Xbox Auto build
fewer segments. The budgets are pinned in `test/signkit.test.mjs`.

`node scripts/boards-check.mjs --shots <dir> --presets muni3,endless` pictures every sign in `signs.js` from both sides
and prints what the framed ones cost to draw. Run it through a symlink, as for `ratsq-check.mjs`. Crewmates' name tags
draw through everything, so small white dashes on a sign are a Rat far behind it.

A face hung 1 to 2 cm off its backing shows the backing through it from down the range. Give one of the two a polygon offset
(`FACE_OFFSET` on the face, or a positive offset on the frames, as `yardage-frames` in `scenery.js` has). Inside one merged
mesh, leave 2.5 cm. Two faces in the same plane flicker at any distance.

## The yard's small pieces

`test/yardkit.test.mjs` pins the budgets and the fit of all of these.

- The Members' Bell is `web/js/bellkit.js`: a frame and a bell that swings about its top, two draws.
- The two crew bays are `crewBay` in `baykit.js`, one mesh each on shared geometry. The tee sits where `swingLaunch` puts the ball.
- The HIT MORE BALLS! A-board is `aBoardParts` and `paintAd` in `signkit.js`. Its words are four rows of the label atlas in
  `views/upgrades.js`.
- The lamps' glow (`web/js/lampglow.js`) is one instanced quad a lamp, turned to the camera in the shader. It is off by day.
- The entrance path's bricks come from `web/js/pathedge.js`, cut to fill each run from corner to corner. `scenery.js` still
  burns the old bricks' colour draws.

The promotion reveal's camera (`REVEAL_POS` in `round2.js`, copied in `signs.js` `VIEWERS`) stands west of the jumbotron's leg.
`BOARD_POS` and `CASE_OFF` stand east of the Upper Deck's corner post. Check all four reveals on the real game after moving any
of them, the deck or the jumbotron.
