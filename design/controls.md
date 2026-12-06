# Controls: the one button map (fb2 input lane)

Source of truth in code: `web/js/bindings.js` (every on-screen hint and the Controls screen are generated from it).
This file is the contract other lanes build against. If you add a binding, add a row to `bindings.js` (it feeds the
Controls screen and the hints) and mention it here.

Hints follow the **last device used**: `body.pad` is on after any pad input and off after any key or mouse input.
Static HTML uses `<span class="kb">..</span><span class="gp">..</span>`; JS strings call `btn('use')` from `bindings.js`.

## On foot

| Action | Xbox pad | Keyboard / mouse |
|---|---|---|
| Move | Left stick | WASD |
| Look | Right stick | Mouse (arrow keys without a mouse) |
| Sprint | Click left stick (L3) | Shift (hold) |
| **Jump** | **A** | **Space** |
| **Use** (hold): pick up a ball (collection slot only), spray the washer, crank, chat, fill, whistle, toys, the bell | **RT** | **Left click** |
| Interact: bank at the stand, feed a tube or field return, haul the bag, ride a venue lift | X | E |
| **Hand slot** (cycle: ball collection, the washer once the crew owns the backpack, empty hands or the knife; before the backpack Y at the wand station grabs the hosed wand, and Y puts it back) | **Y** | **Q** |
| **Knife swing** (empty-hand slot, once the crew owns knives) | **RT** | **Left click** |
| **Rinse your boots** (washer out, look down at them, hold Use; or spray a mate) | **RT** | **Left click** |
| Cart: tap to get in or out; hold at a cart to switch its WayMow (harvest / lap the Track), away from one for drones, at the Clock-out prompt to clock out | **LB** | F |
| Swing at a crew bay | Right stick: pull back, push through (RT held = power swing) | Mouse: drag back and flick |
| Let go of a latched crank / cancel a swing | B | (none: a mouse holds, so there is nothing to latch) |
| Shop | D-pad up | Tab |
| Corporate CCTV | D-pad down | C |
| Controls screen | View | H |
| Pause menu | Menu | Esc |

## Cart (driving)

| Action | Xbox pad | Keyboard |
|---|---|---|
| Gas / brake and reverse | RT / LT | W / S |
| Steer | Left stick | A / D |
| Get out | LB | F |
| Shop, pause | D-pad up, Menu | Tab, Esc |

Jump is off while driving. Use is off (nothing to use).

## Swimming and diving (pond, creek, cave)

| Action | Xbox pad | Keyboard / mouse |
|---|---|---|
| Move, look | Left / right stick | WASD, mouse |
| **Float up** | **A** (hold) | **Space** (hold) |
| Grab a ball or treasure | RT | Left click |
| **Space vacuum** on the Orbital's EVA (hold): sucks debris from the cone ahead into your bag (the ball-collection hand slot; Y / Q away puts it down) | **RT** | **Left click** |
| Send the bag up / haul it (hold) | X | E |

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
| End-of-day beats (before the report): next beat / straight to the report | A / B | Space or Enter / Esc |
| Close the pause menu | Menu or B | Esc |

The ui lane implements LB / RB paging in the shop; use `pageStep(event|pad)` from `bindings.js` if you need
the same pairing elsewhere (returns -1 / 0 / +1).

## The finale (fb4-finale)

The Last Bucket's cinematic (after the note from inside Ball No. 1) shows "Any button: skip" in its lower bar. Any pad
button, key or mouse click skips it to the end card, on your own screen only; a button already held when it starts
must be let go first, and nothing skips in its first second. Carrying a giant ball uses the usual pick-up (Use) and
walking it into the return puts it home (no button).

## Modals (kitchen, garage minigames)

Kitchen: A / Space / Enter is the action, B / Esc leaves, as those cards say on screen.

### The machine shop (fb4 games lane: `web/js/garage.js`, `design/fb4-games.md`)

Bindings ids `gpump`, `gspin`, `gjack`, `gknock`, `gspot`, `gleave` (context `garage`, the "Pad: pump, repairs" Controls page).

| Game | Pad | Keyboard | Mouse |
|---|---|---|---|
| Pump (gas, gas can): build pressure, stay in the green | Left or right stick up and down, or LT, RT in turn | W / S (or Up / Down) in turn | Drag the handle up and down |
| Dent: knock as the ring closes on it | A | Space (or E, Enter) | Click |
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

- Hand slot (fb4-tools, `design/fb4-tools.md`): `swapHand()` in `web/js/main.js` is what Y / Q calls (it sends `{t:'hand'}`;
  the server owns `p.hand`, rules in `web/js/hand.js`). Three slots: `gear` (ball collection, the default and the only
  slot that picks up), `washer`, `hands` (the knife once the crew buys Karambits: the knife is a karambit). With the backpack: gear -> washer -> hands
  -> gear. Before it: gear <-> hands, and at the wand station Y grabs the hosed wand (Y again puts it back, to gear).
  Climbing into a cart puts you back on gear. A short centre line (a toast) names the new slot. The cart is on LB, so
  Y / Q only ever cycles the hand.
- The knife swing is RT / click with the knife out (RT edge on the pad; the Use hold is unchanged).
- `inputHooks.floatUp` (dive lane): read-only boolean, true while A / Space is held in water.
- Jump: `web/js/jump.js` (pure), synced as `jy` on the move message (see `design/fb2-input.md`).

## What moved, and why

| Was | Now | Why |
|---|---|---|
| A = use (pick up, spray, plug, chat, fill, whistle, toys) | RT (pad) / click (keys) | A is jump (owner). RT already sprayed the washer and is the "do it" trigger. |
| Space = use on the keyboard | Space = jump; click = use | Conventional keys. |
| Y = cart in/out, hold for WayMow, drones, clock-out | LB | Y is the hand item (owner). |
| Wand grab/stow on X | Y / Q (the hand slot cycle) | Y is the hand item. X is now bank / feed / haul only. |
| Y = knife <-> washer (wave 2-3, the knife free with the backpack) | Y = collection -> washer -> empty hands / knife (fb4-tools) | Owner, wave 4: three separate things; the knife is its own upgrade. |
| A = flag in CCTV | unchanged (the overlay owns the pad) | |
