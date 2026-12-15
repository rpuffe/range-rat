// Range Rat: the Xbox stress test (owner feedback wave 2, the perf lane: design/fb2-perf.md).
//
// A headless Edge (or Chrome) seat over the DevTools protocol, set up like the owner's console: a 1920x1080 viewport,
// the CPU throttled 6x (the Xbox's Edge is roughly 4-6x slower than a desktop), and the Xbox user agent, so Graphics
// "Auto" picks the console's tier. Each scenario makes a fresh dev crew from a preset, plays a scripted stretch, and
// prints the frame-time numbers plus anything that would read as a "crash" on the console.
//
//   node scripts/xbox-stress.mjs [--scenarios cart-muni,cart-club,club4p,endless,mowe] [--secs 60] [--throttle 6] [--up '{"robot":1}']
//                                [--graphics auto|low|high|xbox] [--aa auto|on|off] [--ua xbox|desktop] [--size 1920x1080]
//                                [--url http://localhost:8094] [--browser <exe>] [--headful] [--json out.json] [--keep]
//                                [--profile] [--trail] [--leaks] [--calls] [--shot <path prefix>] [--eval <js>] [--knife]
//   --knife    fb4-skin: the crew owns the karambit (fb4-knife2: tier 2; --knife 1 the standard knife), and after the scenario's setup this seat keeps its knife out (the hands slot;
//              club4p's bot seats too, scripts/bots/pt11a-seats.mjs --hand hands), so the karambit's cost is in the numbers.
//   --eval     an expression evaluated in the page at the end of each scenario; its JSON is printed.
//   --shot     saves a JPEG of each scenario's last frame to <prefix>-<scenario>.jpg.
//   --calls    the visible drawables, shadow casters and objects under each of the scene's top-level groups.
//   --leaks    lists where the geometries / textures made during the stretch and never disposed were created.
//   --profile  also prints the top 30 functions by CPU self time over the measured stretch (CDP Profiler).
//   --trail    prints the cart autopilot's position trail (x, z, waypoint), to check the route still crosses the bridges.
//
// Scenarios (each on its own crew; the clock starts once the shift is on and the scene has settled for 5 s):
//   cart-muni  Muni day 4 (muni4): boards the cart and drives a loop over the West Bridge, round the pond and back over
//              the Cart Bridge, scooping as it goes. The ATV / duck kit is NOT owned at Muni: it bumps the creek.
//   cart-club  Club (club4) with the ATV / duck kit (up.amph 2): the same loop, plus a wade through the creek and a
//              paddle across the pond. Square balls, the dusk boost and the pond's darkening all come along.
//   club4p     A 4-player Club shift (club4): this seat walks the range picking up while 3 bot seats
//              (scripts/bots/pt11a-seats.mjs) join over the real HTTP/SSE API and play.
//   endless    A busy endless day (endless.json): the seat walks laps of the range.
//   washer     Club day 3 (club2 + a day): the backpack arrives, MOW-E is gunked up. With the backpack the seat takes the washer
//              (Y), faces MOW-E at 3 m and sprays it the whole stretch (spray particles, gunk blobs), swinging the knife
//              at a bot every 2 s when it is the hand item; on code with no backpack it just walks the range.
//   washables  Club day 4 (club4, backpack owned): the seat takes the washer, faces the old moss-covered cart at 3 m (the Club's
//              weird things stand in the west yard) and sprays it the whole stretch; the dirt re-colours, a sign shows when clean.
//   boots      Muni day 4 (muni4): the seat wades the dry creek (mud: yellow boots go brown, prints trail behind), takes the
//              station washer, then stands in the yard looking down at its boots, spraying them.
//   mowe       MOW-E 2.0's Promotion Day crash at the Stadium (stadiumPromo): it comes in ~60 s, the clock starts then.
//
// What it watches, per scenario:
//   frames     p50 / p95 / p99 / worst frame time (rAF deltas), the share of long frames (> 33 ms and > 50 ms), fps.
//   errors     page errors, unhandled rejections, console errors, a WebGL context loss or restore, a renderer crash
//              (Inspector.targetCrashed), and the rAF loop stalling (no frame for 3 s while the page is up).
//   memory     the JS heap after a forced GC at the start and the end (MB, and MB a minute), and three.js's
//              renderer.info.memory geometries / textures / programs at both ends: a climb there is a GPU leak.
// The exit code is 1 when any scenario logged an error, a context loss, a stalled loop, a climb of more
// than 25 scene geometries a minute, or a heap climbing over 5 MB a minute (the console's tab dies of slow leaks).
//
// Zero dependencies (the WebSocket client is copied from scripts/smoke.mjs). It starts its own RR_DEV=1 server on a
// free port unless --url is given; the page needs ?debug (window.rr) and reads window.rr.renderer. Headless Edge
// renders WebGL on the real GPU here (--use-angle=d3d11); the numbers are for before/after comparisons on one machine,
// not absolute console timings. Use it before and after any change that might cost frames.
import { WEIRD_BY_ID } from '../web/js/washrules.js';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const flag = k => args.includes(k);
const ALL = ['cart-muni', 'cart-club', 'club4p', 'endless', 'mowe', 'washer', 'washables', 'boots'];
const ONLY = (opt('--scenarios') ?? ALL.join(',')).split(',').filter(s => ALL.includes(s));
const SECS = Number(opt('--secs', '60'));
const THROTTLE = Number(opt('--throttle', '6'));
const GRAPHICS = opt('--graphics', 'auto');                      // the Settings value written before load ('xbox' = auto + Xbox UA)
const UA_MODE = opt('--ua', 'xbox');
const [VW, VH] = (opt('--size', '1920x1080')).split('x').map(Number);
const XBOX_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox Series X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edge/120.0.0.0';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(`[stress ${new Date().toISOString().slice(11, 19)}]`, ...a);

