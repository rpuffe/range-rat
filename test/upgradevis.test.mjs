// fb3-vis (design/fb3-vis.md): every shop upgrade shows on the range, or says why not; the purchase reveal's rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOP } from '../web/js/sim.js';
import { VIS, visRows, revealFor, createRevealQueue, REVEAL, NOZZLE, SPOTS } from '../web/js/upgradevis.js';
import { wordCount } from '../web/js/say.js';
import { BOOTS, SHOE_HEX, bootHex } from '../web/js/washrules.js';
import { MAP } from '../web/js/map.js';

test('every shop row, every tier: a look on the range or an explicit reason', () => {
  const rows = visRows(SHOP);
  const missing = rows.filter(r => !r.look && !r.why).map(r => `${r.id}:${r.tier}`);
  assert.deepEqual(missing, [], 'add the tier to upgradevis.js VIS');
  for (const id of Object.keys(VIS)) assert.ok(SHOP.some(i => i.id === id), `VIS has ${id}, the shop does not`);
  for (const r of rows) {
    assert.ok(['map', 'crew', 'actor', 'none'].includes(r.kind), `${r.id}: kind`);
    if (r.look) assert.equal(typeof r.had, 'boolean', `${r.id}:${r.tier}: had`);
  }
  // A row with an on-range object for every tier: the 'map' kind never hides behind a reason unless it says one.
  for (const r of rows) if (r.kind === 'none') assert.ok(r.why, `${r.id}: none needs a reason`);
});

test('the owner\'s example: the gutters have a visible build, and it was missing before this lane', () => {
  const g = VIS.gutters.tiers[1];
  assert.equal(g.had, false);
  assert.match(g.look, /pipes/);
  assert.deepEqual(revealFor('gutters', 1, { venue: 2 }).at, { x: MAP.BOWLS[1].x, y: 2, z: MAP.BOWLS[1].z });
  assert.equal(revealFor('gutters', 1, { venue: 1 }), null, 'no greens at the Club: nothing to point at');
});

test('reveal lines are short, and a tier with its own just-bought tip keeps the beacon but drops the line', () => {
  for (const [id, v] of Object.entries(VIS)) v.tiers.forEach((s, t) => {
    if (s?.line) assert.ok(wordCount(s.line) <= REVEAL.WORDS, `${id}:${t}: "${s.line}"`);
    if (s?.line) assert.ok(s.at, `${id}:${t}: a line needs a spot`);
  });
  const w = { venue: 5, endless: true, nMats: 12, pondOpen: true };
  assert.equal(revealFor('washer', 1, w).line, null);           // the crank tip says it
  assert.equal(revealFor('washer', 3, w).line, 'Meet Brent, the industrial ball wash.');
  assert.equal(revealFor('pond', 1, w).line, null);              // the tube tip says it
  assert.ok(revealFor('pond', 2, w).line);
  assert.equal(revealFor('pond', 2, { ...w, pondOpen: false }), null);
  assert.equal(revealFor('shoes', 1, w), null, 'crew looks have no beacon');
  assert.equal(revealFor('poach', 1, w), null);
  assert.ok(revealFor('tether', 1, w));
  assert.equal(revealFor('tether', 1, { venue: 3 }), null);
});

test('every added map look has a reveal spot (the things nobody could find)', () => {
  for (const r of visRows(SHOP)) {
    if (r.kind !== 'map' || r.had !== false) continue;
    const s = VIS[r.id].tiers[r.tier];
    assert.ok(s.at, `${r.id}:${r.tier}`);
    assert.ok(s.at({ venue: 5, endless: true, nMats: 10, pondOpen: true }), `${r.id}:${r.tier}: spot at endless`);
  }
});

