// Fairway Futures: two seats on the real game, headless (scripts/cdpkit.mjs).
//   node scripts/market-check.mjs [--shots design/shots/market] [--preset stadium1]
// In the lobby both Rats open the board and pile in on "Two or more burnt orders?" (an insider market). The range
// opens, the rest of the listings join, one Rat buys an honest side, and then the crew throws the fries market on
// purpose: two burnt orders. The ticker must say so, and the bell must pay it into the bank and draw the settlement.
// Pictures of the board, the ticker and the settlement are taken at 1920x1080 and 1280x720.
// Prints what it saw as JSON; `failed` lists what did not hold.
// Run it through a path with no dot-folder in it (the dev server refuses those): see APP.md, "Range Rat²".
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, joinSeat, sleep, tap, clearCards } from './cdpkit.mjs';
import { FRIES } from '../web/js/sim.js';
import { MKT, BY_ID } from '../web/js/market/rules.js';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const SHOTS = opt('--shots'), SHIFT = 150;
const srv = await startServer({ env: { SHIFT_SECS: String(SHIFT) } }), br = await startBrowser();
const out = { errors: [], failed: [] };
const must = (name, ok) => { out[name] = ok; if (!ok) out.failed.push(name); };
const size = (b, w, h) => b.page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
const snap = async (b, name) => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const s = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(SHOTS, `${name}.jpg`), Buffer.from(s.data, 'base64')); };
// One picture at each size: the TV's 1080 rows, then 720.
const shot = async (b, name) => { await snap(b, `${name}-1080`); await size(b, 1280, 720); await sleep(500); await snap(b, `${name}-720`); await size(b, 1920, 1080); await sleep(300); };
const mod = b => b.ev('rr.crew.mods?.market ?? null');
const book = async (b, id) => (await mod(b))?.m?.find(m => m.id === id) ?? null;
const boardUp = b => b.ev("!document.getElementById('market').classList.contains('hidden')");
const click = (b, sel) => b.ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el || el.disabled) return false; el.click(); return true; })()`);
const buy = async (b, id, side) => { const k = side === 'y' ? 'fy' : 'fn', was = (await book(b, id))?.[k] ?? 0; const ok = await click(b, `#market [data-id="${id}"][data-side="${side}"]`); return ok && !!await b.waitFor(`(rr.crew.mods?.market?.m?.find(m => m.id === ${JSON.stringify(id)})?.${k} ?? 0) > ${was}`, 4, 100); };

