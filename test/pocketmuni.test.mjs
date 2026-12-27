import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const { crewChassis, ride } = await import('../web/js/municart.js');
const { cartReel, reelRail, hopperLoad, cartHopper, cartCage, pushPicker, clubhouseFront } = await import('../web/js/pocketmuni.js');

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

test('crew chassis share buffers but keep paint, target flashes, mud and motion per cart', () => {
  const a = crewChassis(), b = crewChassis();
  for (const key of ['body', 'hood', 'marks', 'dirt']) {
    assert.equal(a[key].geometry, b[key].geometry);
    if (key !== 'dirt') assert.notEqual(a[key].material, b[key].material);
  }
  a.dirt.count = 8;
  assert.equal(b.dirt.count, 0);
  let draws = 0, tris = 0;
  a.g.traverse(m => {
    if (!m.isMesh) return;
    draws++;
    tris += (m.geometry.index ?? m.geometry.attributes.position).count / 3 * (m.isInstancedMesh ? 16 : 1);
    for (const attr of Object.values(m.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
  });
  assert.equal(draws, 10);
  assert.ok(tris < 12000, 'loaded chassis triangles ' + tris);
  assert.equal(a.wheels.length, 4);
  for (const w of a.wheels) {
    assert.equal(w.geometry, b.wheels[0].geometry);
    assert.ok(Math.abs(new THREE.Box3().setFromObject(w).min.y) < 0.001);
  }
  ride(a, 0, 0.016, 0, false);
  a.g.rotation.y = 0.04;
  a.g.position.set(5, 0, 6);
  a.model.rotation.z = 0.07;
  ride(a, 0.15, 0.016, 0, false);
  assert.deepEqual(a.g.position.toArray(), [5, 0, 6]);
  assert.equal(a.g.rotation.y, 0.04);
  assert.equal(a.model.rotation.z, 0.07, 'wear lean survives');
  assert.equal(a.wheels[0].rotation.x, -0.5);
  assert.ok(a.wheels[0].rotation.y > 0 && a.wheels[2].rotation.y === 0);
  assert.equal(b.wheels[0].rotation.x, 0);
  ride(a, -0.15, 0.016, 2, true);
  assert.ok(a.wheels[0].rotation.x === 0);
  assert.ok(a.wheels.every(w => !w.visible));
  assert.equal(a.model.position.y, 0);
  assert.equal(a.model.rotation.x, 0);
});

test('the cart reel follows the pickup width and the hopper pivots around its rear edge', () => {
  for (const width of [2.4, 4.2]) {
    const reel = cartReel(width);
    const rail = reelRail(width);
    assert.equal(rail.geometry, reelRail(width).geometry);
    assert.ok(Math.abs(new THREE.Box3().setFromObject(rail).max.x - width / 2) < 0.16);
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

test('Pocket Muni faces share buffers and recover independently after a hit or payout', () => {
  const a = buildPerson({ seed: 'A', staff: true, low: true });
  const b = buildPerson({ seed: 'B' });
  const original = b.parts.face.geometry;
  function check(p, mode, expected, extra = {}) {
    animatePerson(p, 0.05, { mode, ...extra });
    const g = p.parts.face.geometry;
    assert.equal(g.name, expected);
    for (const attr of ['position', 'normal', 'color']) assert.ok(g.attributes[attr].array.every(Number.isFinite));
    return g;
  }
  a.joy = 1;
  const joy = check(a, 'idle', 'joy');
  assert.equal(b.parts.face.geometry, original);
  assert.equal(check(b, 'cheer', 'joy'), joy);
  a.setHardHat(true);
  check(a, 'knocked', 'bonk', { dizzy: true });
  check(a, 'idle', 'dizzy', { dizzy: true });
  for (let i = 0; i < 12; i++) animatePerson(a, 0.1, { mode: 'idle' });
  assert.equal(a.joy, 0);
  a.anim.time = 0;
  check(a, 'idle', a.personality);
  a.anim.time = 3 + a.sd * 2 - a.sd * 4;
  check(a, 'idle', 'blink');
  check(b, 'address', 'focus');
  check(b, 'swing', 'grin', { k: SWING_IMPACT + 0.1 });
  check(b, 'sulk', 'sulk');
  releasePerson(a);
  releasePerson(b);
});

test('Pocket Muni figures retain swing targets, interchangeable gear and independent poses', () => {
  const opts = { seed: 'crew', staff: true, low: true };
  const a = buildPerson({ ...opts }), b = buildPerson({ ...opts });
  assert.equal(a.parts.headMesh.geometry, b.parts.headMesh.geometry);
  assert.ok(a.parts.head.scale.x > 2);
  const reach = {};
  for (const kind of ['iron', 'driver']) {
    a.setClub(true, kind);
    reach[kind] = a.ball.x;
    assert.deepEqual([a.ball.y, a.ball.z], [0, 0]);
    for (let i = 0; i < 12; i++) animatePerson(a, 0.05, { mode: 'swing', k: SWING_IMPACT });
    assert.ok(a.parts.club.visible);
  }
  assert.ok(reach.iron > 0.4 && reach.driver > reach.iron && reach.driver < 1.4, `the ball sits a club away: ${JSON.stringify(reach)}`);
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
  for (const [g, max] of [[treeCrown(), 250], [distantGolfer(), 310]]) {
    assert.ok(g.index.count / 3 <= max, `${g.index.count / 3} triangles`);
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
    const p = buildPerson({ seed, staff: true });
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

test('Pocket Muni workwear swaps cleanly, shares meshes and resets after an impact', () => {
  const opts = { staff: true, low: true, seed: 'armor', shirt: 0x19cc77 };
  const a = buildPerson(opts), b = buildPerson(opts);
  const { hardHat, helmet, mattress, suitBody, headMesh, chest, pack } = a.parts;
  const cap = headMesh.geometry;
  a.setHardHat(true);
  assert.notEqual(headMesh.geometry, cap);
  assert.ok(hardHat.visible && !helmet.visible);
  a.setPack(true);
  a.setMattress(true);
  assert.ok(mattress.visible && pack.position.z < -0.3);
  a.armourImpact('boing');
  animatePerson(a, 0.05, { mode: 'walk' });
  assert.ok(mattress.scale.y < 1);
  for (let i = 0; i < 10; i++) animatePerson(a, 0.05, { mode: 'idle' });
  assert.equal(mattress.scale.y, 1);
  a.setSuit(true);
  assert.ok(helmet.visible && suitBody.visible && headMesh.visible);
  assert.ok(!chest.visible && !mattress.visible && !hardHat.visible);
  a.armourImpact('clang');
  animatePerson(a, 0.045, { mode: 'walk' });
  assert.ok(helmet.rotation.z > 0);
  assert.equal(b.parts.helmet.rotation.z, 0);
  for (const k of ['hardHat', 'helmet', 'suitBody', 'mattress']) {
    const geo = a.parts[k].geometry;
    assert.equal(geo, b.parts[k].geometry);
    assert.ok(geo.attributes.position.count / 3 < 1800, k);
    for (const attr of Object.values(geo.attributes)) assert.ok(attr.array.every(Number.isFinite));
  }
  a.setSuit(false); a.setMattress(false); a.setHardHat(false);
  assert.equal(headMesh.geometry, cap);
  assert.ok(chest.visible && !helmet.visible && !mattress.visible);
  for (const p of [a, b]) releasePerson(p);
});

test('armored cart drivers retain one mesh and roof clearance', () => {
  for (const suit of [false, true]) {
    const m = seatedWorker({ seed: 81, low: true, shirt: 0xcb3355 }, true, true, suit);
    const b = new THREE.Box3().setFromObject(m);
    assert.equal(m.children.length, 0);
    assert.ok(b.max.y < 2.15, 'driver height ' + b.max.y);
    assert.ok(b.min.y > 0.29);
    m.geometry.dispose();
  }
});

test('washer pack and dive goggles are shared across the crew and clear the helmet', () => {
  const opts = { staff: true, low: true };
  const a = buildPerson({ ...opts, seed: 8 }), b = buildPerson({ ...opts, seed: 13 });
  a.setPack(true); b.setPack(true);
  assert.equal(a.parts.pack.geometry, b.parts.pack.geometry);
  assert.ok(a.parts.pack.geometry.attributes.position.count / 3 < 1100);
  const masks = new Set();
  for (const tier of [1, 2, 3]) {
    a.setDive(tier); b.setDive(tier);
    assert.equal(a.mask.geometry, b.mask.geometry);
    masks.add(a.mask.geometry);
    a.setHardHat(true); a.setMattress(true); a.setSuit(true);
    assert.ok(a.mask.position.y > 0.21);
    assert.ok(a.mask.geometry.attributes.position.count / 3 < 700);
    assert.ok(a.parts.pack.position.z < -0.3);
  }
  assert.equal(masks.size, 3);
  a.setDive(0);
  assert.ok(!a.mask.visible && b.mask.visible);
  releasePerson(a); releasePerson(b);
});

test('every yard oddity has a bounded indexed mesh and a local, resettable rinse mask', async () => {
  const { WEIRD } = await import('../web/js/washrules.js');
  const { buildItem } = await import('../web/js/washmodel.js');
  const programs = new Set();
  for (const low of [true, false]) for (const {id} of WEIRD) {
    const m = buildItem(id, {low});
    assert.ok(m.geo.index.count / 3 < (low ? 5000 : 9500), id);
    assert.ok(m.geo.attributes.position.array.every(Number.isFinite));
    assert.ok(m.height > 0);
    programs.add(m.material.customProgramCacheKey());
    const shader = { uniforms:{}, vertexShader:'', fragmentShader:'' };
    m.material.onBeforeCompile(shader);
    const tex = shader.uniforms.rinseMap.value;
    assert.equal(tex.image.data.byteLength, 32768);
    const pt = m.geo.boundingBox.getCenter(new THREE.Vector3());
    m.rinse(pt, .05);
    const painted = tex.image.data.filter(v => v > 0).length;
    assert.ok(painted > 0 && painted < tex.image.data.length / 4, id);
    m.setDirt(.4);
    assert.equal(tex.image.data.filter(v => v > 0).length, painted);
    m.setDirt(0);
    assert.ok(tex.image.data.every(v => v === 0));
    let disposed = false;
    tex.addEventListener('dispose', () => disposed = true);
    m.material.dispose(); m.geo.dispose();
    assert.ok(disposed);
  }
  assert.equal(programs.size, 1);
});

test('Rat Cabin toys stay single indexed parts with finite normals', async () => {
  const toys = await import('../web/js/cabintoys.js');
  for (const build of Object.values(toys)) {
    const geo = build();
    assert.ok(geo.index.count / 3 < 6500, build.name);
    for (const a of Object.values(geo.attributes)) assert.ok(a.array.every(Number.isFinite));
    geo.dispose();
  }
});

test('crew deposits, yard washes and fountain arrivals trigger one bounded scenery celebration', async () => {
  const {default: spruce} = await import('../web/js/views/spruce.js');
  const scene = new THREE.Scene(), view = spruce.create({scene});
  const snap = { up:{spruce:5}, players:[] };
  view.onSnapshot(snap);
  const [paint, bunting, flowers, lamps, fountain] = scene.children[0].children;
  const duck = fountain.children[1];
  const buffers = [paint.children[1].instanceMatrix, bunting.children[0].geometry.attributes.position,
    flowers.children[0].instanceMatrix, lamps.children[1].instanceColor];
  const initial = buffers.map(b => b.array.slice());
  for (const e of [{t:'cash',n:12}, {t:'washed',id:'gnomes'}, null]) {
    if (e) view.onEvent(e);
    else { snap.players.push({x:52,z:4.6}); view.onSnapshot(snap); }
    view.tick(.8, 0);
    assert.ok(duck.position.y > 4);
    buffers.forEach((b,i) => assert.notDeepEqual(b.array, initial[i]));
    view.tick(1.1, 0);
    assert.ok(duck.position.y < 2.5);
    buffers.forEach((b,i) => assert.deepEqual(b.array, initial[i]));
  }
  view.onSnapshot(snap);
  view.onEvent({t:'washed',n:10});
  view.onEvent({t:'cash',kind:'helper',n:15});
  view.tick(.8,0);
  assert.ok(duck.position.y < 2.5);
});

test('MOW-E reuses its shell, wheels and expressions across wash, rage and tame states', async () => {
  const { mowerKit } = await import('../web/js/mowekit.js');
  const kit = mowerKit(), parts = kit.body.children.map(o=>o.geometry);
  for (const state of [{gunk:1},{gunk:.5,cough:true},{gunk:.23,enraged:true},{kind:'tame',blocked:true},
    {phase:'hunt',gunk:1,size:1.6,stage:1},{phase:'hunt',gunk:.2,size:1.9,stage:3,enraged:true,spin:{r:5.5,on:true,k:1}}]) {
    const snap = {kind:'boss',x:0,z:0,yaw:0,...state};
    kit.update(snap,'#00aaff');
    kit.animate(snap,.05,1,null,true,false);
    const visible = kit.body.children.filter(o=>o.visible), fight = snap.phase === 'hunt' && snap.kind === 'boss';
    // The fight adds two draws to the pet's nine: the teeth, bar, stacks and horns in one mesh, and the blades.
    assert.equal(kit.menace.visible,fight); assert.equal(kit.blades.visible,fight);
    assert.ok(visible.length <= (fight ? 11 : 9));
    assert.ok(visible.reduce((n,o)=>n+o.geometry.index.count/3,0)<(fight ? 11200 : 10500));
    if (fight) assert.ok((kit.menace.geometry.index.count+kit.blades.geometry.index.count)/3 < 700, 'the boss-only parts are under 700 triangles');
    for (const o of visible) {
      assert.ok(parts.includes(o.geometry));
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
    }
  }
  assert.equal(kit.shell.name,'mower-shell');
  assert.ok(kit.shell.userData.rinse);
});

test('contact shadows follow wheels and reels and leave the ground during a victory hop', () => {
  const scene = new THREE.Scene(), shade = groundShade(scene,null);
  const root = new THREE.Group(), m = new THREE.Matrix4();
  root.rotation.y = Math.PI/2;
  root.position.set(12,0,5);
  const mesh = scene.getObjectByName('range-shade');
  shade.begin({x:0,y:1,z:0},false);
  shade.vehicle(root,false,4,2);
  shade.finish();
  assert.equal(mesh.count,7);
  mesh.getMatrixAt(2,m);
  assert.equal(m.elements[12],10);
  assert.equal(m.elements[14],5);
  mesh.getMatrixAt(3,m);
  assert.ok(Math.abs(m.elements[12]-11.2)<.001);
  assert.ok(Math.abs(m.elements[14]-5.72)<.001);
  for (const y of [0,.35]) {
    root.position.y = y;
    shade.begin({x:1,y:1,z:0},false);
    shade.vehicle(root,true);
    shade.finish();
    assert.equal(mesh.count,y ? 3 : 7);
  }
  assert.equal(scene.children.length,1);
});

test('washables project their own separate feet with no extra mesh per prop', async () => {
  const {buildItem} = await import('../web/js/washmodel.js');
  const {WEIRD} = await import('../web/js/washrules.js');
  const scene = new THREE.Scene(), shade = groundShade(scene,null);
  for (const {id,x,z} of WEIRD) {
    const {geo,material,pads} = buildItem(id,{low:true});
    assert.ok(pads.length > 0 && pads.length <= 5,id);
    if (id==='gnomes') assert.equal(pads.length,5);
    if (id==='billboard') assert.equal(pads.length,2);
    shade.begin({x:1,y:1,z:1},false);
    shade.washable({id,x,z,pads,mesh:new THREE.Mesh(geo,material)});
    shade.finish();
    const batch = scene.getObjectByName('range-shade');
    assert.equal(batch.count,id==='gnomes' ? 10 : 1+pads.length);
    assert.ok(batch.instanceMatrix.array.every(Number.isFinite));
    geo.dispose(); material.dispose();
  }
  assert.equal(scene.children.length,1);
});

test('wooded hills stay outside every venue and within the old skyline triangle budget', async () => {
  const { parkHills } = await import('../web/js/park.js');
  const { MAP } = await import('../web/js/map.js');
  for (const low of [true,false]) {
    const hills = parkHills(low);
    const { position, normal, color } = hills.attributes;
    const oldHills = (low ? 16 : 26) + 18;
    assert.ok(hills.index.count / 3 <= oldHills * 32 * 30, 'triangles ' + hills.index.count / 3);
    assert.equal(position.count, color.count);
    assert.equal(position.count, normal.count);
    for (const a of [position,normal,color]) assert.ok(a.array.every(Number.isFinite));
    for (let i=0; i<position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      assert.ok(x < MAP.FIELD.xMin || x > MAP.YARDS.xMax || z < MAP.FIELD.zMin || z > MAP.FIELD.zMax);
    }
    hills.dispose();
  }
});

test('Gary uses the fleet buffers and keeps his gestures independent of cart travel', async () => {
  const { regionalRoadster, perform } = await import('../web/js/garyfig.js');
  const v = regionalRoadster();
  assert.equal(v.wheels[0].geometry, crewChassis().wheels[0].geometry);
  assert.equal(v.dirt, undefined);
  v.to = { inspecting:true };
  for (let i=0;i<25;i++) perform(v,0.02,0,0,false);
  assert.ok(v.pad.visible && v.pencil.visible);
  assert.equal(v.act.notes,1);
  v.to.inspecting = false;
  for (let i=0;i<25;i++) perform(v,0.02,1,0,false);
  assert.ok(!v.pad.visible && v.burst.visible);
  assert.equal(v.fig.parts.face.geometry.name,'joy');
  assert.ok(v.hat.position.y > 0.1);
  perform(v,0.02,1,0,true);
  assert.ok(!v.burst.visible && v.act.bounce === 0 && v.act.flourish === 0);
  perform(v,0.02,0,0,false);
  assert.equal(v.hat.position.y,0);
  assert.deepEqual(v.g.position.toArray(),[0,0,0]);
  v.g.updateMatrixWorld(true);
  v.g.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  releasePerson(v.fig);
});

test('hitting stations follow purchased bays, upper seat order and customer ball supplies', async () => {
  const {createBayKit, numberGeometry} = await import('../web/js/baykit.js');
  const {UPPER} = await import('../web/js/customers.js');
  const {TEE_Z} = await import('../web/js/bays.js');
  const scene = new THREE.Scene(), kit = createBayKit(scene);
  const lower = scene.getObjectByName('bay-surrounds'), upper = scene.getObjectByName('upper-surrounds');
  const balls = scene.getObjectByName('practice-balls'), bag = scene.getObjectByName('golf-bags-1');
  const play = {st:'playing',left:30,look:7};
  const s = {phase:'shift',players:[{online:true}],venue:0,ct:1,nMats:6,mats:[play]};
  s.mats[10] = {...play};
  kit.update(s);
  assert.equal(lower.count,6);
  assert.equal(upper.count,0);
  assert.equal(bag.count,1);
  assert.equal(balls.count,16);
  const m = new THREE.Matrix4();
  balls.getMatrixAt(0,m);
  assert.ok(Math.abs(m.elements[14]-TEE_Z)<1e-5);
  const version = balls.instanceMatrix.version;
  kit.update(s);
  assert.equal(balls.instanceMatrix.version,version);
  kit.shot(0,1);
  play.left = 1;
  kit.update(s);
  assert.equal(balls.count,0);
  s.ct = 1.6;
  kit.update(s);
  assert.equal(balls.count,1);
  play.st = 'sulk';
  kit.update(s);
  assert.equal(bag.visible,false);
  assert.equal(balls.visible,false);
  s.venue = 2;
  s.mats[UPPER.FROM] = {...play,st:'playing'};
  s.mats[UPPER.FROM+2] = {...play,st:'playing'};
  kit.update(s);
  assert.equal(upper.count,2);
  assert.equal(bag.count,1);
  balls.getMatrixAt(0,m);
  assert.equal(m.elements[12],UPPER.X[2]);
  assert.ok(Math.abs(m.elements[14]-UPPER.Z)<1e-5);
  s.nMats = 16; s.up = {build:3};
  s.mats = Array.from({length:22},(_,i)=>({st:'playing',left:40,look:i}));
  kit.update(s);
  assert.equal(balls.count,22*16);
  assert.equal(upper.count,6);
  assert.equal(lower.count,16);
  assert.equal(scene.children.length,6);
  for (const batch of scene.children) {
    assert.ok(batch.isInstancedMesh && batch.count<=batch.instanceMatrix.count);
    assert.ok(batch.instanceMatrix.array.every(Number.isFinite));
    assert.ok(batch.geometry.index.count/3<750);
  }
  assert.equal(numberGeometry().index.count,18);
  kit.update({...s,phase:'report'});
  assert.equal(balls.count,0);
  assert.equal(bag.count,0);
});

test('a nearby customer shoulders their own bag between turns and switches to the club on the mat', async () => {
  const {createCrowd} = await import('../web/js/crowd.js');
  const {bagForLook} = await import('../web/js/baykit.js');
  const people = await import('../web/js/people.js');
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const c = createCrowd({scene,people});
  const update = st => {
    c.sync([{cust:41,st,t0:0,look:11}],0.1);
    c.update(0.04,camera);
  };
  update('arrive');
  const {bag,club} = c.root.children.find(m=>m.userData.person).userData.person.parts;
  assert.equal(bag.geometry,bagForLook(11));
  assert.ok(bag.visible && !club.visible);
  update('playing');
  assert.ok(club.visible && !bag.visible);
  update('leave');
  assert.ok(bag.visible && !club.visible);
  c.clear();
});

// Ten golfers on the mats and two on the Upper Deck, seen by a camera that looks along yaw (0: down the range).
async function lineOf(maxFull) {
  const { createCrowd } = await import('../web/js/crowd.js');
  const { UPPER } = await import('../web/js/customers.js');
  const people = await import('../web/js/people.js');
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), mats = [];
  const c = createCrowd({ scene, people, maxFull });
  for (let i = 0; i < 10; i++) mats[i] = { cust: i + 1, st: 'playing', t0: -9, look: i };
  for (const k of [2, 3]) mats[UPPER.FROM + k] = { cust: 90 + k, st: 'playing', t0: -9, look: k };
  c.sync(mats, 1);
  const body = new THREE.Group(); body.add(camera);
  const rig = (x, z) => body.position.set(x, 0, z);
  const full = () => { const l = []; c.each(f => { if (f.full) l.push(f.cust); }); return l.sort((a, b) => a - b); };
  const look = (x, y, z, yaw, secs = 1.2) => { camera.position.set(x, y, z); camera.rotation.y = yaw; for (let t = 0; t < secs; t += 0.05) c.update(0.05, camera); return full(); };
  return { c, look, full, scene, rig };
}

test('the full golfers are the ones I can see: my level, ahead of me, and steady as I move and turn', async () => {
  const { c, look, full } = await lineOf(4);
  const under = look(0, 1.65, 7, 0);
  assert.equal(under.length, 4);
  assert.ok(under.every(id => id < 90), 'nobody on the deck overhead: ' + under);
  assert.ok(look(0, 4.65, 5, 0).some(id => id >= 90), 'up on the deck, the golfers beside me');
  look(0, 1.65, 7, 0);
  assert.deepEqual(look(1.5, 1.65, 7, 0.4), look(0, 1.65, 7, -0.4), 'a step and a glance change nobody');
  // A quick turn swaps one figure a pass, never four in one frame.
  look(0, 1.65, -2, Math.PI / 2);
  let was = full(), now;
  for (let i = 0; i < 40; i++, was = now) { now = look(0, 1.65, -2, -Math.PI / 2, 0.05); assert.ok(now.filter(id => !was.includes(id)).length <= 1, `${was} > ${now}`); }
  // Between two groups of golfers, the ones I face win.
  const west = look(0, 1.65, -2, Math.PI / 2), east = look(0, 1.65, -2, -Math.PI / 2);
  assert.ok(west.filter(id => id > 6 && id < 90).length === 0 && Math.min(...east) >= 5, `${west} | ${east}`);
  c.clear();
});

test('in a headset the golfers beside me count, not the ones beside the middle of the range', async () => {
  const { c, look, rig } = await lineOf(4), flat = look(-12, 1.65, 7, 0);
  rig(-12, 7);   // the headset moves the rig; its camera only holds the head
  assert.deepEqual(look(0, 1.65, 0, 0), flat);
  c.clear();
});

// Some part of this person is painted this colour.
const wears = (person, colour) => {
  let hit = false;
  person.root.traverse(o => { const a = o.geometry?.attributes.color; for (let i = 0; a && !hit && i < a.count; i++) hit = Math.hypot(a.getX(i) - colour.r, a.getY(i) - colour.g, a.getZ(i) - colour.b) < 1e-3; });
  return hit;
};

test('a simple golfer lets go of the club and turns for a bit', async () => {
  const { c, look, scene } = await lineOf(0);
  look(0, 1.65, 7, 0, 1);
  c.setBits(() => ({ mode: 'photo', k: 0, yaw: Math.PI, lean: 0, roll: 0, hop: 0, speed: 0 }));
  look(0, 1.65, 7, 0, 1);
  const m = scene.getObjectByName('crowd-lites'), at = new THREE.Matrix4(), f = new THREE.Vector3(0, 0, -1);
  m.getMatrixAt(0, at); f.transformDirection(at);
  let yaw; c.each(q => { if (q.cust === 1) yaw = q.yaw; });
  assert.equal(m.geometry.attributes.aPose.getX(0), 0, 'hands free');
  assert.ok(f.distanceTo(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))) < 1e-6, 'facing right round, not side-on');
  c.clear();
});

test('a simple golfer holds a club only on the mat, and wears the colours of their full figure', async () => {
  const { c, look, scene } = await lineOf(0);
  look(0, 1.65, 7, 0, 1);
  const m = scene.getObjectByName('crowd-lites'), pose = m.geometry.attributes.aPose;
  assert.equal(m.count, 12);
  assert.equal(pose.getX(0), 1, 'addressing the ball');
  const shirt = new THREE.Color().fromArray(m.instanceColor.array, 3);
  const { buildPerson } = await import('../web/js/people.js');
  assert.ok(wears(buildPerson({ seed: 'c1' }), shirt), 'the shirt of customer 1');
  assert.ok(!wears(buildPerson({ seed: 'c1' }), new THREE.Color(0x123456)));
  c.onMatShot(0); look(0, 1.65, 7, 0, 0.12);
  assert.ok(pose.getY(0) > 1, 'the club goes back');
  look(0, 1.65, 7, 0, 1.2);
  assert.equal(pose.getY(0), 0, 'and comes to rest');
  c.sync([{ cust: 1, st: 'leave', t0: 2, look: 0 }], 3); look(0, 1.65, 7, 0, 1);
  assert.equal(pose.getX(0), 0, 'no club on the walk out');
  c.clear();
});

test("the finale's regulars swing on every mat whatever the server says, then go home", async () => {
  const { c, look, scene } = await lineOf(0);
  c.stage(10); c.sync([], 50); look(0, 1.65, -10, 0, 1);
  assert.equal(c.size, 10);
  const pose = scene.getObjectByName('crowd-lites').geometry.attributes.aPose, swung = new Set();
  for (let t = 0; t < 8; t += 0.05) { look(0, 1.65, -10, 0, 0.05); for (let i = 0; i < 10; i++) if (Math.abs(pose.getY(i)) > 1) swung.add(i); }
  assert.equal(swung.size, 10, 'everyone swings');
  c.stage(0); c.sync([], 60);
  assert.equal(c.size, 0);
});

const { gateGeometry, houseGeometry, deckCrown, valance, replaceShape, liveries } = await import('../web/js/venueart.js');
const { DECK_ART } = await import('../web/js/deckkit.js');

test('All seven venue fronts keep the entrance open and decorations above the deck', () => {
  assert.equal(liveries.length, 7);
  for (const id of liveries.keys()) {
    const gate = gateGeometry(id), parts = [gate, houseGeometry(id)];
    const pos = gate.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      assert.ok(pos.getY(i) >= 4 || Math.abs(pos.getX(i)) > 3, 'clear central path');
    }
    if (id >= 2) {
      const crown = deckCrown(id);
      crown.computeBoundingBox();
      assert.ok(crown.boundingBox.min.y >= DECK_ART.WALL_TOP - 0.06);
      parts.push(crown);
    }
    if (id >= 1) for (const width of [18, 47]) {
      const cloth = valance(id, width);
      cloth.computeBoundingBox();
      assert.ok(Math.abs(cloth.boundingBox.min.x + width / 2) < 0.001);
      assert.ok(Math.abs(cloth.boundingBox.max.x - width / 2) < 0.001);
      parts.push(cloth);
    }
    for (const part of parts) {
      assert.equal(part.groups.length, 0);
      assert.equal(part.attributes.color.count, part.attributes.position.count);
      assert.ok(part.index.count / 3 < 5000, 'venue ' + id + ' triangle budget');
      for (const a of Object.values(part.attributes)) assert.ok(a.array.every(Number.isFinite));
      part.dispose();
    }
  }
});

test('Changing venue releases the old geometry and keeps the mesh and material', () => {
  const mesh = new THREE.Mesh(gateGeometry(0)), material = mesh.material;
  const next = gateGeometry(1);
  let disposed = 0;
  mesh.geometry.addEventListener('dispose', () => disposed++);
  replaceShape(mesh, next);
  assert.equal(disposed, 1);
  assert.equal(mesh.geometry, next);
  assert.equal(mesh.material, material);
});

test('Venue motion shares buffers, follows promotions and pauses with Reduce Motion', async () => {
  const { venueMotion } = await import('../web/js/venueart.js');
  const gate = new THREE.Mesh(), tower = new THREE.Mesh();
  gate.position.set(-3,0,9.5);
  const motion = venueMotion(gate);
  motion.attachHouse(tower);
  const sails = gate.getObjectByName('windmill-sails');
  const ring = gate.getObjectByName('planet-ring');
  const gull = gate.getObjectByName('snack-thief');
  for (const part of [sails,ring]) {
    assert.equal(part.geometry,tower.getObjectByName(part.name).geometry);
    assert.equal(part.visible,false);
  }
  for (const part of [sails,ring,gull]) {
    assert.ok(part.geometry.index.count/3 < 1000);
    for (const a of Object.values(part.geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
  }
  motion.select(4);
  motion.tick(0.2,false);
  assert.ok(sails.visible && !ring.visible && sails.rotation.z < 0);
  assert.equal(sails.rotation.z,tower.getObjectByName(sails.name).rotation.z);
  assert.ok(gull.position.y > 1.2);
  const pose = () => [sails.rotation.z,ring.rotation.y,gull.rotation.y,gull.position.y];
  const frozen = pose();
  motion.tick(1,true);
  assert.deepEqual(pose(),frozen);
  motion.select(5);
  motion.tick(1,false);
  assert.ok(!sails.visible && ring.visible && ring.rotation.y > 0);
  assert.equal(gull.position.y,1.2);
  motion.select(0);
  assert.ok(!sails.visible && !ring.visible);
});
