// Headless browser screenshots for the look lane (owner feedback: dusk balls, Low-tier water and sign).
//   node scripts/look-shot.mjs [--up JSON] --preset muni3 --graphics low --k 0.85 --view cart|pond|sign|eval --out design/shots/x.jpg [--eval "js"]
// Starts its own RR_DEV server on a free port, makes a crew from a preset, pins the sky to shift fraction k.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, cdp, http, sleep, startServer, startBrowser } from './cdpkit.mjs';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };

const preset = opt('--preset', 'muni3'), graphics = opt('--graphics', 'high'), K = Number(opt('--k', '0.3')), view = opt('--view', 'cart'), out = opt('--out');
const evalJs = opt('--eval');
const server = await startServer(), base = server.base;
const browser = await startBrowser(), cport = browser.port;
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
  if (out) { const shot = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(join(ROOT, out), Buffer.from(shot.data, 'base64')); console.log('saved', out); }
} catch (e) { console.error(e); code = 1; }
finally { server.kill(); await browser.kill(); process.exit(code); }
