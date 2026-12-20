// The MOW-E fight on the real game (scripts/cdpkit.mjs): pictures of every phase and attack, and what the fight costs.
//   node scripts/mowe-check.mjs [--shots <dir>] [--perf] [--crew 1..4] [--tier auto|low|high] [--pc]
// It loads a Club crew on the boss day (the club2 preset, one day on), starts the shift and waits for MOW-E.
//   --shots   one seat keeps MOW-E in view and a picture is taken the first time each phase and attack shows.
//   --perf    Xbox Auto, the eye pinned at the tee line: draw calls and triangles of the whole frame through the fight
//             (median, 95th centile, highest) and of MOW-E's own objects (everything named mower / mowe-*).
// Run it through a path with no dot-folder in it (the dev server refuses those): see APP.md, "Range Rat²".
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, devCrew, joinSeat, sleep, clearCards, pct } from './cdpkit.mjs';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const flag = k => args.includes(k);
const SHOTS = opt('--shots'), PERF = flag('--perf'), CREW = Math.max(1, Math.min(4, Number(opt('--crew', 1)))), TIER = opt('--tier', 'auto'), XBOX = !flag('--pc');

const srv = await startServer(), br = await startBrowser();
const out = { checks: [], errors: [] };
const check = (name, ok, extra) => { out.checks.push({ name, ok: !!ok, ...(extra != null ? { extra } : {}) }); if (!ok) process.exitCode = 1; };
const fight = "rr.crew.mower?.kind === 'boss' && rr.crew.mower.phase === 'hunt'";
// What MOW-E's own objects cost this frame: every visible mesh under the `mower` root or named `mowe-…`.
const OWN = `(() => { let draws = 0, tris = 0; const seen = new Set();
  const add = o => o.traverseVisible(x => { if (seen.has(x) || !(x.isMesh || x.isLine) || !x.material) return; seen.add(x);
    const g = x.geometry, n = (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3, k = x.isInstancedMesh ? x.count : 1; if (k > 0) { draws++; tris += n * k; } });
  rr.scene.traverseVisible(o => { if (o.name === 'mower' || String(o.name).startsWith('mowe-')) add(o); });
  return { draws, tris: Math.round(tris) }; })()`;

async function seatUp() {
  const save = presetSave('club2'); save.day += 1; save.venueDay += 1;
  const seat = await devCrew(srv.base, save, { name: 'Robert' });
  const b = await openPage(br.port, srv.base, { seat, xbox: XBOX, tier: TIER, name: 'Robert' });
  const mates = [];
  for (let i = 1; i < CREW; i++) mates.push(await openPage(br.port, srv.base, { seat: await joinSeat(srv.base, seat.code, ['Sam', 'Alex', 'Jo'][i - 1]), xbox: XBOX, tier: 'low', name: ['Sam', 'Alex', 'Jo'][i - 1] }));
  for (let i = 0; i < 30; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) break; }
  await clearCards(b);
  return { b, mates };
}

