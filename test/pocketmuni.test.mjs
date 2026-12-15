import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const { cartReel, hopperLoad, cartHopper, cartCage, pushPicker, clubhouseFront } = await import('../web/js/pocketmuni.js');

test('Pocket Muni rigid parts are single draws with finite coloured vertices', () => {
  for (const m of [cartCage(), hopperLoad(), cartHopper(), cartReel(4.2), clubhouseFront(), ...pushPicker().children]) {
    assert.ok(m.isMesh && !Array.isArray(m.material) && m.material.vertexColors);
    assert.equal(m.children.length, 0);
    for (const a of Object.values(m.geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
    assert.ok(m.geometry.index.count / 3 < 5000);
  }
});

test('picker rolls at ground level, shares buffers and keeps separate rotations per player', () => {
  const a = pushPicker().getObjectByName('drum'), b = pushPicker().getObjectByName('drum');
  assert.equal(a.geometry, b.geometry);
  assert.ok(Math.abs(new THREE.Box3().setFromObject(a).min.y) < 0.001);
  a.rotation.x = 1;
  assert.ok(b.rotation.x === 0);
});

test('the cart reel follows the pickup width and the hopper pivots around its rear edge', () => {
  for (const width of [2.4, 4.2]) {
    const reel = cartReel(width);
    assert.equal(reel.geometry, cartReel(width).geometry);
    const bounds = new THREE.Box3().setFromObject(reel);
    assert.ok(Math.abs(bounds.max.x - width / 2) < 0.1);
    assert.ok(Math.abs(bounds.min.x + width / 2) < 0.1);
  }
  const hopper = new THREE.Box3().setFromObject(cartHopper());
  assert.ok(hopper.max.z < 0.05 && hopper.min.z < -0.6);
});

const { buildPerson, animatePerson, releasePerson, SWING_IMPACT } = await import('../web/js/people.js');
const { groundShade } = await import('../web/js/groundshade.js');
const { treeCrown, distantGolfer } = await import('../web/js/pocketmuni.js');

test('Pocket Muni figures retain swing targets, interchangeable gear and independent poses', () => {
  const opts = { seed: 'crew', staff: true, low: true };
  const classic = buildPerson(opts);
  const a = buildPerson({ ...opts, pocket: true }), b = buildPerson({ ...opts, pocket: true });
  assert.equal(a.parts.headMesh.geometry, b.parts.headMesh.geometry);
  assert.ok(a.parts.head.scale.x > 2);
  for (const kind of ['iron', 'driver']) {
    a.setClub(true, kind); classic.setClub(true, kind);
    assert.deepEqual(a.ball, classic.ball);
    for (let i = 0; i < 12; i++) animatePerson(a, 0.05, { mode: 'swing', k: SWING_IMPACT });
    assert.ok(a.parts.club.visible);
  }
  a.setClub(false);
  a.setHardHat(true); a.setBoots(2); a.setDive(2); a.setMattress(true); a.setSuit(true);
  a.setCarry('bucket');
  for (const mode of ['walk', 'carry', 'knocked', 'cheer', 'idle']) {
    for (let i = 0; i < 12; i++) animatePerson(a, 0.05, { mode, speed: 4 });
    a.root.updateMatrixWorld(true);
    a.root.traverseVisible(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  }
  assert.ok(a.parts.bucket.visible);
  assert.ok(!b.parts.bucket.visible && !b.hard && !b.suit);
  for (const p of [a, b, classic]) releasePerson(p);
});

test('distant golfers and lobed tree crowns keep small, finite shared meshes', () => {
  for (const g of [treeCrown(), distantGolfer()]) {
    assert.ok(g.index.count / 3 <= 250);
    for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite));
    g.dispose();
  }
});

test('shadows project away from the sun, reset each frame and respect the instance limit', () => {
  const scene = new THREE.Scene(), shade = groundShade(scene, null, 4);
  const mesh = scene.getObjectByName('range-shade'), m = new THREE.Matrix4();
  assert.ok(mesh.isInstancedMesh && !mesh.castShadow && !mesh.material.depthWrite);
  for (const x of [-1, 1]) {
    shade.begin({ x, y: 0, z: 0 }, false);
    shade.person(0, 0, 3, 1);
    shade.finish();
    assert.equal(mesh.count, 3);
    mesh.getMatrixAt(2, m);
    assert.ok(x * m.elements[12] < 0 && Math.abs(m.elements[12]) < 2.5);
    assert.ok(m.elements[13] > 3 && m.elements[13] < 3.05);
    shade.person(1, 0, 0, 1);
    shade.finish();
    assert.equal(mesh.count, 4);
  }
  shade.begin({ x: 0, y: 1, z: 0 }, true);
  shade.finish();
  assert.equal(mesh.count, 0);
});

const { seatedWorker } = await import('../web/js/people.js');
test('seated crew fit under the cart canopy in one draw, with or without a hard hat', () => {
  for (const hard of [false, true]) {
    const m = seatedWorker({ seed: 81, shirt: 0xcc2244 }, hard);
    assert.equal(m.children.length, 0);
    const b = new THREE.Box3().setFromObject(m);
    assert.ok(b.max.y < 2.15 && b.max.y > 1.7, 'head height ' + b.max.y);
    assert.ok(b.min.y > 0.29, 'feet above chassis floor after model drop ' + b.min.y);
    assert.ok(b.min.x > -0.7 && b.max.x < 0.7);
    m.geometry.dispose();
  }
});

const { collector } = await import('../web/js/pocketmuni.js');
test('first-person collector fills to capacity and empties without rebuilding its buffers', () => {
  for (const [level, capacity] of [[2, 25], [3, 60]]) {
    const tool = collector(level);
    const balls = tool.root.children.find(o => o.isInstancedMesh);
    const matrices = balls.instanceMatrix;
    assert.equal(balls.count, 0);
    for (const n of [1, capacity, capacity + 1, 0]) {
      tool.setLoad(n);
      assert.equal(balls.count, Math.min(n, capacity));
      assert.equal(balls.instanceMatrix, matrices);
    }
    assert.ok(matrices.array.every(Number.isFinite));
    assert.ok(balls.boundingSphere.radius > 0);
  }
});

test('both hands stay on the push picker through a full stride at different heights', () => {
  for (const seed of [1, 3, 27]) {
    const p = buildPerson({ seed, staff: true, pocket: true });
    p.setCarry('picker');
    for (let i = 0; i < 40; i++) {
      animatePerson(p, 0.03, { mode: i < 5 ? 'idle' : 'walk', speed: 3 });
      p.root.updateMatrixWorld(true);
      for (const [arm, x] of [[p.parts.armL, -0.245], [p.parts.armR, 0.245]]) {
        const hand = arm.fo.localToWorld(new THREE.Vector3(0, arm.FA / 2, 0));
        assert.ok(hand.distanceTo(new THREE.Vector3(x, 1.03, -0.55)) < 0.001);
      }
    }
    releasePerson(p);
  }
});

const { kitchenFront, fryStock } = await import('../web/js/pocketmuni.js');
const { shedParts } = await import('../web/js/garageview.js');
const { mergeParts } = await import('../web/js/boxmerge.js');
const { softBox } = await import('../web/js/returnkit.js');
const { FRIES } = await import('../web/js/sim.js');

test('kitchen and repair shed keep each static shell in a single bounded mesh', () => {
  for (const g of [kitchenFront().geometry, mergeParts(shedParts())]) {
    assert.equal(g.groups.length, 0);
    assert.ok(g.index.count / 3 < 6000, g.index.count / 3 + ' triangles');
    for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite));
    g.dispose();
  }
});

