// fb2-knight: the suit of armour look on a Rat: visibility swaps (the suit over the mattress, the hat and the shirt) and the shared geometry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
const lib = f => new URL('../web/lib/' + f, import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(lib('three.module.min.js'))}, shortCircuit: true } : next(s, c); }`));
const { buildPerson } = await import('../web/js/people.js');

const vis = p => { const v = []; p.root.traverse(o => { if (o.isMesh && o.visible) v.push(o); }); return v; };

test('the suit hides the mattress and hat, shows a body and a helmet, and the helmet geometry is shared per plume colour', () => {
  const a = buildPerson({ seed: 1, staff: true, shirt: 0xe8473a }), b = buildPerson({ seed: 2, staff: true, shirt: 0xe8473a });
  a.setHardHat(true); a.setMattress(true);
  const shown = p => ['chest', 'mattress', 'hardHat', 'suitBody', 'helmet'].filter(k => p.parts[k].visible);
  assert.deepEqual(shown(a), ['chest', 'mattress', 'hardHat']);
  a.setSuit(true); b.setSuit(true);
  assert.deepEqual(shown(a), ['suitBody', 'helmet']);
  assert.equal(a.suit, true);
  const geos = p => vis(p).map(m => m.geometry);
  const shared = geos(a).filter(g => geos(b).includes(g));
  assert.ok(shared.length >= 2, 'the suit body and the helmet are the same geometry objects on both Rats');
  a.setSuit(false);
  assert.deepEqual(shown(a), ['chest', 'mattress', 'hardHat']);
});

test('the Low suit is cheaper', () => {
  const tris = p => vis(p).reduce((n, m) => n + m.geometry.attributes.position.count, 0);
  const hi = buildPerson({ seed: 3, staff: true, shirt: 0x3a6fe8 }), lo = buildPerson({ seed: 3, staff: true, shirt: 0x3a6fe8, low: true });
  hi.setSuit(true); lo.setSuit(true);
  assert.ok(tris(lo) < tris(hi));
});

test('a customer carries no crew gear', () => {
  const c = buildPerson({ seed: 'c1' }), n = vis(c).length;
  c.setHardHat(true); c.setMattress(true); c.setSuit(true); c.setPack(true); c.setDive(2); c.armourImpact('clang');
  assert.equal(vis(c).length, n);
  assert.equal(c.parts.suitBody, null);
});
