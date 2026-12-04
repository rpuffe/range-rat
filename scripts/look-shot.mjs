// Headless Edge screenshots for the look lane (owner feedback: dusk balls, Low-tier water and sign).
//   node scripts/look-shot.mjs [--up JSON] --preset muni3 --graphics low --k 0.85 --view cart|pond|sign|eval --out design/shots/x.jpg [--eval "js"]
// Starts its own RR_DEV server on a free port, makes a crew from a preset, pins the sky to shift fraction k.
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };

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
          if (op === 0x9) continue;   // ping: the browser doesn't need a pong on a debugging socket
          if (op === 0x1 || op === 0x0) { parts.push(Buffer.from(payload)); if (fin) { const s = Buffer.concat(parts).toString(); parts = []; ws.onmessage?.(s); } }
        }
      });
      sock.on('close', () => ws.onclose?.());
      resolve(ws);
    });
    req.end();
  });
}

// ---------------------------------------------------------------- the DevTools protocol over it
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
const sleep = ms => new Promise(r => setTimeout(r, ms));
const preset = opt('--preset', 'muni3'), graphics = opt('--graphics', 'high'), K = Number(opt('--k', '0.3')), view = opt('--view', 'cart'), out = opt('--out');
const evalJs = opt('--eval');
const port = await freePort();
const server = spawn(process.execPath, [join(ROOT, 'server', 'server.mjs')], { env: { ...process.env, PORT: String(port), RR_DEV: '1' }, stdio: 'ignore' });
const base = `http://localhost:${port}`;
for (let i = 0; i < 100; i++) { try { if ((await http('GET', base + '/healthz')).status === 200) break; } catch {} await sleep(100); }
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(p => existsSync(p));
const cport = await freePort();
const profile = mkdtempSync(join(tmpdir(), 'rr-look-'));
const browser = spawn(exe, [`--remote-debugging-port=${cport}`, `--user-data-dir=${profile}`, '--no-first-run', '--headless=new', '--window-size=1280,720', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
for (let i = 0; i < 100; i++) { try { const r = await http('GET', `http://127.0.0.1:${cport}/json/version`); if (r.json) break; } catch {} await sleep(100); }
let code = 0;
try {
  const file = JSON.parse(readFileSync(join(ROOT, 'server', 'presets', `${preset}.json`), 'utf8'));
  const made = await http('POST', base + '/api/dev/crew', { name: 'Look', save: { ...file.save, ...(opt('--plus-day') ? { day: file.save.day + 1, venueDay: file.save.venueDay + 1 } : {}), up: { ...file.save.up, cart: 1, ...JSON.parse(opt('--up', '{}')) } } });   // fb3-vis: --up '{"gutters":1}' adds upgrades   // --plus-day: the next day of the preset (fb2-washer: Club day 3 from club2)
  const seat = { code: made.json.code, p: made.json.p, k: made.json.k };
  const t = await http('PUT', `http://127.0.0.1:${cport}/json/new?about:blank`);
  const page = await cdp(t.json.webSocketDebuggerUrl);
  await page.send('Page.enable'); await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { sessionStorage.setItem('range-rat.seat', ${JSON.stringify(JSON.stringify(seat))}); localStorage.setItem('rangerat.settings.v1', ${JSON.stringify(JSON.stringify({ graphics }))}); } catch {}` });
  await page.send('Page.navigate', { url: `${base}/?debug&perf` });
  const ev = async (expr, timeout = 30000) => { const r = await page.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  let ready = false;
  for (let i = 0; i < 900 && !ready; i++) { try { ready = await ev('!!(window.rr && window.rr.crew && window.rr.crew.phase)'); } catch {} if (!ready) await sleep(100); }
  for (let i = 0; i < 20; i++) { await ev('rr.startShift(), true'); await sleep(1500); if (await ev("rr.crew.phase === 'shift'")) break; }
  await ev(`(() => { const f = () => { try { rr.crew.shiftT = ${K} * rr.crew.shiftSecs; } catch {} requestAnimationFrame(f); }; f(); setInterval(f0 => { try { rr.crew.shiftT = ${K} * rr.crew.shiftSecs; } catch {} }, 25); return 1; })()`);
  await sleep(1500);
  if (view === 'cart') {
    await ev(`(() => { const c = (rr.crew.carts ?? [])[0]; if (!c) return 'nocart'; const p = rr.cartViews[0]?.pose ?? c; rr.me.x = p.x; rr.me.z = p.z + 1.0; rr.me.yaw = Math.PI; return 'ok'; })()`); await sleep(1500); await ev('rr.interact("cart"), 1');
    await sleep(2500);
  }
  if (view === 'cart') await ev(`(() => { const c = rr.cartViews[0]?.pose ?? rr.cartPose; clearInterval(window.__balls); window.__balls = setInterval(() => { for (let i = 0; i < 60; i++) { const a = (i * 2.399) % 6.283, d = 6 + (i % 12) * 3.2, id = 'fake' + i; if (!rr.balls.has(id)) rr.balls.set(id, { id, x: rr.me.x + Math.sin(a) * d * 0.5 - Math.sin(rr.me.yaw) * d, y: 0.04, z: rr.me.z - Math.cos(rr.me.yaw) * d + Math.cos(a) * d * 0.3, kind: 'range', rest: true, acc: 0, hidden: false }); } }, 100); return 1; })()`);
  const AT = opt('--at');
  if (AT) { const [x, z, yaw, pitch] = AT.split(',').map(Number); await ev(`(() => { clearInterval(window.__at); window.__at = setInterval(() => { rr.me.x = ${x}; rr.me.z = ${z}; rr.me.yaw = ${yaw}; rr.me.pitch = ${pitch ?? 0}; }, 30); return 1; })()`); await sleep(2000); }
  if (evalJs) console.log(JSON.stringify(await ev(evalJs)));
  await sleep(2500);
  if (out) { const shot = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); const { writeFileSync } = await import('node:fs'); writeFileSync(join(ROOT, out), Buffer.from(shot.data, 'base64')); console.log('saved', out); }
} catch (e) { console.error(e); code = 1; }
finally { browser.kill(); server.kill(); try { rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(code); }