// ---------------------------------------------------------------- a minimal WebSocket client (RFC 6455, text only)
function wsConnect(url) {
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
async function cdp(wsUrl) {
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
const http = (method, url, body) => new Promise((resolve, reject) => {
  const u = new URL(url), data = body === undefined ? null : Buffer.from(JSON.stringify(body));
  const req = request({ method, host: u.hostname, port: u.port, path: u.pathname + u.search, headers: data ? { 'Content-Type': 'application/json', 'Content-Length': data.length } : {} }, res => {
    const c = []; res.on('data', d => c.push(d)); res.on('end', () => { const t = Buffer.concat(c).toString(); try { resolve({ status: res.statusCode, json: JSON.parse(t) }); } catch { resolve({ status: res.statusCode, text: t }); } });
  });
  req.on('error', reject); if (data) req.write(data); req.end();
});
const freePort = () => new Promise(r => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });

// ---------------------------------------------------------------- server and browser
let server = null, browser = null, profileDir = null, base = opt('--url');
const kids = [];
async function startServer() {
  if (base) return;
  const port = await freePort();
  server = spawn(process.execPath, [join(ROOT, 'server', 'server.mjs')], { env: { ...process.env, PORT: String(port), RR_DEV: '1' }, stdio: ['ignore', 'ignore', 'pipe'] });
  base = `http://localhost:${port}`;
  for (let i = 0; i < 100; i++) { try { if ((await http('GET', base + '/healthz')).status === 200) return; } catch {} await sleep(100); }
  throw new Error('the game server did not come up');
}
async function startBrowser() {
  const exe = opt('--browser') ?? ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => existsSync(p));
  if (!exe) throw new Error('no browser found: pass --browser <path to Edge or Chrome>');
  const port = await freePort();
  profileDir = mkdtempSync(join(tmpdir(), 'rr-stress-'));
  browser = spawn(exe, [`--remote-debugging-port=${port}`, `--user-data-dir=${profileDir}`, '--no-first-run', '--no-default-browser-check', `--window-size=${VW},${VH}`,
    '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--disable-extensions', '--disable-sync', '--disable-component-extensions-with-background-pages',
    '--ignore-gpu-blocklist', '--enable-gpu', '--disable-features=CalculateNativeWinOcclusion', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-precise-memory-info',
    ...(flag('--headful') ? [] : [opt('--headless-mode') ? '--headless=' + opt('--headless-mode') : '--headless=new']), 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 100; i++) { try { const r = await http('GET', `http://127.0.0.1:${port}/json/version`); if (r.json) break; } catch {} await sleep(100); }
  // The first tab a fresh headless browser opens over its start page can stay hidden (no rAF): open and close one first.
  const warm = await http('PUT', `http://127.0.0.1:${port}/json/new?about:blank`).catch(() => null);
  if (!warm?.json) throw new Error('the browser did not open its debugging port');
  await sleep(300);
  for (const x of (await http('GET', `http://127.0.0.1:${port}/json/list`)).json ?? []) if (x.type === 'page') await http('GET', `http://127.0.0.1:${port}/json/close/${x.id}`).catch(() => {});
  await sleep(300);
  return port;
}

// ---------------------------------------------------------------- in-page instrumentation (before any game script)
const INSTRUMENT = `(() => {
  const S = window.__stress = { errors: [], lost: 0, restored: 0, frames: [], rec: false, lastFrame: performance.now(), stalls: 0 };
  const push = (kind, msg) => { if (S.errors.length < 50) S.errors.push({ kind, msg: String(msg).slice(0, 300), t: +(performance.now() / 1000).toFixed(1) }); };
  addEventListener('error', e => push('error', (e.message || e.error) + (e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : '')));
  addEventListener('unhandledrejection', e => push('rejection', e.reason?.stack || e.reason));
  // webglcontextlost doesn't bubble, but the capture phase still runs through window
  addEventListener('webglcontextlost', () => { S.lost++; push('contextlost', 'WebGL context lost'); }, true);
  addEventListener('webglcontextrestored', () => { S.restored++; }, true);
  S.vis = [[+(performance.now() / 1000).toFixed(1), document.visibilityState]];
  document.addEventListener('visibilitychange', () => S.vis.push([+(performance.now() / 1000).toFixed(1), document.visibilityState]));
  let prev = 0;
  const f = t => { if (prev && S.rec) S.frames.push(t - prev); prev = t; S.lastFrame = performance.now(); requestAnimationFrame(f); };
  requestAnimationFrame(f);
})();`;

// The cart autopilot: steers the crew's own key Set (synthetic keydown / keyup on window) round a waypoint loop.
// A cart that hasn't moved 1 m in 2.5 s backs up for a second and skips to the next waypoint.
const ROUTES = {
  // Start the eastward turn well south of the Cart Bridge so the cart can straighten before the creek.
  // muni: the West Bridge (IN creek), round the far side of the pond, back over the Cart Bridge (OUT creek)
  land: [[20, -20], [-12, -50], [-17, -59, 2], [-20.7, -62.3, 1.5], [-26.6, -67.7, 1.5], [-31, -71], [-30, -84], [-22, -100], [-10, -122], [6, -122, 4], [15.8, -106.4, 1.5], [20.2, -91.6, 1.5], [22, -70], [10, -30]],
  // club with the duck kit: the same, plus a wade down the creek and a paddle straight over the pond
  amph: [[20, -20], [-12, -50], [-17, -59, 2], [-20.7, -62.3, 1.5], [-26.6, -67.7, 1.5], [-31, -71], [-30, -84], [-12, -78], [2, -88], [8, -96], [14, -112, 2], [15.8, -106.4, 1.5], [20.2, -91.6, 1.5], [-4, -60], [-38, -50], [-40, -60], [-20, -40], [10, -30]],
};
const AUTOPILOT = `window.__drive = (route) => {
  const rr = window.rr, keyOf = k => ({ code: k, key: k, bubbles: true });
  const held = new Set();
  const hold = (k, on) => { if (on === held.has(k)) return; on ? held.add(k) : held.delete(k); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', keyOf(k))); };
  let wp = 0, lastX = null, lastZ = null, stillT = 0, backT = 0, laps = 0, stuck = 0, tick = 0, wpT = 0; const trail = [];
  clearInterval(window.__driveIv);
  window.__driveIv = setInterval(() => {
    const i = rr.crew.carts?.findIndex(c => c.driver === rr.me.id) ?? -1;
    if (i < 0) { for (const k of [...held]) hold(k, false); return; }
    const P = rr.cartViews[i].pose, [tx, tz, rad = 4] = route[wp];
    if (++tick % 20 === 0 && trail.length < 120) trail.push([Math.round(P.x), Math.round(P.z), wp]);
    const dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz);
    if (d < rad || (wpT += 0.1) > 15) { wpT = 0; wp = (wp + 1) % route.length; if (!wp) laps++; return; }
    if (lastX !== null && Math.hypot(P.x - lastX, P.z - lastZ) < 1) stillT += 0.1; else { stillT = 0; lastX = P.x; lastZ = P.z; }
    if (stillT > 2.5 && backT <= 0) { backT = 1.2; stillT = 0; stuck++; wp = (wp + 1) % route.length; }
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), cross = fx * dz - fz * dx, dot = fx * dx + fz * dz;
    if (backT > 0) { backT -= 0.1; hold('KeyW', false); hold('KeyS', true); hold('KeyA', false); hold('KeyD', true); return; }
    hold('KeyS', false); hold('KeyW', true);
    const steer = Math.abs(cross) / d > 0.12 || dot < 0 ? (cross > 0 ? 'KeyD' : 'KeyA') : null;
    hold('KeyA', steer === 'KeyA'); hold('KeyD', steer === 'KeyD');
  }, 100);
  window.__driveStat = () => ({ wp, laps, stuck, trail });
};
window.__walkLoop = (pts) => {
  let k = 0; clearInterval(window.__walkIv);
  window.__walkIv = setInterval(() => { const me = window.rr.me, [x, z] = pts[k], dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz);
    if (d < 1) { k = (k + 1) % pts.length; return; } const s = Math.min(d, 6 * 0.05); me.x += dx / d * s; me.z += dz / d * s; me.yaw = Math.atan2(-dx, -dz); }, 50);
};
window.__census = () => { const m = {}; let n = 0; const geos = new Set();
  window.rr.scene.traverse(o => { n++; if (o.geometry) geos.add(o.geometry.uuid); let p = o.parent, path = o.name || o.type; for (let d = 0; d < 3 && p; d++, p = p.parent) path = (p.name || p.type) + '>' + path; m[path] = (m[path] || 0) + 1; });
  return { n, geos: geos.size, m }; };
// --calls: what the camera sees, by the scene's top-level groups: visible meshes in the frustum, shadow casters, objects
window.__calls = () => { const rr = window.rr, cam = rr.camera, T = cam.constructor; const fr = window.__fr ??= { m: null };
  const out = {}; cam.updateMatrixWorld();
  const pv = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse);
  for (const top of rr.scene.children) { let nm = ''; top.traverse(x => { if (!nm && x !== top && x.name) nm = x.name; });
    const k = top.name || (top.type + (nm ? '[' + nm + ']' : '') + ':' + top.children.slice(0, 3).map(c => c.name || c.geometry?.type || c.type).join(',') + (top.children.length > 3 ? ',+' + (top.children.length - 3) : '')); const o = out[k] ??= { objs: 0, draw: 0, cast: 0 };
    top.traverseVisible(x => { o.objs++; if ((x.isMesh || x.isPoints || x.isLine || x.isSprite) && x.material) { o.draw += Array.isArray(x.material) ? x.material.length : 1; if (x.castShadow) o.cast++; } }); }
  return Object.entries(out).sort((a, b) => b[1].draw - a[1].draw).slice(0, 25); };
window.__gpu = () => { const r = window.rr?.renderer; if (!r) return null; const m = r.info.memory, p = r.info.programs?.length ?? 0, x = r.info.render;
  return { geo: m.geometries, tex: m.textures, prog: p, calls: x.calls, tris: x.triangles, w: r.domElement.width, h: r.domElement.height,
    tier: window.rr.perf ? window.rr.perf.profile.tier + '/' + window.rr.perf.profile.steps + (window.rr.perf.profile.renderScale !== 1 ? ' x' + window.rr.perf.profile.renderScale.toFixed(2) : '') : '?' }; };`;

async function openPage(cdpPort, preset, tweak = s => s) {
  const file = JSON.parse(readFileSync(join(ROOT, 'server', 'presets', `${preset}.json`), 'utf8'));
  const save = tweak(structuredClone(file.save));
  if (opt('--up')) save.up = { ...save.up, ...JSON.parse(opt('--up')) };   // fb4-robot: e.g. --up '{"robot":1}' (an upgrade the preset lacks)
  if (flag('--knife')) { const t = Number(args[args.indexOf('--knife') + 1]); save.v = 6; save.up = { ...save.up, knife: t === 1 ? 1 : 2 }; }   // fb4-skin; fb4-knife2: the tier (a v6 save)
  const made = await http('POST', base + '/api/dev/crew', { name: 'Stress', save, freeGas: true });   // recs #2: a tank is a third of a shift; the drive bot never refuels
  if (made.status !== 200) throw new Error(`/api/dev/crew: ${made.status} (is RR_DEV set on the server?)`);
  const seat = { code: made.json.code, p: made.json.p, k: made.json.k };
  // each scenario in its own new window: a tab opened over another can stay hidden in headless (no rAF at all)
  const bv = await http('GET', `http://127.0.0.1:${cdpPort}/json/version`), bws = await cdp(bv.json.webSocketDebuggerUrl);
  const { targetId } = await bws.send('Target.createTarget', { url: 'about:blank', newWindow: true, background: false });
  bws.close();
  const t = { json: (await http('GET', `http://127.0.0.1:${cdpPort}/json/list`)).json.find(x => x.id === targetId) };
  const page = await cdp(t.json.webSocketDebuggerUrl);
  const ev0 = [];   // CDP-side events: exceptions, console errors, a crashed renderer
  page.on(m => {
    if (m.method === 'Runtime.exceptionThrown') ev0.push({ kind: 'exception', msg: (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300) });
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') ev0.push({ kind: 'console', msg: m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300) });
    else if (m.method === 'Inspector.targetCrashed') ev0.push({ kind: 'crashed', msg: 'the renderer process crashed (an OOM tab kill on a console)' });
  });
  await page.send('Page.enable'); await page.send('Runtime.enable'); await page.send('Inspector.enable').catch(() => {}); await page.send('Performance.enable').catch(() => {});
  await page.send('Emulation.setDeviceMetricsOverride', { width: VW, height: VH, deviceScaleFactor: 1, mobile: false });
  if (UA_MODE === 'xbox') await page.send('Emulation.setUserAgentOverride', { userAgent: XBOX_UA });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: INSTRUMENT });
  if (LEAKS) await page.send('Page.addScriptToEvaluateOnNewDocument', { source: LEAK_HOOK });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { sessionStorage.setItem('range-rat.seat', ${JSON.stringify(JSON.stringify(seat))}); } catch {}` });
  const g = GRAPHICS === 'xbox' ? 'auto' : GRAPHICS;
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('rangerat.settings.v1', ${JSON.stringify(JSON.stringify({ graphics: g, antialias: opt('--aa', 'auto') }))}); } catch {}` });
  await page.send('Page.bringToFront'); await page.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
  await page.send('Page.navigate', { url: `${base}/?debug&perf` });
  const ev = async (expr, timeout = 30000) => {
    const r = await Promise.race([page.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout }),
      sleep(timeout + 5000).then(() => { throw new Error(`page: no answer in ${(timeout / 1000 + 5).toFixed(0)} s to ${expr.slice(0, 60)}`); })]);
    if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result.value;
  };
  let ready = false;
  for (let i = 0; i < 1200 && !ready; i++) { try { ready = await ev('!!(window.rr && window.rr.crew && window.rr.crew.phase && window.rr.renderer)'); } catch {} if (!ready) await sleep(100); }
  if (!ready) throw new Error('the client never came up (window.rr / rr.renderer missing after 120 s)');
  // a headless tab can come up hidden (no rAF at all): front it again until the page says it is visible
  for (let i = 0; i < 20 && await ev('document.hidden').catch(() => true); i++) { await page.send('Page.bringToFront'); await page.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {}); await page.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await http('GET', `http://127.0.0.1:${cdpPort}/json/activate/${t.json.id}`).catch(() => {}); await sleep(250); }
  await ev(AUTOPILOT);
  const waitFor = async (expr, secs, every = 250) => { const t0 = Date.now(); while (Date.now() - t0 < secs * 1000) { const v = await ev(expr).catch(() => null); if (v) return v; await sleep(every); } return null; };
  const close = async () => { page.close(); await http('GET', `http://127.0.0.1:${cdpPort}/json/close/${t.json.id}`).catch(() => {}); };
  return { ev, waitFor, close, seat, page, ev0 };
}
const startDay = async b => { for (let i = 0; i < 30; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) return; } throw new Error('the shift never started'); };
const heapMB = async b => { await b.page.send('HeapProfiler.collectGarbage').catch(() => {}); const m = await b.page.send('Performance.getMetrics'); return (m.metrics.find(x => x.name === 'JSHeapUsedSize')?.value ?? 0) / 1048576; };
const walkTo = (b, x, z) => b.ev(`new Promise(res => { const me = rr.me, t0 = performance.now(); const iv = setInterval(() => { const dx = ${x} - me.x, dz = ${z} - me.z, d = Math.hypot(dx, dz);
  if (d < 1.2 || performance.now() - t0 > 60000) { clearInterval(iv); res(d); return; } const s = Math.min(d, 6 * 0.05); me.x += dx / d * s; me.z += dz / d * s; me.yaw = Math.atan2(-dx, -dz); }, 50); })`, 70000);