// fb4-qa (cross-lane: the arrival flyover x the purchase reveal): an overnight buy's beacon fired 6 s into a reveal
// morning while the cards and the flyover held the screen (the clock was held, the reveal's wall timer was not), so it
// lit and went out unseen. While held (a story card up, the reveal or flyover camera) the queue stands still.
test('the reveal queue waits out a held screen: the beacon comes REVEAL.START s after the briefing', () => {
  const q = createRevealQueue();
  q.push('ads', 1, 'report');
  for (let i = 0; i < 600; i++) assert.equal(q.step(0.05, 'shift', true), null, 'nothing while the briefing holds the screen');
  let k = 0, e = null; while (!e && k < 400) { e = q.step(0.05, 'shift', false); k++; }
  assert.equal(e?.id, 'ads');
  assert.ok(Math.abs(k * 0.05 - REVEAL.START) < 0.11, `${(k * 0.05).toFixed(2)} s after it let go`);
  // a hold mid-wait pauses the wait, it does not restart or skip it
  const m = createRevealQueue(); m.push('pond', 1, 'report');
  for (let i = 0; i < 40; i++) m.step(0.05, 'shift');            // 2 s in
  for (let i = 0; i < 200; i++) assert.equal(m.step(0.05, 'shift', true), null);
  let j = 0, f = null; while (!f && j < 400) { f = m.step(0.05, 'shift'); j++; }
  assert.ok(Math.abs(j * 0.05 - (REVEAL.START - 2)) < 0.11, 'the rest of the wait');
});

test('the reveal queue: waits into the shift, one at a time, newest tier wins, capped', () => {
  const q = createRevealQueue();
  q.push('ads', 1, 'report'); q.push('ads', 2, 'report'); q.push('pond', 1, 'report');
  assert.equal(q.size, 2, 'two tiers of one row collapse');
  assert.equal(q.step(1, 'report'), null, 'never outside a shift');
  let t = 0, got = [];
  for (let i = 0; i < 400; i++) { const e = q.step(0.05, 'shift'); t += 0.05; if (e) got.push([e.id, e.level, Math.round(t * 10) / 10]); }
  assert.deepEqual(got.map(g => [g[0], g[1]]), [['ads', 2], ['pond', 1]]);
  assert.ok(got[0][2] >= REVEAL.START, 'after the morning memo');
  assert.ok(got[1][2] - got[0][2] >= REVEAL.SECS + REVEAL.GAP - 0.1, 'one beacon at a time');
  // A mid-shift buy shows a few seconds later.
  q.push('electric', 1, 'shift');
  let e = null, k = 0; while (!e && k < 200) { e = q.step(0.05, 'shift'); k++; }
  assert.equal(e?.id, 'electric'); assert.ok(k * 0.05 >= REVEAL.AFTER_BUY - 0.05);
  const big = createRevealQueue();
  for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) big.push(id, 1, 'report');
  assert.equal(big.size, REVEAL.MAX);
});

test('crew looks: the shoes colour the boots, the wand nozzle changes per tier', () => {
  const tiers = SHOP.find(i => i.id === 'shoes').tiers.length;
  assert.equal(SHOE_HEX.length, tiers);
  assert.equal(new Set(SHOE_HEX).size, tiers, 'every shoe tier its own colour');
  assert.equal(bootHex(0), BOOTS.CLEAN_HEX, 'loafers: the yellow wellies as before');
  assert.equal(bootHex(0, 2), SHOE_HEX[2]);
  assert.equal(bootHex(3, 2), BOOTS.MUD_HEX, 'mud still browns them');
  assert.equal(NOZZLE.length, SHOP.find(i => i.id === 'wand').tiers.length);
  assert.equal(new Set(NOZZLE.map(n => n.c)).size, NOZZLE.length);
});

test('the new props stand on the map, clear of the kitchen hut and the repair shed', () => {
  const hut = { x0: 40.5, x1: 43.5, z0: 7.05, z1: 9.45 };
  for (const p of [SPOTS.PEELER, SPOTS.CONVEYOR]) assert.ok(p.x - 0.5 > hut.x1, 'east of the hut');
  for (const c of SPOTS.CHARGERS) assert.ok(c.z < 11.4, 'in front of the shed');
  assert.ok(Math.hypot(SPOTS.GUTTER_SIGN.x - MAP.BOWLS[0].x, SPOTS.GUTTER_SIGN.z - MAP.BOWLS[0].z) > MAP.BOWLS[0].r, 'off the green');
});

test('shop text matches what the range shows (fb3-vis truthfulness)', () => {
  const d = (id, t) => SHOP.find(i => i.id === id).tiers[t].desc;
  assert.doesNotMatch(d('service', 1), /mechanic/i, 'there is no mechanic');
  assert.match(d('service', 1), /plaque/);
  assert.match(d('gutters', 1), /pipes link the three greens/);
  assert.match(d('gutters', 1), /Stadium/, 'from the Stadium they drain on their own (tiered.js guttersDrain)');
  assert.match(d('amen', 1), /roof/);
  assert.match(d('pond', 1), /red FHI box on the dock/);
});
