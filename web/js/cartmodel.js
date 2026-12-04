// The carts' hero model (design/models-pilot.md, asset 1): "Golf cart" by Eric Wilson (CC BY 3.0) over main.js
// buildCart()'s primitives. The procedural body, hood box, seat and wheels hide; everything the game drives stays and
// keeps its place, because the model is fitted to the old body's footprint (1.4 × 2.4 m, the mud band, the paint stripes
// and the splotches all sit on it): the cage and bullseyes, the gang reels, the hopper on its hinge and its fill, the
// driver (Gary's blazer, hat and salute arm), Gary's pennant, nameplate and bubble, and props.js's dressing.
//   - v.body becomes the model's white shell (its own material per cart), so the mud tint and the wet sheen land on it.
//   - v.hood becomes a slim painted panel on the model's front cowl: the crew's cart paint (stars) still shows.
// No model (missing, failed): the primitives, exactly as before.
import * as THREE from 'three';
import { MODEL_FILES, loadModel, fitTo, flatten, swapIn } from './models.js';
import { mergeStatic } from './staticmerge.js';   // the perf lane: the model's ~70 meshes become one per colour

// Where things go on the model (cart-local, -z forward). FOOT: the old body box the model is fitted to.
export const CART_FIT = { x: 1.4, z: 2.45, y: 1.9, driverDrop: 0.32, hood: [0, 0.74, -1.0], hoodSize: [1.0, 0.04, 0.42] };

let base = null;   // the loaded scene, pivoted to face -z (shared; each cart clones it)
const pending = [];

function prepare(scene) {
  flatten(THREE, scene);
  const pivot = new THREE.Group(); pivot.rotation.y = -Math.PI / 2; pivot.add(scene);   // the cart faces -x
  pivot.updateMatrixWorld(true);
  const f = fitTo(new THREE.Box3().setFromObject(pivot), CART_FIT);
  const holder = new THREE.Group(); holder.add(pivot);
  holder.scale.set(f.sx, f.sy, f.sz); holder.position.set(f.x, f.y, f.z);
  holder.name = 'cart-model';
  // The perf lane: nothing inside the model moves (the reels, hopper, wheels and driver are buildCart's own parts), so its
  // meshes merge per shared material (flatten() made one per colour): ~70 draws a cart down to ~10. The white shell
  // (below) is then the merged white of the whole body, which takes the mud tint as one.
  mergeStatic(holder);
  return holder;
}

// Put the model on a cart view (main.js buildCart / buildGary), now if it's loaded, else as soon as it is.
export function dressCart(v) {
  if (!v || v.model) return;
  if (base) apply(v); else pending.push(v);
}

function apply(v) {
  const m = base.clone(true);
  const hide = [v.body, v.seat, v.hood, ...(v.wheels ?? [])].filter(Boolean);
  if (!swapIn({ parent: v.g, shell: hide, model: m })) return;
  v.model = m;
  // the white shell carries the mud tint and the wet sheen: its own material per cart
  let shell = null, area = -1;
  m.traverse(o => {
    if (!o.isMesh) return;
    const c = o.material.color, white = c.r > 0.9 && c.g > 0.9 && c.b > 0.9;
    const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
    if (white && n > area) { shell = o; area = n; }
  });
  if (shell) { shell.material = shell.material.clone(); shell.material.color.copy(v.body.material.color); v.body = shell; }
  // the crew's paint: a slim panel on the cowl, in the old hood's material
  const hood = new THREE.Mesh(new THREE.BoxGeometry(...CART_FIT.hoodSize), v.hood.material);
  hood.position.set(...CART_FIT.hood); hood.castShadow = true; v.g.add(hood); v.hood = hood;
  v.driver.position.y -= CART_FIT.driverDrop;   // under the roof
}

loadModel(MODEL_FILES.cart.url).then(scene => {
  if (!scene) return;
  base = prepare(scene);
  for (const v of pending.splice(0)) apply(v);
});
