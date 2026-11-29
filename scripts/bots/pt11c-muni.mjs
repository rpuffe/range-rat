// Reviewer C (playtest round 11): a NEW 2P crew from scratch (Muni day 1), hints cleared, two windows (seat 2 on
// 127.0.0.1 so it has its own renderer). Pad Ⓐ readies the lobby; both seats run the in-page picker. Watch day 1 and
// day 2 (loop 11's mini rush: "A gold ball! Beat Site 13's cart!" at T-2:30), with the centre timeline.
import { BASE, http, openSeat, joinCrew, log, sleep, startDay, AUTO_LIB } from './pt11c-lib.mjs';
const r = await http('POST', BASE + '/api/crew', { name: 'Cass' });
const s1 = { code: r.json.code, p: r.json.p, k: r.json.k };
const s2 = await joinCrew(s1.code, 'Dot');
log('crew', s1.code);
const b2 = await openSeat(s2, { base: BASE.replace('localhost', '127.0.0.1') });
const b1 = await openSeat(s1);
for (const b of [b1, b2]) await b.ev("try { localStorage.removeItem('rangerat.hints.v1') } catch {}; true");
await b1.page.send('Page.bringToFront');
log('fps (lobby)', (await b1.ev('__c.fps(2000)', 10000)).toFixed(1));
log('lobby', JSON.stringify(await b1.ev('__c.where()')), JSON.stringify(await b1.ev('__c.up()')));
for (const b of [b1, b2]) { await b.ev(AUTO_LIB); await b.ev('__auto.start()'); }
for (let day = 1; day <= 2; day++) {
  await b1.ev("__pad.press('A', 150)"); await sleep(800); await b2.ev("__pad.press('A', 150)"); await sleep(4000);
  if ((await b1.ev('rr.crew.phase')) !== 'shift') { log(`day ${day}: pad A did not start the day (phase ${await b1.ev('rr.crew.phase')}); startShift`); await startDay(b1); await b2.ev('rr.startShift(), true').catch(() => {}); }
  else log(`day ${day}: pad A on both seats started the shift`);
  await b1.page.send('Page.bringToFront');
  const t0 = Date.now(); let last = '', shot = false;
  while (Date.now() - t0 < 520000) {
    const w = await b1.ev('__c.where()').catch(() => null); const u = await b1.ev('__c.up()').catch(() => []);
    const line = u.map(x => x.id + ': ' + x.text.slice(0, 80)).join(' || ');
    if (line !== last) { console.log(`d${w?.day} T${w?.t} $${w?.cash} | ${line}`); last = line; }
    if (!shot && /gold ball/i.test(line)) { shot = true; await b1.shot('muni2-minirush'); }
    if (w?.phase === 'report') break;
    await sleep(800);
  }
  if (day === 1) { log('frames', JSON.stringify(await b1.ev('__c.frames(3000)', 15000))); }
  await sleep(2500);
  await b1.shot(`muni${day}-report`);
  log('report', await b1.ev("document.getElementById('report')?.innerText.replace(/\\s+/g, ' ').slice(0, 600)"));
}
log('centre seat 1', JSON.stringify(await b1.ev('({ overlaps: __centre.overlaps, log: __centre.log.slice(0, 10), long: __cLog.long, multi: __cLog.multi.slice(0, 10) })')));
log('centre seat 2', JSON.stringify(await b2.ev('({ overlaps: __centre.overlaps, log: __centre.log.slice(0, 10) })')));
console.log(JSON.stringify({ s1, s2, t1: b1.id, t2: b2.id }));
process.exit(0);
