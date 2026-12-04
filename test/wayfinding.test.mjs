// Map review (design/map-review.md R2, R3): the crossing markers and MOW-E's shed (web/js/wayfinding.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAP, surfaceAt, onBridge, cartBlocked, creekProject } from '../web/js/map.js';
import { crossingMarkers, MARKER, MOWER_SHED_BOX, caveMarkers } from '../web/js/wayfinding.js';
import { CAVE, inCave } from '../web/js/cave.js';
import { BOSS } from '../web/js/mowe.js';
import { WING_X } from '../web/js/bays.js';

const CLUB = { venue: 1 };

test('R2: four gateposts at each cart bridge, two posts at each foot crossing', () => {
  const ms = crossingMarkers();
  for (const b of MAP.BRIDGES) assert.equal(ms.filter(m => m.id === b.id).length, b.cart ? 4 : 2, b.id);
  assert.ok(ms.every(m => m.h === (m.kind === 'cart' ? MARKER.CART.H : MARKER.FOOT.H)));
});

test('R2: every marker stands on dry ground, off the deck, inside the field, beside its own crossing', () => {
  for (const m of crossingMarkers()) {
    const at = `${m.id} (${m.x.toFixed(1)}, ${m.z.toFixed(1)})`;
    for (const v of [0, 1, 5]) assert.equal(surfaceAt(m.x, m.z, { venue: v }), 'fairway', `${at}: dry`);
    assert.equal(onBridge(m.x, m.z, 0.3), null, `${at}: off the deck`);
    assert.ok(creekProject(m.x, m.z).d > MAP.CREEK.HW, `${at}: out of the channel`);
    assert.ok(m.x > MAP.FIELD.xMin && m.x < MAP.FIELD.xMax && m.z > MAP.FIELD.zMin && m.z < MAP.FIELD.zMax, `${at}: in the field`);
    const b = MAP.BRIDGES.find(q => q.id === m.id);
    assert.ok(Math.hypot(m.x - b.x, m.z - b.z) < b.len / 2 + b.w / 2 + 2.5, `${at}: by its crossing`);
  }
});

test('R2: a cart driving straight over a cart bridge, down its middle 2.5 m, never touches a gatepost', () => {
  const ms = crossingMarkers().filter(m => m.kind === 'cart');
  for (const b of MAP.BRIDGES.filter(q => q.cart)) {
    for (let a = -12; a <= 12; a += 0.25) for (const off of [-1.25, 0, 1.25]) {
      const x = b.x + -b.uz * a + b.ux * off, z = b.z + b.ux * a + b.uz * off;
      for (const m of ms) assert.ok(Math.hypot(x - m.x, z - m.z) > 0.7 + 0.1, `${b.id} a=${a} off=${off}`);
    }
  }
});

test('R3: MOW-E starts inside its shed, and the door mower.js rattles is in the shed\'s open east wall', () => {
  const S = MOWER_SHED_BOX;
  assert.deepEqual(BOSS.SHED, MAP.MOWER_SHED);
  assert.ok(BOSS.SHED.x > S.x0 && BOSS.SHED.x < S.x1 && BOSS.SHED.z > S.z0 && BOSS.SHED.z < S.z1, 'the start is inside');
  assert.ok(Math.abs(S.DOOR.x - (BOSS.SHED.x + 2.2)) < 1e-9 && S.x1 < S.DOOR.x, 'the door sits on the east face');
  assert.ok(S.z1 - S.z0 > S.DOOR.W + 1, 'the door fits in the wall');
});

test('R3: the shed stands clear of the field edge, the wing bays and the Lift, and changes no cart rule', () => {
  const S = MOWER_SHED_BOX;
  assert.ok(S.x0 - 0.4 > MAP.FIELD.xMin, 'inside the left net');
  assert.ok(Math.min(...WING_X) - 0.8 - S.x1 > 4, 'clear of the last wing bay');
  assert.ok(MAP.LIFT.x - MAP.LIFT.r - S.x1 > 4, 'clear of the Lift');
  assert.ok(S.z1 < MAP.FIELD.zMax, 'inside the yard');
  // The shed is scenery: cartBlocked is unchanged around it (the seam goldens pin cartBlocked at venues 0-1).
  for (let x = S.x0; x <= S.x1; x += 0.5) for (let z = S.z0; z <= S.z1; z += 0.5) assert.equal(cartBlocked(x, z, CLUB), false);
});

test('R4: the Stadium jumbotron\'s frame stands clear of the repair shed (and its eave)', async () => {
  const { JUMBO, SIGN_BY_ID } = await import('../web/js/signs.js');
  const { GARAGE } = await import('../web/js/garagerules.js');
  const S = GARAGE.SHED, EAVE = 0.7, BACK = 0.1;   // the eave is on the open front (-z); a hair of trim at the back
  const shed = { x0: S.x - S.w / 2, x1: S.x + S.w / 2, z0: S.z - S.d / 2 - EAVE, z1: S.z + S.d / 2 + BACK };
  for (const dx of [-JUMBO.LEG, 0, JUMBO.LEG]) {
    const x = JUMBO.x + dx, inX = x + 0.2 > shed.x0 && x - 0.2 < shed.x1;
    assert.ok(!inX || JUMBO.z - JUMBO.D / 2 > shed.z1, `leg at x ${x} clears the shed`);
  }
  assert.equal(SIGN_BY_ID.jumbo.pos.z, JUMBO.z - 0.31, 'the screen moves with the frame');
});

test('R11: two posts flank the grotto mouth on dry bank, clear of the tunnel, the creek and the dock', () => {
  const ms = caveMarkers(), P = MAP.POND;
  assert.equal(ms.length, 2);
  for (const m of ms) {
    const at = `(${m.x.toFixed(1)}, ${m.z.toFixed(1)})`;
    for (const v of [1, 5]) assert.equal(surfaceAt(m.x, m.z, { venue: v }), 'fairway', `${at}: dry bank`);
    assert.ok(Math.hypot(m.x - P.x, m.z - P.z) > P.r, `${at}: out of the water`);
    assert.ok(!inCave(m.x, m.z), `${at}: not over the tunnel`);
    assert.ok(creekProject(m.x, m.z).d > MAP.CREEK.HW, `${at}: out of the creek`);
    assert.ok(m.x > MAP.FIELD.xMin && m.x < MAP.FIELD.xMax && m.z > MAP.FIELD.zMin && m.z < MAP.FIELD.zMax, `${at}: in the field`);
    assert.ok(m.x > CAVE.TUNNEL.x0 - 1 && Math.abs(m.z - CAVE.TUNNEL.z) < CAVE.TUNNEL.hw + 1.5, `${at}: beside the mouth`);
  }
  assert.ok(ms[0].z < CAVE.TUNNEL.z - CAVE.TUNNEL.hw && ms[1].z > CAVE.TUNNEL.z + CAVE.TUNNEL.hw, 'one each side of the mouth');
});
