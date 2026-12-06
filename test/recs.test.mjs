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

// fb4-tools: the knife is its own crew-wide buy now (up.knife), not part of the backpack. This test was "no knife before
// the backpack"; it now pins "no knife before the Knife upgrade", on the same Club-day-2 crew (no backpack, no knife).
test('recs #4 (fb4-tools): no knife before the Knife upgrade: no swing, no speed, no hint, no blade', async () => {
  const { Crew } = await import('../server/crew.mjs');
  const { knifeOut, handSpeedMul } = await import('../web/js/hand.js');
  const clock = { t: 1e6 };
  const crew = new Crew('KNF', { venue: 1, day: 7, venueDay: 1, up: { cart: 1, wand: 1 } }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const [a, b] = ['A', 'B'].map(n => { const p = crew.join(n); crew.connect(p); return p; });
  crew.startShift(); for (const m of crew.mats) m.next = 1e9;
  for (let i = 0; i < 4; i++) { clock.t += 50; crew.tick(0.05); }
  assert.ok(!crew.pack, 'Club day 2: no backpack yet');
  Object.assign(a, { x: 10, z: 10, yaw: 0 }); Object.assign(b, { x: 10, z: 9, yaw: 0 });
  a.hand = 'hands';   // empty hands out, but no knife bought
  assert.equal(crew.knifeSwing(a), false); assert.ok(!(b.down > 0));
  assert.equal(knifeOut(a.hand, crew.perks.knife), false); assert.equal(handSpeedMul(a.hand, crew.perks.knife), 1);
  // the client: every knife line, the blade and the swing are gated on the crew's knife (my.knife: perks(up).knife)
  const m = src('web/js/main.js');
  assert.ok(m.includes('slash: { hand: true, can: canSlash,'), 'the swing hint needs the knife (fb4 controls: the slash entry is gated by canSlash)');
  assert.ok(m.includes('knifeView.update(dt, knifeOut(me.hand, my.knife)'), 'the blade needs the knife');
  assert.ok(/const canSlash = \(\) => [^\n]*knifeOut\(me\.hand, my\.knife\)/.test(m), 'the swing needs the knife');
  assert.ok(m.includes('heldOf(p.hand, p.gear, my.knife)'), "a mate's blade needs the knife");
});

test('recs #7: the small UX fixes from fb2-qa (the knife hint, no spray line mid-spray, DENTED is a warning, report rows)', async () => {
  const { weirdKnifePrompt, weirdPrompt, WEIRD, WEIRD_KNIFE_NEAR, WEIRD_NEAR } = await import('../web/js/washrules.js');
  const { wordCount } = await import('../web/js/say.js');
  const { btn } = await import('../web/js/bindings.js');
  const { jobTone, GARAGE } = await import('../web/js/garagerules.js');
  // UX 3: with the knife out near a dirty washable, the hand button (bindings.js 'hand') and the thing
  for (const w of WEIRD) {
    const t = weirdKnifePrompt(w, btn('hand', 'pad'));
    assert.ok(t.startsWith('Ⓨ washer') && t.includes(w.name) && wordCount(t) <= 8, t);
    assert.ok(weirdKnifePrompt(w, btn('hand', 'key')).startsWith('Q washer'));
  }
  assert.ok(WEIRD_KNIFE_NEAR < WEIRD_NEAR);
  const view = src('web/js/views/washables.js');
  assert.ok(/knife = !me\.wand && !!me\.pack && !!hbtn/.test(view), 'only with the backpack and the knife out');
  const m = src('web/js/main.js');
  // fb4 answers: Y / Q swap collection <-> the washer only, so the hint shows only while collecting (from the knife Y gives
  // collection, not the washer)
  assert.ok(m.includes("views?.prompt(B('use'), B('interact'), me.wand || !me.pack || nearestBall() || !canCollect(me.hand) ? null : B('hand'))"), 'no washer hint over a ball in reach, or unless Y gives the washer');
  // UX 4: no "Hold RT to spray" while spraying (the line comes before every spray line)
  const spray = m.indexOf("if (spraying || rtSpray) return '';"), hold = m.indexOf('`Hold ${b} to spray`');
  assert.ok(spray > 0 && spray < hold);
  // UX 6: a job that needs doing is a warning (amber) or bad, never green
  assert.equal(jobTone('fix', { wear: 0.2 }), 'warn', 'DENTED');
  assert.equal(jobTone('fix', { wear: 0.8 }), 'bad', 'BEAT UP');
  assert.equal(jobTone('gas', { fuel: 0.6 }), 'warn'); assert.equal(jobTone('gas', { fuel: GARAGE.LOW / 2 }), 'bad');
  assert.ok(!/on \? GREEN : DIM\);/.test(src('web/js/garage.js')), 'the state line is no longer green for every job');
  // UX 5: the report's long rows are shorter, and a row drops its whole value to the next line instead of breaking mid-phrase
  assert.ok(!m.includes('missed washer bonus'));
  assert.ok(m.includes('<p>Unwashed at the bell <b>'));
  const html = src('web/index.html');
  assert.ok(html.includes('#report-body p { flex-wrap: wrap; row-gap: 0; }') && html.includes('#report-body p > b { margin-left: auto; text-align: right; }'));
});
