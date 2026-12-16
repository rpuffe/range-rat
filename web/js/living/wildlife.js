// The Living World: wildlife. (Scaffold: the contract is in views/living.js.)
import * as THREE from 'three';

export function buildWildlife({ scene, low, ctx }) {
  const group = new THREE.Group(); group.name = 'living-wildlife';
  return { group, place(F) {}, stats: () => ({ draws: 0 }) };
}
