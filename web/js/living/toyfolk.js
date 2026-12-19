// The Living World's little people: the groundskeeper, the regulars, whoever is chasing the shopping cart. Pocket Muni
// proportions (a big round head on a short body), one merged vertex-coloured geometry per pose, and an actor is ONE
// mesh that swaps between a few poses (a flipbook: no bones, so no skinning cost on the Xbox). Geometries are built the
// first time a look strikes a pose and kept.
//
//   const a = makeActor(LOOKS.keeper, low);  scene.add(a.mesh);
//   a.walk(x, 0, z, yaw, metresWalked);      // strides and bobs from the distance
//   a.pose('cheer').put(x, 0, z, yaw);       a.hide();
//
// yaw 0 faces +z. About 1.5 m tall at size 1.
import * as THREE from 'three';
import { PAL, sculpt, toyMat } from './toykit.js';

const SKIN = [0xf2c9a4, 0xd9a577, 0xa9744f, 0x7a4f35];

// look: { shirt, pants, skin, hair, hat: 'none' | 'cap' | 'straw' | 'visor' | 'hard', hatCol, tie, apron, belly }
export const LOOKS = {
  keeper: { shirt: PAL.teal, pants: 0x4b5a48, skin: SKIN[1], hair: 0x5a4636, hat: 'straw', hatCol: 0xe6cf8f, apron: 0x3d4a3a },
  golfer: { shirt: PAL.red, pants: PAL.cream, skin: SKIN[0], hair: 0x3b2a1c, hat: 'cap', hatCol: PAL.white },
  golfer2: { shirt: PAL.gold, pants: 0x3c4f6b, skin: SKIN[2], hair: 0x1c1412, hat: 'visor', hatCol: PAL.teal },
  golfer3: { shirt: 0xb8d8f0, pants: 0x6b4a2e, skin: SKIN[3], hair: 0x1c1412, hat: 'none' },
  gary: { shirt: 0x39414f, pants: 0x2b313b, skin: SKIN[0], hair: 0x8a8f99, hat: 'none', tie: PAL.red, belly: 1.12 },
  chef: { shirt: PAL.white, pants: 0x39414f, skin: SKIN[1], hair: 0x1c1412, hat: 'hard', hatCol: PAL.white, apron: PAL.cream },
  kid: { shirt: 0xf2b6c0, pants: 0x3c4f6b, skin: SKIN[0], hair: 0xc98a3a, hat: 'cap', hatCol: PAL.red },
};

// Angles in radians. arm / leg: swing forward (+) or back (-) from hanging straight down; out: lifted sideways.
export const POSES = {
  stand: {},
  walkA: { armL: 0.6, armR: -0.6, legL: -0.5, legR: 0.5 },
  walkB: { armL: -0.6, armR: 0.6, legL: 0.5, legR: -0.5 },
  runA: { armL: 1.2, armR: -0.9, legL: -0.9, legR: 0.9 },
  runB: { armL: -0.9, armR: 1.2, legL: 0.9, legR: -0.9 },
  cheer: { armL: 2.9, armR: 2.9, outL: 0.35, outR: 0.35 },
  wave: { armR: 2.8, outR: 0.5 },
  reach: { armL: 1.5, armR: 1.5 },
  carry: { armL: 1.0, armR: 1.0 },
  shrug: { armL: 0.5, armR: 0.5, outL: 0.9, outR: 0.9 },
  hips: { outL: 0.5, outR: 0.5 },
  sit: { legL: 1.5, legR: 1.5, armL: 0.5, armR: 0.5 },
  point: { armR: 1.6 },
  phone: { armL: 1.9, armR: 1.9, outL: -0.25, outR: -0.25 },
  flail: { armL: 2.4, armR: -0.6, outL: 0.8, outR: 1.2, legL: 0.7, legR: -0.5 },
};

const E = new THREE.Euler(), V = new THREE.Vector3();
const cache = new Map(), byLook = new WeakMap();   // byLook: a look object's own poses, so a pose flip in a frame builds no key string

