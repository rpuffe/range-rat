// Low-tier signs (owner: "the sign is also black on low settings"). On Low a sign's textured Lambert face becomes an unlit
// Basic one, so it reads as paper at every time of day however the Low lighting falls on it, and it dims a little toward
// dusk (lookrules.js signLight). Basic costs less than Lambert too. Hooked from signs.js tagSign(), so every tagged sign
// is covered the moment its mesh is built, including venues built later. High never installs the hook.
import * as THREE from 'three';
import { signLight } from './lookrules.js';
import { signHook } from './signs.js';

export function installLowSigns() {
  const made = new Map(), basics = [];
  let lit = -1;
  signHook.fn = mesh => {
    const m = mesh.material;
    if (!m || Array.isArray(m) || !m.map || m.isMeshBasicMaterial || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial || m.isMeshPhongMaterial)) return;
    let b = made.get(m);
    if (!b) {
      b = new THREE.MeshBasicMaterial({ map: m.map, side: m.side, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, fog: true });
      b.name = 'low-sign'; made.set(m, b); basics.push(b);
      if (lit >= 0) b.color.setScalar(lit);
    }
    mesh.material = b;
  };
  return {
    // k: the sky's fraction of the day. Re-sets the colour only when it moves a visible step.
    setLight(k) {
      const v = Math.round(signLight(k) * 40) / 40;
      if (v === lit) return;
      lit = v; for (const b of basics) b.color.setScalar(v);
    },
    get count() { return basics.length; },
  };
}
