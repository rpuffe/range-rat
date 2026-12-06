// Owner playtest 3 §7.1-7.2: spray on RT, sprint on L3 (web/js/padbind.js), and no exitFullscreen anywhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { BTN } from '../web/js/pad.js';
import { padBindings, RT_SPRAY } from '../web/js/padbind.js';
import { hintText } from '../web/js/settings.js';
import { wordCount } from '../web/js/say.js';

const snap = ({ pressed = [], rt = 0 } = {}) => {
  const p = Array(16).fill(false); for (const i of pressed) p[i] = true;
  return { pressed: p, down: p, rt, lt: 0 };
};

test('sprint is L3, not R3', () => {
  assert.equal(padBindings(snap({ pressed: [BTN.LS] })).sprint, true);
  assert.equal(padBindings(snap({ pressed: [BTN.RS] })).sprint, false);
  assert.equal(padBindings(null).sprint, false);
});

test('RT sprays only with the wand, never while driving or in the CCTV', () => {
  const full = snap({ rt: 1 });
  assert.equal(padBindings(full, { wand: true }).rtSpray, true);
  assert.equal(padBindings(full, { wand: false }).rtSpray, false);
  assert.equal(padBindings(full, { wand: true, driving: true }).rtSpray, false);
  assert.equal(padBindings(full, { wand: true, cctv: true }).rtSpray, false);
});

test('RT starts above 0.35 and stops below 0.2 (no flicker in between)', () => {
  assert.equal(RT_SPRAY.ON, 0.35); assert.equal(RT_SPRAY.OFF, 0.2);
  let on = false;
  const step = rt => (on = padBindings(snap({ rt }), { wand: true, rtSpray: on }).rtSpray);
  assert.deepEqual([0.3, 0.36, 0.25, 0.21, 0.19, 0.3, 0.4].map(step), [false, true, true, true, false, false, true]);
});

test('the pad sprint tip names the left stick, in 8 words', () => {
  assert.equal(hintText('sprint', true), 'L-click: press the left stick to sprint.');   // fb4 controls: the button name comes from bindings.js
  assert.ok(wordCount(hintText('sprint', true)) <= 8);
});

test('the game never calls exitFullscreen (web/js, a source scan)', () => {
  const bad = [];
  const walk = dir => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = new URL(e.name + (e.isDirectory() ? '/' : ''), dir);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.js') && /exitFullscreen|webkitExitFullscreen/.test(readFileSync(p, 'utf8'))) bad.push(e.name);
    }
  };
  walk(new URL('../web/js/', import.meta.url));
  assert.deepEqual(bad, []);
});

test('main.js: View no longer opens the shop, and R3 no longer sprints', () => {
  const src = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /pressed\[BTN\.VIEW\][^\n]*toggleStore/);   // fb2 input: View now opens the Controls screen, never the shop
  assert.doesNotMatch(src, /pressed\[BTN\.RS\]/);
  assert.doesNotMatch(src, /document\.exitPointerLock\?\.\(\); (keys|focus)/, 'cards release the pointer through releaseMouse()');
});

// fb4 answers (owner-approved): R3 is the knife (a tap out, a tap away); never in a cart, the CCTV or a crew-bay swing,
// where the right stick is the club and a hard push through can click it.
test('R3 is the knife button, ignored while driving, in the CCTV and at a crew bay', () => {
  const r3 = snap({ pressed: [BTN.RS] });
  assert.equal(padBindings(r3).knife, true);
  assert.equal(padBindings(r3, { swing: true }).knife, false, 'a stray R3 in a bay swing does nothing');
  assert.equal(padBindings(r3, { driving: true }).knife, false);
  assert.equal(padBindings(r3, { cctv: true }).knife, false);
  assert.equal(padBindings(snap({ pressed: [BTN.LS] })).knife, false, 'L3 is sprint');
  assert.equal(padBindings(null).knife, false);
});

test('main.js: R3 and V toggle the knife, the right mouse button interacts, the treasure is Interact', () => {
  const src = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.match(src, /if \(pb\.knife\) toggleKnife\(\)/);
  assert.match(src, /e\.code === 'KeyV'[^\n]*toggleKnife\(\)/);
  assert.match(src, /e\.button === 2\) \{ if \(!r2\?\.cctvOn\) interactPress\(\)/, 'right button down: Interact');
  assert.match(src, /e\.button === 2\) interactRelease\(\)/, 'right button up: let go (holds)');
  assert.match(src, /contextmenu', e => e\.preventDefault\(\)/);
  assert.doesNotMatch(src, /act\(\{ t: 'treasure' \}\); return; \}/, 'Use (RT / click) no longer takes the treasure');
  assert.match(src, /treasure: \{ can: \(\) => diveOk\(\) && treasureNear\(\)[^\n]*t: 'treasure'/);
});

test('fb4 answers: the Karambits tip names the knife button (R3 / V), not the hand swap', async () => {
  const { HINTS } = await import('../web/js/settings.js');
  assert.match(HINTS.knife.pad, /R-click/); assert.match(HINTS.knife.kb, /\bV\b/);
  assert.doesNotMatch(HINTS.knife.pad, /Ⓨ/);
  for (const t of [HINTS.knife.pad, HINTS.knife.kb]) assert.ok(wordCount(t) <= 8, t);
});
