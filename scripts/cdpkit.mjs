// Range Rat: the browser-seat kit for scripts/sweep.mjs and scripts/flows.mjs (wave 3, the run lane: design/fb3-run.md).
//
// Zero dependencies (the WebSocket client is the one scripts/smoke.mjs and scripts/xbox-stress.mjs carry):
//   startServer({ env })        an RR_DEV=1 game server on a free port -> { base, proc, kill() }
//   startBrowser({ headful })   headless Edge (or Chrome) with a debugging port -> { port, kill() }
//   openPage(port, base, { preset | save | seat, tier, xbox, ua, size, query, inject })   a seat's page on /?debug&perf, with the error
//       instrumentation in before any game script -> b: { ev, waitFor, st, close, page, seat, ev0 (CDP-side errors), step }
//   down / up / tap / holdKeys / mouse   REAL input: CDP Input events into the page, the listeners a keyboard reaches
//   STATE (b.st())              what a player would see: phase, place, hand, menus up, focus
//   domCount(b)                 DOM nodes and JS event listeners after a forced GC (CDP Memory.getDOMCounters)
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const XBOX_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox Series X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edge/120.0.0.0';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
const VW = 1920, VH = 1080;


// ---------------------------------------------------------------- a minimal WebSocket client (RFC 6455, text only)
export function wsConnect(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url), key = randomBytes(16).toString('base64');
    const req = request({ host: u.hostname, port: u.port, path: u.pathname + u.search, headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': key } });
    req.on('error', reject);
    req.on('upgrade', (res, sock) => {
      const want = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
      if (res.headers['sec-websocket-accept'] !== want) { reject(new Error('ws: bad accept')); sock.destroy(); return; }
      let buf = Buffer.alloc(0), parts = [];
      const ws = { onmessage: null, onclose: null,
        send(text) {
          const data = Buffer.from(text), mask = randomBytes(4), n = data.length;
          const head = n < 126 ? Buffer.from([0x81, 0x80 | n]) : n < 65536 ? Buffer.from([0x81, 0xfe, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0x81, 0xff, 0, 0, 0, 0]), (() => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; })()]);
          for (let i = 0; i < n; i++) data[i] ^= mask[i & 3];
          sock.write(Buffer.concat([head, mask, data]));
        },
        close() { try { sock.end(Buffer.from([0x88, 0x80, 0, 0, 0, 0])); } catch {} sock.destroy(); } };
      sock.on('data', d => {
        buf = Buffer.concat([buf, d]);
        for (;;) {
          if (buf.length < 2) return;
          const fin = buf[0] & 0x80, op = buf[0] & 0x0f; let n = buf[1] & 0x7f, off = 2;
          if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); off = 4; }
          else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); off = 10; }
          if (buf.length < off + n) return;
          const payload = buf.subarray(off, off + n); buf = buf.subarray(off + n);
          if (op === 0x8) { sock.destroy(); return; }
          if (op === 0x9) continue;
          if (op === 0x1 || op === 0x0) { parts.push(Buffer.from(payload)); if (fin) { const s = Buffer.concat(parts).toString(); parts = []; ws.onmessage?.(s); } }
        }
      });
      sock.on('close', () => ws.onclose?.());
      sock.on('error', () => {});   // a page closing resets its socket: not a test failure
      resolve(ws);
    });
    req.end();
  });
}
export async function cdp(wsUrl) {
  const ws = await wsConnect(wsUrl);
  let id = 0; const wait = new Map(), handlers = [];
  ws.onmessage = s => {
    const m = JSON.parse(s);
    if (m.id && wait.has(m.id)) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.reject(new Error(m.error.message)) : w.resolve(m.result); }
    else for (const h of handlers) h(m);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => { const i = ++id; wait.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params })); });
  return { send, on: h => handlers.push(h), close: () => ws.close() };
}
export const http = (method, url, body) => new Promise((resolve, reject) => {
  const u = new URL(url), data = body === undefined ? null : Buffer.from(JSON.stringify(body));
  const req = request({ method, host: u.hostname, port: u.port, path: u.pathname + u.search, headers: data ? { 'Content-Type': 'application/json', 'Content-Length': data.length } : {} }, res => {
    const c = []; res.on('data', d => c.push(d)); res.on('end', () => { const t = Buffer.concat(c).toString(); try { resolve({ status: res.statusCode, json: JSON.parse(t) }); } catch { resolve({ status: res.statusCode, text: t }); } });
  });
  req.on('error', reject); if (data) req.write(data); req.end();
});
export const freePort = () => new Promise(r => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });

