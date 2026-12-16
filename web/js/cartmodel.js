// Gary's regional cart uses Eric Wilson's Golf cart (CC BY 3.0).
// The playable fleet uses the procedural Pocket Muni chassis in municart.js.
import * as THREE from 'three';
import { MODEL_FILES, loadModel, fitTo, flatten, swapIn } from './models.js';
import { mergeStatic } from './staticmerge.js';   // the perf lane: the model's ~70 meshes become one per colour

// Where things go on the model (cart-local, -z forward). FOOT: the old body box the model is fitted to.
export const CART_FIT = { x: 1.4, z: 2.45, y: 1.9, driverDrop: 0.32, hood: [0, 0.74, -1.0], hoodSize: [1.0, 0.04, 0.42] };

let base = null;   // the loaded scene, pivoted to face -z (shared; each cart clones it)
let loading;

function prepare(scene) {
  flatten(THREE, scene);
  const pivot = new THREE.Group(); pivot.rotation.y = -Math.PI / 2; pivot.add(scene);   // the cart faces -x
  pivot.updateMatrixWorld(true);
  const f = fitTo(new THREE.Box3().setFromObject(pivot), CART_FIT);
  const holder = new THREE.Group(); holder.add(pivot);
  holder.scale.set(f.sx, f.sy, f.sz); holder.position.set(f.x, f.y, f.z);
  holder.name = 'cart-model';
  // Merge the static regional cart per colour. Gary stays separate for animation.
  mergeStatic(holder);
  return holder;
}

// Load only on a visit. Keep the primitive fallback if the asset is unavailable.
export function dressCart(v) {
  if (!v || v.model) return;
  if (base) return apply(v);
  loading ??= loadModel(MODEL_FILES.cart.url).then(scene => {
    if (!scene) return;
    base = prepare(scene);
  });
  loading.then(() => { if (base && !v.model) apply(v); });
}

function apply(v) {
  const m = base.clone(true);
  const hide = [v.body, v.seat, v.hood, ...(v.wheels ?? [])].filter(Boolean);
  if (!swapIn({ parent: v.g, shell: hide, model: m })) return;
  v.model = m;
  // Keep the manager's white shell independent of the template.
  let shell = null, area = -1;
  m.traverse(o => {
    if (!o.isMesh) return;
    const c = o.material.color, white = c.r > 0.9 && c.g > 0.9 && c.b > 0.9;
    const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
    if (white && n > area) { shell = o; area = n; }
  });
  if (shell) { shell.material = shell.material.clone(); shell.material.color.copy(v.body.material.color); v.body = shell; }
  // Green cowl insert for Regional.
  const hood = new THREE.Mesh(new THREE.BoxGeometry(...CART_FIT.hoodSize), v.hood.material);
  hood.position.set(...CART_FIT.hood); hood.castShadow = true; v.g.add(hood); v.hood = hood;
  v.driver.position.y -= CART_FIT.driverDrop;   // under the roof
}
