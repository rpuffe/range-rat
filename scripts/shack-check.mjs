// The Rat Shack: headless screenshots, the perf check and the two-seat check, on the real game (scripts/cdpkit.mjs).
//   node scripts/shack-check.mjs --shots design/shots/shack     pictures of the room: a tour, the close-ups, the games
//   node scripts/shack-check.mjs --perf [--secs 20] [--throttle 6] [--cycles 20]
//                                                                frames, draw calls and triangles outside and inside,
//                                                                then enter / leave rounds for leaks
//   node scripts/shack-check.mjs --mp                            two seats: go in together, see each other, buy, a
//                                                                shared TV, a knockdown throws one out
//   --look bare|mid|full   what the crew owns (default full)   --graphics auto|high|low   --ua xbox|desktop
//   --preset club4   --hud (keep the HUD in the pictures)   --calm (Reduce Motion)
// Run it through a path with no dot-folder in it (the dev server refuses those): see APP.md, "The Rat Shack".
// It walks a Rat to the door and presses the real Interact key, so the prompt path is tested too.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, joinSeat, sleep, tap, down, up, pct, clearCards } from './cdpkit.mjs';
import { DOOR, ITEMS, AT, WALL, SEATS, toWorld, lockerZ } from '../web/js/shack/rules.js';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const flag = k => args.includes(k);
const SHOTS = opt('--shots'), PERF = flag('--perf'), MP = flag('--mp'), SECS = Number(opt('--secs', '20')), THROTTLE = Number(opt('--throttle', '6')), CYCLES = Number(opt('--cycles', '20'));
const LOOK = opt('--look', 'full');
const OWN = { bare: [], mid: ['seat1', 'tv1', 'neon1', 'plants1', 'lights1', 'arcade1', 'floor.check', 'wall.cream'], full: ITEMS.map(i => i.id) }[LOOK];
const PICK = { bare: {}, mid: { floor: 'check', wall: 'cream' }, full: { floor: 'wood', wall: 'panel' } }[LOOK];

const srv = await startServer(), br = await startBrowser();
const out = { look: LOOK, errors: [] };
const saveFor = () => {
  const save = presetSave(opt('--preset', 'club4'));
  save.up = { ...save.up, cabin: LOOK === 'bare' ? 1 : 4, spruce: Math.max(save.up?.spruce ?? 0, 2) };
  save.cash = 900_000; save.venue = Math.max(save.venue ?? 0, LOOK === 'full' ? 5 : 1);
  if (LOOK !== 'bare') save.mods = { ...(save.mods ?? {}), shack: { own: OWN, pick: PICK } };   // bare: the preset as it is, a save from before the Shack
  if (LOOK !== 'bare') save.trophies = { spent: 2, cooked: 3, picked: 3, dived: 4, dealt: 5 };
  return save;
};
const hideHud = b => b.ev("(() => { const s = document.createElement('style'); s.textContent = 'body > *:not(canvas):not(#shack-veil) { visibility: hidden !important; }'; document.head.append(s); })()");
const begin = async b => { for (let i = 0; i < 30; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) break; } await clearCards(b); };
const atDoor = b => b.ev(`(() => { const me = rr.me; me.x = ${DOOR.OUT.x}; me.z = ${DOOR.OUT.z}; me.yaw = ${-Math.PI / 2}; me.pitch = 0; })()`);
// The server only believes a walk, so after a jump wait for its copy of the Rat to catch up before pressing Interact.
const serverAt = (b, x, z) => b.waitFor(`(() => { const p = rr.crew.players.find(q => q.id === rr.me.id); return !!p && Math.hypot(p.x - ${x}, p.z - ${z}) < 1; })()`, 30, 200);
const goIn = async b => { await atDoor(b); await b.waitFor('!!rr.shack.stage', 20); await serverAt(b, DOOR.OUT.x, DOOR.OUT.z); await sleep(200); await tap(b, 'KeyE'); return b.waitFor("rr.shack.state === 'inside'", 10); };
const goOut = async b => { await b.ev('rr.shack.leave(), true'); return b.waitFor("rr.shack.state === 'idle'", 10); };
// Stand at a room spot (metres), facing (tx, tz), looking up or down by pitch.
const stand = (b, x, z, tx, tz, pitch = 0) => { const w = toWorld(x, z); return b.ev(`(() => { const me = rr.me; me.x = ${w.x}; me.z = ${w.z}; me.yaw = ${Math.atan2(-(tx - x), -(tz - z))}; me.pitch = ${pitch}; })()`); };
const info = b => b.ev('(() => { const r = rr.renderer.info; return { calls: r.render.calls, tris: r.render.triangles, geo: r.memory.geometries, tex: r.memory.textures }; })()');

