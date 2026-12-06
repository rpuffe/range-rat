// The models pilot (design/models-pilot.md): MOW-E's .glb over its procedural build. The asset holds its budget, a
// failed or missing model keeps the primitives, the fit lands on MOW-E's footprint, and the credit ships.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { MODEL_FILES, glbStats, fitBox, fitTo, robotTint, swapIn, loadModel, _resetModelCache } from '../web/js/models.js';
import { parseCredits, creditsLine } from '../web/js/credits.js';

const file = u => new URL('../web' + u, import.meta.url);

test('every hero model is a real glb inside its triangle and byte budget (≤ 10k tris, one texture at most)', () => {
  for (const [name, m] of Object.entries(MODEL_FILES)) {
    assert.ok(existsSync(file(m.url)), `${name}: ${m.url} is in the image`);
    const st = glbStats(readFileSync(file(m.url)));
    assert.ok(st.tris > 0 && st.tris <= m.maxTris, `${name}: ${st.tris} triangles (≤ ${m.maxTris})`);
    assert.ok(st.bytes <= m.maxBytes, `${name}: ${st.bytes} bytes (≤ ${m.maxBytes})`);
    assert.ok(st.images <= 1, `${name}: ${st.images} textures (≤ 1)`);
  }
  assert.equal(glbStats(readFileSync(file(MODEL_FILES.mowe.url))).tris, 7052);   // Quaternius' Round Rover
});

test('glbStats refuses what is not a glb', () => {
  assert.throws(() => glbStats(new TextEncoder().encode('<html>not found</html>')), /not a glb/);
  assert.throws(() => glbStats(new Uint8Array(4)), /not a glb/);
});

test('fallback: a model that fails to load resolves null (never throws) and the procedural shell stays', async () => {
  _resetModelCache();
  const failing = [
    () => Promise.reject(new Error('no loader')),                                                     // the loader module is missing
    async () => ({ GLTFLoader: class { loadAsync() { return Promise.reject(new Error('404')); } } }),  // the file is missing
    async () => ({ GLTFLoader: class { loadAsync() { return Promise.resolve({}); } } }),               // it parsed to nothing
  ];
  const warn = console.warn; console.warn = () => {};
  try {
    for (const [i, importLoader] of failing.entries()) {
      const m = await loadModel(`/assets/models/missing-${i}.glb`, { importLoader });
      assert.equal(m, null);
      const shell = [{ visible: true }, { visible: true }], kids = [];
      assert.equal(swapIn({ parent: { add: o => kids.push(o) }, shell, model: m }), false);
      assert.ok(shell.every(o => o.visible) && kids.length === 0, 'no model: the primitives draw exactly as before');
    }
  } finally { console.warn = warn; }
});

test('a loaded model swaps in once: the shell hides, the model joins the body, and the load is shared', async () => {
  _resetModelCache();
  let loads = 0; const scene = { name: 'glb' };
  const importLoader = async () => ({ GLTFLoader: class { loadAsync() { loads++; return Promise.resolve({ scene }); } } });
  const [a, b] = await Promise.all([loadModel('/x.glb', { importLoader }), loadModel('/x.glb', { importLoader })]);
  assert.equal(a, scene); assert.equal(b, scene); assert.equal(loads, 1);
  const shell = [{ visible: true }, { visible: true }], kids = [];
  assert.equal(swapIn({ parent: { add: o => kids.push(o) }, shell, model: a }), true);
  assert.ok(shell.every(o => !o.visible)); assert.deepEqual(kids, [scene]);
});

test('fitBox: MOW-E\'s 2.8 m width, wheels on the grass, centred, turned to face -z', () => {
  const box = { min: { x: 5.7255, y: -0.1495, z: -1.8453 }, max: { x: 11.5138, y: 5.0186, z: 1.8453 } };   // the Round Rover, as loaded
  const f = fitBox(box, { width: 2.8, turn: true });
  assert.ok(Math.abs(f.scale * (11.5138 - 5.7255) - 2.8) < 1e-9);
  assert.equal(f.rotY, Math.PI);
  assert.ok(Math.abs(f.y - 0.1495 * f.scale) < 1e-9, 'its wheels on the grass');
  assert.ok(Math.abs(f.x - (5.7255 + 11.5138) / 2 * f.scale) < 1e-9 && Math.abs(f.z) < 1e-9, 'turned PI: its centre lands on the origin');
  assert.ok(f.scale * (5.0186 + 0.1495) < 2.6, 'no taller than the old flag mast');
  const off = fitBox({ min: { x: 0, y: -2, z: 0 }, max: { x: 2, y: 2, z: 4 } }, { length: 2, cx: 1, cz: 1 });
  assert.deepEqual(off, { scale: 0.5, rotY: 0, x: 0.5, y: 1, z: 0 });
});

