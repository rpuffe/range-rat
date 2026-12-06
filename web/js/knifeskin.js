// fb4-skin (owner wave 4): the karambit's "realistic skin". The owner: "just that one overly textured item, like a jpeg or
// something would be way way way more funny". The whole game is flat low-poly; the karambit alone wears two photo
// textures (CC0, Poly Haven; web/assets/models/CREDITS.md): a rusty diamond-tread steel plate on the blade, with the
// wave 2 Fade colours (violet at the hilt through magenta, orange and gold to cyan at the tip) laid over it, and brown
// leather on the grip and ring. A baked matcap (a canvas, made once) gives it a studio chrome shine, and the blade's flat
// faces get bent normals so that shine sweeps across them as it turns.
// One copy of everything: the geometries, the two materials and their textures are made on first use and shared by the
// first-person knife (knife.js) and every crewmate's (people.js). Same on every graphics tier (the joke has to land on
// the Xbox): the textures are small (512 px and 256 px, about 50 KB), unlit, and the knife costs two draw calls.
// fb4-knife2: the standard knife (stdknife.js) wears the same two materials and pictures: the plate photo in plain steel
// greys (vertex colours, no Fade) on its blade, guard and pommel, and the leather on its grip. No new texture.
import * as THREE from 'three';
import { KARAMBIT, karambitGeometry, bladeT } from './karambit.js';
import { STD, stdKnifeGeometry } from './stdknife.js';

export const SKIN = {
  BLADE: '/assets/textures/karambit-blade.jpg',   // "Metal Plate" by Rob Tuytel (CC0), 512 px
  GRIP: '/assets/textures/karambit-grip.jpg',     // "Brown Leather" by Rob Tuytel (CC0), 256 px
  TILE: 0.16,      // metres of blade per repeat of the plate photo (the tread diamonds come out about 1.3 cm)
  BEND: 7,         // how far the blade's flat faces' normals lean out from its middle (the fake grind the shine sweeps over)
  BLADE_LOOK: { gain: 8, floor: 0.12, keep: 0.3, lift: 0.5, glint: 0.9 },   // photoShader below
  STEEL: { blade: 0xd3d9e0, fittings: 0x8d939b },   // fb4-knife2: the standard knife's vertex colours (blade; guard and pommel)
  GRIP_LOOK: { gain: 2.2, floor: 0.3, keep: 1, lift: 0.25, glint: 0.3 },
};
const FADE = [0x5b2bd6, 0xd8239a, 0xff7a1a, 0xffd23f, 0x2de2e6];
const _a = new THREE.Color(), _b = new THREE.Color();
export const fadeAt = t => { const k = Math.max(0, Math.min(1, t)) * (FADE.length - 1), i = Math.min(FADE.length - 2, Math.floor(k)); return _a.set(FADE[i]).lerp(_b.set(FADE[i + 1]), k - i); };

// Blade UVs: the photo laid flat over the claw's face (the x-y plane), so it reads as a pasted-on picture.
export const bladeUV = (x, y) => [(x + 0.03) / SKIN.TILE, (y + 0.2) / SKIN.TILE];

// Non-indexed concatenation of geometries that all carry position, normal and uv (one draw call); colour too when all do.
function concat(list) {
  const gs = list.map(g => (g.index ? g.toNonIndexed() : g));
  const n = gs.reduce((s, g) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
  const attrs = [['position', 3], ['normal', 3], ['uv', 2], ...(gs.every(g => g.attributes.color) ? [['color', 3]] : [])];
  for (const [name, size] of attrs) {
    const arr = new Float32Array(n * size); let o = 0;
    for (const g of gs) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  return out;
}

let _geo = null;
// { blade, handle }: the blade with photo UVs, Fade vertex colours and bent face normals; the grip and ring merged.
export function skinGeometry() {
  if (_geo) return _geo;
  const k = karambitGeometry(), blade = k.blade;
  const p = blade.attributes.position, nrm = blade.attributes.normal, uv = blade.attributes.uv, col = new Float32Array(p.count * 3);
  const cx = (KARAMBIT.GUARD.x + KARAMBIT.TIP.x) / 2, cy = (KARAMBIT.GUARD.y + KARAMBIT.TIP.y) / 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), [u, v] = bladeUV(x, y);
    uv.setXY(i, u, v);
    fadeAt(bladeT(x, y)).toArray(col, i * 3);
    const nz = nrm.getZ(i);
    if (Math.abs(nz) > 0.9) { const d = new THREE.Vector3((x - cx) * SKIN.BEND, (y - cy) * SKIN.BEND, Math.sign(nz)).normalize(); nrm.setXYZ(i, d.x, d.y, d.z); }
  }
  blade.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const gu = k.grip.attributes.uv; for (let i = 0; i < gu.count; i++) gu.setX(i, gu.getX(i) * 0.25);   // the leather unsquashed on the slim grip
  _geo = { blade, handle: concat([k.grip, k.ring]) };
  return _geo;
}

