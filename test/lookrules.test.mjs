import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duskLevel, duskBall, liftStep, DUSK_BALL, lowPondColor, waterLight, LOW_WATER, isBlueish, signLight, SIGN_DUSK, lerpHex } from '../web/js/lookrules.js';

test('dusk level: zero at noon, ramps with the light, and the last 90 s keep full strength', () => {
  assert.equal(duskLevel(0.3, 300), 0);
  assert.equal(duskLevel(0.5, 300), 0);
  assert.ok(duskLevel(0.7, 300) > 0.3 && duskLevel(0.7, 300) < 1);
  assert.equal(duskLevel(0.9, 300), 1);
  assert.equal(duskLevel(0.2, 80), 1);                   // the old round 11 rule is a floor
  let prev = -1; for (let k = 0; k <= 1; k += 0.05) { const l = duskLevel(k); assert.ok(l >= prev); prev = l; }
});

test('dusk balls: bigger and brighter in the cart, nothing changes at level 0', () => {
  const day = duskBall(0, true);
  assert.equal(day.lift, 0); assert.equal(day.scale, 1);
  const foot = duskBall(1, false), cart = duskBall(1, true);
  assert.equal(foot.lift, DUSK_BALL.LIFT); assert.equal(foot.scale, DUSK_BALL.SCALE); assert.equal(foot.farM, DUSK_BALL.FAR);
  assert.ok(cart.lift > foot.lift && cart.scale > foot.scale && cart.farM < foot.farM);
  assert.equal(duskBall(5, true).lift, cart.lift);        // clamped
});

test('lift is stepped so the material is not re-set every frame', () => {
  assert.equal(liftStep(0.351), 0.35); assert.equal(liftStep(0), 0);
  assert.equal(liftStep(0.36), liftStep(0.352));
});

test('Low water is blue at every clarity, and dims with the evening', () => {
  for (const c of [0, 0.25, 0.5, 1]) assert.ok(isBlueish(lowPondColor(c)), `pond ${c}`);
  assert.equal(waterLight(0), 1); assert.equal(waterLight(0.4), 1); assert.equal(waterLight(1), LOW_WATER.DUSK);
  for (let k = 0.4; k < 1; k += 0.05) assert.ok(waterLight(k + 0.05) <= waterLight(k));
  assert.ok((lowPondColor(0) & 255) > 0x50);               // murky is darker blue, not brown
  assert.notEqual(lowPondColor(0), lowPondColor(1));
});

test('Low signs dim a little at dusk and are never dark', () => {
  assert.equal(signLight(0), 1); assert.equal(signLight(0.4), 1);
  assert.ok(Math.abs(signLight(1) - SIGN_DUSK) < 1e-9);
  assert.ok(signLight(1) >= 0.6);
  assert.equal(lerpHex(0x000000, 0xffffff, 0.5), 0x808080);
});
