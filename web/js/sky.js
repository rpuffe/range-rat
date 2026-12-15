// Golden-hour sky and sun, copied from Golden Hour Golf (web/js/world.js).
// The sun position follows the time of day of the current shift.

import * as THREE from 'three';

// ---------------------------------------------------------------- sky
const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`;
const SKY_FS = `
uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 c = mix(horizon, mid, smoothstep(-0.04, 0.31, h));
  c = mix(c, top, smoothstep(0.22, 0.90, h));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  // Soft halo and a warm, legible disc. No bloom pass.
  c = mix(c, sunCol, 0.25 * pow(s, 16.0) + 0.64 * pow(s, 170.0));
  c = mix(c, vec3(1.0, 0.88, 0.35), smoothstep(0.99895, 0.99913, s));
  if (h < 0.0) c = mix(c, horizon * 0.85, smoothstep(0.0, 0.1, -h));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

// The light through one shift, opening to sunset. Golf's palette, re-keyed
// from "per hole" to "per moment of the day"; lightAt blends between keys.
const SHIFT_LIGHT = [
  { k: 0.00, elev: 23, az: -148, top: 0x168ae2, mid: 0x3bb6ef, horizon: 0xfff6da, sun: 0xfff1d6, fog: 0xb3e4fc, sunI: 2.75, hemi: 1.56 },
  { k: 0.45, elev: 34, az: -84, top: 0x1677cb, mid: 0x55c5ef, horizon: 0xffd29a, sun: 0xffe2a8, fog: 0xbddffa, sunI: 2.75, hemi: 1.38 },
  { k: 0.75, elev: 15, az: -29,  top: 0x5366bc, mid: 0xeeb1c1, horizon: 0xffae76, sun: 0xffbf7e, fog: 0xe0a88c, sunI: 2.8, hemi: 1.32 },
  { k: 0.92, elev: 5,  az: 30,  top: 0x6550b1, mid: 0xe399bc, horizon: 0xff8650, sun: 0xff9a56, fog: 0xc07f7d, sunI: 2.4, hemi: 1.22 },
  { k: 1.00, elev: 2,  az: 35,  top: 0x483b9a, mid: 0xc27caf, horizon: 0xff7440, sun: 0xff8a4a, fog: 0xa86a78, sunI: 1.9, hemi: 1.2 },
];
const WHITE = new THREE.Color(0xffffff);
const COLOR_KEYS = ['top', 'mid', 'horizon', 'sun', 'fog'];

// `out`: an object to fill (setTime passes its own, so a frame allocates nothing: the perf lane); a fresh one otherwise.
const _cb = new THREE.Color();
export function lightAt(k, out = {}) {
  k = Math.max(0, Math.min(1, k));
  let i = 0;
  while (i < SHIFT_LIGHT.length - 2 && k > SHIFT_LIGHT[i + 1].k) i++;
  const A = SHIFT_LIGHT[i], B = SHIFT_LIGHT[i + 1];
  const t = (k - A.k) / (B.k - A.k);
  out.elev = A.elev + (B.elev - A.elev) * t; out.az = A.az + (B.az - A.az) * t;
  out.sunI = A.sunI + (B.sunI - A.sunI) * t; out.hemi = A.hemi + (B.hemi - A.hemi) * t;
  for (let i = 0; i < COLOR_KEYS.length; i++) { const n = COLOR_KEYS[i]; (out[n] ??= new THREE.Color()).setHex(A[n]).lerp(_cb.setHex(B[n]), t); }
  return out;
}

export function createSky(scene) {
  const uni = {
    top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, horizon: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16),
    new THREE.ShaderMaterial({ uniforms: uni, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false }));
  sky.frustumCulled = false; sky.renderOrder = -1;
  scene.add(sky);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 400;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun); scene.add(sun.target);
  const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x4a3a20, 1);
  scene.add(hemi);
  scene.fog = new THREE.Fog(0xd4ecff, 67, 470);
  const sunDir = new THREE.Vector3(), L = {};
  return {
    sky, sun, hemi, sunDir,
    // k is how far through the shift we are: 0 = opening, 1 = sunset.
    setTime(k) {
      lightAt(k, L);
      const e = L.elev * Math.PI / 180, a = L.az * Math.PI / 180;
      sunDir.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
      uni.top.value.copy(L.top); uni.mid.value.copy(L.mid); uni.horizon.value.copy(L.horizon);
      uni.sunDir.value.copy(sunDir); uni.sunCol.value.copy(L.sun);
      sun.color.copy(L.sun); sun.intensity = L.sunI; hemi.intensity = L.hemi * 1.48;
      hemi.color.copy(L.mid).lerp(WHITE, 0.55); hemi.groundColor.set(0xe7c59c); scene.fog.color.copy(L.fog);
      return L;
    },
    follow(p) { // keep the shadow frustum around the action
      sun.position.set(p.x + sunDir.x * 150, p.y + sunDir.y * 150, p.z + sunDir.z * 150);
      sun.target.position.copy(p);
    },
  };
}
