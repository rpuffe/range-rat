// Range Rat: the preset sweep (wave 3, the run lane: design/fb3-run.md).
//
// Every preset in server/presets/, on the Low and the High graphics tier, under the Xbox profile (headless Edge, a
// 1920x1080 viewport, the CPU throttled 6x, the Xbox user agent). Each run makes a fresh dev crew from the preset, opens
// the range and plays a short scripted stretch through the REAL input paths (CDP key and mouse events into the page,
// the same listeners a keyboard and mouse reach), then lets the shift run out and plays the night-to-morning turn:
//
//   walk     W / A / D held, the arrow keys look around
//   sprint   Shift + W
//   jump     Space x3 (rr.jmp must leave the ground)
//   hand     Q cycles the hand item and comes back round (knife -> washer once the backpack is owned -> knife)
//   spray    with the backpack: Q to the washer, the left mouse button held on the canvas 3 s, Q back
//   shop     Tab opens it, E / E / E / Q page the tabs (the .tab.on label must change), the arrows move focus, Esc closes
//   controls H opens the Controls screen, E x4 / Q page it (aria-selected must change), Esc closes and play resumes
//   cart     if the crew owns a cart: E (Interact) boards it, W with A / D drives 6 s, E gets out
//   night    the shift runs out (the sweep's server runs SHIFT_SECS, default 150 s), the report comes up, Enter presses
//            Next shift, and the morning shift must start; 8 s of the morning are watched too
//
// What it collects, per run: page errors, unhandled rejections, console errors (including glguard's
// "[frame] kept running after" lines), a WebGL context loss, a renderer crash, centre-text overlaps (window.__centre),
// DOM nodes and event listeners leaked across the stretch (CDP Memory.getDOMCounters after a forced GC, before the
// stretch and after it with every menu shut), each step's pass/fail, and the stretch's frame times.
//
//   node scripts/sweep.mjs [--presets muni3,club4] [--tiers low,high] [--throttle 6] [--shift 150] [--no-night]
//                          [--browser <exe>] [--headful] [--json out.json]
// Exit code 1 when any run logged an error, a context loss, a failed step, an overlap, or grew more than DOM_MAX DOM nodes.
// Zero dependencies: the WebSocket / CDP / server / browser plumbing and the input helpers are in scripts/cdpkit.mjs.
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, sleep, startServer, startBrowser, openPage as kitPage, down, up, tap, holdKeys, mouse, domCount, walkTo, clearCards, pct, reportNext } from './cdpkit.mjs';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const flag = k => args.includes(k);
const ALL = readdirSync(join(ROOT, 'server', 'presets')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();
const PRESETS = (opt('--presets') ?? ALL.join(',')).split(',').filter(p => ALL.includes(p));
const TIERS = (opt('--tiers') ?? 'low,high').split(',').filter(t => ['low', 'high'].includes(t));
const THROTTLE = Number(opt('--throttle', '6'));
const SHIFT = Number(opt('--shift', '150'));
const NIGHT = !flag('--no-night');
// One run builds the shop, Controls and the report for the first time: about +300 nodes at the late venues. Repeated
// shop / Controls / night cycles on one page are flat (stadium1: 542, 542, 546, 546; 716 x4; mornings 810, 844, 837).
const DOM_MAX = 400;
const log = (...a) => console.log(`[sweep ${new Date().toISOString().slice(11, 19)}]`, ...a);

let base = null;

const openPage = (cdpPort, preset, tier) => kitPage(cdpPort, base, { preset, tier });
async function run(cdpPort, preset, tier) {
  const b = await openPage(cdpPort, preset, tier);
  const out = { preset, tier, steps: [], notes: [] };
  const step = async (name, fn) => {
    b.step = name; await b.ev(`__sw.step = ${JSON.stringify(name)}, true`).catch(() => {});
    let ok = false, why = '';
    try { const r = await fn(); ok = r === true || r?.ok === true; why = typeof r === 'string' ? r : r?.why ?? ''; if (r === 'skip' || r?.skip) { out.steps.push({ name, skip: true, why: r?.why ?? '' }); return; } }
    catch (e) { why = 'threw: ' + e.message; }
    out.steps.push({ name, ok, why });
  };
  try {
    // set up: the lobby's primary button ("Open the range") has focus; Enter presses it, as a keyboard player would
    await sleep(1500);
    for (let i = 0; i < 10 && (await b.st()).phase !== 'shift'; i++) { const s = await b.st(); if (s.story) await tap(b, 'Escape'); else await tap(b, 'Enter'); await sleep(1500); }
    if ((await b.st()).phase !== 'shift') { await b.ev('rr.startShift(), true'); out.notes.push('Enter did not open the range: rr.startShift()'); await b.waitFor("rr.crew.phase === 'shift'", 10); }
    out.shiftAt = Date.now();
    await sleep(5000);
    await clearCards(b);
    if (THROTTLE > 1) await b.page.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    await sleep(2000);
    await b.ev('__centre.reset(), __sw.frames.length = 0, __sw.rec = true');
    const dom0 = await domCount(b);

    await step('walk', async () => { const a = await b.st(); await holdKeys(b, ['KeyW'], 2500); await holdKeys(b, ['KeyA'], 800); await holdKeys(b, ['KeyD'], 800); await holdKeys(b, ['ArrowLeft'], 600); await holdKeys(b, ['ArrowRight'], 600);
      const z = await b.st(); const d = Math.hypot(z.x - a.x, z.z - a.z); return { ok: d > 2, why: `moved ${d.toFixed(1)} m` }; });
    await step('sprint', async () => { const a = await b.st(); await holdKeys(b, ['KeyW'], 1500); const m = await b.st(); await holdKeys(b, ['ShiftLeft', 'KeyW'], 1500); const z = await b.st();
      const walk = Math.hypot(m.x - a.x, m.z - a.z), run = Math.hypot(z.x - m.x, z.z - m.z); return { ok: run > walk * 1.1 || run > 6, why: `walk ${walk.toFixed(1)} m, sprint ${run.toFixed(1)} m in 1.5 s` }; });
    await step('jump', async () => { let best = 0; for (let i = 0; i < 3; i++) { await down(b, 'Space'); for (let k = 0; k < 4; k++) { await sleep(70); best = Math.max(best, (await b.st()).hop); } await up(b, 'Space'); await sleep(700); }
      return { ok: best > 0.05, why: `peak hop ${best.toFixed(2)} m` }; });
    await step('hand', async () => { const a = await b.st(); const seen = [a.hand]; for (let i = 0; i < 3; i++) { await tap(b, 'KeyQ'); await sleep(500); seen.push((await b.st()).hand); }
      // back to the first item
      for (let i = 0; i < 3 && (await b.st()).hand !== a.hand; i++) { await tap(b, 'KeyQ'); await sleep(500); }
      const z = await b.st(); const changed = new Set(seen).size > 1;
      return { ok: z.hand === a.hand && (changed || !a.pack), why: `hands ${seen.join('>')} (pack ${a.pack})` }; });
    await step('spray', async () => { const a = await b.st(); if (!a.pack) return { skip: true, why: 'no backpack' };
      for (let i = 0; i < 3 && !(await b.st()).wand; i++) { await tap(b, 'KeyQ'); await sleep(500); }
      if (!(await b.st()).wand) return { ok: false, why: 'Q never put the washer in hand' };
      const f0 = await b.ev('rr.sprayStats.frames'); await mouse(b, 'mousePressed'); await sleep(3000); await mouse(b, 'mouseReleased'); const f1 = await b.ev('rr.sprayStats.frames');
      for (let i = 0; i < 3 && (await b.st()).wand; i++) { await tap(b, 'KeyQ'); await sleep(500); }
      return { ok: f1 > f0, why: `spray frames ${f1 - f0}` }; });
    await step('shop', async () => { await tap(b, 'Tab'); await sleep(800); const s0 = await b.st(); if (!s0.store) return { ok: false, why: 'Tab did not open the shop' };
      const tabs = [s0.shopTab]; for (const k of ['KeyE', 'KeyE', 'KeyE', 'KeyQ']) { await tap(b, k); await sleep(400); tabs.push((await b.st()).shopTab); }
      for (const k of ['ArrowDown', 'ArrowRight', 'ArrowUp']) { await tap(b, k); await sleep(200); }
      const inShop = await b.ev("document.getElementById('store').contains(document.activeElement)");
      await tap(b, 'Escape'); await sleep(600); const z = await b.st();
      return { ok: new Set(tabs).size > 1 && !z.store && !z.paused && inShop, why: `tabs ${tabs.join('>')}, focus in shop ${inShop}, closed ${!z.store}, paused after ${z.paused}` }; });
    await step('controls', async () => { await tap(b, 'KeyH'); await sleep(800); const s0 = await b.st(); if (!s0.controls) return { ok: false, why: 'H did not open Controls' };
      const pages = [s0.ctlPage]; for (const k of ['KeyE', 'KeyE', 'KeyE', 'KeyE', 'KeyQ']) { await tap(b, k); await sleep(300); pages.push((await b.st()).ctlPage); }
      const hand0 = s0.hand;
      await tap(b, 'Escape'); await sleep(600); const z = await b.st();
      return { ok: new Set(pages).size >= 4 && !z.controls && !z.paused && z.hand === hand0, why: `pages ${pages.join('>')}, closed ${!z.controls}, paused after ${z.paused}, hand ${hand0}->${z.hand}` }; });
    await step('cart', async () => { const a = await b.st(); if (!a.carts) return { skip: true, why: 'no cart owned' };
      const at = await b.ev('(() => { const c = rr.cartViews[0]?.pose; return c ? [c.x, c.z] : null; })()'); if (!at) return { ok: false, why: 'no cart view' };
      await walkTo(b, 20, 5);   // back by the return first: a straight walk from the field can meet a wall (the Stadium's stands)
      // an autopilot cart (the County on) laps on its own, faster than a walk: run after it at sprint pace (9 m/s), and
      // press E (Interact; F is Call since the fb4 controls remap) each time it is within a step
      await b.ev(`window.__chase = setInterval(() => { const p = rr.cartViews[0].pose, me = rr.me, dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz);
        if (d > 1.1) { const s = Math.min(d - 1, 0.45); me.x += dx / d * s; me.z += dz / d * s; } me.yaw = Math.atan2(-dx, -dz); }, 50), true`);
      try {
        for (let i = 0; i < 8 && !(await b.st()).driving; i++) {
          await b.waitFor('(() => { const p = rr.cartViews[0].pose; return Math.hypot(p.x - rr.me.x, p.z - rr.me.z) < 1.8 && !(rr.me.down > 0); })()', 15, 100);
          await tap(b, 'KeyE', 100); await sleep(900);
        }
      } finally { await b.ev('clearInterval(window.__chase), true'); }
      if (!(await b.st()).driving) return { ok: false, why: 'E did not board the cart: ' + await b.ev("JSON.stringify({ me: [rr.me.x, rr.me.z].map(v => +v.toFixed(1)), cart0: rr.crew.carts[0] && { x: +rr.crew.carts[0].x.toFixed(1), z: +rr.crew.carts[0].z.toFixed(1), driver: rr.crew.carts[0].driver ?? null, auto: rr.crew.carts[0].auto ?? null }, prompt: document.getElementById('prompt')?.textContent })") };
      const p0 = await b.ev('(() => { const i = rr.crew.carts.findIndex(c => c.driver === rr.me.id); const p = rr.cartViews[i].pose; return [p.x, p.z]; })()');
      await holdKeys(b, ['KeyW'], 2500); await holdKeys(b, ['KeyW', 'KeyA'], 1500); await holdKeys(b, ['KeyW', 'KeyD'], 1500); await holdKeys(b, ['KeyS'], 800);
      const p1 = await b.ev('(() => { const i = rr.crew.carts.findIndex(c => c.driver === rr.me.id); if (i < 0) return null; const p = rr.cartViews[i].pose; return [p.x, p.z]; })()');
      const gas = await b.ev('JSON.stringify(rr.crew.carts.map(c => c.gas ?? null))');
      await tap(b, 'KeyE', 100); await sleep(1500); const z = await b.st();
      const d = p1 ? Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) : 0;
      return { ok: d > 3 && !z.driving, why: `drove ${d.toFixed(1)} m, out ${!z.driving}, gas ${gas}` }; });

    await sleep(1000);
    const dom1 = await domCount(b);
    const fr = await b.ev('(__sw.rec = false, __sw.frames.slice())', 60000);
    out.frames = { n: fr.length, p50: +pct(fr, 0.5).toFixed(1), p95: +pct(fr, 0.95).toFixed(1), worst: +Math.max(0, ...fr).toFixed(0), over50: +(100 * fr.filter(f => f > 50).length / Math.max(1, fr.length)).toFixed(1) };
    out.dom = { start: dom0, end: dom1, grew: dom0 && dom1 ? dom1.nodes - dom0.nodes : null, listeners: dom0 && dom1 ? dom1.listeners - dom0.listeners : null };
    out.centre = await b.ev('({ overlaps: __centre.overlaps, samples: __centre.samples, log: __centre.log.slice(0, 6) })');
    await b.page.send('Emulation.setCPUThrottlingRate', { rate: 1 });

    if (NIGHT) await step('night', async () => {
      // the shift runs out on its own (SHIFT_SECS); the report comes up; Enter presses Next shift; the morning starts
      const left = await b.ev('Math.max(0, (rr.crew.shiftSecs ?? 0) - (rr.crew.shiftT ?? 0))');
      if (left > SHIFT + 30) return { skip: true, why: `shift has ${left.toFixed(0)} s left (no SHIFT_SECS?)` };
      // the Last Bucket's finale stops the clock ("Corporate has paused the sun") until the crew brings Ball No. 1 home
      const lb = await b.ev('rr.crew.lastBucket?.phase ?? null');
      if (lb && lb !== 'sky' && lb !== 'done') return { skip: true, why: `the Last Bucket finale (${lb}): the clock waits for Ball No. 1` };
      const sky = await b.ev('!!rr.crew.lastBucket') ? 90 : 0;   // the Last Bucket's sky gate holds the bell up to 90 s (crew.mjs SKY_HOLD_SECS)
      const ended = await b.waitFor("rr.crew.phase === 'report'", left + sky + 60, 500);
      if (!ended) return { ok: false, why: 'the shift never ended: ' + JSON.stringify(await b.st()) };
      await sleep(4000);
      const day0 = (await b.st()).day;
      const s = await b.st(); if (s.endcard) return { skip: true, why: 'the end card (the Last Bucket): no morning' };
      // as a keyboard player: Sign the promotion when the card is done, then Next shift (cdpkit reportNext)
      const pressed = await reportNext(b, 70);
      out.notes.push('night: pressed ' + pressed.join(' > '));
      if (pressed.includes('endcard')) return { skip: true, why: 'the end card (the Last Bucket): no morning' };
      const morning = await b.waitFor("rr.crew.phase === 'shift'", 40, 500);
      if (!morning) { const t = await b.st(); return { ok: false, why: 'the morning shift never started: ' + JSON.stringify({ ...t, readyIn: await b.ev('rr.crew.readyIn ?? null'), promo: await b.ev('JSON.stringify(rr.crew.promotedTo ?? null)') }) }; }
      b.step = 'morning'; await b.ev('__sw.step = "morning", true');
      await sleep(8000);
      const z = await b.st();
      return { ok: z.phase === 'shift' && z.day > day0, why: `day ${day0} -> ${z.day}` };
    });

    const st = await b.ev('({ errors: __sw.errors, lost: __sw.lost })');
    // the page's own error listener and CDP both see an uncaught throw: keep one of each message
    const seen = new Set();
    out.errors = [...st.errors, ...b.ev0].filter(e => { const k = e.msg.split('\n')[0].replace(/^Uncaught /, ''); if (seen.has(k)) return false; seen.add(k); return true; });
    out.lost = st.lost;
    out.bad = out.errors.length > 0 || out.lost > 0 || out.steps.some(s => !s.ok && !s.skip) || (out.centre?.overlaps ?? 0) > 0 || (out.dom.grew ?? 0) > DOM_MAX;
  } finally { await b.close(); }
  return out;
}

