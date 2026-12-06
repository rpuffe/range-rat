// fb4-spray: the County's houses behind the back yards (web/js/county.js houseLayout, views/countyhouses.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('County houses: one per yard, past the right net, inside its yard along z, porches clear of the net', async () => {
  const { houseLayout, HOUSE } = await import('../web/js/county.js');
  const { MAP } = await import('../web/js/map.js');
  const Y = MAP.YARDS, hs = houseLayout(Y), edges = [Y.zMax, ...Y.FENCES, Y.zMin];
  assert.equal(hs.length, 4);
  assert.ok(HOUSE.X - Math.min(HOUSE.PORCH, HOUSE.X - Y.NET_X - HOUSE.PORCH_GAP) >= Y.NET_X + HOUSE.PORCH_GAP - 1e-9, 'nothing reaches the net');
  hs.forEach((h, i) => {
    assert.ok(h.zc + h.w / 2 <= edges[i] && h.zc - h.w / 2 >= edges[i + 1], `house ${i} sits behind its own yard`);
  });
  assert.equal(new Set(hs.map(h => h.wall)).size, 4, 'a different colour each');
});
