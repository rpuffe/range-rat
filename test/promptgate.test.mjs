// Recs #1 (fb2-qa UX issue 1): the bottom prompt stays up under the memo, toasts and tips, and hides only for a full
// centre card, a stamp, or an item whose box would meet it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { promptGate, boxesMeet, promptBand, PROMPT_BOX } from '../web/js/promptgate.js';
import { createSayModel } from '../web/js/say.js';
import { PRI } from '../web/js/centre.js';

test('the gate: cards and stamps hide the prompt; memo, PA, alerts, toasts and tips are measured; the checklist never hides it', () => {
  assert.equal(promptGate(null), 'show');
  assert.equal(promptGate({ pri: PRI.STORY, kind: 'CARD' }), 'hide', 'the story card');
  assert.equal(promptGate({ pri: PRI.END, kind: null }), 'hide', 'the end card (priority 0)');
  assert.equal(promptGate({ pri: PRI.STAMP, kind: 'STAMP' }), 'hide', "the bell's stamp, MOW-E CLEAN");
  for (const kind of ['MEMO', 'PA', 'ALERT', 'TOAST', 'TIP']) assert.equal(promptGate({ pri: 3, kind }), 'check', kind);
  assert.equal(promptGate({ pri: PRI.CHECK, kind: 'CHECK', idle: true }), 'show', 'the checklist sits top left');
  assert.equal(PROMPT_BOX.TOAST, 'toast'); assert.equal(PROMPT_BOX.MEMO, 'memo');
});

test('a memo or a toast from the say queue is measured, not a blanket hide (the "wash the X" prompt at 4 of 7 venues)', () => {
  let t = 0;
  const m = createSayModel({ now: () => t });
  m.say('MEMO', 'Day 3. The sign needs a wash.');
  t = 1; m.update();
  assert.equal(m.visible?.kind, 'MEMO');
  assert.equal(promptGate(m.centre.up()), 'check');
  t = 20; m.update(); m.say('TOAST', '+$12 banked'); t = 21; m.update();
  assert.equal(m.visible?.kind, 'TOAST');
  assert.equal(promptGate(m.centre.up()), 'check');
});

test('boxes: the 720p and 1080p layouts keep the memo, toast, tip and PA card clear of the prompt band', () => {
  assert.equal(boxesMeet({ top: 0, bottom: 10, left: 0, right: 10 }, { top: 10.5, bottom: 20, left: 0, right: 10 }), false);
  assert.equal(boxesMeet({ top: 0, bottom: 10, left: 0, right: 10 }, { top: 10.5, bottom: 20, left: 0, right: 10 }, 1), true, 'pad');
  assert.equal(boxesMeet({ top: 0, bottom: 0, left: 0, right: 10 }, { top: 0, bottom: 20, left: 0, right: 10 }), false, 'not laid out');
  // index.html: #prompt top 58 %, #memo top 14 %, #hint bottom 20 %, #toast bottom 12 %; pa.js #pa-card bottom 20 %.
  for (const [w, h, fs] of [[1280, 720, 18], [1920, 1080, 27]]) {
    const band = promptBand({ top: 0.58 * h, bottom: 0.58 * h, left: 0, right: w }, fs);
    const memo = { top: 0.14 * h, bottom: 0.14 * h + 9 * fs, left: w / 2 - 13 * fs, right: w / 2 + 13 * fs };   // a 4-line memo
    const toast = { top: 0.88 * h - 2 * fs, bottom: 0.88 * h, left: w / 2 - 8 * fs, right: w / 2 + 8 * fs };
    const tip = { top: 0.8 * h - 2 * fs, bottom: 0.8 * h, left: w / 2 - 8 * fs, right: w / 2 + 8 * fs };
    for (const [name, b] of Object.entries({ memo, toast, tip })) assert.equal(boxesMeet(b, band, fs * 0.4), false, `${name} at ${h}p`);
    const tall = { ...memo, bottom: 0.6 * h };   // a memo that grew into the band (Text size 150 %)
    assert.equal(boxesMeet(tall, band, fs * 0.4), true);
  }
});

test('main.js: the prompt hides on promptBlocked(), not on any say item', () => {
  const src = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  const line = src.split('\n').find(l => l.includes("H.text($('prompt')"));
  assert.ok(line.includes('promptBlocked()'));
  assert.ok(!line.includes('sayer.busy()'), 'the old blanket hide is gone');
});