// ---------------------------------------------------------------- server and browser
export async function startServer({ env = {} } = {}) {
  const port = await freePort();
  const proc = spawn(process.execPath, [join(ROOT, 'server', 'server.mjs')], { env: { ...process.env, PORT: String(port), RR_DEV: '1', ...env }, stdio: ['ignore', 'ignore', 'pipe'] });
  const base = `http://localhost:${port}`, errs = [];
  proc.stderr.on('data', d => { for (const l of String(d).split(/\r?\n/)) if (l.trim() && !/localstorage-file|ExperimentalWarning|trace-warnings/.test(l) && errs.length < 500) errs.push(l.slice(0, 300)); });
  for (let i = 0; i < 100; i++) { try { if ((await http('GET', base + '/healthz')).status === 200) return { base, proc, errs, kill: () => proc.kill() }; } catch {} await sleep(100); }
  proc.kill();
  throw new Error('the game server did not come up');
}
export async function startBrowser({ headful = false, exe = null } = {}) {
  exe ??= ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => existsSync(p));
  if (!exe) throw new Error('no browser found: pass --browser <path to Edge or Chrome>');
  const port = await freePort();
  const dir = mkdtempSync(join(tmpdir(), 'rr-kit-'));
  const proc = spawn(exe, [`--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', `--window-size=${VW},${VH}`,
    '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--disable-extensions', '--disable-sync', '--disable-component-extensions-with-background-pages',
    '--ignore-gpu-blocklist', '--enable-gpu', '--disable-features=CalculateNativeWinOcclusion', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-precise-memory-info',
    ...(headful ? [] : ['--headless=new']), 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 100; i++) { try { const r = await http('GET', `http://127.0.0.1:${port}/json/version`); if (r.json) break; } catch {} await sleep(100); }
  // The first tab a fresh headless browser opens over its start page can stay hidden (no rAF): open and close one first.
  const warm = await http('PUT', `http://127.0.0.1:${port}/json/new?about:blank`).catch(() => null);
  if (!warm?.json) { proc.kill(); throw new Error('the browser did not open its debugging port'); }
  await sleep(300);
  for (const x of (await http('GET', `http://127.0.0.1:${port}/json/list`)).json ?? []) if (x.type === 'page') await http('GET', `http://127.0.0.1:${port}/json/close/${x.id}`).catch(() => {});
  await sleep(300);
  return { port, kill: async () => { proc.kill(); await sleep(500); try { rmSync(dir, { recursive: true, force: true }); } catch {} } };
}
// ---------------------------------------------------------------- in-page instrumentation (before any game script)
export const INSTRUMENT = `(() => {
  const S = window.__sw = { errors: [], lost: 0, frames: [], rec: false, step: 'load' };
  const push = (kind, msg) => { if (S.errors.length < 60) S.errors.push({ kind, step: S.step, msg: String(msg).slice(0, 400) }); };
  addEventListener('error', e => push('error', (e.error?.stack || e.message || e.error) + (e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : '')));
  addEventListener('unhandledrejection', e => push('rejection', e.reason?.stack || e.reason));
  // the server's events this seat hears (knocks, knife swings, buys, crashes, gas): wrap EventSource before net.js opens it
  S.ev = []; const WATCH = new Set(['knock', 'knife', 'buy', 'crash', 'fueled', 'canned', 'poured', 'fixed', 'join', 'leave', 'shift']);
  const ES = window.EventSource;
  if (ES) window.EventSource = class extends ES { constructor(...a) { super(...a); this.addEventListener('message', m => { try { for (const e of JSON.parse(m.data).ev ?? []) if (WATCH.has(e.t) && S.ev.length < 300) S.ev.push({ ...e, at: +(performance.now() / 1000).toFixed(1) }); } catch {} }); } };
  addEventListener('webglcontextlost', () => { S.lost++; push('contextlost', 'WebGL context lost'); }, true);
  let prev = 0;
  const f = t => { if (prev && S.rec) S.frames.push(t - prev); prev = t; requestAnimationFrame(f); };
  requestAnimationFrame(f);
})();`;
// What a player would see, read back after each input: the phase, where I am, the hand item, the menus that are up.
export const STATE = `(() => { const c = rr.crew, me = rr.me, mine = c.players?.find(p => p.id === me.id), $ = id => document.getElementById(id), up = id => !!$(id) && !$(id).classList.contains('hidden');
  return { phase: c.phase, x: me.x, z: me.z, hop: rr.jmp?.y ?? 0, hand: me.hand, wand: !!me.wand, pack: !!c.pack, carts: c.carts?.length ?? 0,
    driving: !!c.carts?.some(k => k.driver === me.id), store: up('store'), shopTab: document.querySelector('#store .tab.on')?.dataset.tab ?? null,
    controls: up('controls'), ctlPage: document.querySelector('#controls [aria-selected="true"]')?.dataset.page ?? null, paused: up('pause'),
    report: up('report'), beats: !!$('daybeats'), lobby: up('lobby'), endcard: !!$('endcard'), story: !!document.querySelector('#story-card.on'), day: c.day, down: me.down ?? 0,
    focus: document.activeElement?.id || document.activeElement?.tagName }; })()`;

export const KEYS = { KeyW: ['w', 87], KeyA: ['a', 65], KeyS: ['s', 83], KeyD: ['d', 68], KeyQ: ['q', 81], KeyE: ['e', 69], KeyF: ['f', 70], KeyH: ['h', 72], KeyV: ['v', 86], Digit1: ['1', 49], Digit2: ['2', 50], Digit3: ['3', 51],
  Space: [' ', 32], Tab: ['Tab', 9], Escape: ['Escape', 27], Enter: ['Enter', 13], ShiftLeft: ['Shift', 16],
  ArrowLeft: ['ArrowLeft', 37], ArrowRight: ['ArrowRight', 39], ArrowUp: ['ArrowUp', 38], ArrowDown: ['ArrowDown', 40] };
export const keyEv = (b, code, type) => { const [key, vk] = KEYS[code];
  const text = type === 'keyDown' ? (code === 'Enter' ? '\r' : key.length === 1 ? key : undefined) : undefined;
  return b.page.send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, ...(text ? { text, unmodifiedText: text } : {}) }); };
