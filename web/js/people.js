// People for Range Rat: procedural low-poly customers and crewmates (Range Rats).
// Primitives only, no asset files. Adapted from the golf game's golfers.js (same
// two-bone-IK arm solver, same swing timeline), re-proportioned to a ~1.75 m
// adult and slimmed to ~16 meshes per person.
//
// Space: root origin at the feet, ground y = 0, facing -z (down range).
//   root -> body (uniform height scale, yaw) -> rig (pitch/roll/lift) -> legs, torso, head.
// Inside `body` the rig is built facing +z (as in golfers.js) and body.rotation.y
// is PI, so the person faces root -z. Nothing is scaled on `root` itself, so a
// name tag parented to root is unaffected by the person's height.
//
// Cost: ONE shared vertex-coloured Lambert material for every person. Colours
// (clothes, skin, hair, hats, props) are baked into per-triangle vertex colours,
// and geometries are cached per colour combination, so ten customers in the
// same few palette colours share most of their buffers. Per person:
//   head, chest, pelvis, 2 thighs, 2 shins (shoes merged in), 2 upper arms,
//   2 forearms (hands merged in), club = 12 meshes, plus 4 prop meshes
//   (bucket, tube, wand, bag) that are hidden unless carried = 16 total.
// Only the chest casts a shadow.
//
// Golf: in 'address' / 'swing' the person turns side-on (like golfers.js): the
// ball sits at root-local +x (p.ball) and the shot flies toward root-local -z
// (down range, for an unrotated root). personAddress() stands them at a ball.

import * as THREE from 'three';
import * as workwear from './workwear.js';
import { skinnedKarambit, skinnedStdKnife } from './knifeskin.js';   // fb4-skin: the karambit in its photo skin; fb4-knife2: the standard knife
import { bootGeo } from './washmodel.js';   // fb2-washables: the Rats' boots
import { bootHex } from './washrules.js';
import { createPuppet, rigReady, whenRigReady } from './rigmodel.js';   // design/assets-people.md: a rigged CC0 character driven by this pose code

export const SWING_IMPACT = 0.55;   // swing k at which the club meets the ball
export const SWING_SECS = 1.6;      // natural duration of one full swing

// ---------------------------------------------------------------- dimensions
const BALL_R = 0.04;                 // height of the ball centre the arc is built for
const D = {
  hipY: 0.93, TL: 0.45, SL: 0.45, foot: 0.03,    // hip height, thigh, shin
  sY: 0.5, sX: 0.2, UA: 0.29, FA: 0.27,           // shoulder above hip / out from spine, upper arm, forearm
  legGap: 0.095, stance: 0.04, tilt: 0.5,         // hip offset, rest hip splay, spine tilt at address
};
const REACH = D.UA + D.FA;
const CLUB_LEN = { iron: 0.95, driver: 1.08 };

// ---------------------------------------------------------------- palettes
const SHIRTS = [0xf4f1e6, 0x3b7dd8, 0xd6455d, 0x2f9e6b, 0xf2b134, 0x7b5ea7, 0x14a3a3, 0xe8e0c8, 0x2d4a7a, 0xe9783c, 0xa8d5ba, 0xf29cb0];
const PANTS = [0xc9b48a, 0x2f3b52, 0x474a52, 0xd8d0bc, 0x6b7a4a, 0xeeeeee, 0xb08f5e, 0x3d5a80, 0x8a8f99];
const SKINS = [0xf6d5bd, 0xf2cdb0, 0xe0ac86, 0xc68642, 0xa5673f, 0x8d5524, 0x6f4430];
const HAIRS = [0x2a1c12, 0x5a3820, 0xa8743a, 0xd6b068, 0x8a8a8a, 0x15110e, 0xa64a24, 0xdcdcdc];
const HATS = [0xf4f1e6, 0x1f3a6e, 0xd6455d, 0x2f9e6b, 0x222428, 0xf2b134, 0x3b7dd8];
const SHOES = [0xf4f1e6, 0x2a2a30, 0x6b4a2e, 0xdddddd];
const BAGS = [0x2f6b9a, 0xb23a48, 0x2b2f3a, 0x3f7d4a, 0xc9892b];
const STAFF_SHIRTS = [0x24304a, 0xf4f1e6, 0x2b2f3a];
const VEST = 0xff7a1a, VEST_TAPE = 0xf3ee9a, BUCKET = 0x2f6fbf;   // round 11: the range bucket is blue everywhere (the rack, the bays, in hand)

