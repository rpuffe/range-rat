// Reviewer C (playtest round 11): the round 10 #1 repro against the hotfix. The crew carries Ball No. 1 home; when the
// end card is up, EVERY seat's window closes and rejoins (a reload, Wi-Fi, the Xbox app suspended). Is the end card
// back, with a reachable Ready? Does Ⓐ (pad) clock the crew in to endless day 1?
//   node scripts/bots/pt11c-endrejoin.mjs [1|2] [early]   (2 = a 2P crew, both seats reload; early = reload right away,
//   inside the end card's Ready hold, instead of 3 s after the card)
import { openSeat, devCrew, joinCrew, presetSave, log, sleep, startDay, closeTarget, AUTO_LIB } from './pt11c-lib.mjs';
const n = Number(process.argv[2] ?? 1), early = process.argv[3] === 'early', tag = `endrejoin${n}p${early ? '-early' : ''}`;
const s1 = await devCrew(presetSave('lastbucket'), 'Cass');
const seats = [s1]; if (n === 2) seats.push(await joinCrew(s1.code, 'Dot'));
let bs = [];
for (const s of seats.slice().reverse()) bs.unshift(await openSeat(s));
for (const b of bs) { await b.ev(AUTO_LIB); await b.ev('__auto.start()'); }
await bs[0].ev("try { localStorage.removeItem('rangerat.hints.v1') } catch {}; true");
await startDay(bs[0]); for (const b of bs.slice(1)) await b.ev('rr.startShift(), true').catch(() => {});
const card = await bs[0].waitFor("!!document.getElementById('endcard') && getComputedStyle(document.getElementById('endcard')).visibility !== 'hidden'", 420, 300);
const t0 = Date.now();
log('end card up:', !!card, JSON.stringify(await bs[0].ev('__c.where()')));
await sleep(early ? 500 : 3000);
await bs[0].shot(`${tag}-before`);
for (const b of bs) await closeTarget(b.id);
await sleep(5000);
bs = [];
for (const s of seats.slice().reverse()) bs.unshift(await openSeat(s));
await sleep(3000);
const st = b => b.ev(`JSON.stringify({ w: __c.where(), endcard: !!document.getElementById('endcard'), vis: document.getElementById('endcard') ? getComputedStyle(document.getElementById('endcard')).visibility : null, btn: !!document.getElementById('clock-in'), focus: document.activeElement?.id, report: !document.getElementById('report').classList.contains('hidden'), up: __c.up() })`);
for (const b of bs) log(`seat ${bs.indexOf(b) + 1} after rejoin (${((Date.now() - t0) / 1000).toFixed(0)} s after the card):`, await st(b));
await bs[0].shot(`${tag}-after`);
// Ⓐ on every seat, then poll: does the crew clock in? (the Ready hold may still be running: press again every 5 s)
let started = null;
for (let i = 0; i < 24 && !started; i++) {
  for (const b of bs) { await b.ev("__pad.press('A', 200)").catch(() => {}); await sleep(300); }
  await sleep(4500);
  const w = JSON.parse(await bs[0].ev('JSON.stringify(__c.where())'));
  if (i % 3 === 0) log(`poll ${i}:`, JSON.stringify(w), 'card', await bs[0].ev("!!document.getElementById('endcard')"));
  if (w.phase === 'shift') started = w;
}
log('RESULT', started ? `clocked in: ${JSON.stringify(started)}` : 'NEVER CLOCKED IN', `${((Date.now() - t0) / 1000).toFixed(0)} s after the card`);
if (started) { await sleep(6000); await bs[0].shot(`${tag}-endless1`); log('centre', JSON.stringify(await bs[0].ev('({ up: __c.up(), overlaps: __centre.overlaps, multi: __cLog.multi.slice(-4) })'))); }
for (const b of bs) await closeTarget(b.id);
process.exit(0);
