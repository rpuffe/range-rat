# Controls: the one button map (fb2 input lane)

Source of truth in code: `web/js/bindings.js` (every on-screen hint and the Controls screen are generated from it).
This file is the contract other lanes build against. If you add a binding, add a row to `bindings.js` (it feeds the
Controls screen and the hints) and mention it here.

Hints follow the **last device used**: `body.pad` is on after any pad input and off after any key or mouse input.
Static HTML uses `<span class="kb">..</span><span class="gp">..</span>`; JS strings call `btn('use')` from `bindings.js`.

## The one rule (fb4 controls, owner-approved)

**X / E works the thing in front of you. RT / left click uses what's in your hand. Y / Q swaps your hand. Tap does it
(or opens it); hold keeps doing it. B / Esc backs out.** (fb4 answers: the right mouse button is a second E; R3 / V is
the knife, Call of Duty style.) The Controls screen shows this line at the top of every page.

One table in `web/js/main.js` (`ACTS`) holds every action of both buttons, ordered by `web/js/actpick.js` (`USE`,
`INTERACT`). The HUD prompt names the first entry that applies and the press runs that same entry, so the prompt and the
press can't disagree. A broken machine's fix comes before the working machine's action.

## On foot

| Action | Xbox pad | Keyboard / mouse |
|---|---|---|
| Move | Left stick | WASD |
| Look | Right stick | Mouse (arrow keys without a mouse) |
| Sprint | Click left stick (L3) | Shift (hold) |
| **Jump** | **A** | **Space** |
| **Interact** (keys: **E**, or the **right mouse button**, the same in every way) with any fixed thing: bank at the return, feed a tube or field return, **fill a bucket (hold)**, **crank the ball washer (tap latches; circle a stick or the mouse; tap again, or B / Esc, lets go)**, the pump, a gas can, pour it, fix a broken machine, the kitchen, chat to Gary (hold), the Last Bucket huddle (hold), MOW-E's whistle, the bell, the cabin toys, haul the dock line (hold), the wand station, the Lift, **get in a cart** (hold at a WayMow cart: switch lap / harvest) | **X** | **E** |
| **Use your hand**: the collection slot picks up (balls, Ball No. 1, hazard bags), the washer sprays (look down: rinse your boots), the knife swings | **RT** | **Left click** |
| **Hand slot**: swap collection <-> the washer (once the crew owns the backpack; from the knife it goes to collection) | **Y** | **Q**, or the **mouse wheel** |
| **Knife** (once the crew owns knives: the standard knife, later the karambit): a tap pulls it out, another puts it away and goes back to the slot you came from. Nothing without a knife; carrying a giant: "Both paws on the ball." Ignored at a crew bay (the right stick is the club) | **R3** (click the right stick) | **V** |
| Pick a hand slot: 1 collection, 2 washer, 3 knife (a slot you don't own does nothing) | (none) | **1 / 2 / 3** |
| **Call** (holds only): the clock-out vote when the card is done, else "Drones, here!" at the County | **LB** | **F** |
| Swing at a crew bay | Right stick: pull back, push through (RT held = power swing) | Mouse: drag back and flick |
| Let go of a latched crank / cancel a swing | B | Esc (it lets go before it pauses) |
| Shop | D-pad up | Tab |
| Corporate CCTV | D-pad down | C (Esc also leaves it) |
| Controls screen | View | H |
| Pause menu | Menu | Esc (closes the crank latch, the CCTV or the shop first) |

Before the backpack the washer is the hosed wand at its station by the cart bay: X / E there takes it and puts it back
(Y / Q also puts it back). The knife slot does not exist until the crew owns the knife, and it is never on the Y / Q cycle.

## Cart (driving)

| Action | Xbox pad | Keyboard |
|---|---|---|
| Gas / brake and reverse | RT / LT | W / S |
| Steer | Left stick | A / D |
| Get out | X (or B) | E |
| Shop, pause | D-pad up, Menu | Tab, Esc |

Jump and Use are off while driving. The pump and repairs need you on foot: get out at the pump, then X / E.

## Swimming and diving (pond, creek, cave)

| Action | Xbox pad | Keyboard / mouse |
|---|---|---|
| Move, look | Left / right stick | WASD, mouse |
| **Float up** | **A** (hold) | **Space** (hold) |
| Grab a ball | RT | Left click |
| **Space vacuum** on the Orbital's EVA (hold): sucks debris from the cone ahead into your bag (the ball-collection hand slot; Y / Q away puts it down) | **RT** | **Left click** |
| Take the treasure, open the chest, send the bag up | X | E (or right click) |

The Orbital's EVA uses this page too: RT / click held is the space vacuum (fb4-orbit, views/orbitvac.js), X / E
rides down. No jumping while swimming: A floats you up. The dive lane reads `inputHooks.floatUp` (`web/js/inputhooks.js`),
which main.js sets true each frame while in water and A / Space is held. The input lane owns the binding only.

## Menus, the shop and the report

| Action | Xbox pad | Keyboard / mouse |
|---|---|---|
| Move focus | D-pad or left stick | Arrow keys / mouse (Tab opens the shop in play, so it never moves focus there) |
| Confirm | A | Enter / Space / click |
| Back, close, fold the shop | B | Esc |
| **Page tabs** (shop, Controls screen, any tabbed card) | **LB / RB** | **Q / E** (also Left / Right on the Controls screen) |
| Ready / Next shift (on the report) | Y | Enter |
| End-of-day beats (before the report): next beat / straight to the report | A / B | Space or Enter / Esc (Tab: the report and its shop) |
| Close the pause menu | Menu or B | Esc |

The ui lane implements LB / RB paging in the shop; use `pageStep(event|pad)` from `bindings.js` if you need
the same pairing elsewhere (returns -1 / 0 / +1).

## The finale (fb4-finale)

The Last Bucket's cinematic (after the note from inside Ball No. 1) shows "Any button: skip" in its lower bar. Any pad
button, key or mouse click skips it to the end card, on your own screen only; a button already held when it starts
must be let go first, and nothing skips in its first second. Carrying a giant ball uses the usual pick-up (RT / click, collection slot) and
walking it into the return puts it home (no button).

## Modals (kitchen, garage minigames)

X / E opens a card and does nothing inside it. Kitchen: A / Space / Enter is the action, B / Esc leaves, as those cards say on screen.

### The machine shop (fb4 games lane: `web/js/garage.js`, `design/fb4-games.md`)

Bindings ids `gpump`, `gspin`, `gjack`, `gknock`, `gspot`, `gleave` (context `garage`, the "Pad: pump, repairs" Controls page).

| Game | Pad | Keyboard | Mouse |
|---|---|---|---|
| Pump (gas, gas can): build pressure, stay in the green | Left or right stick up and down, or LT, RT in turn | W / S (or Up / Down) in turn | Drag the handle up and down |
| Dent: knock as the ring closes on it | A | Space (or Enter) | Click |
| Loose bolt (also a broken machine's bolts): spin it round | Either stick round, either way | W, D, S, A (or the arrows) round in turn | Drag circles round the bolt |
| Flat tire: jack it up | LT, RT in turn (or the left stick left, right) | A / D (or Left / Right) in turn | Drag side to side |
| Next damage spot | LB / RB or D-pad left / right | Tab (Shift+Tab back) | Click a spot on the cart |
| Choose a card (GAS / FIX) | D-pad or left stick, A | A / D or arrows, Space / Enter | Click |
| Leave | B | Esc | |

### Gary's chest: the Sleight of Paw skill check (fb4 chest lane: `web/js/chestcheck.js`, `design/fb4-chest.md`)

Bindings ids `croll`, `cskip` (context `chest`, a column on the keyboard Controls page). The overlay owns the input while it is up.

| Action | Pad | Keyboard | Mouse |
|---|---|---|---|
| Roll the d20, or use Inspiration (the Rat who opened the chest) | A | Space (or Enter) | Click |
| Cheer them on, +1 (any other Rat in the cave, once per check) | A | Space (or Enter) | Click |
| Skip: closes your own view; the opener of a later chest skips the whole show | B | Esc | |

## The Controls screen

Pause menu and title card have a **Controls** button; View (pad) and H (keyboard) open it in play. Six pages (pad: on foot,
driving, swimming, menus, pump and repairs; keyboard), LB / RB or Q / E turn the page, B / Esc / Menu close. Built from `bindings.js`
(`web/js/controlsui.js`), so adding an action to the table adds it there.

## Hooks left for other lanes

- Hand slot (fb4-tools, fb4 controls): `swapHand(dir, to)` in `web/js/main.js`. Y / Q and the wheel send `{t:'hand', dir}`,
  1 / 2 / 3, R3 / V (`toggleKnife`) and the wand station send `{t:'hand', to}`; the server owns `p.hand` and
  `web/js/hand.js` has the rules (`handSlots`, `cycleSlots`, `nextHand`, `knifeToggle`, `slotKey`). Only owned slots exist.
  Climbing into a cart puts you back on collecting. R3 is read in `web/js/padbind.js` (`knife`).
- The knife swing is RT / click with the knife out (RT edge on the pad; the Use hold is unchanged).
- `inputHooks.floatUp` (dive lane): read-only boolean, true while A / Space is held in water.
- Jump: `web/js/jump.js` (pure), synced as `jy` on the move message (see `design/fb2-input.md`).

## What moved, and why

| Was | Now | Why |
|---|---|---|
| A = use (pick up, spray, plug, chat, fill, whistle, toys) | RT (pad) / click (keys) | A is jump (owner). RT already sprayed the washer and is the "do it" trigger. |
| Space = use on the keyboard | Space = jump; click = use | Conventional keys. |
| Y = cart in/out, hold for WayMow, drones, clock-out | LB | Y is the hand item (owner). |
| Wand grab/stow on X | Y / Q (the hand slot cycle) | Y is the hand item. X is now bank / feed / haul only. (fb4 controls: back on X / E, see below.) |
| Y = knife <-> washer (wave 2-3, the knife free with the backpack) | Y = collection -> washer -> empty hands / knife (fb4-tools) | Owner, wave 4: three separate things; the knife is its own upgrade. |
| A = flag in CCTV | unchanged (the overlay owns the pad) | |
| RT / click did fill, crank, chat, pump, kitchen, mend, pour, whistle, bell, toys; X did bank, feed, haul, the Lift | X / E does every fixed thing; RT / click only the hand item (fb4 controls) | Owner: the buttons were inconsistent between the washer, the buckets and the return. |
| LB / F boarded and left the cart | X / E (B also gets out on the pad); LB / F is Call: holds only | Get in is Interact in most games; the hold meanings stay on LB. |
| The crank latched on the pad, the mouse had to hold it | A tap latches on both; tap again or B / Esc lets go | One rule: modes latch. |
| Pump from the driver's seat (keys only) | Get out first, on both | The pad never could (RT is the throttle). |
| Y with the washer out and a ball in reach picked it up (pad only) | Removed (fb4-tools) | RT uses what's in your hand. |
| Empty hands always in the Y cycle | Only once the crew owns the knife; 1 / 2 / 3 and the wheel on keys | Owner: "like cs go. or the scroll wheel". |
| Lowest look -1.4 rad (feet mid-screen) | -1.05 (feet at the bottom edge) | Owner: barely see your feet looking down. |
| Y / Q / the wheel = collection -> washer -> knife | Y / Q / the wheel = collection <-> washer; **R3 / V** = knife out / away (to the slot you came from); 3 still picks it | Owner, fb4 answers: Call of Duty style, every switch one press. L3 is sprint, R3 was free. |
| Right mouse button: nothing | A second Interact (exactly E) | Owner, fb4 answers. Mouse look, pointer lock and the bay's mouse swing (left button) are unchanged. |
| Pond treasure on Use (RT / click) | Interact (X / E), like Gary's chest | Owner, fb4 answers. |
