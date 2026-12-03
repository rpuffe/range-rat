# Feedback lane `pad`: Xbox Edge drops to the mouse at day end

**Owner said:** "on the xbox in edge, the controller has to choose game mode again. we should fix that so its all controller, or it doesnt kick to mouse controls when a day ends."

## Research
- Edge on Xbox starts every page in **mouse mode**: the pad drives a virtual cursor. Holding Menu toggles "browsing" vs "game controller" mode, which is the "choose game mode again" the owner sees.
- The page-side switch is `navigator.gamepadInputEmulation`. Default `'mouse'`; `'gamepad'` turns mouse mode off, no cursor, no synthesised mouse/keyboard events, only the Gamepad API. Source: https://learn.microsoft.com/en-us/windows/uwp/xbox-apps/how-to-disable-mouse-mode (written for Xbox apps; Edge behaviour is not documented separately, so unverified on the console).
- Cloud gaming docs say full screen is needed for pointer capture. I found no source saying full screen itself flips the mode.
- **Finding: the game never set `gamepadInputEmulation`.** It relied on Edge's own game-mode pick, which Edge forgets (page focus change, the report/end card). Also, in mouse mode the virtual cursor emits `mousemove` with movement, which flips the game's `lastInput` to `mouse` (main.js), so `releaseMouse` / `relockMouse` touch pointer lock at pause and shift boundaries, exposing the cursor. The game also has no `requestFullscreen` at all: full screen is the player's (Edge menu), and nothing in `web/js` exits it (test/pad.test.mjs already scans for that).

## Built
- `web/js/padmode.js` (new, pure, tested): `applyEmulation`, `createEmulationKeeper`, `isStaleFocus`, `focusGuard`.
- `main.js` (small, local): the keeper sets `navigator.gamepadInputEmulation = 'gamepad'` at load, again on `gamepadconnected`, `focus`, `visibilitychange`, `fullscreenchange`, `pointerlockchange`, `pageshow`, on every menu-card change (report, end card, shop, next day, rejoin), and re-checks once a second. Desktop browsers lack the property and are untouched.
- Focus guard: while a card is open and a pad is connected, focus on a detached, disabled, hidden or outside-the-card element is handed to the card's primary. "Nothing focused" is deliberately left alone (menufocus.js: Ⓐ then only focuses, so a mashed Ⓐ cannot press Next).
- Judgement calls: (1) `'gamepad'` over `'keyboard'`: the game reads the Gamepad API and has its own spatial focus nav, so synthesised key events would double-fire. (2) No `requestFullscreen` added: a pad press is not reliably a user gesture, and a failed call is noise; full screen stays the player's choice. (3) The keeper re-applies rather than trusting a single set, since I cannot see on the console when Edge resets it.
- Tests: `test/padmode.test.mjs` (emulation set / already set / unsupported / refusing property, event and 1 s re-apply, stale-focus cases, guard, main.js wiring). Full suite: `node --test test/`.

## Verified vs not
- Verified: logic and wiring by unit tests; suite green.
- **Not verified:** anything on an Xbox. I cannot confirm Edge on Xbox honours `gamepadInputEmulation` (the docs are for Xbox apps), nor that this is the only trigger.

## Owner checklist (Xbox, Edge, dev URL, add `?padlog` to watch focus / fs / lock lines)
1. Open the dev URL in Edge, go full screen, press Ⓐ. Do you have to pick game mode? Is there a cursor on screen? (Expect none, or only the first time.)
2. Play a full day with the pad only. At the closing bell, does a cursor appear? (Expect no.)
3. At the report: D-pad moves a highlight, Ⓐ opens Shop, buy something, Ⓑ folds it, Ⓨ/Ⓐ on Ready/Next. No cursor, still full screen.
4. Open the end card (end of run if you can reach it); Ⓐ on Clock in tomorrow works with no mouse.
5. Start the next day, play, pause with Menu and back. Still no cursor, still full screen.
6. Drop the crew link (close and reopen the page) and rejoin: pad works at once.
7. If any step shows the cursor, send the `?padlog` lines (they show the focused element, `fs`, `lock`) and which step.
