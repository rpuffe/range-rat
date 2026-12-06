// fb4 story: the arrival flyover (web/js/flyover.js) and the arrival briefings / finds it rides (web/js/story.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLY, FLY_KEYS, flyKeys, flyVenueOf, flyPose, newFly, flyStory, flyStep, flyOk, keySkips, padSkips } from '../web/js/flyover.js';
import { BEAT_BY_ID, STORY, arriveDue, arriveDone, ARRIVE, FIND_SPOTS, findAt } from '../web/js/story.js';
import { wordCount } from '../web/js/say.js';
import { MAP } from '../web/js/map.js';

test('every venue 0-5 has an arrival briefing of 2-4 cards, each line 8 words or fewer, and one camera key per leg', () => {
  for (let v = 0; v <= 5; v++) {
    const b = BEAT_BY_ID['arrive:' + v];
    assert.ok(b, 'arrive:' + v);
    assert.ok(b.cards.length >= 2 && b.cards.length <= 4, `arrive:${v}: ${b.cards.length} cards`);
    for (const c of b.cards) assert.ok(wordCount(c.line) <= STORY.MAX_WORDS, `"${c.line}"`);
    assert.equal(b.cards[0].cue, 'fly', 'the first card waits for the reveal camera');
    assert.equal(flyKeys(v).length, b.cards.length + 1, `venue ${v}: cards + 1 keys`);
    for (const k of flyKeys(v)) for (const n of [...k.p, ...k.l]) assert.ok(Number.isFinite(n));
  }
  assert.equal(flyKeys(6), null, 'endless has none (the epilogue has its own shot)');
});

test('flyVenueOf reads only arrival ids', () => {
  assert.equal(flyVenueOf('arrive:4'), 4);
  assert.equal(flyVenueOf('arrive:0'), 0);
  for (const id of ['promo:4', 'arrive:9', 'cold', null, undefined, 'find:gnome']) assert.equal(flyVenueOf(id), null, String(id));
});

test('flyPose passes through every key, and stays put past the ends', () => {
  for (const v of Object.keys(FLY_KEYS)) {
    const keys = FLY_KEYS[v];
    keys.forEach((k, i) => {
      const o = flyPose(keys, i);
      for (let j = 0; j < 3; j++) { assert.ok(Math.abs(o.p[j] - k.p[j]) < 1e-9); assert.ok(Math.abs(o.l[j] - k.l[j]) < 1e-9); }
    });
    assert.deepEqual(flyPose(keys, -3).p, [...keys[0].p]);
    assert.deepEqual(flyPose(keys, 99).p, [...keys.at(-1).p]);
  }
});

test('the camera never dips under the ground and never looks straight down its own path', () => {
  for (const v of Object.keys(FLY_KEYS)) for (let u = 0; u <= FLY_KEYS[v].length - 1; u += 0.05) {
    const o = flyPose(FLY_KEYS[v], u);
    assert.ok(o.p[1] >= 2, `venue ${v} u ${u.toFixed(2)}: y ${o.p[1].toFixed(2)}`);
    assert.ok(Math.hypot(o.p[0] - o.l[0], o.p[1] - o.l[1], o.p[2] - o.l[2]) > 3, `venue ${v} u ${u.toFixed(2)}: the look point is too close`);
  }
});

test('the flight follows its cards, blends in, and is over OUT s after the beat ends', () => {
  const st = newFly(4, 0);
  let r = flyStep(st, 0, 0);
  assert.equal(r.w, 0, 'starts from the player\'s view');
  let t = 0;
  for (; t < FLY.CARD_SECS; t += 0.05) r = flyStep(st, t, 0.05);
  assert.equal(r.w, 1);
  assert.ok(st.u > 0.6 && st.u <= 1, `card 0's leg: u ${st.u}`);
  flyStory(st, { id: 'arrive:4', index: 1, phase: 'card' }, t);   // Ⓐ: the next card
  for (const t1 = t; t < t1 + FLY.CARD_SECS; t += 0.05) r = flyStep(st, t, 0.05);
  assert.ok(st.u > 1.6 && st.u <= 2, `card 1's leg: u ${st.u}`);
  flyStory(st, { id: 'promo:4', index: -1, phase: 'end' }, t);    // another beat's end: ignored
  assert.equal(st.endAt, null);
  flyStory(st, { id: 'arrive:4', index: -1, phase: 'end' }, t);
  r = flyStep(st, t + FLY.OUT / 2, 0.05);
  assert.ok(r.w > 0 && r.w < 1 && !r.done, 'blending home');
  r = flyStep(st, t + FLY.OUT, 0.05);
  assert.equal(r.done, true); assert.equal(r.w, 0);
});

