// Range Rat²: what moves that is not a mouse (PLACEHOLDER: the art pass replaces this file; the contract below stays).
//   buildProps({ low }) -> { group, movers, cart, mowe, kart, bigBall, scope, balls, cheese, stars, drops, emotes, flush(dt, t) }
// Every mover is an Object3D whose origin is on the ground at its centre and whose front is local +z (rotation.y = 0
// faces the camera). show.js sets position / rotation.y / visible; nothing else. Each is ONE merged mesh plus the few
// named moving parts in userData:
//   cart     userData: { wheels: Object3D[] (spin about x), hopper: Object3D (tips about x), seat: [x, y, z], shadow: [w, d] }
//   mowe     userData: { eye: Mesh (MeshBasicMaterial: set .material.color), key: Object3D (wind-up key, spins about z), reel: Object3D (spins about x), shadow }
//   kart     Gary's ride. userData: { wheels, seat, shadow }
//   bigBall  a real golf ball, radius MINI.GOLF_R, origin at its CENTRE (show.js rolls it: set rotation freely)
//   scope    the telescope at MINI.SCOPE (static position). userData: { tube: Object3D (pitch about x) }
// Pools (pool.js): balls (tinted: peas and tiny golf balls, radius MINI.BALL_R), cheese (wedges, ~1.6 long),
//   stars (dizzy stars, ~0.9), drops (water, ~0.35).
// emotes: { show(i, kind, x, y, z, s = 1), hide(i), n }: little bubbles over a head. kinds: '!', '?', 'zzz', 'note',
//   'heart', 'cheese', 'sweat', 'anger', 'dots', 'eye'.
import * as THREE from 'three';
import { MINI, PAL } from './layout.js';
import { createPool } from './pool.js';

export function buildProps({ low = false } = {}) {
  const group = new THREE.Group(); group.name = 'ratsq-props';
  const lam = c => new THREE.MeshLambertMaterial({ color: c });
  const boxy = (w, h, d, c, shadow) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(c)); m.position.y = h / 2; g.add(m); g.userData = { wheels: [], seat: [0, h, 0], shadow, hopper: new THREE.Object3D(), key: new THREE.Object3D(), reel: new THREE.Object3D(), tube: new THREE.Object3D() }; group.add(g); return g; };
  const cart = boxy(6, 3, 9, PAL.cream, [9, 12]); cart.position.set(MINI.CART_PARK.x, 0, MINI.CART_PARK.z);
  const mowe = boxy(6, 3, 7, PAL.red, [9, 10]); mowe.position.set(MINI.DOCK.x, 0, MINI.DOCK.z);
  mowe.userData.eye = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ color: 0x55ff77 })); mowe.userData.eye.position.set(0, 3.2, 3); mowe.add(mowe.userData.eye);
  const kart = boxy(5, 2.5, 8, PAL.blue, [8, 11]); kart.visible = false;
  const bigBall = new THREE.Mesh(new THREE.SphereGeometry(MINI.GOLF_R, 16, 12), lam(PAL.white)); bigBall.visible = false; bigBall.userData = { shadow: [5, 5] }; group.add(bigBall);
  const scope = boxy(1, 5, 1, PAL.yellow, [3, 3]); scope.position.set(MINI.SCOPE.x, 0, MINI.SCOPE.z);
  const basic = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const balls = createPool(new THREE.SphereGeometry(MINI.BALL_R, low ? 6 : 8, low ? 4 : 6), basic, 40, { tinted: true });
  const cheese = createPool(new THREE.BoxGeometry(1.6, 1, 1.2), lam(PAL.cheese), 6);
  const stars = createPool(new THREE.OctahedronGeometry(0.5), new THREE.MeshBasicMaterial({ color: 0xffe14a }), 10);
  const drops = createPool(new THREE.SphereGeometry(0.3, 5, 4), new THREE.MeshBasicMaterial({ color: 0xbfe8ff }), 36);
  group.add(balls.mesh, cheese.mesh, stars.mesh, drops.mesh);
  const emotes = { n: 4, show() {}, hide() {} };
  return { group, movers: [cart, mowe, kart, bigBall], cart, mowe, kart, bigBall, scope, balls, cheese, stars, drops, emotes,
    flush() { balls.flush(); cheese.flush(); stars.flush(); drops.flush(); } };
}
