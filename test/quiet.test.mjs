// Fewer words on the screen (web/js/quiet.js), and the lines that were folded together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOnce, createNag, NAG_SECS } from '../web/js/quiet.js';
import { verdictLine } from '../web/js/garypay.js';
import { emptyBasketRat } from '../web/js/tips.js';
import { wordCount } from '../web/js/say.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('once a shift comes back the next day; once ever does not, even on a new page', () => {
  let day = 3; const store = memory(), a = createOnce({ day: () => day, store });
  assert.deepEqual([a.today('x'), a.today('x'), a.today('y')], [true, false, true]);
  assert.deepEqual([a.ever('k'), a.ever('k')], [true, false]);
  day = 4;
  assert.equal(a.today('x'), true); assert.equal(a.ever('k'), false);
  assert.equal(createOnce({ store }).ever('k'), false);
  const shut = createOnce({ store: { getItem() { throw new Error('private'); } } });
  assert.deepEqual([shut.ever('k'), shut.ever('k')], [true, false], 'no storage: once a page');
});

test('a nag shows at once, then once a minute with the count it held back', () => {
  let t = 0; const nag = createNag({ now: () => t }), say = () => nag('b', 'one left', n => `${n} left`);
  assert.equal(say(), 'one left');
  for (t = 1; t < NAG_SECS; t += 10) assert.equal(say(), null);
  t = NAG_SECS; assert.equal(say(), '7 left');
  t = NAG_SECS * 2; assert.equal(say(), 'one left', 'nothing held: the plain line');
  assert.equal(nag('c', 'other', String), 'other', 'keys do not share a minute');
});

test("Gary's verdict and his cash are one line, 8 words at most", () => {
  assert.equal(verdictLine({ gained: 1 }, 69), 'Gary approves. +1 commendation. +$69');
  assert.equal(verdictLine({ fails: 1 }), 'Gary found 1 problem. No commendation.');
  assert.equal(verdictLine({ fails: 4 }, -12.5), 'Gary found 4 problems. No commendation. Fined $12.50');
  for (const e of [{ gained: 2 }, { fails: 3 }]) for (const c of [0, 120, -40]) assert.ok(wordCount(verdictLine(e, c)) <= 8, verdictLine(e, c));
});

test('the empty-basket line stays with one Rat until a few buckets are in', () => {
  const at = { x: 0, z: 0 }, p = (id, x) => ({ id, x, z: 0, online: 1, down: 0 });
  const c = (basket, ...players) => ({ phase: 'shift', basket, players });
  assert.equal(emptyBasketRat(c(0, p('a', 1), p('b', 2)), true, at), 'a');
  assert.equal(emptyBasketRat(c(0, p('a', 3), p('b', 2)), true, at, 'a'), 'a', 'b walked closer: a keeps it');
  assert.equal(emptyBasketRat(c(2, p('a', 3)), true, at, 'a'), 'a', 'two buckets: still up');
  assert.equal(emptyBasketRat(c(3, p('a', 3)), true, at, 'a'), null);
  assert.equal(emptyBasketRat(c(2, p('a', 3)), true, at), null, 'nobody held it: only an empty basket starts it');
  assert.equal(emptyBasketRat(c(0, { ...p('a', 1), down: 2 }, p('b', 5)), true, at, 'a'), 'b');
});

test('the top-centre pieces share one column, in order', async () => {
  const { stackTop, ORDER } = await import('../web/js/topstack.js');
  const make = () => ({ style: {}, kids: [], append(k) { this.kids.push(k); } }), body = make();
  const doc = { body, createElement: make, getElementById: id => body.kids.find(k => k.id === id) ?? null };
  const label = stackTop(make(), ORDER.label, doc), clock = stackTop(make(), ORDER.clock, doc);
  assert.equal(body.kids.length, 1); assert.deepEqual(body.kids[0].kids, [label, clock]);
  assert.ok(+clock.style.order < +label.style.order);
});

test('an award counts one of something in the singular', async () => {
  const { singular } = await import('../web/js/awards.js'), { awardLine } = await import('../web/js/beatrules.js');
  assert.equal(singular('1 times flat'), '1 time flat'); assert.equal(singular('1 cart pings'), '1 cart ping');
  assert.equal(singular('1 s of small talk'), '1 s of small talk'); assert.equal(singular('11 times flat'), '11 times flat');
  assert.equal(awardLine('knockdowns', 1), '1 time flat'); assert.equal(awardLine('dived', 2), '2 dives');
});
