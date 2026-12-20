// Cart care (web/js/cartcare.js): the breakdown popups and the drive-up shop, on the real game (scripts/cdpkit.mjs).
//   node scripts/cartcare-check.mjs [--shots <dir>] [--only pad|key]
// For a controller and for a keyboard it: climbs into a beat-up cart parked in its bay (the popup, and the shop stays
// shut), drives off and back and stops in the service spot (the shop opens, driver still seated), backs out with B / Esc
// (still seated, the shop stays shut), drives until the tank goes low (the low popup), then checks that a sound cart
// with most of a tank opens nothing. Exits 1 if any check fails.
// Run it through a path with no dot-folder in it (the dev server refuses those): see APP.md, "Range Rat²".
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, devCrew, sleep, tap, clearCards } from './cdpkit.mjs';
import { GARAGE } from '../web/js/garagerules.js';
import { DRIVEUP, CARE_LINES } from '../web/js/cartcare.js';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const SHOTS = opt('--shots'), ONLY = opt('--only');
const FAKE_PAD = `(() => { const btn = () => ({ pressed: false, touched: false, value: 0 });
  window.__pad = { id: 'Xbox fake (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, btn) };
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.__pad, null, null, null] }); })();`;
const padBtn = async (b, i, ms = 120) => { await b.ev(`(__pad.buttons[${i}] = { pressed: true, touched: true, value: 1 }, __pad.timestamp++, true)`); await sleep(ms); await b.ev(`(__pad.buttons[${i}] = { pressed: false, touched: false, value: 0 }, __pad.timestamp++, true)`); await sleep(150); };

const srv = await startServer(), br = await startBrowser();
const out = { checks: [], errors: [] };
const check = (dev, name, ok, extra) => { out.checks.push({ dev, name, ok: !!ok, ...(extra != null ? { extra } : {}) }); if (!ok) process.exitCode = 1; };
const mine = "rr.crew.carts.findIndex(c => c.driver === rr.me.id)";
const popup = b => b.ev("(() => { const t = document.getElementById('toast'); return t && getComputedStyle(t).opacity > 0.5 && !t.classList.contains('hidden') ? t.textContent : ''; })()");
const says = line => `document.getElementById('toast').textContent === ${JSON.stringify(line)} && getComputedStyle(document.getElementById('toast')).opacity > 0.5`;
// Drive my cart to (x, z) at `speed` m/s by moving its pose, as stepCart would, then stop it there.
const drive = (b, x, z, speed = 7) => b.ev(`new Promise(res => { const iv = setInterval(() => { const P = rr.cartViews[${mine}]?.pose; if (!P) { clearInterval(iv); res(false); return; }
  const dx = ${x} - P.x, dz = ${z} - P.z, d = Math.hypot(dx, dz), sp = Math.min(${speed}, 1 + d * 1.2), s = sp * 0.016;   // brakes on the way in, as a driver does
  if (d <= s) { P.x = ${x}; P.z = ${z}; P.v = 0; clearInterval(iv); res(true); return; }
  P.x += dx / d * s; P.z += dz / d * s; P.yaw = Math.atan2(-dx, -dz); P.v = sp; }, 16); })`, 60000);