const results = [];
let code = 0, server = null, browser = null;
try {
  server = await startServer({ env: NIGHT ? { SHIFT_SECS: String(SHIFT) } : {} }); base = server.base;
  browser = await startBrowser({ headful: flag('--headful'), exe: opt('--browser') });
  const port = browser.port, serverErr = server.errs;
  log(`server ${base}; CPU ${THROTTLE}x, Xbox UA, 1920x1080; tiers ${TIERS.join(',')}; shift ${NIGHT ? SHIFT + ' s' : 'default (no night)'}; ${PRESETS.length} presets`);
  try { const w = await openPage(port, 'muni3', 'low'); await w.waitFor('document.hidden', 12, 500); await w.close(); } catch (e) { log('warm-up page failed', e.message); }
  for (const preset of PRESETS) for (const tier of TIERS) {
    try {
      const e0 = serverErr.length;
      const r = await run(port, preset, tier); results.push(r);
      r.server = serverErr.slice(e0); if (r.server.length) r.bad = true;
      for (const l of r.server.slice(0, 6)) console.log(`    SERVER ${l}`);
      log(`${preset}/${tier}: ${r.bad ? 'BAD' : 'ok'}  steps ${r.steps.map(s => s.name + (s.skip ? '-' : s.ok ? '+' : '!')).join(' ')}  p50 ${r.frames?.p50} p95 ${r.frames?.p95} worst ${r.frames?.worst}  dom +${r.dom?.grew} nodes +${r.dom?.listeners} listeners  overlaps ${r.centre?.overlaps}  errors ${r.errors.length}`);
      for (const s of r.steps) if (!s.ok && !s.skip) console.log(`    FAIL ${s.name}: ${s.why}`);
      for (const s of r.steps) if (s.ok || s.skip) console.log(`    ${s.skip ? 'skip' : 'pass'} ${s.name}: ${s.why}`);
      for (const e of r.errors.slice(0, 8)) console.log(`    ERR [${e.kind} @${e.step}] ${e.msg.split('\n').slice(0, 3).join(' | ')}`);
      for (const o of r.centre?.log ?? []) console.log(`    OVERLAP ${o.at}s ${o.up.join(' || ')}`);
      for (const n of r.notes) console.log(`    note ${n}`);
    } catch (e) { results.push({ preset, tier, bad: true, crashed: e.message }); log(`${preset}/${tier}: CRASHED ${e.message}`); }
  }
} catch (e) { log('setup failed', e.message); code = 2; }
finally {
  await browser?.kill(); server?.kill();
}
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(results, null, 2));
const bad = results.filter(r => r.bad);
log(`${results.length} runs, ${bad.length} bad: ${bad.map(r => r.preset + '/' + r.tier).join(' ') || 'none'}`);
if (code === 0 && bad.length) code = 1;
process.exit(code);
