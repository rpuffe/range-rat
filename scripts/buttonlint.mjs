// The button-name lint (fb4 controls lane, design/fb4-controls.md). Every prompt names its button through
// web/js/bindings.js (btn / B), so a hint can't name a button the game doesn't use for that action. The controls audit
// found about 15 strings that hard-coded one ("Ⓐ: toss a hat" was replaced at run time; "Hold LB or F" in the shop;
// "RT/LT drive" in main.js). This lists every string or template literal in web/js/** (comments are not literals) that
//   - holds a pad face glyph (Ⓐ Ⓑ Ⓧ Ⓨ), or
//   - reads as prose (it has a space) and names a button or key: RT LT LB RB, Click, Space, Esc, D-pad, L-click, R-click.
// Only bindings.js may spell them; ALLOW lists the few files that draw or log raw pad state.
//
// Zero dependencies: it borrows the acorn parser Node bundles, so it runs with --expose-internals:
//   node --expose-internals scripts/buttonlint.mjs           -> prints `file:line text`, exits 1 if any
//   node --expose-internals scripts/buttonlint.mjs --json    -> a JSON array
// test/buttonlint.test.mjs runs it.
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const acorn = require('internal/deps/acorn/acorn/dist/acorn');

export const GLYPH = /[ⒶⒷⓍⓎ]/;
export const WORD = /\b(RT|LT|LB|RB|Click|Space|Esc|L-click|R-click)\b|D-pad/;
// The button map itself, the pad reader's glyph table, the pad logger (debug overlay) and the Controls screen's drawn pad.
export const ALLOW = new Set(['web/js/bindings.js', 'web/js/pad.js', 'web/js/padlog.js', 'web/js/controlsui.js']);
// Strings that use one of the words for something other than a button: the retriever tube's shop line is its sound
// (test/fun.test.mjs pins that the tube clicks).
export const NOT_BUTTONS = /^One for every Rat\. Click, click, click\./;

export function offenders(source) {
  const out = [];
  for (const t of acorn.tokenizer(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true })) {
    if (t.type.label !== 'string' && t.type.label !== 'template') continue;
    const v = String(t.value ?? '');
    if (GLYPH.test(v) || (/\s/.test(v) && WORD.test(v) && !NOT_BUTTONS.test(v))) out.push({ line: t.loc.start.line, text: v.slice(0, 90) });
  }
  return out;
}

function* files(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (f.endsWith('.js')) yield p;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const hits = [];
  for (const p of files(join(root, 'web/js'))) {
    const file = relative(root, p).replace(/\\/g, '/');
    if (ALLOW.has(file)) continue;
    for (const h of offenders(readFileSync(p, 'utf8'))) hits.push({ file, ...h });
  }
  if (process.argv.includes('--json')) console.log(JSON.stringify(hits));
  else for (const h of hits) console.log(`${h.file}:${h.line} ${h.text}`);
  process.exit(hits.length ? 1 : 0);
}