const hexOf = c => new THREE.Color(c).getHex();
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function rng(seed) {
  let a = hashStr(String(seed ?? 0)) || 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- geometry helpers
const _c = new THREE.Color(), _ta = new THREE.Vector3(), _tb = new THREE.Vector3(), _tc = new THREE.Vector3();
// Non-indexed copy with a flat per-triangle vertex colour: fn(cx, cy, cz) -> hex, or a hex.
function paint(geo, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) {
    let hex = fn;
    if (typeof fn === 'function') {
      _ta.fromBufferAttribute(p, i); _tb.fromBufferAttribute(p, i + 1); _tc.fromBufferAttribute(p, i + 2);
      hex = fn((_ta.x + _tb.x + _tc.x) / 3, (_ta.y + _tb.y + _tc.y) / 3, (_ta.z + _tb.z + _tc.z) / 3);
    }
    _c.set(hex);
    for (let k = 0; k < 3; k++) { col[(i + k) * 3] = _c.r; col[(i + k) * 3 + 1] = _c.g; col[(i + k) * 3 + 2] = _c.b; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function merge(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); col.set(g.attributes.color.array, o);
    o += g.attributes.position.count * 3; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
// A lathe body with extra rows at the given heights so colour bands land exactly on them.
function lathe(profile, ys, fn, segs = 10) {
  const pts = profile.slice();
  for (const y of ys) {
    const i = pts.findIndex((q, j) => j < pts.length - 1 && q[1] <= y && pts[j + 1][1] > y);
    if (i < 0) continue;
    const a = pts[i], b = pts[i + 1], u = (y - a[1]) / (b[1] - a[1]);
    pts.splice(i + 1, 0, [a[0] + (b[0] - a[0]) * u, y]);
  }
  return paint(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), segs), fn);
}
// an ellipsoid, scaled and placed, painted one colour
function ell(r, sx, sy, sz, x, y, z, col, w = 10, h = 7) {
  const g = new THREE.SphereGeometry(r, w, h); g.scale(sx, sy, sz); g.translate(x, y, z);
  return paint(g, col);
}
const cyl = (rt, rb, h, seg, x, y, z, col, hs = 1) => paint(new THREE.CylinderGeometry(rt, rb, h, seg, hs).translate(x, y, z), col);

// Recs #8: the part-geometry cache, capped. A 10-minute cart run grew it ~17 geometries a minute as new customer looks
// arrived. Each entry counts the live people built with it (buildPerson collects the keys it used; releasePerson gives
// them back). Over GEO_CACHE.CAP entries, the least recently used ones that no live person holds are disposed. A key
// taken outside a build (a club swap, a rigged Rat's hat) is pinned: never evicted. Nothing here runs per frame.
export const GEO_CACHE = { CAP: 256 };
const _cache = new Map();   // key -> { g, refs, pin }; Map order is the LRU order (oldest first)
let _collect = null;        // the person being built: the entries it took
function cached(key, make) {
  let e = _cache.get(key);
  if (!e) e = { g: make(), refs: 0, pin: false };
  else _cache.delete(key);
  _cache.set(key, e);       // most recently used last
  if (_collect) { e.refs++; _collect.push(e); } else e.pin = true;
  return e.g;
}
function trimCache() {
  if (_cache.size <= GEO_CACHE.CAP) return 0;
  let n = 0;
  for (const [k, e] of _cache) {
    if (_cache.size <= GEO_CACHE.CAP) break;
    if (e.refs > 0 || e.pin) continue;
    e.g.dispose(); _cache.delete(k); n++;
  }
  return n;
}
// A person that is gone for good (crowd.js drops a customer): its cache entries are free to evict once nobody else holds them.
export function releasePerson(p) {
  if (!p || p.released) return 0;
  p.released = true;
  for (const e of p.geoRefs ?? []) e.refs = Math.max(0, e.refs - 1);
  p.geoRefs = null;
  p.bootMat?.dispose();
  return trimCache();
}
export const geoCacheStats = () => { let held = 0, pinned = 0; for (const e of _cache.values()) { if (e.pin) pinned++; else if (e.refs > 0) held++; } return { size: _cache.size, held, pinned }; };
let _mat = null;
const sharedMat = () => _mat || (_mat = new THREE.MeshLambertMaterial({ vertexColors: true }));

// ---------------------------------------------------------------- part geometry (cached)
function torsoGeo(shirt, skin, staff, vest = VEST) {   // round 11: vest recolours (the stars' cosmetics)
  return cached(`torso|${shirt}|${skin}|${staff}|${vest}`, () => {
    const prof = [[0.001, -0.04], [0.13, -0.03], [0.14, 0.1], [0.16, 0.28], [0.19, 0.42], [0.205, 0.5], [0.15, 0.555], [0.06, 0.585], [0.001, 0.595]];
    const body = lathe(prof, [0.2, 0.25, 0.44], (x, y) => staff
      ? (y < 0.44 ? (y > 0.2 && y < 0.25 ? VEST_TAPE : vest) : y > 0.54 ? shade(shirt, 0.85) : shirt)
      : (y > 0.54 ? shade(shirt, 0.85) : shirt));
    return merge([body, cyl(0.05, 0.056, 0.12, 8, 0, 0.57, 0, skin)]);
  });
}
const pelvisGeo = (pants) => cached(`pelvis|${pants}`, () => {
  const g = new THREE.SphereGeometry(0.16, 10, 7); g.scale(1, 0.55, 0.8);
  return paint(g, (x, y) => y > 0.03 ? 0x2a2a2e : pants);
});
const thighGeo = (pants) => cached(`thigh|${pants}`, () => paint(new THREE.CapsuleGeometry(0.075, D.TL - 0.15, 3, 8), pants));
const shinGeo = (pants, skin, shoe, shorts) => cached(`shin|${pants}|${skin}|${shoe}|${shorts}`, () => {
  const len = D.SL - 0.12;
  const leg = paint(new THREE.CapsuleGeometry(0.06, len, 3, 8), shorts ? (x, y) => y < -0.1 ? 0xf4f4f0 : skin : pants);
  return merge([leg, ell(0.06, 1, 0.55, 1.8, 0, -D.SL / 2 + 0.003, 0.045, shoe, 8, 6)]);   // shoe sole at ground (ankle is D.foot up)
});
const upperGeo = (shirt) => cached(`upper|${shirt}`, () => paint(new THREE.CapsuleGeometry(0.045, D.UA - 0.09, 3, 8), shirt));
// forearm with the hand sphere merged on the +Y end (the end that reaches for the target)
const foreGeo = (skin, sleeve) => cached(`fore|${skin}|${sleeve}`, () => {
  const arm = paint(new THREE.CapsuleGeometry(0.036, D.FA - 0.072, 3, 8), (x, y) => sleeve != null && y < D.FA / 2 - 0.07 ? sleeve : skin);
  return merge([arm, ell(0.05, 1, 1, 1, 0, D.FA / 2, 0, skin, 8, 6)]);
});

// One extra draw per full Pocket Muni character. Expressions share a fixed
// set of buffers across every complexion, outfit and hat.
let faces;
function makeFaces() {
  const library = {};
  const ink = 0x241624, cream = 0xfffbed;
  for (const mood of ['smile', 'laugh', 'grin', 'blink', 'focus', 'joy', 'sulk', 'bonk', 'dizzy']) {
    const parts = [];
    // Draw in the tangent plane, then wrap the entire drawing around the cheeks.
    const oval = (x,y,w,h,color,angle=0,z=0) => parts.push(paint(new THREE.SphereGeometry(1,10,6)
      .scale(w,h,0.002).rotateZ(angle).translate(x,y,z), color));
    const arc = (x,y,r,start,len) => parts.push(paint(new THREE.TorusGeometry(r,0.004,5,10,len)
      .rotateZ(start).translate(x,y,0), ink));
    for (const side of [-1,1]) {
      const x = side * 0.044;
      if (mood === 'bonk') {
        for (const d of [-1,1]) oval(x,0.118,0.022,0.006,ink,d*0.8);
      } else if (mood === 'dizzy') {
        oval(x,0.118,0.021,0.023,ink);
        oval(x,0.118,0.016,0.018,cream,0,0.003);
        oval(x+0.007*side,0.118+0.006*side,0.008,0.009,ink,0,0.006);
      } else if (mood === 'joy') arc(x,0.11,0.018,0.3,Math.PI-0.6);
      else if (mood === 'blink' || mood === 'sulk') oval(x,0.115,0.018,0.004,ink,side*0.1);
      else {
        oval(x,0.117,0.016,mood === 'focus' ? 0.016 : 0.022,ink);
        oval(x-0.004,0.124,0.0058,0.006,cream,0,0.004);
        oval(x+0.005,0.108,0.003,0.003,0xffcf93,0,0.003);
      }
      if (mood !== 'bonk' && mood !== 'blink') {
        const angle = mood === 'focus' ? 0.5 : mood === 'sulk' ? -0.57 : mood === 'grin' ? 0.22 : -0.19;
        oval(x,mood === 'focus' ? 0.137 : 0.149,0.019,0.005,ink,side*angle,0.002);
      }
    }
    if (mood === 'sulk') arc(0,0.051,0.029,0.68,1.78);
    else if (mood === 'focus') oval(0.007,0.077,0.018,0.004,ink,0.12);
    else if (mood === 'bonk' || mood === 'dizzy') oval(0,0.074,0.013,0.015,ink);
    else if (mood === 'smile' || mood === 'blink') arc(0,0.109,0.036,-2.35,1.7);
    else {
      const grin = mood === 'grin';
      oval(0,0.074,0.033,grin ? 0.015 : 0.023,0x441924);
      oval(0,0.082,0.026,grin ? 0.009 : 0.006,cream,0,0.003);
      if (!grin) oval(0,0.061,0.018,0.007,0xff6164,0,0.003);
    }
    const geo = merge(parts), pos = geo.attributes.position;
    for (let i=0; i<pos.count; i++) {
      const x = pos.getX(i)/0.1144, y = (pos.getY(i)-0.124)/0.11;
      pos.setZ(i,pos.getZ(i)+0.004+0.11*Math.sqrt(1-x*x-y*y));
    }
    geo.computeVertexNormals();
    geo.name = mood;
    library[mood] = geo;
  }
  return library;
}

function pocketHead(skin, style, hair, hatStyle, hat) {
  return cached(`muniFace|${skin}|${style}|${hair}|${hatStyle}|${hat}`, () => {
    const parts = [ell(0.11, 1.04, 1, 1, 0, 0.124, 0, skin, 18, 12)];
    const blush = new THREE.Color(skin).lerp(new THREE.Color(0xff573c), 0.44).getHex();
    for (const s of [-1, 1]) {
      parts.push(ell(0.024, 0.82, 1, 0.72, s * 0.11, 0.113, 0, skin, 8, 6),
        ell(0.012, 0.9, 1, 0.52, s * 0.114, 0.113, 0.012, blush, 7, 5),
        paint(new THREE.SphereGeometry(0.018, 8, 5).scale(1,0.46,0.32)
          .rotateY(s*0.62).translate(s*0.064,0.092,0.086), blush));
    }
    parts.push(ell(0.014, 1, 0.78, 1, 0, 0.1, 0.108, shade(skin, 0.87), 8, 5));
    if (style !== 'bald') {
      parts.push(paint(new THREE.SphereGeometry(0.12, 14, 7, 0, Math.PI * 2, 0, 1.65)
        .scale(1, 0.95, 1).rotateX(-0.55).translate(0, 0.129, -0.005), hair));
      for (const s of [-1, 1]) parts.push(ell(0.022, 0.82, 1.5, 1.65, 0.097 * s, 0.148, 0.029, hair, 8, 5));
      if (style !== 'buzz') for (const side of [-1,1]) {
        parts.push(ell(0.024,1,1.2,1,side*0.092,0.145,0.067,hair,8,5),
          ell(0.02,1,1,1,side*0.076,0.158,0.087,hair,8,5),
          ell(0.018,1,1.2,1,side*0.104,0.133,0.039,hair,7,5));
      }
      if (style === 'long') parts.push(ell(0.063, 1, 1.13, 1.35, 0, 0.085, -0.135, hair));
    }
    if (hatStyle === 'cap' || hatStyle === 'visor') {
      if (hatStyle === 'cap') parts.push(paint(new THREE.SphereGeometry(0.13, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2)
        .scale(1, 0.82, 1).translate(0, 0.171, -0.003), hat),
        ell(0.024,1,1,0.44,0,0.214,0.115,0xfff4d2,10,6),
        ell(0.012,1,0.5,1,0,0.277,-0.003,shade(hat,0.62),8,4));
      parts.push(cyl(0.13, 0.131, 0.018, 16, 0, 0.17, -0.003, hat),
        ell(0.105, 1, 0.087, 0.62, 0, 0.17, 0.091, hat, 14, 5));
    } else if (hatStyle !== 'none') parts.push(hatGeo(hatStyle, hat).clone());
    return merge(parts);
  });
}

function pocketChest(shirt, staff, vest, stripe) {
  return cached(`muniBody|${shirt}|${staff}|${vest}|${stripe}`, () => {
    const profile = [[0.01,-0.05],[0.18,-0.04],[0.22,0],[0.235,0.16],[0.215,0.39],[0.2,0.49],[0.145,0.555],[0.01,0.58]];
    const body = lathe(profile, staff ? [0.06, 0.13, 0.47] : [0.28, 0.36, 0.47], (x,y) => {
      if (y < 0) return 0x423531;
      if (!staff && stripe && y > 0.28 && y < 0.36) return 0xfff1ca;
      if (!staff || y > 0.47) return shirt;
      return y > 0.06 && y < 0.13 ? 0xffefb6 : vest;
    }, 16);
    const parts = [body];
    if (!staff) {
      for (const s of [-1,1]) parts.push(paint(new THREE.BoxGeometry(0.09,0.094,0.04)
        .rotateZ(s*0.55).rotateY(s*0.36).translate(s*0.063,0.458,0.184),shade(shirt,0.62)));
      parts.push(ell(0.013,1,1,1,0,0.393,0.216,0xfff4d0,6,4));
      return merge(parts);
    }
    parts.push(paint(new THREE.BoxGeometry(0.024,0.46,0.026).rotateX(-0.08).translate(0,0.237,0.222),0x603329),
      paint(new THREE.BoxGeometry(0.11,0.067,0.027).rotateY(-0.42).translate(-0.099,0.334,0.212),0x135453),
      paint(new THREE.BoxGeometry(0.076,0.02,0.022).rotateY(-0.42).translate(-0.108,0.336,0.23),0xffdb73));
    for (const s of [-1, 1]) for (const z of [-1, 1]) {
      parts.push(paint(new THREE.BoxGeometry(0.047, 0.37, 0.036)
        .rotateX(-z * 0.13).translate(s * 0.102, 0.294, z * 0.191), 0xffefb6));
    }
    return merge(parts);
  });
}

const pocketForearm = (skin, staff) => cached(`muniArm|${skin}|${staff}`, () => {
  const glove = staff ? 0xfff3d8 : skin;
  return merge([paint(new THREE.CapsuleGeometry(0.061, D.FA - 0.122, 3, 8), skin),
    cyl(0.073, 0.07, 0.05, 10, 0, 0.074, 0, staff ? 0x087568 : glove),
    ell(0.082, 1, 1.1, 1, 0, D.FA / 2, 0, glove),
    ell(0.042, 1, 1, 1, 0, D.FA / 2, 0.071, glove, 7, 5)]);
});

const pocketShin = (pants, shoe) => cached(`muniShin|${pants}|${shoe}`, () => merge([
  paint(new THREE.CapsuleGeometry(0.098, 0.195, 3, 8).translate(0,0.055,0), pants),
  cyl(0.103,0.102,0.048,10,0,-0.048,0,shade(pants,0.74)),
  cyl(0.098,0.1,0.105,10,0,-0.122,0,shoe),
  paint(new THREE.BoxGeometry(0.102,0.019,0.045).translate(0,-0.097,0.098),0xffcd77),
  ell(0.101, 1, 0.84, 1.52, 0, -0.16, 0.049, shoe),
  ell(0.101, 1.02, 0.35, 1.53, 0, -0.221, 0.049, 0x342a2b),
]));

// Tinted wellies must cover the wide trouser cuff and the merged shoe.
const pocketBoot = () => cached('muniWellie', () => merge([
  cyl(0.111,0.11,0.235,12,0,-0.049,0,0xffffff),
  cyl(0.115,0.115,0.032,12,0,0.065,0,0xbbbbbb),
  ell(0.114,1,0.88,1.52,0,-0.152,0.049,0xffffff,12,8),
  cyl(0.113,0.111,0.04,12,0,-0.235,0,0x342c30).scale(1,1,1.49).translate(0,0,0.049),
]));

function headGeo(skin, hairStyle, hair, hatStyle, hat) {
  return cached(`head|${skin}|${hairStyle}|${hair}|${hatStyle}|${hat}`, () => {
    const parts = [];
    parts.push(ell(0.11, 0.95, 1.08, 1, 0, 0.13, 0, skin, 12, 9));             // skull
    parts.push(ell(0.013, 1, 1, 0.6, 0.038, 0.14, 0.098, 0x1c1412, 6, 4));       // eyes
    parts.push(ell(0.013, 1, 1, 0.6, -0.038, 0.14, 0.098, 0x1c1412, 6, 4));
    parts.push(ell(0.02, 1, 1, 1.2, 0, 0.118, 0.108, shade(skin, 0.94), 6, 5));  // nose
    parts.push(ell(0.025, 0.4, 1, 0.8, 0.105, 0.13, 0, skin, 6, 5));             // ears
    parts.push(ell(0.025, 0.4, 1, 0.8, -0.105, 0.13, 0, skin, 6, 5));
    // hair: a hemisphere tipped back so the hairline clears the face
    const cap = (r, sy) => paint(new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.95, sy, 1.02).rotateX(-0.35).translate(0, 0.135, -0.008), hair);
    if (hairStyle === 'short') parts.push(cap(0.117, 1.08));
    else if (hairStyle === 'buzz') parts.push(cap(0.1135, 1.085));
    else if (hairStyle === 'long') { parts.push(cap(0.117, 1.08)); parts.push(ell(0.1, 1, 1.6, 0.6, 0, 0.06, -0.075, hair, 8, 6)); }
    // hats
    if (hatStyle === 'cap' || hatStyle === 'visor') {
      if (hatStyle === 'cap') parts.push(paint(new THREE.SphereGeometry(0.124, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1.05).rotateX(-0.12).translate(0, 0.16, -0.005), hat));
      else parts.push(cyl(0.118, 0.12, 0.045, 12, 0, 0.175, -0.003, hat));
      parts.push(paint(new THREE.CylinderGeometry(0.115, 0.115, 0.01, 10, 1, false, -Math.PI / 2, Math.PI).rotateX(-0.2).translate(0, 0.153, 0.075), shade(hat, 0.8)));
    } else if (hatStyle === 'bucket') {
      parts.push(cyl(0.118, 0.126, 0.08, 12, 0, 0.19, 0, hat));
      parts.push(cyl(0.2, 0.2, 0.012, 14, 0, 0.158, 0, shade(hat, 0.9)));
    } else if (hatStyle === 'straw') {
      parts.push(paint(new THREE.SphereGeometry(0.12, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(0, 0.17, 0), 0xe6cf8f));
      parts.push(cyl(0.125, 0.125, 0.025, 12, 0, 0.172, 0, hat));
      parts.push(cyl(0.24, 0.24, 0.01, 16, 0, 0.165, 0, 0xd8bd78));
    }
    return merge(parts);
  });
}

// The hat alone (the rigged people keep these procedural: the stars' hat cosmetics), in the head group's frame.
const hatGeo = (style, hat) => cached(`hat|${style}|${hat}`, () => {
  const parts = [];
  if (style === 'cap' || style === 'visor') {
    if (style === 'cap') parts.push(paint(new THREE.SphereGeometry(0.124, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1.05).rotateX(-0.12).translate(0, 0.16, -0.005), hat));
    else parts.push(cyl(0.118, 0.12, 0.045, 12, 0, 0.175, -0.003, hat));
    parts.push(paint(new THREE.CylinderGeometry(0.115, 0.115, 0.01, 10, 1, false, -Math.PI / 2, Math.PI).rotateX(-0.2).translate(0, 0.153, 0.075), shade(hat, 0.8)));
  } else if (style === 'bucket') {
    parts.push(cyl(0.118, 0.126, 0.08, 12, 0, 0.19, 0, hat));
    parts.push(cyl(0.2, 0.2, 0.012, 14, 0, 0.158, 0, shade(hat, 0.9)));
  } else if (style === 'straw') {
    parts.push(paint(new THREE.SphereGeometry(0.12, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(0, 0.17, 0), 0xe6cf8f));
    parts.push(cyl(0.125, 0.125, 0.025, 12, 0, 0.172, 0, hat));
    parts.push(cyl(0.24, 0.24, 0.01, 16, 0, 0.165, 0, 0xd8bd78));
  }
  return merge(parts);
});
// fb-gary: the crew's hard hat (the shop's Hard hats upgrade): a yellow dome, a brim and a centre ridge, sitting over the cap.
const hardHatGeo = () => cached('hardhat', () => merge([
  paint(new THREE.SphereGeometry(0.138, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.92, 1.05).translate(0, 0.162, 0.004), 0xffd21f),
  cyl(0.17, 0.17, 0.014, 14, 0, 0.158, 0.015, 0xf0b800),
  paint(new THREE.BoxGeometry(0.03, 0.03, 0.26).translate(0, 0.292, 0.004), 0xf0b800),
]));
// fb3-vis: your dive gear row (personal, p.dive) as a dive mask pushed up on the forehead, its frame by tier: yellow scuba,
// teal twin tanks, orange scooter. One small merged mesh, cached per tier.
const MASK_HEX = [0, 0xf2c230, 0x22b3a6, 0xff7a1a];
const maskGeo = tier => cached('mask' + tier, () => merge([
  paint(new THREE.BoxGeometry(0.19, 0.085, 0.03).translate(0, 0.135, 0.118), MASK_HEX[tier]),
  paint(new THREE.BoxGeometry(0.16, 0.06, 0.012).translate(0, 0.135, 0.136), 0x1b2a33),
  paint(new THREE.TorusGeometry(0.14, 0.009, 4, 16).rotateX(Math.PI / 2).translate(0, 0.135, 0.0), 0x222222),
  cyl(0.012, 0.012, 0.2, 6, 0.1, 0.2, 0.09, MASK_HEX[tier]),
]));
// fb2-armour: the crew's mattress (the Mattresses upgrade): two ticking-striped slabs, one on the chest and one on the back, and
// a band of grey duct tape round the lot. One merged mesh; the same geometry on every Rat. 'rig' is the rigged model's own units.
const mattressGeo = (rig) => cached(rig ? 'mattressR' : 'mattress', () => {
  const k = rig ? 1.9 : 1, W = 0.46 * k, H = 0.5 * k, T = 0.07 * k, Z = (rig ? 0.5 : 0.205), Y = (rig ? 0.05 : 0.22);
  const slab = z => [paint(new THREE.BoxGeometry(W, H, T).translate(0, Y, z), 0xeae6da), paint(new THREE.BoxGeometry(W * 0.2, H + 0.002, T + 0.004).translate(-W * 0.3, Y, z), 0x4a6fa5), paint(new THREE.BoxGeometry(W * 0.2, H + 0.002, T + 0.004).translate(W * 0.3, Y, z), 0x4a6fa5)];
  return merge([...slab(Z), ...slab(-Z), paint(new THREE.BoxGeometry(W + 0.01, 0.05 * k, 2 * Z + T + 0.01).translate(0, Y + 0.05 * k, 0), 0x9a9da3)]);
});
// fb2-knight: the crew's suit of armour (the Suits of armour upgrade), which replaces the mattress look: a chest plate and back plate,
// two pauldrons and a belt of tassets, merged into ONE torso mesh; and a helmet with a visor slit and a plume in the Rat's shirt colour,
// ONE head mesh. Shared geometry (the helmet is cached per plume colour), the shared vertex-colour material, nothing per frame.
// 'rig' is the rigged model's own units (the same sizing as the mattress).
const STEEL = 0xaeb6c2, STEEL_D = 0x7d8794, GOLD = 0xd9b44a;
const suitGeo = (rig, low) => cached((rig ? 'suitR' : 'suit') + (low ? 'L' : ''), () => {
  // fb2 qa: on the rig the plates were 0.25 m wide on a 0.35 m torso (an apron, the vest showing either side); W widens
  // the plates and spreads the pauldrons to the shoulders on the rig only (the classic fallback was already right)
  const k = rig ? 1.9 : 1, Z = (rig ? 0.5 : 0.2), Y = (rig ? 0.05 : 0.22), S = low ? 6 : 8, W = rig ? 1.4 : 1;
  const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w * k, h * k, d * k).translate(x * k, Y + y * k, z), c);
  const parts = [
    box(0.36 * W, 0.4, 0.06, 0, 0.02, Z, STEEL), box(0.36 * W, 0.4, 0.06, 0, 0.02, -Z, STEEL),   // chest and back plate
    box(0.1, 0.04, 0.065, 0, 0.12, Z + 0.004 * k, GOLD),                                  // a gold crest across the chest
    box(0.4 * W, 0.07, 0.4 * (Z / 0.2) * 0.9 / (rig ? k / 1.1 : 1), 0, -0.2, 0, STEEL_D),   // the belt (fb2 qa: on the rig its depth was scaled by k twice, 1.7 units on a 1.0 body)
  ];
  for (const sx of [-1, 1]) {
    parts.push(ell(0.085 * k * (rig ? 1.3 : 1), 1, 0.7, 1, sx * 0.23 * k * W, Y + 0.3 * k, 0, STEEL, S, 5));  // pauldrons
    parts.push(box(0.12 * W, 0.13, 0.05, sx * 0.1 * W, -0.31, Z * 0.85, STEEL_D));               // tassets, front
  }
  return merge(parts);
});
const helmetGeo = (plume, low) => cached(`helmet|${plume}|${low ? 1 : 0}`, () => {
  const S = low ? 7 : 10;
  return merge([
    ell(0.15, 1, 1.02, 1.04, 0, 0.16, 0.005, STEEL, S, low ? 5 : 7),
    paint(new THREE.BoxGeometry(0.2, 0.024, 0.04).translate(0, 0.165, 0.14), 0x14161b),          // the visor slit
    paint(new THREE.BoxGeometry(0.03, 0.02, 0.3).translate(0, 0.31, 0.005), STEEL_D),           // the crest ridge
    paint(new THREE.BoxGeometry(0.05, 0.12, 0.2).translate(0, 0.37, -0.03), plume),              // the plume, in the Rat's colour
  ]);
});
// The Range Rat vest alone: the torso's orange band and its tape stripe, a shell round the rigged body.
// In the rigged model's own units (4.82 tall), centred on its Torso bone: the safety vest as a shell round its waist and chest.
const vestRigGeo = (vest) => cached(`vestR|${vest}`, () => lathe([[0.4, -0.62], [0.42, -0.3], [0.44, 0.05], [0.46, 0.3], [0.44, 0.46]], [-0.4, -0.22], (x, y) => (y > -0.4 && y < -0.22 ? VEST_TAPE : vest), 14));
const vestGeo = (vest) => cached(`vest|${vest}`, () => lathe([[0.15, 0.0], [0.162, 0.1], [0.172, 0.28], [0.19, 0.42], [0.2, 0.445]], [0.2, 0.25], (x, y) => (y > 0.2 && y < 0.25 ? VEST_TAPE : vest), 12));

