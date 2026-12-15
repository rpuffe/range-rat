// Range Rat² (the mouse hole): headless screenshots and the perf check, on the real game (scripts/cdpkit.mjs).
//   node scripts/ratsq-check.mjs --shots design/shots/ratsq          the entrance, the range, the mice, each bit
//   node scripts/ratsq-check.mjs --perf [--secs 30] [--throttle 6]   frames, draw calls and triangles out and in, then
//                                                                    --cycles 30 enter / leave rounds for leaks
//   --bits mowe,gary   only these bits (--bits none: no bits)   --graphics auto|high|low   --ua xbox|desktop   --preset club4   --hud
//   --quick            skip the entrance and the stock close-ups   --calm   Reduce Motion on
//   --at "name:fx,fz,zoom[,yaw,pitch];..."   extra pictures with the camera put there (zoom 0 wide, 1 mid, 2 close)
//   --run              only the ball run (errand.js): pictures of the mice out on the range, and what a run adds to a frame
//   --bit-at "mowe:3,6,9"   when (seconds in) to picture a bit, instead of the defaults
// Run it through a path with no dot-folder in it (the dev server refuses those): see APP.md, "Range Rat²".
// It walks a Rat to the hole, looks down at it and presses the real Interact key, so the prompt path is tested too.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, sleep, tap, pct, clearCards } from './cdpkit.mjs';
import { HOLE, BIT_IDS } from '../web/js/ratsq/layout.js';
import { ERRAND, ROUTES, errandAt, runnerPose } from '../web/js/ratsq/errand.js';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const flag = k => args.includes(k);
const SHOTS = opt('--shots'), PERF = flag('--perf'), SECS = Number(opt('--secs', '30')), THROTTLE = Number(opt('--throttle', '6')), CYCLES = Number(opt('--cycles', '30'));
const BITS = (opt('--bits') ?? BIT_IDS.join(',')).split(',').filter(x => BIT_IDS.includes(x));
const QUICK = flag('--quick'), AT = (opt('--at') ?? '').split(';').filter(Boolean).map(x => { const [name, v] = x.split(':'); return [name, v.split(',').map(Number)]; });
const BITCAM = { bigball: [4, 14, 1], cheese: [-6, -18, 1], gary: [-12, -26, 1], bonk: [14, 8, 1], mowe: [14, 4, 1], stuck: [-28, 14, 1], scope: [44, 30, 2, -0.3, 0.4], hole3: [-44, 28, 2, 0.45, 0.38], heist: [-10, -38, 2], yawn: [-4, -16, 1] };   // where to look for each
const WAITS = { bigball: [5, 9], cheese: [4, 8], gary: [6, 10], bonk: [3.5, 5.5], mowe: [4, 8, 12], stuck: [5, 9], stare: [3.5], scope: [4], hole3: [5, 8], heist: [4, 7, 10], yawn: [4, 8] };   // seconds into a bit worth a picture