async function board(b) {
  for (let i = 0; i < 10; i++) {
    const at = await b.ev('(() => { const c = rr.cartViews[0]?.pose; return c ? [c.x, c.z] : null; })()');
    if (!at) { await sleep(1000); continue; }
    await walkTo(b, at[0] - 1.5, at[1]);
    await b.ev("rr.link.act({ t: 'board' }), true");
    if (await b.waitFor('rr.crew.carts?.some(c => c.driver === rr.me.id)', 3)) return true;
  }
  return false;
}

// ---------------------------------------------------------------- scenarios: { preset, tweak, setup(b) -> note }
const SCEN = {
  'cart-muni': { preset: 'muni4', async setup(b) { if (!await board(b)) return 'could not board the cart'; await b.ev(`__drive(${JSON.stringify(ROUTES.land)}), true`); } },
  'cart-club': { preset: 'club4', tweak: s => ({ ...s, up: { ...s.up, amph: 2 }, cash: Math.max(s.cash, 50000) }),
    async setup(b) { if (!await board(b)) return 'could not board the cart'; await b.ev(`__drive(${JSON.stringify(ROUTES.amph)}), true`); } },
  club4p: { preset: 'club4', async setup(b) {
    const bots = spawn(process.execPath, [join(ROOT, 'scripts', 'bots', 'pt11a-seats.mjs'), base, b.seat.code, '3', ...(flag('--knife') ? ['--hand', 'hands'] : [])], { stdio: 'ignore', env: { ...process.env, SEAT_NAMES: 'Bot B,Bot C,Bot D' } });
    kids.push(bots); b.bots = bots;
    await b.waitFor('(rr.crew.players?.filter(p => p.online).length ?? 0) >= 4', 30);
    await b.ev('__walkLoop([[-10, -20], [10, -45], [25, -20], [0, -5]]), true');
  } },
  endless: { preset: 'endless', async setup(b) { await b.ev('__walkLoop([[-20, -15], [20, -40], [30, -10], [-5, -60], [0, -5]]), true'); } },
  washer: { preset: 'club2', tweak: s => ({ ...s, day: s.day + 1, venueDay: s.venueDay + 1 }), async setup(b) {
    const on = await b.waitFor("!!(rr.crew.mower && rr.crew.mower.kind === 'boss' && rr.crew.mower.phase !== 'warn')", 240, 500);
    if (!on) return 'MOW-E never came';
    if (!await b.ev('!!rr.crew.pack')) { await b.ev('__walkLoop([[-10, -20], [10, -35], [20, -15]]), true'); return 'no backpack on this code: walking'; }
    await b.ev("rr.link.act({ t: 'hand' }), true");
    await b.ev(`(() => { clearInterval(window.__wa); window.__wa = setInterval(() => { const m = rr.crew.mower, me = rr.me; if (!m) return;
      const dx = m.x - me.x, dz = m.z - me.z, d = Math.hypot(dx, dz); me.yaw = Math.atan2(-dx, -dz); me.pitch = -0.1;
      if (d > 3.5) { const s = Math.min(d - 3, 6 * 0.05); me.x += dx / d * s; me.z += dz / d * s; }
      if (!rr.crew.players.find(p => p.id === me.id)?.wand) { rr.link.act({ t: 'hand' }); } else rr.pressAct(); }, 50); })(), true`);
  } },
  washables: { preset: 'club4', async setup(b) {
    if (!await b.ev('!!rr.crew.pack')) { await b.ev('__walkLoop([[-10, -20], [10, -35], [20, -15]]), true'); return 'no backpack on this code: walking'; }
    await b.ev("rr.link.act({ t: 'hand' }), true");
    const { x, z } = WEIRD_BY_ID.mosscart;
    await walkTo(b, x, z - 3);
    await b.ev(`(() => { clearInterval(window.__wa); window.__wa = setInterval(() => { const me = rr.me, dx = ${x} - me.x, dz = ${z} - me.z; me.yaw = Math.atan2(-dx, -dz); me.pitch = -0.3;
      if (!rr.crew.players.find(p => p.id === me.id)?.wand) { rr.link.act({ t: 'hand' }); } else rr.pressAct(); }, 50); })(), true`);
  } },
  boots: { preset: 'muni4', async setup(b) {
    await walkTo(b, -64, -38); await walkTo(b, -46, -46); await walkTo(b, -30, -58); await walkTo(b, -30, -30); await walkTo(b, 20, 5);
    await walkTo(b, 36, 6); await b.ev("rr.link.act({ t: 'wand' }), true"); await sleep(600);
    await walkTo(b, -4, 5);
    await b.ev(`(() => { clearInterval(window.__wa); window.__wa = setInterval(() => { const me = rr.me; me.yaw = Math.PI; me.pitch = -1.0; rr.pressAct(); }, 50); })(), true`);
    return 'grime ' + await b.ev('rr.crew.players.find(p => p.id === rr.me.id)?.grime');
  } },
  mowe: { preset: 'stadiumPromo', async setup(b) {
    const on = await b.waitFor("!!(rr.crew.mower && rr.crew.mower.kind === 'boss' && rr.crew.mower.phase !== 'warn')", 240, 500);
    await b.ev('__walkLoop([[-10, -20], [10, -35], [20, -15]]), true');
    if (!on) return 'MOW-E never came';
  } },
};