const clubGeo = (kind) => cached(`club|${kind}`, () => {
  const L = CLUB_LEN[kind];
  const parts = [cyl(0.022, 0.018, 0.24, 8, 0, -0.12, 0, 0x22333a),
    cyl(0.013, 0.012, L - 0.24, 7, 0, -0.24 - (L - 0.24) / 2, 0, 0xc8dadd),
    cyl(0.021, 0.021, 0.031, 8, 0, -0.225, 0, 0xfdb127),
    cyl(0.018, 0.02, 0.07, 8, 0, -L+0.065, 0, 0x153344)];
  if (kind === 'iron') {
    parts.push(paint(new THREE.BoxGeometry(0.128, 0.067, 0.039).rotateX(-0.24).translate(-0.05, -L, 0), 0xc0d1d9),
      paint(new THREE.BoxGeometry(0.086, 0.024, 0.018).translate(-0.053, -L, -0.02), 0x105747));
  } else {
    parts.push(ell(0.079, 1, 0.71, 0.92, -0.039, -L, 0, 0x182438, 10, 7),
      ell(0.056, 1, 0.54, 0.35, -0.04, -L, 0.054, 0xb6c5cc, 8, 5),
      ell(0.042, 1, 0.27, 0.93, -0.04, -L+0.048, 0, 0xf76520, 8, 4));
  }
  return merge(parts);
});

