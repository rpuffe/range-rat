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

// Three overlapping ridges, with copses rooted on the nearest slope. One
// indexed mesh, including the little trees. No additional lights or sway.
export function parkHills(low = false) {
  const positions = [], colors = [], indices = [];
  const segments = low ? 160 : 224;
  const tau = 2 * Math.PI;
  const layers = [
    // inner radii, depth, height, valley, crest
    [133, 178, 54, 25, 0x3a8246, 0xb6dc4c],
    [171, 224, 76, 47, 0x2f7656, 0x7ec460],
    [226, 277, 85, 67, 0x3a7388, 0x6fb5a4],
  ];
  const point = new THREE.Vector3(), tint = new THREE.Color();
  function slope(layer, a, t) {
    const [rx,rz,depth,h] = layers[layer];
    const phase = layer * 1.97;
    const crest = .77 + .22*Math.sin(6*a+phase) + .17*Math.cos(11*a-phase) + .06*Math.sin(17*a+phase);
    const r = depth * t * (1 + .12*Math.sin(7*a+phase));
    const rise = Math.sin(t*Math.PI/2);
    return point.set((rx+r)*Math.sin(a), -4 + h*crest*rise*rise, (rz+r)*Math.cos(a)-84);
  }
  // Start on the near side so opaque pixels hide the bases of the hills beyond.
  for (let layer=0; layer<layers.length; layer++) {
    const valley = new THREE.Color(layers[layer][4]), crest = new THREE.Color(layers[layer][5]);
    const base = positions.length / 3, rows = 10;
    for (let j=0; j<=rows; j++) {
      const t = j / 8;
      for (let i=0; i<segments; i++) {
        const a = tau*i/segments;
        slope(layer,a,t);
        positions.push(point.x,point.y,point.z);
        const sun = .88 + .11*Math.cos(9*a+layer+t) + .07*Math.sin(15*a-2*t);
        tint.copy(valley).lerp(crest, THREE.MathUtils.smoothstep(t,.08,1)).multiplyScalar(sun);
        colors.push(tint.r,tint.g,tint.b);
        if (j === rows) continue;
        const u = base+j*segments+i, v = base+j*segments+(i+1)%segments;
        indices.push(u,u+segments,v, v,u+segments,v+segments);
      }
    }
  }

  // Use a separate sequence so the playable yard stays identical across changes.
  let seed = 1846;
  const rnd = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const round = new THREE.SphereGeometry(1,low ? 8 : 10,low ? 5 : 6);
  // Give the distant firs the same tiered skirts as their foreground cousins.
  const pine = new THREE.LatheGeometry([
    new THREE.Vector2(1,-1), new THREE.Vector2(.49,.09),
    new THREE.Vector2(.75,.025), new THREE.Vector2(0,1),
  ], 7);
  const leaves = [0x76ae31,0x26824e,0x9cbe3f,0x4b9b42,0x367d51,0x639a34];
  function crown(geo,x,y,z,r,h,color) {
    const p = geo.attributes.position, offset = positions.length / 3;
    for (let i=0; i<p.count; i++) {
      const v = p.getY(i);
      positions.push(x+p.getX(i)*r,y+v*h,z+p.getZ(i)*r);
      tint.setHex(color).multiplyScalar(.85+.5*v);
      colors.push(tint.r,tint.g,tint.b);
    }
    for (const k of geo.index.array) indices.push(offset+k);
  }
  for (let i=0; i<54; i++) {
    const a = tau*(i+rnd()*.68)/54, t = .32+rnd()*.48;
    const n = 3+Math.floor(rnd()*6);
    for (let j=0; j<n; j++) {
      const angle = a + (j-n/2)*.027;
      slope(0,angle,t+rnd()*.09);
      const r = 2.7+rnd()*3.2, conifer = rnd()<.18;
      const h = r*(conifer ? 1.62 : .81+rnd()*.39);
      crown(conifer ? pine : round,point.x,point.y+.22*h,point.z,conifer ? r*.77 : r,h,
        conifer ? 0x27714e : leaves[Math.floor(rnd()*leaves.length)]);
    }
  }
  round.dispose(); pine.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
