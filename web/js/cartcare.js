// Cart care (owner: "when it starts to break down, give a popup that tells you its broken and go back to the shop. when
// you drive close enough bring up the game, dont make me get out to press x"). Pure rules: no THREE, no DOM. main.js
// calls careStep, matesStep and driveUpStep once a frame; none of them allocates. test/cartcare.test.mjs pins them.
//
//   The warnings: the cart I drive has a wear stage (garagerules wearTone: ok, worn, rough) and a tank stage (fuelState:
//     ok, low, empty). The driver gets one popup when it goes rough, one when the tank goes low and one when it runs
//     dry, and at once on first climbing into a cart that is already there. Each cart tells me a stage once a shift:
//     a stage that gets better (a repair, a fill) is forgotten, so the next time it goes bad says so again. Mates hear
//     one feed line, only when somebody else's cart goes rough.
//   The drive-up: stop a cart that needs the shop inside the service spot and the shop opens, driver still seated. In
//     the seat the Interact button is "Get out" (bindings.js), which is the only reason the driver had to step out. The
//     server already takes pump and repair reports from the driver of a cart at the pump (crew.mjs gasInput, fixInput).
import { GARAGE, fuelOf, wearOf, wearTone, fuelState } from './garagerules.js';

export const WEAR_STAGES = ['ok', 'worn', 'rough'];   // wearTone's own words, mild to bad
export const FUEL_STAGES = ['ok', 'low', 'empty'];    // fuelState's own words
export const wearStage = (c, g) => (g?.repair ? WEAR_STAGES.indexOf(wearTone(wearOf(c))) : 0);
export const fuelStage = (c, g) => (g?.gas ? FUEL_STAGES.indexOf(fuelState(fuelOf(c))) : 0);

// The popups (centre lines: 8 words or fewer). The dry cart cannot drive, so its line sends a Rat for a can. A first
// dent ('worn') is not a popup: one crash should not raise an alert (the dents on the cart and the shop's card say it).
export const CARE_LINES = {
  rough: 'Cart is breaking down! Drive to the shed.',
  low: 'Low on gas! Drive to the shed pump.',
  empty: 'No gas! Fill a can at the shed.',
  mate: name => `${name}'s cart is breaking down.`,
};
export const CARE = {
  POINT_SECS: 6,     // the screen-edge chevron toward the shed after a popup
  ARROW_SECS: 25,    // the bobbing arrow over the shed after rough or low
  SHOW_SECS: 4,
};

// ---- the driver's warnings ------------------------------------------------------------
// st: what the crew's carts have already told ME this shift, a cart: rough[i] (0 / 1) and fuel[i] (the tank stage).
// It is kept by cart, not by boarding: getting out and back into the same cart at the same stage says nothing.
export const careState = (n = 8) => ({ rough: new Uint8Array(n), fuel: new Uint8Array(n) });
export const careReset = st => { st.rough.fill(0); st.fuel.fill(0); };   // the shift ended
// One frame. cart: the index of the cart I drive in a shift (-1: on foot), carts: the snapshot's list, g: its garage
// flags. Returns 'rough' | 'low' | 'empty' when a popup is due for my cart, else null: wear first. It does not mark
// the popup as told: call careMark once it has really been shown (the centre queue can drop a line that waited too
// long behind a story card), and until then careStep keeps returning it.
// A cart that got better (a repair, a fill, by anyone, while I was anywhere) is forgotten, so its next breakdown is news.
export function careStep(st, cart, carts, g) {
  for (let i = 0; i < st.rough.length; i++) {
    const c = carts?.[i];
    if (!c) { st.rough[i] = 0; st.fuel[i] = 0; continue; }
    if (wearStage(c, g) < 2) st.rough[i] = 0;
    const f = fuelStage(c, g); if (f < st.fuel[i]) st.fuel[i] = f;
  }
  const c = cart >= 0 && cart < st.rough.length ? carts?.[cart] : null;
  if (!c) return null;
  if (!st.rough[cart] && wearStage(c, g) === 2) return 'rough';
  const f = fuelStage(c, g);
  return f > st.fuel[cart] ? FUEL_STAGES[f] : null;
}
export function careMark(st, cart, kind) {
  if (cart < 0 || cart >= st.rough.length) return;
  if (kind === 'rough') st.rough[cart] = 1;
  else st.fuel[cart] = Math.max(st.fuel[cart], FUEL_STAGES.indexOf(kind));
}
// Does this popup also put the arrow over the shed? The dry cart cannot get there.
export const carePoints = kind => kind === 'rough' || kind === 'low';

