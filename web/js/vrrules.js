// The pure parts of the ?vr spike (vr.js), kept apart from three.js so Node can test them (test/vr.test.mjs).
import { BTN } from './pad.js';

export const VR = { SNAP: Math.PI / 6, MINE: 0.35, SEAT_EYE: 1.5, TAP: 0.09, BACK: 0.06 };   // SEAT_EYE: sat on the bench, well under the cart's roof (2.15)

// The comfort vignette: how far the edges of the view close in (0..1) for a walking speed in m/s. Nothing below a
// stroll, about a third at a walk, full at a sprint.
export const vignetteFor = speed => Math.max(0, Math.min(1, (speed - 2) / 6));

// A swing of the arm at a bay. peak: the hand's best forward speed (m/s); vx, vz: its velocity over the ground then;
// yaw: the way I aim. FULL m/s is 100% power, with the same 115% overswing the mouse and the stick get. A hand that
// cuts across the line bends the ball: right of travel is a slice (drift > 0), as in swing.js. Under MIN is no swing.
export const ARM = { MIN: 1.2, FULL: 5, KNIFE: 2.5 };
export function armStrike(peak, vx, vz, yaw) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), h = Math.hypot(vx, vz);
  const side = h > 0.3 ? (vx * -fz + vz * fx) / h : 0, lean = Math.abs(side);
  return { power: Math.min(1.15, peak / ARM.FULL), tempo: 1, drift: lean < 0.2 ? 0 : Math.sign(side) * Math.min(1, (lean - 0.2) / 0.6) };
}

// Where a hand's ray meets the ground, no further than `reach` from my feet: the spot a pick-up favours.
export function groundPoint(pos, dir, me, reach) {
  const t = dir.y < -0.05 ? pos.y / -dir.y : Infinity;
  let x = Number.isFinite(t) ? pos.x + dir.x * t : me.x + dir.x * 1e3, z = Number.isFinite(t) ? pos.z + dir.z * t : me.z + dir.z * 1e3;
  const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz);
  if (d > reach && d > 0) { x = me.x + dx / d * reach; z = me.z + dz / d * reach; }
  return { x, z };
}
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
// The main hand holds the tool: its trigger uses it and its grip is Interact (you squeeze to work a thing). The other
// hand walks. lefty swaps the two hands whole.
// Touch controllers -> the pad the game already reads. The hand that holds the tool does things: its trigger uses
// what I hold, A works whatever is in front of me (Interact; it is also the pad's A, which floats me up in water),
// B backs out, the grip swaps what I hold and the stick's click is the knife. The other hand is the extras: its
// trigger brakes the cart, its grip is Call, X opens the shop and Y the pause card. With a card up A is only "OK",
// the grips page, and X is nothing (the D-pad would move the focus).
const XR_BTN = {
  left: [[0, BTN.LT], [1, BTN.LB], [3, BTN.LS], [4, BTN.UP], [5, BTN.MENU]],
  right: [[0, BTN.RT], [1, BTN.Y], [3, BTN.RS], [4, BTN.A], [4, BTN.X], [5, BTN.B]],
};
const XR_CARD = {
  left: [[0, BTN.LT], [1, BTN.LB], [3, BTN.LS], [5, BTN.MENU]],
  right: [[0, BTN.RT], [1, BTN.RB], [3, BTN.RS], [4, BTN.A], [5, BTN.B]],
};
// The HUD's prompts name the pad's buttons. In the headset they are said as the Touch buttons that do them.
export function vrWords(text, lefty = false) {
  const [a, b, shop, menu] = lefty ? ['X', 'Y', 'A', 'B'] : ['A', 'B', 'X', 'Y'];
  return String(text ?? '')
    .replace(/RT\s*\/\s*LT/g, 'Triggers').replace(/\bRT\b/g, 'Trigger').replace(/\bLT\b/g, 'Other trigger').replace(/\bLB\b/g, 'Other grip').replace(/\bRB\b/g, 'Grip')
    .replace(/D-pad ↑/g, shop).replace(/☰/g, menu).replace(/[ⓍⒶ]/g, a).replace(/Ⓑ/g, b).replace(/Ⓨ/g, 'Grip').replace(/\bL-click\b/g, 'Stick click').replace(/\bR-click\b/g, 'Turn-stick click');
}
export const otherHand = side => side === 'left' ? 'right' : side === 'right' ? 'left' : side;
export function xrPad(sources, lefty = false, card = false) {
  let pad = null;
  for (const s of sources ?? []) {
    const gp = s?.gamepad, side = lefty ? otherHand(s?.handedness) : s?.handedness, map = (card ? XR_CARD : XR_BTN)[side];
    if (!gp || !map) continue;
    pad ??= { id: 'xr', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
    const o = side === 'left' ? 0 : 2;
    pad.axes[o] = gp.axes[2] ?? 0; pad.axes[o + 1] = gp.axes[3] ?? 0;
    for (const [from, to] of map) { const b = gp.buttons[from]; if (b?.pressed || b?.value > pad.buttons[to].value) pad.buttons[to] = { pressed: !!b.pressed, value: b.value ?? 0 }; }
  }
  return pad;
}
