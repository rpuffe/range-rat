// Range Rat²: the cast (PLACEHOLDER: the character pass replaces this file; the contract below stays).
//   createMice({ low }) -> { group, m: MouseState[MICE], flush(dt, t) }
// m[i] is a plain object show.js writes and flush() turns into instance matrices, once a frame. stage.js reads only
// on, x, y, z and scale (the contact shadow). Everything else in MouseState is the character pass's to define.
import * as THREE from 'three';
import { MICE, PAL, ROLES } from './layout.js';
import { createPool } from './pool.js';

export function createMice({ low = false } = {}) {
  const group = new THREE.Group(); group.name = 'ratsq-mice';
  const body = createPool(new THREE.CapsuleGeometry(1.6, 3, 3, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }), MICE, { tinted: true });
  group.add(body.mesh);
  const m = Array.from({ length: MICE }, (_, i) => ({ on: i < ROLES.length, x: ROLES[i]?.home[0] ?? 0, y: 0, z: ROLES[i]?.home[1] ?? 0, yaw: 0, scale: 1, fur: PAL.fur[i % PAL.fur.length] }));
  return { group, m, flush() { m.forEach((s, i) => { if (s.on) { body.put(i, s.x, s.y + 3.1, s.z, s.scale, s.yaw); body.tint(i, s.fur); } else body.hide(i); }); body.flush(); } };
}
