import test from 'node:test';
import assert from 'node:assert/strict';
import { VR, snapTurn, xrPad, wrap } from '../web/js/vrrules.js';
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
