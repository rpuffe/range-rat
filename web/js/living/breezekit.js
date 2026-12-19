// The Living World: breeze. The shapes and shaders (the rules are in breezerules.js).
//
// Everything that moves with the wind moves in a vertex shader from a few shared uniforms (time, a smoothed wind, a
// gust), so a frame writes no matrices for the leaves, the ripples, the lily pads, the sprinkler spray, the bunting or
// the flowers, and one gust visibly goes through all of them at once. Vehicles, props and the sky are small toy pools
// moved a few times a second. Costs: leaves 1 draw, ripples/dust 1, lilies 1, fish 1 while jumping, spray 1, one
// vehicle, one prop, one sky thing: never more than 8 at once at any venue.
import * as THREE from 'three';
import { sculpt, makePool, PAL } from './toykit.js';
import { LEAF_N, RIPPLES, FISH, DEVILS, LILIES, leafSeed, rippleSpot, fishAt, lilySpot, devilSpot } from './breezerules.js';

export const makeUniforms = () => ({
  uT: { value: 0 }, uGust: { value: 0 }, uK: { value: 0.3 }, uCalm: { value: 0 }, uAct: { value: 0.3 }, uDust: { value: 0 },
  uDir: { value: new THREE.Vector2(0, 1) },
});
// An InstancedMesh whose per-instance numbers are attributes the shader reads (its matrices stay unused and are never written).
const instMesh = (geo, n, defs, mat, name) => {
  for (const [a, size] of defs) geo.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size));
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.name = name; return mesh;
};
const shaderMat = (U, vertex, fragment, extra = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: vertex, fragmentShader: fragment, ...extra });
const flat = 'varying vec4 vC; void main() { gl_FragColor = vC; }';

// ---- the sway patch: bunting, flower boxes, scenery flowers --------------------------------------------------------
// decl/body are GLSL added to a built-in material's vertex shader; the offset is added to `transformed`, so it rides on
// top of anything else that moves the vertices (the bunting's celebration rewrites positions on the CPU).
export function patchSway(mat, U, key, decl, body) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = U.uT; sh.uniforms.uG = U.uGust;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform float uG;\n' + decl)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + body);
  };
  mat.customProgramCacheKey = () => 'breeze-' + key;
  mat.needsUpdate = true;
}
export const BUNTING = {
  decl: 'attribute float aTip;',
  body: 'float f = aTip * uG; transformed.z += f * (0.16 + 0.22 * sin(uT * 5.3 + position.x * 1.7)); transformed.x += f * 0.12 * sin(uT * 4.1 + position.x * 2.3); transformed.y += f * 0.07 * sin(uT * 6.1 + position.x);',
};
export const FLOWER_BOX = {   // only the blooms (above the box's rim) nod, a little out of step from one bed to the next
  decl: '',
  body: '#ifdef USE_INSTANCING\nfloat ph = instanceMatrix[3].x * 0.7;\n#else\nfloat ph = 0.0;\n#endif\nfloat w = smoothstep(0.42, 0.8, position.y) * uG; transformed.x += w * 0.06 * sin(uT * 2.9 + ph + position.x * 3.0); transformed.z += w * 0.04 * sin(uT * 2.3 + ph);',
};
export const SCENERY_FLOWER = {
  decl: '',
  body: '#ifdef USE_INSTANCING\nfloat ph = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.6;\n#else\nfloat ph = 0.0;\n#endif\ntransformed.x += uG * 0.07 * sin(uT * 2.7 + ph); transformed.z += uG * 0.05 * sin(uT * 2.1 + ph * 1.3); transformed.y += uG * 0.015 * sin(uT * 4.0 + ph);',
};
// Bunting: mark which vertex of each triangle is the hanging tip (the lowest), once.
export function tagTips(geo) {
  if (geo.attributes.aTip) return;
  const P = geo.attributes.position, tip = new Float32Array(P.count);
  for (let i = 0; i + 2 < P.count; i += 3) { let lo = i; for (let j = i + 1; j < i + 3; j++) if (P.getY(j) < P.getY(lo)) lo = j; tip[lo] = 1; }
  geo.setAttribute('aTip', new THREE.BufferAttribute(tip, 1));
}

