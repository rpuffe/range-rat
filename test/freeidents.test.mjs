// Wave 3 rev lane (design/fb3-rev.md): no module uses a name it never declares, and no module imports a name its
// target does not export. bootSh (washables.js), plugging (main.js) and INSPECTOR_LABEL (county.mjs) each shipped as a
// ReferenceError that node --test could not see, because nothing here imports the browser views. scripts/freeidents.mjs
// parses every file with the acorn parser Node bundles (hence the child process with --expose-internals).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/freeidents.mjs', import.meta.url));
const run = code => JSON.parse(execFileSync(process.execPath, ['--expose-internals', '--input-type=module', '-e',
  `import { freeIdents } from ${JSON.stringify(new URL('../scripts/freeidents.mjs', import.meta.url).href)};\n${code}`], { encoding: 'utf8' }));
const free = (src, browser = true) => run(`console.log(JSON.stringify(freeIdents(${JSON.stringify(src)}, { browser: ${browser} }).map(r => r.name)))`);

test('every module in web/js, server and the bots declares every name it uses, and imports only what exists', () => {
  let out;
  try { out = execFileSync(process.execPath, ['--expose-internals', script, '--json'], { encoding: 'utf8' }); }
  catch (e) { out = e.stdout; }
  const hits = JSON.parse(out);
  assert.deepEqual(hits.map(h => `${h.file}:${h.line} ${h.name}`), []);
});

test('the checker is red on the bootSh bug (e69ed89^: used in a closure, never declared)', () => {
  const src = `import { pick } from './x.js';
export function makeBoots(scene) { const g = 1; return { tick(dt) { if (bootSh) bootSh.visible = g > dt; pick(dt); } }; }`;
  assert.deepEqual(free(src), ['bootSh', 'bootSh']);
});

test('the checker is quiet on what scoping allows: hoisting, shadowing, patterns, labels, keys, re-exports', () => {
  const src = `export { CREEK_DIVE } from './dive.js';
const later = () => hoisted() + K;
function hoisted() { var v = 1; { var w = v; } return w; }
const K = 2, { a, b: [c = a, ...d], ...e } = { a: 1 };
class C { #p = 1; static s = C.name; m({ x = c } = {}) { return this.#p + x + d.length + e.q; } }
const o = { later, k: 1, [K]: 2 }; outer: for (const i of [1]) { for (let j = 0; j < 1; j++) continue outer; }
try { o.k(); } catch ({ message }) { message.trim(); }
const f = function self(n) { return n ? self(n - 1) : arguments.length; };
export { o as default, f, d };
document.title = String(window.innerWidth) + Math.PI + performance.now();`;
  assert.deepEqual(free(src), []);
});

test('the checker flags a Node-only global in a browser module but not in the server', () => {
  assert.deepEqual(free('export const env = process.env.X;', true), ['process']);
  assert.deepEqual(free('export const env = process.env.X;', false), []);
});
