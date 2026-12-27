// The glow round each lamp: one instanced quad a lamp that turns to the camera in the vertex shader, soft to its edge.
// One draw call at dusk and none by day (dusk, below). No texture, nothing written per frame but the strength.
import * as THREE from 'three';

export const GLOW = Object.freeze({ R: 1.25, MAX: 0.62, FROM: 0.62, FULL: 0.9 });   // m, strength, and the part of the day it comes up over
export const glowAt = day => GLOW.MAX * THREE.MathUtils.smoothstep(day, GLOW.FROM, GLOW.FULL);

export function lampGlow(spots, y) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 0 }, uC: { value: new THREE.Color(0xffc46b) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `uniform float uOn; uniform vec3 uC; varying vec2 vP; void main() { float k = max(0.0, 1.0 - length(vP)); gl_FragColor = vec4(uC, uOn * k * k);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2 * GLOW.R, 2 * GLOW.R), mat, spots.length), m = new THREE.Matrix4();
  mesh.name = 'lamp-glow'; mesh.visible = false;
  spots.forEach(([x, z], i) => mesh.setMatrixAt(i, m.makeTranslation(x, y, z)));
  mesh.computeBoundingSphere();
  return { mesh, dusk(day) { const k = glowAt(day); mat.uniforms.uOn.value = k; mesh.visible = k > 0; } };
}
