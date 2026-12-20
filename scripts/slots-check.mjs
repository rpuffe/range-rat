// Golf Ball Slots: headless pictures and the cost check, on the real game with two seats (scripts/cdpkit.mjs).
//   node scripts/slots-check.mjs --shots design/shots/slots     the machine, a spin, a win and the jackpot
//   --calm            Reduce Motion for the Rat who pulls
//   --graphics auto|high|low   --ua xbox|desktop   (the puller's page; default Xbox Auto)   --preset club4
// It sets the next result with the dev-only action (the server needs RR_DEV, which cdpkit sets) and pulls through the
// real Interact key. Prints one JSON report: what was charged and paid, that the second seat saw the same reels, the
// draw calls and triangles the machine adds, and that it leaves the scene when the Rat walks away.
// Run it through a path with no dot-folder in it (the dev server refuses those): see APP.md, "Range Rat²".
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, joinSeat, sleep, tap, clearCards } from './cdpkit.mjs';
import { SLOTS, PAY_BY_ID, stopsFor, spinSecs } from '../web/js/slots/rules.js';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const flag = k => args.includes(k);
const SHOTS = opt('--shots'), CALM = flag('--calm');

const srv = await startServer(), br = await startBrowser();
const out = { calm: CALM, errors: [] };
const begin = async b => { for (let i = 0; i < 30; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) break; } await clearCards(b); };
const info = b => b.ev('(() => { const r = rr.renderer.info; return { calls: r.render.calls, tris: r.render.triangles }; })()');
const put = (b, x, z) => b.ev(`rr.me.x = ${x}, rr.me.z = ${z}, true`);
const look = (b, tx, ty, tz) => b.ev(`(() => { const me = rr.me, dx = ${tx} - me.x, dz = ${tz} - me.z; me.yaw = Math.atan2(-dx, -dz); me.pitch = Math.max(-1.4, Math.min(1.4, Math.atan2(${ty} - 1.65, Math.hypot(dx, dz)))); })()`);
const serverAt = (b, x, z, secs = 120) => b.waitFor(`(() => { const p = rr.crew.players.find(q => q.id === rr.me.id); return !!p && Math.hypot(p.x - ${x}, p.z - ${z}) < 0.8; })()`, secs, 200);
const shot = async (b, name) => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const s = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(SHOTS, `${CALM ? 'calm-' : ''}${name}.jpg`), Buffer.from(s.data, 'base64')); };
const prompt = b => b.ev("document.getElementById('prompt')?.textContent ?? ''");
// What the machine's own meshes add to this exact frame: draw it with and without them.
const cost = async b => {
  const med = a => a.sort((x, y) => x - y)[a.length >> 1], calls = [], tris = [];
  for (let i = 0; i < 7; i++) {   // the range moves between frames (golfers, balls): take the middle of seven pairs
    await b.ev('rr.slots.kit.group.visible = true, true'); await sleep(90);
    const withIt = await info(b);
    await b.ev('rr.slots.kit.group.visible = false, true'); await sleep(90);
    const without = await info(b);
    calls.push(withIt.calls - without.calls); tris.push(withIt.tris - without.tris);
  }
  await b.ev('rr.slots.kit.group.visible = true, true');
  return { calls: med(calls), tris: med(tris) };
};
// Set the next result, pull with the real key, and wait for the reels. Returns what the bank did.
async function play(a, id, { mid = null, after = null } = {}) {
  const before = await a.ev('({ cash: rr.crew.cash, spins: rr.slots.mine[1], stake: rr.slots.stakes[rr.slots.sel] })');
  await a.ev(`rr.slots.rig('${id}'), true`); await sleep(450);
  await tap(a, 'KeyE');
  const started = !!(await a.waitFor('!!rr.slots.spin', 6, 30));
  if (mid) await mid();
  const secs = spinSecs(stopsFor(id));
  const ended = !!(await a.waitFor(`!rr.slots.spin && rr.slots.mine[1] === ${before.spins + 1}`, secs + 6, 40));
  await sleep(700);
  if (after) await after();
  const now = await a.ev('({ cash: rr.crew.cash, line: rr.slots.line, symbols: rr.slots.symbols })');
  const x = id === 'none' ? 0 : PAY_BY_ID[id].x;
  return { id, started, ended, stake: before.stake, paid: +(now.cash - before.cash + before.stake).toFixed(2), expected: before.stake * x, line: now.line, symbols: now.symbols };
}