test('the entire fry inventory fits on the tray with one distinct slot per serving', () => {
  const stock = fryStock(FRIES.MAX), m = new THREE.Matrix4(), slots = new Set();
  assert.equal(stock.count, 0);
  assert.equal(stock.instanceMatrix.count, FRIES.MAX);
  for (let i = 0; i < FRIES.MAX; i++) {
    stock.getMatrixAt(i, m);
    const p = new THREE.Vector3().setFromMatrixPosition(m);
    assert.ok(Math.abs(p.x - 0.65) < 0.32 && Math.abs(p.z + 1.495) < 0.17);
    slots.add([p.x, p.z].join(','));
  }
  assert.equal(slots.size, FRIES.MAX);
});

test('the washer porthole leaves a clear view to the moving drum but keeps the casing', () => {
  const shell = new THREE.Mesh(softBox(0.94, 0.6, 0.74, 0.12, 0.04, 0.195));
  const hits = x => new THREE.Raycaster(new THREE.Vector3(x, 0, 1), new THREE.Vector3(0, 0, -1)).intersectObject(shell);
  assert.equal(hits(0).length, 0);
  assert.ok(hits(0.34).length > 0);
});

const { fairwayGeometry, flowerBoxGeometry } = await import('../web/js/landscape.js');

test('mow lanes form one upward-facing surface from the range to the service yard', () => {
  const g = fairwayGeometry(), p = g.attributes.position;
  assert.ok(g.index.count / 3 < 9000);
  let area = 0;
  for (let i = 0; i < g.index.count; i += 3) {
    const a = g.index.getX(i), b = g.index.getX(i + 1), c = g.index.getX(i + 2);
    const twice = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a))
      - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
    assert.ok(twice > 0);
    area += twice / 2;
  }
  assert.ok(Math.abs(area - 127.92 * 204) < 0.01);
  assert.equal(g.attributes.color.count, p.count);
});

