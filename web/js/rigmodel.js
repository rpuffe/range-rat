// Rigged people (design/assets-people.md): a CC0 Quaternius character ("Man", "Man in Suit") whose skeleton is driven by
// people.js's own pose code. The game keeps computing the same pose bag (joint angles, IK hand targets, the club) and
// builds the same procedural groups; this puppet copies that pose onto the model's bones, so the swing, the knockdown,
// the carried props (they stay on the procedural groups), the hats and the vest all keep working untouched.
//   - legs and spine: the procedural joint rotations, composed onto each bone's rest orientation;
//   - arms: the same two-bone IK to the same hand target, solved with the model's own bone lengths;
//   - the feet are pinned to the ground by the model's own ankle height (its legs are shorter than the procedural ones).
// No model (missing, failed, ?classic): people.js stays procedural, exactly as before.
import * as THREE from 'three';
import { loadModel } from './models.js';

export const RIG_FILES = {
  // "Man" and "Man in Suit" by Quaternius (CC0), animation clips stripped by tools/glbstrip.mjs; see web/assets/models/CREDITS.md
  rat: { url: '/assets/models/rat.glb', maxTris: 10000, maxBytes: 500 * 1024 },
  gary: { url: '/assets/models/gary.glb', maxTris: 10000, maxBytes: 500 * 1024 },
};
const HEIGHT = 1.75, MODEL_H = 4.82;           // the procedural person's height, and the model's, in its own units
export const RIG_SCALE = HEIGHT / MODEL_H;

const BONES = ['Hips', 'Abdomen', 'Torso', 'Neck', 'Head', 'Shoulder.L', 'UpperArm.L', 'LowerArm.L', 'Palm.L', 'Shoulder.R', 'UpperArm.R', 'LowerArm.R', 'Palm.R',
  'UpperLeg.L', 'LowerLeg.L', 'Foot.L', 'UpperLeg.R', 'LowerLeg.R', 'Foot.R'];

const scenes = {};         // kind → the loaded glTF scene (shared; each person clones it)
const waiting = new Set(); // people built before their model arrived: called back when it has
let cloneFn = null;

export const rigReady = kind => !!scenes[kind] && !!cloneFn;
// Load (once) the models and SkeletonUtils; resolves true when at least the rat is usable. onReady callbacks run after.
export function loadRigs(kinds = Object.keys(RIG_FILES), { importUtils = () => import('/lib/SkeletonUtils.js'), load = loadModel } = {}) {
  return (async () => {
    try {
      const mod = await importUtils(); cloneFn = mod.clone ?? mod.default?.clone;
      await Promise.all(kinds.map(async k => { const s = await load(RIG_FILES[k].url); if (s) scenes[k] = s; }));
    } catch (e) { if (typeof console !== 'undefined') console.warn('rigmodel: the rigged people did not load; keeping the procedural ones', e?.message ?? e); }
    for (const cb of [...waiting]) { waiting.delete(cb); cb(); }
    return rigReady('rat');
  })();
}
export const whenRigReady = cb => { waiting.add(cb); };

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _w = new THREE.Vector3(), _e = new THREE.Vector3(), _pole = new THREE.Vector3();
// Concatenate skinned geometries that share one skeleton into one, a group per source (one material each).
function mergeSkinned(geos) {
  const names = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].filter(n => geos.every(g => g.attributes[n]));
  const out = new THREE.BufferGeometry();
  for (const n of names) {
    const a0 = geos[0].attributes[n], total = geos.reduce((t, g) => t + g.attributes[n].array.length, 0), arr = new a0.array.constructor(total);
    let off = 0; for (const g of geos) { arr.set(g.attributes[n].array, off); off += g.attributes[n].array.length; }
    out.setAttribute(n, new THREE.BufferAttribute(arr, a0.itemSize, a0.normalized));
  }
  const idx = []; let base = 0;
  geos.forEach((g, i) => {
    const start = idx.length, ind = g.index;
    if (ind) for (let k = 0; k < ind.count; k++) idx.push(ind.getX(k) + base); else for (let k = 0; k < g.attributes.position.count; k++) idx.push(base + k);
    out.addGroup(start, idx.length - start, i); base += g.attributes.position.count;
  });
  out.setIndex(idx);
  return out;
}
const _id = new THREE.Quaternion();

