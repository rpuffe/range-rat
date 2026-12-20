import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wordCount } from '../web/js/say.js';
import { GARAGE, wearTone, fuelState, cartAtPump } from '../web/js/garagerules.js';
import * as C from '../web/js/cartcare.js';
const { DRIVEUP } = C;

const ON = { gas: true, repair: true };
const AT = GARAGE.AT;

// ---- the breakdown popups ------------------------------------------------------------
test('the stages are the existing wear tones and tank states, not a new scale', () => {
  assert.deepEqual(C.WEAR_STAGES, ['ok', 'worn', 'rough']);
  for (const w of [0, 0.01, GARAGE.WEAR_MIN, 0.3, 0.49, 0.5, 1]) assert.equal(C.WEAR_STAGES[C.wearStage({ wear: w }, ON)], wearTone(w));
  for (const f of [1, GARAGE.LOW, GARAGE.LOW - 0.01, 0.01, 0]) assert.equal(C.FUEL_STAGES[C.fuelStage({ fuel: f }, ON)], fuelState(f));
  assert.equal(C.wearStage({ wear: 0.9 }, { gas: true }), 0, 'no repairs at this venue: wear is never news');
  assert.equal(C.fuelStage({ fuel: 0 }, { repair: true }), 0, 'electric carts: the tank is never news');
});

// A driver's frames: careStep, and (as main.js does once the popup has been on screen) careMark.
const told = (st, cart, carts, n = 50) => { const out = []; for (let i = 0; i < n; i++) { const k = C.careStep(st, cart, carts, ON); if (k) { out.push(k); C.careMark(st, cart, k); } } return out; };

test('a first dent is no popup; going rough is one, once', () => {
  const st = C.careState(), c = { wear: 0, fuel: 1 }, carts = [c];
  assert.deepEqual(told(st, 0, carts), [], 'a sound cart says nothing');
  c.wear = GARAGE.CRASH_WEAR;
  assert.deepEqual(told(st, 0, carts), [], 'one crash raises no alert');
  c.wear = 0.49;
  assert.deepEqual(told(st, 0, carts), [], 'still only dented');
  c.wear = 0.5;
  assert.deepEqual(told(st, 0, carts), ['rough'], 'breaking down: once');
  c.wear = 1;
  assert.deepEqual(told(st, 0, carts), []);
  assert.equal(C.CARE_LINES.worn, undefined);
});

test('a repair forgets the stage, so the next breakdown is news again', () => {
  const st = C.careState(), c = { wear: 0.6, fuel: 1 }, carts = [c];
  assert.deepEqual(told(st, 0, carts), ['rough']);
  c.wear = 0.2;   // half repaired
  assert.deepEqual(told(st, 0, carts), [], 'getting better is not a popup');
  c.wear = 0.55;
  assert.deepEqual(told(st, 0, carts), ['rough']);
});

test('the tank: low once, dry once, and again after a fill', () => {
  const st = C.careState(), c = { wear: 0, fuel: 0.6 }, carts = [c], seen = [];
  for (; c.fuel > 0; c.fuel = Math.max(0, c.fuel - 0.01)) seen.push(...told(st, 0, carts, 1));
  c.fuel = 0; seen.push(...told(st, 0, carts, 10));
  assert.deepEqual(seen, ['low', 'empty']);
  c.fuel = 1; assert.deepEqual(told(st, 0, carts), []);
  c.fuel = 0.2; assert.deepEqual(told(st, 0, carts), ['low']);
});

test('climbing into a cart that is already bad says so at once: wear first, then the tank', () => {
  const st = C.careState(), carts = [{ wear: 0, fuel: 1 }, { wear: 0.7, fuel: 0.1 }];
  assert.deepEqual(told(st, -1, carts), [], 'on foot: nothing');
  assert.deepEqual(told(st, 1, carts), ['rough', 'low']);
});

test('review: getting out and back into the same cart at the same stage says nothing; a worse stage still does', () => {
  const st = C.careState(), c = { wear: 0.7, fuel: 0.2 }, carts = [c, { wear: 0.8, fuel: 1 }];
  assert.deepEqual(told(st, 0, carts), ['rough', 'low']);
  for (let n = 0; n < 3; n++) { told(st, -1, carts); assert.deepEqual(told(st, 0, carts), [], `boarding ${n + 2}: nothing new`); }
  told(st, -1, carts); c.fuel = 0;
  assert.deepEqual(told(st, 0, carts), ['empty'], 'it ran dry meanwhile: that is news');
  assert.deepEqual(told(st, 1, carts), ['rough'], 'another cart is its own news');
  told(st, 0, carts);
  assert.deepEqual(told(st, 1, carts), [], 'and it too is told once');
  // a mate repaired mine while I was on foot, and it broke down again: news
  told(st, -1, carts); c.wear = 0; told(st, -1, carts, 1); c.wear = 0.6;
  assert.deepEqual(told(st, 0, carts), ['rough']);
  // the shift ended: the next shift starts fresh
  C.careReset(st); c.fuel = 0.2;
  assert.deepEqual(told(st, 0, carts), ['rough', 'low']);
});

