// The Living World: breeze. (Scaffold: the contract is in views/living.js.)
import * as THREE from 'three';

export function buildBreeze({ scene, low, ctx }) {
  const group = new THREE.Group(); group.name = 'living-breeze';
  return { group, place(F) {}, stats: () => ({ draws: 0 }) };
}