try {
  const save = presetSave(opt('--preset', 'stadium1'));
  const a = await openPage(br.port, srv.base, { save, xbox: false, name: 'Robert' });
  const code = a.seat.code;
  const b = await openPage(br.port, srv.base, { seat: await joinSeat(srv.base, code, 'Sam'), xbox: true, name: 'Sam' });
  await a.waitFor('rr.crew.players.filter(p => p.online).length === 2', 20);

  // 1. Pre-market, in the lobby: the board lists what does not wait on the morning.
  await a.waitFor('!!rr.crew.mods?.market', 10);
  const pre = await mod(a), bank0 = await a.ev('rr.crew.cash');
  out.lot = pre?.lot; out.preMarket = pre?.m?.map(m => m.id);
  must('preMarketLists', JSON.stringify(out.preMarket) === JSON.stringify(['dragon', 'fhi', 'target', 'fries']) && pre.o === 1);
  must('lobbyButtonShows', await a.ev("(() => { const b = [...document.querySelectorAll('#lobby button')].find(x => x.textContent === 'Fairway Futures'); return !!b && !b.classList.contains('hidden'); })()"));
  await a.ev("[...document.querySelectorAll('#lobby button')].find(x => x.textContent === 'Fairway Futures').click(), true");
  must('boardOpens', await boardUp(a));
  must('focusOnAMarket', await a.ev("!!document.activeElement?.dataset?.id"));
  await sleep(400); await shot(a, '01-board-premarket');

  // 2. Both Rats pile in on the fries (the plan is to burn two orders). The price climbs with each lot.
  const p0 = (await book(a, 'fries')).y;
  await b.ev("[...document.querySelectorAll('#lobby button')].find(x => x.textContent === 'Fairway Futures').click(), true");
  let lots = 0;
  for (let i = 0; i < BY_ID.fries.lots; i++) { if (await buy(i % 2 ? b : a, 'fries', 'y')) lots++; await sleep(200); }
  const f1 = await book(a, 'fries');
  must('cornersTheFries', lots === BY_ID.fries.lots && f1.fy === BY_ID.fries.lots);
  must('priceClimbs', f1.y > p0);
  out.friesPrice = [p0, f1.y];
  must('limitShutsTheButton', await a.waitFor("document.querySelector('#market [data-id=\"fries\"][data-side=\"y\"]').disabled", 4));
  must('bankPaysTheStakes', Math.abs((await a.ev('rr.crew.cash')) - (bank0 - lots * pre.lot)) < 0.01);
  await sleep(300); await shot(b, '02-board-fries-cornered-xbox');
  for (const p of [a, b]) await click(p, '#market [data-back]');
  must('boardCloses', !(await boardUp(a)));

  // 3. Open the range: the morning's listings join, and the board is on the pause card.
  for (let i = 0; i < 30; i++) { for (const p of [a, b]) await p.ev('rr.startShift(), true'); if (await a.waitFor("rr.crew.phase === 'shift'", 2)) break; }
  const t0 = Date.now();
  await clearCards(a); await clearCards(b);
  const day = await mod(a);
  out.listed = day.m.map(m => m.id); out.tradingOpen = day.o;
  must('morningListingsJoin', out.listed.includes('double') && out.listed.length > out.preMarket.length && day.m.find(m => m.id === 'fries').fy === BY_ID.fries.lots);
  for (let i = 0; i < 8 && !(await a.st()).paused; i++) { await tap(a, 'Escape'); await sleep(500); }   // the first press may only skip the morning's flyover
  must('pauseCardUp', (await a.st()).paused);
  must('pauseButtonShows', await a.ev("(() => { const b = [...document.querySelectorAll('#pause button')].find(x => x.textContent === 'Fairway Futures'); if (!b || b.classList.contains('hidden')) return false; b.click(); return true; })()"));
  must('boardOpensFromPause', await boardUp(a));
  if (day.o && (await mod(a)).o) { out.boughtHonest = await buy(a, 'dragon', 'y'); must('honestBuyInShift', out.boughtHonest); }
  await sleep(300); await shot(a, '03-board-shift');
  await click(a, '#market [data-back]'); await sleep(200);
  out.focusAfterBack = await a.ev("document.activeElement?.textContent ?? ''");
  must('backLandsOnThePauseButton', out.focusAfterBack === 'Fairway Futures');
  await click(a, '#resume'); await sleep(300);

  // 4. The fix: Sam burns two orders on purpose. The ticker says the market resolved.
  await b.waitFor('(rr.me.down ?? 0) <= 0', 15);
  await b.ev(`rr.me.x = ${FRIES.SHED.x}, rr.me.z = ${FRIES.SHED.z}, true`);
  await b.waitFor(`(() => { const p = rr.crew.players.find(q => q.id === rr.me.id); return !!p && Math.hypot(p.x - ${FRIES.SHED.x}, p.z - ${FRIES.SHED.z}) < 1; })()`, 30, 200);
  for (let i = 0; i < MKT.BURNT; i++) { await b.ev("rr.link.act({ t: 'serve', item: 'fries', quality: 'burnt' }), true"); await sleep(FRIES.SERVE_MIN_SECS * 1000 + 400); }
  must('friesResolveYes', !!await a.waitFor("rr.crew.mods?.market?.m?.find(m => m.id === 'fries')?.r === 'yes'", 10));
  out.ticker = await a.waitFor("document.getElementById('mktick').classList.contains('show') && document.getElementById('mktick').innerText", 6);
  must('tickerSaysSo', /RESOLVED YES/.test(out.ticker ?? '') && /burnt/i.test(out.ticker ?? ''));
  must('tickerOverTheRangeNotACard', !(await a.st()).paused);
  await sleep(300); await shot(a, '04-ticker');
  const bankMid = await a.ev('rr.crew.cash');

  // 5. Trading shuts a quarter of the way in.
  await a.waitFor('rr.crew.mods?.market?.o === 0', SHIFT * MKT.CLOSE + 20);
  must('tradingShuts', (await mod(a)).o === 0);

  // 6. The bell: the bank is paid and the settlement is on the report.
  const left = SHIFT * 1000 - (Date.now() - t0);
  if (left > 0) await sleep(left);
  await a.waitFor("rr.crew.phase === 'report'", 90);
  for (let i = 0; i < 60; i++) { const t = await a.st(); if (t.report && !t.beats && !t.story) break; if (t.beats || t.story) await tap(a, 'Escape'); await sleep(700); }
  const r = (await mod(a))?.r;
  out.result = r;
  const fries = r?.rows?.find(x => x.id === 'fries');
  must('settled', !!r && fries?.res === 'yes' && fries.staked === lots * pre.lot);
  must('fixPaidOrWasAudited', !!fries && (fries.audit ? fries.paid === fries.staked - pre.lot : fries.paid > fries.staked));
  must('everyStakeAccountedFor', !!r && Math.abs(r.staked - r.rows.reduce((s, x) => s + x.staked, 0)) < 0.01 && Math.abs(r.net - (r.paid - r.staked)) < 0.01);
  out.settlement = await a.ev("document.querySelector('.mk-settle')?.innerText ?? ''");
  must('settlementShown', /SETTLEMENT/.test(out.settlement) && await a.ev("!document.querySelector('.mk-settle').classList.contains('hidden')"));
  must('bankHasIt', (await a.ev('rr.crew.cash')) >= bankMid + (r?.paid ?? 0) - 0.01);
  await a.ev("document.querySelector('.mk-settle').scrollIntoView({ block: 'center' }), true"); await sleep(300); await shot(a, '05-settlement');
  await b.ev("document.querySelector('.mk-settle').scrollIntoView({ block: 'center' }), true"); await sleep(300); await snap(b, '06-settlement-xbox-1080');

  for (const [n, p] of [['a', a], ['b', b]]) for (const e of p.ev0) if (!/kitchen\.js/.test(e.msg)) out.errors.push({ seat: n, ...e });   // this script serves without opening the kitchen overlay, which the overlay's payoff float does not expect
  must('noPageErrors', out.errors.length === 0);
} catch (e) { out.failed.push('threw: ' + (e?.stack ?? e)); }
finally { out.server = srv.errs.slice(0, 10); srv.kill(); await br.kill?.(); }
console.log(JSON.stringify(out, null, 2));
process.exit(out.failed.length ? 1 : 0);
