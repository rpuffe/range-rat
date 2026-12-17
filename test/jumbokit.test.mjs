// The Stadium jumbotron's frame (web/js/jumbokit.js) and the Owner's statue (web/js/statuekit.js): the Xbox budgets
// and the shapes the rest of the game relies on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const { JUMBO_ART, jumboGeometry, buildJumbo } = await import('../web/js/jumbokit.js');
const { PLINTH, statueGeometry } = await import('../web/js/statuekit.js');
const { JUMBO, SIGN_BY_ID } = await import('../web/js/signs.js');

const tris = g => g.index.count / 3;
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');

test('the jumbotron is two draws: one merged frame under 900 triangles, and the screen', () => {
  assert.ok(tris(jumboGeometry()) <= 900, 'frame ' + tris(jumboGeometry()));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const { group, frame, screen } = buildJumbo(mat);
  assert.equal(group.children.length, 2);
  assert.equal(frame.material, mat); assert.ok(frame.geometry.boundingSphere, 'culled when off screen');
  // views/stadium.js finds the screen as the group's only plane, and signs.js says where it is.
  let planes = 0; group.traverse(o => { if (o.isMesh && o.geometry.type === 'PlaneGeometry') planes++; });
  assert.equal(planes, 1);
  assert.deepEqual([screen.position.y, JUMBO.z + screen.position.z], [SIGN_BY_ID.jumbo.pos.y, SIGN_BY_ID.jumbo.pos.z]);
  assert.match(read('../web/js/venues.js'), /buildJumbo\(/);
});

test('the frame leaves the screen clear, and only its two legs stand below the cabinet', () => {
  const g = jumboGeometry(), P = g.attributes.position, A = JUMBO_ART;
  const x1 = A.SCREEN_W / 2, y0 = A.SCREEN_Y - A.SCREEN_H / 2, y1 = A.SCREEN_Y + A.SCREEN_H / 2;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (z < A.SCREEN_Z) assert.ok(Math.abs(x) >= x1 - 0.04 || y <= y0 || y >= y1, `nothing in front of the screen (${x}, ${y})`);
    // The promotion reveal looks under the cabinet, and the repair shed stands behind the right leg (test/wayfinding).
    if (y < A.OPEN_Y - 1.4) { assert.ok(Math.abs(Math.abs(x) - A.LEG) <= 0.46, 'a leg at x ' + x); assert.ok(Math.abs(z) <= A.D / 2 + 1e-6, 'leg depth ' + z); }
  }
  assert.ok(Math.abs(g.boundingBox.min.y) < 1e-6 && g.boundingBox.max.y < 20);
});

test('the statue is one mesh under 1,900 triangles, 1,100 on Xbox Auto', () => {
  const hi = statueGeometry(false), lo = statueGeometry(true);
  assert.ok(tris(hi) <= 1900, 'high ' + tris(hi)); assert.ok(tris(lo) <= 1100, 'low ' + tris(lo));
  for (const g of [hi, lo]) {
    assert.ok(g.attributes.color && g.boundingSphere);
    assert.ok(Math.abs(g.boundingBox.min.y) < 1e-6 && g.boundingBox.max.y > 3 && g.boundingBox.max.y < 3.6, 'about three metres tall');
  }
  const src = read('../web/js/views/owner.js');
  assert.match(src, /statueGeometry\(low\)/);
});

test('the name plate hangs on the flat front of the plinth', () => {
  const g = statueGeometry(), P = g.attributes.position; let face = 0;
  // The plinth's block reaches z FACE across the plate (1.1 x 0.55 at PLATE_Y); nothing but the step and cap goes further.
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i), z = P.getZ(i);
    if (Math.abs(z - PLINTH.FACE) < 1e-6) face++;
    if (Math.abs(y - PLINTH.PLATE_Y) < 0.27) assert.ok(z <= PLINTH.FACE + 1e-6, 'in front of the plate at y ' + y);
  }
  assert.ok(face >= 4);
  assert.ok(PLINTH.W >= 1.1 + 0.1, 'the plate fits');
  assert.match(read('../web/js/views/owner.js'), /PLINTH\.PLATE_Y, PLINTH\.FACE/);
});
