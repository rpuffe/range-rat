// fb4-orbit (owner: "the star named gary is not super clear what we bought"): GARY as a constellation over the Lift.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STAR, starStrokes, LANDMARK } from '../web/js/landmarks.js';
import { ORBIT, LIFT } from '../web/js/orbit.js';
import { revealFor } from '../web/js/upgradevis.js';

const segDist = ([ax, ay], [bx, by], [px, py]) => {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return Math.hypot(ax + dx * t - px, ay + dy * t - py);
};

test('GARY is four letters of joined strokes, each corner one star, centred', () => {
  const { stars, segs } = starStrokes();
  assert.equal(new Set(stars.map(p => p.join())).size, stars.length, 'no star twice');
  assert.ok(stars.length >= 24 && stars.length <= 40, `${stars.length} stars`);
  for (const [a, b] of segs) for (const p of [a, b]) assert.ok(stars.some(s => s[0] === p[0] && s[1] === p[1]), 'every line ends on a star');
  const xs = stars.map(p => p[0]), ys = stars.map(p => p[1]);
  assert.equal(Math.min(...xs), -Math.max(...xs)); assert.equal(Math.min(...ys), -Math.max(...ys));
  // the four letters are apart: no line crosses the 2-wide gaps between them
  for (const [a, b] of segs) for (const g of [-6, 0, 6]) assert.ok(!(Math.min(a[0], b[0]) < g && Math.max(a[0], b[0]) > g), 'a line in a gap');
});

test('over the Lift the word is big, 40-80 m over the EVA, and the tower runs up the gap between A and R', () => {
  const { stars, segs } = starStrokes();
  const width = (Math.max(...stars.map(p => p[0])) - Math.min(...stars.map(p => p[0]))) * STAR.UNIT;
  assert.ok(width >= 60, `${width} m across`);
  assert.ok(STAR.y - ORBIT.TOP >= 40 && STAR.y - ORBIT.TOP <= 80);
  // centred on the tower (venues.js: x LIFT.x, z LIFT.z + 1.9, r 0.9 at its foot), which runs up the A-R gap
  assert.deepEqual([STAR.x, STAR.z], [LIFT.x, LIFT.z + 1.9]);
  for (const [a, b] of segs) assert.ok(segDist(a, b, [0, 0]) * STAR.UNIT > 0.9 + 1, 'the tower clears every line');
});

test('buying the star reveals it at the Lift (the look up starts there); not in endless (the case shot has it)', () => {
  const r = revealFor('landmark', LANDMARK.STAR, { venue: 5 });
  assert.deepEqual([r.at.x, r.at.z], [LIFT.x, LIFT.z]);
  assert.equal(r.line, null, "Gary's line is said by the landmarks view with the look up, not as a memo too");
  assert.equal(revealFor('landmark', LANDMARK.STAR, { venue: 5, endless: true }), null);
  assert.equal(revealFor('landmark', LANDMARK.STAR, { venue: 4 }), null);
});
