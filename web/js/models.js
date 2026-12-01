// Hero models (the models pilot, design/models-pilot.md): a few important objects load a .glb over their procedural
// build, which stays as the fallback. A missing file, a failed parse or no WebGL loader just keeps the primitives:
// nothing waits on a model, and the server's /healthz never touches one.
//
// No static three import: the pure parts (the budget reader, the fit, the tint, the swap) run under node --test, and the
// loader is imported on first use, so a client without it (or a test) never fetches it.

export const MODEL_FILES = {
  // "Round Rover" by Quaternius (CC0), via poly.pizza/m/ejdkcNgMpr; see web/assets/models/CREDITS.md
  mowe: { url: '/assets/models/mowe.glb', maxTris: 10000, maxBytes: 400 * 1024 },
  // "Golf cart" by Eric Wilson (CC BY 3.0), via poly.pizza/m/cHsYy--qKC0: the crew carts and Gary's
  cart: { url: '/assets/models/cart.glb', maxTris: 10000, maxBytes: 200 * 1024 },
};

// Per-axis scale and offset that set a model's bounding box to { x, y, z } metres (y omitted: the mean of the other two
// scales), standing on y = 0, centred on (cx, cz). For a model fitted onto an old procedural footprint, so the parts that
// hang off that footprint (mud bands, paint stripes, cages) still land on it. Keep the axes within ~20 % of each other.
export function fitTo(box, { x, z, y = null, cx = 0, cz = 0 }) {
  const sx = x / (box.max.x - box.min.x), sz = z / (box.max.z - box.min.z);
  const sy = y != null ? y / (box.max.y - box.min.y) : (sx + sz) / 2;
  return { sx, sy, sz, x: cx - (box.min.x + box.max.x) / 2 * sx, y: -box.min.y * sy, z: cz - (box.min.z + box.max.z) / 2 * sz };
}

// A .glb's header and JSON chunk: { bytes, tris, meshes, images, materials } (no buffers decoded). Throws on a non-glb.
export function glbStats(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a glb');
  const len = dv.getUint32(12, true);
  if (dv.getUint32(16, true) !== 0x4e4f534a) throw new Error('glb: first chunk is not JSON');
  const j = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + len)));
  let tris = 0;
  for (const m of j.meshes ?? []) for (const p of m.primitives ?? []) {
    const mode = p.mode ?? 4, n = j.accessors[p.indices ?? p.attributes.POSITION].count;
    tris += mode === 4 ? n / 3 : mode === 5 || mode === 6 ? Math.max(0, n - 2) : 0;
  }
  return { bytes: u8.byteLength, tris, meshes: (j.meshes ?? []).length, images: (j.images ?? []).length, materials: (j.materials ?? []).length };
}

// Uniform scale and offset that set a model's bounding box ({ min, max } plain xyz) to `length` along z (or `width`
// along x), standing on y = 0, centred on (cx, cz). turn: rotate it by PI about y first (a model that faces +z, for a
// view that faces -z).
export function fitBox(box, { length = null, width = null, cx = 0, cz = 0, turn = false }) {
  const s = width != null ? width / (box.max.x - box.min.x) : length / (box.max.z - box.min.z);
  const mx = (box.min.x + box.max.x) / 2, mz = (box.min.z + box.max.z) / 2, sg = turn ? -1 : 1;
  return { scale: s, rotY: turn ? Math.PI : 0, x: cx - sg * mx * s, y: -box.min.y * s, z: cz - sg * mz * s };
}

// MOW-E's livery on the robot: its mid greys lift toward the Club's off-white (the old body's 0xf4f1ea), so it reads
// white like before; the visor's black, the tyres and anything coloured keep. r, g, b: 0..255 → [r, g, b].
export function robotTint(r, g, b) {
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
  if (hi - lo > 24 || hi < 70) return [r, g, b];
  const k = 0.6;
  return [Math.round(r + (244 - r) * k), Math.round(g + (241 - g) * k), Math.round(b + (234 - b) * k)];
}

// Swap a view's procedural shell for a loaded model: hides every shell part and adds the model under parent. With no
// model (null: it failed or never loaded) the shell stays exactly as built. Returns whether it swapped.
export function swapIn({ parent, shell, model }) {
  if (!model || !parent) return false;
  for (const o of shell) o.visible = false;
  parent.add(model);
  return true;
}

const cache = new Map();
// Load a .glb once (later calls share the promise). Resolves the glTF scene, or null on any failure; never rejects.
// importLoader: () => module with GLTFLoader (tests inject a fake one).
export function loadModel(url, { importLoader = () => import('/lib/GLTFLoader.js') } = {}) {
  if (!cache.has(url)) {
    cache.set(url, (async () => {
      try {
        const { GLTFLoader } = await importLoader();
        const gltf = await new GLTFLoader().loadAsync(url);
        return gltf?.scene ?? null;
      } catch (e) {
        if (typeof console !== 'undefined') console.warn(`models: ${url} did not load; keeping the procedural build`, e?.message ?? e);
        return null;
      }
    })());
  }
  return cache.get(url);
}
export const _resetModelCache = () => cache.clear();   // tests

// Re-tint a texture's image through fn(r, g, b) on a canvas (browser only); returns a CanvasTexture, or the texture
// as it was when there's no canvas or image. THREE is passed in (this module has no static three import).
export function tintTexture(THREE, tex, fn) {
  const img = tex?.image;
  if (!img || typeof document === 'undefined') return tex;
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext('2d'); if (!cx) return tex;
  cx.drawImage(img, 0, 0);
  const d = cx.getImageData(0, 0, cv.width, cv.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const [r, g, b] = fn(p[i], p[i + 1], p[i + 2]); p[i] = r; p[i + 1] = g; p[i + 2] = b; }
  cx.putImageData(d, 0, 0);
  const out = new THREE.CanvasTexture(cv);
  out.flipY = tex.flipY; out.colorSpace = tex.colorSpace; out.wrapS = tex.wrapS; out.wrapT = tex.wrapT; out.magFilter = tex.magFilter; out.minFilter = tex.minFilter;
  return out;
}

// The game's look on a loaded scene: one flat-shaded Lambert per source texture (flat shading needs no normals, and
// matches the primitives), shadows cast like the primitives. fn: optional texel tint, fn(r, g, b) → [r, g, b].
export function flatten(THREE, scene, fn = null) {
  const mats = new Map();
  scene.traverse(o => {
    if (!o.isMesh) return;
    const src = o.material, key = src?.map?.uuid ?? 'c' + (src?.color?.getHexString?.() ?? 'fff');   // one per texture, or per flat colour
    if (!mats.has(key)) {
      const map = src?.map ? (fn ? tintTexture(THREE, src.map, fn) : src.map) : null;
      mats.set(key, new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : src?.color ?? 0xffffff, flatShading: true }));
    }
    o.material = mats.get(key); o.castShadow = true;
  });
  return scene;
}