test('upgraded planter stays inside its existing footprint and single instance budget', () => {
  const g = flowerBoxGeometry();
  g.computeBoundingBox();
  const size = g.boundingBox.getSize(new THREE.Vector3());
  assert.ok(size.x < 3.65 && size.y < 1 && size.z < 0.95);
  assert.ok(g.index.count / 3 < 1600);
  assert.equal(g.groups.length, 0);
});

const { washerTool, retriever, pickerGrip } = await import('../web/js/equipment.js');

test('the retriever shows its actual load without reallocating on pickup', () => {
  const { root, balls, setLoad } = retriever();
  assert.equal(root.children.length, 2);
  const buffer = balls.instanceMatrix;
  for (const n of [1, 8, 9, 0]) {
    setLoad(n);
    assert.equal(balls.count, Math.min(n, 8));
    assert.equal(balls.instanceMatrix, buffer);
  }
  assert.ok(buffer.array.every(Number.isFinite));
});

test('picker grip pivots about the axle without moving the drum, load or teammate', () => {
  const other = pushPicker();
  const { root } = collector(3);
  const drum = root.getObjectByName('drum'), balls = root.children.find(o => o.isInstancedMesh);
  const pivot = pickerGrip(root);
  for (const angle of [-0.205, -0.1, 0]) {
    pivot.rotation.x = angle;
    root.updateMatrixWorld(true);
    assert.ok(drum.getWorldPosition(new THREE.Vector3()).distanceTo(pivot.position) < 1e-6);
    assert.ok(balls.matrixWorld.equals(new THREE.Matrix4()));
    assert.ok(other.getObjectByName('picker-frame').quaternion.equals(new THREE.Quaternion()));
  }
});

test('washer has stable spray and hose anchors, and only the pressure dial moves independently', () => {
  const root = washerTool();
  const tip = root.getObjectByName('nozzleTip');
  const hose = root.getObjectByName('hose-coupling');
  assert.ok(tip.position.z < -1 && tip.position.y < 0);
  assert.ok(hose.position.y < tip.position.y);
  const origin = tip.getWorldPosition(new THREE.Vector3());
  root.getObjectByName('pressure-needle').rotation.z = 1;
  assert.ok(origin.equals(tip.getWorldPosition(new THREE.Vector3())));
  assert.equal(root.children.filter(c => c.isMesh).length, 2);
});

const { carryMotion, carryPulse } = await import('../web/js/carrymotion.js');
function fixture() {
  const camera = new THREE.PerspectiveCamera(), scene = new THREE.Scene(), fp = new THREE.Group();
  camera.position.set(27, 1.65, 4.5);
  scene.add(camera);
  camera.add(fp);
  let quiet = false;
  const fx = carryMotion(scene, camera, true, () => quiet);
  const bucket = collector(2);
  fp.add(bucket.root);
  fx.equip(2, bucket);
  const tick = (pocket, dt = 1 / 60) => {
    fp.position.set(0, 0, 0);
    fp.rotation.z = 0;
    fx.pose(dt, fp, true);
    fx.tick(dt, pocket);
  };
  return { fx, fp, bucket, tick, flights: scene.getObjectByName('carry-flights'), reduce() { quiet = true; } };
}

test('bucket catches once and a denied grab cancels its arc', () => {
  const { fx, bucket, tick, flights } = fixture();
  fx.pickup({ id: 41, x: 27, y: 0.06, z: 3 });
  tick(1);
  assert.equal(flights.count, 1);
  assert.equal(bucket.balls.count, 0);
  fx.reject(41);
  tick(0);
  assert.equal(flights.count, 0);
  fx.pickup({ id: 42, x: 27, y: 0.06, z: 3 });
  for (let i = 0; i < 20; i++) tick(1);
  assert.equal(bucket.balls.count, 1);
  assert.equal(flights.visible, false);
});