const bucketGeo = () => cached('bucket', () => {
  const parts = [paint(new THREE.CylinderGeometry(0.14, 0.11, 0.25, 12, 3).translate(0, -0.245, 0), (x, y) => y > -0.15 ? shade(BUCKET, 1.2) : BUCKET)];
  parts.push(cyl(0.147,0.147,0.027,12,0,-0.13,0,0x228edb),
    cyl(0.117,0.117,0.02,12,0,-0.36,0,0x154175),
    cyl(0.135,0.132,0.022,12,0,-0.215,0,0xfff0c3),
    paint(new THREE.BoxGeometry(0.106,0.029,0.032).translate(0,0,0),0xffba19));
  const balls = [[0, -0.1, 0], [0.07, -0.11, 0], [-0.07, -0.11, 0], [0, -0.11, 0.07], [0, -0.11, -0.07], [0.05, -0.095, 0.05], [-0.05, -0.095, -0.05], [0.05, -0.095, -0.05], [-0.05, -0.095, 0.05]];
  for (const [x, y, z] of balls) parts.push(ell(0.036, 1, 1, 1, x, y, z, 0xfbfaf6, 6, 4));
  parts.push(paint(new THREE.TorusGeometry(0.12, 0.007, 4, 10, Math.PI).translate(0, -0.12, 0), 0x8a8f99));
  return merge(parts);
});
const tubeGeo = () => cached('tube', () => merge([
  cyl(0.046, 0.046, 0.32, 10, 0, 0.13, 0, 0x087568),
  cyl(0.056, 0.056, 0.05, 10, 0, 0.29, 0, 0xff6817),
  ...[-1, 1].map(s => cyl(0.01, 0.01, 0.58, 6, s * 0.05, -0.31, 0, 0xb7d6db)),
  ...[-0.03, -0.31, -0.59].map(y => cyl(0.065, 0.065, 0.034, 10, 0, y, 0, BUCKET)),
  cyl(0.068, 0.078, 0.06, 10, 0, -0.63, 0, 0xff6817),
  cyl(0.08, 0.08, 0.04, 10, 0, -0.68, 0, 0x183342),
]));
const wandGeo = () => cached('wand', () => merge([
  cyl(0.042, 0.042, 0.19, 8, 0, 0, 0, 0x183342),
  cyl(0.088, 0.076, 0.24, 12, 0, -0.17, 0, 0xff6817),
  cyl(0.092, 0.086, 0.13, 12, 0, -0.17, 0, 0xffbf19),
  cyl(0.057, 0.046, 0.15, 10, 0, -0.36, 0, 0x087568),
  cyl(0.022, 0.022, 0.68, 8, 0, -0.77, 0, 0xb7d6db),
  cyl(0.045, 0.06, 0.08, 10, 0, -1.11, 0, 0xf2c230),
]));
// fb2-washer: the backpack pressure washer (a yellow tank, a blue pump block, a black hose loop), one merged mesh.
const packGeo = () => cached('pack', () => merge([
  paint(new THREE.BoxGeometry(0.3, 0.42, 0.16).translate(0, 0.05, 0), 0xf2c230), cyl(0.09, 0.09, 0.3, 10, 0, 0.05, -0.06, 0xf6d96b),
  paint(new THREE.BoxGeometry(0.26, 0.12, 0.12).translate(0, -0.2, -0.02), 0x2d6cc0), cyl(0.03, 0.03, 0.1, 6, 0.08, 0.3, 0, 0x1d1d22),
  paint(new THREE.TorusGeometry(0.07, 0.014, 5, 10).translate(-0.12, -0.12, 0.09), 0x1d1d22),
]));
const bagGeo = (col) => cached(`bag|${col}`, () => {
  const parts = [cyl(0.09, 0.075, 0.7, 10, 0, 0, 0, col), cyl(0.1, 0.1, 0.06, 10, 0, 0.35, 0, 0xf4f1ea), cyl(0.078, 0.078, 0.06, 10, 0, -0.34, 0, 0x2a2a30),
    paint(new THREE.BoxGeometry(0.12, 0.28, 0.05).translate(0, -0.05, -0.085), shade(col, 0.8))];
  for (const [x, z, c] of [[0.04, 0.02, 0xe8473a], [-0.04, 0.0, 0xffd23f], [0.0, -0.04, 0x3fa7ff]]) {
    parts.push(cyl(0.008, 0.008, 0.36, 5, x, 0.5, z, 0xc8ccd2));
    parts.push(ell(0.032, 1, 1, 1, x, 0.7, z, c, 6, 4));
  }
  return merge(parts);
});

// ---------------------------------------------------------------- build
const HAT_STYLES = new Set(['none', 'cap', 'visor', 'bucket', 'straw']);

