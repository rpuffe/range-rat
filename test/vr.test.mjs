import test from 'node:test';
import assert from 'node:assert/strict';
import { VR, snapTurn, xrPad, vrWords, wrap, vignetteFor, groundPoint, armStrike, ARM } from '../web/js/vrrules.js';
import { readPad, BTN } from '../web/js/pad.js';

test('a held stick turns in whole snaps and keeps the remainder', () => {
  let pending = 0, turned = 0;
  for (let i = 0; i < 30; i++) { const s = snapTurn(pending, 0.04); pending = s.pending; turned += s.turn; }   // 1.2 rad of stick
  assert.ok(Math.abs(turned - 2 * VR.SNAP) < 1e-9, `two 30 degree snaps, got ${turned}`);
  assert.ok(pending > 0 && pending < VR.SNAP);
});

test('letting go of the stick drops the half-finished snap', () => {
  const s = snapTurn(0.4, 0);
  assert.deepEqual(s, { turn: 0, pending: 0 });
  assert.equal(snapTurn(s.pending, 0.05).turn, 0);
});

test('a right turn snaps the other way', () => {
  assert.ok(Math.abs(snapTurn(0, -0.6).turn + VR.SNAP) < 1e-9);
});

test('wrap keeps an angle within half a turn', () => {
  assert.ok(Math.abs(wrap(2 * Math.PI + 0.1) - 0.1) < 1e-9);
});

const hand = (handedness, x, y, held = []) => ({ handedness, gamepad: { axes: [0, 0, x, y],
  buttons: Array.from({ length: 6 }, (_, i) => ({ pressed: held.includes(i), value: held.includes(i) ? 1 : 0 })) } });

test('two VR controllers read as one standard pad', () => {
  const pad = readPad([xrPad([hand('left', 0, -1), hand('right', 0.9, 0, [0, 4])])], null);
  assert.ok(pad.ly < -0.9, 'the left stick walks');
  assert.ok(pad.rx > 0.8, 'the right stick turns');
  assert.ok(pad.down[BTN.RT] && pad.down[BTN.A], 'right trigger and A');
  assert.ok(!pad.down[BTN.LT] && !pad.down[BTN.B]);
});

test('no controller gamepads means the real pad is used', () => {
  assert.equal(xrPad([{ handedness: 'none' }]), null);
  assert.equal(xrPad(undefined), null);
});

const down = (left, right, lefty = false, card = false) => readPad([xrPad([hand('left', 0, 0, left), hand('right', 0, 0, right)], lefty, card)], null).down;
test('the right hand does things, the left hand is the extras', () => {
  assert.ok(down([], [4])[BTN.X] && down([], [4])[BTN.A], 'A is Interact, and the pad A that floats me up in water');
  assert.ok(down([], [5])[BTN.B], 'B backs out');
  assert.ok(down([], [1])[BTN.Y] && !down([], [1])[BTN.X], 'the right grip swaps what I hold');
  assert.ok(down([], [3])[BTN.RS], 'the right stick click is the knife');
  assert.ok(down([4], [])[BTN.UP] && !down([4], [])[BTN.X], 'left X opens the shop');
  assert.ok(down([5], [])[BTN.MENU], 'left Y opens the pause card');
  assert.ok(down([0], [])[BTN.LT] && down([1], [])[BTN.LB], 'left trigger brakes, left grip calls');
  assert.ok(!down([], [])[BTN.X]);
});
test('with a card up A is only OK, the grips page, and X does not move the focus', () => {
  const a = down([], [4], false, true);
  assert.ok(a[BTN.A] && !a[BTN.X]);
  assert.ok(down([], [1], false, true)[BTN.RB] && down([1], [], false, true)[BTN.LB]);
  assert.ok(!down([4], [], false, true)[BTN.UP]);
  assert.ok(down([5], [], false, true)[BTN.MENU] && down([], [5], false, true)[BTN.B]);
});

test('left-handed swaps the two hands whole', () => {
  const pad = readPad([xrPad([hand('left', 0.9, 0, [0]), hand('right', 0, -1)], true)], null);
  assert.ok(pad.down[BTN.RT], 'the left trigger is the tool');
  assert.ok(pad.rx > 0.8, 'the left stick turns');
  assert.ok(pad.ly < -0.9, 'the right stick walks');
});

test('the vignette stays open at a stroll and closes at a sprint', () => {
  assert.equal(vignetteFor(0), 0);
  assert.equal(vignetteFor(1.2), 0);
  assert.ok(vignetteFor(4.2) > 0.3 && vignetteFor(4.2) < 0.5, 'a walk');
  assert.equal(vignetteFor(9), 1);
});

test('a pick-up favours the spot the hand points at, inside my reach', () => {
  const me = { x: 10, z: 10 };
  const down = groundPoint({ x: 10, y: 1, z: 10 }, { x: 0.6, y: -0.8, z: 0 }, me, 3);
  assert.ok(Math.abs(down.x - 10.75) < 1e-9 && down.z === 10, 'where the ray lands');
  const far = groundPoint({ x: 10, y: 1, z: 10 }, { x: 0, y: -0.1, z: -1 }, me, 3);
  assert.ok(Math.abs(Math.hypot(far.x - 10, far.z - 10) - 3) < 1e-9 && far.z < 10, 'pulled in to my reach');
  const level = groundPoint({ x: 10, y: 1, z: 10 }, { x: 1, y: 0, z: 0 }, me, 3);
  assert.ok(Math.abs(level.x - 13) < 1e-9, 'a level hand points at the edge of my reach');
});