// --profile: the CPU profile's self time, summed by function (name file:line), the top 30.
const PROFILE = flag('--profile');
function topSelf(p) {
  const byId = new Map(p.nodes.map(n => [n.id, n])), self = new Map();
  let total = 0;
  for (let i = 0; i < p.samples.length; i++) { const dt = p.timeDeltas[i] ?? 0; total += dt; self.set(p.samples[i], (self.get(p.samples[i]) ?? 0) + dt); }
  const agg = new Map();
  for (const [id, t] of self) { const cf = byId.get(id).callFrame; const k = (cf.functionName || '(anon)') + ' ' + (cf.url.split('/').pop() || '') + (cf.url ? ':' + (cf.lineNumber + 1) : ''); agg.set(k, (agg.get(k) ?? 0) + t); }
  return [...agg].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, t]) => [k, +(100 * t / total).toFixed(1)]);
}
// --leaks: stamp every geometry and texture with the stack that made it, track the ones the renderer uploads, and at the end
// list where the ones uploaded during the measured stretch and never disposed came from (the top 8 creation sites).
const LEAKS = flag('--leaks');
const LEAK_HOOK = String.raw`import('/lib/three.module.min.js').then(T => {
  const live = window.__live = new Map(); window.__liveRec = false;
  const site = () => (new Error().stack || '').split('\n').slice(2).filter(l => !/three\.module|EventDispatcher|at new /.test(l) || /js\//.test(l)).filter(l => !/three\.module/.test(l)).slice(0, 3)
    .map(l => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\/js\//, '')).join(' < ');
  const sa = T.BufferGeometry.prototype.setAttribute;
  T.BufferGeometry.prototype.setAttribute = function (...a) { this.__site ??= site(); return sa.apply(this, a); };
  const nu = Object.getOwnPropertyDescriptor(T.Texture.prototype, 'needsUpdate');
  if (nu?.set) Object.defineProperty(T.Texture.prototype, 'needsUpdate', { ...nu, set(v) { this.__site ??= site(); nu.set.call(this, v); } });
  const ael = T.EventDispatcher.prototype.addEventListener;
  T.EventDispatcher.prototype.addEventListener = function (type, fn) {
    if (type === 'dispose' && (this.isBufferGeometry || this.isTexture) && window.__liveRec && !live.has(this)) {
      live.set(this, (this.isTexture ? 'tex ' : 'geo ') + (this.__site ?? site()));
      const self = this; ael.call(this, 'dispose', () => live.delete(self));
    }
    return ael.call(this, type, fn);
  };
});`;
const pct = (a, q) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))]; };
async function run(cdpPort, name) {
  const sc = SCEN[name];
  const b = await openPage(cdpPort, sc.preset, sc.tweak);
  const out = { name, preset: sc.preset, graphics: GRAPHICS, ua: UA_MODE, throttle: THROTTLE };
  try {
    await startDay(b);
    out.note = await sc.setup(b) || '';
    if (flag('--knife')) await b.ev("clearInterval(window.__kn), window.__kn = setInterval(() => { if (rr.crew.players.find(p => p.id === rr.me.id)?.hand !== 'hands') rr.link.act({ t: 'hand' }); }, 400), true");
    await sleep(5000);   // the shift's first seconds: shader compiles, texture uploads
    if (THROTTLE > 1) await b.page.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    await sleep(2000);
    const h0 = await heapMB(b), g0 = await b.ev('__gpu()'), c0 = await b.ev('__census()');
    await b.ev('__stress.frames.length = 0, __stress.rec = true');
    if (LEAKS) await b.ev('window.__liveRec = true, window.__live?.clear(), true');
    if (PROFILE) { await b.page.send('Profiler.enable'); await b.page.send('Profiler.setSamplingInterval', { interval: 500 }); await b.page.send('Profiler.start'); }
    const t0 = Date.now();
    let stallsSeen = 0;
    while (Date.now() - t0 < SECS * 1000) {
      await sleep(1000);
      const st = await b.ev('performance.now() - __stress.lastFrame').catch(() => 99999);
      if (st > 3000) stallsSeen++;
    }
    const frames = await b.ev('(__stress.rec = false, __stress.frames.slice())', 60000);
    if (LEAKS) out.leaks = await b.ev('(() => { const m = {}; for (const v of (window.__live ?? new Map()).values()) m[v] = (m[v] ?? 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8); })()');
    if (flag('--calls')) out.calls = await b.ev('__calls()');
    if (opt('--eval')) out.eval = await b.ev(opt('--eval')).catch(e => 'eval failed: ' + e.message);
    if (opt('--shot')) { const sh = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 55 }); writeFileSync(`${opt('--shot')}-${name}.jpg`, Buffer.from(sh.data, 'base64')); }
    if (PROFILE) out.profile = topSelf((await b.page.send('Profiler.stop')).profile);
    const mins = (Date.now() - t0) / 60000;
    await b.page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const h1 = await heapMB(b), g1 = await b.ev('__gpu()'), c1 = await b.ev('__census()');
    out.scene = { objects: [c0.n, c1.n], geos: [c0.geos, c1.geos], grew: Object.entries(c1.m).map(([k, v]) => [k, v - (c0.m[k] ?? 0)]).filter(([, d]) => d > 2).sort((a, b) => b[1] - a[1]).slice(0, 12) };
    const st = await b.ev('({ errors: __stress.errors, lost: __stress.lost, restored: __stress.restored, drive: window.__driveStat?.() ?? null, phase: rr.crew.phase })');
    out.frames = { n: frames.length, fps: +(frames.length / (SECS)).toFixed(1), p50: +pct(frames, 0.5).toFixed(1), p95: +pct(frames, 0.95).toFixed(1), p99: +pct(frames, 0.99).toFixed(1), worst: +Math.max(0, ...frames).toFixed(0),
      over33: +(100 * frames.filter(f => f > 33.4).length / Math.max(1, frames.length)).toFixed(1), over50: +(100 * frames.filter(f => f > 50).length / Math.max(1, frames.length)).toFixed(1) };
    out.heap = { start: +h0.toFixed(1), end: +h1.toFixed(1), perMin: +((h1 - h0) / mins).toFixed(2) };
    out.gpu = { start: g0, end: g1, geoPerMin: +(((g1?.geo ?? 0) - (g0?.geo ?? 0)) / mins).toFixed(1), texPerMin: +(((g1?.tex ?? 0) - (g0?.tex ?? 0)) / mins).toFixed(1) };
    out.errors = [...st.errors, ...b.ev0]; out.lost = st.lost; out.restored = st.restored; out.stalls = stallsSeen; out.drive = st.drive; out.phase = st.phase;
    // geo/tex a minute is reported, not judged: most of it is geometry made earlier and uploaded the first time it is seen
    // (--leaks shows where from). A real leak shows as scene growth or a climbing heap.
    out.bad = out.errors.length > 0 || out.lost > 0 || stallsSeen > 0 || out.heap.perMin > 5 || (out.scene && out.scene.geos[1] - out.scene.geos[0] > 25 * mins);
  } finally { b.bots?.kill(); await b.close(); }
  return out;
}

