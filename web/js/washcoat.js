// The same mud field wraps around every part. Each prop owns a 32 KiB local brush
// volume. Only actual hits upload it. Snapshots still decide when the job is done.
import * as THREE from 'three';

const N = 32;
function volume(bytes, wrap) {
  const tex = new THREE.Data3DTexture(bytes, N, N, N);
  tex.format = THREE.RedFormat;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  if (wrap) tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
let grain;
export function washCoat(color, bounds) {
  grain ??= volume(Uint8Array.from({ length: N ** 3 }, (_, i) => (Math.imul(i ^ (i >>> 3), 2654435761) >>> 24)), true);
  const bytes = new Uint8Array(N ** 3), brush = volume(bytes, false);
  const dirt = { value: 1 }, origin = bounds.min.clone(), span = bounds.getSize(new THREE.Vector3());
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { mudLevel: dirt, mudColor: { value: new THREE.Color(color) },
      grainMap: { value: grain }, rinseMap: { value: brush }, corner: { value: origin }, span: { value: span } });
    shader.vertexShader = 'varying vec3 localP;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalP = position;');
    shader.fragmentShader = `
      varying vec3 localP;
      uniform highp sampler3D grainMap, rinseMap;
      uniform vec3 corner, span, mudColor;
      uniform float mudLevel;
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      if (mudLevel > 0.) {
        vec3 uvw = (localP - corner) / span;
        float wet = texture(rinseMap, uvw).r;
        float blotch = texture(grainMap, localP * vec3(.18,.115,.18)).r;
        float grit = texture(grainMap, localP * .97).r;
        float fleck = texture(grainMap, localP * 3.7).r;
        float mask = .62*blotch + .24*grit + .14*fleck + .19*(uvw.y-.5);
        float edge = .255 + .433*mudLevel - mask - wet*.64;
        vec3 clay = mix(vec3(.31,.095,.027), mudColor, .46) * (.34 + grit*.96 + fleck*.48);
        clay += vec3(.31,.145,.04)*(1.-smoothstep(.0,.048,abs(edge)));
        diffuseColor.rgb = mix(diffuseColor.rgb*(1.+.26*wet), clay, smoothstep(-.02,.025,edge));
      }
    `);
  };
  function setDirt(d) {
    if (d > dirt.value || !d) { bytes.fill(0); brush.needsUpdate = true; }
    dirt.value = d;
  }
  const center = new THREE.Vector3(), reach = new THREE.Vector3().setScalar(.19*N).divide(span);
  function rinse(point, dt) {
    if (!dirt.value) return;
    center.copy(point).sub(origin).divide(span).multiplyScalar(N).subScalar(.5);
    let changed = false;
    for (let z = Math.max(0, Math.ceil(center.z-reach.z)); z <= Math.min(N-1, center.z+reach.z); z++)
      for (let y = Math.max(0, Math.ceil(center.y-reach.y)); y <= Math.min(N-1, center.y+reach.y); y++)
        for (let x = Math.max(0, Math.ceil(center.x-reach.x)); x <= Math.min(N-1, center.x+reach.x); x++) {
          const r2 = ((x-center.x)/reach.x)**2 + ((y-center.y)/reach.y)**2 + ((z-center.z)/reach.z)**2;
          const i = (z*N+y)*N+x;
          if (r2 >= 1 || bytes[i] === 255) continue;
          bytes[i] = Math.min(255, bytes[i] + Math.ceil((1-r2)*dt*2400));
          changed = true;
        }
    if (changed) brush.needsUpdate = true;
  }
  material.addEventListener('dispose', () => brush.dispose());
  return { material, setDirt, rinse };
}
