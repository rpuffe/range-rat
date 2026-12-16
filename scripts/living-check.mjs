// The Living World (web/js/living/): headless pictures and the cost check, on the real game (scripts/cdpkit.mjs).
//   node scripts/living-check.mjs --shots design/shots/living        the tour: wildlife, breeze, regulars, every moment
//   node scripts/living-check.mjs --perf [--secs 20] [--throttle 6]  frames, draw calls and triangles with it on and muted
//   --preset club4 (muni3, tiered1, stadium1, endless)   --graphics auto|high|low   --ua xbox|desktop   --calm   --hud
//   --moments cart,raccoon   only these moments (--moments none)   --only tour|moments
//   --day 7   which day it is (who is in, what is out there, is a function of the day)
//   --at "name:x,z,yaw,pitch[,fov];..."   extra pictures from there (yaw 0 looks downrange, -z; pitch + looks up)
// Run it through a path with no dot-folder in it (the dev server refuses those): see APP.md, "The Living World".
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, sleep, pct, clearCards } from './cdpkit.mjs';
const { MOMENTS = [] } = await import('../web/js/living/momentrules.js').catch(() => ({}));

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const flag = k => args.includes(k);
const SHOTS = opt('--shots'), PERF = flag('--perf'), SECS = Number(opt('--secs', '20')), THROTTLE = Number(opt('--throttle', '6')), ONLY = opt('--only');
const PICK = opt('--moments') ? opt('--moments').split(',') : null;
const AT = (opt('--at') ?? '').split(';').filter(Boolean).map(x => { const [name, v] = x.split(':'); return [name, v.split(',').map(Number)]; });
// Where to stand for each kind of place: [x, z, yaw, pitch, fov].
const TOUR = {
  pond: [-12, -62, 0, -0.12, 40], geese: [20, -8, 0.5, -0.1, 45], fence: [-30, 3, Math.PI, -0.05, 45], beds: [-42, 5, Math.PI * 0.9, -0.2, 40],
  lot: [-3, 12, Math.PI, -0.02, 50], yard: [44, 0, Math.PI * 0.85, -0.08, 50], fairway: [0, -6, 0, -0.06, 50], east: [56, -4, -1.2, -0.05, 45],
  west: [-56, -6, 1.2, -0.02, 45], goose: [41, -7, -0.88, -0.12, 35], larry: [-41, 7, 2.39, -0.05, 40], pearl: [-23.5, 3.5, Math.PI, -0.12, 40], hank: [58, -24, -Math.PI / 2, -0.06, 40],
  path: [-30, 8, Math.PI * 0.9, -0.03, 45], road: [-3, 30, Math.PI, 0, 40], shack: [38, 1, Math.PI * 1.15, -0.05, 45], sky: [0, -6, 0, 0.35, 55], tee: [-2, 1.6, 0.9, -0.05, 50],
};

