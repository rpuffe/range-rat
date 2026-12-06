// fb4 controls lane (design/fb4-controls.md): one pick for the prompt and the press (actpick.js), so the HUD can never
// name one action while the button does another.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { USE, INTERACT, pickFirst } from '../web/js/actpick.js';

const pick = (order, ...on) => pickFirst(order, id => on.includes(id));

test('the pick: the first entry that applies, in the list order', () => {
  assert.equal(pick(USE), null);
  assert.equal(pick(USE, 'pickup', 'slash'), 'slash');
  for (const order of [USE, INTERACT]) assert.equal(new Set(order).size, order.length, 'no entry twice');
});

// a beats b: a press where both apply does a (or they are on different buttons, so both can happen).
const listOf = id => (USE.includes(id) ? USE : INTERACT);
const beats = (a, b) => listOf(a) !== listOf(b) || listOf(a).indexOf(a) < listOf(a).indexOf(b);

test("the audit's three mismatches stay fixed: a broken machine beats its working action", () => {
  assert.ok(beats('mend', 'crank'), 'a broken ball washer: the handle offers the fix, not the crank');
  assert.ok(beats('mend', 'fill'), 'a broken bucket filler: the fix, not the fill');
  assert.ok(beats('chat', 'pickup'), 'Ball No. 1 beside a parked Gary: the prompt and the press agree');
});

// fb4 answers (owner): the pond treasure is taken with Interact (X / E), like Gary's chest, not with Use.
test('the pond treasure is on Interact, never on Use', () => {
  assert.ok(INTERACT.includes('treasure')); assert.ok(!USE.includes('treasure'));
  assert.ok(INTERACT.indexOf('treasure') < INTERACT.indexOf('send'), 'beside the treasure X takes it before it sends the bag up');
});
