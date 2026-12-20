// The drinking game: three seats on the real game, headless (scripts/cdpkit.mjs).
//   node scripts/drinks-check.mjs [--shots design/shots/drinks] [--preset club4]
// It turns the mode on in the lobby (the rules card must open on every seat), opens the range, knocks a Rat down through
// the dev route (a take), serves a perfect order (a give: the picker, a step with the key, the hand-over), sits one Rat
// out, and waits for the bell to read the tally. Prints what it saw as JSON; `failed` lists what did not hold.
// Run it through a path with no dot-folder in it (the dev server refuses those): see APP.md, "Range Rat²".
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, joinSeat, http, sleep, tap, clearCards } from './cdpkit.mjs';
import { FRIES } from '../web/js/sim.js';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const SHOTS = opt('--shots'), SHIFT = 110;
const srv = await startServer({ env: { SHIFT_SECS: String(SHIFT) } }), br = await startBrowser();
const out = { errors: [], failed: [] };
const must = (name, ok) => { out[name] = ok; if (!ok) out.failed.push(name); };
const shot = async (b, name) => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const s = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(SHOTS, `${name}.jpg`), Buffer.from(s.data, 'base64')); };
const bar = b => b.ev("(() => { const el = document.getElementById('drinkbar'); return el.classList.contains('show') ? el.innerText.replace(/\\s+/g, ' ').trim() : ''; })()");
const mod = b => b.ev('rr.crew.mods?.drinks ?? null');
const cardUp = b => b.ev("!document.getElementById('drinks').classList.contains('hidden')");
const key = (b, code, type) => b.ev(`window.dispatchEvent(new KeyboardEvent(${JSON.stringify(type)}, { code: ${JSON.stringify(code)}, key: ']', bubbles: true })), true`);