// ---- the leaves -------------------------------------------------------------------------------------------------------
// One leaf is a flat diamond (two triangles) lying in the XZ plane, so a landed leaf is simply untilted. The flight is a
// function of the leaf's age in its cycle: it lets go, falls at its own pace, drifts with the (smoothed) wind and wobbles
// across it, tumbles until it lands, lies a while and shrinks away. A leaf only flies while the breeze is above its threshold.
const LEAF_VS = `
attribute vec4 aA; attribute vec4 aB; attribute vec3 aC;
uniform float uT, uK, uGust, uCalm, uAct; uniform vec2 uDir; varying vec3 vCol;
mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 rz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
mat3 ry(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
void main() {
  float per = aA.w, cyc = uT / per + aB.x, cid = floor(cyc), age = fract(cyc) * per;
  vec2 org = aA.xy + vec2(sin(cid * 12.9 + aB.x * 78.2), cos(cid * 4.1 + aB.y * 57.0)) * 3.0;
  float fall = 0.5 + 0.5 * fract(aB.x * 7.0), tLand = aA.z / fall, t = min(age, tLand);
  float air = 1.0 - smoothstep(tLand - 0.8, tLand, age), calmK = mix(1.0, 0.3, uCalm);
  float sp = (0.6 + 2.6 * uK) * (0.6 + 0.8 * fract(aB.x * 3.1)) * calmK;
  vec2 perp = vec2(-uDir.y, uDir.x);
  float wob = sin(t * (2.0 + uGust * 3.0) + aB.x * 40.0) * (0.4 + 1.4 * uGust) * air * (1.0 - uCalm);
  vec2 xz = org + uDir * sp * t + perp * wob;
  float y = max(0.04, aA.z - fall * t + 0.25 * sin(t * 2.3 + aB.x * 20.0) * air * (1.0 - uCalm));
  float s = aB.y * smoothstep(0.0, 0.6, age) * (1.0 - smoothstep(per * 0.78, per * 0.9, age)) * smoothstep(aB.z, aB.z + 0.1, uAct);
  float a = (t * aB.w * 3.5 + aB.x * 6.0) * (1.0 - uCalm);
  vec3 p = position * s;
  p = ry(aB.x * 6.28 + a * 0.3) * p; p = rx(air * sin(a) * 1.2) * p; p = rz(air * 0.6 * sin(a * 0.7)) * p;
  vCol = aC; gl_Position = projectionMatrix * modelViewMatrix * vec4(p + vec3(xz.x, y, xz.y), 1.0);
}`;
export function buildLeaves(U, low) {
  const n = low ? LEAF_N.low : LEAF_N.high;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1, 0.6, 0, 0, 0, 0, -1, -0.6, 0, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = instMesh(g, n, [['aA', 4], ['aB', 4], ['aC', 3]], shaderMat(U, LEAF_VS, 'varying vec3 vCol; void main() { gl_FragColor = vec4(vCol, 1.0); }', { side: THREE.DoubleSide }), 'breeze-leaves');
  const s = {}, c = new THREE.Color();
  const A = g.attributes.aA, B = g.attributes.aB, C = g.attributes.aC;
  return { mesh, n, tris: 2 * n, setDay(day) {
    for (let i = 0; i < n; i++) {
      leafSeed(i, day, s); c.set(s.color);
      A.setXYZW(i, s.x0, s.z0, s.y0, s.period); B.setXYZW(i, s.off, s.size, s.thresh, s.spin); C.setXYZ(i, c.r, c.g, c.b);
    }
    A.needsUpdate = B.needsUpdate = C.needsUpdate = true;
  } };
}

