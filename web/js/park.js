// Bake creases, underside shade and sunlit tips into shared, indexed geometry.
// The trees and clouds can be instanced without a shadow map or extra lights.
import * as THREE from 'three';

function lobes(shapes, sides, rows, bottom, top, occlusion) {
  const positions = [], normals = [], colors = [], indices = [];
  const unit = new THREE.SphereGeometry(1, sides, rows);
  const p = unit.attributes.position;
  const dark = new THREE.Color(bottom), bright = new THREE.Color(top);
  const n = new THREE.Vector3(), tint = new THREE.Color();
  for (const shape of shapes) {
    const [x, y, z, w, h, d] = shape;
    const offset = positions.length / 3;
    for (let i = 0; i < p.count; i++) {
      const px = x + w * p.getX(i), py = y + h * p.getY(i), pz = z + d * p.getZ(i);
      positions.push(px, py, pz);
      n.set(p.getX(i) / w, p.getY(i) / h, p.getZ(i) / d).normalize();
      normals.push(n.x, n.y, n.z);
      let gap = 1.45;
      for (const other of shapes) {
        if (other === shape) continue;
        const [a, b, c, rx, ry, rz] = other;
        gap = Math.min(gap, Math.hypot((px - a) / rx, (py - b) / ry, (pz - c) / rz));
      }
      const light = THREE.MathUtils.smoothstep(n.y * 0.64 + py * 0.36, -0.88, 0.73);
      const ao = 1 - occlusion * (1 - THREE.MathUtils.smoothstep(gap, 0.87, 1.45));
      tint.copy(dark).lerp(bright, light).multiplyScalar(ao);
      colors.push(tint.r, tint.g, tint.b);
    }
    for (const i of unit.index.array) indices.push(i + offset);
  }
  unit.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  return g;
}

export function leafyCrown(near = false) {
  const shapes = [[0, 0.47, 0, 0.61, 0.55, 0.61]];
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    shapes.push([0.52 * Math.cos(a), -0.08 + 0.14 * Math.sin(a * 2), 0.52 * Math.sin(a), 0.48, 0.57, 0.48]);
  }
  const g = lobes(shapes, near ? 10 : 6, near ? 7 : 4, 0x9abeae, 0xfff698, 0.49);
  // Warm reflected light on the upper halves of the clusters.
  const { color, normal } = g.attributes;
  for (let i = 0; i < color.count; i++) {
    const k = THREE.MathUtils.smoothstep(normal.getY(i), -0.24, 0.94);
    color.setXYZ(i, color.getX(i) * (1.1 + k * 0.85), color.getY(i) * (1 + k * 0.47), color.getZ(i));
  }
  return g;
}

export function evergreen() {
  // Three flared skirts with dark seams between them. The base stays at y=0.
  const profile = [[0, 0], [0.97, 0.02], [1, 0.055], [0.47, 0.36],
    [0.81, 0.32], [0.83, 0.35], [0.31, 0.63], [0.56, 0.59], [0.57, 0.62], [0, 1]];
  const g = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 8);
  const levels = [0.25, 0.44, 0.96, 0.39, 0.52, 1, 0.52, 0.7, 1, 1.45];
  const colors = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    const k = levels[i % levels.length];
    colors.push(k, k, 0.75 * k + 0.14);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

export function cloudBank() {
  return lobes([
    [0, -0.17, 0, 1.78, 0.32, 0.69],
    [-1.1, -0.01, 0.02, 0.58, 0.43, 0.52],
    [-0.32, 0.18, -0.08, 0.82, 0.76, 0.77],
    [0.54, 0.1, 0.06, 0.66, 0.56, 0.6],
    [1.24, -0.04, 0, 0.52, 0.39, 0.46],
  ], 16, 10, 0xbacfea, 0xfffdf6, 0.13);
}