test('review: a popup the queue dropped is not lost: careStep keeps asking until it is marked', () => {
  const st = C.careState(), carts = [{ wear: 0.7, fuel: 1 }];
  for (let i = 0; i < 100; i++) assert.equal(C.careStep(st, 0, carts, ON), 'rough', 'not marked: still due');
  C.careMark(st, 0, 'rough');
  assert.equal(C.careStep(st, 0, carts, ON), null);
  // marking a tank line never lowers what was told, and a bad index is ignored
  C.careMark(st, 0, 'empty'); C.careMark(st, 0, 'low'); C.careMark(st, -1, 'rough'); C.careMark(st, 99, 'rough');
  carts[0].fuel = 0;
  assert.equal(C.careStep(st, 0, carts, ON), null);
});

test('the serious popups put the arrow over the shed; a dry cart cannot drive there', () => {
  assert.deepEqual(['rough', 'low', 'empty'].map(C.carePoints), [true, true, false]);
});

test('the lines fit the centre slot and say where to go', () => {
  for (const k of ['rough', 'low', 'empty']) { assert.ok(wordCount(C.CARE_LINES[k]) <= 8, k); assert.match(C.CARE_LINES[k], /shed/); }
  assert.match(C.CARE_LINES.rough, /breaking down/);
  assert.ok(wordCount(C.CARE_LINES.mate('Pip')) <= 8);
});

test('mates: one feed line when somebody else\'s cart goes rough, never for mine, never twice', () => {
  const seen = C.matesState(), carts = [{ wear: 0.3, driver: 'me' }, { wear: 0.3, driver: 'pip' }];
  const frames = n => { const out = []; for (let i = 0; i < n; i++) { const k = C.matesStep(seen, carts, 'me', ON); if (k >= 0) out.push(k); } return out; };
  assert.deepEqual(frames(50), [], 'dented is not a mate\'s business');
  carts[0].wear = 0.6; carts[1].wear = 0.6;
  assert.deepEqual(frames(50), [1], 'Pip\'s cart, once; mine is the popup\'s');
  carts[1].wear = 0; frames(1); carts[1].wear = 0.7;
  assert.deepEqual(frames(50), [1], 'again after a repair');
  const s2 = C.matesState(), parked = [{ wear: 0.9, driver: null }];
  assert.equal(C.matesStep(s2, parked, 'me', ON), -1, 'a parked wreck is nobody\'s news');
  parked[0].driver = 'pip';
  assert.equal(C.matesStep(s2, parked, 'me', ON), 0, 'until somebody drives it');
  assert.equal(C.matesStep(C.matesState(), [{ wear: 0.9, driver: 'pip' }], 'me', { gas: true }), -1, 'no repairs here');
});

// ---- the drive-up ---------------------------------------------------------------------
const FAR = { x: AT.x, z: AT.z - 30 };
// Drive in from far away and stop at (x, z): the frames until the shop opens (or -1 within `secs`).
function arrive(st, { x = AT.x - 2, z = AT.z - 0.3, v = 0, need = true, secs = 2, cart = 0 } = {}) {
  C.driveUpStep(st, cart, FAR.x, FAR.z, 5, need, 0.016);
  for (let i = 0; i < secs / 0.016; i++) if (C.driveUpStep(st, cart, x, z, v, need, 0.016)) return i;
  return -1;
}

test('the service spot holds both cart bays and sits inside the server\'s pump range', () => {
  assert.ok(C.inSpot(31, 10) && C.inSpot(35, 10));
  for (let a = 0; a < 6.3; a += 0.1) assert.ok(cartAtPump({ x: AT.x + Math.cos(a) * DRIVEUP.R, z: AT.z + Math.sin(a) * DRIVEUP.R }), 'the server serves a cart anywhere in the spot');
  assert.ok(DRIVEUP.LEAVE > GARAGE.CART_R, 'armed again only past where the shop shuts by itself');
});

test('what opens the shop: any dent it can fix, or a tank under half', () => {
  assert.equal(C.driveUpNeed({ wear: 0, fuel: 1 }, true, true), false, 'a sound cart with a full tank');
  assert.equal(C.driveUpNeed({ wear: 0, fuel: 0.8 }, true, true), false, 'parking in the bay with most of a tank opens nothing');
  assert.equal(C.driveUpNeed({ wear: 0, fuel: DRIVEUP.FUEL - 0.01 }, true, true), true);
  assert.equal(C.driveUpNeed({ wear: 0, fuel: 0.1 }, false, true), false, 'electric carts: no pump');
  assert.equal(C.driveUpNeed({ wear: GARAGE.WEAR_MIN, fuel: 1 }, true, true), true);
  assert.equal(C.driveUpNeed({ wear: 0.9, fuel: 1 }, true, false), false, 'no repairs (the Muni, or a machine is down)');
  assert.equal(C.driveUpNeed(null, true, true), false);
});

