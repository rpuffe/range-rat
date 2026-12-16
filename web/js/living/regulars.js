// The Living World: regulars. (Scaffold: the contract is in views/living.js.)
import * as THREE from 'three';

export function buildRegulars({ scene, low, ctx }) {
  const group = new THREE.Group(); group.name = 'living-regulars';
  return { group, place(F) {}, stats: () => ({ draws: 0 }) };
}
