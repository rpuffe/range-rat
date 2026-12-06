// WayMow (fb4-auto): the self-driving carts' parody brand (a joke at robotaxis, no real names or logos). The Autopilot
// upgrade is sold as "WayMow"; a cart that has it wears a roof sensor that spins while the cart drives itself.
// Cheap on purpose: 3 meshes per cart sharing 2 materials, lights off, and per frame one rotation on carts that are
// self-driving. The PA line for a cart that waits for someone on foot is in server/venues/stadium.mjs (WAIT).
import * as THREE from 'three';

export const WAYMOW = {
  NAME: 'WayMow',
  ROOF: [0, 2.36, -0.62],   // the front of the roof (the roof's bullseye stays clear for pings)
  SPIN: 6,                  // rad/s while self-driving
  WAIT_EVERY: 25,           // s: one "waits politely" line per cart at most this often
};

let mats = null;
const geo = {};
// A squat black puck, a white band, and a little spinning head with one red eye.
export function roofSensor() {
  mats ??= { dark: new THREE.MeshLambertMaterial({ color: 0x1d2126 }), band: new THREE.MeshBasicMaterial({ color: 0xe9eef2 }), eye: new THREE.MeshBasicMaterial({ color: 0xff4a3d }) };
  geo.base ??= new THREE.CylinderGeometry(0.2, 0.24, 0.12, 12);
  geo.head ??= new THREE.CylinderGeometry(0.15, 0.15, 0.14, 12);
  geo.eye ??= new THREE.BoxGeometry(0.1, 0.06, 0.04);
  const g = new THREE.Group();
  const base = new THREE.Mesh(geo.base, mats.band);
  const head = new THREE.Group(); head.position.y = 0.13;
  const cap = new THREE.Mesh(geo.head, mats.dark);
  const eye = new THREE.Mesh(geo.eye, mats.eye); eye.position.set(0, 0, -0.15);
  head.add(cap, eye); g.add(base, head);
  g.position.set(...WAYMOW.ROOF);
  g.visible = false;
  return { g, head };
}

// Per frame: shown once the crew owns it; the head spins only while the cart drives itself.
export function tickSensor(s, owned, selfDriving, dt) {
  if (s.g.visible !== owned) s.g.visible = owned;
  if (owned && selfDriving) s.head.rotation.y += WAYMOW.SPIN * dt;
}