test('a confirmed pour drains in stages and swapping gear restores the cached bucket', () => {
  const { fx, fp, bucket, tick, flights } = fixture();
  const start = bucket.root.position.clone();
  tick(25);
  fx.bank(25);
  for (let i = 0; i < 13; i++) tick(0);
  assert.ok(bucket.balls.count > 0 && bucket.balls.count < 25);
  assert.ok(bucket.root.rotation.z > 1);
  assert.ok(flights.count > 0 && flights.count <= 12);
  fx.equip('wand', null);
  fp.clear();
  tick(0);
  assert.ok(fp.position.y < 0);
  assert.ok(start.equals(bucket.root.position));
  assert.equal(bucket.root.rotation.z, 0);
  for (let i = 0; i < 50; i++) tick(0);
  assert.equal(flights.visible, false);
  assert.equal(fp.position.y, 0);
});

test('a pickup storm reuses one bounded mesh and Reduce Motion restores the current count immediately', () => {
  const { fx, flights, tick, bucket, reduce } = fixture();
  const buffer = flights.instanceMatrix;
  for (let id = 0; id < 80; id++) fx.pickup({ id, x: 27, y: 0.06, z: 3 });
  tick(25);
  assert.equal(flights.count, 24);
  assert.equal(flights.instanceMatrix, buffer);
  assert.ok(buffer.array.every(Number.isFinite));
  reduce();
  tick(25);
  assert.equal(flights.visible, false);
  assert.equal(bucket.balls.count, 25);
  fx.bank(25);
  tick(0);
  assert.equal(flights.count, 0);
  assert.equal(bucket.balls.count, 0);
});

test('pad pulses coalesce rapid pickups, prioritize banking and tolerate unsupported pads', () => {
  const pulse = carryPulse(), calls = [];
  const pad = { vibrationActuator: { playEffect: (_, opts) => calls.push(opts.duration) } };
  pulse(pad, 50);
  pulse(pad, 60);
  pulse(pad, 70, true);
  pulse(pad, 200);
  assert.deepEqual(calls, [35, 105]);
  pulse({}, 500);
  pulse({ vibrationActuator: { playEffect() { throw Error('disconnected'); } } }, 700);
});

test('cart unload leaves personal equipment alone and flashes the hub once the stream arrives', () => {
  const { fx, bucket, tick, flights } = fixture();
  const cart = new THREE.Group();
  cart.position.set(28, 0.8, 1.4);
  const rim = flights.parent.getObjectByName('bank-glint');
  fx.bank(150, undefined, cart);
  tick(4);
  assert.ok(flights.count > 0);
  assert.equal(rim.visible, false);
  for (let i = 0; i < 23; i++) tick(4);
  assert.equal(rim.visible, true);
  assert.equal(bucket.balls.count, 4);
  assert.equal(bucket.root.rotation.z, 0);
  for (let i = 0; i < 24; i++) tick(4);
  assert.equal(rim.visible, false);
  assert.equal(flights.count, 0);
});

const { leafyCrown, evergreen, cloudBank } = await import('../web/js/park.js');
const { KIT } = await import('../web/js/returnkit.js');

test('park meshes have finite baked colour, a bounded cost and canopy clearance', () => {
  for (const [g, limit, tree] of [[leafyCrown(), 220, true], [leafyCrown(true), 720, true],
    [evergreen(), 150, true], [cloudBank(), 1500, false]]) {
    assert.ok(g.index.count / 3 <= limit);
    const p = g.attributes.position;
    assert.equal(p.count, g.attributes.color.count);
    for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite));
    if (tree) for (let i = 0; i < p.count; i++) assert.ok(Math.hypot(p.getX(i), p.getZ(i)) <= 1.001);
    g.dispose();
  }
});

test('the landmark projects its mast, sign and ball in the shared shadow buffer', () => {
  const scene = new THREE.Scene(), shade = groundShade(scene, null, 5);
  const mesh = scene.getObjectByName('range-shade'), m = new THREE.Matrix4();
  shade.begin({ x: -1, y: 1, z: 0 }, false);
  shade.landmark(0, 0, KIT.hub);
  assert.equal(scene.children.length, 1);
  shade.finish();
  assert.equal(mesh.count, 3);
  mesh.getMatrixAt(2, m);
  assert.ok(Math.abs(m.elements[12] - KIT.hub.mast[0] - KIT.hub.mastH) < 0.001);
  shade.landmark(1, 1, KIT.field);
  shade.finish();
  assert.equal(mesh.count, 5);
});
