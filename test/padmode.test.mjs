// Pad lane: Edge-on-Xbox mouse mode and pad focus (web/js/padmode.js), on stubs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyEmulation, createEmulationKeeper, isStaleFocus, focusGuard } from '../web/js/padmode.js';

test('desktop browsers (no property) are left alone', () => {
  assert.equal(applyEmulation({}), 'unsupported');
  assert.equal(applyEmulation(null), 'unsupported');
});

test('Xbox Edge: mouse mode is switched off with "gamepad"', () => {
  const nav = { gamepadInputEmulation: 'mouse' };
  assert.equal(applyEmulation(nav), 'set');
  assert.equal(nav.gamepadInputEmulation, 'gamepad');
  assert.equal(applyEmulation(nav), 'ok');
});

test('a property that refuses the write reports unsupported, never throws', () => {
  const nav = { get gamepadInputEmulation() { return 'mouse'; }, set gamepadInputEmulation(v) { throw new Error('no'); } };
  assert.equal(applyEmulation(nav), 'unsupported');
});

test('the keeper sets it at once and puts it back after Edge resets it', () => {
  const nav = { gamepadInputEmulation: 'mouse' }, ls = {};
  const target = { addEventListener: (e, f) => { ls[e] = f; } };
  const k = createEmulationKeeper({ nav, targets: [target] });
  assert.equal(nav.gamepadInputEmulation, 'gamepad');
  assert.equal(k.reapplied, 0);
  nav.gamepadInputEmulation = 'mouse';   // e.g. the page regained focus after the day-end card
  ls.fullscreenchange();
  assert.equal(nav.gamepadInputEmulation, 'gamepad');
  nav.gamepadInputEmulation = 'mouse';
  k.tick(0.5); assert.equal(nav.gamepadInputEmulation, 'mouse');   // within the second
  k.tick(0.6); assert.equal(nav.gamepadInputEmulation, 'gamepad');
  assert.equal(k.reapplied, 2);
  for (const e of ['gamepadconnected', 'focus', 'visibilitychange', 'pointerlockchange']) assert.ok(ls[e], e);
});

const doc = { body: { id: 'body' }, documentElement: {} };
const btn = (o = {}) => ({ isConnected: true, disabled: false, closest: () => null, ...o });

test('stale focus: detached, disabled, hidden, or outside the open card', () => {
  const inCard = btn(), root = { contains: x => x === inCard || x.inCard };
  assert.equal(isStaleFocus(inCard, root, doc), false);
  assert.equal(isStaleFocus(btn({ isConnected: false, inCard: true }), root, doc), true);
  assert.equal(isStaleFocus(btn({ disabled: true, inCard: true }), root, doc), true);
  assert.equal(isStaleFocus(btn({ inCard: true, closest: () => ({}) }), root, doc), true);
  assert.equal(isStaleFocus(btn(), root, doc), true);   // not in the card
});

test('nothing focused is not stale: Ⓐ only focuses then (menufocus.js)', () => {
  const root = { contains: () => false };
  assert.equal(isStaleFocus(null, root, doc), false);
  assert.equal(isStaleFocus(doc.body, root, doc), false);
});

test('the guard hands stale focus to the primary, and does nothing with no card or valid focus', () => {
  const next = btn(), root = { contains: x => x === next };
  assert.equal(focusGuard({ root, active: btn({ isConnected: false }), doc, primary: () => next }), next);
  assert.equal(focusGuard({ root, active: next, doc, primary: () => { throw new Error('unused'); } }), null);
  assert.equal(focusGuard({ root: null, active: btn(), doc, primary: () => next }), null);
});

import { readFileSync } from 'node:fs';
test('main.js wires the keeper before the pad poll and pokes it on card changes', () => {
  const src = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.match(src, /createEmulationKeeper\(\{ nav: navigator/);
  assert.match(src, /padMode\.tick\(dt\)/);
  assert.match(src, /root !== wasRoot\) padMode\.poke\(\)/);
  assert.match(src, /focusGuard\(/);
});