const srv = await startServer(), br = await startBrowser();
const out = { errors: [] };
try {
  const save = presetSave(opt('--preset', 'club4'));
  if (opt('--day')) save.day = Number(opt('--day'));
  save.up = { ...save.up, spruce: Math.max(save.up?.spruce ?? 0, Number(opt('--spruce', '5'))) };
  const b = await openPage(br.port, srv.base, { save, tier: opt('--graphics', 'auto'), xbox: opt('--ua', 'xbox') === 'xbox', name: 'Robert' });
  for (let i = 0; i < 30; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) break; }
  await clearCards(b);
  if (flag('--calm')) await b.ev("(() => { const s = JSON.parse(localStorage.getItem('rangerat.settings.v1') || '{}'); s.reduceMotion = true; localStorage.setItem('rangerat.settings.v1', JSON.stringify(s)); })(), true");
  if (!flag('--hud')) await b.ev("(() => { const s = document.createElement('style'); s.textContent = 'body > *:not(canvas) { visibility: hidden !important; }'; document.head.append(s); })(), true");
  if (SHOTS) await b.ev("(() => { for (const c of rr.camera.children) Object.defineProperty(c, 'visible', { get: () => false, set() {} }); })(), true");
  await b.waitFor('!!rr.living', 10);
  const shot = async name => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const s = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 86 }); writeFileSync(join(SHOTS, name + '.jpg'), Buffer.from(s.data, 'base64')); };
  const stand = ([x, z, yaw, pitch, fov = 50]) => b.ev(`(() => { clearInterval(window.__lv); const f = () => { const me = rr.me; me.x = ${x}; me.z = ${z}; me.yaw = ${yaw}; me.pitch = ${pitch}; rr.camera.fov = ${fov}; rr.camera.updateProjectionMatrix(); }; f(); window.__lv = setInterval(f, 16); })(), true`);
  const info = () => b.ev('(() => { const r = rr.renderer.info; return { calls: r.render.calls, tris: r.render.triangles, geo: r.memory.geometries, tex: r.memory.textures }; })()');

  if (SHOTS && ONLY !== 'moments') {
    for (const [name, cam] of [...Object.entries(TOUR), ...AT]) { await stand(cam); await sleep(900); await shot('tour-' + name); }
    // A customer's bit: wait for one to start (they come every half minute or so each), then look along the tee line.
    await stand([8, 3.2, 0.5, -0.1, 55]);
    if (await b.waitFor('rr.living.stats().regulars?.bits > 0', 75)) for (const k of [0, 1, 2]) { await sleep(900); await shot('tour-custbit-' + k); }
    out.stats = await b.ev('rr.living.stats()');
  }
  if (SHOTS && ONLY !== 'tour') {
    out.moments = {};
    for (const m of MOMENTS) {
      if (PICK && !PICK.includes(m.id)) continue;
      // Find where the moment is (the middle of whatever it is showing half way through), stand where a Rat could be
      // (inside the field) about 16 m short of it, and look at it.
      await b.ev(`rr.living.force(${JSON.stringify(m.id)}, ${(m.secs * 0.5).toFixed(2)}), true`); await sleep(300);
      const c = await b.ev(`(() => { const g = rr.scene.getObjectByName('living-moments'), M = new rr.scene.matrix.constructor(), e = M.elements; let n = 0, x = 0, y = 0, z = 0;
        g.traverse(o => { if (!o.isMesh || !o.visible) return; if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); if (e[0] || e[5]) { x += e[12]; y += e[13]; z += e[14]; n++; } } } else { x += o.position.x; y += o.position.y; z += o.position.z; n++; } });
        return n ? [x / n, y / n, z / n] : null; })()`) ?? [...(m.at ?? [0, -20]), 0].map((v, i) => i === 1 ? 0 : v);
      const ax = c[0], ay = c[1], az = c[2] ?? c[1], sx = Math.max(-60, Math.min(60, ax * 0.85)), sz = az > 4 ? 7.5 : Math.min(7.5, az + 16), d = Math.hypot(ax - sx, az - sz);
      await stand([sx, sz, Math.atan2(-(ax - sx), -(az - sz)), Math.atan2(ay - 1.2, d), d > 30 ? 22 : d > 18 ? 32 : 45]);
      for (const k of [0.3, 0.6, 0.85]) {
        await b.ev(`rr.living.force(${JSON.stringify(m.id)}, ${(m.secs * k).toFixed(2)}), true`); await sleep(350);
        await shot(`moment-${m.id}-${Math.round(k * 100)}`);
      }
      out.moments[m.id] = await b.ev('rr.living.stats().moments');
    }
    await b.ev('rr.living.force(null), true');
  }
  if (PERF) {
    await stand(TOUR.fairway);
    await b.page.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    const run = async muted => {
      await b.ev(`rr.living.mute(${muted}), true`); await sleep(3000);
      await b.ev('(window.__sw.frames.length = 0, window.__sw.rec = true)'); await sleep(SECS * 1000);
      const f = await b.ev('(window.__sw.rec = false, window.__sw.frames)');
      return { p50: +pct(f, 0.5).toFixed(1), p95: +pct(f, 0.95).toFixed(1), p99: +pct(f, 0.99).toFixed(1), worst: +Math.max(...f).toFixed(1), ...(await info()) };
    };
    out.perf = { throttle: THROTTLE, muted: await run(true), on: await run(false), muted2: await run(true), on2: await run(false) };
    await b.page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  }
  out.errors = [...b.ev0, ...(await b.ev('window.__sw.errors'))];
  await b.close();
} catch (e) { out.failed = String(e?.stack ?? e); } finally { await br.kill(); srv.kill(); }
console.log(JSON.stringify(out, null, 1));
process.exit(out.errors.length || out.failed ? 1 : 0);