try {
  const b = await openPage(br.port, srv.base, { save: saveFor(), tier: opt('--graphics', 'auto'), xbox: opt('--ua', 'xbox') === 'xbox', name: 'Robert' });
  await begin(b);
  if (flag('--calm')) await b.ev("import('/js/settings.js').then(m => (m.set({ reduceMotion: true }), true))");
  if (!flag('--hud')) await hideHud(b);
  const shot = async (name, page = b) => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const s = await page.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(SHOTS, `${LOOK}-${name}.jpg`), Buffer.from(s.data, 'base64')); };
  out.builtBeforeNear = await b.ev('!!rr.shack.stage');   // must be false: nothing is fetched until a Rat is near
  await b.ev('rr.me.x = 0, rr.me.z = 2, true'); await sleep(700);
  out.builtFarAway = await b.ev('!!rr.shack.stage');
  out.outside = await info(b);

  if (flag('--walk')) {
    // Solid walls and the walk-in door, with no button pressed: a Rat put in the wall is pushed out; a Rat who walks
    // into the doorway is stepped inside; inside, walking into the door steps them out onto the porch.
    const w = out.walk = {}, pos = () => b.ev('({ x: +rr.me.x.toFixed(2), z: +rr.me.z.toFixed(2) })');
    await atDoor(b); await b.waitFor('!!rr.shack.stage', 20); await serverAt(b, DOOR.OUT.x, DOOR.OUT.z);
    await b.ev(`rr.me.x = ${DOOR.OUT.x - 2.6}, rr.me.z = ${DOOR.OUT.z + 0.9}, rr.me.yaw = ${-Math.PI / 2 - 0.3}, true`); await sleep(600); await shot('70-open-door');
    await atDoor(b); await serverAt(b, DOOR.OUT.x, DOOR.OUT.z);
    await b.ev(`rr.me.x = ${DOOR.OUT.x + 0.75 + 0.4}, rr.me.z = ${DOOR.OUT.z + 2.5}, true`); await sleep(300);
    w.pushedOutOfWall = await pos(); w.stillOutside = (await b.ev('rr.shack.state')) === 'idle';
    await b.ev(`rr.me.x = ${DOOR.OUT.x}, rr.me.z = ${DOOR.OUT.z}, true`); await sleep(1200);
    // Count every change of state from here on: a held key must take a Rat through the door once, not back and forth.
    await b.ev("(() => { window.__shackLog = [rr.shack.state]; setInterval(() => { const s = rr.shack.state, L = window.__shackLog; if (L[L.length - 1] !== s) L.push(s); }, 16); })()");
    const log = () => b.ev('window.__shackLog.join(",")');
    await b.ev(`rr.me.yaw = ${-Math.PI / 2}, true`);
    await down(b, 'KeyW'); w.walkedIn = !!(await b.waitFor("rr.shack.state === 'inside'", 8));
    await sleep(5000); await up(b, 'KeyW');                       // W held on: walks on into the room, and stays
    w.heldForwardIn = await log(); w.stayedIn = (await b.ev('rr.shack.state')) === 'inside';
    await stand(b, WALL.W + 0.9, DOOR.z, 2, DOOR.z, 0); await sleep(600);
    await down(b, 'KeyS'); w.walkedOut = !!(await b.waitFor("rr.shack.state === 'idle'", 8));
    await sleep(8000);                                            // S held on for eight more seconds: out once, not a loop
    w.heldBackOut = await log(); w.stillOutWhileHolding = (await b.ev('rr.shack.state')) === 'idle';
    await up(b, 'KeyS'); await sleep(700);
    await down(b, 'KeyS'); w.inAgainAfterLettingGo = !!(await b.waitFor("rr.shack.state === 'inside'", 6)); await up(b, 'KeyS');
    w.log = await log(); w.passes = (w.log.match(/inside/g) ?? []).length;
    await goOut(b); await sleep(600); w.onPorch = await pos();
  }
  if (SHOTS && !flag('--walk')) {
    await atDoor(b); await b.ev(`rr.me.x = ${DOOR.OUT.x - 3.2}, rr.me.z = ${DOOR.OUT.z + 1.2}, rr.me.yaw = ${-Math.PI / 2 - 0.25}, true`); await sleep(900); await shot('00-outside');
    out.entered = await goIn(b); await sleep(700);
    out.prompt = await b.ev("document.getElementById('prompt')?.textContent ?? ''");
    const E = WALL.E, W = WALL.W, N = WALL.N, S = WALL.S;
    const tour = [
      ['01-from-the-door', W + 0.8, DOOR.z, 2, 0.5, -0.05], ['02-break-table', 1.6, 1.4, AT.TABLE.x - 0.6, AT.TABLE.z + 0.5, -0.18], ['03-tv-wall', 2.2, 3.4, W, AT.TV.z, -0.02],
      ['04-kitchen', 0.6, 3.6, 1.2, N, -0.02], ['05-bathroom', -1.1, 4.2, -2.9, N, -0.12], ['06-lockers', 0.6, 2.6, E, 2.55, -0.02], ['07-cabinet', 0.9, -1.6, E, -1.6, 0.0],
      ['08-workbench', 1.2, -3.6, E, -4.4, 0.02], ['09-games', -0.2, -3.2, 0.6, S, -0.08], ['10-arcade-corner', -0.6, -4.2, AT.ARCADE.x, AT.ARCADE.z, -0.05],
      ['11-window', 0.4, 0.2, W, 0.25, 0.02], ['12-length-north', 0, -6.2, 0, N, -0.03], ['13-length-south', 0.3, 5.0, -0.2, S, -0.04], ['14-centre', 2.9, -0.4, AT.TANK.x - 1.5, AT.TANK.z - 1.2, -0.12],
    ];
    for (const [name, x, z, tx, tz, pitch] of tour) { await stand(b, x, z, tx, tz, pitch); await sleep(350); await shot(name); }
    // Switches and close-ups.
    await b.ev("rr.shack.act({ k: 'tog', id: 'tv' }), true"); await sleep(400); await b.ev("rr.shack.act({ k: 'tog', id: 'fridge' }), true");
    await stand(b, -0.3, 4.4, 1.0, N, -0.05); await sleep(1100); await shot('20-fridge-open');
    await stand(b, 1.9, 3.4, W, AT.TV.z, 0); await sleep(300); await shot('21-tv-on');
    for (const [name, kind, i, c] of [['30-notices', 'board', 0, 7], ['31-memo', 'board', 2, 7], ['32-locker', 'locker', 0, 1], ['33-trophy', 'cabinet', 0, 5], ['34-trophy-shame', 'cabinet', 9, 12], ['35-photo', 'photos', 0, 6], ['36-bath-sign', 'sign', 0, 1], ['37-samples', 'swatch', 0, 1]]) {
      await b.ev(`rr.shack.inspect(${JSON.stringify(kind)}, ${i}, ${c}), true`); await sleep(900); await shot(name);
    }
    await b.ev('rr.shack.stopInspect(), true');
    await b.ev('rr.shack.sit(0), true'); await b.ev(`rr.me.yaw = ${SEATS[0].yaw}, rr.me.pitch = -0.05, true`); await sleep(500); await shot('40-sitting');
    await b.ev('rr.shack.stand(), true');
    await stand(b, AT.DARTS.x, AT.DARTS.oche, AT.DARTS.x, S, 0.02); await sleep(500);
    for (let i = 0; i < 2; i++) { await tap(b, 'KeyE'); await sleep(500); }
    await shot('41-darts');
    await stand(b, AT.GREEN.tee - 0.7, AT.GREEN.z0 + 0.9, AT.GREEN.cup, AT.GREEN.z0 + 0.4, -0.5); await sleep(500); await shot('42-putting');
    await stand(b, E - 1.6, lockerZ(1), E, lockerZ(1), -0.02); await sleep(300);
    if (!flag('--hud')) { out.lockerPrompt = await b.ev("document.getElementById('prompt')?.textContent ?? ''"); }
    out.inside = await info(b);
    out.stage = await b.ev('rr.shack.stage.stats');
    out.left = await goOut(b); await sleep(500); await shot('50-back-outside');
  }

  if (PERF) {
    const client = b.page;
    await client.send('Performance.enable').catch(() => {});
    await client.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    const cpu = async () => { const m = (await client.send('Performance.getMetrics')).metrics, v = k => m.find(x => x.name === k)?.value ?? 0; return { task: v('TaskDuration'), heap: v('JSHeapUsedSize') }; };
    const frames = async secs => { const c0 = await cpu(); await b.ev('__sw.frames.length = 0, __sw.rec = true'); await sleep(secs * 1000); const f = await b.ev('(__sw.rec = false, __sw.frames.slice())'); const c1 = await cpu();
      return { cpuMs: +((c1.task - c0.task) * 1000 / Math.max(1, f.length)).toFixed(2), n: f.length, fps: +(f.length / secs).toFixed(1), p50: +pct(f, 0.5).toFixed(1), p95: +pct(f, 0.95).toFixed(1), p99: +pct(f, 0.99).toFixed(1), ...(await info(b)) }; };
    const heap = async () => { await client.send('HeapProfiler.collectGarbage').catch(() => {}); await sleep(150); await client.send('HeapProfiler.collectGarbage').catch(() => {}); return +((await cpu()).heap / 1048576).toFixed(2); };
    await b.ev('rr.me.x = 20, rr.me.z = 4, rr.me.yaw = 0, true'); await sleep(800);
    out.perf = { throttle: THROTTLE, farNotLoaded: !(await b.ev('!!rr.shack.stage')) };
    out.perf.range = await frames(SECS);                                     // the range, the Shack not even fetched
    await atDoor(b); await b.waitFor('!!rr.shack.stage', 20); await sleep(1500);
    out.perf.atDoorLoaded = await frames(SECS);                              // loaded and built, nobody inside
    await goIn(b); await stand(b, 0, -6.2, 0, WALL.N, -0.03); await sleep(800);
    await b.ev("rr.shack.act({ k: 'tog', id: 'tv' }), true");
    out.perf.inside = await frames(SECS);
    out.perf.stage = await b.ev('rr.shack.stage.stats');
    await goOut(b); await sleep(600);
    // What the room itself holds (its own scene), so a leak of ours is told apart from the range's own first draws.
    const census = () => b.ev("(() => { const g = new Set(), m = new Set(); let n = 0; rr.shack.stage.scene.traverse(o => { n++; if (o.geometry) g.add(o.geometry.uuid); for (const x of [].concat(o.material ?? [])) m.add(x.uuid); }); return { objects: n, geometries: g.size, materials: m.size }; })()");
    const c0 = await census();
    const h0 = await heap(), i0 = await info(b), dom0 = await b.ev('document.getElementsByTagName("*").length');
    for (let i = 0; i < CYCLES; i++) { if (!(await goIn(b))) { out.errors.push(`cycle ${i}: did not get in`); break; } await sleep(250); await goOut(b); await sleep(150); }
    const h1 = await heap(), i1 = await info(b), dom1 = await b.ev('document.getElementsByTagName("*").length');
    // The same stretch of time again without going in: what the range's own geometry count does on its own.
    await sleep(CYCLES * 900); const i2 = await info(b);
    out.perf.leak = { cycles: CYCLES, heapMB: [h0, h1], geometries: [i0.geo, i1.geo], idleDrift: i2.geo - i1.geo, textures: [i0.tex, i1.tex], dom: [dom0, dom1], room: [c0, await census()] };
    await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  }

  if (MP) {
    // A second seat in the same crew.
    const seat = await joinSeat(srv.base, b.seat.code, 'Quinn');
    const c = await openPage(br.port, srv.base, { seat, tier: 'high', xbox: false, name: 'Quinn' });
    await c.waitFor("rr.crew.phase === 'shift'", 20); await clearCards(c); if (!flag('--hud')) await hideHud(c);
    const mp = out.mp = {};
    const mine = p => p.ev('JSON.stringify(rr.crew.mods?.shack ?? null)').then(JSON.parse);
    mp.aIn = await goIn(b); mp.bIn = await goIn(c); await sleep(600);
    mp.bothListed = Object.keys((await mine(b)).in ?? {}).length === 2;
    await stand(b, -1.5, -2.0, 1.5, 0.5, -0.05); await stand(c, 1.2, 0.3, -1.5, -2.0, -0.05); await sleep(900);
    mp.aSeesB = await b.ev('rr.shack.held'); mp.bSeesA = await c.ev('rr.shack.held');
    mp.mateInRoomScene = await b.ev('(() => { let n = 0; rr.shack.stage.scene.traverse(o => { if (o.parent === rr.shack.people) n += o.children.length; }); return n; })()');
    await shot('60-mp-a-sees-b', b); await shot('61-mp-b-sees-a', c);
    // A real purchase through the buttons: A faces the fridge and presses Use twice (the second press pays).
    { const cashA = await b.ev('rr.crew.cash'), bit = 1 << ITEMS.findIndex(i => i.id === 'fridge1');
      await stand(b, AT.FRIDGE.x, AT.FRIDGE.z - 1.3, AT.FRIDGE.x, WALL.N, 0); await sleep(500);
      mp.buyPrompt = await b.ev("document.getElementById('prompt')?.textContent ?? ''");
      await b.ev('rr.pressAct(), true'); await sleep(120); await b.ev('rr.releaseAct(), true'); await sleep(400);
      mp.notBoughtOnFirstPress = (((await mine(b)).o ?? 0) & bit) === 0;
      mp.confirmPrompt = await b.ev("document.getElementById('prompt')?.textContent ?? ''");
      await b.ev('rr.pressAct(), true'); await sleep(120); await b.ev('rr.releaseAct(), true'); await sleep(700);
      mp.boughtForBoth = (((await mine(c)).o ?? 0) & bit) !== 0; mp.paid = +(cashA - await b.ev('rr.crew.cash')).toFixed(2); }
    // A pick by one shows for both; the TV is one switch.
    const cash0 = await b.ev('rr.crew.cash'), own0 = (await mine(b)).o;
    await b.ev("rr.shack.act({ k: 'pick', slot: 'floor', key: 'concrete' }), true"); await sleep(500);
    mp.pickShared = (await mine(c)).f === undefined;
    await b.ev("rr.shack.act({ k: 'pick', slot: 'floor', key: 'check' }), true"); await sleep(400);
    mp.pickRefusedOrApplied = (await mine(c)).f ?? 'concrete';
    await c.ev("rr.shack.act({ k: 'tog', id: 'tv' }), true"); await sleep(500);
    mp.tvShared = ((await mine(b)).on ?? 0) !== 0;
    mp.cashUnchangedByToggles = (await b.ev('rr.crew.cash')) === cash0 && (await mine(b)).o === own0;
    // Sitting: B takes a chair, A sees them there.
    await c.ev('rr.shack.sit(1), true'); await sleep(700); mp.seatShared = (await mine(b)).in?.[await c.ev('rr.me.id')] === 1;
    await stand(b, AT.TABLE.x - 1.6, AT.TABLE.z - 1.4, SEATS[1].x, SEATS[1].z, -0.12); await sleep(600); await shot('62-mp-b-sitting', b);
    // The shift carried on the whole time.
    const t0 = await b.ev('rr.crew.shiftT'); await sleep(1500); mp.shiftRunning = (await b.ev('rr.crew.shiftT')) > t0;
    // A leaves at once; B stays.
    const tLeave = Date.now(); await goOut(b); mp.leaveMs = Date.now() - tLeave;
    mp.aOutBIn = Object.keys((await mine(b)).in ?? {}).length === 1 && (await c.ev('rr.shack.state')) === 'inside';
    await sleep(500); mp.bHiddenFromOutside = await b.ev('(() => { const id = Object.keys(rr.crew.mods.shack.in)[0], o = rr.others.get(id); let p = o.g.parent; while (p && p !== rr.scene) p = p.parent; return p !== rr.scene; })()');
    await c.ev('rr.shack.stand(), true'); await goOut(c); await sleep(400);
    mp.bBackInRange = await b.waitFor('(() => { for (const o of rr.others.values()) if (!o.helper && o.g.parent !== rr.scene) return false; return true; })()', 5) === true;
    if (!mp.bBackInRange) mp.debug = await b.ev('JSON.stringify({ held: rr.shack.held, ins: rr.crew.mods.shack.in ?? null, parents: [...rr.others.values()].map(o => [o.helper, o.g.parent?.name ?? o.g.parent?.type ?? null]) })');
    out.errors.push(...c.ev0); await c.close();
  }
  out.errors.push(...await b.ev('__sw.errors'), ...b.ev0);
  await b.close();
} catch (e) { out.errors.push(String(e?.stack ?? e)); }
finally { await br.kill(); srv.kill(); }
console.log(JSON.stringify(out, null, 1));
process.exit(out.errors.length ? 1 : 0);