if (opt('--bit-at')) for (const x of opt('--bit-at').split(';')) { const [id, v] = x.split(':'); WAITS[id] = v.split(',').map(Number); }
const srv = await startServer(), br = await startBrowser();
const out = { errors: [] };
try {
  const save = presetSave(opt('--preset', 'club4'));
  save.up = { ...save.up, cabin: 4, spruce: Math.max(save.up?.spruce ?? 0, 2) };
  const b = await openPage(br.port, srv.base, { save, tier: opt('--graphics', 'auto'), xbox: opt('--ua', 'xbox') === 'xbox', name: 'Robert' });
  for (let i = 0; i < 30; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) break; }
  await clearCards(b);
  if (!flag('--hud')) await b.ev("(() => { const s = document.createElement('style'); s.textContent = 'body > *:not(canvas):not(#ratsq-veil) { visibility: hidden !important; }'; document.head.append(s); })(), true");
  // Pictures only: my own carried tool (it hangs off the camera) out of the way.
  if (SHOTS && !flag('--tool')) await b.ev("(() => { for (const c of [...rr.camera.children, ...rr.scene.children.filter(c => c.isGroup && !c.name && c.getObjectByName('drum'))]) Object.defineProperty(c, 'visible', { get: () => false, set() {} }); })(), true");
  const shot = async name => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const s = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(SHOTS, name + '.jpg'), Buffer.from(s.data, 'base64')); console.log('shot', name); };
  const stand = (dx, dz, pitch) => b.ev(`(() => { const me = rr.me; me.x = ${HOLE.x + dx}; me.z = ${HOLE.z + dz}; me.yaw = Math.atan2(-(${HOLE.x} - me.x), -(${HOLE.z} - me.z)); me.pitch = ${pitch}; })(), true`);
  const info = () => b.ev('(() => { const r = rr.renderer.info; return { calls: r.render.calls, tris: r.render.triangles, geo: r.memory.geometries, tex: r.memory.textures, prog: r.programs?.length ?? 0 }; })()');
  const heap = async () => { await b.page.send('HeapProfiler.collectGarbage').catch(() => {}); await sleep(150); await b.page.send('HeapProfiler.collectGarbage').catch(() => {}); const m = await b.page.send('Performance.getMetrics'); return +((m.metrics.find(x => x.name === 'JSHeapUsedSize')?.value ?? 0) / 1048576).toFixed(2); };
  await b.page.send('Performance.enable').catch(() => {});
  const cpu = async () => { const m = (await b.page.send('Performance.getMetrics')).metrics, v = k => m.find(x => x.name === k)?.value ?? 0; return { task: v('TaskDuration'), script: v('ScriptDuration') }; };
  const census = () => b.ev("(() => { const st = rr.ratsq.stage; if (!st) return null; let n = 0; const g = new Set(), m = new Set(); st.scene.traverse(o => { n++; if (o.geometry) g.add(o.geometry.uuid); if (o.material) m.add(o.material.uuid); }); return { objects: n, geos: g.size, mats: m.size }; })()");
  // Frame intervals are capped by vsync, so they only show trouble. cpuMs is the main thread's busy time per frame
  // (CDP TaskDuration, under the CPU throttle): that is the number that says how much work a frame is.
  const frames = async secs => { const c0 = await cpu(); await b.ev('__sw.frames.length = 0, __sw.rec = true'); await sleep(secs * 1000); const f = await b.ev('(__sw.rec = false, __sw.frames.slice())', 60000), c1 = await cpu();
    return { cpuMs: +((c1.task - c0.task) * 1000 / Math.max(1, f.length)).toFixed(2), scriptMs: +((c1.script - c0.script) * 1000 / Math.max(1, f.length)).toFixed(2), n: f.length, fps: +(f.length / secs).toFixed(1), p50: +pct(f, 0.5).toFixed(1), p95: +pct(f, 0.95).toFixed(1), p99: +pct(f, 0.99).toFixed(1), worst: +Math.max(0, ...f).toFixed(0) }; };
  const enter = async () => { await stand(0.25, 1.25, -0.9); await b.waitFor('!!rr.ratsq.stage', 20); await sleep(250); if (flag('--hud') && out.prompt === undefined) { await sleep(400); out.prompt = await b.ev("document.body.innerText.includes('mouse hole')"); await shot('1-prompt'); } await tap(b, 'KeyE'); return b.waitFor("rr.ratsq.state === 'inside' && rr.ratsq.fade < 0.02", 15); };
  const leave = async () => { await tap(b, 'KeyE'); return b.waitFor("rr.ratsq.state === 'idle' && rr.ratsq.fade < 0.02", 10); };
  const state = () => b.ev('rr.ratsq.state');
  const useTap = async () => { await b.ev('rr.pressAct(), true'); await sleep(80); await b.ev('rr.releaseAct(), true'); };   // the Use button (click / RT)

  out.builtBeforeNear = await b.ev('!!rr.ratsq.stage');   // must be false: nothing is fetched until a Rat is near
  main: {
  if (flag('--run')) {
    // The ball run, frozen at moments of a three-mouse run (the debug clock), seen from a Rat standing nearby.
    const day = await b.ev('rr.crew.day'); let k = 0; while (errandAt(ERRAND.FIRST + k * ERRAND.EVERY + ERRAND.JITTER + 1, day).n < 3) k++;
    const e0 = errandAt(ERRAND.FIRST + k * ERRAND.EVERY + ERRAND.JITTER + 1, day), t0 = ERRAND.FIRST + k * ERRAND.EVERY + ERRAND.JITTER + 1 - e0.u, R = ROUTES[e0.spot], tOut = R.len / ERRAND.OUT;
    const see = async (name, u, back, up = 1.65, side = 0) => {   // stand `back` metres behind mouse 0 (and `side` to its left), looking at it
      const p = runnerPose(errandAt(t0 + u, day), 0), ex = p.x - Math.sin(p.yaw) * back + Math.cos(p.yaw) * side, ez = p.z - Math.cos(p.yaw) * back - Math.sin(p.yaw) * side;
      await b.ev(`(() => { rr.ratsq.runClock = ${t0 + u}; const me = rr.me; me.x = ${ex}; me.z = ${ez}; me.yaw = Math.atan2(-(${p.x} - me.x), -(${p.z} - me.z)); me.pitch = ${-Math.atan2(up - 0.1, Math.hypot(p.x - ex, p.z - ez))}; })(), true`);
      await sleep(500); await shot(name); return info();
    };
    out.run = { day, k, mice: e0.n, secs: +(tOut + ERRAND.GRAB + R.len / ERRAND.BACK).toFixed(1) };
    await see('run-1-leaving', 1.1, -2.2, 1.65, 0.8);
    await see('run-2-plaza', 3.6, -3, 1.65, 1.5);
    await see('run-3-fairway', tOut - 1.2, 3.5);
    await see('run-4-pickup', tOut + ERRAND.GRAB * 0.55, -1.6, 1.65, 0.6);
    await see('run-5-home-close', tOut + ERRAND.GRAB + 3, -1.5, 1.65, 0.5);
    const on = await see('run-6-home-far', tOut + ERRAND.GRAB + 6, -9, 1.65, 2);
    await see('run-7-door', tOut + ERRAND.GRAB + (R.len - 1.2) / ERRAND.BACK, -2.4, 1.65, -1.2);
    await see('run-8-from-the-tee', tOut + ERRAND.GRAB + 2, -14, 1.65, 3);
    await b.ev(`(() => { rr.ratsq.runClock = ${t0 - 2}; })(), true`); await sleep(400);
    const off = await info();
    await b.ev(`(() => { rr.ratsq.runClock = ${t0 + tOut + ERRAND.GRAB + 2}; })(), true`); await sleep(400);
    const on2 = await info();
    out.run.cost = { between: off, during: on2, calls: on2.calls - off.calls, tris: on2.tris - off.tris };
    break main;
  }
  // 1. the hidden entrance, as a Rat would come across it
  if (flag('--calm')) await b.ev("import('/js/settings.js').then(S => S.set({ reduceMotion: true })), true");
  if (!QUICK) { await stand(-1.6, 1.5, -0.42); await sleep(1500); await shot('1-entrance');
    await stand(0.35, 0.9, -0.95); await sleep(600); await shot('1-entrance-close'); }

  if (PERF) {
    await stand(0.3, 1.3, -0.2); await sleep(3000);
    if (THROTTLE > 1) await b.page.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    await sleep(1500);
    out.outside = { ...(await frames(SECS)), ...(await info()) };
    await b.page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  }
  if (!await enter()) throw new Error('never got inside: state ' + await state());
  await sleep(2500);
  await shot('2-range');
  if (PERF) {
    if (THROTTLE > 1) await b.page.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    await sleep(1500);
    out.inside = { ...(await frames(SECS)), ...(await info()) };
    await b.page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await leave();
    // Leaks: in and out, over and over. Everything was built on the first visit, so nothing should climb.
    // A control first: stand outside for as long as the rounds will take, so the game's own churn (customers, balls)
    // is not blamed on the hole.
    const k0 = await info(), kh0 = await heap(), tk = Date.now(); await sleep(CYCLES * 2600); const k1 = await info(), kh1 = await heap();
    out.control = { secs: Math.round((Date.now() - tk) / 1000), heapMB: [kh0, kh1], geo: [k0.geo, k1.geo], tex: [k0.tex, k1.tex], programs: [k0.prog, k1.prog] };
    const s0 = await census(), tc = Date.now();
    const h0 = await heap(), g0 = await info(), dom0 = await b.ev("document.getElementsByTagName('*').length");
    // The geometry count after every round, and how many of those geometries belong to the miniature: a leak in the
    // hole would climb every round; the game's own churn (customers, balls, effects) comes in bursts.
    const trace = [], mine = () => b.ev("(() => { const g = new Set(); rr.ratsq.stage.scene.traverse(o => { if (o.geometry) g.add(o.geometry.uuid); }); return g.size; })()");
    for (let i = 0; i < CYCLES; i++) { if (!await enter()) throw new Error('cycle ' + i + ': stuck at ' + await state()); await sleep(700); if (!await leave()) throw new Error('cycle ' + i + ': never left'); trace.push((await info()).geo); }
    out.trace = { geoAfterEachRound: trace.join(' '), stageGeos: await mine() };
    const h1 = await heap(), g1 = await info(), dom1 = await b.ev("document.getElementsByTagName('*').length");
    out.cycles = { secs: Math.round((Date.now() - tc) / 1000), stage: [s0, await census()], n: CYCLES, heapMB: [h0, h1], geo: [g0.geo, g1.geo], tex: [g0.tex, g1.tex], programs: [g0.prog, g1.prog], dom: [dom0, dom1] };
    await sleep(1500);
    out.outsideAfter = await info();
  }
  if (SHOTS) {
    if (await state() !== 'inside') await enter();
    await sleep(1200);
    const camTo = (fx, fz, zoom, yaw = 0, pitch = 0.46) => b.ev(`(() => { const c = rr.ratsq.stage.cam; c.fx = ${fx}; c.fz = ${fz}; c.zoom = ${zoom}; c.yaw = ${yaw}; c.pitch = ${pitch}; })(), true`);
    if (!QUICK) {
      await useTap(); await sleep(1600); await shot('2-range-mid');   // Use steps closer
      await useTap(); await sleep(1600); await shot('3-mice-close');
      await camTo(22, -30, 2); await sleep(1400); await shot('3-golfers-close');
      await camTo(-22, -36, 2); await sleep(1400); await shot('3-clubhouse-close');
      await camTo(-48, 28, 2, 0.4, 0.35); await sleep(1400); await shot('3-cabin-close');
    }
    for (const [name, v] of AT) { await camTo(...v); await sleep(1500); await shot('at-' + name); }
    await camTo(0, -6, 0);
    for (const id of BITS) {
      await leave(); await enter(); await sleep(600);
      await b.ev(`rr.ratsq.stage.show.force(${JSON.stringify(id)}), true`);
      let t = 0;
      for (const [i, at] of (WAITS[id] ?? [4]).entries()) { if (!i) { await camTo(...(BITCAM[id] ?? [0, -6, 1])); if (id === 'stare') await b.ev("rr.ratsq.stage.cam.zoom = 1, true"); } await sleep((at - t) * 1000); t = at; await shot(`bit-${id}-${i + 1}`); }
    }
  }
  }
  if (await state() === 'inside') await leave();
  out.errors = [...await b.ev('__sw.errors'), ...b.ev0];
  await b.close();
} catch (e) { out.failed = String(e?.stack ?? e); } finally { await br.kill(); srv.kill(); }
console.log(JSON.stringify(out, null, 1));
process.exit(out.failed || out.errors.length ? 1 : 0);
