import test from 'node:test';
import assert from 'node:assert/strict';
import { SQUARE_HINT, createSquareHint } from '../web/js/squarehint.js';
import { pickKind } from '../web/js/sim.js';

test('square balls are a distinct orange, not the white of a range ball', () => {
  assert.notEqual(SQUARE_HINT.COLOR, 0xf4f1e8);
  assert.equal(SQUARE_HINT.COLOR >> 16, 0xff);
});

test('the "too square" float: once per ball, and never a flood', () => {
  const check = createSquareHint();
  const a = { id: 1, kind: 'square' }, b = { id: 2, kind: 'square' };
  assert.equal(check(a, 0), true);
  assert.equal(check(a, 1), false, 'same ball, too soon');
  assert.equal(check(b, 1), false, 'any ball, too soon after the last float');
  assert.equal(check(b, 3), true);
  assert.equal(check(a, 9), true, 'the same ball after its cooldown');
  assert.equal(check({ id: 3, kind: 'range' }, 20), false, 'only squares');
  assert.equal(check({ id: 4, kind: 'square', hidden: true }, 20), false);
});

test('squares are fewer: about 2.5% of balls', () => {
  let n = 0, sq = 0; for (let i = 0; i < 20000; i++) { n++; if (pickKind(5, 0, () => i / 20000) === 'square') sq++; }
  assert.ok(sq / n > 0.02 && sq / n < 0.03, String(sq / n));
});
