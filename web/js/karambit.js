// The karambit (fb4-tools, owner wave 4): an original model authored in code, shared by the first-person view
// (knife.js) and a crewmate's rig (people.js). No downloads (design/fb4-tools.md lists what was searched).
//
// A karambit is a real-world knife type: a short, strongly curved claw blade, a slim grip, and a finger ring at the end
// of the grip. The frame (metres): the fist grips the handle around the origin; the ring is at the top (+y), around the
// index finger; the blade leaves the bottom of the fist (y -0.045) and claws down and out along +x, the edge on the
// inside of the curve. Everything lies in the x-y plane (the blade is extruded a few mm along z), so the ring's axis
// (the finger) is z: the inspect twirl spins about it.
import * as THREE from 'three';

export const KARAMBIT = {
  RING: { x: 0, y: 0.082, r: 0.022, tube: 0.006 },   // the finger ring's centre, radius and thickness
  GRIP: { w: 0.024, top: 0.06, bottom: -0.045, depth: 0.016 },
  GUARD: { x: 0, y: -0.045 },                        // where the blade leaves the fist
  TIP: { x: 0.115, y: -0.135 },
  BLADE_DEPTH: 0.006,
};

// The claw: a crescent from the guard to the tip. The spine is the outer (convex) curve, the edge the inner one.
export function clawShape() {
  const { TIP } = KARAMBIT, s = new THREE.Shape();
  s.moveTo(-0.013, -0.045);
  s.quadraticCurveTo(-0.022, -0.2, TIP.x, TIP.y);    // the spine, round the back of the claw to the tip
  s.quadraticCurveTo(0.03, -0.142, 0.015, -0.045);   // the edge, back up the inside of the curve
  s.closePath();
  return s;
}
// How far along the blade a point is: 0 at the guard, 1 at the tip (the fade runs hilt -> tip along it).
export const bladeT = (x, y) => Math.max(0, Math.min(1, Math.hypot(x - KARAMBIT.GUARD.x, y - KARAMBIT.GUARD.y) / Math.hypot(KARAMBIT.TIP.x - KARAMBIT.GUARD.x, KARAMBIT.TIP.y - KARAMBIT.GUARD.y)));

// The three parts as plain geometries in the frame above (no colour, no material): { blade, grip, ring }.
export function karambitGeometry() {
  const { GRIP, RING, BLADE_DEPTH } = KARAMBIT;
  const blade = new THREE.ExtrudeGeometry(clawShape(), { depth: BLADE_DEPTH, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -BLADE_DEPTH / 2);
  const grip = new THREE.BoxGeometry(GRIP.w, GRIP.top - GRIP.bottom, GRIP.depth).translate(0, (GRIP.top + GRIP.bottom) / 2, 0);
  const ring = new THREE.TorusGeometry(RING.r, RING.tube, 6, 14).translate(RING.x, RING.y, 0);
  return { blade, grip, ring };
}