test('a press glides (never a cut): one frame moves the camera a little of the way', () => {
  const st = newFly(2, 0);
  flyStory(st, { id: 'arrive:2', index: 3, phase: 'card' }, 0);   // a jump of three legs
  flyStep(st, 0, 1 / 30);
  assert.ok(st.u > 0 && st.u < 0.5, `u ${st.u}`);
});

test('the skip rules: Ⓐ / Space / Enter are "next"; any other pad button or key skips', () => {
  const A = 0;
  assert.equal(padSkips([true, false, false], A), false);
  assert.equal(padSkips([false, true], A), true);
  assert.equal(padSkips([false, false, false, { pressed: true }], A), true);
  assert.equal(padSkips([], A), false);
  for (const k of ['Space', 'Enter']) assert.equal(keySkips(k), false);
  for (const k of ['Escape', 'KeyW', 'KeyE', 'Tab']) assert.equal(keySkips(k), true);
});

test('no flight while driving, diving, up the Lift or in a menu (the cards still play)', () => {
  assert.equal(flyOk({}), true);
  for (const k of ['driving', 'diving', 'lift', 'menu']) assert.equal(flyOk({ [k]: true }), false, k);
});

test('arriveDue: a venue\'s reveal morning, the Muni\'s day 1; once; never endless; the Muni never for a test crew', () => {
  for (let v = 1; v <= 5; v++) {
    assert.equal(arriveDue({ venue: v, reveal: true, seen: new Set() }), 'arrive:' + v);
    assert.equal(arriveDue({ venue: v, reveal: true, test: true, seen: new Set() }), 'arrive:' + v, 'a skip-ahead to a promotion sees it');
    assert.equal(arriveDue({ venue: v, reveal: false, seen: new Set() }), null, 'not a reveal morning');
    assert.equal(arriveDue({ venue: v, reveal: true, seen: new Set(['arrive:' + v]) }), null, 'seen');
  }
  assert.equal(arriveDue({ venue: 0, day: 1, seen: [] }), 'arrive:0');
  assert.equal(arriveDue({ venue: 0, day: 2, seen: [] }), null);
  assert.equal(arriveDue({ venue: 0, day: 1, test: true, seen: [] }), null);
  assert.equal(arriveDue({ venue: 5, reveal: true, endless: true, seen: [] }), null);
});

test('arriveDone: every Rat still here has reported; nobody here yet means wait', () => {
  assert.equal(arriveDone(new Set(), ['a', 'b']), false);
  assert.equal(arriveDone(new Set(['a']), ['a', 'b']), false);
  assert.equal(arriveDone(new Set(['a']), ['a']), true, 'b left');
  assert.equal(arriveDone(new Set(['a', 'b']), ['a', 'b']), true);
  assert.equal(arriveDone(new Set(['a']), []), false, 'nobody connected yet');
  assert.equal(arriveDone(null, ['a']), true, 'no hold');
});

test('the find spots sit on their map things, and findAt finds each once, at its venue only', () => {
  const at = { 'find:rock': MAP.ROCKS[0], 'find:grate': MAP.GRATE, 'find:gnome': MAP.YARDS.GNOME };
  for (const s of FIND_SPOTS) {
    assert.ok(BEAT_BY_ID[s.id], s.id);
    assert.equal(BEAT_BY_ID[s.id].cards.length, 1);
    // fb4 secrets: find:post / find:binos / find:mulligan are props of their own (views/secrets.js; test/secrets.test.mjs)
    if (at[s.id]) assert.ok(Math.hypot(s.x - at[s.id].x, s.z - at[s.id].z) < 0.01, s.id);
    assert.equal(findAt([{ x: s.x + s.r * 0.9, z: s.z }], s.venue, new Set()), s.id);
    assert.equal(findAt([{ x: s.x + s.r * 0.9, z: s.z }], s.venue, new Set([s.id])), null, 'once');
    assert.equal(findAt([{ x: s.x + s.r * 1.2, z: s.z }], s.venue, new Set()), null, 'too far');
    assert.equal(findAt([{ x: s.x, z: s.z }], s.venue === 0 ? 1 : 0, new Set()), null, 'another venue');
  }
  assert.ok(ARRIVE.CAP > 30 && ARRIVE.TAIL < 1);
});