try {
  const save = presetSave(opt('--preset', 'club4'));
  const a = await openPage(br.port, srv.base, { save, xbox: false, name: 'Robert' });
  const code = a.seat.code;
  const b = await openPage(br.port, srv.base, { seat: await joinSeat(srv.base, code, 'Sam'), xbox: true, name: 'Sam' });
  const c = await openPage(br.port, srv.base, { seat: await joinSeat(srv.base, code, 'Alex'), xbox: false, name: 'Alex' });
  await a.waitFor('rr.crew.players.filter(p => p.online).length === 3', 20);

  // 1. The lobby: off by default, one checkbox, and the rules open once when it goes on.
  must('offByDefault', (await mod(a)) === null && await a.ev("!document.querySelector('#lobby .dcheck').classList.contains('on')"));
  must('pauseButtonHiddenWhileOff', await a.ev("document.querySelector('#pause .row button:nth-last-child(2)').classList.contains('hidden')"));
  await shot(a, '01-lobby-off');
  await a.ev("document.querySelector('#lobby .dcheck').click(), true");
  must('cardOpensForWhoFlippedIt', !!await a.waitFor("!document.getElementById('drinks').classList.contains('hidden')", 5));
  must('cardOpensForTheOthers', !!await b.waitFor("!document.getElementById('drinks').classList.contains('hidden')", 5));
  must('focusOnBack', await a.ev("document.activeElement?.hasAttribute('data-back')"));
  await sleep(400); await shot(a, '02-rules-card'); await shot(b, '02b-rules-card-xbox');
  for (const p of [a, b, c]) { await p.ev("document.querySelector('#drinks [data-back]')?.click(), true"); }
  must('cardCloses', !(await cardUp(a)));
  must('checkboxOn', await b.ev("document.querySelector('#lobby .dcheck').classList.contains('on')"));
  await sleep(300); await shot(a, '03-lobby-on');

  // 2. Open the range.
  for (let i = 0; i < 30; i++) { for (const p of [a, b, c]) await p.ev('rr.startShift(), true'); if (await a.waitFor("rr.crew.phase === 'shift'", 2)) break; }
  const t0 = Date.now();
  for (const p of [a, b, c]) await clearCards(p);

  // 3. A give: Sam serves a perfect order, then steps the picker with the key and the pad's stand-in.
  await b.waitFor('(rr.me.down ?? 0) <= 0', 15);
  await b.ev(`rr.me.x = ${FRIES.SHED.x}, rr.me.z = ${FRIES.SHED.z}, true`);
  await b.waitFor(`(() => { const p = rr.crew.players.find(q => q.id === rr.me.id); return !!p && Math.hypot(p.x - ${FRIES.SHED.x}, p.z - ${FRIES.SHED.z}) < 1; })()`, 30, 200);
  await b.ev("rr.link.act({ t: 'serve', item: 'fries', quality: 'perfect' }), true");
  must('pickerShows', /GIVE A SIP/.test(await b.waitFor("document.getElementById('drinkbar').innerText.includes('GIVE') && document.getElementById('drinkbar').innerText", 6) ?? ''));
  const first = (await mod(b))?.g?.[0]?.to;
  await sleep(250); await shot(b, '06-give-picker');
  out.otherSees = await bar(a);
  await key(b, 'BracketRight', 'keydown'); await sleep(120); await key(b, 'BracketRight', 'keyup');
  const second = await b.waitFor(`(() => { const g = rr.crew.mods?.drinks?.g?.[0]; return g && g.to !== ${JSON.stringify(first)} ? g.to : null; })()`, 4);
  must('pickerMoves', !!second);
  await sleep(250); await shot(b, '07-give-picker-moved');
  // Two presses 110 ms apart: the strip and the server must end on the same name (a dropped press gave the wrong Rat the sip).
  for (let i = 0; i < 2; i++) { await key(b, 'BracketRight', 'keydown'); await sleep(40); await key(b, 'BracketRight', 'keyup'); await sleep(70); }
  await sleep(700);
  const final = await b.ev(`(() => { const g = rr.crew.mods?.drinks?.g?.[0]; const on = document.querySelector('#drinkbar .chip.on')?.textContent; return g ? { to: g.to, shown: on, name: rr.crew.players.find(p => p.id === g.to)?.name } : null; })()`);
  out.quick = final;
  must('quickPressesAgree', !!final && final.shown === final.name);
  const who = [a, c].find(p => p.seat.p === final?.to) ?? a;
  must('givenBannerOnTheirScreen', /TAKE A SIP/.test(await who.waitFor("document.getElementById('drinkbar').innerText.includes('TAKE A SIP') && document.getElementById('drinkbar').innerText", 12) ?? ''));
  out.given = await bar(who); out.giver = await bar(b);
  await sleep(300); await shot(who, '08-given-a-sip'); await shot(b, '09-giver-sees');

  // 4. A take: a golf ball finds Sam (who has not been given one: nobody is asked twice inside the gap).
  await sleep(5500);   // the giver's own banner clears first
  await http('POST', srv.base + '/api/dev/dizzy', { code, name: 'Sam' });
  must('takeBannerMine', /TAKE A SIP/.test(await b.waitFor("document.getElementById('drinkbar').innerText.includes('TAKE') && document.getElementById('drinkbar').innerText", 8) ?? ''));
  out.takeMine = await bar(b); out.takeTheirs = await bar(a);
  must('takeBannerNamesThem', /Sam takes a sip/.test(out.takeTheirs));
  await sleep(300); await shot(b, '04-take-a-sip'); await shot(a, '05-take-seen-by-a-mate');
  await http('POST', srv.base + '/api/dev/dizzy', { code, name: 'Sam' });
  await sleep(6000);
  must('cappedInsideTheGap', (await bar(b)) === '');

  // 5. Alex sits out, from the card.
  await c.ev("document.querySelector('#pause .row button:nth-last-child(2)').click(), true"); await sleep(300);
  await c.ev("document.querySelector('#drinks [data-out]').click(), true");
  must('sitOutSeen', !!await a.waitFor(`(rr.crew.mods?.drinks?.out ?? []).length === 1`, 5));
  await sleep(300); await shot(c, '10-sitting-out');
  await c.ev("document.querySelector('#drinks [data-out]').click(), true");
  await a.waitFor(`!(rr.crew.mods?.drinks?.out ?? []).length`, 5);
  await c.ev("document.querySelector('#drinks [data-back]').click(), true"); await sleep(200); await tap(c, 'Escape');

  // 6. The pause menu and Settings carry the switch.
  await tap(a, 'Escape'); await sleep(400); await shot(a, '11-pause-menu');
  await a.ev("document.getElementById('settings-open').click(), true"); await sleep(300);
  must('settingsRows', await a.ev("document.querySelectorAll('#settings [data-extra]').length === 2"));
  await a.ev("document.querySelector('#settings [data-extra=drinks]').scrollIntoView(), true"); await shot(a, '12-settings');
  await a.ev("document.getElementById('settings-back').click(), true"); await tap(a, 'Escape');

  // 7. The bell: the tally on the report.
  const left = SHIFT * 1000 - (Date.now() - t0);
  if (left > 0) await sleep(left);
  await a.waitFor("rr.crew.phase === 'report'", 60);
  for (let i = 0; i < 60; i++) { const t = await a.st(); if (t.report && !t.beats && !t.story) break; if (t.beats || t.story) await tap(a, 'Escape'); await sleep(700); }
  out.tally = await a.ev("document.querySelector('.drinks-tally')?.innerText ?? ''");
  must('tallyShown', /Sips today/.test(out.tally) && await a.ev("!document.querySelector('.drinks-tally').classList.contains('hidden')"));
  await a.ev("document.querySelector('.drinks-tally').scrollIntoView({ block: 'center' }), true"); await sleep(300); await shot(a, '13-report-tally');

  // 8. Off again: every trace goes.
  await a.ev("import('/js/settings.js').then(() => true)");
  await a.ev("rr.link.act({ t: 'drinks', k: 'on', v: false }), true");
  must('offClearsSnapshot', !!await a.waitFor('!rr.crew.mods?.drinks', 5));
  must('offHidesTally', await a.ev("document.querySelector('.drinks-tally').classList.contains('hidden')"));
  for (const [n, p] of [['a', a], ['b', b], ['c', c]]) for (const e of p.ev0) if (!/kitchen\.js/.test(e.msg)) out.errors.push({ seat: n, ...e });   // this script serves without opening the kitchen overlay, which the overlay's payoff float does not expect
  must('noPageErrors', out.errors.length === 0);
} catch (e) { out.failed.push('threw: ' + (e?.stack ?? e)); }
finally { out.server = srv.errs.slice(0, 10); srv.kill(); await br.kill?.(); }
console.log(JSON.stringify(out, null, 2));
process.exit(out.failed.length ? 1 : 0);
