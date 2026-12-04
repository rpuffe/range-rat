// Recs #8: people.js's part-geometry cache is capped (an LRU over the looks nobody alive is wearing), so a long shift's
// stream of new customer looks can't grow the GPU's geometry count forever; a live person's geometry is never disposed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const lib = f => new URL('../web/lib/' + f, import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(lib('three.module.min.js'))}, shortCircuit: true } : next(s, c); }`));
const { buildPerson, releasePerson, geoCacheStats, GEO_CACHE } = await import('../web/js/people.js');

const geosOf = p => { const s = new Set(); p.root.traverse(o => { if (o.isMesh) s.add(o.geometry); }); return s; };
// a customer in its own colours: every look is new
const customer = i => buildPerson({ seed: 'c' + i, shirt: 0x100000 + i * 7919, pants: 0x200000 + i * 104729, skin: 0x300000 + i * 13 });

test('the cache stays under its cap as new looks come and go, and never disposes what a live person wears', () => {
  const disposed = new Set();
  const watch = p => { for (const g of geosOf(p)) g.addEventListener('dispose', () => disposed.add(g)); };
  const keep = customer(-1); watch(keep);                     // someone who stays all shift
  const live = [];
  for (let i = 0; i < 600; i++) {
    const p = customer(i); watch(p); live.push(p);
    if (live.length > 14) releasePerson(live.shift());        // the crowd's budget: about 14 full figures at a time
  }
  const st = geoCacheStats();
  assert.ok(st.size <= GEO_CACHE.CAP, `cache ${st.size} entries (cap ${GEO_CACHE.CAP})`);
  assert.ok(disposed.size > 0, 'old looks were disposed');
  for (const p of [keep, ...live]) for (const g of geosOf(p)) assert.ok(!disposed.has(g), 'a live person keeps every geometry');
  assert.equal(releasePerson(keep) >= 0, true); assert.equal(releasePerson(keep), 0, 'releasing twice is a no-op');
});

test('a look in use is shared, not rebuilt; a released look that is still cached comes back without a rebuild', () => {
  const a = buildPerson({ seed: 'same' }), b = buildPerson({ seed: 'same' });
  assert.deepEqual([...geosOf(a)].filter(g => geosOf(b).has(g)).length > 5, true, 'two people in one look share their parts');
  releasePerson(a);
  const c = buildPerson({ seed: 'same' });
  for (const g of geosOf(b)) if (geosOf(c).has(g)) { assert.ok(g.attributes.position, 'still a live buffer'); }
  assert.ok([...geosOf(c)].filter(g => geosOf(b).has(g)).length > 5);
});
