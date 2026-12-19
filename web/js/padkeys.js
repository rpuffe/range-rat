// The controller as key events. main.js reads the pad through the Gamepad API (pad.js), and Edge on Xbox only
// feeds that API in its "game controls" mode. In its default browser mode the sticks drive a cursor and the
// D-pad reaches the page as key events, so D-pad up never opened the shop. This turns those key events back
// into pad buttons, which pollPad then treats exactly like the real ones.
//
// Two kinds of key event count:
// - Windows' own gamepad keys (VK_GAMEPAD_*: keyCode 195-210, key "GamepadA" ...). Only a controller sends
//   them, so they count in every browser.
// - The arrow keys and Enter, on an Xbox only. There they are the D-pad and A. On a PC they stay the
//   keyboard's (the arrows look around when the mouse can't be locked).
// Pure (no DOM), so test/padkeys.test.mjs runs it on plain objects.
import { BTN } from './pad.js';

const VK = { 195: BTN.A, 196: BTN.B, 197: BTN.X, 198: BTN.Y, 199: BTN.RB, 200: BTN.LB, 201: BTN.LT, 202: BTN.RT,
  203: BTN.UP, 204: BTN.DOWN, 205: BTN.LEFT, 206: BTN.RIGHT, 207: BTN.MENU, 208: BTN.VIEW, 209: BTN.LS, 210: BTN.RS };
const NAMED = { GamepadA: BTN.A, GamepadB: BTN.B, GamepadX: BTN.X, GamepadY: BTN.Y, GamepadRightShoulder: BTN.RB, GamepadLeftShoulder: BTN.LB,
  GamepadLeftTrigger: BTN.LT, GamepadRightTrigger: BTN.RT, GamepadDPadUp: BTN.UP, GamepadDPadDown: BTN.DOWN, GamepadDPadLeft: BTN.LEFT,
  GamepadDPadRight: BTN.RIGHT, GamepadMenu: BTN.MENU, GamepadView: BTN.VIEW, GamepadLeftThumbstick: BTN.LS, GamepadRightThumbstick: BTN.RS };
const XBOX_KEYS = { ArrowUp: BTN.UP, ArrowDown: BTN.DOWN, ArrowLeft: BTN.LEFT, ArrowRight: BTN.RIGHT, Enter: BTN.A, NumpadEnter: BTN.A };

// The pad button a key event stands for, or -1 when it is an ordinary key.
// typing: a text box has focus. It keeps Enter and left / right (the caret); up / down still leave the box.
export function padKeyButton(e, { xbox = false, typing = false } = {}) {
  const named = NAMED[e?.key] ?? VK[e?.keyCode];
  if (named != null) return named;
  if (!xbox) return -1;
  const b = XBOX_KEYS[e?.code] ?? XBOX_KEYS[e?.key];
  if (b == null) return -1;
  if (typing && b !== BTN.UP && b !== BTN.DOWN) return -1;
  return b;
}

// Which key-buttons are held. A keyup can go missing (the page loses focus mid-press), so a button also lets
// go on its own HOLD_MS after its last keydown. A held key repeats well inside that (the slowest repeat delay
// Windows offers is one second).
export const HOLD_MS = 1200;
export function createKeyPad() {
  const until = new Map();
  return {
    press(i, now) { until.set(i, now + HOLD_MS); },
    release(i) { return until.delete(i); },   // true if it was held
    clear() { until.clear(); },
    // the buttons held at `now`, as readPad's `extra` (null when none are)
    held(now) {
      for (const [i, t] of until) if (now >= t) until.delete(i);
      if (!until.size) return null;
      const down = Array(17).fill(false);
      for (const i of until.keys()) down[i] = true;
      return down;
    },
  };
}