// ---- the mates' feed line -----------------------------------------------------------------
// seen: one flag a cart (matesState). Returns the index of a cart somebody else drives that has just gone rough, else
// -1 (at most one a call; a second cart comes on the next). My own cart is the popup's.
export const matesState = (n = 8) => new Uint8Array(n);
export function matesStep(seen, carts, meId, g) {
  let out = -1;
  for (let i = 0; i < seen.length; i++) {
    const c = carts?.[i], rough = !!c && wearStage(c, g) === 2;
    if (!rough) { seen[i] = 0; continue; }
    if (seen[i]) continue;
    if (c.driver == null) continue;                 // a parked wreck is nobody's news yet
    if (c.driver === meId) { seen[i] = 1; continue; }
    if (out < 0) { seen[i] = 1; out = i; }
  }
  return out;
}

// ---- the drive-up ----------------------------------------------------------------------------
export const DRIVEUP = {
  R: 3.5,        // m from the pump: the service spot (both cart bays, x 31 and 35, sit 2 m from it)
  SLOW: 0.6,     // m/s: nearly stopped
  DWELL: 0.35,   // s nearly stopped in the spot before the shop opens (a three-point turn passes through zero)
  LEAVE: 6.5,    // m: drive this far from the pump and the spot is armed again (past GARAGE.CART_R, where the shop shuts)
  FUEL: 0.5,     // the tank opens the pump only under this (the gauge's half mark, and where a can may be poured):
                 // a cart parked in its own bay with most of a tank opens nothing
  NEAR: 16,      // m: the driver's prompt says "stop at the shed" from here in
};
// What would open: the repair for any dent the shop can fix, the pump for a tank under half. gas, fix: whether the shop
// offers each job right now (the snapshot's garage flags; no repair while a machine is down).
export const driveUpNeed = (c, gas, fix) => !!c && ((!!fix && wearOf(c) >= GARAGE.WEAR_MIN) || (!!gas && fuelOf(c) < DRIVEUP.FUEL));
export const pumpDist = (x, z) => Math.hypot(x - GARAGE.AT.x, z - GARAGE.AT.z);
export const inSpot = (x, z) => pumpDist(x, z) < DRIVEUP.R;

// st: { cart, armed, still }. armed is false from climbing in, and from each time the shop opens by itself, until the
// cart has been LEAVE metres from the pump: so a cart boarded in its bay opens nothing, and closing the shop (B / Esc)
// leaves me seated with the shop shut until I have driven off and come back.
export const driveUpState = () => ({ cart: -1, armed: false, still: 0 });
// One frame for the driver. cart: the index I drive (-1 on foot), x, z, v: its pose, need: driveUpNeed, dt: seconds.
// True on the frame the shop should open.
export function driveUpStep(st, cart, x, z, v, need, dt) {
  if (cart < 0) { st.cart = -1; st.armed = false; st.still = 0; return false; }
  if (st.cart !== cart) { st.cart = cart; st.armed = false; st.still = 0; }
  const d = pumpDist(x, z);
  if (d > DRIVEUP.LEAVE) st.armed = true;
  if (!st.armed || !need || d >= DRIVEUP.R || Math.abs(v) >= DRIVEUP.SLOW) { st.still = 0; return false; }
  st.still += dt;
  if (st.still < DRIVEUP.DWELL) return false;
  st.armed = false; st.still = 0;
  return true;
}
// The driver's prompt: on the way in, only when stopping there would open something; and parked in the spot with the
// shop shut (I closed it, or climbed in there), how to get it back. out: the get-out button's label.
export function driveUpHint(st, x, z, need, out) {
  if (!need) return null;
  const d = pumpDist(x, z);
  if (st.armed) return d < DRIVEUP.NEAR ? 'Stop at the repair shed · it opens by itself' : null;
  return d < DRIVEUP.R ? `Shed shut · drive off and back, or ${out} get out` : null;
}
