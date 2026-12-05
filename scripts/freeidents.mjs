// Free-identifier and dead-import check for the browser modules, the server and the bots (wave 3 rev lane,
// design/fb3-rev.md).
//
// The views are browser-only, so `node --test` never imports them, and a name that is used but never declared
// (bootSh, plugging, INSPECTOR_LABEL) ships as a ReferenceError that only fires in the game. This parses every
// web/js/**/*.js, server/**/*.mjs and scripts/bots/* as a module, builds its scopes, and lists:
//   - every identifier reference that no enclosing scope declares and that is not a known global;
//   - every relative import (or `export { x } from`) of a name the target module does not export, or of a missing file.
//
// Zero dependencies: it borrows the acorn parser Node itself bundles, so it must run with --expose-internals:
//   node --expose-internals scripts/freeidents.mjs            -> prints `file:line name`, exits 1 if any
//   node --expose-internals scripts/freeidents.mjs --json     -> prints a JSON array
// test/freeidents.test.mjs runs it.
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const acorn = require('internal/deps/acorn/acorn/dist/acorn');

// Browser globals the game touches. JS built-ins come from Node's own globalThis below.
const BROWSER = `window self document navigator location history screen performance console localStorage sessionStorage
requestAnimationFrame cancelAnimationFrame requestIdleCallback cancelIdleCallback setTimeout clearTimeout setInterval
clearInterval queueMicrotask fetch Headers Request Response URL URLSearchParams WebSocket EventSource Event CustomEvent
EventTarget KeyboardEvent MouseEvent PointerEvent TouchEvent GamepadEvent Image HTMLElement HTMLCanvasElement
HTMLImageElement HTMLInputElement Element Node NodeList DocumentFragment DOMParser MutationObserver ResizeObserver
IntersectionObserver AudioContext webkitAudioContext OfflineAudioContext AudioBuffer GainNode OscillatorNode Audio
Blob File FileReader FormData TextEncoder TextDecoder atob btoa alert confirm prompt getComputedStyle matchMedia
innerWidth innerHeight devicePixelRatio scrollTo addEventListener removeEventListener dispatchEvent crypto
structuredClone OffscreenCanvas ImageData ImageBitmap createImageBitmap WebGLRenderingContext WebGL2RenderingContext
CSS FontFace Worker AbortController AbortSignal BroadcastChannel visualViewport speechSynthesis
SpeechSynthesisUtterance caches indexedDB open close focus blur name status origin isSecureContext reportError
globalThis`.split(/\s+/);
// Node-only globals: allowed in server/ and the bots' drivers, a ReferenceError in the browser.
const NODE_ONLY = new Set(['process', 'Buffer', 'global', 'setImmediate', 'clearImmediate']);
const GLOBALS = new Set([...Object.getOwnPropertyNames(globalThis), ...BROWSER, 'undefined', 'NaN', 'Infinity', 'arguments']);

// Child keys of a node that are names, not references (non-computed).
function isRefPosition(parent, key, grand) {
  if (!parent) return true;
  switch (parent.type) {
    case 'MemberExpression': return key !== 'property' || parent.computed;
    case 'Property': case 'MethodDefinition': case 'PropertyDefinition': return key !== 'key' || parent.computed;
    case 'LabeledStatement': case 'BreakStatement': case 'ContinueStatement': return false;
    case 'ImportSpecifier': case 'ImportDefaultSpecifier': case 'ImportNamespaceSpecifier': return false;
    case 'ExportSpecifier': return key === 'local' && !grand?.source;   // `export { a as b }` reads a; `export { a } from` does not
    case 'ExportAllDeclaration': return false;
    case 'MetaProperty': return false;
    default: return true;
  }
}

// Names bound by a pattern (params, declarators, catch).
function patternNames(p, out = []) {
  if (!p) return out;
  switch (p.type) {
    case 'Identifier': out.push(p.name); break;
    case 'ObjectPattern': for (const q of p.properties) patternNames(q.type === 'RestElement' ? q.argument : q.value, out); break;
    case 'ArrayPattern': for (const q of p.elements) patternNames(q, out); break;
    case 'RestElement': patternNames(p.argument, out); break;
    case 'AssignmentPattern': patternNames(p.left, out); break;
  }
  return out;
}

const isFn = n => n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression';
const isScope = n => isFn(n) || n.type === 'Program' || n.type === 'BlockStatement' || n.type === 'ForStatement'
  || n.type === 'ForInStatement' || n.type === 'ForOfStatement' || n.type === 'CatchClause' || n.type === 'SwitchStatement'
  || n.type === 'ClassExpression' || n.type === 'StaticBlock';

function children(node, fn) {
  for (const key in node) {
    if (key === 'type' || key === 'start' || key === 'end' || key === 'loc') continue;
    const v = node[key];
    if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === 'string') fn(c, key); }
    else if (v && typeof v.type === 'string') fn(v, key);
  }
}

export const parse = source => acorn.parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true });

