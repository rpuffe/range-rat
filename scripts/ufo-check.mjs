// The Visitors: headless pictures and the cost check, on the real game with two seats (scripts/cdpkit.mjs).
//   node scripts/ufo-check.mjs --shots design/shots/ufo     the arrival, the beam, the ride, the drop-off, the claim
//   --calm            Reduce Motion for the Rat who is taken: checks the view is never moved and goes to black instead
//   --graphics auto|high|low   --ua xbox|desktop   (the taken Rat's page; default Xbox Auto)   --preset club4
// It forces a visit with the dev-only action (the server needs RR_DEV, which cdpkit sets), then plays the claim through
// the real Interact key. Prints one JSON report: phases seen, draw calls and triangles the visit adds, what was paid,
// and whether everything left the scene afterwards.
// Run it through a path with no dot-folder in it (the dev server refuses those): see APP.md, "Range Rat²".
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, joinSeat, sleep, tap, clearCards } from './cdpkit.mjs';
import { UFO } from '../web/js/uforules.js';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const flag = k => args.includes(k);
const SHOTS = opt('--shots'), CALM = flag('--calm');

const srv = await startServer(), br = await startBrowser();
const out = { calm: CALM, errors: [] };
const begin = async b => { for (let i = 0; i < 30; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) break; } await clearCards(b); };
const info = b => b.ev('(() => { const r = rr.renderer.info; return { calls: r.render.calls, tris: r.render.triangles }; })()');
const put = (b, x, z) => b.ev(`rr.me.x = ${x}, rr.me.z = ${z}, true`);
// Face (tx, ty, tz) from where I stand.
const look = (b, tx, ty, tz) => b.ev(`(() => { const me = rr.me, dx = ${tx} - me.x, dz = ${tz} - me.z; me.yaw = Math.atan2(-dx, -dz); me.pitch = Math.max(-1.4, Math.min(1.4, Math.atan2(${ty} - 1.65, Math.hypot(dx, dz)))); })()`);
const lookSaucer = b => b.ev('(() => { const s = rr.ufo.kit?.saucer?.position, me = rr.me; if (!s) return false; const dx = s.x - me.x, dz = s.z - me.z; me.yaw = Math.atan2(-dx, -dz); me.pitch = Math.max(-1.4, Math.min(1.4, Math.atan2(s.y - 3 - 1.65, Math.hypot(dx, dz)))); return true; })()');
const serverAt = (b, x, z, secs = 90) => b.waitFor(`(() => { const p = rr.crew.players.find(q => q.id === rr.me.id); return !!p && Math.hypot(p.x - ${x}, p.z - ${z}) < 1.2; })()`, secs, 200);
const phase = (b, ph, secs = 40) => b.waitFor(`rr.ufo.phase === '${ph}'`, secs, 50);
const at = (b, ph, t, secs = 40) => b.waitFor(`rr.ufo.phase === '${ph}' && rr.ufo.visit.t >= ${t}`, secs, 40);
const shot = async (b, name) => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const s = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(SHOTS, `${CALM ? 'calm-' : ''}${name}.jpg`), Buffer.from(s.data, 'base64')); };
// What the visit's own meshes add to this exact frame: draw it with and without them.
const cost = async b => {
  const withIt = await info(b);
  await b.ev('rr.ufo.kit.group.visible = false, true'); await sleep(120);
  const without = await info(b);
  await b.ev('rr.ufo.kit.group.visible = true, true');
  const parts = await b.ev("(() => { const k = rr.ufo.kit, on = ['saucer', 'beam', 'shadow'].filter(n => k[n].visible); if (k.desk.visible) on.push('desk', 'adjuster'); return on; })()");
  return { calls: withIt.calls - without.calls, tris: withIt.tris - without.tris, parts };
};

