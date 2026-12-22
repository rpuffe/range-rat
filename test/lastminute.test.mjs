// The big last-minute countdown (web/js/lastminute.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAST, lastMinute, createLastMinute } from '../web/js/lastminute.js';

test('nothing until the last minute, then m:ss, then bare seconds for the last ten', () => {
  for (const left of [600, 61, 60.01, 0, -1, NaN, Infinity]) assert.equal(lastMinute(left), null, String(left));
  assert.deepEqual(lastMinute(60), { key: 60, urgent: false, text: '1:00' });
  assert.equal(lastMinute(59.2).text, '0:59'); assert.equal(lastMinute(45).text, '0:45'); assert.equal(lastMinute(11.4).text, '0:11');
  assert.deepEqual(lastMinute(10.9), { key: 10, urgent: true, text: '10' });
  assert.equal(lastMinute(0.3).text, '0');
  assert.equal(LAST.FROM, 60);
});

test('the element is made once, shown for the last minute, and written once a second', () => {
  let writes = 0, made = 0;
  const el = { style: {}, setAttribute() {}, set textContent(v) { writes++; this.t = v; }, get textContent() { return this.t; } };
  const doc = { createElement: () => (made++, el), body: { append() {} }, getElementById: id => (id === 'topstack' ? { append() {} } : null) };
  const lm = createLastMinute(doc);
  lm.tick(300, true); assert.equal(made, 0, 'not built before it is needed');
  for (let left = 60; left > 57; left -= 1 / 60) lm.tick(left, true);
  assert.equal(made, 1); assert.equal(el.style.display, 'block'); assert.ok(writes <= 4, `${writes} writes in three seconds`);
  lm.tick(5, true); assert.equal(el.t, '5'); assert.equal(el.style.color, '#ff5a45');
  lm.tick(Infinity, true); assert.equal(el.style.display, 'none');
});

// The pond was bare grass on the first Club day: the creek's `dry` group hid its CLOSED dressing a day before the water came.
test('the closed pond has its own switch in terrain.js, and main.js drives it from pond.unlocked', async () => {
  const { readFileSync } = await import('node:fs');
  const t = readFileSync(new URL('../web/js/terrain.js', import.meta.url), 'utf8'), m = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  const blk = t.slice(t.indexOf('---- the drained pond'), t.indexOf('pondDry.add(sign)'));
  assert.ok(blk.length > 200 && !/\bdry\.add\(/.test(blk), 'none of the closed pond is in the creek\'s dry group');
  assert.match(t, /const setPond = open => \{ pondDry\.visible = !open; \}/);
  assert.match(m, /terrain\.setPond\(terrainPond = !!crew\.pond\?\.unlocked\)/);
});

test('the clock steps aside while a memo card is up', () => {
  let hidden = true;
  const memo = { classList: { contains: () => hidden } }, el = { style: {}, setAttribute() {}, textContent: '' };
  const lm = createLastMinute({ createElement: () => el, body: { append() {} }, getElementById: id => (id === 'memo' ? memo : id === 'topstack' ? { append() {} } : null) });
  lm.tick(30, true); assert.equal(el.style.display, 'block');
  hidden = false; lm.tick(29, true); assert.equal(el.style.display, 'none');
  hidden = true; lm.tick(28, true); assert.equal(el.style.display, 'block'); assert.equal(el.textContent, '0:28');
});
