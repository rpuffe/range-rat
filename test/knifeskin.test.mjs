// fb4-skin: the karambit's photo skin (web/js/knifeskin.js). The pictures are shipped small (the Xbox), credited, and
// the blade still reads as the Fade: violet at the hilt, cyan at the tip, laid over the photo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { register } from 'node:module';

const lib = f => new URL('../web/lib/' + f, import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(lib('three.module.min.js'))}, shortCircuit: true } : next(s, c); }`));
const { SKIN, skinGeometry, skinMaterials, skinnedKarambit, skinnedStdKnife, stdGeometry, fadeAt } = await import('../web/js/knifeskin.js');
const { KARAMBIT } = await import('../web/js/karambit.js');

const file = url => new URL(`../web${url}`, import.meta.url);
// A baseline JPEG's size, from its SOF0 / SOF2 marker.
function jpegSize(buf) {
  for (let i = 2; i < buf.length - 9;) {
    if (buf[i] !== 0xff) { i++; continue; }
    const m = buf[i + 1];
    if (m === 0xc0 || m === 0xc2) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

test('the two photo textures are JPEGs, at most 1024 px, about 200 KB together', () => {
  let total = 0;
  for (const url of [SKIN.BLADE, SKIN.GRIP]) {
    const buf = readFileSync(file(url)), size = jpegSize(buf);
    assert.ok(size, `${url} is a JPEG`);
    assert.ok(size.w <= 1024 && size.h <= 1024, `${url} is ${size.w}x${size.h}`);
    total += statSync(file(url)).size;
  }
  assert.ok(total <= 200 * 1024, `${total} bytes`);
});

test('the textures are credited in CREDITS.md (so the join line names their author)', () => {
  const md = readFileSync(new URL('../web/assets/models/CREDITS.md', import.meta.url), 'utf8');
  for (const url of [SKIN.BLADE, SKIN.GRIP]) assert.ok(md.includes(url.split('/').pop()), url);
  assert.match(md, /by \*\*Rob Tuytel\*\*/);
});

test('the blade carries the Fade (violet hilt, cyan tip) and photo UVs; the grip and ring are one mesh', () => {
  const { blade, handle } = skinGeometry();
  const p = blade.attributes.position, col = blade.attributes.color, uv = blade.attributes.uv;
  assert.ok(col && uv && handle.attributes.uv, 'colours and UVs');
  let hilt = 0, tip = 0, dh = Infinity, dt = Infinity;
  for (let i = 0; i < p.count; i++) {
    const a = Math.hypot(p.getX(i) - KARAMBIT.GUARD.x, p.getY(i) - KARAMBIT.GUARD.y), b = Math.hypot(p.getX(i) - KARAMBIT.TIP.x, p.getY(i) - KARAMBIT.TIP.y);
    if (a < dh) { dh = a; hilt = i; }
    if (b < dt) { dt = b; tip = i; }
  }
  assert.ok(col.getZ(hilt) > col.getY(hilt), 'violet at the hilt');
  assert.ok(col.getZ(tip) > 0.5 && col.getY(tip) > 0.5 && col.getX(tip) < 0.2, 'cyan at the tip');
  assert.equal(fadeAt(1).getHexString(), '2de2e6');
  // the photo is laid across the blade's face, not stretched to a strip: its UVs span both directions
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < uv.count; i++) { u0 = Math.min(u0, uv.getX(i)); u1 = Math.max(u1, uv.getX(i)); v0 = Math.min(v0, uv.getY(i)); v1 = Math.max(v1, uv.getY(i)); }
  assert.ok(u1 - u0 > 0.5 && v1 - v0 > 0.5, `uv ${u0}..${u1}, ${v0}..${v1}`);
});

test('every karambit shares one set of geometries and materials', () => {
  const a = skinnedKarambit(), b = skinnedKarambit(), m = skinMaterials();
  assert.equal(a.children.length, 2);
  for (let i = 0; i < 2; i++) { assert.equal(a.children[i].geometry, b.children[i].geometry); assert.equal(a.children[i].material, b.children[i].material); }
  assert.equal(a.children[0].material, m.blade); assert.equal(a.children[1].material, m.handle);
});

// fb4-knife2: the standard knife (stdknife.js) in the same skin.
test('knife2: the standard knife is small and wears the karambit\'s two materials (no new texture, two draw calls)', () => {
  const s = skinnedStdKnife(), k = skinnedKarambit(), m = skinMaterials();
  assert.equal(s.children.length, 2, 'two meshes');
  assert.equal(s.children[0].material, m.blade); assert.equal(s.children[1].material, m.handle);
  assert.equal(s.children[0].material, k.children[0].material, 'shared with the karambit');
  assert.equal(skinnedStdKnife().children[0].geometry, s.children[0].geometry, 'one geometry for every copy');
  const tris = Object.values(stdGeometry()).reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
  assert.ok(tris < 300, `${tris} triangles`);
  assert.ok(stdGeometry().blade.attributes.color, 'steel vertex colours (the blade material is vertex-coloured)');
  assert.deepEqual(Object.keys(SKIN).filter(k => typeof SKIN[k] === 'string'), ['BLADE', 'GRIP'], 'still just the two pictures');
});
