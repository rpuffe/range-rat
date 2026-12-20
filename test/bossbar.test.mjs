import test from 'node:test';
import assert from 'node:assert/strict';
import { bossBarSpec } from '../web/js/bossbar.js';
import { newBoss, washGunk, gunkSecs, bossSnap } from '../web/js/mowe.js';

test('boss bar: hidden outside the fight, shows MOW-E and the gunk during it', () => {
  assert.equal(bossBarSpec(null).on, false);
  assert.equal(bossBarSpec({ kind: 'boss', phase: 'warn', gunk: 1 }).on, false);
  assert.equal(bossBarSpec({ kind: 'boss', phase: 'tamed', gunk: 0 }).on, false);
  const s = bossBarSpec({ kind: 'boss', phase: 'hunt', gunk: 1 });
  assert.deepEqual(s, { on: true, name: 'MOW-E', pct: 100, cough: false, side: 'GUNK 100%', stage: 1 });
  assert.equal(bossBarSpec({ kind: 'boss', phase: 'hunt', gunk: 0.5, encore: true }).name, 'MOW-E 2.0');
  const c = bossBarSpec({ kind: 'boss', phase: 'hunt', gunk: 0.5, cough: true });
  assert.equal(c.cough, true); assert.equal(c.side, 'COUGHING · SPRAY!');
});

test('boss bar: drains in 5 % steps as the crew washes (few DOM writes a fight)', () => {
  const b = newBoss({ n: 4 }); b.phase = 'hunt';
  const seen = new Set();
  for (let i = 0; i < 400 && b.gunk > 0; i++) { washGunk(b, gunkSecs(4) / 400, 'a'); seen.add(bossBarSpec({ ...bossSnap(b), phase: 'hunt' }).pct); }
  assert.ok(seen.size <= 21, `at most 21 distinct widths, saw ${seen.size}`);
  for (const p of seen) assert.equal(p % 5, 0);
});

test('the boss bar announces a lock, the last quarter, and each safe spray window', () => {
  const boss = {kind:'boss',phase:'hunt',gunk:.25,enraged:true};
  const tell = state => bossBarSpec({...boss,...state});
  assert.match(tell({}).name,/ENRAGED/);
  assert.equal(tell({lane:{locked:false}}).side,'CHARGE · 25%');
  assert.equal(tell({lane:{locked:true}}).side,'DODGE! · 25%');
  assert.equal(tell({laser:{lock:false}}).side,'LASER · 25%');
  assert.equal(tell({laser:{lock:true}}).side,'STEP OUT! · 25%');
  assert.equal(tell({cough:true}).side,'COUGHING · SPRAY!');
});