try {
  const save = presetSave(opt('--preset', 'club4'));
  save.garyDay = (save.day ?? 1) + 3;   // not Gary's day: a real visit never shares one, and his cards would be in the pictures
  const a = await openPage(br.port, srv.base, { save, tier: opt('--graphics', 'auto'), xbox: opt('--ua', 'xbox') === 'xbox', name: 'Robert' });
  await begin(a);
  const seat = await joinSeat(srv.base, a.seat.code, 'Quinn');
  const b = await openPage(br.port, srv.base, { seat, tier: 'high', xbox: false, name: 'Quinn' });
  await b.waitFor("rr.crew.phase === 'shift'", 20); await clearCards(b); await clearCards(a);
  if (CALM) await a.ev("import('/js/settings.js').then(m => (m.set({ reduceMotion: true }), true))");
  out.tier = await a.ev('rr.perf.low ? "low" : "high"');
  out.loadedBefore = await a.ev('rr.ufo.loaded');   // must be false: nothing is fetched until a visit
  out.sceneBefore = await a.ev("!!rr.scene.getObjectByName('ufo')");

  await put(a, 6, -24); await put(b, 16, -10);
  await serverAt(a, 6, -24); await serverAt(b, 16, -10);
  const cash0 = await a.ev('rr.crew.cash'), pocket0 = await a.ev('rr.me.pocket');
  await a.ev(`rr.ufo.force(false, rr.me.id), true`);
  out.started = !!(await phase(a, 'arrive', 10));
  await a.waitFor('rr.ufo.loaded', 10, 50);

  await at(a, 'arrive', 4.6); await lookSaucer(a); await lookSaucer(b); await sleep(150);
  await shot(a, '01-arrival'); await shot(b, '02-arrival-mate');
  await at(a, 'arrive', 6.2); await lookSaucer(a); await sleep(150);
  out.costArrive = await cost(a);
  await phase(a, 'seek'); await at(a, 'seek', 2.2); await look(b, 6, 6, -24); await lookSaucer(a); await sleep(120);
  await shot(b, '03-searchlight-mate'); await shot(a, '04-searchlight-own');
  await phase(a, 'beam'); await at(a, 'beam', 1.2); await look(b, 6, 7, -24); await a.ev('rr.me.pitch = -1.2, true'); await sleep(120);
  out.costBeam = await cost(a);
  await at(a, 'beam', 2.0);
  await shot(b, '05-beam-mate'); await shot(a, '06-beam-own-looking-down');
  out.fadeInBeam = +(await a.ev('rr.ufo.fade')).toFixed(2);
  await phase(a, 'carry'); await at(a, 'carry', 2.6);
  await a.ev('rr.me.yaw = 0, rr.me.pitch = -0.55, true'); await lookSaucer(b); await sleep(150);
  out.carry = await a.ev('(() => { const c = rr.camera.position, me = rr.me; return { camY: +c.y.toFixed(1), camFromMe: +Math.hypot(c.x - me.x, c.z - me.z).toFixed(1), fade: +rr.ufo.fade.toFixed(2), meZ: +me.z.toFixed(1) }; })()');
  await shot(a, '07-carry-own'); await shot(b, '08-carry-mate');
  await phase(a, 'lower'); await at(a, 'lower', 1.0); await a.ev('rr.me.yaw = 0, rr.me.pitch = -0.2, true'); await sleep(120);
  out.costLower = await cost(a);
  await shot(a, '09-set-down');
  await phase(a, 'claim'); await sleep(900);
  out.landed = await a.ev('(() => { const p = rr.crew.players.find(q => q.id === rr.me.id); return { x: p.x, z: p.z, down: p.down, pocket: p.pocket, cash: rr.crew.cash }; })()');
  out.kept = out.landed.pocket >= pocket0 && out.landed.cash >= cash0 && out.landed.down === 0;   // helpers bank meanwhile: never less
  await lookSaucer(a); await sleep(100); await shot(a, '10-saucer-leaves');
  await look(a, UFO.TABLE.x, 1.0, UFO.TABLE.z); await sleep(300); await shot(a, '11-claims-desk');
  await at(a, 'claim', UFO.LEAVE + 0.5);
  out.costClaim = await cost(a);
  out.kit = await a.ev('({ tris: rr.ufo.kit.tris, draws: rr.ufo.kit.draws })');

  // The claim, through the real prompt and key.
  await put(a, UFO.TABLE.x + 0.6, UFO.TABLE.z + 2.6); await serverAt(a, UFO.TABLE.x + 0.6, UFO.TABLE.z + 2.6);
  await look(a, UFO.TABLE.x - 0.5, 1.0, UFO.TABLE.z - 0.4); await sleep(500);
  out.promptFile = await a.ev("document.getElementById('prompt')?.textContent ?? ''");
  await shot(a, '12-at-the-table');
  await tap(a, 'KeyE'); out.filed = !!(await a.waitFor('rr.ufo.claim?.f === 1', 8)); await sleep(500);
  await shot(a, '13-filed');
  await put(b, UFO.TABLE.x - 1.6, UFO.TABLE.z + 2.2); await serverAt(b, UFO.TABLE.x - 1.6, UFO.TABLE.z + 2.2, 120);
  await look(b, UFO.TABLE.x + 0.3, 0.9, UFO.TABLE.z); await sleep(500);
  out.promptSign = await b.ev("document.getElementById('prompt')?.textContent ?? ''");
  await shot(b, '14-witness');
  await tap(b, 'KeyE'); out.witnessed = !!(await b.waitFor('(rr.ufo.claim?.w ?? []).length === 1', 8));
  // The walk home (the script jumps; the server walks its copy there at the speed limit, which is what gets paid).
  await put(a, UFO.DROP.x, -90); await a.ev('rr.me.yaw = Math.PI, rr.me.pitch = -0.05, true');
  await serverAt(a, UFO.DROP.x, -90, 60); await sleep(400);
  out.chip = await a.ev("document.getElementById('ufo-claim')?.textContent ?? ''");
  await shot(a, '15-walking-back');
  await put(a, UFO.DROP.x, UFO.HOME_Z + 3);
  out.paid = await a.waitFor('rr.ufo.claim?.paid != null ? rr.ufo.claim.paid : null', 60);
  out.metres = await a.ev('rr.ufo.claim?.m');
  await put(b, UFO.TABLE.x + 5, UFO.TABLE.z + 11); await look(b, UFO.TABLE.x, 6, UFO.TABLE.z); await at(b, 'done', 2.4, 20); await shot(b, '16-adjuster-collected');
  out.cashGained = +((await a.ev('rr.crew.cash')) - cash0).toFixed(2);
  out.over = !!(await a.waitFor('!rr.ufo.visit', 20));
  await sleep(300);
  out.sceneAfter = await a.ev("!!rr.scene.getObjectByName('ufo')");
  out.chipAfter = await a.ev("!!document.getElementById('ufo-claim')");
  out.errors.push(...a.ev0, ...b.ev0);
} catch (e) { out.errors.push({ kind: 'script', msg: String(e?.stack ?? e).slice(0, 600) }); }
finally { br.kill?.(); srv.kill(); }
out.serverErrors = srv.errs.slice(0, 10);
console.log(JSON.stringify(out, null, 2));
process.exit(out.errors.length ? 1 : 0);
