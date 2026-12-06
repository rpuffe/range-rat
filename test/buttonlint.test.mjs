// fb4 controls lane (design/fb4-controls.md): no string in web/js names a button except through bindings.js, so a prompt
// can't name the wrong button after a remap. scripts/buttonlint.mjs tokenizes every file with the acorn parser Node
// bundles (hence the child process with --expose-internals).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/buttonlint.mjs', import.meta.url));
const lint = src => JSON.parse(execFileSync(process.execPath, ['--expose-internals', '--input-type=module', '-e',
  `import { offenders } from ${JSON.stringify(new URL('../scripts/buttonlint.mjs', import.meta.url).href)};\nconsole.log(JSON.stringify(offenders(${JSON.stringify(src)}).map(o => o.text)))`], { encoding: 'utf8' }));

test('no hard-coded button glyph or key name in any web/js string (only bindings.js spells them)', () => {
  let out;
  try { out = execFileSync(process.execPath, ['--expose-internals', script, '--json'], { encoding: 'utf8' }); }
  catch (e) { out = e.stdout; }
  assert.deepEqual(JSON.parse(out).map(h => `${h.file}:${h.line} ${h.text}`), []);
});

test('the lint is red on the audit\'s offenders and quiet on key codes and comments', () => {
  assert.equal(lint("export const TOY = 'Ⓐ: toss a hat';").length, 1, 'the old replace-the-glyph prompt');
  assert.equal(lint("const d = 'Hold LB or F at one to lap the Ping Track.';").length, 1, 'shop copy naming a button');
  assert.equal(lint('const t = `${pad ? "RT/LT drive" : "W/S drive"} · go`;').length, 1, 'a template naming one');
  assert.equal(lint("if (e.code === 'Space' || k === 'Escape') go(); // Hold RT to spray").length, 0, 'key codes and comments are fine');
  assert.equal(lint("const s = `Hold ${btn('use', d)} to spray`;").length, 0, 'named through bindings');
});
