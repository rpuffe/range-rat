// The perf lane (design/fb2-perf.md): a frame throw or a lost WebGL context never leaves a dead screen (glguard.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { guardFrame, guardContext, errKey, GL_GUARD } from '../web/js/glguard.js';

test('guardFrame asks for the next frame before the body runs, so a throw never stops the loop', () => {
  const asked = [], logged = []; let rendered = 0, n = 0;
  const frame = guardFrame(now => { n++; if (now % 2) throw new Error('boom'); }, { raf: f => asked.push(f), render: () => rendered++, log: (...a) => logged.push(a) });
  for (let t = 0; t < 10; t++) frame(t);
  assert.equal(asked.length, 10);
  assert.ok(asked.every(f => f === frame));
  assert.equal(n, 10);
  assert.equal(frame.errors(), 5);
  assert.equal(rendered, 5, 'a throwing frame still draws the scene');
  assert.equal(logged.length, 1, 'one bug repeating each frame logs once');
});

test('guardFrame logs each distinct error once, up to a cap', () => {
  const logged = [];
  const frame = guardFrame(now => { throw new Error('e' + now); }, { raf: () => {}, log: (...a) => logged.push(a) });
  for (let t = 0; t < 30; t++) frame(t);
  assert.equal(logged.length, GL_GUARD.MAX_LOGGED);
  assert.equal(errKey(new Error('x')).startsWith('x|'), true);
});

function fakeCanvas() {
  const h = {};
  return { h, addEventListener: (k, f) => { h[k] = f; }, fire: k => { let prevented = false; h[k]?.({ preventDefault: () => { prevented = true; } }); return prevented; } };
}

test('guardContext: a loss is prevented (restorable), noted once, and reloads if it never comes back', () => {
  const c = fakeCanvas(), timers = []; let reloads = 0, lostN = 0, back = 0;
  const g = guardContext({ canvas: c, onLost: () => lostN++, onRestored: () => back++, reload: () => reloads++,
    setTimer: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimer: id => { timers[id - 1].f = () => {}; } });
  assert.equal(c.fire('webglcontextlost'), true);
  c.fire('webglcontextlost');
  assert.equal(g.lost, true); assert.equal(lostN, 1); assert.equal(timers.length, 1);
  assert.equal(timers[0].ms, GL_GUARD.RELOAD_MS);
  c.fire('webglcontextrestored');
  assert.equal(g.lost, false); assert.equal(back, 1);
  timers[0].f();
  assert.equal(reloads, 0, 'a restored context cancels the reload');
  c.fire('webglcontextlost');
  timers[1].f();
  assert.equal(reloads, 1, 'still lost after RELOAD_MS: reload (the seat rejoins)');
  assert.equal(g.losses, 2);
});

test('main.js runs its frame through guardFrame and guards the canvas context', () => {
  const src = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.match(src, /const frame = guardFrame\(frameBody/);
  assert.match(src, /guardContext\(\{ canvas/);
  const body = src.slice(src.indexOf('function frameBody('), src.indexOf('const frame = guardFrame('));
  assert.doesNotMatch(body, /requestAnimationFrame\(frame\)/, 'the body no longer asks for its own next frame');
});

test('the cart crash: main.js makes the square-ball hint it calls in driveCart (a ReferenceError froze the game)', () => {
  const src = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.match(src, /const squareHint = createSquareHint\(\)/);
  // every createX imported from a module and called as a bare x(...) in main.js is defined: the general form of this bug
  const imports = src.split('\n').filter(l => /^import \{/.test(l)).join(' ');
  for (const [, name] of imports.matchAll(/\bcreate(\w+)\b/g)) {
    const inst = name[0].toLowerCase() + name.slice(1);
    if (new RegExp(String.raw`[^.\w]${inst}\(`).test(src)) assert.match(src, new RegExp(String.raw`(const|let|var|function)\s+${inst}\b`), `${inst} is called but never defined`);
  }
});