// ---- ripples on the water, dust swirls on the mud ------------------------------------------------------------------------
// One mesh of flat rings. Kind 0 is a ripple: a thin ring spreading from a spot and fading. Kind 1 is a dust swirl: the same
// ring rising and widening, tan, only while a gust blows (uDust). Each instance repeats on its own period.
const RING_VS = `
attribute vec4 aS; attribute vec2 aK; uniform float uT, uDust, uCalm; uniform vec2 uDir; varying vec4 vC;
void main() {
  float life = mix(6.0, 4.5, aK.x), age = mod(uT - aS.w, aS.z), u = age / life;
  float r = mix(0.15 + 0.85 * sqrt(u), 0.5 + 0.7 * u, aK.x) * aK.y;
  float live = step(u, 1.0);
  vec2 xz = aS.xy + aK.x * (uDir * u * 2.5 + vec2(cos(uT * 1.7 + aS.w), sin(uT * 1.7 + aS.w)) * 0.5 * u);
  float y = mix(0.03, 0.2 + u * 2.4, aK.x);
  float al = mix((1.0 - u) * (1.0 - u) * 0.55, sin(3.14159 * min(u, 1.0)) * 0.38 * uDust, aK.x) * live;
  vC = vec4(mix(vec3(0.93, 0.98, 1.0), vec3(0.78, 0.66, 0.46), aK.x), al);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position * r * live + vec3(xz.x, y, xz.y), 1.0);
}`;
export function buildRings(U, low) {
  const n = RIPPLES + FISH + DEVILS * 4, seg = low ? 14 : 24;
  const g = new THREE.RingGeometry(0.8, 1, seg).rotateX(-Math.PI / 2);
  const mesh = instMesh(g, n, [['aS', 4], ['aK', 2]], shaderMat(U, RING_VS, flat, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'breeze-rings');
  const S = g.attributes.aS, K = g.attributes.aK, o = {};
  return { mesh, n, tris: seg * 2 * n, setWorld(venue, day) {   // venue 0 is dust, 1 up is water
    let i = 0;
    if (venue >= 1) {
      for (let r = 0; r < RIPPLES; r++, i++) { rippleSpot(r, day, o); S.setXYZW(i, o.x, o.z, o.period, o.phase); K.setXY(i, 0, 0.9 + 0.8 * ((r % 3) / 2)); }
      for (let f = 0; f < FISH; f++, i++) { fishAt(f, 0, day, o); S.setXYZW(i, o.x, o.z, o.period, o.phase); K.setXY(i, 0, 1.6); }
    } else {
      for (let d = 0; d < DEVILS; d++) { devilSpot(d, day, o); for (let q = 0; q < 4; q++, i++) { S.setXYZW(i, o.x, o.z, 4.5, o.phase + q * 1.1); K.setXY(i, 1, 0.9 + 0.2 * q); } }
    }
    for (; i < n; i++) { S.setXYZW(i, 0, 0, 1, 0); K.setXY(i, 0, 0); }   // spare: radius 0, invisible
    S.needsUpdate = K.needsUpdate = true;
  } };
}

// ---- the sprinklers (Club) -------------------------------------------------------------------------------------------------
// Two heads on the far fairway edge each throw a fan of drops. The aim sweeps back and forth in small ticks (a smooth sweep
// on Reduce Motion); every drop is its own ballistic arc, all from the clock.
export const SPRINKLERS = [[-56, -105, Math.PI / 2], [54, -105, -Math.PI / 2]];
const SPRAY_VS = `
attribute vec4 aH; attribute float aR; uniform float uT, uCalm; varying vec4 vC;
void main() {
  float ph = fract(uT * 0.06 + aH.w), tri = abs(2.0 * ph - 1.0);
  float ang = aH.z + (mix(floor(tri * 14.0) / 14.0, tri, uCalm) - 0.5) * 2.2 + (aR - 0.5) * 0.14;
  float s = fract(uT * 1.3 + aR * 7.0), rr = s * 6.5 * (0.8 + aR * 0.4), y = 0.25 + 8.0 * s * (1.0 - s);
  vC = vec4(0.82, 0.94, 1.0, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(aH.x + sin(ang) * rr, y, aH.y + cos(ang) * rr), 1.0);
}`;
export function buildSpray(U, low) {
  const per = low ? 8 : 20, n = per * SPRINKLERS.length;
  const g = new THREE.TetrahedronGeometry(0.08);
  const mesh = instMesh(g, n, [['aH', 4], ['aR', 1]], shaderMat(U, SPRAY_VS, flat), 'breeze-spray'); mesh.visible = false;
  SPRINKLERS.forEach(([x, z, a], h) => { for (let i = 0; i < per; i++) { const k = h * per + i; g.attributes.aH.setXYZW(k, x, z, a, h * 0.37); g.attributes.aR.setX(k, (i + 0.5) / per); } });
  return { mesh, n, tris: 4 * n };
}

// ---- the pond's toys: lily pads (bob in the shader) and the jumping fish ----------------------------------------------------
export function buildLilies(U, low) {
  const g = sculpt(low).cyl(0.55, 0.55, 0.05, 0x4f9b45, 0, 0.03, 0, 0, 0, low ? 7 : 10).cyl(0.2, 0.2, 0.06, 0xe9739a, 0.15, 0.07, 0.1, 0, 0, 5).geo();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  patchSway(mat, U, 'lily', '', '#ifdef USE_INSTANCING\nfloat ph = instanceMatrix[3].x * 3.1;\n#else\nfloat ph = 0.0;\n#endif\ntransformed.y += 0.02 * sin(uT * 1.1 + ph) * (1.0 + uG);');
  const pool = makePool(g, LILIES, { mat, name: 'breeze-lilies' }), o = {};
  return { pool, setDay(day) { for (let i = 0; i < LILIES; i++) { lilySpot(i, day, o); pool.put(i, o.x, -0.02, o.z, o.yaw, o.size); } pool.done(); } };
}
export const fishPool = low => makePool(sculpt(low).ell(0.5, 0.2, 0.2, 0.6, 0x3b8fb0, 0, 0, 0).cone(0.18, 0.4, 0x3b8fb0, 0, 0, -0.55, Math.PI / 2).ell(0.4, 0.12, 0.05, 0.3, 0xe9e6d8, 0, -0.05, 0.05).geo(), FISH, { name: 'breeze-fish' });

// ---- vehicles: one merged geometry each, the body white so a car's paint is the instance tint ---------------------------
// Local +z is forward; the wheels are cylinders turned to lie along x.
export function vehicleGeos(low) {
  const wheels = (s, w, xs, zs, r = 0.38) => { for (const z of zs) for (const x of xs) s.cyl(r, r, w, PAL.ink, x, r, z, 0, Math.PI / 2); return s; };
  const car = wheels(sculpt(low).box(1.8, 0.7, 4.4, 0xffffff, 0, 0.7, 0).box(1.5, 0.62, 2.1, 0xffffff, 0, 1.3, -0.2).box(1.56, 0.3, 1.7, 0x28333b, 0, 1.36, -0.2).box(1.2, 0.12, 0.1, 0xf3b63a, 0, 0.8, 2.22), 0.3, [-0.95, 0.95], [-1.4, 1.4]);
  const bus = wheels(sculpt(low).box(2.5, 2.5, 11, 0x1d7f6b, 0, 1.6, 0).box(2.54, 0.3, 10.8, PAL.cream, 0, 1.1, 0).box(2.54, 0.7, 9.6, 0x28333b, 0, 2.1, -0.2).box(2.1, 0.3, 0.1, PAL.gold, 0, 2.6, 5.52), 0.4, [-1.2, 1.2], [-3.4, 3.4], 0.5);
  const pickup = wheels(sculpt(low).box(2, 0.8, 5.4, 0x3d7fd6, 0, 0.85, 0).box(1.8, 0.8, 1.7, 0x3d7fd6, 0, 1.6, 1.1).box(1.84, 0.4, 1.4, 0x28333b, 0, 1.7, 1.1)
    .box(1.2, 0.55, 1.1, PAL.red, 0, 1.55, -1.3).box(0.5, 0.25, 0.5, PAL.ink, 0, 1.95, -1.55).box(0.9, 0.06, 0.06, PAL.ink, 0, 2.1, -1.0).cyl(0.22, 0.22, 0.2, PAL.ink, 0.65, 1.2, -1.9, 0, Math.PI / 2), 0.3, [-1.0, 1.0], [-1.6, 1.5]);
  const van = wheels(sculpt(low).box(2.1, 2.2, 4.6, PAL.cream, 0, 1.4, 0).box(2.14, 0.3, 4.2, 0xf08fb0, 0, 1.0, 0).box(2.0, 0.6, 1.0, 0x28333b, 0, 2.0, 1.9).box(0.1, 0.5, 1.6, 0x28333b, 1.06, 1.9, -0.5).box(0.1, 0.5, 1.6, 0x28333b, -1.06, 1.9, -0.5)
    .cone(0.5, 1.1, PAL.gold, 0, 3.15, -0.8, Math.PI).ell(0.5, 1, 0.9, 1, 0xf08fb0, 0, 3.85, -0.8), 0.3, [-1.0, 1.0], [-1.5, 1.5]);
  return [car, bus, pickup, van].map(s => s.geo());
}

// ---- near props and sky things --------------------------------------------------------------------------------------------
// A ball striped like a beach ball, or a balloon: round slices in different colours (mergeParts paints one colour a part).
const slices = (s, n, r, sx, sy, sz, cols, y = 0) => { for (let i = 0; i < n; i++) s.P.push({ g: new THREE.SphereGeometry(r, 3, 5, (i * 2 * Math.PI) / n, (2 * Math.PI) / n).scale(sx, sy, sz), color: cols[i % cols.length], y }); return s; };
export function propGeo(kind, low) {
  if (kind === 'bag') return sculpt(low).ell(0.3, 1, 0.8, 0.9, PAL.white).box(0.12, 0.2, 0.05, PAL.white, 0.1, 0.35, 0).box(0.1, 0.18, 0.05, PAL.white, -0.1, 0.33, 0.05).geo();
  if (kind === 'balloon') return slices(sculpt(low).box(0.03, 1.5, 0.03, PAL.stone, 0, -1.2, 0).cone(0.08, 0.14, PAL.red, 0, -0.5, 0, Math.PI), 4, 0.45, 1, 1.2, 1, [PAL.red, PAL.gold]).geo();
  return slices(sculpt(low), 6, 0.6, 1, 1, 1, [PAL.red, PAL.white, PAL.gold, PAL.white, PAL.teal, PAL.white]).geo();
}
export function skyGeo(kind, low) {
  if (kind === 'plane') {
    const s = sculpt(low).ell(0.5, 0.5, 0.45, 1.3, PAL.cream, 0, 0, 0).box(4, 0.1, 0.9, PAL.red, 0, 0.1, 0.3).box(1.4, 0.1, 0.5, PAL.red, 0, 0.15, -1.2).box(0.1, 0.6, 0.5, PAL.red, 0, 0.45, -1.2).cyl(0.05, 0.05, 0.9, PAL.ink, 0, 0, 1.4, Math.PI / 2, 0, 4)
      .box(0.02, 0.02, 8, PAL.ink, 0, 0, -5.3);
    for (let i = 0; i < 6; i++) s.box(0.05, 0.9, 1.9, i % 2 ? PAL.white : PAL.red, 0, -0.2, -6.2 - i * 1.9);   // the banner
    return s.geo();
  }
  if (kind === 'hotair') return slices(sculpt(low).box(0.5, 0.4, 0.5, 0x8a5a3a, 0, -1.9, 0).box(0.03, 0.9, 0.03, PAL.ink, 0.2, -1.4, 0.2).box(0.03, 0.9, 0.03, PAL.ink, -0.2, -1.4, -0.2), 8, 1.4, 1, 1.15, 1, [PAL.red, PAL.cream, PAL.gold, PAL.cream, PAL.teal, PAL.cream], 0.3).geo();
  return sculpt(true).box(0.35, 1, 0.35, 0xffffff, 0, 0, 0).box(1.6, 0.12, 0.5, 0xdde8ff, 0, 0, 0).geo();   // 'sat' and 'star' share this
}