export const down = (b, code) => keyEv(b, code, 'keyDown');
export const up = (b, code) => keyEv(b, code, 'keyUp');
export const tap = async (b, code, hold = 80) => { await down(b, code); await sleep(hold); await up(b, code); await sleep(120); };
export const holdKeys = async (b, codes, ms) => { for (const c of codes) await down(b, c); await sleep(ms); for (const c of [...codes].reverse()) await up(b, c); };
// The left button on the game canvas. A real mouse player has the pointer locked, so a click always reaches the canvas;
// headless has no lock, so press where the canvas is not under a centre text or card (the first spot that is canvas).
const SPOTS = [[0.5, 0.5], [0.5, 0.62], [0.32, 0.5], [0.68, 0.5], [0.5, 0.36], [0.22, 0.3], [0.78, 0.3], [0.25, 0.75]];
export const canvasSpot = b => b.ev(`(() => { const cv = rr.renderer.domElement; for (const [fx, fy] of ${JSON.stringify(SPOTS)}) { const x = innerWidth * fx, y = innerHeight * fy; if (document.elementFromPoint(x, y) === cv) return [x, y]; } return null; })()`);
export const mouse = async (b, type) => {
  if (type === 'mousePressed') b.spot = (await canvasSpot(b).catch(() => null)) ?? [VW / 2, VH / 2];
  const [x, y] = b.spot ?? [VW / 2, VH / 2];
  return b.page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
};

