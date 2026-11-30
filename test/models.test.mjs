// The models pilot (design/models-pilot.md): MOW-E's .glb over its procedural build. The asset holds its budget, a
// failed or missing model keeps the primitives, the fit lands on MOW-E's footprint, and the credit ships.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { MODEL_FILES, glbStats, fitBox, robotTint, swapIn, loadModel, _resetModelCache } from '../web/js/models.js';
import { MODEL_CREDIT } from '../web/js/settings.js';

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

test('the credit ships: in the game (Settings) and beside the file, with its CC0 licence', () => {
  assert.match(MODEL_CREDIT, /Round Rover/); assert.match(MODEL_CREDIT, /Quaternius/); assert.match(MODEL_CREDIT, /CC0/);
  const credits = readFileSync(file('/assets/models/CREDITS.md'), 'utf8');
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
