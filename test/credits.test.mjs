// fb4-polish: the join screen's credits (web/js/credits.js): every author in CREDITS.md, and NO SPOILERS (owner, firm):
// no model title, file, venue or what a model is ever reaches the line players see.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCredits, creditsLine } from '../web/js/credits.js';
import { VENUES } from '../web/js/sim.js';

const MD = readFileSync(new URL('../web/assets/models/CREDITS.md', import.meta.url), 'utf8');
const LINE = creditsLine(parseCredits(MD));
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = s => new RegExp(`(^|[^\\p{L}\\p{N}])${esc(s)}($|[^\\p{L}\\p{N}])`, 'iu');

test('every author in CREDITS.md is in the join credits', () => {
  // Read independently of the parser: in CREDITS.md a bold name is an author; a bold "quoted" name is a title.
  const authors = [...new Set([...MD.matchAll(/\*\*([^*]+)\*\*/g)].map(m => m[1].trim()).filter(s => !/^["“]/.test(s)))];
  assert.ok(authors.length >= 1, 'CREDITS.md names its authors in bold');
  for (const a of authors) assert.match(LINE, word(a), `${a} is credited`);
  for (const l of [...MD.matchAll(/\[([^\]]+)\]\(https?:\/\/creativecommons/g)].map(m => m[1])) assert.ok(LINE.includes(l), `${l} is named`);
});

test('the join credits carry no model, file or venue names (no spoilers)', () => {
  const titles = [...MD.matchAll(/\*\*["“]([^"”]+)["”]\*\*/g)].map(m => m[1]);
  const files = [...MD.matchAll(/([\w-]+)\.(glb|gltf|png|jpg|ogg|mp3)\b/g)].flatMap(m => [m[0], m[1]]);
  const banned = [...titles, ...files, ...VENUES.map(v => v.name), 'MOW-E', 'Gary', 'WayMow', 'boss'];
  assert.ok(titles.length >= 2 && files.length >= 4, 'the spoiler list is read from CREDITS.md');
  for (const b of banned) assert.doesNotMatch(LINE, word(b), `"${b}" must not appear on the join screen`);
  assert.match(LINE, /^Textures: /);
  // fb4-bugfix: Settings opens before play too, so it shows this same line (creditsText: GET /api/credits) and writes no
  // credit of its own: no model title, file, hidden character or author is spelled out in settings.js.
  const settings = readFileSync(new URL('../web/js/settings.js', import.meta.url), 'utf8');
  const authors = parseCredits(MD).authors;
  for (const b of [...titles, ...files.filter(f => f.includes('.')), 'MOW-E', 'Gary', 'WayMow', ...authors]) assert.doesNotMatch(settings, word(b), `"${b}" must not appear in the Settings screen`);
  assert.match(settings, /data-credits/); assert.match(settings, /creditsText\(\)/);
});

test('creditsLine: authors and licences only, empty when nothing is credited', () => {
  assert.equal(creditsLine({ authors: ['A', 'B C'], licences: ['CC0 1.0'] }), 'Textures: A, B C (CC0 1.0)');
  assert.equal(creditsLine({ authors: [], licences: ['CC0 1.0'] }), '');
});