export const presetSave = preset => structuredClone(JSON.parse(readFileSync(join(ROOT, 'server', 'presets', `${preset}.json`), 'utf8')).save);
// A new dev crew from a save -> its first seat { code, p, k }. A second seat joins over the real API (joinSeat).
export async function devCrew(base, save, { name = 'Sweep', freeGas = false, carts } = {}) {
  const made = await http('POST', base + '/api/dev/crew', { name, save, freeGas, ...(carts ? { carts } : {}) });
  if (made.status !== 200) throw new Error(`/api/dev/crew: ${made.status} (is RR_DEV set on the server?)`);
  return { code: made.json.code, p: made.json.p, k: made.json.k };
}
export async function joinSeat(base, code, name, old = {}) {
  const r = await http('POST', `${base}/api/crew/${code}/join`, { name, ...old });
  if (r.status !== 200) throw new Error('join ' + r.status + ' ' + JSON.stringify(r.json));
  return { code, p: r.json.p, k: r.json.k };
}
export async function openPage(cdpPort, base, { preset = null, save = null, seat = null, tier = 'auto', xbox = true, name = 'Sweep', query = '', inject = [], ua = null } = {}) {
  seat ??= await devCrew(base, save ?? presetSave(preset), { name });
  const bv = await http('GET', `http://127.0.0.1:${cdpPort}/json/version`), bws = await cdp(bv.json.webSocketDebuggerUrl);
  const { targetId } = await bws.send('Target.createTarget', { url: 'about:blank', newWindow: true, background: false });
  bws.close();
  const t = (await http('GET', `http://127.0.0.1:${cdpPort}/json/list`)).json.find(x => x.id === targetId);
  const page = await cdp(t.webSocketDebuggerUrl);
  const b = { page, seat, ev0: [], step: 'load' };
  page.on(m => {
    if (m.method === 'Runtime.exceptionThrown') b.ev0.push({ kind: 'exception', step: b.step, msg: (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 400) });
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') b.ev0.push({ kind: 'console', step: b.step, msg: m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 400) });
    else if (m.method === 'Inspector.targetCrashed') b.ev0.push({ kind: 'crashed', step: b.step, msg: 'the renderer process crashed' });
  });
  await page.send('Page.enable'); await page.send('Runtime.enable'); await page.send('Inspector.enable').catch(() => {});
  await page.send('Emulation.setDeviceMetricsOverride', { width: VW, height: VH, deviceScaleFactor: 1, mobile: false });
  if (ua || xbox) await page.send('Emulation.setUserAgentOverride', { userAgent: ua ?? XBOX_UA });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: INSTRUMENT });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { sessionStorage.setItem('range-rat.seat', ${JSON.stringify(JSON.stringify(seat))}); } catch {}` });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('rangerat.settings.v1', ${JSON.stringify(JSON.stringify({ graphics: tier }))}); } catch {}` });
  for (const source of inject) await page.send('Page.addScriptToEvaluateOnNewDocument', { source });   // scripts/vr-check.mjs: its fake headset
  await page.send('Page.bringToFront'); await page.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
  await page.send('Page.navigate', { url: `${base}/?debug&perf${query}` });
  b.ev = async (expr, timeout = 30000) => {
    const r = await Promise.race([page.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout }),
      sleep(timeout + 5000).then(() => { throw new Error(`page: no answer to ${expr.slice(0, 60)}`); })]);
    if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result.value;
  };
  b.waitFor = async (expr, secs, every = 250) => { const t0 = Date.now(); while (Date.now() - t0 < secs * 1000) { const v = await b.ev(expr).catch(() => null); if (v) return v; await sleep(every); } return null; };
  b.st = () => b.ev(STATE);
  b.close = async () => { page.close(); await http('GET', `http://127.0.0.1:${cdpPort}/json/close/${t.id}`).catch(() => {}); };
  let ready = false;
  for (let i = 0; i < 1200 && !ready; i++) { try { ready = await b.ev('!!(window.rr && window.rr.crew && window.rr.crew.phase && window.rr.renderer && window.__centre)'); } catch {} if (!ready) await sleep(100); }
  if (!ready) throw new Error('the client never came up');
  for (let i = 0; i < 20 && await b.ev('document.hidden').catch(() => true); i++) { await page.send('Page.bringToFront'); await page.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {}); await http('GET', `http://127.0.0.1:${cdpPort}/json/activate/${t.id}`).catch(() => {}); await sleep(250); }
  return b;
}
export const domCount = async b => { await b.page.send('HeapProfiler.collectGarbage').catch(() => {}); await sleep(200); await b.page.send('HeapProfiler.collectGarbage').catch(() => {});
  const c = await b.page.send('Memory.getDOMCounters').catch(() => null); return c ? { nodes: c.nodes, listeners: c.jsEventListeners, live: await b.ev("document.getElementsByTagName('*').length") } : null; };