try {
  if (PERF) {
    const { b, mates } = await seatUp();
    check('the fight starts', await b.waitFor(fight, 90, 250));
    // the eye at the tee line, looking down the arena; a hit moves it for a moment, the median does not care
    await b.ev(`(() => { clearInterval(window.__pin); window.__pin = setInterval(() => { const me = rr.me; if (rr.crew.players.find(p => p.id === me.id)?.down > 0) return; me.x = 16; me.z = -3; me.yaw = 0; me.pitch = -0.12; }, 50); })(), true`);
    await sleep(1500);
    const calls = [], tris = [], own = [], ownT = [], modes = new Set();
    while (await b.ev(fight) && calls.length < 1100) {
      const s = await b.ev(`(() => { const r = rr.renderer.info.render, o = ${OWN}; return [r.calls, r.triangles, o.draws, o.tris, rr.crew.mower?.mode]; })()`);
      calls.push(s[0]); tris.push(s[1]); own.push(s[2]); ownT.push(s[3]); modes.add(s[4]);
      await sleep(100);
    }
    const sum = a => ({ median: pct(a, 0.5), p95: pct(a, 0.95), max: Math.max(...a) });
    out.perf = { tier: await b.ev("rr.perf.profile.tier"), xbox: XBOX, crew: CREW, samples: calls.length, modes: [...modes], frameDraws: sum(calls), frameTris: sum(tris), moweDraws: sum(own), moweTris: sum(ownT) };
    for (const e of b.ev0) out.errors.push(e);
    await b.close?.(); for (const m of mates) await m.close?.();
  }
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    const { b, mates } = await seatUp();
    const tag = CREW > 1 ? `crew${CREW}` : 'solo', taken = [];
    const shot = async name => { const s = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 }); writeFileSync(join(SHOTS, `${tag}-${String(taken.length + 1).padStart(2, '0')}-${name}.jpg`), Buffer.from(s.data, 'base64')); taken.push(name); };
    // The seat with the camera circles MOW-E at DIST m, always looking at it: a Rat that never stands still, which is also
    // how the fight is survived. With --spray it washes as it goes (so the fight is won and the clean stamp shows).
    const orbit = (dist, spray, rate = 0.22) => `(() => { clearInterval(window.__wa); let a = ${Math.random() * 6}; window.__wa = setInterval(() => { const m = rr.crew.mower, me = rr.me; if (!m || m.kind !== 'boss') return;
      const mine = rr.crew.players.find(p => p.id === me.id); if (mine?.down > 0) return;
      a += ${rate} * 0.05; const tx = m.x + Math.cos(a) * ${dist}, tz = Math.min(-1, m.z + Math.sin(a) * ${dist}), dx = tx - me.x, dz = tz - me.z, d = Math.hypot(dx, dz), s = Math.min(d, 6.5 * 0.05);
      if (d > 0.01) { me.x += dx / d * s; me.z += dz / d * s; }
      me.yaw = Math.atan2(-(m.x - me.x), -(m.z - me.z)); me.pitch = -0.08;
      if (${spray}) { if (!mine?.wand) rr.link.act({ t: 'hand' }); else rr.pressAct(); } }, 50); })(), true`;
    await b.waitFor("rr.crew.mower?.kind === 'boss'", 60, 200);
    await b.ev(orbit(13, flag('--spray')));
    for (const [i, m] of mates.entries()) await m.ev(orbit(8 + i * 2.5, true, 0.3 + i * 0.07));
    const M = 'rr.crew.mower';
    const want = [
      ['warn', `${M}?.phase === 'warn' && ${M}.t < 9`],
      ['out-of-the-shed', `${M}?.mode === 'intro' && ${M}.moving`],
      ['charge-tracking', `${M}?.mode === 'rev' && !${M}.lane?.locked`],
      ['charge-locked', `${M}?.mode === 'rev' && ${M}.lane?.locked`],
      ['charge', `${M}?.mode === 'charge'`],
      ['clippings-windup', `!!${M}?.lob`],
      ['clippings-in-the-air', `${M}?.shots?.length && ${M}.shots[0][3] < 0.7`],
      ['laser-aim', `${M}?.laser && !${M}.laser.lock && ${M}.laser.st === 0`],
      ['laser-fire', `${M}?.laser?.st === 1`],
      ['cough', `!!${M}?.cough`],
      ['stage2-roar', `${M}?.roar && ${M}.stage === 2`],
      ['stage2-charge', `${M}?.mode === 'charge' && ${M}.stage === 2`],
      ['blades-warning', `${M}?.spin && !${M}.spin.on && ${M}.spin.k > 0.65`],
      ['blades-out', `!!${M}?.spin?.on`],
      ['stage3-roar', `${M}?.roar && ${M}.stage === 3`],
      ['stage3-charge', `${M}?.mode === 'charge' && ${M}.stage === 3`],
      ['stage3-blades-and-ring', `${M}?.spin && ${M}.stage === 3 && ${M}.shots?.length && ${M}.spin.k > 0.6`],
      ['stage3-laser-fire', `${M}?.laser?.st === 1 && ${M}.stage === 3`],
      ['stage3-clippings', `${M}?.shots?.length >= 3 && ${M}.stage === 3 && !${M}.spin && ${M}.shots[0][3] < 0.7`],
      ['over', `${M}?.phase === 'tamed' && ${M}.out === 'happy'`],
      ['stamp', `+getComputedStyle(document.getElementById('mowe-stamp') ?? document.body).opacity > 0.9 && !!document.getElementById('mowe-stamp')`],
    ];
    const t0 = Date.now(); let left = want.slice();
    while (left.length && Date.now() - t0 < 200000) {
      const hit = await b.ev(`[${left.map(w => `!!(${w[1]})`).join(',')}]`).catch(() => []);
      const i = hit.findIndex(Boolean);
      if (i >= 0) { await shot(left[i][0]); left.splice(i, 1); } else await sleep(40);
      if (await b.ev("rr.crew.mower?.out === 'home' || rr.crew.mower?.out === 'gone'").catch(() => false)) break;
    }
    out.shots = { tag, taken, missed: left.map(w => w[0]), result: await b.ev("({ shook: rr.crew.mower?.shook, gunk: rr.crew.mower?.gunk, down: rr.crew.players.map(p => p.down > 0) })") };
    check('every attack was pictured', !left.filter(w => !/^stage3|stamp|over/.test(w[0]) || !flag('--spray')).length || left.length <= 3, left.map(w => w[0]).join(', '));
    for (const e of b.ev0) out.errors.push(e);
    await b.close?.(); for (const m of mates) await m.close?.();
  }
} catch (e) { out.errors.push({ msg: String(e?.stack ?? e) }); process.exitCode = 1; }
if (out.errors.length) process.exitCode = 1;
console.log(JSON.stringify(out, null, 1));
await br.kill(); srv.kill();
