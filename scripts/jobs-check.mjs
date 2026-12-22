// Shift jobs: pictures and checks on the real game (scripts/cdpkit.mjs). It boots the dev server with a short shift,
// plays a little (banks balls the way a Rat does, swings from a crew bay), and looks at three places.
//   node scripts/jobs-check.mjs --shots <dir>     the HUD list mid-shift, the pause card with the jobs panel, the end-of-shift card
//   --secs 80      the shift's length (the check waits for the bell)      --day 2   the crew's first day (how many jobs are dealt)
//   --gary [--clean] --day 5 --secs 300      wait for Gary's verdict instead: his cash line in the centre, the feed and the report
//   --size 1920x1080 | 1280x720    the page size (run both: the list must clear the other HUD pieces at each)
// Run it through a path with no dot-folder in it (the dev server refuses those): see APP.md, "Range Rat² (the mouse hole)".
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, sleep, tap, clearCards } from './cdpkit.mjs';
import { SIM, BAYS, FIXTURES, WASH } from '../web/js/sim.js';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const SHOTS = opt('--shots'), SECS = Number(opt('--secs', '150')), DAY = Number(opt('--day', '2'));
const [W, H] = opt('--size', '1920x1080').split('x').map(Number);

const srv = await startServer({ env: { SHIFT_SECS: String(SECS) } }), br = await startBrowser();
const out = { size: [W, H], errors: [], checks: {} };
const ok = (name, v, note = '') => { out.checks[name] = !!v; if (!v) out.errors.push(`${name} ${note}`.trim()); };
try {
  const save = presetSave('muni3');
  save.day = DAY; save.cash = 300; save.venue = 0; save.venueDay = DAY; save.mods = {};
  if (args.includes('--gary')) save.garyDay = DAY;   // Gary visits today
  if (args.includes('--clean')) { save.fixtures = Object.fromEntries(FIXTURES.map(f => [f.id, 0])); if (save.up) save.up.cart = 0; }   // clean mats and no cart to inspect; the sign and the stand are hosed below
  const b = await openPage(br.port, srv.base, { save, tier: 'auto', xbox: true, name: 'Robert' });
  await b.page.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  for (let i = 0; i < 30; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) break; }
  await clearCards(b);
  const shot = async name => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const s = await b.page.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, `${W}-${name}.png`), Buffer.from(s.data, 'base64')); };
  const jobs = () => b.ev('JSON.stringify(rr.crew.mods?.jobs ?? null)').then(JSON.parse);
  const me = () => b.ev('JSON.stringify((() => { const p = rr.crew.players.find(q => q.id === rr.me.id); return { x: p.x, z: p.z, pocket: p.pocket }; })())').then(JSON.parse);
  const serverAt = (x, z) => b.waitFor(`(() => { const p = rr.crew.players.find(q => q.id === rr.me.id); return !!p && Math.hypot(p.x - ${x}, p.z - ${z}) < 1; })()`, 20, 150);
  const goto = async (x, z) => { await b.ev(`(() => { rr.me.x = ${x}; rr.me.z = ${z}; })()`); await serverAt(x, z); };

  // --gary: wait for Gary's verdict and look for his cash line in the centre of the screen and in the feed.
  if (args.includes('--gary')) {
    const seen = { centre: null, feed: null };
    if (args.includes('--clean')) {   // the morning muddies the sign and the stand whatever the save says: hose them, as a Rat would
      await goto(WASH.STATION.x, WASH.STATION.z + 1);
      await b.ev("rr.link.act({ t: 'hand', to: 'washer' }), true"); await sleep(400);
      for (const fx of FIXTURES.filter(f => f.id === 'sign' || f.id === 'stand')) {
        await b.ev(`(() => { rr.me.x = ${fx.x + 1.5}; rr.me.z = ${fx.z + 1.5}; })()`); await sleep(2500);
        for (let i = 0; i < 40; i++) { await b.ev(`rr.link.act({ t: 'wash', secs: 0.25, target: '${fx.id}' }), true`); await sleep(120); }
      }
      out.mud = await b.ev('JSON.stringify({ sign: rr.crew.fixtures.sign, stand: rr.crew.fixtures.stand })').then(JSON.parse);
      ok('the script hosed the sign and the stand clean', out.mud.sign < 0.1 && out.mud.stand < 0.1, JSON.stringify(out.mud));
    }
    const RE = /(Gary pays \+\$[\d,]+|Gary fines you \$[\d,]+|No bonus, no fine|Nothing left to fine|No cash this time)/;
    const t1 = Date.now();
    while (Date.now() - t1 < (SECS + 20) * 1000 && !(seen.centre && seen.feed)) {
      const txt = await b.ev("JSON.stringify({ c: [...document.querySelectorAll('#toast, #say, .say, #centre')].map(e => e.innerText).join(' | '), f: document.getElementById('feed')?.innerText ?? '', all: document.body.innerText })").then(JSON.parse);
      if (!seen.feed && RE.test(txt.f)) seen.feed = txt.f.match(RE)[0];
      const rest = txt.all.replace(txt.f, '');
      if (!seen.centre && RE.test(rest)) { seen.centre = rest.match(RE)[0]; await shot('04-gary-cash'); }
      await sleep(200);
    }
    out.gary = { ...seen, wire: await b.ev('JSON.stringify(rr.crew.mods?.garypay ?? null)').then(JSON.parse), verdict: await b.ev("JSON.stringify(rr.crew.gary ? { phase: rr.crew.gary.phase, checks: rr.crew.gary.checks } : null)").then(JSON.parse) };
    ok("Gary's cash line shows in the centre of the screen", !!seen.centre, JSON.stringify(out.gary));
    ok("Gary's cash line shows in the feed", !!seen.feed, JSON.stringify(out.gary));
    ok('the bell comes', await b.waitFor("rr.crew.phase === 'report'", SECS + 30), 'no report');
    await b.waitFor("document.getElementById('report') && !document.getElementById('report').classList.contains('hidden')", 40);
    for (let i = 0; i < 12 && (await b.st()).beats; i++) { await tap(b, 'Escape'); await sleep(500); }
    await sleep(1200);
    out.report = await b.ev("document.getElementById('report')?.innerText ?? ''");
    ok("the report repeats Gary's cash line", RE.test(out.report), out.report);
    await shot('05-gary-report');
    throw { done: true };
  }

  out.dealt = (await jobs())?.r.map(r => r[0]);
  ok('the jobs are on the wire in a shift', out.dealt?.length >= 3, JSON.stringify(out.dealt));
  const hudText = () => b.ev("document.getElementById('jobs')?.innerText ?? ''");
  out.hudAtStart = await hudText();
  ok('the HUD list shows both headings', /REQUIRED/.test(out.hudAtStart) && /OPTIONAL · PAYS CASH/.test(out.hudAtStart), out.hudAtStart);
  ok('an open optional row shows what it pays', /\+\$\d/.test(out.hudAtStart), out.hudAtStart);

  // Bank balls the way a Rat does: stand by a resting ball, pick it up, carry it to the return, deposit.
  const t0 = Date.now();
  while (Date.now() - t0 < 90000) {
    const w = await jobs(), bank = w.r.find(r => r[0] === 'bank');
    if (bank[3]) break;
    const ball = await b.ev("(() => { let best = null; for (const [id, q] of rr.balls) if (q.rest && !q.sunk && !q.drifting && q.y < 0.4 && !q.hands && q.z > -90) { const d = Math.hypot(q.x - rr.me.x, q.z - rr.me.z); if (!best || d < best.d) best = { id, x: q.x, z: q.z, d }; } return best; })()");
    if (!ball) { await sleep(500); continue; }
    await goto(ball.x + 0.4, ball.z);
    const near = await b.ev(`[...rr.balls].filter(([, q]) => q.rest && !q.sunk && !q.drifting && q.y < 0.4 && !q.hands && Math.hypot(q.x - rr.me.x, q.z - rr.me.z) < 1.8).map(([id]) => id).slice(0, 8)`);
    for (const id of near) { await b.ev(`rr.link.act({ t: 'pickup', ball: ${id} }), true`); await sleep(60); }
    await sleep(100);
    if ((await me()).pocket >= 16) { await goto(SIM.STAND.x, SIM.STAND.z); await b.ev("rr.link.act({ t: 'deposit' }), true"); await sleep(300); }
  }
  { const m = await me(); if (m.pocket > 0) { await goto(SIM.STAND.x, SIM.STAND.z); await b.ev("rr.link.act({ t: 'deposit' }), true"); await sleep(400); } }
  // A crew bay swing is an optional job on some mornings.
  const bay = BAYS[0];
  await goto(bay.x, bay.z);
  for (let i = 0; i < 4; i++) { await b.ev("rr.link.act({ t: 'swing', yaw: 3.14, pitch: 0.3, power: 0.6 }), true"); await sleep(1300); }
  await goto(SIM.STAND.x - 4, SIM.STAND.z + 3);
  await sleep(600);

  const w = await jobs();
  out.rowsMid = w.r;
  ok('the bank job finished (a required row done)', w.r.find(r => r[0] === 'bank')?.[3] === 1, JSON.stringify(w.r));
  const hud = await hudText();
  out.hudMid = hud;
  ok('a done row leaves the list (the pause card keeps it)', !/✓|Bank 30/.test(hud), hud);
  // What the HUD list overlaps: nothing, at this size.
  const boxes = await b.ev(`(() => { const r = id => { const e = document.getElementById(id); if (!e) return null; const q = e.getBoundingClientRect(); return q.width && q.height ? { x0: q.left, y0: q.top, x1: q.right, y1: q.bottom } : null; };
    const names = ['todo', 'value', 'crewline', 'prompt', 'crosshair', 'feed', 'swinghud', 'storehint', 'stamina', 'air', 'clockout', 'net']; const o = {}; for (const n of ['jobs', ...names]) o[n] = r(n); return o; })()`);
  out.boxes = boxes;
  const hit = (a, c) => a && c && a.x0 < c.x1 && a.x1 > c.x0 && a.y0 < c.y1 && a.y1 > c.y0;
  for (const [n, q] of Object.entries(boxes)) if (n !== 'jobs') ok(`the list does not cover #${n}`, !hit(boxes.jobs, q), JSON.stringify([boxes.jobs, q]));
  ok('the list is on the screen', boxes.jobs && boxes.jobs.x0 >= 0 && boxes.jobs.y1 <= H && boxes.jobs.x1 <= W, JSON.stringify(boxes.jobs));
  out.fontPx = await b.ev("getComputedStyle(document.querySelector('#jobs .job')).fontSize + ' vs todo ' + getComputedStyle(document.getElementById('todo')).fontSize");
  out.toast = await b.ev("document.getElementById('toast')?.textContent ?? ''");
  await shot('01-hud');

  // The pause card.
  await tap(b, 'Escape'); await sleep(900);
  const pause = await b.ev(`(() => { const el = document.querySelector('#pause .pause-jobs'); return el ? { text: el.innerText, focusable: el.querySelectorAll('button, a, input, select, [tabindex]').length, hidden: document.getElementById('pause').classList.contains('hidden') } : null; })()`);
  out.pause = pause;
  ok('the pause card has the jobs panel', pause && !pause.hidden && /Today.s jobs/.test(pause.text), JSON.stringify(pause));
  ok('the panel adds no focusable controls', pause?.focusable === 0);
  ok('the goal card is still there', await b.ev("!!document.querySelector('#pause .pause-goals')"));
  await shot('02-pause');
  await tap(b, 'Escape'); await sleep(500);

  // The bell, and the card after it.
  ok('the bell comes', await b.waitFor("rr.crew.phase === 'report'", SECS + 30), 'no report');
  await b.waitFor("document.getElementById('report') && !document.getElementById('report').classList.contains('hidden')", 40);
  for (let i = 0; i < 12 && (await b.st()).beats; i++) { await tap(b, 'Escape'); await sleep(500); }   // the day's beats sit over the card
  await sleep(1200);
  out.report = await b.ev("document.getElementById('report')?.innerText ?? ''");
  out.endWire = (await jobs())?.end ?? null;
  ok('the report names the required jobs', /Required jobs: \d of \d done/.test(out.report), out.report);
  ok('the report names the optional jobs', /Optional jobs: \d of \d done/.test(out.report) || !/Optional/.test(JSON.stringify((await jobs())?.r)), out.report);
  out.reportFit = await b.ev(`(() => { const r = document.getElementById('report').getBoundingClientRect(), s = document.getElementById('report').scrollHeight, h = innerHeight; const rows = [...document.querySelectorAll('#report .note')].map(n => { const q = n.getBoundingClientRect(); return [n.textContent.slice(0, 40), Math.round(q.bottom)]; }); return { scrollHeight: s, innerHeight: h, rows }; })()`);
  ok('the report does not overflow the screen', out.reportFit.scrollHeight <= out.reportFit.innerHeight + 2, JSON.stringify(out.reportFit));
  await shot('03-report');
  const bad = b.ev0.filter(e => !/WebSocket|favicon|net::/.test(e.msg));
  if (bad.length) out.errors.push(...bad.map(e => `page: ${e.msg}`));
  const serverErrs = srv.errs.filter(e => !/ExperimentalWarning|trace-warnings/.test(e));
  if (serverErrs.length) out.errors.push(...serverErrs.slice(0, 5).map(e => `server: ${e}`));
} catch (e) { if (!e?.done) out.errors.push(String(e?.stack ?? e)); }
finally { br.kill(); srv.kill(); }
console.log(JSON.stringify(out, null, 1));
process.exit(out.errors.length ? 1 : 0);
