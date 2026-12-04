// The perf lane (design/fb2-perf.md): merge a STATIC subtree's meshes into one draw per look.
//
// Scenery built from dozens of boxes (the County's picket fences are ~85 pickets a fence, each its own mesh and often
// its own material) costs a draw call and a matrix update per box every frame; on the Xbox's slow CPU that adds up to
// several milliseconds. mergeStatic(root) bakes every visible plain mesh under `root` into root's space and merges the
// ones that look the same (equal material settings, same attributes, same shadow flags) into one mesh, then drops the
// originals and freezes the merged meshes' matrices. Only call it on a subtree nothing moves, hides or recolours
// afterwards: the originals are gone. `keep(o)` leaves an object (and everything under it) as it is.
import * as THREE from 'three';
import { mergeGeometries } from '/lib/BufferGeometryUtils.js';

import { matKey, attrKey } from './mergekey.js';

const mergeable = o => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && !o.morphTargetInfluences
  && o.material && !o.material.isShaderMaterial;

export function mergeStatic(root, { keep = () => false } = {}) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m = new THREE.Matrix4();
  const buckets = new Map();
  const walk = o => {
    if (o !== root && (keep(o) || !o.visible)) return;
    if (o !== root && o.isMesh) {
      if (!mergeable(o)) return;
      const k = matKey(o.material) + '#' + attrKey(o.geometry) + '#' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + '#' + o.renderOrder + '#' + (o.frustumCulled ? 1 : 0);
      (buckets.get(k) ?? buckets.set(k, []).get(k)).push(o);
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
  let before = 0, after = 0;
  for (const list of buckets.values()) {
    before += list.length;
    if (list.length < 2) { after += list.length; continue; }
    const geos = list.map(o => o.geometry.clone().applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)));
    const merged = mergeGeometries(geos);
    for (const g of geos) g.dispose();
    if (!merged) { after += list.length; continue; }
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, list[0].material);
    mesh.name = 'merged'; mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow; mesh.renderOrder = list[0].renderOrder;
    mesh.frustumCulled = list[0].frustumCulled;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    for (const o of list) o.parent?.remove(o);
    root.add(mesh); after++;
  }
  // Groups left empty by the merge go too (each was a matrix update a frame).
  const prune = o => { for (const c of [...o.children]) { prune(c); if (c.type === 'Group' && !c.children.length && !keep(c)) o.remove(c); } };
  prune(root);
  return { before, after };
}