test('a swing of the arm: speed is power, a hand across the line bends the ball', () => {
  // yaw 0 aims down -Z
  assert.deepEqual(armStrike(ARM.FULL, 0, -ARM.FULL, 0), { power: 1, tempo: 1, drift: 0 });
  assert.equal(armStrike(99, 0, -99, 0).power, 1.15);          // the same overswing ceiling as the mouse
  assert.equal(armStrike(2.5, 0, -2.5, 0).power, 0.5);
  assert.ok(armStrike(3, 3, -3, 0).drift > 0.5);               // the hand goes right of the line: a slice
  assert.ok(armStrike(3, -3, -3, 0).drift < -0.5);             // left of it: a hook
  assert.equal(armStrike(3, 0.3, -3, 0).drift, 0);             // a little off is still straight
  assert.ok(armStrike(3, -3, -3, Math.PI / 2).drift > 0.5);    // aiming down -X, the same hand is right of the line
});

test('prompts name the Touch buttons, not the pad', () => {
  assert.equal(vrWords('RT/LT drive · stick steer · Ⓧ get out'), 'Triggers drive · stick steer · A get out');
  assert.equal(vrWords('D-pad ↑ store · L-click sprint'), 'X store · Stick click sprint');
  assert.equal(vrWords('Ⓧ get out · ☰ pause', true), 'X get out · B pause');
  assert.equal(vrWords('Ⓨ swap · Ⓑ back · RT spray'), 'Grip swap · B back · Trigger spray');
});

test('the walkthrough names each control for the hand that has it, and ticks off by doing', async () => {
  const { COACH, coachSay, coachDone, coachSignals, vrControls, vrControlsHtml } = await import('../web/js/vrrules.js');
  assert.deepEqual(coachSay(0), [`Getting started  1 of ${COACH.length}`, 'Push the left stick', 'to walk around']);
  assert.equal(coachSay(0, true)[1], 'Push the right stick');
  assert.equal(coachSay(6, true)[1], 'Press A for the shop');
  assert.equal(coachSay(COACH.length), null);
  for (let i = 0; i < COACH.length; i++) assert.ok(coachSay(i).every(l => l.length <= 42 && !/[{}]/.test(l)), COACH[i][0]);
  const s = coachSignals();
  COACH.forEach((_, i) => assert.equal(coachDone(i, s), false, COACH[i][0]));
  assert.equal(coachDone(0, { ...s, walked: 2.5 }), true);
  assert.equal(coachDone(2, { ...s, age: 16 }), true);   // nobody is stuck on the wrist
  assert.equal(coachDone(COACH.length, s), false);
  const [tool, off] = vrControls(true);
  assert.equal(tool[0], 'Left hand: doing things');
  assert.deepEqual(tool[1][1], ['X', 'Interact: whatever the prompt names']);
  assert.deepEqual(off[1][1], ['A', 'Shop']);
  assert.match(vrControlsHtml(), /id="controls-back" data-primary/);
  assert.doesNotMatch(vrControlsHtml() + vrControlsHtml(true), /\{\w+\}/);
});

test('a pour is a hand tipped over, not one that points down', async () => {
  const { tipped } = await import('../web/js/vrrules.js');
  assert.equal(tipped(0, 1), false);          // held level
  assert.equal(tipped(0, 0.05), false);       // pointing straight down at a ball
  assert.equal(tipped(0.9, 0.1), true);       // wrist rolled onto its side
  assert.equal(tipped(-0.9, 0.1), true);      // the other way
  assert.equal(tipped(0, -0.8), true);        // upside down
  assert.equal(tipped(0.5, 0.6, true), true); // still tipped until nearly level
  assert.equal(tipped(0.2, 0.9, true), false);
});

test('each hand can say what its buttons do, and only when looked at', async () => {
  const { handTags, looksAt } = await import('../web/js/vrrules.js');
  assert.deepEqual(handTags(true).slice(0, 3), ['Trigger  use', 'A  interact', 'B  back']);
  assert.deepEqual(handTags(false, true).slice(1, 3), ['A  shop', 'B  menu']);
  assert.deepEqual(handTags(true, false, true)[1], 'A  OK');
  const fwd = { x: 0, y: 0, z: -1 };
  assert.equal(looksAt(fwd, { x: 0, y: -0.05, z: -0.4 }), true);
  assert.equal(looksAt(fwd, { x: 0.2, y: -0.3, z: -0.35 }), false);          // a hand at rest by my side
  assert.equal(looksAt(fwd, { x: 0.18, y: -0.1, z: -0.4 }, true), true);    // once shown it stays a little longer
  assert.equal(looksAt(fwd, { x: 0, y: 0, z: -2 }), false);                 // not from across the yard
});
