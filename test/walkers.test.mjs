import test from 'node:test';
import assert from 'node:assert/strict';
import { WALK, walkTo, walkAt } from '../web/js/walkers.js';

// A walker going 2 m/s along x, heard from every 100 ms, drawn every 11 ms (a 90 Hz headset).
function drawn(jitter = () => 0) {
  const o = { to: { x: 0, z: 0 } }, xs = [];
  let next = 0, n = 0;
  for (let t = 0; t < 3000; t += 11) {
    while (t >= next) { walkTo(o, n * 0.2, 0, next); n++; next = n * 100 + jitter(n); }
    xs.push(walkAt(o, t, {}).x);
  }
  return xs;
}
const steps = xs => xs.slice(1).map((x, i) => x - xs[i]).slice(60);   // after it has settled

test('a walker crosses the ground at a steady pace between snapshots', () => {
  const d = steps(drawn()), mean = d.reduce((a, b) => a + b, 0) / d.length;
  assert.ok(Math.abs(mean - 0.022) < 0.002, `2 m/s is 22 mm a frame, got ${mean}`);
  for (const s of d) assert.ok(s > mean * 0.6 && s < mean * 1.4, `a step of ${s} against a mean of ${mean}`);
});

test('the old easing lunged and slowed: the same walker, for comparison', () => {
  let x = 0, to = 0; const d = [];
  for (let t = 0, n = 0; t < 3000; t += 11) { if (t >= n * 100) { to = n * 0.2; n++; } const was = x; x += (to - x) * (1 - Math.exp(-0.011 * 12)); d.push(x - was); }
  const late = d.slice(60);
  assert.ok(Math.max(...late) / Math.min(...late) > 1.8, 'this is the stutter the new rule removes');
});

test('late and early snapshots do not make it jump back', () => {
  const d = steps(drawn(n => (n % 3 - 1) * 25));
  for (const s of d) assert.ok(s >= 0 && s < 0.06, `a step of ${s}`);
});

test('a jump across the range is not a slide', () => {
  const o = { to: { x: 0, z: 0 } };
  walkTo(o, 0, 0, 0); walkTo(o, WALK.JUMP + 30, 0, 100);
  assert.equal(walkAt(o, 101, {}).x, WALK.JUMP + 30);
});
