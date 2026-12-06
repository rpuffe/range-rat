// fb2 input lane: the one button map (web/js/bindings.js), the hop (jump.js) and the Controls screen's data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACTIONS, CONTEXTS, PAD, btn, padMap, keyRows, pageStep, titleHint, storeHint, hintHtml, ruleLine } from '../web/js/bindings.js';
import { PAGES, padSvg } from '../web/js/controlsui.js';
import { newJump, stepJump, JUMP } from '../web/js/jump.js';
import { HINTS } from '../web/js/settings.js';
import { BTN } from '../web/js/pad.js';

test('the reserved buttons: A jumps, Y swaps the hand item, LB / RB page tabs', () => {
  assert.equal(btn('jump', 'pad'), 'Ⓐ'); assert.equal(btn('jump', 'key'), 'Space');
  assert.equal(btn('hand', 'pad'), 'Ⓨ');
  assert.equal(btn('pageL', 'pad'), 'LB'); assert.equal(btn('pageR', 'pad'), 'RB');
  assert.equal(btn('use', 'pad'), 'RT'); assert.equal(btn('use', 'key'), 'Click');
  assert.equal(btn('float', 'pad'), 'Ⓐ'); assert.equal(btn('float', 'key'), 'Space');
});

test('no two actions in one context share a pad control or a key (so nothing collides)', () => {
  for (const c of CONTEXTS) {
    const acts = ACTIONS.filter(a => a.ctx.includes(c.id) && a.diagram !== false);
    const pads = acts.map(a => a.pad).filter(Boolean), keys = acts.map(a => a.key).filter(Boolean);   // fb4 controls: 1 / 2 / 3 and the wheel are keyboard only
    assert.equal(new Set(pads).size, pads.length, `${c.id} pad: ${pads}`);
    if (c.id !== 'menu') assert.equal(new Set(keys).size, keys.length, `${c.id} keys: ${keys}`);   // menus reuse Enter / Esc across pad buttons by design
  }
});

test('every action has a label, a pad glyph and a key, and its pad control exists', () => {
  for (const a of ACTIONS) { assert.ok(a.label && (PAD[a.pad] || (a.pad === null && a.key)) && (a.key || a.id === 'cancel'), a.id); assert.ok(a.label.length <= 28, a.label); }
  assert.throws(() => btn('nope', 'pad'));
});

test('the pad map per context matches the contract', () => {
  const foot = padMap('foot');
  assert.deepEqual(['A', 'RT', 'X', 'Y', 'LB', 'B', 'DU', 'DD', 'MENU', 'VIEW'].filter(c => !foot[c]), []);
  assert.match(foot.A, /Jump/); assert.match(foot.LB, /clock out/i);   // fb4 controls: LB is Call (holds only)
  assert.match(foot.X, /Interact/); assert.match(foot.RT, /pick up/);
  assert.match(padMap('swim').A, /Float/);
  assert.match(padMap('cart').RT, /Gas/); assert.match(padMap('cart').X, /out/i);   // fb4 controls: X / E gets in and out
  assert.match(padMap('menu').LB, /Previous/); assert.match(padMap('menu').RB, /Next/);
  assert.ok(keyRows('foot').some(([k, l]) => k === 'Space' && /Jump/.test(l)));
});

// fb4 answers (owner-approved): the knife has its own button, Call of Duty style (R3 on the pad, V on keys); Y / Q only
// swap collection and the washer; the right mouse button is a second Interact; the pond treasure is Interact's.
test('fb4 answers: R3 / V for the knife, Y / Q swap collection and the washer, right click interacts', () => {
  const foot = padMap('foot');
  assert.match(foot.R3, /Knife/); assert.doesNotMatch(foot.Y, /knife/i); assert.match(foot.Y, /washer/i);
  assert.equal(btn('knife', 'pad'), 'R-click'); assert.equal(btn('knife', 'key'), 'V');
  const keys = keyRows('foot');
  assert.ok(keys.some(([k, l]) => k === 'V' && /Knife/.test(l)), 'V: the knife');
  assert.ok(keys.some(([k, l]) => k === 'E / Right click' && /Interact/.test(l)), 'the right button interacts');
  assert.ok(keys.some(([k, l]) => k === 'Q / Wheel' && /washer/.test(l)), 'the wheel swaps like Q');
  assert.ok(keys.some(([k, l]) => k === '1 / 2 / 3' && /knife/.test(l)), '3 still picks the knife');
  assert.equal(btn('interact', 'key'), 'E', 'prompts still name E');
  assert.match(padMap('swim').X, /Treasure/); assert.doesNotMatch(padMap('swim').RT, /treasure/i);
  assert.match(ruleLine('pad'), /Ⓨ swaps it/);
});

