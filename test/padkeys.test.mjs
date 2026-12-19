// Controller menus: the controller arriving as key events (web/js/padkeys.js), merged into the pad snapshot
// (pad.js readPad), and the focus moves every card relies on (pad.js navPick). The live pass over the real
// menus is scripts/padnav-check.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BTN, readPad, navPick } from '../web/js/pad.js';
import { padKeyButton, createKeyPad, HOLD_MS } from '../web/js/padkeys.js';
import { padlogLine } from '../web/js/padlog.js';

const src = f => readFileSync(new URL('../web/' + f, import.meta.url), 'utf8');
const btn = on => ({ pressed: on, touched: on, value: on ? 1 : 0 });
const gamepad = (held = []) => ({ id: 'Xbox', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => btn(held.includes(i))) });

test("Windows' gamepad keys are pad buttons in every browser", () => {
  assert.equal(padKeyButton({ keyCode: 203 }), BTN.UP);
  assert.equal(padKeyButton({ keyCode: 204 }), BTN.DOWN);
  assert.equal(padKeyButton({ keyCode: 195 }), BTN.A);
  assert.equal(padKeyButton({ keyCode: 196 }), BTN.B);
  assert.equal(padKeyButton({ keyCode: 207 }), BTN.MENU);
  assert.equal(padKeyButton({ key: 'GamepadDPadUp', keyCode: 0 }), BTN.UP);
  assert.equal(padKeyButton({ key: 'GamepadB' }), BTN.B);
});

test('the arrows and Enter are the D-pad and A on an Xbox only', () => {
  for (const [code, b] of [['ArrowUp', BTN.UP], ['ArrowDown', BTN.DOWN], ['ArrowLeft', BTN.LEFT], ['ArrowRight', BTN.RIGHT], ['Enter', BTN.A]]) {
    assert.equal(padKeyButton({ code, key: code }, { xbox: true }), b, code + ' on an Xbox');
    assert.equal(padKeyButton({ code, key: code }, { xbox: false }), -1, code + ' on a PC stays a key');
  }
  for (const code of ['Tab', 'Escape', 'KeyW', 'Space']) assert.equal(padKeyButton({ code, key: code }, { xbox: true }), -1, code);
});

test('a text box keeps Enter and left / right; up and down still leave it', () => {
  const o = { xbox: true, typing: true };
  assert.equal(padKeyButton({ code: 'Enter' }, o), -1);
  assert.equal(padKeyButton({ code: 'ArrowLeft' }, o), -1);
  assert.equal(padKeyButton({ code: 'ArrowRight' }, o), -1);
  assert.equal(padKeyButton({ code: 'ArrowUp' }, o), BTN.UP);
  assert.equal(padKeyButton({ code: 'ArrowDown' }, o), BTN.DOWN);
  assert.equal(padKeyButton({ keyCode: 196 }, o), BTN.B, 'a gamepad key is never text');
});

test('a key-button is held until its keyup, or lets go on its own if the keyup never comes', () => {
  const k = createKeyPad();
  assert.equal(k.held(0), null);
  k.press(BTN.UP, 1000);
  assert.equal(k.held(1100)[BTN.UP], true);
  assert.equal(k.release(BTN.UP), true);
  assert.equal(k.release(BTN.UP), false, 'not held: the keyup is an ordinary one');
  assert.equal(k.held(1150), null);
  k.press(BTN.A, 2000);
  assert.equal(k.held(2000 + HOLD_MS - 1)[BTN.A], true);
  assert.equal(k.held(2000 + HOLD_MS), null, 'a lost keyup cannot hold a button down for good');
  k.press(BTN.A, 3000); k.press(BTN.A, 3400);   // key repeat keeps it held
  assert.equal(k.held(3000 + HOLD_MS + 100)[BTN.A], true);
  k.clear(); assert.equal(k.held(3000 + HOLD_MS + 100), null);
});

test('D-pad up as a key event is one fresh press of UP, with no gamepad connected', () => {
  const k = createKeyPad();
  let pad = readPad([null, null], null, k.held(0));
  assert.equal(pad, null, 'no pad and no keys: nothing');
  k.press(BTN.UP, 10);
  pad = readPad([null, null], pad, k.held(20));
  assert.equal(pad.pressed[BTN.UP], true);
  assert.equal(pad.active, true);
  pad = readPad([null, null], pad, k.held(40));
  assert.equal(pad.pressed[BTN.UP], false, 'held, not pressed again');
  assert.equal(pad.down[BTN.UP], true);
  k.release(BTN.UP);
  pad = readPad([null, null], pad, k.held(60));
  assert.equal(pad.released[BTN.UP], true, 'the release is seen once (a held Call or Interact must let go)');
  pad = readPad([null, null], pad, k.held(70));
  assert.equal(pad, null, 'then nothing again');
  k.press(BTN.UP, 80);
  assert.equal(readPad([null, null], pad, k.held(90)).pressed[BTN.UP], true);
});

