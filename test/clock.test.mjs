// fb4-bugfix: the server's game clock tracks wall time even when setInterval(50) fires late (Windows: every 62-80 ms).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ticksDue, MAX_CATCHUP } from '../server/clock.mjs';

// Play `wallMs` of callbacks arriving every `everyMs`, the way server.mjs does; return the game seconds simulated.
function gameSecs(wallMs, everyMs, tickMs = 50) {
  let owed = 0, ticks = 0;
  for (let t = everyMs; t <= wallMs + 1e-9; t += everyMs) { const d = ticksDue(owed, everyMs, tickMs); owed = d.owedMs; ticks += d.n; }
  return ticks * tickMs / 1000;
}

test('a 150 s shift takes 150 s of wall time when the timer fires every 62.5 ms (the Windows default)', () => {
  assert.ok(Math.abs(gameSecs(150_000, 62.5) - 150) < 0.1, `got ${gameSecs(150_000, 62.5)}`);
});

test('...and every 80 ms (a busy Windows box: measured 0.62 of real time when ticks were counted)', () => {
  assert.ok(Math.abs(gameSecs(150_000, 80) - 150) < 0.1, `got ${gameSecs(150_000, 80)}`);
});

test('an on-time timer runs exactly one tick per callback', () => {
  let owed = 0;
  for (let i = 0; i < 100; i++) { const d = ticksDue(owed, 50, 50); assert.equal(d.n, 1); owed = d.owedMs; }
});

test('a long stall catches up at most MAX_CATCHUP ticks and drops the rest (no fast-forward)', () => {
  const d = ticksDue(0, 5000, 50);
  assert.equal(d.n, MAX_CATCHUP);
  assert.equal(d.owedMs, 0);
  assert.equal(ticksDue(0, -30, 50).n, 0);   // a clock step backwards never ticks
});
