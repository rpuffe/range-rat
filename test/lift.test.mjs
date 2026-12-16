// The Orbital's Lift and its winch (web/js/lift.js): the Xbox budget, the shape the rest of the game relies on, and
// that a rider inside the car still sees only its ceiling.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const { LIFT_ART, mastR, lightYs, towerGeometry, padGeometry, carGeometry, insideCar, buildLift, winchParts } = await import('../web/js/lift.js');
const { mergeParts } = await import('../web/js/boxmerge.js');
const { CAMEO } = await import('../web/js/views/garycameo.js').catch(() => ({}));
const { ORBIT } = await import('../web/js/orbit.js');

const tris = g => g.index.count / 3;

test('the Lift stays inside the Xbox budget: three draws, under 3,000 triangles', () => {
  const t = tris(towerGeometry()), p = tris(padGeometry()), c = tris(carGeometry());
  assert.ok(t <= 1100, 'mast ' + t);
  assert.ok(p <= 450, 'pad ' + p);
  assert.ok(c <= 1300, 'car ' + c);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const { tower, pad, car } = buildLift({ x: -44, z: 5 }, mat);
  for (const m of [tower, pad, car]) { assert.ok(m.isMesh && !m.isInstancedMesh); assert.equal(m.material, mat, 'one material'); assert.ok(m.geometry.boundingSphere, 'culled when off screen'); }
  assert.deepEqual([tower.position.x, tower.position.z, car.position.y], [-44, 5 + LIFT_ART.GAP, 1.5]);
});

test('the mast keeps its old outline, so the star named Gary still frames it', () => {
  assert.equal(mastR(0), 0.9); assert.equal(mastR(400), 0.5);
  const b = towerGeometry().boundingBox;
  assert.ok(b.max.y >= 400 && b.min.y === 0);
  assert.ok(b.max.x <= 1.7 && b.min.x >= -1.7, 'nothing sticks out past the top station');
  assert.equal(lightYs().length, 13); assert.equal(lightYs()[0], 20); assert.equal(lightYs().at(-1), 380);
  assert.ok(LIFT_ART.RAIL_TOP > ORBIT.TOP + LIFT_ART.ROOF + 1, 'the top station clears the car at the top of the ride');
});

test('the car keeps its floor and its flat roof, where Gary stands', () => {
  const g = carGeometry(), b = g.boundingBox;
  if (CAMEO) assert.equal(LIFT_ART.ROOF, CAMEO.ROOF);
  assert.ok(Math.abs(b.min.y - (LIFT_ART.FLOOR - 0.03)) < 1e-6, 'floor ' + b.min.y);
  // The roof slats are the highest thing inside the rail.
  const P = g.attributes.position; let top = -9;
  for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < 0.8) top = Math.max(top, P.getY(i));
  assert.ok(Math.abs(top - LIFT_ART.ROOF) < 1e-6, 'roof ' + top);
  assert.ok(b.max.y < LIFT_ART.ROOF + 0.6, 'the rail is low');
});

test('a rider inside the car draws only the ceiling', () => {
  const { car } = buildLift({ x: -44, z: 5 }, new THREE.MeshLambertMaterial(), 60);
  const g = car.geometry, cam = { position: new THREE.Vector3(-44, 60.2, 5) };
  assert.equal(g.userData.ceil, 6, 'two triangles');
  const N = g.attributes.normal; for (let i = 0; i < 6; i++) assert.equal(N.getY(g.index.getX(i)), -1, 'it faces down');
  car.onBeforeRender(null, null, cam);
  assert.equal(g.drawRange.count, 6);
  cam.position.set(-40, 61, 2); car.onBeforeRender(null, null, cam);
  assert.equal(g.drawRange.count, Infinity);
  assert.equal(insideCar({ x: -44, y: 62, z: 5 }, car.position), false, 'on the roof is outside');
});

test('the winch is parts for one merged mesh, with its cable up to the top station', () => {
  const w = { x: -41.4, z: 6.4 }, P = winchParts(w, { x: -44, z: 5 }), g = mergeParts(P);
  assert.ok(tris(g) <= 550, 'winch ' + tris(g));
  g.computeBoundingBox();
  assert.ok(g.boundingBox.max.y >= LIFT_ART.RAIL_TOP, 'the cable reaches the top');
  assert.ok(g.boundingBox.min.y >= 0);
  // The label's plate: the skid's -z face is where views/upgrades.js puts TETHER WINCH.
  assert.deepEqual([P[0].w, P[0].h, P[0].d, P[0].x, P[0].z], [1.5, 0.5, 1.1, w.x, w.z]);
  const src = readFileSync(new URL('../web/js/views/upgrades.js', import.meta.url), 'utf8');
  assert.match(src, /winchParts\(w, MAP\.LIFT\)/);
});