test('hints are generated from the table, for both devices', () => {
  assert.match(titleHint('pad'), /Ⓐ jump/); assert.match(titleHint('key'), /Space jump/);
  assert.match(storeHint('pad'), /D-pad ↑/); assert.match(storeHint('key'), /Tab store/);
  assert.match(hintHtml('jump'), /<span class="kb">Space<\/span><span class="gp">Ⓐ<\/span>/);
  assert.match(HINTS.cart.pad, /Ⓧ gets in/); assert.match(HINTS.cart.kb, /E gets in/);
  assert.match(HINTS.wand.pad, /Ⓧ/); assert.match(HINTS.wand.kb, /\bE\b/);   // fb4 controls: the station is Interact
});

test('page step: RB / E forward, LB / Q back', () => {
  const pressed = []; pressed[BTN.RB] = true;
  assert.equal(pageStep({ pressed }), 1);
  const l = []; l[BTN.LB] = true;
  assert.equal(pageStep({ pressed: l }), -1);
  assert.equal(pageStep({ code: 'KeyE' }), 1); assert.equal(pageStep({ code: 'KeyQ' }), -1);
  assert.equal(pageStep({ code: 'KeyW' }), 0); assert.equal(pageStep(null), 0);
});

test('the Controls screen: six pages (fb4 games: the pump and repairs page), each pad page draws and lists its context', () => {
  assert.equal(PAGES.length, 6);
  for (const p of PAGES.filter(p => p.dev === 'pad')) {
    const svg = padSvg(padMap(p.ctx));
    assert.match(svg, /^<svg/); assert.ok(svg.length < 6000);
  }
  assert.ok(PAGES.some(p => p.dev === 'key'));
});

test('the hop: peak, airtime, buffering and no jumping when it is not allowed', () => {
  const j = newJump(), dt = 1 / 60;
  assert.equal(stepJump(j, dt, false, true), null);
  assert.equal(stepJump(j, dt, true, true), 'launch');
  let peak = 0, t = dt, ev;
  while (j.air && t < 3) { ev = stepJump(j, dt, false, true); peak = Math.max(peak, j.y); t += dt; }
  assert.equal(ev, 'land'); assert.equal(j.y, 0);
  assert.ok(peak > 0.6 && peak <= JUMP.MAX, `peak ${peak}`);
  assert.ok(t > 0.55 && t < 0.8, `airtime ${t}`);
  // a press just before landing still jumps (buffer)
  const k = newJump(); stepJump(k, dt, true, true);
  while (k.y < 0.2) stepJump(k, dt, false, true);
  while (k.vy > 0) stepJump(k, dt, false, true);
  while (k.y > 0.05) stepJump(k, dt, false, true);
  stepJump(k, dt, true, true);                     // pressed in the air
  let again = null; for (let i = 0; i < 20 && !again; i++) if (stepJump(k, dt, false, true) === 'launch') again = true;
  assert.ok(again, 'the buffered press launched on landing');
  // not allowed (swimming, driving, a menu): no launch, and an airborne hop is dropped
  const m = newJump(); assert.equal(stepJump(m, dt, true, false), null); assert.equal(m.air, false);
  const n = newJump(); stepJump(n, dt, true, true); stepJump(n, dt, false, true);
  assert.equal(stepJump(n, dt, false, false), 'land'); assert.equal(n.y, 0);
});

test('main.js wiring: A jumps, RT uses, X interacts, LB calls, Y swaps hands, Space is not Use', () => {
  const src = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.match(src, /pad\.pressed\[BTN\.A\]\) jumpPress = true/);
  assert.match(src, /pad\.pressed\[BTN\.RT\][^\n]*pressAct\(true\)/);
  assert.match(src, /pad\.pressed\[BTN\.LB\][^\n]*callPress\(\)/);
  assert.match(src, /pad\.pressed\[BTN\.X\][^\n]*interactPress\(\)/);
  assert.match(src, /pad\.pressed\[BTN\.Y\][^\n]*cycleHand\(\)/);
  assert.doesNotMatch(src, /e\.code === 'Space' && !e\.repeat\) pressAct/);
  assert.doesNotMatch(src, /pad\.pressed\[BTN\.A\]\) pressAct/);
  assert.match(src, /link\.move\([^\n]*jmp\.y\)/);
});

test('the server clamps and relays the hop (jy), never in water or a cart', async () => {
  const src = readFileSync(new URL('../server/crew.mjs', import.meta.url), 'utf8');
  assert.match(src, /JUMP\.MAX/); assert.match(src, /p\.jy > 0\.005 && p\.down <= 0/);
});
