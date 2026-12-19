// The pure parts of the ?vr spike (vr.js), kept apart from three.js so Node can test them (test/vr.test.mjs).
import { BTN } from './pad.js';

export const VR = { SNAP: Math.PI / 6, MINE: 0.35, SEAT_EYE: 1.5, TAP: 0.09, BACK: 0.1, AWAY: 1.5, CUT_FAR: 14, CUT_MS: 2600, EYE_SLACK: 0.3, EYE_WAIT: 3 };   // SEAT_EYE: sat on the bench, well under the cart's roof (2.15)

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
// Pouring: the wrist rolled well onto its side, or the hand upside down. Pointing down at the grass (a pick-up) is
// neither. sideY and upY are the heights of the hand's own right and up. Once tipped it stays so until nearly level.
export const tipped = (sideY, upY, was = false) => was ? Math.abs(sideY) > 0.4 || upY < 0.3 : Math.abs(sideY) > 0.75 || upY < -0.3;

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

// ---- the first-shift walkthrough and the Controls card ---------------------------
// Each step names one control and is done when I have used it. `s` is what the headset saw since the step came up.
// {tool} is the hand that holds the tool, {off} the other one; the face buttons swap with them.
export const COACH = [
  ['walk', 'Push the {off} stick', 'to walk around', s => s.walked > 2],
  ['turn', 'Flick the {tool} stick', 'to turn', s => s.turned],
  ['watch', 'Look at your {off} wrist', 'Your watch shows your cash and the clock', s => s.watched > 0.8 || s.age > 15],
  ['use', 'Squeeze the {tool} trigger', 'It uses what you hold. Aim with that hand', s => s.use],
  ['act', 'Press {A}', 'It works whatever the prompt names', s => s.act],
  ['swap', 'Squeeze the {tool} grip', 'It swaps what you hold', s => s.swap],
  ['shop', 'Press {X} for the shop', 'A tap on your watch opens it too', s => s.shop],
  ['menu', 'Press {Y} for the menu', 'Controls and Settings live there', s => s.menu],
];
const cap = w => w[0].toUpperCase() + w.slice(1);
const names = lefty => { const tool = lefty ? 'left' : 'right', off = otherHand(tool); return { tool, off, Tool: cap(tool), Off: cap(off), A: lefty ? 'X' : 'A', B: lefty ? 'Y' : 'B', X: lefty ? 'A' : 'X', Y: lefty ? 'B' : 'Y' }; };
const fill = (text, lefty) => { const n = names(lefty); return text.replace(/\{(\w+)\}/g, (_, k) => n[k] ?? k); };
// What the walkthrough's sign says for step i: which step, what to do, and why.
export const coachSay = (i, lefty = false) => COACH[i] ? [`Getting started  ${i + 1} of ${COACH.length}`, fill(COACH[i][1], lefty), fill(COACH[i][2], lefty)] : null;
export const coachDone = (i, s) => !!COACH[i]?.[3](s);
export const coachSignals = () => ({ walked: 0, turned: false, watched: 0, age: 0, use: false, act: false, swap: false, shop: false, menu: false });

const VR_CONTROLS = [
  ['{Tool} hand: doing things', [['Trigger', 'Use what you hold. At a bay, hold it and swing'], ['{A}', 'Interact: whatever the prompt names'], ['{B}', 'Back out, close a card'], ['Grip', 'Swap what you hold'], ['Stick', 'Turn. Press it in for the knife'], ['Point', 'Aim. The laser works every card']]],
  ['{Off} hand: the extras', [['Stick', 'Walk'], ['{X}', 'Shop'], ['{Y}', 'Menu: Controls and Settings'], ['Trigger', 'Brake the cart'], ['Grip', 'Call'], ['Watch', 'Cash and the clock. Tap it for the shop']]],
];
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// The Controls card as a headset sees it: the two hands, not a keyboard or a pad.
export const vrControls = (lefty = false) => VR_CONTROLS.map(([title, rows]) => [fill(title, lefty), rows.map(([k, what]) => [fill(k, lefty), what])]);
export const vrControlsHtml = (lefty = false) => `<h1>Headset controls</h1>
<div class="cx-keys">${vrControls(lefty).map(([title, rows]) => `<div><h3>${esc(title)}</h3>${rows.map(([k, what]) => `<div class="cx-row"><kbd>${esc(k)}</kbd><span>${esc(what)}</span></div>`).join('')}</div>`).join('')}</div>
<p class="cx-rule">In the cart: both triggers drive, the ${names(lefty).off} stick steers, ${names(lefty).A} gets out. Reach over your shoulder to swap too. At the bucket, tip your hand over to pour.</p>
<div class="row"><button type="button" id="controls-back" data-primary>Back</button><button type="button" id="controls-coach" class="quiet">Walk me through it again</button></div>`;

// What each button does, as a short tag that shows over a hand when I look at it. card: a card is up.
const HAND_TAGS = {
  tool: [['Trigger', 'use'], ['{A}', 'interact'], ['{B}', 'back'], ['Grip', 'swap'], ['Stick', 'turn · knife']],
  off: [['Stick', 'walk'], ['{X}', 'shop'], ['{Y}', 'menu'], ['Trigger', 'brake'], ['Grip', 'call']],
  toolCard: [['Trigger', 'choose'], ['{A}', 'OK'], ['{B}', 'back'], ['Grip', 'next page']],
  offCard: [['Stick', 'move'], ['{Y}', 'menu'], ['Grip', 'page back']],
};
export const handTags = (tool, lefty = false, card = false) => HAND_TAGS[(tool ? 'tool' : 'off') + (card ? 'Card' : '')].map(([k, what]) => `${fill(k, lefty)}  ${what}`);
// Am I looking at it? fwd is the way the head faces (unit), d the way from the head to the thing. Easier to keep than to get.
export const looksAt = (fwd, d, was = false) => { const len = Math.hypot(d.x, d.y, d.z); return len > 0.05 && len < 0.8 && (fwd.x * d.x + fwd.y * d.y + fwd.z * d.z) / len > (was ? 0.86 : 0.93); };
