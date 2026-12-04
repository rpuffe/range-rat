// The owner's "do the best recommendation for each" pass (design/fb2-recs.md): the small rules that pass pinned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SHOP } from '../web/js/sim.js';
import { SIGN_BY_ID, signActive } from '../web/js/signs.js';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
// String literals only ('…', "…", `…`), with // comments stripped first: what a player can read.
const literals = text => text.split('\n').map(l => l.replace(/(^|[^:'"`])\/\/.*$/, '$1')).join('\n').match(/'[^'\n]*'|"[^"\n]*"|`[^`]*`/g) ?? [];

test('recs #5: the building is the KITCHEN everywhere a player reads it (no "snack shed" left)', () => {
  const files = [...readdirSync(new URL('../web/js/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => 'web/js/' + f),
    ...readdirSync(new URL('../server/', import.meta.url)).filter(f => f.endsWith('.mjs')).map(f => 'server/' + f), 'web/index.html'];
  const bad = [];
  for (const f of files) for (const s of literals(src(f))) if (/snack[\s-]*shed/i.test(s)) bad.push(`${f}: ${s.slice(0, 80)}`);
  assert.deepEqual(bad, []);
  const row = SHOP.find(i => i.id === 'shed');
  assert.equal(row.title, 'Kitchen');
  assert.ok(row.tiers.every(t => !/shed/i.test(t.name + ' ' + (t.desc ?? ''))), 'the shop row says kitchen');
  // one board on the hut: its own sign at the Muni, the eave's KITCHEN board from the Club
  for (let v = 0; v <= 6; v++) assert.equal(signActive(SIGN_BY_ID['shed.sign'], v) + signActive(SIGN_BY_ID.kitchen, v), 1, `venue ${v}`);
  assert.ok(src('web/js/main.js').includes("fillText('KITCHEN'"));
});
