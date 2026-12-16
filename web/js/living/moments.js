// The Living World: moments. (Scaffold: the contract is in views/living.js.)
import * as THREE from 'three';

export function buildMoments({ scene, low, ctx }) {
  const group = new THREE.Group(); group.name = 'living-moments';
  return { group, place(F) {}, stats: () => ({ draws: 0 }) };
}