const results = [];
let code = 0;
try {
  await startServer();
  const port = await startBrowser();
  log(`server ${base}; ${VW}x${VH}, CPU ${THROTTLE}x, graphics ${GRAPHICS}, UA ${UA_MODE}; ${SECS} s each: ${ONLY.join(' ')}`);
  // A fresh headless Edge hides its first game page ~7 s in (document.hidden, no rAF at all, every frame number 0); later
  // pages are fine. Load one throwaway page and keep it until that happens (12 s at most).
  try { const w = await openPage(port, 'muni3'); await w.waitFor('document.hidden', 12, 500); await w.close(); } catch (e) { log('warm-up page failed', e.message); }
  for (const name of ONLY) {
    log(`scenario ${name}`);
    try {
      const r = await run(port, name); results.push(r);
      const f = r.frames;
      log(`${name}: p50 ${f.p50} ms  p95 ${f.p95}  p99 ${f.p99}  worst ${f.worst}  >33ms ${f.over33}%  >50ms ${f.over50}%  (${f.fps} fps)  ` +
        `heap ${r.heap.start}->${r.heap.end} MB (${r.heap.perMin}/min)  geo ${r.gpu.start?.geo}->${r.gpu.end?.geo} tex ${r.gpu.start?.tex}->${r.gpu.end?.tex}  ` +
        `calls ${r.gpu.end?.calls} tris ${r.gpu.end?.tris} ${r.gpu.end?.w}x${r.gpu.end?.h} ${r.gpu.end?.tier}` + (r.drive ? `  drive laps ${r.drive.laps} wp ${r.drive.wp} stuck ${r.drive.stuck}` + (flag('--trail') ? ' ' + JSON.stringify(r.drive.trail) : '') : '') + (r.note ? `  NOTE ${r.note}` : ''));
      if (r.scene) log(`${name}: scene objects ${r.scene.objects.join('->')}, scene geometries ${r.scene.geos.join('->')}` + (r.scene.grew.length ? '; grew: ' + r.scene.grew.map(([k, d]) => `${k} +${d}`).join(', ') : ''));
      if (r.leaks) for (const [k, v] of r.leaks) console.log(`    leak x${v}  ${k}`);
      if (r.eval !== undefined) console.log('    eval:', JSON.stringify(r.eval));
      if (r.calls) for (const [k, v] of r.calls) console.log(`    ${String(v.draw).padStart(4)} draws ${String(v.cast).padStart(4)} cast ${String(v.objs).padStart(5)} objs  ${k}`);
      if (r.profile) for (const [k, v] of r.profile) console.log(`    ${String(v).padStart(5)}%  ${k}`);
      if (r.errors.length || r.lost || r.stalls) log(`${name}: ${r.errors.length} errors, ${r.lost} context losses, ${r.stalls} stalled seconds`, r.errors.slice(0, 5));
    } catch (e) { results.push({ name, bad: true, crashed: e.message }); log(`${name}: CRASHED ${e.message}`); }
  }
} catch (e) { log('setup failed', e.message); code = 2; }
finally {
  for (const k of kids) try { k.kill(); } catch {}
  if (!flag('--keep')) browser?.kill();
  server?.kill();
  await sleep(500);
  if (profileDir && !flag('--keep')) try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
}
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(results, null, 2));
console.log('\nscenario     p50    p95    p99  worst  >33ms  >50ms   heap/min  geo/min  tex/min  calls  errors');
for (const r of results) {
  if (!r.frames) { console.log(`${r.name.padEnd(11)} CRASHED ${r.crashed}`); continue; }
  const f = r.frames;
  console.log(`${r.name.padEnd(11)} ${String(f.p50).padStart(5)}  ${String(f.p95).padStart(5)}  ${String(f.p99).padStart(5)}  ${String(f.worst).padStart(5)}  ${String(f.over33).padStart(4)}%  ${String(f.over50).padStart(4)}%  ${String(r.heap.perMin).padStart(8)}  ${String(r.gpu.geoPerMin).padStart(7)}  ${String(r.gpu.texPerMin).padStart(7)}  ${String(r.gpu.end?.calls ?? '').padStart(5)}  ${r.errors.length + r.lost + r.stalls}`);
}
if (code === 0 && results.some(r => r.bad)) code = 1;
process.exit(code);
