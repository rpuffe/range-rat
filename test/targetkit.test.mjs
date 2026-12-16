// The downrange targets and yardage boards (web/js/targetkit.js): the Xbox budgets, that the paint cannot flicker,
// and that nothing about where the flags are has moved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const { TARGET, bullseyeGeometry, buildBullseyes, dashGeometry, buildDashes, poleParts, pennantGeometry, YARD_BOARD, boardFrameParts } = await import('../web/js/targetkit.js');
const { mergeParts } = await import('../web/js/boxmerge.js');
const { MAP } = await import('../web/js/map.js');
const { SIGN_BY_ID } = await import('../web/js/signs.js');

const tris = g => g.index.count / 3;
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');

test('the flags are where they were: red, yellow, blue', () => {
  assert.deepEqual(MAP.FLAGS, [{ id: 'red', x: -4, z: -48 }, { id: 'yellow', x: 26, z: -76 }, { id: 'blue', x: -6, z: -140 }]);
  assert.deepEqual(TARGET.R, [6, 7, 7], "scenery.js mows the same circles");
  assert.match(read('../web/js/scenery.js'), /r: \[6, 7, 7\]\[i\]/);
});

test('the three bullseyes are one flat mesh, inside the Xbox budget', () => {
  const hi = bullseyeGeometry(false), lo = bullseyeGeometry(true);
  assert.ok(tris(hi) <= 850, 'high ' + tris(hi)); assert.ok(tris(lo) <= 520, 'low ' + tris(lo));
  const P = hi.attributes.position;
  for (let i = 0; i < P.count; i++) assert.equal(Math.abs(P.getY(i)) < 1e-6, true, 'flat');
  const m = buildBullseyes();
  assert.ok(m.isMesh && m.material.vertexColors && m.material.polygonOffset && !m.material.transparent);
  assert.ok(m.position.y > 0.02, 'above the mown greens (scenery.js, y 0.02)');
  assert.ok(m.geometry.boundingSphere, 'culled when off screen');
});

test('the rings sit side by side: no two overlap, so they cannot flicker', () => {
  const T = TARGET, [a, b, d] = T.BANDS;
  assert.ok(0 < a && a < b && b < d && d === 1);
  assert.ok(T.FRINGE > d, 'the collar starts outside the colour ring');
  for (const r of T.R) assert.ok(r * T.DASH_R > r * T.FRINGE + T.COLLAR, 'the dashes are outside the collar');
  // A ring only around each flag, to the collar's edge.
  const g = bullseyeGeometry(), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const near = MAP.FLAGS.some((f, k) => Math.hypot(P.getX(i) - f.x, P.getZ(i) - f.z) <= T.R[k] * T.FRINGE + T.COLLAR + 1e-4);
    assert.ok(near);
  }
});

test('the dashed rings are one opaque mesh', () => {
  assert.ok(tris(dashGeometry()) <= 400, 'dashes ' + tris(dashGeometry()));
  const m = buildDashes();
  assert.ok(!m.material.transparent && m.material.polygonOffset);
  assert.ok(m.position.y < TARGET.Y && m.position.y > 0.02);
  assert.match(read('../web/js/props.js'), /if \(D\.rings\) scene\.add\(buildDashes\(\)\)/);
});

test('a flagpole is striped, 6 m, and stands on its flag', () => {
  for (const f of MAP.FLAGS) {
    const P = poleParts(f), stripes = P.slice(0, TARGET.STRIPES);
    assert.equal(new Set(stripes.map(p => p.color)).size, 2, 'two colours');
    for (let i = 1; i < stripes.length; i++) assert.notEqual(stripes[i].color, stripes[i - 1].color, 'they alternate');
    assert.equal(stripes[0].color, TARGET.COL[f.id]);
    for (const p of P) assert.deepEqual([p.x, p.z], [f.x, f.z]);
    const g = mergeParts(poleParts(f)); g.computeBoundingBox();
    assert.ok(g.boundingBox.max.y > 6 && g.boundingBox.max.y < 6.5 && Math.abs(g.boundingBox.min.y) < 1e-6);
    assert.ok(tris(g) <= 200, 'pole ' + tris(g));
  }
  const pen = pennantGeometry(); pen.computeBoundingBox();
  assert.ok(pen.boundingBox.max.y <= TARGET.POLE_H && pen.boundingBox.min.y > 4);
  const src = read('../web/js/terrain.js');
  assert.match(src, /name = `flag-\$\{f\.id\}`/, 'views/greens.js waves the pennant by this name');
  assert.match(src, /flagMeshes\.poles = m/, 'setFlags still hides the poles at Tiered');
});

test('the yardage boards: big, on the signs.js spots, frames in one mesh', () => {
  for (const yd of [100, 150, 200]) assert.equal(SIGN_BY_ID['yardage.' + yd].pos.y, 2.3);
  assert.ok(YARD_BOARD.W >= 6 && YARD_BOARD.H >= 3);
  const g = mergeParts(boardFrameParts()); g.computeBoundingBox();
  assert.ok(tris(g) * 3 <= 520, 'three frames ' + tris(g) * 3);
  assert.ok(Math.abs(g.boundingBox.min.y + 2.3) < 1e-6, 'the posts reach the grass');
  assert.ok(g.boundingBox.max.z < 0, 'nothing in front of the face');
  const src = read('../web/js/scenery.js');
  assert.match(src, /tagSign\(m, 'yardage\.' \+ yd\)/);
  assert.match(src, /paintBoard\(g, w, h, yd\)/);
});
