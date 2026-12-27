// Local ground projections for the range. One instanced draw for the moving
// people, carts and fixed landmarks. No shadow-map render on the Xbox tier.
import { uploadFirst } from './upload.js';
import * as THREE from 'three';

export function shadeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const ramp = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [k, alpha] of [[0, 1], [0.64, 0.95], [0.82, 0.74], [1, 0]])
    ramp.addColorStop(k, 'rgba(255,255,255,' + alpha + ')');
  g.fillStyle = ramp;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Just over the highest flat thing on the grass (the target greens, the County lawns and the Ping Track).
export const SHADE_Y = 0.034;

export function groundShade(scene, map, capacity = 192) {
  const mat = new THREE.MeshBasicMaterial({ map, color: 0x112440, opacity: 0.46, transparent: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });   // over the lawns, the greens and the Ping Track
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, capacity);
  mesh.name = 'range-shade';
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  const m = new THREE.Matrix4();
  let dx = 0, dz = 1, stretch = 1, count = 0;

  function stamp(x, z, y, width, length, sin = dx, cos = dz) {
    if (count >= capacity) return;
    m.set(cos * width, 0, sin * length, x,
          0, 1, 0, y + SHADE_Y,
          -sin * width, 0, cos * length, z,
          0, 0, 0, 1);
    mesh.setMatrixAt(count++, m);
  }
  function cast(x, z, y, width, height) {
    const reach = height * stretch;
    stamp(x + dx * reach * 0.45, z + dz * reach * 0.45, y, width, reach + width * 0.78);
  }
  return {
    begin(sun, realShadows) {
      count = 0;
      const d = Math.hypot(sun.x, sun.z) || 1;
      dx = -sun.x / d; dz = sun.x || sun.z ? -sun.z / d : 1;
      stretch = Math.min(2.1, d / Math.max(0.1, sun.y));
      mat.opacity = realShadows ? 0.26 : 0.46;
    },
    person(x, z, y, size, down = false) {
      stamp(x, z, y, size * 0.86, size * 0.71);
      cast(x, z, y, size * (down ? 1.42 : 0.57), size * (down ? 0.24 : 1.15));
      if (!down) {
        const d = size * stretch * 1.04;
        stamp(x + dx * d, z + dz * d, y, size * 0.69, size * 0.63);
      }
    },
    // Rotate the contact patches with the wheels. The wider cast follows the sun.
    vehicle(root, mower = false, reelWidth = 0, reelAhead = 0) {
      const { x, z } = root.position, y = mower ? 0 : root.position.y;   // a cart rides up onto a bridge; MOW-E only hops
      const sin = Math.sin(root.rotation.y), cos = Math.cos(root.rotation.y);
      const k = mower ? root.scale.x : 1;   // the boss is drawn bigger than the pet (mowe.js FIGHT.SIZE)
      const half = (mower ? .99 : .72)*k;
      cast(x,z,y,(mower ? 2.18 : 2.6)*k,2*k);
      stamp(x,z,y,half*2.3,2.74*k,sin,cos);
      if (mower) stamp(x-1.34*k*sin,z-1.34*k*cos,y,2.65*k,1.16*k,sin,cos);
      if (reelWidth > 0) stamp(x-reelAhead*sin,z-reelAhead*cos,y,reelWidth*1.16,.68,sin,cos);
      if (mower && root.position.y > .08) return;
      for (let i=0; i<4; i++) {
        const side = i%2 ? half : -half;
        const axle = (mower ? (i<2 ? -.698 : .698) : (i<2 ? -.8 : .85))*k;
        stamp(x+side*cos+axle*sin,z-side*sin+axle*cos,y,(mower ? .61 : .44)*k,.7*k,sin,cos);
      }
    },
    washable(target) {
      const { x,z,mesh,id } = target;
      const bounds = mesh.geometry.boundingBox;
      const width = bounds.max.x-bounds.min.x, height = bounds.max.y;
      if (id !== 'gnomes') cast(x,z,0,Math.min(width,2.7),height*.81);
      for (const pad of target.pads) {
        // Washables face the range, rotated half a turn at placement.
        if (id === 'gnomes') cast(x-pad.x,z-pad.z,0,.43,height*.86);
        stamp(x-pad.x,z-pad.z,0,pad.width,pad.depth,0,1);
      }
    },
    // Project the mast, sign and dimpled ball as a single connected silhouette.
    landmark(x, z, kit) {
      x += kit.mast[0]; z += kit.mast[1];
      const shaft = kit.mastH * stretch, board = kit.signY * stretch;
      stamp(x + dx * shaft * 0.5, z + dz * shaft * 0.5, 0, 0.39, shaft * 1.17);
      stamp(x + dx * board, z + dz * board, 0, kit.signW * Math.abs(dz) + 0.3, kit.signH * stretch);
      stamp(x + dx * shaft, z + dz * shaft, 0, kit.ballR * 2.15, kit.ballR * 2.4);
    },
    // Last in the batch so a crowded patch of turf never displaces a player.
    ball(x, z, radius, y = 0) {
      stamp(x + dx * radius * 0.6, z + dz * radius * 0.6, y, 2.6 * radius, 3.1 * radius);
    },
    cast,
    finish() {
      mesh.count = count;
      uploadFirst(mesh.instanceMatrix, count);
    },
  };
}