export const walkTo = (b, x, z) => b.ev(`new Promise(res => { const me = rr.me, t0 = performance.now(); const iv = setInterval(() => { const dx = ${x} - me.x, dz = ${z} - me.z, d = Math.hypot(dx, dz);
  if (d < 1.2 || performance.now() - t0 > 40000) { clearInterval(iv); res(d); return; } const s = Math.min(d, 6 * 0.05); me.x += dx / d * s; me.z += dz / d * s; me.yaw = Math.atan2(-dx, -dz); }, 50); })`, 50000);
// Shut any card that a story beat or a tip put up, so the keys reach play: Escape for a story card, a click for the deck cam.
// fb4-qa: a reveal morning chains beats (Gary's card, then the arrival briefing under the flyover), and a card's first
// 1.2 s eats a press, so keep at it until nothing has been up for 1.5 s (at most ~40 s).
export async function clearCards(b) {
  for (let i = 0, calm = 0; i < 60 && calm < 2; i++) {
    const s = await b.st();
    if (!s.story && !s.paused && !s.store && !s.controls) { if (++calm < 2) await sleep(1500); continue; }
    calm = 0; await tap(b, 'Escape'); await sleep(600);
  }
}
export const pct = (a, q) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))]; };
// On the report: press Sign (when the card is done) and then Next shift, as a keyboard player does. Esc shuts a shop or
// story card first; when focus is on anything else (the Shop button after the shop closes), the arrow keys walk it.
// Returns the list of what was pressed; resolves once the morning shift is on (or after `secs`).
export async function reportNext(b, secs = 60) {
  const pressed = [], t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) {
    const t = await b.st();
    if (t.phase === 'shift') break;
    if (t.phase !== 'report') { await sleep(500); continue; }
    if (t.endcard) { pressed.push('endcard'); break; }   // the Last Bucket's end card: no morning from here
    if (t.store || t.story) { pressed.push('Esc'); await tap(b, 'Escape'); await sleep(600); continue; }
    if (t.beats) { pressed.push('Esc-beats'); await tap(b, 'Escape'); await sleep(300); continue; }   // wave 4: the day's beats, straight to the report
    if (!t.report) { await sleep(500); continue; }   // the card comes up a few seconds after the bell
    if (t.focus === 'next' || t.focus === 'sign-btn') {
      pressed.push(t.focus); await tap(b, 'Enter');
      if (await b.waitFor("rr.crew.phase === 'shift'", t.focus === 'next' ? 30 : 3)) break;
      continue;
    }
    const arrow = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'][pressed.filter(p => p.startsWith('Arrow')).length % 4];
    pressed.push(arrow); await tap(b, arrow); await sleep(300);
  }
  return pressed;
}
