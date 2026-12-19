// The pure parts of the ?vr spike (vr.js), kept apart from three.js so Node can test them (test/vr.test.mjs).
import { BTN } from './pad.js';

export const VR = { SNAP: Math.PI / 6, MINE: 0.35 };
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// The stick (or mouse) turns me.yaw smoothly. In a headset that turn is taken in SNAP steps instead: far easier on
// the stomach. A frame with no turn drops the remainder, so a later nudge can't finish an old half step.
export function snapTurn(pending, delta, step = VR.SNAP) {
  if (delta === 0) return { turn: 0, pending: 0 };
  const p = pending + delta, turn = Math.trunc(p / step) * step;
  return { turn, pending: p - turn };
}

// The two VR controllers (xr-standard: buttons trigger, grip, -, stick, A/X, B/Y; axes 2/3 the stick) as one standard
// gamepad for readPad. null when no controller has a gamepad: an Xbox pad on a PC headset is then read as usual.
const XR_BTN = {
  left: [[0, BTN.LT], [1, BTN.LB], [3, BTN.LS], [4, BTN.X], [5, BTN.Y]],
  right: [[0, BTN.RT], [1, BTN.RB], [3, BTN.RS], [4, BTN.A], [5, BTN.B]],
};
export function xrPad(sources) {
  let pad = null;
  for (const s of sources ?? []) {
    const gp = s?.gamepad, map = XR_BTN[s?.handedness];
    if (!gp || !map) continue;
    pad ??= { id: 'xr', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
    const o = s.handedness === 'left' ? 0 : 2;
    pad.axes[o] = gp.axes[2] ?? 0; pad.axes[o + 1] = gp.axes[3] ?? 0;
    for (const [from, to] of map) { const b = gp.buttons[from]; if (b) pad.buttons[to] = { pressed: !!b.pressed, value: b.value ?? 0 }; }
  }
  return pad;
}
