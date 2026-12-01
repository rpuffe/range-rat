// Build what's missing #4 (design/models-pilot.md): "Gary's mats are never named" (scorecard, round 11). The
// clipboard markers' rules: which mats, and whether each would pass his check now.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { garyMarks } from '../web/js/garymarkrules.js';
import { GARY, LINE } from '../web/js/sim.js';

const dirty = GARY.CLEAN + 0.1, clean = GARY.CLEAN - 0.1;

test('solo: only his two named mats get a clipboard, red while dirty, green once clean', () => {
  const m = garyMarks({ phase: 'warn', mats: ['mat3', 'mat1'], nAct: 6 }, { mat1: clean, mat3: dirty, mat0: dirty }, 6);
  assert.deepEqual(m.map(k => [k.id, k.pass]), [['mat3', false], ['mat1', true]]);
  assert.equal(m[0].x, LINE[3].x, 'standing by that mat');
});

test('a crew: every mat in play gets one (nAct, the server\'s activeMats)', () => {
  const m = garyMarks({ phase: 'warn', mats: null, nAct: 8 }, { mat0: dirty }, 10);
  assert.equal(m.length, 8);
  assert.equal(m.filter(k => !k.pass).length, 1);
  assert.equal(GARY.CLEAN, 0.34, 'the pass line the markers use is his');
  assert.equal(garyMarks({ phase: 'warn', mats: [], nAct: 8 }, {}, 10).length, 8, 'an empty list means a crew');
});

test('they show while his mats are ahead of him, and go once he\'s past them', () => {
  const g = to => ({ phase: 'drive', to, nAct: 6 });
  assert.equal(garyMarks({ phase: 'warn', nAct: 6 }).length, 6);
  assert.equal(garyMarks(g('sign')).length, 6);
  assert.equal(garyMarks(g('mats')).length, 6);
  for (const to of ['cart', 'kitchen', 'stand']) assert.equal(garyMarks(g(to)).length, 0, `driving to ${to}: gone`);
  for (const phase of ['done', 'verdict', undefined]) assert.equal(garyMarks({ phase, nAct: 6 }).length, 0);
  assert.equal(garyMarks(null).length, 0);
});

test('the server sends his mats and the mats in play, and the client draws them', () => {
  const crew = readFileSync(new URL('../server/crew.mjs', import.meta.url), 'utf8');
  assert.match(crew, /mats: this\.gary\.mats \?\? null, nAct: activeMats\(this\.onlineCount\(\), this\.up\)/);
  const main = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /garyMarks\.update\(s\);/); assert.match(main, /garyMarks\.tick\(sceneT\);/);
});