try {
  const save = presetSave(opt('--preset', 'club4'));
  save.garyDay = (save.day ?? 1) + 3;   // not Gary's day: his cards would be in the pictures
  save.cash = Math.max(save.cash ?? 0, 50_000);
  const a = await openPage(br.port, srv.base, { save, tier: opt('--graphics', 'auto'), xbox: opt('--ua', 'xbox') === 'xbox', name: 'Robert' });
  await begin(a);
  const seat = await joinSeat(srv.base, a.seat.code, 'Quinn');
  const b = await openPage(br.port, srv.base, { seat, tier: 'high', xbox: false, name: 'Quinn' });
  await b.waitFor("rr.crew.phase === 'shift'", 20); await clearCards(b); await clearCards(a);
  if (CALM) await a.ev("import('/js/settings.js').then(m => (m.set({ reduceMotion: true }), true))");
  out.tier = await a.ev('rr.perf.low ? "low" : "high"');
  // Clock in far from the machine: nothing is fetched or drawn until a Rat comes near.
  const far = await b.ev(`({ d: +Math.hypot(rr.me.x - ${SLOTS.x}, rr.me.z - ${SLOTS.z}).toFixed(1), loaded: rr.slots.loaded, inScene: !!rr.scene.getObjectByName('slots') })`);
  out.clockIn = far;

  const ax = SLOTS.x - 0.25, az = SLOTS.z - 2.0, bx = SLOTS.x + 2.6, bz = SLOTS.z - 4.6;
  await put(a, ax, az); await put(b, bx, bz);
  await serverAt(a, ax, az); await serverAt(b, bx, bz);
  out.loaded = !!(await a.waitFor('rr.slots.loaded && rr.slots.inScene', 15, 50)) && !!(await b.waitFor('rr.slots.loaded && rr.slots.inScene', 15, 50));
  await look(a, SLOTS.x, 1.55, SLOTS.z); await look(b, SLOTS.x - 0.4, 1.7, SLOTS.z); await sleep(600);
  out.kit = await a.ev('({ tris: rr.slots.kit.tris, draws: rr.slots.kit.draws })');
  out.cost = await cost(a);
  out.prompt = await prompt(a);
  out.stakes = await a.ev('rr.slots.stakes');
  await shot(b, '01-the-machine'); await shot(a, '02-at-the-lever');

  out.lose = await play(a, 'none', { mid: async () => { await sleep(700); await shot(a, '03-spinning'); await shot(b, '04-spinning-mate'); }, after: () => shot(a, '05-no-win') });
  out.sameReels = JSON.stringify(await a.ev('rr.slots.rest')) === JSON.stringify(await b.ev('rr.slots.rest'));
  out.tease = await play(a, 'ball2', { after: () => shot(a, '06-stake-returned') });
  // The bracket key steps the chip up.
  await a.page.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'BracketRight', key: ']', windowsVirtualKeyCode: 221 }); await sleep(150);
  await a.page.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'BracketRight', key: ']', windowsVirtualKeyCode: 221 }); await sleep(150);
  out.chipStepped = await a.ev('rr.slots.sel');
  out.win = await play(a, 'bucket', { after: async () => { await shot(a, '07-a-win'); await shot(b, '08-a-win-mate'); } });
  out.costWin = await cost(a);
  out.jackpot = await play(a, 'jackpot', { after: async () => { await shot(a, '09-jackpot'); await shot(b, '10-jackpot-mate'); } });
  out.costJackpot = await cost(a);
  out.mateHeard = await b.ev("[...document.querySelectorAll('#feed *, #feed')].some(e => /JACKPOT/.test(e.textContent ?? ''))");
  out.saved = await a.ev('rr.slots.mine');

  // Walk away: the machine leaves the scene.
  await put(a, 0, -40); await serverAt(a, 0, -40, 180); await sleep(500);
  out.sceneAfter = await a.ev("!!rr.scene.getObjectByName('slots')");
  out.panelAfter = await a.ev("(document.getElementById('slots-panel')?.style.display ?? 'none') !== 'none'");
  out.ok = out.loaded && (far.d < SLOTS.LOAD || !far.loaded) && (far.d < SLOTS.SHOW || !far.inScene) && !out.sceneAfter && !out.panelAfter && out.sameReels
    && [out.lose, out.tease, out.win, out.jackpot].every(r => r.started && r.ended && r.paid === r.expected);
  out.errors.push(...a.ev0, ...b.ev0);
} catch (e) { out.errors.push({ kind: 'script', msg: String(e?.stack ?? e).slice(0, 600) }); }
finally { br.kill?.(); srv.kill(); }
out.serverErrors = srv.errs.slice(0, 10);
console.log(JSON.stringify(out, null, 2));
process.exit(out.errors.length || !out.ok ? 1 : 0);