test('a press that arrives as a gamepad button and as a key is still one press', () => {
  const k = createKeyPad();
  let pad = readPad([gamepad()], null, k.held(0));
  pad = readPad([gamepad([BTN.A])], pad, k.held(16));          // the Gamepad API first
  assert.equal(pad.pressed[BTN.A], true);
  k.press(BTN.A, 20);                                           // then the key event for the same press
  pad = readPad([gamepad([BTN.A])], pad, k.held(32));
  assert.equal(pad.pressed[BTN.A], false);
  pad = readPad([gamepad()], pad, k.held(48));                  // the button lets go, the key a moment later
  assert.equal(pad.released[BTN.A], false);
  k.release(BTN.A);
  pad = readPad([gamepad()], pad, k.held(64));
  assert.equal(pad.released[BTN.A], true);
});

test('a real pad reads the same with no key-buttons', () => {
  const g = gamepad([BTN.UP]); g.axes = [0.9, 0, 0, 0]; g.buttons[BTN.RT] = { pressed: false, touched: true, value: 0.8 };
  const pad = readPad([g], null);
  assert.equal(pad.pressed[BTN.UP], true);
  assert.equal(pad.down[BTN.RT], true, 'an analog trigger past half is down');
  assert.equal(pad.rt, 0.8);
  assert.ok(pad.lx > 0.8);
  assert.equal(pad.down.length, 17);
});

// ---- focus moves: a card laid out like the pause row over a column of settings
const el = (id, x, y, w = 100, h = 40) => ({ id, getBoundingClientRect: () => ({ left: x, top: y, width: w, height: h }) });
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const reach = (from, ts) => { const seen = new Set([from]), q = [from]; while (q.length) { const c = q.pop(); for (const [dx, dy] of DIRS) { const n = navPick(c, ts, dx, dy); if (n && !seen.has(n)) { seen.add(n); q.push(n); } } } return seen; };

test('focus moves to the nearest control in the direction pressed, and stops at the edge', () => {
  const row = [el('resume', 0, 0), el('shop', 120, 0), el('settings', 240, 0)];
  assert.equal(navPick(row[0], row, 1, 0).id, 'shop');
  assert.equal(navPick(row[1], row, 1, 0).id, 'settings');
  assert.equal(navPick(row[2], row, 1, 0), null, 'no wrap: the edge holds focus where it is');
  assert.equal(navPick(row[1], row, -1, 0).id, 'resume');
  assert.equal(navPick(row[1], row, 0, 1), null);
  assert.equal(navPick(null, row, 0, 1).id, 'resume', 'nothing focused: the first control');
});

test('every control on a mixed card can be reached, and can get back (no trap)', () => {
  const ts = [el('s1', 100, 0, 300), el('s2', 100, 50, 300), el('t1', 320, 100, 80), el('t2', 320, 150, 80), el('back', 180, 220, 120),
    el('a', 0, 300), el('b', 120, 300), el('c', 240, 300), el('d', 360, 300)];
  for (const t of ts) assert.equal(reach(t, ts).size, ts.length, `from ${t.id}`);
});

// ---- the wiring (a source scan, like test/pad.test.mjs)
test('main.js: key-buttons join the pad snapshot, and D-pad up still opens the shop', () => {
  const main = src('js/main.js');
  assert.match(main, /readPad\(vr\.pads\(navigator\.getGamepads\?\.\(\)\), pad, keyPad\.held\(performance\.now\(\)\)\)/);
  assert.match(main, /if \(pad\.pressed\[BTN\.UP\]\) toggleStore\(true\);/);
  assert.match(main, /const kb = padKeyButton\(e, padKeyOpts\(\)\);\s*\n\s*if \(kb >= 0\) \{ keyPad\.press\(kb, performance\.now\(\)\); e\.preventDefault\(\); return; \}/);
  assert.match(main, /if \(!pad\) \{ rtSpray = false; navHeld = 0;/, "a pad's first press is not held off");
  assert.match(main, /ownKeys = \(\) => kitchen\.isOpen \|\| garage\.isOpen \|\| chestCheck\.isOpen/, 'the overlays keep their held arrows');
});

test('the pause card has a Shop button: the shop never needs the D-pad', () => {
  assert.match(src('index.html'), /<button id="pause-shop" class="quiet">Shop<\/button>/);
  assert.match(src('js/main.js'), /\$\('pause-shop'\)\.addEventListener\('click', \(\) => \{ pause\(false, false\); toggleStore\(true\); \}\);/, 'no mouse relock under the shop');
});

test('?padlog prints the last key event and the emulation mode', () => {
  const line = padlogLine({ down: [], key: 'ArrowUp/ArrowUp/38', emu: 'mouse' });
  assert.match(line, /key ArrowUp\/ArrowUp\/38/);
  assert.match(line, /emu mouse/);
  assert.doesNotMatch(padlogLine({ down: [] }), /key|emu/);
});
