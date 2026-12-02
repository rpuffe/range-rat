// Gary in his cart (design/assets-people.md): the rigged "Man in Suit", seated, in place of the capsule-and-sphere driver
// (main.js buildGary) once the model has loaded. people.js's 'sit' pose puts his hands on the wheel; the salute and his
// clipboard notes (the timers main.js already runs) become hand targets. No model: the old driver, exactly as before.
import { buildPerson, animatePerson } from './people.js';
import { rigReady } from './rigmodel.js';

export const SEAT = { x: 0, y: 0.14, z: 0.24, scale: 0.92 };   // cart-local: where his feet rest, how far back the seat is, and his size (he sits under the roof)

// Call every frame while he's on site (cheap until it has swapped). Returns true once the rigged Gary is in the cart.
export function dressGaryFigure(v) {
  if (v.fig) return true;
  if (v.figTried || !rigReady('gary')) return false;
  v.figTried = true;
  const p = buildPerson({ seed: 'gary-regional', shirt: 0x2b3a67, pants: 0x474a52, skin: 0xe0ac86, hat: 'bucket', hatColor: 0x1d4d2f, rig: 'gary' });
  if (!p.puppet) return false;                  // the model didn't take: keep the old driver
  for (const c of v.driver.children) c.visible = false;
  p.root.position.set(SEAT.x, SEAT.y, SEAT.z); p.root.scale.setScalar(SEAT.scale);
  v.g.add(p.root); v.fig = p;
  animatePerson(p, 0, { mode: 'sit' });
  return true;
}

// salute, notes: 0..1 (main.js's arm-up timers). The hat lifts with the salute, as the old one did.
export function tickGaryFigure(v, dt, salute = 0, notes = 0) {
  if (!v.fig) return;
  animatePerson(v.fig, dt, { mode: 'sit', salute, notes });
  v.fig.hatLift?.(salute);
}