test('stop a cart that needs the shop in the spot and it opens, after a short dwell', () => {
  const st = C.driveUpState(), n = arrive(st);
  assert.ok(n >= 0, 'it opened');
  assert.ok(Math.abs((n + 1) * 0.016 - DRIVEUP.DWELL) < 0.05, 'after the dwell');
});

test('it does not open for a cart that needs nothing, one outside the spot, or one still rolling', () => {
  assert.equal(arrive(C.driveUpState(), { need: false }), -1);
  assert.equal(arrive(C.driveUpState(), { x: AT.x - DRIVEUP.R - 0.2, z: AT.z }), -1, 'just outside the spot');
  assert.equal(arrive(C.driveUpState(), { v: DRIVEUP.SLOW + 0.1 }), -1, 'rolling through');
  assert.equal(arrive(C.driveUpState(), { v: -(DRIVEUP.SLOW + 0.1) }), -1, 'reversing through');
  assert.ok(arrive(C.driveUpState(), { v: -0.2 }) >= 0, 'creeping backwards counts as stopped');
});

test('a three-point turn through zero speed does not open it', () => {
  const st = C.driveUpState();
  C.driveUpStep(st, 0, FAR.x, FAR.z, 5, true, 0.016);
  for (let r = 0; r < 20; r++) {
    for (let i = 0; i < 10; i++) assert.equal(C.driveUpStep(st, 0, AT.x, AT.z - 1, 0.1, true, 0.016), false);   // 0.16 s near zero
    assert.equal(C.driveUpStep(st, 0, AT.x, AT.z - 1, 3, true, 0.016), false);   // and off again: the dwell starts over
  }
});

test('after it opens (or I close it) it stays shut until I drive away and come back', () => {
  const st = C.driveUpState();
  assert.ok(arrive(st) >= 0);
  for (let i = 0; i < 600; i++) assert.equal(C.driveUpStep(st, 0, AT.x - 2, AT.z, 0, true, 0.016), false, 'parked there: shut');
  for (let i = 0; i < 100; i++) assert.equal(C.driveUpStep(st, 0, AT.x - 5, AT.z, 0, true, 0.016), false, 'shuffled inside LEAVE: still shut');
  C.driveUpStep(st, 0, AT.x - DRIVEUP.LEAVE - 0.5, AT.z, 4, true, 0.016);   // drove off
  let opened = false;
  for (let i = 0; i < 60; i++) opened ||= C.driveUpStep(st, 0, AT.x - 2, AT.z, 0, true, 0.016);
  assert.equal(opened, true, 'came back: it opens again');
});

test('climbing into a cart parked in its bay opens nothing; nor does anything on foot', () => {
  const st = C.driveUpState();
  for (let i = 0; i < 200; i++) assert.equal(C.driveUpStep(st, 0, 31, 10, 0, true, 0.016), false);
  // on foot the step is inert and forgets the cart (the Interact prompt at the pump is unchanged, in main.js)
  for (let i = 0; i < 200; i++) assert.equal(C.driveUpStep(st, -1, AT.x, AT.z, 0, true, 0.016), false);
  assert.deepEqual(st, { cart: -1, armed: false, still: 0 });
  // drove off, got out in the field, walked back, climbed into another cart in the bay: still nothing
  C.driveUpStep(st, 0, FAR.x, FAR.z, 5, true, 0.016); C.driveUpStep(st, -1, 0, 0, 0, true, 0.016);
  for (let i = 0; i < 200; i++) assert.equal(C.driveUpStep(st, 1, 35, 10, 0, true, 0.016), false);
});

test('arriving with no need does not use up the spot: a need that turns up while stopped there opens it', () => {
  const st = C.driveUpState();
  assert.equal(arrive(st, { need: false }), -1);
  let opened = false;
  for (let i = 0; i < 60; i++) opened ||= C.driveUpStep(st, 0, AT.x - 2, AT.z, 0, true, 0.016);
  assert.equal(opened, true);
});

test('the driver\'s prompt on the way in: only when stopping would open something', () => {
  const st = C.driveUpState();
  assert.equal(C.driveUpHint(st, AT.x, AT.z - 8, true), null, 'not armed (just climbed in)');
  assert.match(C.driveUpHint(st, AT.x - 2, AT.z, true, 'LB'), /Shed shut .* LB get out/, 'parked in the spot with the shop shut: how to get it back');
  assert.equal(C.driveUpHint(st, AT.x - 2, AT.z, false, 'LB'), null);
  st.armed = true;
  assert.match(C.driveUpHint(st, AT.x, AT.z - 8, true), /Stop at the repair shed/);
  assert.equal(C.driveUpHint(st, AT.x, AT.z - 8, false), null);
  assert.equal(C.driveUpHint(st, AT.x, AT.z - DRIVEUP.NEAR - 1, true), null, 'too far out');
});
