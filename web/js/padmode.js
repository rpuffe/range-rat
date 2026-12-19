// Owner feedback (pad lane): on Xbox Edge the controller drops back to the mouse cursor at day end.
// Edge on Xbox defaults every page to "mouse mode": the pad drives a virtual cursor, and the cursor's
// mouse events flip the game to mouse input (pointer lock requested, then released at the report, showing
// the cursor). Microsoft's switch is navigator.gamepadInputEmulation = 'gamepad': mouse mode off, no cursor,
// no synthesised mouse or keyboard events, and the pad only speaks the Gamepad API (which is all we read).
// https://learn.microsoft.com/en-us/windows/uwp/xbox-apps/how-to-disable-mouse-mode
// Pure helpers so test/padmode.test.mjs runs them on stubs; main.js wires them.
// Microsoft documents the property for UWP web apps. Nobody has confirmed it on the console's current Edge, so the
// game does not depend on it: padkeys.js reads the controller when it arrives as key events instead.

export const EMULATION = 'gamepad';

// Set the emulation if the browser has the property and it isn't already right. Returns
// 'unsupported' (desktop browsers: nothing to do), 'ok' (already set) or 'set'.
export function applyEmulation(nav) {
  if (!nav || !('gamepadInputEmulation' in nav)) return 'unsupported';
  if (nav.gamepadInputEmulation === EMULATION) return 'ok';
  try { nav.gamepadInputEmulation = EMULATION; } catch { return 'unsupported'; }
  return nav.gamepadInputEmulation === EMULATION ? 'set' : 'unsupported';
}

// Keeps it set: applies now, on every event that can reset it (a pad connecting, focus or visibility changes,
// fullscreen and pointer-lock changes, every card change via poke()), and re-checks once a second from tick().
export function createEmulationKeeper({ nav, targets = [], events = ['gamepadconnected', 'focus', 'visibilitychange', 'fullscreenchange', 'pointerlockchange', 'pageshow'] }) {
  let reapplied = 0, since = 0;
  const poke = () => { const r = applyEmulation(nav); if (r === 'set') reapplied++; return r; };
  for (const t of targets) for (const e of events) t.addEventListener?.(e, poke);
  poke();
  reapplied = 0;   // the first apply is the normal one, not a re-apply
  return {
    poke,
    tick(dt) { since += dt; if (since >= 1) { since = 0; poke(); } },
    get reapplied() { return reapplied; },
    get supported() { return !!nav && 'gamepadInputEmulation' in nav; },
  };
}

// A focused element is stale when it left the page, was disabled, or is hidden: the pad then has no valid
// control under it (and Edge is free to hand the cursor back). Anything else, including nothing focused
// (menufocus.js: Ⓐ only focuses then), is left alone.
export function isStaleFocus(active, root, doc) {
  if (!active || active === doc?.body || active === doc?.documentElement) return false;
  if (active.isConnected === false) return true;
  if (active.disabled) return true;
  if (root && root.contains && !root.contains(active)) return true;   // focus left the open card
  return !!active.closest?.('.hidden');
}

// What to focus this frame when a card is open: the primary if focus is stale, else null.
export function focusGuard({ root, active, doc, primary }) {
  return root && isStaleFocus(active, root, doc) ? primary() ?? null : null;
}