export function folkGeo(look, poseName = 'stand', low = false) {
  let mine = byLook.get(look);
  if (!mine) byLook.set(look, mine = [new Map(), new Map()]);
  let g = mine[low ? 1 : 0].get(poseName);
  if (g) return g;
  const key = JSON.stringify(look) + poseName + (low ? 'L' : 'H');
  g = cache.get(key);
  if (g) { mine[low ? 1 : 0].set(poseName, g); return g; }
  const p = POSES[poseName] ?? POSES.stand, s = sculpt(low), belly = look.belly ?? 1;
  // A limb hangs from (x, y): a cylinder of length L swung forward by a and out to the side by o.
  const limb = (x, y, L, r, a, o, side, color, tip) => {
    E.set(-a, 0, side * o);
    V.set(0, -L / 2, 0).applyEuler(E);
    s.cyl(r, r * 0.9, L, color, x + V.x, y + V.y, V.z, -a, side * o, low ? 5 : 7);
    V.set(0, -L, 0).applyEuler(E);
    s.ell(r * 1.25, 1, 0.8, tip === 'foot' ? 1.6 : 1, tip === 'foot' ? 0x3b2a1c : look.skin, x + V.x, y + V.y + (tip === 'foot' ? 0.03 : 0), V.z + (tip === 'foot' ? 0.03 : 0));
  };
  for (const [side, leg, arm, out] of [[-1, p.legL ?? 0, p.armL ?? 0, p.outL ?? 0], [1, p.legR ?? 0, p.armR ?? 0, p.outR ?? 0]]) {
    limb(side * 0.11, 0.52, 0.48, 0.075, leg, 0, side, look.pants, 'foot');
    limb(side * 0.27, 1.02, 0.4, 0.06, arm, out, side, look.shirt, 'hand');
  }
  s.ell(0.24, belly, 1.2, 0.85 * belly, look.shirt, 0, 0.8, 0);                 // body
  s.ell(0.235, belly, 0.5, 0.86 * belly, look.pants, 0, 0.56, 0);               // hips
  if (look.apron) s.box(0.3, 0.42, 0.03, look.apron, 0, 0.72, 0.2 * belly);
  if (look.tie) s.box(0.06, 0.3, 0.02, look.tie, 0, 0.9, 0.205 * belly);
  s.ell(0.2, 1, 0.95, 0.95, look.skin, 0, 1.3, 0);                              // head
  s.ell(0.022, 1, 1.3, 0.6, PAL.ink, -0.07, 1.33, 0.18).ell(0.022, 1, 1.3, 0.6, PAL.ink, 0.07, 1.33, 0.18);
  if (look.hat === 'none') s.ell(0.205, 1, 0.6, 1, look.hair, 0, 1.4, -0.03);
  else {
    s.ell(0.205, 1, 0.55, 1, look.hair, 0, 1.36, -0.05);
    if (look.hat === 'cap') s.ell(0.21, 1, 0.6, 1, look.hatCol, 0, 1.42, 0).box(0.26, 0.025, 0.2, look.hatCol, 0, 1.42, 0.24);
    else if (look.hat === 'visor') s.cyl(0.208, 0.208, 0.07, look.hatCol, 0, 1.41, 0, 0, 0, low ? 7 : 10).box(0.28, 0.02, 0.2, look.hatCol, 0, 1.4, 0.26);
    else if (look.hat === 'straw') s.cyl(0.36, 0.36, 0.02, look.hatCol, 0, 1.43, 0, 0, 0, low ? 8 : 12).ell(0.19, 1, 0.75, 1, look.hatCol, 0, 1.45, 0);
    else if (look.hat === 'hard') s.cyl(0.17, 0.2, 0.3, look.hatCol, 0, 1.58, 0, 0, 0, low ? 7 : 10);
  }
  g = s.geo();
  cache.set(key, g); mine[low ? 1 : 0].set(poseName, g);
  return g;
}

// One little person: one draw call while shown, none while hidden.
export function makeActor(look, low = false, { shadow = false, name = 'living-folk' } = {}) {
  const mesh = new THREE.Mesh(folkGeo(look, 'stand', low), toyMat());
  mesh.name = name; mesh.visible = false; mesh.castShadow = shadow; mesh.frustumCulled = false; mesh.rotation.order = 'YXZ';
  const api = {
    mesh, look,
    pose(n) { mesh.geometry = folkGeo(look, n, low); return api; },
    put(x, y, z, yaw = 0, size = 1, pitch = 0, roll = 0) { mesh.position.set(x, y, z); mesh.rotation.set(pitch, yaw, roll); mesh.scale.setScalar(size); mesh.visible = true; return api; },
    // Walking (or run: true) d metres into a path: the stride flips every 0.45 m and the body bobs. calm: it glides.
    walk(x, y, z, yaw, d, { run = false, calm = false, size = 1 } = {}) {
      const step = Math.floor(d / (run ? 0.7 : 0.45)) & 1, ph = (d / (run ? 0.7 : 0.45)) % 1;
      api.pose(calm ? 'stand' : run ? (step ? 'runB' : 'runA') : step ? 'walkB' : 'walkA');
      return api.put(x, y + (calm ? 0 : Math.sin(ph * Math.PI) * (run ? 0.09 : 0.04)), z, yaw, size, run && !calm ? 0.12 : 0);
    },
    hide() { mesh.visible = false; return api; },
  };
  return api;
}
