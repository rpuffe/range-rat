// fb4-knife2 (owner): the standard knife, the first knife tier (the karambit, karambit.js, is the second). A plain
// real-world fixed blade authored in code: a drop-point blade, a small crossguard, a straight stacked-leather grip and a
// steel pommel. Shared by the first-person view (knife.js) and a crewmate's rig (people.js); skinned in knifeskin.js.
//
// The frame (metres) matches karambit.js: the fist grips the handle around the origin and everything lies in the x-y
// plane (the blade is extruded a few mm along z, so its flat faces look along z). Held in a forward grip: the blade
// rises from the top of the fist (+y), spine on -x, edge on +x; the pommel is under the fist.
import * as THREE from 'three';

export const STD = {
  GRIP: { r: 0.0125, top: 0.048, bottom: -0.05 },
  GUARD: { y: 0.052, w: 0.05, h: 0.008, d: 0.018 },
  POMMEL: { y: -0.056, r: 0.015, h: 0.012 },
  BASE: { x: 0, y: 0.056 },         // where the blade leaves the guard
  TIP: { x: 0.003, y: 0.205 },
  BLADE_DEPTH: 0.004,
};

// The drop point: a straight spine that drops to a tip near the centre line, a curved belly and a straight edge back.
export function dropPointShape() {
  const { TIP, BASE } = STD, s = new THREE.Shape();
  s.moveTo(-0.012, BASE.y);
  s.lineTo(-0.012, 0.15);                              // the spine
  s.quadraticCurveTo(-0.011, 0.184, TIP.x, TIP.y);     // the drop to the tip
  s.quadraticCurveTo(0.018, 0.176, 0.016, 0.125);      // the belly
  s.lineTo(0.014, BASE.y);                             // the edge, back to the guard
  s.closePath();
  return s;
}

// The parts as plain geometries in the frame above (no colour, no material): { blade, guard, pommel, grip }.
export function stdKnifeGeometry() {
  const { GRIP, GUARD, POMMEL, BLADE_DEPTH } = STD;
  const blade = new THREE.ExtrudeGeometry(dropPointShape(), { depth: BLADE_DEPTH, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -BLADE_DEPTH / 2);
  const guard = new THREE.BoxGeometry(GUARD.w, GUARD.h, GUARD.d).translate(0, GUARD.y, 0);
  const pommel = new THREE.CylinderGeometry(POMMEL.r * 0.9, POMMEL.r, POMMEL.h, 8).translate(0, POMMEL.y, 0);
  const grip = new THREE.CylinderGeometry(GRIP.r, GRIP.r * 1.08, GRIP.top - GRIP.bottom, 8, 1, true).translate(0, (GRIP.top + GRIP.bottom) / 2, 0);
  return { blade, guard, pommel, grip };
}