// opts: { seed, shirt, pants, skin, hat, staff }
//  shirt/pants/skin: hex number (or any THREE.Color input) to override the seeded pick
//  hat: number|Color|css string -> a cap in that colour; 'cap'|'visor'|'bucket'|'straw'|'none'
//       -> that style; false -> bare head (hair); undefined/true -> seeded
//  staff: orange Range Rat vest + a cap in the shirt's colour
// draw in a fixed order so an override never shifts the other picks
const draws = seed => { const r = rng(seed); return Array.from({ length: 16 }, () => r()); };
const pick = (arr, v) => arr[Math.min(arr.length - 1, Math.floor(v * arr.length))];
const BARE = 0.34;   // this share of the customers wear no hat
// The colours buildPerson({ seed }) gives a customer, for their simple figure further off (crowd.js).
export function seedColors(seed) {
  const rv = draws(seed), hat = rv[7] >= BARE;
  return { shirt: pick(SHIRTS, rv[2]), pants: pick(PANTS, rv[3]), skin: pick(SKINS, rv[4]), hat, head: hat ? pick(HATS, rv[8]) : pick(HAIRS, rv[6]) };
}
export function buildPerson(opts = {}) {
  const was = _collect, refs = _collect = [];   // recs #8: the cache entries this person takes
  try {
    const p = buildPersonNow(opts);
    p.geoRefs = refs;
    return p;
  } finally { _collect = was; }
}
function buildPersonNow(opts) {
  const { seed = 0, staff = false, pocket = false } = opts;
  const rv = draws(seed);
  const height = 1 + (rv[0] * 2 - 1) * 0.08;
  const build = 0.92 + rv[1] * 0.2;
  const shirt = opts.shirt != null ? hexOf(opts.shirt) : pick(staff ? STAFF_SHIRTS : SHIRTS, rv[2]);
  const pants = opts.pants != null ? hexOf(opts.pants) : pick(PANTS, rv[3]);
  const skin = opts.skin != null ? hexOf(opts.skin) : pick(SKINS, rv[4]);
  const hairStyle = opts.regional ? 'short' : pick(['short', 'short', 'buzz', 'long', 'bald', 'short'], rv[5]);
  const hair = opts.regional ? 0x63534d : pick(HAIRS, rv[6]);
  let hatStyle = 'none', hatCol = pick(HATS, rv[8]);
  const hv = rv[7], ho = opts.hat;
  if (staff) { hatStyle = 'cap'; hatCol = typeof ho === 'number' ? ho : shirt; }   // round 11: a staff cap may be recoloured (hat: 0xRRGGBB)
  else if (ho === false) hatStyle = 'none';
  else if (typeof ho === 'string' && HAT_STYLES.has(ho)) hatStyle = ho;
  else if (ho != null && ho !== true) { hatStyle = 'cap'; hatCol = hexOf(ho); }
  else hatStyle = hv < BARE ? 'none' : hv < 0.66 ? 'cap' : hv < 0.78 ? 'visor' : hv < 0.9 ? 'bucket' : 'straw';
  if (opts.hatColor != null && hatStyle !== 'none') hatCol = hexOf(opts.hatColor);   // a named colour for a named style (Gary's green hat)
  const sleeve = rv[9] < 0.3 ? shirt : null;          // long sleeves on some
  const shorts = rv[10] < 0.18;
  const shoe = pick(SHOES, rv[11]);
  const bagCol = pick(BAGS, rv[12]);
  const iron = rv[13] < 0.5;

  const root = new THREE.Group();
  const body = new THREE.Group(); body.scale.setScalar(height); body.rotation.y = Math.PI; root.add(body);
  // Shorter silhouette, without moving the ground plane or the club's horizontal reach.
  if (pocket) body.scale.y *= 0.86;
  const rig = new THREE.Group(); body.add(rig);
  const mat = sharedMat();
  const mk = (geo, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  const bootMat = new THREE.MeshLambertMaterial({ vertexColors: true, color: bootHex(0) }), bootsP = [];   // fb2-washables: one tint per Rat, the geometry is shared
  const legs = {};
  for (const [s, key] of [[1, 'L'], [-1, 'R']]) {
    const hip = new THREE.Group(); hip.position.set(s * D.legGap, D.hipY, 0); rig.add(hip);
    const thigh = mk(thighGeo(pants), hip, 0, -D.TL / 2, 0);
    const knee = new THREE.Group(); knee.position.y = -D.TL; hip.add(knee);
    const shin = mk(pocket ? pocketShin(pants, staff ? 0x95542f : shoe) : shinGeo(pants, skin, shoe, shorts), knee, 0, -D.SL / 2, 0);
    if (pocket) { thigh.scale.set(1.4, 1.09, 1.4); hip.position.x *= 1.14; }
    legs[key] = { hip, knee, thigh, shin };
    const boot = new THREE.Mesh(pocket ? pocketBoot() : bootGeo(), bootMat);
    if (!pocket) boot.position.y = -D.SL / 2 - D.foot;
    boot.visible = false; shin.add(boot); bootsP.push(boot);
  }
  const pelvis = mk(pelvisGeo(pants), rig, 0, D.hipY, 0); pelvis.scale.set(build, 1, 1);
  const torso = new THREE.Group(); torso.position.y = D.hipY; rig.add(torso);
  const vest = opts.vest != null ? hexOf(opts.vest) : VEST;
  const chest = mk(pocket ? pocketChest(shirt, staff, vest, !staff && !opts.regional && rv[15] < 0.45) : torsoGeo(shirt, skin, !!staff, vest), torso); chest.castShadow = true;
  const bz = 0.62 * (0.95 + 0.1 * (build - 0.92) / 0.2);
  chest.scale.set(build, 1, bz);
  const head = new THREE.Group(); head.position.set(0, D.sY + 0.06, 0.01); torso.add(head);
  if (pocket) {
    head.scale.setScalar(2.48); head.position.y -= 0.09;
    pelvis.scale.set(build * 1.3, 1.24, 1.34);
  }
  const makeHead = pocket ? pocketHead : headGeo;
  const headMesh = mk(makeHead(skin, hairStyle, hair, hatStyle, hatCol), head);
  const personality = pick(['smile','laugh','grin'],rv[14]);
  if (pocket) faces ??= makeFaces();
  const face = pocket ? mk(faces[personality], headMesh) : null;
  const uniform = pocket && staff, low = !!opts.low;
  const capFace = headMesh.geometry;
  const plainFace = uniform ? pocketHead(skin, hairStyle === 'long' ? 'short' : hairStyle, hair, 'none', 0) : null;
  const hardHat = mk(uniform ? cached('workHat|' + low, () => workwear.hardHat(low)) : hardHatGeo(), head);
  const mattress = mk(uniform ? cached('quilt|' + low, () => workwear.mattress(low)) : mattressGeo(false), torso);
  const suitBody = mk(uniform ? cached('plate|' + shirt + low, () => workwear.breastplate(shirt, low)) : suitGeo(false, low), torso);
  const helmet = mk(uniform ? cached('helm|' + shirt + low, () => workwear.greatHelm(shirt, low)) : helmetGeo(shirt, low), head);
  hardHat.visible = mattress.visible = suitBody.visible = helmet.visible = false;
  const mkArm = s => ({
    up: mk(pocket ? cached('muniSleeve|' + shirt, () => paint(new THREE.CapsuleGeometry(0.083, 0.13, 3, 9), shirt)) : upperGeo(shirt), torso),
    fo: mk(pocket ? pocketForearm(skin, staff) : foreGeo(skin, sleeve), torso),
    UA: D.UA, FA: D.FA, shoulder: new THREE.Vector3(s * D.sX, D.sY, 0),
  });
  const armL = mkArm(1), armR = mkArm(-1);
  const club = mk(clubGeo(iron ? 'iron' : 'driver'), torso); club.visible = false;
  const bucket = mk(bucketGeo(), body); bucket.visible = false;
  const tube = mk(tubeGeo(), torso); tube.visible = false;
  const wand = mk(wandGeo(), torso); wand.visible = false;
  const karambit = skinnedKarambit(); torso.add(karambit); karambit.visible = false; karambit.scale.setScalar(2.2);   // fb4-tools: the karambit at 2.2x real size, so it reads across the range; fb4-skin: the same photo skin as first person
  const knife = skinnedStdKnife(); torso.add(knife); knife.visible = false; knife.scale.setScalar(2.2);   // fb4-knife2: the standard knife (the first tier), the same size and skin
  const pack = mk(uniform ? cached('washerPack|' + low, () => workwear.washerPack(low)) : packGeo(), torso, 0, 0.3, -0.2); pack.visible = false;   // fb2-washer: on the back (-z), under the head
  const bag = mk(bagGeo(bagCol), torso, 0.03, 0.3, -0.19); bag.rotation.set(-0.14, 0, 0.32); bag.visible = false;

  function fitWorkwear(person) {
    if (!uniform) return;
    const covered = person.suit || person.hard;
    headMesh.geometry = covered ? plainFace : capFace;
    chest.visible = !person.suit;
    pack.position.z = person.suit ? -0.32 : person.mat ? -0.368 : -0.25;
    if (person.mask) {
      person.mask.position.y = covered ? 0.233 : 0.222;
      person.mask.scale.setScalar(covered ? 1.06 : 0.94);
    }
  }
  const p = {
    root,
    parts: { body, rig, torso, head, headMesh, face, chest, hardHat, mattress, suitBody, helmet, pelvis, legL: legs.L, legR: legs.R, armL, armR, club, bucket, tube, wand, bag, knife, karambit, pack },
    carry: 'none', slash: -1, club: false, clubKind: iron ? 'iron' : 'driver',
    personality, joy: 0,
    height, build, pocket, sd: (hashStr(String(seed)) % 1000) / 1000,
    ball: new THREE.Vector3(),         // root-local ground point of the ball in address/swing
    anim: { mode: null, t: 0, time: 0, phase: 0, blend: 1, dur: 0.2, prev: null, from: newPose(), cur: newPose(), tgt: newPose() },
    armourImpact(kind) {
      if (!uniform) return;
      if (this.impact) {
        this.parts[this.impact].scale.setScalar(1);
        this.parts[this.impact].rotation.z = 0;
      }
      this.impact = kind === 'clang' || kind === 'suit' ? 'helmet' : kind === 'boing' || kind === 'mattress' ? 'mattress' : 'hardHat';
      this.impactTime = 0;
    },
    // The Hard hats upgrade: a yellow hard hat on this Rat, on the rigged model and on the classic fallback alike.
    setHardHat(on) {
      on = !!on;
      if (this.hard === on) return;
      this.hard = on;
      fitWorkwear(this);
      hardHat.visible = on && !this.puppet && !this.suit;
      if (this.puppet) {
        if (!this.rigHard) {
          const pup = this.puppet, K = 1 / pup.scale;
          const m = pup.attach('Head', new THREE.Mesh(hardHatGeo(), sharedMat()));
          m.scale.setScalar(1.12 * K); m.position.y = -0.03 * K; this.rigHard = m;
        }
        this.rigHard.visible = on && !this.suit;
      }
    },
    // fb3-vis: the dive gear row (personal): a mask up on the forehead, coloured by tier (0: none).
    setDive(tier) {
      tier = Math.max(0, Math.min(3, tier | 0));
      if (this.diveT === tier) return;
      this.diveT = tier;
      if (tier) {
        const geo = uniform ? cached('diveMask|' + tier + low, () => workwear.diveMask(MASK_HEX[tier], low)) : maskGeo(tier);
        if (!this.mask) { this.mask = new THREE.Mesh(geo, sharedMat()); head.add(this.mask); }
        else this.mask.geometry = geo;
      }
      if (this.mask) this.mask.visible = tier > 0 && !this.puppet;
      if (this.puppet && tier) {
        const K = 1 / this.puppet.scale;
        if (!this.rigMask) { this.rigMask = this.puppet.attach('Head', new THREE.Mesh(maskGeo(tier), sharedMat())); this.rigMask.scale.setScalar(1.12 * K); this.rigMask.position.y = -0.03 * K; }
        this.rigMask.geometry = maskGeo(tier);
      }
      if (this.rigMask) this.rigMask.visible = tier > 0;
      fitWorkwear(this);
    },
    // fb2-armour: the Mattresses upgrade, taped front and back (the rig carries its own on the Torso bone).
    setMattress(on) {
      on = !!on;
      if (this.mat === on) return;
      this.mat = on;
      fitWorkwear(this);
      mattress.visible = on && !this.puppet && !this.suit;
      if (this.puppet) {
        if (!this.rigMat) {
          const pup = this.puppet;
          const m = pup.attach('Torso', new THREE.Mesh(mattressGeo(true), sharedMat()));
          this.rigMat = m;
        }
        this.rigMat.visible = on && !this.suit;
      }
    },
    // fb2-knight: the Suits of armour upgrade. The suit replaces the mattress and the hard hat on the Rat (the helmet is the hat now).
    setSuit(on) {
      on = !!on;
      if (this.suit === on) return;
      this.suit = on;
      fitWorkwear(this);
      suitBody.visible = on && !this.puppet;
      helmet.visible = on && !this.puppet;
      hardHat.visible = !!this.hard && !on && !this.puppet;
      mattress.visible = !!this.mat && !on && !this.puppet;
      if (this.puppet) {
        if (!this.rigSuit) {
          const pup = this.puppet, K = 1 / pup.scale;
          this.rigSuit = pup.attach('Torso', new THREE.Mesh(suitGeo(true, !!opts.low), sharedMat()));
          this.rigHelm = pup.attach('Head', new THREE.Mesh(helmetGeo(shirt, !!opts.low), sharedMat()));
          this.rigHelm.scale.setScalar(1.15 * K); this.rigHelm.position.y = -0.03 * K;
        }
        this.rigSuit.visible = this.rigHelm.visible = on;
        if (this.rigHard) this.rigHard.visible = !!this.hard && !on;
        if (this.rigMat) this.rigMat.visible = !!this.mat && !on;
      }
    },
    setCarry(kind) {
      this.carry = ['picker', 'bucket', 'tube', 'wand', 'clubbag', 'knife', 'karambit'].includes(kind) ? kind : 'none';
      refresh(this);
    },
    // fb2-washables: the boots show the Rat's grime (0..3): yellow wellies to caked brown. On the Low tier a clean Rat wears none
    // (the shoes are merged in already): only muddy boots are drawn, so a clean crew pays no extra draw calls.
    setBoots(level, always = !opts.low, shoes = this.shoes ?? 0) {
      level = Math.max(0, Math.min(3, level | 0));
      const show = always || level > 0;
      if (this.bootLv === level && this.bootShow === show && this.bootShoes === shoes) return;
      this.bootLv = level; this.bootShow = show; this.bootShoes = shoes;
      bootMat.color.setHex(bootHex(level, shoes));
      for (const b of bootsP) b.visible = show && !this.puppet;
      if (this.puppet) this.rigBootsOn(show);
    },
    // fb3-vis: the Crew shoes row recolours the boots' clean colour (washrules.js SHOE_HEX).
    setShoes(tier) { tier = tier | 0; if (this.shoes === tier) return; this.shoes = tier; if (this.bootLv != null) this.setBoots(this.bootLv, this.bootShow || !opts.low, tier); },
    rigBootsOn(show) {
      const pup = this.puppet;
      if (!this.rigBoots) {
        const K = 1 / pup.scale;
        this.rigBoots = ['L', 'R'].map(s => { const m = pup.attach('Foot.' + s, new THREE.Mesh(bootGeo(), bootMat)); m.scale.setScalar(K); m.position.y = -pup.ankle; return m; });
      }
      for (const m of this.rigBoots) m.visible = show;
    },
    setPack(on) { on = !!on; if (pack.visible !== on) pack.visible = on; },   // fb2-washer: the backpack washer, on every Rat once the crew owns it
    swingKnife() { this.slash = 0; },   // fb2-washer: a knife swing (animatePerson advances it)
    setClub(on, kind) {
      this.club = !!on;
      if (kind === 'iron' || kind === 'driver') { this.clubKind = kind; club.geometry = clubGeo(kind); }
      this.ball.set(SWG[this.clubKind].z * this.height, 0, 0);
      refresh(this);
    },
  };
  root.userData.person = p;
  p.bootMat = bootMat;   // recs #8: releasePerson disposes it
  root.userData.height = (pocket ? 1.86 : 1.75) * height + (hatStyle === 'straw' || hatStyle === 'bucket' ? 0.03 : 0);   // for name tags
  p.ball.set(SWG[p.clubKind].z * height, 0, 0);
  // The rigged people (design/assets-people.md): only the ones that ask (opts.rig: a Rat, Gary), never customers or crowds.
  if (!pocket && opts.rig && !RIG_OFF) {
    p.rigSpec = { kind: opts.rig, shirt, pants, skin, hair, hatStyle, hatCol, staff, vest: opts.vest != null ? hexOf(opts.vest) : VEST };
    if (rigReady(opts.rig)) swapRig(p); else whenRigReady(() => swapRig(p));
  }
  animatePerson(p, 0, { mode: 'idle' });
  return p;
}

// ?classic, or ?models=off: no rigged people at all (the procedural ones, exactly as before)
export const RIG_DISABLED = () => RIG_OFF;   // tests
const RIG_OFF = typeof location !== 'undefined' && /[?&](classic|models=off)/.test(location.search);
// Swap a person's procedural body for the rigged model (once it has loaded): the body hides; the hat, the vest and every
// carried prop stay on the procedural groups, which still take the pose, and the puppet copies that pose onto the bones.
function swapRig(p) {
  if (p.puppet || !p.rigSpec) return;
  const s = p.rigSpec, pup = createPuppet(s.kind, s);
  if (!pup) return;
  p.puppet = pup;
  const { body, torso, chest, pelvis, legL, legR, armL, armR, headMesh } = p.parts;
  for (const m of [chest, pelvis, legL.thigh, legL.shin, legR.thigh, legR.shin, armL.up, armL.fo, armR.up, armR.fo]) m.visible = false;
  body.add(pup.holder);
  headMesh.visible = false;   // the procedural head; the hat is parented to the model's Head bone (the procedural groups sit at their own height in a seated pose)
  if (s.hatStyle !== 'none') {
    const hat = pup.attach('Head', new THREE.Mesh(hatGeo(s.hatStyle, s.hatCol), sharedMat()));
    const K = 1 / pup.scale;   // the hat geometry is in metres; the bone's frame is in the model's units
    hat.scale.setScalar(1.1 * K); hat.position.y = -0.03 * K;   // the rigged head is a little bigger
    p.hatLift = (k = 0) => { hat.position.y = (-0.03 + 0.1 * k) * K; hat.rotation.x = -0.35 * k; };
  }
  if (p.suit) p.setSuit(false), p.suit = false, p.setSuit(true);   // fb2-knight: asked for before the rig loaded
  if (p.mat) p.setMattress(false), p.mat = false, p.setMattress(true);   // fb2-armour: asked for before the rig loaded
  if (p.hard) p.setHardHat(false), p.hard = false, p.setHardHat(true);   // a hat asked for before the rig loaded
  if (p.diveT) { const t = p.diveT; p.diveT = 0; p.setDive(t); }   // fb3-vis: a dive mask asked for before the rig loaded
  if (p.bootShow) p.rigBootsOn(true);   // fb2-washables: boots asked for before the rig loaded
  if (s.staff) { const v = pup.attach('Torso', new THREE.Mesh(vestRigGeo(s.vest), sharedMat())); v.scale.set(1.12, 1, 0.86); v.position.z = 0.05; p.parts.vest = v; }
  if (p.anim.mode) applyPose(p, p.anim.cur);
}

// props' visibility depends on carry / club / mode; re-evaluate and re-pose now
function refresh(p) {
  if (p.anim.mode) applyPose(p, p.anim.cur);
}

// Stand a person at a ball (ground point) so their swing sends it toward target.
export function personAddress(p, ball, target) {
  const th = Math.atan2(-(target.x - ball.x), -(target.z - ball.z));
  p.root.rotation.set(0, th, 0);
  p.root.position.set(ball.x - p.ball.x * Math.cos(th), ball.y ?? 0, ball.z + p.ball.x * Math.sin(th));
  return p;
}

// ---------------------------------------------------------------- swing geometry (from golfers.js)
function swingGeom(club) {
  const Sc = new THREE.Vector3(0, D.hipY + D.sY * Math.cos(D.tilt), D.sY * Math.sin(D.tilt));
  const HR = 0.77 * REACH;
  const L = club + HR, dy = Sc.y - BALL_R;
  const z = Sc.z + Math.sqrt(Math.max(0.04, L * L - dy * dy));
  const Dv = new THREE.Vector3(0, BALL_R, z).sub(Sc);
  const hr = Dv.length() - club;
  Dv.normalize();
  return { Sc, D: Dv, HR: hr, B: new THREE.Vector3(-1, 0, 0), z };
}
const SWG = { iron: swingGeom(CLUB_LEN.iron), driver: swingGeom(CLUB_LEN.driver) };

// Swing timeline: a = hands' angle round the arc (+ back, - through), h = wrist cock.
const A_TOP = 2.3, A_FIN = -2.55, HINGE = 1.65;
function swingPose(k) {
  let a, h, f = 0;
  if (k < 0.1) { a = 0.05 * Math.sin(k / 0.1 * Math.PI * 2); h = 0; }
  else if (k < 0.42) { const u = (k - 0.1) / 0.32; a = A_TOP * (0.5 - 0.5 * Math.cos(u * Math.PI)); h = HINGE * smooth(0.05, 0.75, u); }
  else if (k < 0.46) { a = A_TOP; h = HINGE; }
  else if (k < SWING_IMPACT) { const u = (k - 0.46) / (SWING_IMPACT - 0.46); a = A_TOP * (1 - u * u); h = HINGE * (1 - u * u * u); }
  else if (k < 0.74) { const u = (k - SWING_IMPACT) / (0.74 - SWING_IMPACT); f = 1 - (1 - u) * (1 - u); a = A_FIN * f; h = -HINGE * Math.pow(f, 0.7); }
  else { f = 1; a = A_FIN; h = -HINGE; }
  return { a, h, f };
}

// ---------------------------------------------------------------- math + rig helpers
const TAU = Math.PI * 2;
const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;
const pulse = (a, b, c, d, x) => smooth(a, b, x) * (1 - smooth(c, d, x));
const _up = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _e = new THREE.Vector3(), _p = new THREE.Vector3();
const _T = new THREE.Vector3(), _Pole = new THREE.Vector3();
const _co = new THREE.Vector3(), _cd = new THREE.Vector3(), _cf = new THREE.Vector3(), _tL = new THREE.Vector3(), _tR = new THREE.Vector3();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _m = new THREE.Matrix4(), _ti = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _tqi = new THREE.Quaternion(), _eu = new THREE.Euler();
const _hp = new THREE.Vector3(0, D.hipY, 0), _one = new THREE.Vector3(1, 1, 1), _qs = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qId = new THREE.Quaternion();

function seg(mesh, a, b, len) {
  mesh.position.lerpVectors(a, b, 0.5);
  _v.subVectors(b, a); const d = _v.length();
  mesh.quaternion.setFromUnitVectors(_up, _v.divideScalar(d || 1));
  mesh.scale.set(1, d / len, 1);
}
// Two-bone arm in torso space: shoulder -> T, elbow bends toward pole.
function solveArm(arm, T, pole) {
  const S = arm.shoulder, UA = arm.UA, FA = arm.FA;
  _w.subVectors(T, S); const d = _w.length(); _w.divideScalar(d || 1);
  if (d >= UA + FA - 1e-4) _e.copy(S).addScaledVector(_w, d * UA / (UA + FA));
  else {
    const along = (UA * UA - FA * FA + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UA * UA - along * along));
    _p.copy(pole).addScaledVector(_w, -pole.dot(_w)).normalize();
    _e.copy(S).addScaledVector(_w, along).addScaledVector(_p, h);
  }
  seg(arm.up, S, _e, UA); seg(arm.fo, _e, T, FA);
}
// Club pivot at origin, shaft along dir (grip -> head), face normal roughly toward face.
function orientClub(club, origin, dir, face) {
  club.position.copy(origin);
  _y.copy(dir).negate().normalize();
  _z.copy(face).addScaledVector(_y, -face.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  club.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
// how far a foot's lowest point (ankle, or toe / heel once the foot pitches with the shin) sits above the ground
const liftOf = (a, k, hz) => {
  const b = a + k, ank = (D.TL + D.SL) - (D.TL * Math.cos(a) + D.SL * Math.cos(b)) * Math.cos(hz);
  return ank - (b > 0 ? 0.12 * Math.sin(b) : -0.05 * Math.sin(b));
};
function glance(t, seed) {
  const p = (t * 0.16 + seed) % 1;
  return smooth(0.12, 0.2, p) * (1 - smooth(0.32, 0.4, p)) - smooth(0.6, 0.68, p) * (1 - smooth(0.8, 0.88, p));
}

// ---------------------------------------------------------------- pose
// A pose is a flat bag of numbers so blending between modes is one lerp loop.
// Hand targets, poles and the club are in TORSO space; everything else is joint angles.
const KEYS = ['yaw', 'pitch', 'roll', 'rx', 'ry', 'fix', 'bg', 'br',
  'lhx', 'lhy', 'lhz', 'lkx', 'rhx', 'rhy', 'rhz', 'rkx',
  'tx', 'ty', 'tz', 'hx', 'hy', 'hz',
  'alx', 'aly', 'alz', 'arx', 'ary', 'arz', 'plx', 'ply', 'plz', 'prx', 'pry', 'prz',
  'cox', 'coy', 'coz', 'cdx', 'cdy', 'cdz', 'cfx', 'cfy', 'cfz', 'bsx', 'bsz'];
function newPose() { const o = {}; for (const k of KEYS) o[k] = 0; return o; }
function copyPose(dst, src) { for (const k of KEYS) dst[k] = src[k]; }
const setV = (P, pre, x, y, z) => { P[pre + 'x'] = x; P[pre + 'y'] = y; P[pre + 'z'] = z; };

function rest(P) {
  for (const k of KEYS) P[k] = 0;
  P.fix = 1; P.lhz = D.stance; P.rhz = -D.stance;
  setV(P, 'al', D.sX + 0.04, D.sY - 0.52, 0.03); setV(P, 'ar', -(D.sX + 0.04), D.sY - 0.52, 0.03);
  setV(P, 'pl', 0.5, -0.3, -1); setV(P, 'pr', -0.5, -0.3, -1);
}
function idleMotion(P, T, sd, k) {
  const w = T * 0.5 + sd * 6;
  P.br = Math.sin(T * 1.7 + sd * 3);
  P.roll = 0.022 * Math.sin(w) * k; P.rx = 0.012 * Math.sin(w + 1) * k;
  P.lhx = 0.02 * Math.sin(w) * k; P.rhx = -P.lhx;
  P.tx = (0.02 + 0.012 * Math.sin(T * 1.7)) * k; P.hx = -0.02 * k; P.hy = 0.35 * glance(T, sd) * k;
  P.alz += 0.01 * Math.sin(T * 1.7 + 1); P.arz += 0.01 * Math.sin(T * 1.7 + 2);
  P.bsx = 0.03 * Math.sin(T * 1.7); P.bsz = 0.02 * Math.sin(T * 1.3);
}

// Address / swing: hands and club ride the arc to the ball (golfers.js), then are
// converted from rig space to torso space so the blend works the same as any pose.
function swingFill(P, p, k, wag) {
  const G = SWG[p.clubKind], { a: a0, h, f } = swingPose(k), a = a0 + wag;
  P.yaw = -Math.PI / 2;                                   // side-on: ball at root +x, shot to root -z
  const shift = 0.06 * smooth(0.42, 0.6, k) - 0.02 * smooth(0.1, 0.4, k);
  P.rx = shift;
  P.lhx = P.rhx = -0.16; P.lhz = D.stance + 0.06; P.rhz = -(D.stance + 0.06); P.lkx = 0.32; P.rkx = 0.32;
  P.rkx += 0.6 * f; P.rhx -= 0.12 * f; P.rhy = -0.55 * f;  // trail knee kicks in on the follow-through
  const drop = liftOf(P.lhx, P.lkx, P.lhz);
  P.ry = -drop; P.fix = 0;
  const turn = a > 0 ? -1.4 * (a / A_TOP) : 1.6 * (a / A_FIN);
  P.tx = lerp(D.tilt, 0.06, smooth(SWING_IMPACT, 0.85, k)); P.ty = turn; P.tz = a > 0 ? 0.1 * (a / A_TOP) : -0.2 * (a / A_FIN);
  P.hy = -turn * 0.8 * (1 - f) + 0.3 * f; P.hx = lerp(0.22, -0.18, f);
  const b = a + h;
  _co.copy(G.Sc).addScaledVector(G.D, G.HR * Math.cos(a)).addScaledVector(G.B, G.HR * Math.sin(a));
  _cd.copy(G.D).multiplyScalar(Math.cos(b)).addScaledVector(G.B, Math.sin(b));
  _cf.copy(G.D).multiplyScalar(Math.sin(b)).addScaledVector(G.B, -Math.cos(b));
  _co.x -= shift; _co.y += drop;                          // hands stay on the arc to the ball, not the weight shift
  _tL.copy(_co).addScaledVector(_cd, 0.045); _tR.copy(_co).addScaledVector(_cd, 0.125);
  _tq.setFromEuler(_eu.set(P.tx, P.ty, P.tz)); _tqi.copy(_tq).invert();
  _ti.compose(_hp, _tq, _one).invert();
  _tL.applyMatrix4(_ti); _tR.applyMatrix4(_ti); _co.applyMatrix4(_ti);
  _cd.applyQuaternion(_tqi); _cf.applyQuaternion(_tqi);
  setV(P, 'al', _tL.x, _tL.y, _tL.z); setV(P, 'ar', _tR.x, _tR.y, _tR.z);
  setV(P, 'pl', 0.3, -1, 0); setV(P, 'pr', -0.3, -1, 0);
  setV(P, 'co', _co.x, _co.y, _co.z); setV(P, 'cd', _cd.x, _cd.y, _cd.z); setV(P, 'cf', _cf.x, _cf.y, _cf.z);
}

function computePose(p, P, mode, st, A) {
  rest(P);
  const t = A.t, T = A.time, sd = p.sd, sX = D.sX, sY = D.sY;
  let clubSet = false, mv = 0, sp = 0, ph = A.phase;
  if (mode === 'walk' || mode === 'carry') { sp = Math.max(0, st?.speed ?? 1.4); mv = smooth(0.03, 0.5, sp); }
  if (mode === 'idle' || mv < 1 && (mode === 'walk' || mode === 'carry')) idleMotion(P, T, sd, mode === 'idle' ? 1 : 1 - mv);

  if (p.pocket && mode === 'idle') {
    P.alx += 0.064; P.arx -= 0.064;
    P.hz = Math.sin(T * 1.65 + sd * 6) * 0.045;
  }
  if (mode === 'walk' || mode === 'carry') {
    const ampK = Math.min(1.25, sp / 1.4), sL = Math.sin(ph), cL = Math.cos(ph);
    const hipAmp = Math.min(0.8, 0.4 * Math.pow(Math.max(sp, 0.05) / 1.4, 0.7)) * mv;
    P.lhx = -hipAmp * sL; P.rhx = hipAmp * sL;
    const kA = Math.min(1.2, 0.45 + 0.22 * sp);
    P.lkx = (0.08 + kA * Math.pow(Math.max(0, cL), 0.8) + 0.25 * Math.max(0, -sL)) * mv;
    P.rkx = (0.08 + kA * Math.pow(Math.max(0, -cL), 0.8) + 0.25 * Math.max(0, sL)) * mv;
    P.tx = (0.04 + 0.018 * sp + 0.05 * clamp01((sp - 2) / 2)) * mv; P.ty = 0.13 * sL * ampK * mv;
    P.hx = -P.tx * 0.7; P.hy = -P.ty * 0.8; P.roll = 0.015 * Math.sin(ph) * mv;
    if (p.pocket) {
      P.ry += 0.043 * sL * sL * mv;
      P.tz = 0.066 * cL * mv;
      P.hz = -0.085 * cL * mv;
    }
    const phi = Math.min(0.8, 0.18 + 0.2 * sp) * mv, bend = clamp01((sp - 1.6) / 2.4);
    for (const [pre, f, s] of [['al', -sL, 1], ['ar', sL, -1]]) {
      const rr = 0.52 - 0.14 * Math.max(0, f) * (0.4 + bend) - 0.14 * bend * mv, ang = f * phi;
      setV(P, pre, s * (sX + (p.pocket ? 0.1 : 0.04)), sY - rr * Math.cos(ang), rr * Math.sin(ang) + 0.02);
    }
    P.bsx = -0.12 * sL * ampK * mv + 0.03 * Math.sin(T * 1.7) * (1 - mv); P.bsz = 0.05 * Math.sin(ph * 2) * mv;
  } else if (mode === 'address' || mode === 'swing') {
    const k = mode === 'swing' ? clamp01(st?.k ?? 0) : 0;
    swingFill(P, p, k, mode === 'address' ? 0.035 * Math.sin(t * 3.2) * smooth(0.3, 0.8, t) : 0);
    P.br = Math.sin(T * 1.7) * 0.5;
    clubSet = true;
  } else if (mode === 'knocked') {
    P.fix = 0; P.pitch = -Math.PI / 2; P.ry = p.pocket ? 0.255 : 0.13; P.br = Math.sin(T * 2.2) * 0.6;
    P.lhx = P.rhx = 0.05; P.lhz = 0.13; P.rhz = -0.13; P.lkx = 0.12 + 0.04 * Math.sin(T * 3); P.rkx = 0.1;
    P.hx = -0.18; P.hy = 0.25 * Math.sin(T * 1.4); P.tz = 0.04;
    setV(P, 'al', sX + 0.5, sY - 0.1, -0.05); setV(P, 'ar', -(sX + 0.5), sY - 0.1, -0.05);
  } else if (mode === 'cheer') {
    const per = 0.7, u = (t % per) / per, hop = Math.sin(Math.PI * u), pump = Math.sin(TAU * u);
    P.fix = 0; P.ry = 0.16 * hop; P.lhx = P.rhx = -0.3 * hop; P.lkx = P.rkx = 0.1 + 0.7 * hop;
    P.br = Math.sin(T * 6); P.tx = -0.06; P.ty = 0.1 * Math.sin(t * TAU / (per * 2)); P.hx = -0.25;
    setV(P, 'al', sX + 0.26, sY + 0.4 + 0.1 * pump, 0.06); setV(P, 'ar', -(sX + 0.26), sY + 0.4 - 0.1 * pump, 0.06);
    setV(P, 'pl', 0.8, -0.5, 0); setV(P, 'pr', -0.8, -0.5, 0);
  } else if (mode === 'sulk') {
    // refused: slump, shake the head, kick at the dirt now and then
    const u = (t % 1.6) / 1.6, kick = smooth(0.55, 0.65, u) * (1 - smooth(0.72, 0.84, u));
    P.br = Math.sin(T * 1.1) * 0.7; P.tx = 0.2; P.hx = 0.5; P.hy = 0.4 * Math.sin(t * 3.4) * smooth(0, 0.4, t); P.roll = 0.02 * Math.sin(T * 0.9);
    P.rhx = -0.5 * kick; P.rkx = 0.12 + 0.35 * kick; P.lhz = D.stance + 0.04;
    setV(P, 'al', sX + 0.02, sY - 0.5, 0.0); setV(P, 'ar', -(sX + 0.02), sY - 0.5, 0.0);
  } else if (mode === 'sit') {
    // seated, thighs forward and shins down, hands on the wheel; salute lifts the right hand to the brim, notes to the clipboard
    const k1 = clamp01(st?.salute ?? 0), k2 = clamp01(st?.notes ?? 0);
    P.lhx = P.rhx = -1.45; P.lkx = P.rkx = 1.5; P.lhz = 0.06; P.rhz = -0.06; P.tx = 0.05; P.hx = -0.05; P.br = Math.sin(T * 1.4) * 0.5;
    setV(P, 'al', sX + 0.02, sY - 0.3, 0.4); setV(P, 'ar', -(sX + 0.02), sY - 0.3, 0.4);
    setV(P, 'pl', 0.5, -0.3, -1); setV(P, 'pr', -0.6, -0.3, -1);
    if (st?.regional) {
      const { talk, glance, stroke, flourish, bounce } = st;
      P.tx += 0.056*k2 - 0.12*k1 + 0.1*talk;
      P.ty = glance * 0.32;
      P.tz = 0.12*glance + 0.15*flourish;
      P.ry += bounce;
      P.hx = 0.21*k2 - 0.12*k1 - 0.18*talk;
      P.hy = glance*0.83;
      P.hz = -0.21*glance + 0.19*flourish + 0.12*talk;
      const reach = Math.max(k1,k2);
      setV(P,'al',lerp(0.21,0.34,k2),0.2+0.33*k2,0.48-0.035*k2);
      setV(P,'ar',-0.21-0.105*k1+(0.31+stroke*0.075)*k2,
        0.2+0.695*k1+(0.39+0.035*stroke)*k2,0.48-0.21*k1-0.085*k2);
      setV(P,'pr',-0.65-0.7*reach,-0.3+0.35*k1,-0.6);
    } else if (k1 > 0) { setV(P, 'ar', lerp(-(sX + 0.02), -0.1, k1), lerp(sY - 0.3, sY + 0.44, k1), lerp(0.4, 0.17, k1)); setV(P, 'pr', -1, 0.1, -0.2); P.hx = -0.05 - 0.1 * k1; }
    if (!st?.regional && k2 > 0) { setV(P, 'ar', lerp(-(sX + 0.02), -0.06, k2), lerp(sY - 0.3, sY - 0.02, k2), lerp(0.4, 0.3, k2)); setV(P, 'pr', -0.8, -0.2, -0.3); P.hx = 0.3 * k2; }
  } else if (mode === 'facepalm') {
    const u = t % 3.2, sh = smooth(0.6, 0.9, u) * (1 - smooth(2.2, 2.5, u));
    P.br = Math.sin(T * 1.2) * 0.5; P.tx = 0.15; P.hx = 0.3; P.hy = 0.22 * Math.sin(t * 3) * sh; P.roll = 0.03 * Math.sin(T * 0.8);
    setV(P, 'ar', -0.02, sY + 0.152 + 0.008 * Math.sin(t * 6) * sh, 0.21);
    setV(P, 'pr', -1, -0.7, 0);
    setV(P, 'al', sX + 0.08, sY - 0.5, 0.06);
  }

  // props held in the hands (only while the arm is just carrying, not swinging or cheering)
  const carrying = mode === 'idle' || mode === 'walk' || mode === 'carry';
  const holdL = (mode === 'carry' || p.carry === 'bucket') && (carrying || mode === 'facepalm' || mode === 'sulk');
  const holdR = (p.club || p.carry === 'tube' || p.carry === 'wand' || p.carry === 'knife' || p.carry === 'karambit') && carrying;
  if (p.carry === 'picker' && (mode === 'walk' || mode === 'idle')) {
    P.tx += 0.18;
    P.hx -= 0.14;
  }
  if (holdL) setV(P, 'al', sX + (p.pocket ? 0.15 : 0.05), sY - 0.54, 0.04 + 0.03 * Math.sin(ph) * mv);
  if (holdR) { setV(P, 'ar', p.pocket ? -0.33 : -0.25, sY - 0.44, 0.13); setV(P, 'pr', -0.6, -0.3, -1); }
  if (!clubSet) {                                         // club follows the right hand, shaft down and forward
    setV(P, 'co', P.arx, P.ary, P.arz); setV(P, 'cd', 0, -0.8, 0.6); setV(P, 'cf', 1, 0, 0);
  }
  P.bg = (mode === 'address' || mode === 'swing' || mode === 'knocked' || mode === 'cheer') ? 1 : 0;
}

const _grip = new THREE.Matrix4();
const _hv = new THREE.Vector3(), _gv = new THREE.Vector3(-0.4, 0.37, 0.18);
function applyPose(p, P) {
  const { body, rig, torso, head, chest, pelvis, legL, legR, armL, armR, club, bucket, tube, wand, bag, knife, karambit } = p.parts;
  body.rotation.y = Math.PI + P.yaw;
  rig.rotation.set(P.pitch, 0, P.roll);
  legL.hip.rotation.set(P.lhx, P.lhy, P.lhz); legL.knee.rotation.x = P.lkx;
  legR.hip.rotation.set(P.rhx, P.rhy, P.rhz); legR.knee.rotation.x = P.rkx;
  torso.rotation.set(P.tx, P.ty, P.tz); head.rotation.set(P.hx, P.hy, P.hz);
  const lift = Math.min(liftOf(P.lhx, P.lkx, P.lhz), liftOf(P.rhx, P.rkx, P.rhz));
  rig.position.set(P.rx, P.ry - P.fix * lift, 0);
  chest.scale.set(p.build * (1 + 0.015 * P.br), 1 + 0.012 * P.br, (p.pocket ? 0.84 : 0.62) * (0.95 + 0.1 * (p.build - 0.92) / 0.2) * (1 + 0.03 * P.br));
  if (p.carry === 'picker' && (p.anim.mode === 'walk' || p.anim.mode === 'idle')) {
    // The handle lives in root space. Reverse the current pose so the hands
    // stay on the bar as the torso turns and bobs through the stride.
    body.updateMatrix(); rig.updateMatrix(); torso.updateMatrix();
    _grip.multiplyMatrices(body.matrix, rig.matrix).multiply(torso.matrix).invert();
    solveArm(armL, _T.set(-0.245, 1.03, -0.55).applyMatrix4(_grip), _Pole.set(0.45, -1, -0.2));
    solveArm(armR, _T.set(0.245, 1.03, -0.55).applyMatrix4(_grip), _Pole.set(-0.45, -1, -0.2));
  } else {
    solveArm(armL, _T.set(P.alx, P.aly, P.alz), _Pole.set(P.plx, P.ply, P.plz));
    solveArm(armR, _T.set(P.arx, P.ary, P.arz), _Pole.set(P.prx, P.pry, P.prz));
  }

  const shown = p.club, grounded = p.anim.mode === 'address' || p.anim.mode === 'swing';
  club.visible = shown;
  if (shown) orientClub(club, _co.set(P.cox, P.coy, P.coz), _cd.set(P.cdx, P.cdy, P.cdz), _cf.set(P.cfx, P.cfy, P.cfz));
  const free = !shown && !grounded;
  tube.visible = p.carry === 'tube' && free; wand.visible = p.carry === 'wand' && free; bag.visible = p.carry === 'clubbag';
  if (tube.visible) { tube.position.set(P.arx, P.ary + 0.05, P.arz); tube.rotation.set(-0.1, 0, 0.05); }
  if (wand.visible) { wand.position.set(P.arx, P.ary, P.arz); wand.rotation.set(-0.35, 0, 0.04); }
  karambit.visible = p.carry === 'karambit' && free;
  knife.visible = p.carry === 'knife' && free;
  if (knife.visible) {   // fb4-knife2: the standard knife, forward grip (blade up and forward); a swing is a straight stab (p.slash 0..1)
    const k = p.slash >= 0 ? Math.sin(p.slash * Math.PI) : 0;
    knife.position.set(P.arx, P.ary + 0.03 * k, P.arz + 0.22 * k); knife.rotation.set(0.9 + 0.5 * k, 0.5, 0);   // turned so the blade shows its face to someone in front
  }
  if (karambit.visible) {   // fb4-tools: the karambit, reverse grip (ring up, claw down and forward); a swing is a hooked slash (p.slash 0..1)
    const k = p.slash >= 0 ? Math.sin(p.slash * Math.PI) : 0, h = p.slash >= 0 ? Math.sin(p.slash * Math.PI * 2) : 0;
    karambit.position.set(P.arx - 0.1 * k, P.ary + 0.02 + 0.05 * k, P.arz + 0.12 * k); karambit.rotation.set(0.3 + 0.9 * k, -0.45 + 0.8 * k, -0.2 - 0.6 * h);   // turned so the claw shows its face, not its edge, to someone in front
  }

  bucket.visible = p.carry === 'bucket';
  if (bucket.visible) {                                    // hangs from the left hand, or sits on the ground
    torso.updateMatrix(); rig.updateMatrix();
    _hv.set(P.alx, P.aly, P.alz).applyMatrix4(torso.matrix).applyMatrix4(rig.matrix);
    bucket.position.lerpVectors(_hv, _gv, P.bg);
    _qb.setFromEuler(_eu.set(P.bsx, 0, P.bsz));            // bucket lives in body space: upright, plus its pendulum sway
    bucket.quaternion.copy(_qb).slerp(_qId, P.bg);
  }
  if (p.puppet) p.puppet.apply(p, P);   // the rigged body copies this pose onto its bones
}

// ---------------------------------------------------------------- animate
const MODES = new Set(['idle', 'walk', 'carry', 'address', 'swing', 'knocked', 'cheer', 'facepalm', 'sulk', 'sit']);

// state: { mode: 'idle' } | { mode: 'walk'|'carry', speed } | { mode: 'address' } | { mode: 'swing', k }
//      | { mode: 'knocked' } | { mode: 'cheer' } | { mode: 'facepalm' } | { mode: 'sulk' }
//      | { mode: 'sit', salute: 0..1, notes: 0..1 }   (design/assets-people.md: Gary in his cart: hands on the wheel, the salute to the brim, his clipboard up)
export function animatePerson(p, dt, state = { mode: 'idle' }) {
  const A = p.anim;
  dt = Math.min(Math.max(dt || 0, 0), 0.1);
  if (p.impact) {
    p.impactTime += dt;
    const k = Math.min(1, p.impactTime / 0.38);
    const bounce = Math.sin(k * Math.PI * 4) * (1 - k) ** 2;
    const gear = p.parts[p.impact];
    if (p.impact === 'mattress') gear.scale.set(1 + 0.1 * bounce, 1 - 0.16 * bounce, 1 + 0.13 * bounce);
    else gear.rotation.z = bounce * 0.16;
    if (k === 1) p.impact = null;
  }
  let mode = state?.mode ?? 'idle';
  if (!MODES.has(mode)) mode = 'idle';
  if (mode !== A.mode) {
    if (A.mode === null) A.blend = 1;
    else { copyPose(A.from, A.cur); A.blend = 0; }
    A.prev = A.mode; A.mode = mode; A.t = 0;
    A.dur = mode === 'address' ? 0.4 : A.prev === 'knocked' ? 0.5 : mode === 'knocked' ? 0.25 : 0.2;
  }
  A.t += dt; A.time += dt;
  if (p.slash >= 0) p.slash = p.slash + dt / 0.28 >= 1 ? -1 : p.slash + dt / 0.28;   // fb2-washer: the knife swing (hand.js KNIFE.ANIM)
  if (mode === 'walk' || mode === 'carry') A.phase += dt * (0.35 + 0.45 * Math.max(0, state?.speed ?? 1.4)) * TAU;
  computePose(p, A.tgt, mode, state, A);
  if (p.parts.face) {
    p.joy = Math.max(0, p.joy - dt);
    const blink = A.time > 0.2 && (A.time + p.sd * 4) % (3 + p.sd * 2) < 0.12;
    let mood = p.personality;
    if (mode === 'knocked' || p.impact) mood = 'bonk';
    else if (state?.dizzy) mood = 'dizzy';
    else if (mode === 'sulk' || mode === 'facepalm') mood = 'sulk';
    else if (mode === 'cheer' || p.joy > 0) mood = 'joy';
    else if (mode === 'address' || mode === 'swing') mood = state?.k > SWING_IMPACT ? 'grin' : 'focus';
    else if (blink) mood = 'blink';
    else if (state?.speed > 3.5) mood = 'laugh';
    p.parts.face.geometry = faces[state?.regional ? state.expression ?? mood : mood];
    if (!state?.reduceMotion && mode === 'idle') {
      const glance = Math.max(0, Math.sin(A.time * 1.25 + p.sd * TAU)) ** 4;
      A.tgt.hy += (p.sd < 0.5 ? -0.33 : 0.33) * glance;
      A.tgt.hz += (p.personality === 'grin' ? -0.11 : 0.08) * glance;
      if (mood === 'joy') A.tgt.hx -= 0.21 * Math.sin(p.joy * Math.PI);
    }
  }
  A.blend = Math.min(1, A.blend + dt / A.dur);
  const e = A.blend * A.blend * (3 - 2 * A.blend);
  for (const k of KEYS) A.cur[k] = A.from[k] + (A.tgt[k] - A.from[k]) * e;
  applyPose(p, A.cur);
}

// The driver stays in the seat pose. Bake only the visible parts when the
// occupant or their look changes, so a moving cart adds one draw per driver.
export function seatedWorker(options, hardHat, mattress = false, suit = false) {
  const person = buildPerson({ ...options, pocket: true, staff: true });
  person.setHardHat(hardHat);
  person.setMattress(mattress);
  person.setSuit(suit);
  // Tuck the crest back under the cart roof.
  if (suit) person.parts.helmet.scale.y = 0.92;
  person.anim.mode = null;
  animatePerson(person, 0, { mode: 'sit' });
  person.root.scale.setScalar(0.92 / person.height);
  person.root.position.set(0, 0.56, 0.21);
  person.root.updateMatrixWorld(true);
  const parts = [];
  person.root.traverseVisible(o => {
    if (o.isMesh) parts.push(o.geometry.clone().applyMatrix4(o.matrixWorld));
  });
  releasePerson(person);
  return new THREE.Mesh(merge(parts), sharedMat());
}
