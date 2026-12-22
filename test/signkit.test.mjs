// The sign frames (web/js/signkit.js): the words fit their boards, nothing stands in front of them, and the budgets hold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
const THREE = await import('three');
const { cabinetParts, buildCabinet, standParts, twoFaces, paintLines, paintPond, paintGutters, CABINET, FACE_Z, MARGIN } = await import('../web/js/signkit.js');
const { mergeParts } = await import('../web/js/boxmerge.js');
const { MAP } = await import('../web/js/map.js');
const { BANK, SILO } = await import('../web/js/sim.js');
const { FILL_POINT } = await import('../web/js/layout.js');
const { BOARD_YAW } = await import('../web/js/signs.js');

const tris = g => g.index.count / 3;
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const BOARD = { w: 6, h: 3, bottom: 3.5 };
const STANDS = [{ w: 3.6, h: 1.8, y: 2.1 }, { w: 3.2, h: 1.0, y: 2.6 }, { w: 1.2, h: 0.6, y: 1.3 }, { w: 3.2, h: 0.8, y: 1.7 }];

// A 2D context that keeps what was written. em: the width of a letter as a share of its size (0.8 is wider than any
// system font's bold capitals, so a board that passes here has room to spare).
function ctx(em = 0.8) {
  const put = [], px = () => Number(/(\d+)px/.exec(g.font)[1]);
  const g = { put, font: '', measureText: t => ({ width: t.length * px() * em }), fillText(t, x, y) { const w = t.length * px() * em; put.push({ t, px: px(), x0: x - w / 2, x1: x + w / 2, y0: y - px() * 0.4, y1: y + px() * 0.4 }); } };
  for (const k of ['fillRect', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'arc', 'fill']) g[k] = () => {};
  return g;
}
function fits(put, w, y0, y1) {
  for (const p of put) {
    assert.ok(p.x0 >= w * MARGIN - 1e-6 && p.x1 <= w * (1 - MARGIN) + 1e-6, `${p.t}: ${p.x0.toFixed(0)}..${p.x1.toFixed(0)} of ${w}`);
    assert.ok(p.y0 >= y0 && p.y1 <= y1, `${p.t}: up and down`);
  }
  const s = [...put].sort((a, b) => a.y0 - b.y0);
  for (let i = 1; i < s.length; i++) assert.ok(s[i].y0 >= s[i - 1].y1, `${s[i - 1].t} runs into ${s[i].t}`);
}

test('the pond sign keeps its joke, and every word is on the board', () => {
  const [a, b] = MAP.SIGN.text.split(' · '), g = ctx();
  paintPond(g, a, b);
  assert.deepEqual(g.put.map(p => p.t), ['POND', 'CLOSED FOR SYNERGY', 'FHI GROUNDS  ·  THANK YOU FOR YOUR SYNERGY']);
  fits(g.put, 512, 0, 256);
});
test('LINKED GUTTERS fits at both atlas sizes; a long line shrinks and a short one keeps its size', () => {
  for (const row of [32, 64]) { const g = ctx(); paintGutters(g, 0, row * 8, row * 2); fits(g.put, row * 8, 0, row * 2); }
  const g = ctx(); paintLines(g, 512, [['FOR SALE', 80, 40, '#fff'], ['A VERY LONG LINE THAT CANNOT FIT AT THIS SIZE', 160, 60, '#fff']]);
  assert.equal(g.put[0].px, 40); assert.ok(g.put[1].px < 60); fits(g.put, 512, 0, 256);
});

test('nothing stands in front of a sign, on either side', () => {
  for (const o of STANDS) for (const low of [false, true]) {
    const g = mergeParts(standParts({ ...o, low })), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < o.w / 2 && Math.abs(P.getY(i) - o.y) < o.h / 2) assert.ok(Math.abs(P.getZ(i)) < FACE_Z, 'behind the face');
    g.computeBoundingBox(); assert.ok(Math.abs(g.boundingBox.min.y) < 1e-6, 'the posts reach the grass');
  }
});
test('a standing sign has a face each way, and neither is mirrored', () => {
  const g = twoFaces(2, 1), P = g.attributes.position, U = g.attributes.uv, N = g.attributes.normal;
  assert.equal(tris(g), 2 * 2);
  assert.deepEqual([...new Set([...N.array].filter((_, i) => i % 3 === 2).map(Math.sign))].sort(), [-1, 1], 'one looks each way');
  for (let i = 0; i < P.count; i++) {
    const s = Math.sign(N.getZ(i));
    assert.equal(Math.sign(P.getZ(i)), s, 'on its own side');
    assert.ok(Math.abs(U.getX(i) - (s * P.getX(i) / 2 + 0.5)) < 1e-6, 'left to right as seen from its own side');
  }
});

test('the Ball Value cabinet leaves the whole face open, and its posts are out of the way', () => {
  for (const low of [false, true]) {
    const g = mergeParts(cabinetParts({ ...BOARD, low })), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const inside = Math.abs(P.getX(i)) < BOARD.w / 2 - 1e-4 && P.getY(i) > BOARD.bottom + 1e-4 && P.getY(i) < BOARD.bottom + BOARD.h - 1e-4;
      assert.ok(!inside, `a corner over the face at ${P.getX(i)}, ${P.getY(i)}`);
    }
  }
  for (const s of [-1, 1]) {   // each post on the ground, turned with the board (board.js, main.js)
    const x = BANK.x + s * CABINET.POST_X * Math.cos(BOARD_YAW), z = BANK.z + 1.2 - s * CABINET.POST_X * Math.sin(BOARD_YAW);
    assert.ok(Math.hypot(x - SILO.x, z - SILO.z) > SILO.R + 0.3, 'clear of the silo');
    assert.ok(Math.hypot(x - FILL_POINT.x, z - FILL_POINT.z) > 0.95, 'clear of the ring where a Rat fills the baskets');
  }
  assert.match(read('../web/js/board.js'), /BW = 6, BH = 3, BOTTOM = 3\.5/, 'the face is the size it was');
});
test("the crew's colour paints the cabinet only, and null puts it back", () => {
  const c = buildCabinet(BOARD), col = c.mesh.geometry.attributes.color, was = [...col.array], hex = new THREE.Color(0xff0000);
  c.frameColor(0xff0000);
  let red = 0; for (let i = 0; i < col.count; i++) if (col.getX(i) === hex.r && col.getY(i) === 0 && col.getZ(i) === 0) red++;
  assert.ok(red > 0 && red < col.count, 'some of it');
  c.frameColor(null);
  assert.deepEqual([...col.array], was);
});

test('budgets: one mesh a frame, and a cheaper one for Low and Xbox Auto', () => {
  const hi = tris(mergeParts(cabinetParts(BOARD))), lo = tris(mergeParts(cabinetParts({ ...BOARD, low: true })));
  assert.ok(hi <= 1300 && lo <= 640 && lo < hi, `cabinet ${hi} / ${lo}`);
  for (const o of STANDS) {
    const a = tris(mergeParts(standParts(o))), b = tris(mergeParts(standParts({ ...o, low: true })));
    assert.ok(a <= 420 && b <= 220 && b < a, `stand ${a} / ${b}`);
  }
});