async function run(dev, carts, body) {
  const save = presetSave('club4-1p'); save.cash = 50_000;
  const seat = await devCrew(srv.base, save, { name: 'Robert', carts });
  const b = await openPage(br.port, srv.base, { seat, xbox: dev === 'pad', name: 'Robert', inject: dev === 'pad' ? [FAKE_PAD] : [] });
  try {
    for (let i = 0; i < 30; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) break; }
    await clearCards(b);
    await b.waitFor("!document.getElementById('toast')?.textContent || getComputedStyle(document.getElementById('toast')).opacity < 0.1", 15);
    const shot = async name => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const s = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(SHOTS, `${dev}-${name}.jpg`), Buffer.from(s.data, 'base64')); };
    // Say which device I am holding (the prompts follow the last one used), then climb in.
    const poke = async () => { if (dev !== 'pad') return tap(b, 'KeyW', 40); await b.ev('(__pad.axes[2] = 0.5, __pad.timestamp++, true)'); await sleep(80); await b.ev('(__pad.axes[2] = 0, __pad.timestamp++, true)'); await sleep(120); };   // the right stick: it only looks
    await b.ev(`(() => { const c = rr.crew.carts[0]; rr.me.x = c.x - 1.2; rr.me.z = c.z - 1.2; return true; })()`);
    await b.waitFor(`(() => { const p = rr.crew.players.find(q => q.id === rr.me.id), c = rr.crew.carts[0]; return !!p && Math.hypot(p.x - c.x, p.z - c.z) < 2.5; })()`, 30, 200);
    await poke();
    await b.ev("rr.link.act({ t: 'board' }), true");
    check(dev, 'climbed in', await b.waitFor(`${mine} >= 0`, 10));
    await body({ b, shot, poke });
  } catch (e) { out.errors.push({ dev, msg: String(e?.message ?? e) }); process.exitCode = 1; }
  for (const e of b.ev0) out.errors.push({ dev, ...e });
  await b.close?.();
}

