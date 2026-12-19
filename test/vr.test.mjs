import test from 'node:test';
import assert from 'node:assert/strict';
import { VR, snapTurn, xrPad, wrap, vignetteFor, groundPoint, armStrike, ARM } from '../web/js/vrrules.js';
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
  assert.ok(!pad.down[BTN.LT] && !pad.down[BTN.X]);
});

test('no controller gamepads means the real pad is used', () => {
  assert.equal(xrPad([{ handedness: 'none' }]), null);
  assert.equal(xrPad(undefined), null);
});

test('the tool hand squeezes to interact, and the left X still does', () => {
  assert.ok(readPad([xrPad([hand('left', 0, 0), hand('right', 0, 0, [1])])], null).down[BTN.X], 'right grip');
  assert.ok(readPad([xrPad([hand('left', 0, 0, [4]), hand('right', 0, 0)])], null).down[BTN.X], 'left X');
  assert.ok(!readPad([xrPad([hand('left', 0, 0), hand('right', 0, 0)])], null)?.down[BTN.X]);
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
