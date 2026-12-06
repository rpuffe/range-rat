// fb4-tools: first- and third-person shots of the knife (the karambit), for design/shots/.
//   node scripts/knife-shot.mjs <prefix>    writes <prefix>-fp.jpg, <prefix>-swing.jpg, <prefix>-twirl.jpg (if the view has
//   inspect()), <prefix>-mate.jpg. A Club crew with knives, two seats; A takes the knife out, B stands in front of A.
import { writeFileSync } from 'node:fs';
import { sleep, startServer, startBrowser, openPage, presetSave, devCrew, joinSeat, tap, walkTo, clearCards } from './cdpkit.mjs';

const prefix = process.argv[2] ?? 'design/shots/knife';
const server = await startServer(), browser = await startBrowser();
const shot = async (b, name) => { const s = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 60, clip: { x: 0, y: 0, width: 1920, height: 1080, scale: 0.5 } }); writeFileSync(`${prefix}-${name}.jpg`, Buffer.from(s.data, 'base64')); console.log('wrote', `${prefix}-${name}.jpg`); };
try {
  const save = presetSave('club4'); save.up = { ...save.up, knife: 1 };
  const sa = await devCrew(server.base, save, { name: 'Ana' }), sb = await joinSeat(server.base, sa.code, 'Bea');
  const A = await openPage(browser.port, server.base, { seat: sa, tier: 'high' }), B = await openPage(browser.port, server.base, { seat: sb, tier: 'high' });
  for (let i = 0; i < 12 && (await A.st()).phase !== 'shift'; i++) { const s = await A.st(); await tap(A, s.story ? 'Escape' : 'Enter'); await sleep(1200); }
  await B.waitFor("rr.crew.phase === 'shift'", 15); await sleep(2500); await clearCards(A); await clearCards(B);
  await walkTo(A, 4, -12); await walkTo(B, 4, -14.2); await sleep(500);
  for (let i = 0; i < 3 && (await A.st()).hand !== 'hands'; i++) { await tap(A, 'KeyQ'); await sleep(400); }
  for (let i = 0; i < 3 && (await B.st()).hand !== 'hands'; i++) { await tap(B, 'KeyQ'); await sleep(400); }
  await A.ev('rr.me.yaw = 0, rr.me.pitch = -0.25, true'); await B.ev('rr.me.yaw = Math.PI, true');
  const hasInspect = await A.ev('typeof rr.knifeView?.inspect === "function"');
  if (hasInspect) { await sleep(2000); await A.ev('rr.knifeView.inspect(), true'); await sleep(380); await shot(A, 'twirl'); }
  await sleep(2500); await shot(A, 'fp');
  await A.ev('rr.pressAct(), rr.releaseAct(), true'); await sleep(110); await shot(A, 'swing');
  await sleep(1500); await shot(A, 'mate');
  const errs = [...await A.ev('__sw.errors'), ...await B.ev('__sw.errors')]; console.log('page errors', errs.length, errs.slice(0, 3));
} finally { await browser.kill(); server.kill(); }
