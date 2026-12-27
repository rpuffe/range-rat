// The yard's small pieces: the Members' Bell (bellkit.js), the crew bays (baykit.js), the A-board (signkit.js), the
// lamps' glow (lampglow.js) and the entrance path's brick edging (pathedge.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const { bellFrame, bellCup, BELL_ART } = await import('../web/js/bellkit.js');
const { crewBay } = await import('../web/js/baykit.js');
const { aBoardParts, aFace, ABOARD } = await import('../web/js/signkit.js');
const { mergeParts } = await import('../web/js/boxmerge.js');
const { lampGlow, glowAt } = await import('../web/js/lampglow.js');
const { edgeBricks, EDGE } = await import('../web/js/pathedge.js');
const { swingLaunch, BAYS } = await import('../web/js/sim.js');

const { revealCam, BOARD_CAM, JUMBO } = await import('../web/js/signs.js');
const { BANK } = await import('../web/js/sim.js');

const tris = g => g.index.count / 3;
const box = g => { g.computeBoundingBox(); return g.boundingBox; };
const PATH = [[-12, 35.5], [-12, 31], [-3, 31], [-3, 20], [-3, 9.5], [-3, 5.5], [8, 5.5], [18, 5.5], [23.5, 6.8]];   // scenery.js ENTRANCE.path

test('budgets, with a cheaper build for Low and Xbox Auto', () => {
  for (const [name, make, hi, lo] of [['bell frame', bellFrame, 520, 280], ['bell', bellCup, 560, 300], ['crew bay', crewBay, 420, 330], ['A-board', l => mergeParts(aBoardParts(l)), 420, 260]]) {
    const a = tris(make(false)), b = tris(make(true));
    assert.ok(a <= hi && b <= lo && b < a, `${name} ${a} / ${b}`);
  }
});
test('the bell swings clear of its frame, and its rope is in reach', () => {
  const half = box(bellCup()).max.x;
  assert.ok(half < BELL_ART.HALF - 0.07, 'between the posts');
  assert.ok(BELL_ART.HANG + box(bellCup()).min.y > 0.9 && BELL_ART.ROPE < 1.5);
  assert.ok(Math.abs(box(bellFrame()).min.y) < 1e-6, 'the posts reach the grass');
});
test("the crew bay's tee is where the ball leaves", () => {
  const s = swingLaunch(BAYS[0], 0, 1), g = crewBay(), P = g.attributes.position; let top = 0;
  for (let i = 0; i < P.count; i++) if (Math.hypot(P.getX(i), P.getZ(i) - (s.z - BAYS[0].z)) < 0.05) top = Math.max(top, P.getY(i));
  assert.ok(top > 0.08 && top <= s.y, `tee ${top}, ball ${s.y}`);
});
test('the A-board stands on the grass and its words lie just off each leaning face', () => {
  assert.ok(Math.abs(box(mergeParts(aBoardParts())).min.y) < 0.06);
  for (const s of [-1, 1]) {
    const f = aFace(s), n = new THREE.Vector3(0, Math.sin(f.tilt), s * Math.cos(f.tilt));
    const off = new THREE.Vector3(0, f.y - ABOARD.Y, f.z - s * ABOARD.GAP).dot(n);
    assert.ok(off > ABOARD.D / 2 && off < ABOARD.D / 2 + 0.03, `${off}`);
  }
});
test('the lamps glow at dusk only, in one draw', () => {
  const g = lampGlow([[0, 0], [10, 5]], 3.3);
  g.dusk(0.3); assert.equal(g.mesh.visible, false); assert.equal(glowAt(0.3), 0);
  g.dusk(0.95); assert.equal(g.mesh.visible, true); assert.ok(glowAt(0.95) > glowAt(0.7));
  assert.equal(g.mesh.count, 2); assert.ok(g.mesh.geometry.index.count === 6);
});
test('the edging closes every corner and leaves no gap, on both tiers', () => {
  for (const step of [0.62, 1.2]) {
    const ends = edgeBricks(PATH, step).map(b => { const h = b.len / 2, c = Math.cos(b.ry), s = -Math.sin(b.ry); return [[b.x - c * h, b.z - s * h], [b.x + c * h, b.z + s * h]]; });
    let breaks = 0;
    for (let i = 1; i < ends.length; i++) if (Math.hypot(ends[i][0][0] - ends[i - 1][1][0], ends[i][0][1] - ends[i - 1][1][1]) > EDGE.GAP + EDGE.W) breaks++;
    assert.equal(breaks, 1, 'two unbroken lines, one a side');
    for (const e of ends) for (const [x] of e) assert.ok(x < EDGE.STOP_X + 0.1, 'clear of the stand');
    assert.ok(ends.length <= (step > 1 ? 102 : 197), `${ends.length} bricks`);
  }
});

// Degrees between two spots as a camera sees them, on the flat.
const apart = (cam, a, b) => { const to = p => Math.atan2(p.x - cam.x, p.z - cam.z), d = to(a) - to(b); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180 / Math.PI; };

test('nothing stands in the middle of a promotion reveal, or in front of the Board', () => {
  const leg = { x: JUMBO.x - JUMBO.LEG, z: JUMBO.z }, deckPost = { x: 19.85, z: 6 };
  for (const venue of [3, 4, 5, 6]) {   // the venues with a jumbotron
    const { pos, look } = revealCam(venue);
    assert.ok(apart(pos, leg, look) > 35, `venue ${venue}: the jumbotron's leg is at the edge of the frame`);
    assert.ok(apart(pos, leg, BANK) > 5, `venue ${venue}: and clear of the Board`);
  }
  assert.ok(apart(BOARD_CAM.pos, deckPost, BOARD_CAM.look) > 45, "the Board shot misses the Upper Deck's post");
});