// The free names of one module: [{ name, line }]. `browser` flags Node-only globals too.
export function freeIdents(source, { browser = false } = {}) {
  const ast = typeof source === 'string' ? parse(source) : source;
  const scopeOf = new Map();          // scope node -> Set of declared names
  const parentScope = new Map();      // scope node -> enclosing scope node
  const refs = [];                    // [name, line, scope node]
  const grandOf = new Map();          // ExportSpecifier -> its declaration (only what isRefPosition needs)

  const declare = (scope, names) => { const s = scopeOf.get(scope); for (const n of names) s.add(n); };

  function walk(node, parent, key, scope, fnScope) {
    if (isScope(node)) {
      scopeOf.set(node, new Set()); parentScope.set(node, scope); scope = node;
      if (isFn(node) || node.type === 'Program' || node.type === 'StaticBlock') fnScope = node;
      if (isFn(node)) {
        for (const p of node.params) declare(node, patternNames(p));
        if (node.type === 'FunctionExpression' && node.id) declare(node, [node.id.name]);
      }
      if (node.type === 'CatchClause' && node.param) declare(node, patternNames(node.param));
      if (node.type === 'ClassExpression' && node.id) declare(node, [node.id.name]);
    }
    switch (node.type) {
      case 'VariableDeclaration':
        for (const d of node.declarations) declare(node.kind === 'var' ? fnScope : scope, patternNames(d.id)); break;
      case 'FunctionDeclaration': declare(parentScope.get(node), [node.id.name]); break;   // the name lives outside its own scope
      case 'ClassDeclaration': declare(scope, [node.id.name]); break;
      case 'ImportDeclaration': for (const s of node.specifiers) declare(scope, [s.local.name]); break;
    }
    if (node.type === 'Identifier') {
      if (isRefPosition(parent, key, grandOf.get(parent))) refs.push([node.name, node.loc.start.line, scope]);
      return;
    }
    // Declaration ids are names, not references: skip them (params and patterns are walked for their defaults).
    children(node, (c, k) => {
      if (c.type === 'ExportSpecifier') grandOf.set(c, node);
      if ((node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ClassDeclaration' || node.type === 'ClassExpression') && k === 'id') return;
      if (node.type === 'Property' && node.shorthand && k === 'key') return;   // shorthand: the value carries the reference
      walk(c, node, k, scope, fnScope);
    });
  }
  walk(ast, null, null, null, ast);

  const out = [];
  for (const [name, line, scope] of refs) {
    let s = scope, found = false;
    while (s) { if (scopeOf.get(s).has(name)) { found = true; break; } s = parentScope.get(s); }
    if (!found && (!GLOBALS.has(name) || (browser && NODE_ONLY.has(name)))) out.push({ name, line });
  }
  return out;
}

function listJs(dir) {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...listJs(p)); else if (/\.m?js$/.test(f)) out.push(p);
  }
  return out.sort();
}

// The names a module exports; null if it re-exports a whole module (`export * from`), which this does not follow.
function exportsOf(ast) {
  const names = new Set();
  for (const n of ast.body) {
    if (n.type === 'ExportAllDeclaration') { if (!n.exported) return null; names.add(n.exported.name ?? n.exported.value); }
    else if (n.type === 'ExportDefaultDeclaration') names.add('default');
    else if (n.type === 'ExportNamedDeclaration') {
      for (const s of n.specifiers) names.add(s.exported.name ?? s.exported.value);
      const d = n.declaration;
      if (d?.type === 'VariableDeclaration') for (const v of d.declarations) for (const x of patternNames(v.id)) names.add(x);
      else if (d?.id) names.add(d.id.name);
    }
  }
  return names;
}

const relOf = (root, file) => relative(root, file).split('\\').join('/');

export function scan(root) {
  const res = [];
  const files = [...listJs(join(root, 'web', 'js')), ...listJs(join(root, 'server')), ...listJs(join(root, 'scripts', 'bots'))]
    .map(f => [f, readFileSync(f, 'utf8')]);
  // The debug hooks publish names on window (`window.rr = ...`, `window.__pixAt = ...`); a bare `rr` then resolves.
  const published = new Set();
  for (const [, src] of files) for (const m of src.matchAll(/\bwindow\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) published.add(m[1]);
  const asts = new Map();
  for (const [file, src] of files) {
    const rel = relOf(root, file);
    try { asts.set(file, parse(src)); } catch (e) { res.push({ file: rel, name: `PARSE ERROR: ${e.message}`, line: e.loc?.line ?? 0 }); continue; }
    const browser = rel.startsWith('web/') || rel.endsWith('-page.js');
    for (const r of freeIdents(asts.get(file), { browser })) if (!published.has(r.name)) res.push({ file: rel, ...r });
  }
  // A named import (or `export { x } from`) of a name the target no longer exports: in the browser that fails the whole
  // module graph at load, and node --test only sees it if some test imports that file.
  for (const [file, ast] of asts) {
    const rel = relOf(root, file);
    for (const n of ast.body) {
      if (!n.source || !/^\.\.?\//.test(n.source.value)) continue;
      const target = join(dirname(file), n.source.value);
      let exp;
      if (asts.has(target)) exp = exportsOf(asts.get(target));
      else if (existsSync(target)) exp = exportsOf(parse(readFileSync(target, 'utf8')));
      else { res.push({ file: rel, line: n.loc.start.line, name: `MISSING MODULE ${n.source.value}` }); continue; }
      if (!exp) continue;
      const wanted = n.type === 'ImportDeclaration'
        ? n.specifiers.map(s => s.type === 'ImportDefaultSpecifier' ? 'default' : s.type === 'ImportSpecifier' ? (s.imported.name ?? s.imported.value) : null)
        : n.type === 'ExportNamedDeclaration' ? n.specifiers.map(s => s.local.name ?? s.local.value) : [];
      for (const w of wanted) if (w && !exp.has(w)) res.push({ file: rel, line: n.loc.start.line, name: `NOT EXPORTED ${w} from ${n.source.value}` });
    }
  }
  return res;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const res = scan(root);
  if (process.argv.includes('--json')) console.log(JSON.stringify(res));
  else for (const r of res) console.log(`${r.file}:${r.line} ${r.name}`);
  process.exitCode = res.length ? 1 : 0;
}