test('robotTint: mid greys lift toward the Club white; the visor black, the tyres and colours keep', () => {
  const [r, g, b] = robotTint(128, 128, 128);
  assert.ok(r > 190 && g > 190 && b > 185 && r >= g && g >= b, `grey → off-white (${r}, ${g}, ${b})`);
  for (const c of [[20, 20, 20], [50, 52, 55], [200, 40, 30], [60, 140, 60], [255, 170, 30]]) assert.deepEqual(robotTint(...c), c);
  assert.deepEqual(robotTint(244, 241, 234), [244, 241, 234], 'the white is a fixed point');
});

test('the server types .glb and its CSP lets the loader decode the embedded texture (blob:)', () => {
  const src = readFileSync(new URL('../server/server.mjs', import.meta.url), 'utf8');
  assert.match(src, /'\.glb': 'model\/gltf-binary'/);
  assert.match(src, /img-src 'self' data: blob:/);
  assert.match(src, /connect-src 'self' blob:/);
});

test('the credit ships: in the game (Settings, the join screen) and beside the file, with its CC0 licence', () => {
  const credits = readFileSync(file('/assets/models/CREDITS.md'), 'utf8');
  assert.match(creditsLine(parseCredits(credits)), /Quaternius/); assert.match(creditsLine(parseCredits(credits)), /CC0/);   // fb4-bugfix: authors and licences only, no titles
  assert.match(credits, /poly\.pizza\/m\/ejdkcNgMpr/); assert.match(credits, /publicdomain\/zero\/1\.0/);
});

test('the vendored GLTFLoader is r170 (the pinned three) and imports its utils from beside it', () => {
  const lib = readFileSync(file('/lib/three.module.min.js'), 'utf8').slice(0, 400);
  assert.match(lib, /const t="170"/);
  const gl = readFileSync(file('/lib/GLTFLoader.js'), 'utf8');
  assert.match(gl.slice(0, 300), /three@0\.170\.0/);
  assert.match(gl, /from '\.\/BufferGeometryUtils\.js'/);
  assert.ok(existsSync(file('/lib/BufferGeometryUtils.js')));
});

// Asset 1: the carts (cart.glb over main.js buildCart, by web/js/cartmodel.js).
test('every hero model is credited, beside the file and in the game', () => {
  const credits = readFileSync(file('/assets/models/CREDITS.md'), 'utf8');
  for (const m of Object.values(MODEL_FILES)) assert.match(credits, new RegExp('## ' + m.url.split('/').pop().replace('.', '\.')), `${m.url} has a CREDITS.md section`);
  assert.match(credits, /poly\.pizza\/m\/cHsYy--qKC0/); assert.match(credits, /Eric Wilson/);
  const line = creditsLine(parseCredits(credits));   // fb4-bugfix: the in-game line, authors and licences only (no model titles)
  assert.match(line, /Eric Wilson/); assert.match(line, /CC BY 3\.0/);
  assert.equal(glbStats(readFileSync(file(MODEL_FILES.cart.url))).tris, 1750);
});

test('fitTo: the cart lands on the old body\'s footprint (1.4 × 2.45 m, 1.9 m tall), on the ground, centred', () => {
  const box = { min: { x: -0.83, y: -0.86, z: -1.02 }, max: { x: 0.78, y: 1.04, z: 1.44 } };   // the golf cart, turned to face -z
  const f = fitTo(box, { x: 1.4, z: 2.45, y: 1.9 });
  assert.ok(Math.abs(f.sx * 1.61 - 1.4) < 1e-9 && Math.abs(f.sz * 2.46 - 2.45) < 1e-9 && Math.abs(f.sy * 1.9 - 1.9) < 1e-9);
  assert.ok(Math.abs(f.y - 0.86 * f.sy) < 1e-9, 'its wheels on the ground');
  assert.ok(Math.abs(f.x + (-0.83 + 0.78) / 2 * f.sx) < 1e-9 && Math.abs(f.z + (-1.02 + 1.44) / 2 * f.sz) < 1e-9, 'centred on the cart origin');
  const u = fitTo({ min: { x: 0, y: 0, z: 0 }, max: { x: 2, y: 1, z: 4 } }, { x: 1, z: 1 });
  assert.equal(u.sy, (0.5 + 0.25) / 2, 'no y: the mean of the other two');
});

test('the carts fall back cleanly: dressed only once the model has loaded, the primitives otherwise', () => {
  const src = readFileSync(new URL('../web/js/cartmodel.js', import.meta.url), 'utf8');
  assert.match(src, /if \(!scene\) return;/, 'a failed load dresses nothing');
  assert.match(src, /if \(!swapIn\(/, 'the shell hides only when the model went in');
  const main = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /dressCart\(v\);/, 'every cart view (crew and Gary) is offered the model');
});
