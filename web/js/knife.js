// The first-person knife (fb2-washer): an original "Fade" skin authored in code, no downloads. The blade is one flat
// extruded shape with a canvas gradient (violet at the hilt through magenta, orange and gold to cyan at the tip) that slowly
// shimmers; a dark handle and guard. Built once, hung off the camera on the left (the right hand holds the retriever or
// bucket). Cost while shown: three meshes, two shared materials, no per-frame allocation.
import * as THREE from 'three';
import { KNIFE } from './hand.js';

const FADE = ['#5b2bd6', '#d8239a', '#ff7a1a', '#ffd23f', '#2de2e6'];

export function createKnifeView(camera) {
  const g = new THREE.Group(); g.visible = false; g.name = 'knife';
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 128;
  const c = cv.getContext('2d');
  const grad = c.createLinearGradient(0, 128, 0, 0);
  FADE.forEach((col, i) => grad.addColorStop(i / (FADE.length - 1), col));
  c.fillStyle = grad; c.fillRect(0, 0, 16, 128);
  c.fillStyle = 'rgba(255,255,255,0.22)';   // the fade's fine diagonal grain
  for (let y = 0; y < 128; y += 8) c.fillRect(0, y, 16, 2);
  const tex = new THREE.CanvasTexture(cv); 
  const bladeMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
  const dark = new THREE.MeshBasicMaterial({ color: 0x1b1b22 });
  // a drop-point blade along +y (0 at the guard, 0.3 at the tip)
  const s = new THREE.Shape();
  s.moveTo(-0.02, 0); s.lineTo(-0.02, 0.2); s.lineTo(0.002, 0.3); s.quadraticCurveTo(0.05, 0.22, 0.038, 0.05); s.lineTo(0.03, 0); s.closePath();
  const bg = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false });
  const p = bg.attributes.position, uv = bg.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5, Math.max(0, Math.min(1, p.getY(i) / 0.3)));   // the gradient runs hilt -> tip
  const blade = new THREE.Mesh(bg, bladeMat); blade.position.set(0, 0.02, -0.004); g.add(blade);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.03), dark); guard.position.y = 0.015; g.add(guard);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.13, 8), dark); handle.position.y = -0.05; g.add(handle);
  g.frustumCulled = false; blade.frustumCulled = false;
  camera.add(g);
  let t = -1, shown = false;
  return {
    group: g,
    swing() { t = 0; },
    get swinging() { return t >= 0; },
    // visible: is the knife the hand item right now. time: seconds (any clock) for the shimmer.
    update(dt, visible, time = 0) {
      if (visible !== shown) { shown = visible; g.visible = visible; }
      if (!visible) { t = -1; return; }
      if (t >= 0) { t += dt; if (t >= KNIFE.ANIM) t = -1; }
      const k = t >= 0 ? Math.sin(Math.min(1, t / KNIFE.ANIM) * Math.PI) : 0;
      const idle = Math.sin(time * 1.7) * 0.012;
      g.position.set(-0.36 + 0.5 * k, -0.34 + idle + 0.06 * k, -0.62 - 0.12 * k);
      g.rotation.set(-1.15 - 0.55 * k, 0.28 - 0.5 * k, 0.45 - 1.5 * k);
      tex.offset.y = Math.sin(time * 0.9) * 0.07;   // the shimmer
    },
  };
}
