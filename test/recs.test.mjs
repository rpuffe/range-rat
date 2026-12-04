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

test('recs #4: no knife before the backpack: no swing, no speed, no hint, no blade', async () => {
  const { Crew } = await import('../server/crew.mjs');
  const { knifeOut, handSpeedMul } = await import('../web/js/hand.js');
  const clock = { t: 1e6 };
  const crew = new Crew('KNF', { venue: 1, day: 7, venueDay: 1, up: { cart: 1, wand: 1 } }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const [a, b] = ['A', 'B'].map(n => { const p = crew.join(n); crew.connect(p); return p; });
  crew.startShift(); for (const m of crew.mats) m.next = 1e9;
  for (let i = 0; i < 4; i++) { clock.t += 50; crew.tick(0.05); }
  assert.ok(!crew.pack, 'Club day 2: no backpack yet');
  Object.assign(a, { x: 10, z: 10, yaw: 0 }); Object.assign(b, { x: 10, z: 9, yaw: 0 });
  assert.equal(crew.knifeSwing(a), false); assert.ok(!(b.down > 0));
  assert.equal(knifeOut(a.hand, crew.pack), false); assert.equal(handSpeedMul(a.hand, crew.pack), 1);
  // the client: every knife line, the blade and the swing are gated on the backpack
  const m = src('web/js/main.js');
  assert.ok(/me\.pack && performance\.now\(\) - packAt < 14000 \? `\$\{hbtn\} washer · \$\{btn\} swing the knife`/.test(m), 'the swing hint needs the pack');
  assert.ok(m.includes('knifeView.update(dt, !!me.pack && knifeOut(me.hand, me.pack)'), 'the blade needs the pack');
  assert.ok(/const canSlash = \(\) => [^\n]*knifeOut\(me\.hand, me\.pack\)/.test(m), 'the swing needs the pack');
  assert.ok(/p\.gear \?\? 0\) === 0 && s\.pack && p\.hand === 'knife'/.test(m), "a mate's blade needs the pack");
});