// Lean a blade's flat-face normals out from (cx, cy), the fake grind the matcap shine sweeps over.
function bendFaces(geo, cx, cy) {
  const p = geo.attributes.position, nrm = geo.attributes.normal, d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const nz = nrm.getZ(i);
    if (Math.abs(nz) > 0.9) { d.set((p.getX(i) - cx) * SKIN.BEND, (p.getY(i) - cy) * SKIN.BEND, Math.sign(nz)).normalize(); nrm.setXYZ(i, d.x, d.y, d.z); }
  }
}
const paint = (geo, hex) => { const c = new THREE.Color(hex), a = new Float32Array(geo.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
let _std = null;
// fb4-knife2: { blade, handle } for the standard knife: blade, guard and pommel in one steel mesh (the blade material),
// the grip on its own (the leather material). Two draw calls, like the karambit.
export function stdGeometry() {
  if (_std) return _std;
  const k = stdKnifeGeometry(), uv = k.blade.attributes.uv, p = k.blade.attributes.position;
  for (let i = 0; i < p.count; i++) { const [u, v] = bladeUV(p.getX(i), p.getY(i) - 0.25); uv.setXY(i, u, v); }
  bendFaces(k.blade, (STD.BASE.x + STD.TIP.x) / 2, (STD.BASE.y + STD.TIP.y) / 2);
  const gu = k.grip.attributes.uv; for (let i = 0; i < gu.count; i++) gu.setX(i, gu.getX(i) * 0.5);   // the leather round the grip, unstretched
  _std = { blade: concat([paint(k.blade, SKIN.STEEL.blade), paint(k.guard, SKIN.STEEL.fittings), paint(k.pommel, SKIN.STEEL.fittings)]), handle: k.grip };
  return _std;
}

// The studio "environment": a 64 px matcap drawn once. A bright sky over a dark horizon band, a floor bounce and a hot
// white spot up and to the left; the blade adds the hot part again as a white highlight (see bladeMat).
function matcapTexture() {
  const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d');
  const sky = c.createLinearGradient(0, 0, 0, S);
  [[0, '#f4f8ff'], [0.42, '#9fb3c8'], [0.52, '#2a2f38'], [0.6, '#4a4540'], [1, '#c9c0b0']].forEach(([o, s]) => sky.addColorStop(o, s));
  c.fillStyle = sky; c.fillRect(0, 0, S, S);
  const hot = c.createRadialGradient(S * 0.34, S * 0.28, 0, S * 0.34, S * 0.28, S * 0.3);
  hot.addColorStop(0, 'rgba(255,255,255,1)'); hot.addColorStop(0.35, 'rgba(255,255,255,0.7)'); hot.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = hot; c.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function photo(url) {
  const t = new THREE.TextureLoader().load(url);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

let _mats = null;
// The shader tweak both materials share (glsl, after three's own map lookup is replaced): the photo's brightness as
// detail (lum, scaled by gain and kept above floor), mixed with its own colours by `keep`, then lit by the matcap with a
// lift so nothing goes black, plus a white glint where the matcap is hottest.
function photoShader(mat, key, { gain, floor, keep, lift, glint }) {
  const f = x => x.toFixed(3);
  mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        vec4 texel = texture2D( map, vMapUv );
        float lum = clamp( dot( texel.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) * ${f(gain)}, 0.0, 1.0 );
        diffuseColor.rgb *= mix( vec3( ${f(floor)} + ${f(1 - floor)} * lum ), texel.rgb * ${f(gain)}, ${f(keep)} );
      #endif`)
      .replace('vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;',
        `vec3 outgoingLight = diffuseColor.rgb * ( ${f(lift)} + matcapColor.rgb ) + pow( matcapColor.rgb, vec3( 6.0 ) ) * ${f(glint)};`);
  };
  mat.customProgramCacheKey = () => key;
}
// { blade, handle }: two shared materials. Unlit like the old Fade knife, so it looks the same in shade and sun.
export function skinMaterials() {
  if (_mats) return _mats;
  const dom = typeof document !== 'undefined';   // node (the tests build people too): the same materials, no pictures
  const matcap = dom ? matcapTexture() : null;
  // the blade: the Fade (vertex colours, color_fragment) tints the plate photo's brightness; a strong glint
  const blade = new THREE.MeshMatcapMaterial({ map: dom ? photo(SKIN.BLADE) : null, matcap, vertexColors: true, side: THREE.DoubleSide });
  photoShader(blade, 'karambit-blade', SKIN.BLADE_LOOK);
  // the grip and ring: the leather photo in its own colours, a soft sheen
  const handle = new THREE.MeshMatcapMaterial({ map: dom ? photo(SKIN.GRIP) : null, matcap });
  photoShader(handle, 'karambit-handle', SKIN.GRIP_LOOK);
  _mats = { blade, handle };
  return _mats;
}

// A new karambit: a group of two meshes (blade, handle) in karambit.js's frame, sharing the geometry and materials.
export function skinnedKarambit() {
  const geo = skinGeometry(), mat = skinMaterials(), g = new THREE.Group();
  g.add(new THREE.Mesh(geo.blade, mat.blade), new THREE.Mesh(geo.handle, mat.handle));
  return g;
}
// fb4-knife2: a new standard knife, the same way: two meshes in stdknife.js's frame, the karambit's two materials.
export function skinnedStdKnife() {
  const geo = stdGeometry(), mat = skinMaterials(), g = new THREE.Group();
  g.add(new THREE.Mesh(geo.blade, mat.blade), new THREE.Mesh(geo.handle, mat.handle));
  return g;
}