// opts: { shirt, skin, pants, hair } hex numbers. Returns a puppet, or null when the model isn't loaded.
export function createPuppet(kind, opts = {}) {
  if (!rigReady(kind)) return null;
  const root = cloneFn(scenes[kind]);
  const holder = new THREE.Group(); holder.add(root);
  // GLTFLoader strips the dots from node names ("UpperArm.L" arrives as "UpperArmL"): the game's names are the dotted ones
  const byName = {}; root.traverse(o => { const n = o.isBone && BONES.find(b => b.replace('.', '') === o.name); if (n) byName[n] = o; });
  for (const n of BONES) if (!byName[n]) return null;   // not the skeleton we expect: stay procedural
  // per-person materials: the part's colour is the person's
  const paint = { Shirt: opts.shirt, Skin: opts.skin, Pants: opts.pants, Hair: opts.hair };
  const parts = [];
  root.traverse(o => { if (o.isSkinnedMesh) parts.push(o); });
  for (const o of parts) { const src = o.material, hex = paint[src.name]; o.userData.mat = new THREE.MeshLambertMaterial({ color: hex != null ? hex : src.color.getHex() }); o.userData.shirt = src.name === 'Shirt'; }
  // Two skinned meshes, not six: the shirt (the one part that casts a shadow) and everything else as one mesh with a
  // group per colour. Each skinned mesh costs a skeleton update and a bone-texture upload every frame.
  const meshes = [];
  for (const shirt of [true, false]) {
    const grp = parts.filter(o => o.userData.shirt === shirt);
    if (!grp.length) continue;
    const base = grp[0], geo = mergeSkinned(grp.map(o => o.geometry));
    const m = new THREE.SkinnedMesh(geo, grp.map(o => o.userData.mat));
    m.name = shirt ? 'rig.shirt' : 'rig.body'; m.castShadow = shirt; m.frustumCulled = false;
    base.parent.add(m); m.bind(base.skeleton, base.bindMatrix); m.bindMode = base.bindMode;
    for (const o of grp) o.parent.remove(o);
    meshes.push(m);
  }
  // rest pose, in the holder's frame (the person's rig frame, in model units)
  holder.updateMatrixWorld(true);
  const rest = {};
  for (const n of BONES) { const b = byName[n]; rest[n] = { q: b.getWorldQuaternion(new THREE.Quaternion()), p: b.getWorldPosition(new THREE.Vector3()), s: b.getWorldScale(new THREE.Vector3()).x }; }   // s: the export's ×100 bone scale
  const len = (a, b) => rest[a].p.distanceTo(rest[b].p);
  const UA = len('UpperArm.L', 'LowerArm.L'), FA = len('LowerArm.L', 'Palm.L');
  const dirRest = (a, b) => _v.subVectors(rest[b].p, rest[a].p).normalize().clone();
  const arms = {
    L: { up: 'UpperArm.L', lo: 'LowerArm.L', hand: 'Palm.L', sh: 'Shoulder.L', dUp: dirRest('UpperArm.L', 'LowerArm.L'), dLo: dirRest('LowerArm.L', 'Palm.L') },
    R: { up: 'UpperArm.R', lo: 'LowerArm.R', hand: 'Palm.R', sh: 'Shoulder.R', dUp: dirRest('UpperArm.R', 'LowerArm.R'), dLo: dirRest('LowerArm.R', 'Palm.R') },
  };
  const restAnkleY = Math.min(rest['Foot.L'].p.y, rest['Foot.R'].p.y);
  holder.scale.setScalar(RIG_SCALE);

  // Every quaternion here is in the holder's frame (the person's rig frame): a bone's local = inverse(parent) * desired.
  const cur = {};
  // the driven bones' parents: another driven bone (its current quaternion), or an undriven one (its rest orientation, cached)
  const parentName = {}, parentRest = {};
  for (const n of BONES) {
    const par = byName[n].parent, pn = par && BONES.find(b => b.replace('.', '') === par.name);
    parentName[n] = pn ?? null;
    if (!pn) parentRest[n] = par.getWorldQuaternion(new THREE.Quaternion());
  }
  const parentQ = (n, out) => (parentName[n] ? out.copy(cur[parentName[n]]) : out.copy(parentRest[n]));
  const setWorld = (n, qDesired) => {
    (cur[n] ??= new THREE.Quaternion()).copy(qDesired);
    byName[n].quaternion.copy(parentQ(n, _q2).invert()).multiply(cur[n]);
  };

  // two-bone IK: shoulder → target, elbow toward pole (all in the holder's model-unit frame)
  const solve = (S, T, pole, out) => {
    _w.subVectors(T, S); const d = _w.length(); _w.divideScalar(d || 1);
    if (d >= UA + FA - 1e-4) return out.copy(S).addScaledVector(_w, UA);
    const along = (UA * UA - FA * FA + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UA * UA - along * along));
    _pole.copy(pole).addScaledVector(_w, -pole.dot(_w)).normalize();
    return out.copy(S).addScaledVector(_w, along).addScaledVector(_pole, h);
  };
  const aim = (restDir, dir, restQ, out) => out.setFromUnitVectors(restDir, dir).multiply(restQ);

  // Parent a mesh to a bone, upright in the holder's frame at rest (the bones' own axes are turned by the model's export)
  const attach = (name, mesh) => { const w = new THREE.Group(); w.quaternion.copy(rest[name].q).invert(); w.scale.setScalar(1 / rest[name].s); w.add(mesh); byName[name].add(w); return mesh; };
  const elbow = new THREE.Vector3(), off = new THREE.Vector3(), foot = new THREE.Vector3();
  const puppet = {
    holder, meshes, bones: byName, scale: RIG_SCALE, lift: 0, attach, ankle: restAnkleY,   // ankle: the Foot bone's rest height above the sole, model units (the boots, people.js)
    // p: the person (people.js; p.parts has the posed procedural groups), P: the pose bag. Called from applyPose.
    apply(p, P) {
      const { rig, torso, head, legL, legR } = p.parts;
      const torsoQ = torso.quaternion, headQ = head.quaternion;
      // hips and spine (the torso's rotation, shared by the abdomen and the torso bone), neck, head, shoulders
      setWorld('Hips', rest.Hips.q);
      _q2.identity().slerp(torsoQ, 0.45);
      setWorld('Abdomen', _q.copy(_q2).multiply(rest.Abdomen.q));
      setWorld('Torso', _q.copy(torsoQ).multiply(rest.Torso.q));
      setWorld('Neck', _q.copy(torsoQ).multiply(rest.Neck.q));
      setWorld('Head', _q.copy(torsoQ).multiply(headQ).multiply(rest.Head.q));
      for (const s of ['L', 'R']) setWorld('Shoulder.' + s, _q.copy(torsoQ).multiply(rest['Shoulder.' + s].q));
      // legs: the hip's and knee's procedural rotations; the foot stays level
      for (const [s, leg] of [['L', legL], ['R', legR]]) {
        setWorld('UpperLeg.' + s, _q.copy(leg.hip.quaternion).multiply(rest['UpperLeg.' + s].q));
        setWorld('LowerLeg.' + s, _q.copy(leg.hip.quaternion).multiply(leg.knee.quaternion).multiply(rest['LowerLeg.' + s].q));
        setWorld('Foot.' + s, rest['Foot.' + s].q);
      }
      holder.updateMatrixWorld(true);
      // the ground: the lowest ankle against its rest height (metres). A standing or swinging person is pinned to it;
      // a hopping or lying one (fix 0, ry >= 0) keeps the pose's own height.
      const fy = n => holder.worldToLocal(foot.setFromMatrixPosition(byName[n].matrixWorld)).y;
      puppet.lift = (Math.min(fy('Foot.L'), fy('Foot.R')) - restAnkleY) * RIG_SCALE;
      const pin = Math.min(1, Math.max(0, P.fix + Math.min(1, Math.max(0, -P.ry * 50))));
      holder.position.set(rig.position.x, P.ry - pin * puppet.lift, rig.position.z);
      holder.quaternion.copy(rig.quaternion);
      // the holder sits off the procedural rig by this much (in the rig's own frame): the hand targets move with it
      off.set(0, holder.position.y - rig.position.y, 0).applyQuaternion(_q.copy(rig.quaternion).invert());
      // arms: the same hand target as the procedural arm, solved with the model's bone lengths
      const k = 1 / RIG_SCALE;
      for (const [s, tx, ty, tz, px, py, pz] of [['L', P.alx, P.aly, P.alz, P.plx, P.ply, P.plz], ['R', P.arx, P.ary, P.arz, P.prx, P.pry, P.prz]]) {
        const A = arms[s];
        holder.worldToLocal(_v2.setFromMatrixPosition(byName[A.up].matrixWorld));          // the model's shoulder joint, model units
        _v3.set(tx, ty, tz).applyQuaternion(torsoQ).add(torso.position).sub(off).multiplyScalar(k);   // hand target: torso space → holder frame
        _v.set(px, py, pz).applyQuaternion(torsoQ);
        solve(_v2, _v3, _v, elbow);
        _w.subVectors(elbow, _v2).normalize();
        setWorld(A.up, aim(A.dUp, _w, rest[A.up].q, _q));
        _w.subVectors(_v3, elbow); if (_w.lengthSq() < 1e-8) _w.copy(A.dLo); _w.normalize();
        setWorld(A.lo, aim(A.dLo, _w, rest[A.lo].q, _q));
        setWorld(A.hand, _q.copy(cur[A.lo]).multiply(_q2.copy(rest[A.lo].q).invert()).multiply(rest[A.hand].q));
      }
      // (no final updateMatrixWorld: the renderer does it, once, for the frame)
    },
  };
  return puppet;
}
