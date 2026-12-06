// fb4-tools: first- and third-person shots of the knife, for design/shots/. fb4-knife2: either tier.
//   node scripts/knife-shot.mjs <prefix> [--tier 1|2] [--shop]
//   writes <prefix>-fp.jpg, <prefix>-swing.jpg, <prefix>-inspect.jpg (mid-inspect), <prefix>-mate.jpg. A Club crew (a v6
//   save) with knives of that tier (2, the karambit, by default), two seats; A takes the knife out, B stands in front of A
//   with theirs out. --shop instead writes <prefix>-shop.jpg: a Tiered crew with the standard knife, the shop open on
//   the Knives tile (the karambit for sale).
import { writeFileSync } from 'node:fs';
import { sleep, startServer, startBrowser, openPage, presetSave, devCrew, joinSeat, tap, walkTo, clearCards } from './cdpkit.mjs';

const args = process.argv.slice(2);
const prefix = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--tier') ?? 'design/shots/knife';
const tier = Number(args[args.indexOf('--tier') + 1]) || 2;
const server = await startServer(), browser = await startBrowser();
const shot = async (b, name, quality = 60) => { const s = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: 1920, height: 1080, scale: 0.5 } }); writeFileSync(`${prefix}-${name}.jpg`, Buffer.from(s.data, 'base64')); console.log('wrote', `${prefix}-${name}.jpg`, Math.round(s.data.length * 0.75 / 1024), 'KB'); };
const openRange = async b => { for (let i = 0; i < 12 && (await b.st()).phase !== 'shift'; i++) { const s = await b.st(); await tap(b, s.story ? 'Escape' : 'Enter'); await sleep(1200); } };
try {
  if (args.includes('--shop')) {
    const save = { ...presetSave('tiered1'), v: 6 }; save.up = { ...save.up, knife: 1 }; save.cash = Math.max(save.cash, 1e6);
    const A = await openPage(browser.port, server.base, { save, tier: 'high' });
    await openRange(A); await sleep(2500); await clearCards(A);
    await tap(A, 'Tab'); await sleep(700);
    for (let i = 0; i < 8 && !await A.ev(`!!document.querySelector('#store [data-buy="knife"]')`); i++) { await tap(A, 'KeyE'); await sleep(350); }
    await A.ev(`(() => { const e = document.querySelector('#store [data-buy="knife"]'); e?.scrollIntoView({ block: 'center' }); e?.focus(); return !!e; })()`); await sleep(400);
    console.log('tile:', (await A.ev(`document.querySelector('#store [data-buy="knife"]')?.textContent ?? ''`)).replace(/\s+/g, ' ').trim());
    await shot(A, 'shop', 55);
    console.log('page errors', (await A.ev('__sw.errors')).length);
  } else {
    const save = { ...presetSave('club4'), v: 6 }; save.up = { ...save.up, knife: tier };
    const sa = await devCrew(server.base, save, { name: 'Ana' }), sb = await joinSeat(server.base, sa.code, 'Bea');
    const A = await openPage(browser.port, server.base, { seat: sa, tier: 'high' }), B = await openPage(browser.port, server.base, { seat: sb, tier: 'high' });
    await openRange(A);
    await B.waitFor("rr.crew.phase === 'shift'", 15); await sleep(2500); await clearCards(A); await clearCards(B);
    await walkTo(A, 4, -12); await walkTo(B, 4, -14.2); await sleep(500);
    for (const b of [A, B]) if ((await b.st()).hand !== 'hands') { await tap(b, 'KeyV'); await sleep(500); }
    await A.ev('rr.me.yaw = 0, rr.me.pitch = -0.25, true'); await B.ev('rr.me.yaw = Math.PI, true');
    console.log('model tier', await A.ev('rr.knifeView.tier'), 'mate carry', await A.ev(`rr.others.get(${JSON.stringify(sb.p)})?.person.carry`));
    await sleep(2000); await A.ev('rr.knifeView.inspect(), true'); await sleep(tier >= 2 ? 380 : 700); await shot(A, 'inspect');
    await sleep(2500); await shot(A, 'fp');
    await A.ev('rr.pressAct(), rr.releaseAct(), true'); await sleep(110); await shot(A, 'swing');
    await sleep(1500); await shot(A, 'mate');
    const errs = [...await A.ev('__sw.errors'), ...await B.ev('__sw.errors')]; console.log('page errors', errs.length, errs.slice(0, 3));
  }
} finally { await browser.kill(); server.kill(); }