const AT = GARAGE.AT, SPOT = { x: AT.x - 2, z: AT.z - 0.3 }, FIELD = { x: AT.x - 4, z: AT.z - 22 }, YARD = { x: AT.x - 11, z: AT.z - 0.5 };   // YARD: along the back of the yard, clear of the tee line and its customers
for (const dev of ['pad', 'key']) {
  if (ONLY && ONLY !== dev) continue;
  // 1. A beat-up cart with a tank just over low.
  await run(dev, [{ fuel: GARAGE.LOW + 0.012, wear: 0.62 }], async ({ b, shot, poke }) => {
    const said = await b.waitFor(says(CARE_LINES.rough), 8, 100);
    check(dev, 'climbing into a beat-up cart: the breaking-down popup', said, await popup(b));
    await shot('1-breakdown-popup');
    await sleep(1200);
    check(dev, 'boarded in the bay: the shop stays shut', !(await b.ev('rr.garage.isOpen')));
    // out and back in: the same cart at the same stage says nothing more
    await b.waitFor("getComputedStyle(document.getElementById('toast')).opacity < 0.1", 10, 100);
    await b.ev("rr.link.act({ t: 'leave' }), true"); await b.waitFor(`${mine} < 0`, 5); await sleep(600);
    await b.ev("rr.link.act({ t: 'board' }), true"); await b.waitFor(`${mine} >= 0`, 5); await sleep(1500);
    check(dev, 'getting out and back in: no second popup', !(await b.ev(says(CARE_LINES.rough))), await popup(b));
    // out to the field (the tank goes low on the way: its own popup), and back
    await drive(b, FIELD.x, FIELD.z);
    const low = await b.waitFor(`document.getElementById('toast').textContent === ${JSON.stringify(CARE_LINES.low)}`, 60, 100);
    if (!low) { for (let i = 0; i < 6 && !(await b.ev(`document.getElementById('toast').textContent === ${JSON.stringify(CARE_LINES.low)}`)); i++) { await drive(b, FIELD.x + 12, FIELD.z); await drive(b, FIELD.x, FIELD.z); } }
    check(dev, 'the tank goes low while I drive: the low-gas popup', await b.waitFor(`document.getElementById('toast').textContent === ${JSON.stringify(CARE_LINES.low)} && getComputedStyle(document.getElementById('toast')).opacity > 0.5`, 10, 100), await popup(b));
    await poke(); await sleep(150);
    await shot('2-low-gas-popup');
    await drive(b, SPOT.x, SPOT.z - 9); await poke(); await sleep(400);
    out[dev + 'Hint'] = await b.waitFor("/Stop at the repair shed/.test(document.getElementById('prompt')?.textContent ?? '') && document.getElementById('prompt').textContent", 8, 100);
    check(dev, 'on the way in the prompt says stopping opens it', out[dev + 'Hint'], await b.ev("document.getElementById('prompt')?.textContent ?? ''"));
    await shot('3-approach-hint');
    await drive(b, SPOT.x, SPOT.z);
    check(dev, 'stopped in the service spot: the shop opens by itself', await b.waitFor('rr.garage.isOpen', 5, 50));
    check(dev, '...with me still in the seat', await b.ev(`${mine} >= 0`));
    out[dev + 'Card'] = await b.ev('rr.garage.debug()?.stage ?? null');
    await sleep(500); await shot('4-shop-open-in-the-seat');
    // work one job from the seat, so the server's side is on the real path too
    const wear0 = await b.ev(`rr.crew.carts[${mine}].wear ?? 0`), fuel0 = await b.ev(`rr.crew.carts[${mine}].fuel ?? 1`);
    await b.ev(`(rr.link.act({ t: 'fix', cart: ${mine}, spot: 0, q: 'good' }), rr.link.act({ t: 'gas', cart: ${mine}, secs: 0.5, sweet: 0.5 }), true)`);
    check(dev, 'the server takes a repair step from the driver', await b.waitFor(`(rr.crew.carts[${mine}].wear ?? 0) < ${wear0}`, 5, 100));
    check(dev, 'the server takes a pump report from the driver', await b.waitFor(`(rr.crew.carts[${mine}].fuel ?? 1) > ${fuel0}`, 5, 100));
    // back out
    if (dev === 'pad') await padBtn(b, 1); else { await b.page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await b.page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); }
    check(dev, `${dev === 'pad' ? 'B' : 'Esc'} closes it`, await b.waitFor('!rr.garage.isOpen', 3, 50));
    await sleep(2000);
    check(dev, 'still in the seat after closing', await b.ev(`${mine} >= 0`));
    check(dev, 'it does not open again while I sit there', !(await b.ev('rr.garage.isOpen')));
    out[dev + 'Paused'] = await b.ev("!document.getElementById('pause').classList.contains('hidden')");
    check(dev, 'closing it did not open the pause menu', !out[dev + 'Paused']);
    const shut = await b.waitFor("/Shed shut/.test(document.getElementById('prompt')?.textContent ?? '') && document.getElementById('prompt').textContent", 8, 100);
    check(dev, 'the prompt says how to get the shop back', shut, shut);
    await shot('5-closed-still-seated');
    await drive(b, SPOT.x - 3, SPOT.z - 1); await sleep(800);
    check(dev, 'shuffling about inside the yard: still shut', !(await b.ev('rr.garage.isOpen')));
    await drive(b, SPOT.x, SPOT.z - DRIVEUP.LEAVE - 3); await drive(b, SPOT.x, SPOT.z);
    check(dev, 'drove away and came back: it opens again', await b.waitFor('rr.garage.isOpen', 5, 50));
  });
  // 2. A sound cart with most of a tank: parking it in the spot opens nothing, and nothing pops up.
  await run(dev, [{ fuel: 0.9, wear: 0 }], async ({ b }) => {
    await drive(b, YARD.x, YARD.z); await drive(b, SPOT.x, SPOT.z); await sleep(2000);
    check(dev, 'the drive back was clean (no dent, most of a tank)', await b.ev(`(rr.crew.carts[${mine}].wear ?? 0) === 0 && (rr.crew.carts[${mine}].fuel ?? 1) > ${DRIVEUP.FUEL}`));
    check(dev, 'a cart that needs nothing opens nothing', !(await b.ev('rr.garage.isOpen')));
    const t = await b.ev("document.getElementById('toast').textContent");
    check(dev, 'and gets no breakdown popup', !Object.values(CARE_LINES).includes(t), t);
    // on foot, as before: get out at the pump and the Interact prompt offers the fill
    await b.ev("rr.link.act({ t: 'leave' }), true"); await b.waitFor(`${mine} < 0`, 5);
    await b.ev(`(rr.me.x = ${AT.x}, rr.me.z = ${AT.z - 1}, true)`); await sleep(1500);
    const p = await b.ev("document.getElementById('prompt')?.textContent ?? ''");
    check(dev, 'on foot at the pump the Interact prompt is unchanged', /fill up the cart/.test(p), p);
  });
}
console.log(JSON.stringify(out, null, 1));
await br.kill(); srv.kill();
process.exit(process.exitCode ?? 0);
