// Wave 2, the `ui` lane: HUD writes only on change (web/js/hudset.js) and the report's fit guess (web/js/fitcard.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHudSet, quantDeg } from '../web/js/hudset.js';
import { fitGuess, FIT_MIN } from '../web/js/fitcard.js';

const stub = () => { const el = { sets: 0, cls: new Set(), style: {} }; let t = '';
  Object.defineProperty(el, 'textContent', { get: () => t, set: v => { t = v; el.sets++; } });
  el.classList = { toggle: (n, on) => { el.sets++; on ? el.cls.add(n) : el.cls.delete(n); } };
  Object.defineProperty(el, 'innerHTML', { set: () => { el.sets++; } });
  el.style = new Proxy({}, { set: (o, k, v) => { o[k] = v; el.sets++; return true; } });
  return el; };

test('a HUD element is written only when its value changes', () => {
  const H = createHudSet(), el = stub();
  for (let i = 0; i < 60; i++) H.text(el, '$1,234');
  assert.equal(el.sets, 1); assert.equal(el.textContent, '$1,234');
  H.text(el, '$1,235'); assert.equal(el.sets, 2);
  H.cls(el, 'hidden', true); H.cls(el, 'hidden', 1); H.cls(el, 'hidden', false); assert.equal(el.sets, 4);
  H.bar(el, 0.501); H.bar(el, 0.4999); assert.equal(el.style.width, '50%'); assert.equal(el.sets, 5, 'bars are quantized to 1%');
  H.turn(el, 0.01); H.turn(el, 0.02); assert.equal(el.sets, 6, 'angles are quantized to 5°');
  H.html(el, 'k1', () => '<li>'); H.html(el, 'k1', () => '<li>'); assert.equal(el.sets, 7);
  assert.equal(H.text(null, 'x'), false);
  assert.equal(quantDeg(Math.PI / 2), 90); assert.equal(quantDeg(0.03), 0);
});

test('the per-frame HUD in main.js writes through the helper (no raw textContent on the HUD ids)', () => {
  const src = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  const hud = src.slice(src.indexOf('function hud('), src.indexOf('// ---------------------------------------------------------------- spraying'));
  assert.ok(hud.length > 1000);
  assert.doesNotMatch(hud, /\$\('(cash|pocket|clock|prompt|value-main)'\)\.textContent\s*=/);
  assert.doesNotMatch(hud, /firstElementChild\.style\.width\s*=/);
});

test('the report fit: 1 when it fits, a proportional first guess, never below the floor', () => {
  assert.equal(fitGuess(300, 300), 1);
  assert.equal(fitGuess(0, 0), 1);
  assert.equal(fitGuess(400, 300), 0.75);
  assert.equal(fitGuess(5000, 300), FIT_MIN);
});
