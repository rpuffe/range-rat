# fb2 lane `input`: one button map, correct hints, a jump, a Controls screen

**Owner said:** "look at the tooltips for buttons, make sure they are all correct, buttons mapped in a way that makes sense, on controller and keyboard"; "add a thing in the menu to view the keybinds or the controller layout"; "we should add jumping".

The map itself is `design/controls.md` (pushed first, the other lanes build on it). Source of truth in code: `web/js/bindings.js`.

## 1. The audit (what was wrong)
- **A (pad) and Space (keys) were Use** (pick up, spray, plug, chat, fill, whistle, toys, crank). Both are now Jump (owner), so Use moved: **RT** on the pad (RT already sprayed the washer, so "hold RT to do the thing" is one idea) and **left click** on the keyboard (it always was).
- **Y was the cart** (tap in/out, hold for autopilot / drones / clock-out). Y is the hand item (owner), so the cart moved to **LB** (F on keys, unchanged). Hold gestures work the same on a bumper.
- The washer wand grab/stow lived on X / E. It is now on **Y / Q** (the hand item). X / E is bank, feed, haul, send only. The washer lane replaces the body through `inputHooks.cycleHand`.
- Hints that named the wrong button once A/Y moved, all rewritten from the table: the HUD prompts (pick up, spray, plug, whistle, chat, fill, toys, cart, kitchen, washer), the day-1 checklist, the Last Bucket banner, the clock-out button, the "Hold Ⓨ to agree" feed line, the first-time tips (`settings.js` HINTS: wand, bank, crank, mud, shed, cart, tube, lift, drones, hazard), shop descriptions (Hat stand, Radio, Flag pole, Autopilot), the title card and the HUD's store/sprint line.
- Found and fixed: the old "Space or click" / "Ⓐ" strings the wand line printed ("RT spray · Ⓐ pick up") described two buttons for one thing; and **`body.pad` was never removed** once a pad was touched, so a player who switched back to keyboard kept seeing pad glyphs. Now any key press or real mouse move clears it; any pad input sets it. (Xbox Edge in gamepad mode sends neither, see `padmode.js`.)
- Left alone on purpose: the modal minigames (kitchen, garage: A / Space / Enter act, B / Esc leave), the story card (A / Space / click, B / Esc), CCTV's own help line (LB/RB feed, A flag), the report's Y = Ready.

## 2. Hints from one table
`web/js/bindings.js`: `ACTIONS` (id, contexts, pad control, key, short label), `btn(id, 'pad'|'key')`, `titleHint`, `storeHint`, `padMap(ctx)`, `keyRows(ctx)`, `pageStep`. main.js has `B(id)` (button text for the device last used). `settings.js` and `round2.js` import `btn` too. Tests: `test/bindings.test.mjs` (no collisions inside a context, the reserved buttons, hints for both devices, main.js wiring scans). Static HTML hints (title, store line) are written from the table at boot, once.

## 3. Jumping (`web/js/jump.js`)
- A hop: V 5.0 m/s, G 16, so peak 0.78 m, airtime 0.67 s. A press up to 0.12 s before landing still jumps. Cosmetic height only: movement, reach, balls and every server rule stay on the ground plane. Camera and your own gear lift with it.
- **Not allowed** (and an airborne hop is cut): driving, knocked down, swimming or diving (pond, creek; A floats up there, `inputHooks.floatUp`), any menu or card, the Deck Cam, CCTV, a venue ride or reveal (`views.capturing`, `r2.capturing`), holding MOW-E's plug, and mid-swing at a bay. Jumping off the dock into the pond is "walk in", unchanged: the hop ends as you enter the water.
- **Sync**: the move message carries `jy` (only while above 5 mm). The server clamps it to `JUMP.MAX` (1.0), zeroes it for divers, drivers and knocked-down Rats, and puts `jy` in the snapshot only when airborne. Other clients ease their Rat's height toward it. No new message, no new timer.
- Ladders do not exist in the game (the Lift is a venue ride, which captures the player, so jumping is off).
- **Cost**: ~170 ns per `stepJump` in Node, no allocation (heap flat over 2 M calls), about 1 µs a frame even at the Xbox's 6x. No DOM, no new meshes, nothing per customer or crowd. Snapshot grows by 10 bytes per airborne Rat.
- Judgement calls: a hop that is only a hop (no air control tricks, no double jump, no effect on rules) is the cheap, safe version for a casual crew; no landing sound (the perf lane owns audio load).

## 4. Controls screen (`web/js/controlsui.js`)
- Reachable from the pause menu and title card (**Controls** button), View on the pad, H on the keyboard. Five pages: pad on foot / driving / swimming / menus (an original Xbox pad drawn in SVG, the controls this context uses lit, a legend each side with colour-matched chips) and one keyboard page (four columns of keycaps). LB / RB or Q / E (or the arrows) turn the page; B, Menu, View or Esc close. Tabs and Back are real buttons, so D-pad focus and A work.
- Fits with no scrolling: checked at 1280x720, 1920x1080 and 1024x576 (every page's `scrollHeight == clientHeight`). DOM is built when a page changes, never per frame. Font scales with height and the Text size setting.
- Opens over the pause card (or pauses play and gives it back on close); the shop, report and lobby are left alone.
- `design/ui-style.md` was not on `origin/main` yet, so it follows the pause/settings card look.

## Tests and checks
- `node --test test/`: green (old tests that encoded the old map were updated: `notes.test` hint wording, `pad.test` "View no longer opens the shop" now also allows View = Controls).
- Headless Edge over CDP on my own `RR_DEV` server: Space jump peaked above 0.6 m and the server relayed `jy`; a fake pad: A jumps, View opens Controls, RB / LB turn pages, B closes, A does nothing in a cart, LB leaves the cart; key presses clear `body.pad` and the store hint flips to "Tab store · Shift sprint". Shots: `design/shots/fb2-input-controls-1280-*.jpg`, `fb2-input-controls-pad.jpg`.

## Left for others / open
- Washer lane: set `inputHooks.cycleHand` (Y / Q) and drop the wand grab from any X path.
- Dive lane: read `inputHooks.floatUp` (A / Space held in water).
- ui lane: LB / RB tab paging in the shop (`pageStep(pad)` / `pageStep(event)` return -1 / 0 / 1); the Controls screen already uses it.
- Open question for the owner: Use on **RT** (hold). The alternative was X for Use and a new button for bank. I kept X as bank because the Last Bucket and field-return prompts already teach it.
