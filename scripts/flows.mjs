// Range Rat: the real-flow checks (wave 3, the run lane: design/fb3-run.md). Each flow plays a feature end to end through
// the REAL input paths (CDP key and mouse events into the page, on the listeners a keyboard and mouse reach; shop tiles
// are clicked where they are drawn), on a headless Edge seat (or several), and asserts what a player would see.
//
//   reveal-mid   Muni day 4: open the shop mid-shift (Tab), click an upgrade with a range prop, close it (Esc). The beacon
//                (window.__upgrades.beaconT) must light on its own about 3 s later, and the crew must own the tier.
//   reveal-night Muni day 4: the shift runs out, the report's shop (Tab) buys a tier, Next shift (Enter); the beacon must
//                light on its own early in the morning (about 6 s in).
//   gas          Club day 4: board the cart (E), drive until the tank is dry (a short shift burns fast: the burn scales
//                with the shift), check W no longer moves it, get out, walk to the pump, Use opens the gas can, W / S in
//                turn pump it full (garage.js), walk to the cart, Use pours it: the cart has gas and drives again.
//   dent         Club day 4: drive into the field's east fence until the cart is DENTED (garagerules wearTone 'worn'), park
//                at the pump, get out, Use opens the garage, pick FIX, play the damage spots until it is LIKE NEW again;
//                the cart's dent mesh shows while it is dented and hides after.
//   turbo        Club day 4: a PERFECT fill at the pump (a steady W / S rhythm that keeps the pressure green) gives TURBO;
//                the chase cam's FOV must widen while it lasts and come back after.
//   crew         Club day 4 with the suit of armour and knives (an old v5 save: the karambit): three browser seats on one
//                crew. B takes the knife out and A sees the karambit in B's hand; B swings it at C (CLANG: no fall); A buys mid-shift and B's page sees it; C leaves and rejoins mid-shift (same seat); the shift runs
//                out, all three press Next shift, the morning starts with everyone on.
//   padknife     Club day 4 with the standard knife (fb4-knife2), on a (fake, standard-mapping) pad, knife out (R3): X held at
//                the chute fills, never a swing; RT in the open swings (the control).
//   boss         Club boss day, MOW-E untamed: in the fight the "washer out" prompt shows on foot, never in a cart or
//                the pond.
//   float        Club day 4: hold Space as you walk into the pond: you rise, and "Catching your breath" means the server
//                has you afloat (the air holds).
//   shop         fb4 games: a Club crew whose cart starts low and beat up (RR_DEV carts): the pump and every repair spot
//                played through by keyboard, then by a fake pad, then a crew of two sharing one repair; small shots of each.
//   promote      a Club crew with its card done and no backpack (MOW-E never fought): Sign, Next; the next venue's
//                morning has the backpack without a reload, and Q takes the washer out.
//   hands        (fb4-tools, fb4 controls) Muni day 3, no backpack: nothing bought, Q and 3 keep collecting; E at the
//                wand station grabs the wand and puts it back; the Knives buy adds the knife slot (V, 1 / 3, the wheel);
//                the standard knife out runs ~17 % faster than collecting and shows in first person; the karambit waits
//                for Tiered.
//   handspack    (fb4-tools) Club day 4, backpack and knives, from an old (v5) save that owned the knife: it loads as the
//                karambit (fb4-knife2), which runs ~22 % faster; Q swaps collection <-> washer, V the knife; out of a cart
//                you are collecting; your boots stand under you (design/shots/fb4-tools-feet*.jpg).
//   bossknife    (fb4-tools) the MOW-E fight on the base nozzle: solo, the gunk slap plays (rr.mowe.splats); a second
//                seat joins and a standard-knife swing at it mid-fight whiffs (the no-knock window).
//   dragon       (fb4 dragon) two seats on one crew, at the Muni then the Club: POST /api/dev/dragon forces the daily
//                fly-by; both pages fly it at once, the side feed says it (never the centre), shots mid-pass from the
//                normal view (design/shots/fb4-dragon-*.jpg), and after the pass its meshes, geometries and
//                materials are gone again.
//   eggs         (fb4 eggs) two seats at the Muni: POST /api/dev/dragon growls (both side feeds say it together, no centre
//                text), the pass drops 3 eggs that land the same on both pages; one pass measured on A at 6x CPU (low): the 8 s
//                before, the pass, and 8 s with the eggs on the grass. B grabs one (both feeds say so) and banks it; the
//                rest blink in their last seconds and go in a puff. Shots: design/shots/fb4-eggs-*.jpg.
//   dizzy        (fb4-dizzy) two seats at the Muni: POST /api/dev/dizzy hits B with a golf ball (the real knockDown); once B is
//                up B's camera sways and the side feed says it (never a second centre text), A sees the stars over B's head
//                (design/shots/fb4-dizzy-*.jpg), B still walks where it pushes; after the timer the stars and the sway are gone.
// Errors (page errors, console errors, "[frame] kept running after", context loss, server stderr) fail any flow.
//
//   node scripts/flows.mjs [--only reveal-mid,gas] [--shift 150] [--headful] [--browser <exe>]
import { writeFileSync } from 'node:fs';
import { sleep, startServer, startBrowser, openPage, presetSave, devCrew, joinSeat, http, down, up, tap, holdKeys, mouse, walkTo, clearCards, reportNext } from './cdpkit.mjs';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const flag = k => args.includes(k);
const ALL = ['reveal-mid', 'reveal-night', 'gas', 'dent', 'turbo', 'shop', 'crew', 'padknife', 'boss', 'float', 'floatgrab', 'chest', 'promote', 'hands', 'handspack', 'bossknife', 'dragon', 'dizzy', 'eggs'];
const ONLY = (opt('--only') ?? ALL.join(',')).split(',').filter(f => ALL.includes(f));
const SHIFT = Number(opt('--shift', '150'));
const log = (...a) => console.log(`[flows ${new Date().toISOString().slice(11, 19)}]`, ...a);
let server = null, browser = null, base = null;

// ---------------------------------------------------------------- helpers
const checks = [];
let cur = '';
const check = (ok, what) => { checks.push({ flow: cur, ok: !!ok, what }); log(`${ok ? 'PASS' : 'FAIL'} ${cur}: ${what}`); return !!ok; };
// Open the range from the lobby the way a keyboard player does: Enter on the focused "Open the range" (story cards: Esc).
async function openRange(b) {
  for (let i = 0; i < 12 && (await b.st()).phase !== 'shift'; i++) { const s = await b.st(); await tap(b, s.story ? 'Escape' : 'Enter'); await sleep(1200); }
  if ((await b.st()).phase !== 'shift') throw new Error('Enter never opened the range: ' + JSON.stringify(await b.st()));
  await sleep(2500); await clearCards(b);
}
// A mouse click where an element is drawn (its box centre), as a player's click.
async function clickEl(b, sel) {
  const r = await b.ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);
  if (!r) return false;
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await b.page.send('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
  return true;
}
const click = async b => { await mouse(b, 'mousePressed'); await sleep(120); await mouse(b, 'mouseReleased'); await sleep(300); };
// fb4-tools: tap Q (the hand button) until the slot is `want` (at most 3 taps: the cycle is 2 or 3 long).
// fb4 answers: Q swaps collection <-> the washer; V is the knife's own button (out, then away).
async function toHand(b, want) {
  if (want === 'hands') { if ((await b.st()).hand !== 'hands') { await tap(b, 'KeyV'); await sleep(500); } return (await b.st()).hand === want; }
  for (let i = 0; i < 3 && (await b.st()).hand !== want; i++) { await tap(b, 'KeyQ'); await sleep(500); }
  return (await b.st()).hand === want;
}
// fb4 answers: the right mouse button is a second Interact (E).
const rightClick = async b => {
  const [x, y] = [960, 540];
  await b.page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'right', buttons: 2, clickCount: 1 }); await sleep(120);
  await b.page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'right', buttons: 0, clickCount: 1 }); await sleep(300);
};
const shot = async (b, name) => {   // fb4 answers: a small jpg of the whole view into design/shots/
  const { data } = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 60, clip: { x: 0, y: 0, width: 1920, height: 1080, scale: 0.5 } });
  writeFileSync(`design/shots/${name}.jpg`, Buffer.from(data, 'base64'));
};
// In the open shop: page the tabs (E) until a buyable tile shows whose next tier has a range beacon (upgradevis revealFor).
async function findRevealTile(b, skip = []) {
  for (let i = 0; i < 8; i++) {
    const id = await b.ev(`(async () => { const V = await import('/js/upgradevis.js'); const c = rr.crew, w = { venue: c.venue ?? 0, endless: !!c.endless, nMats: c.nMats ?? 10, pondOpen: !!c.pond?.unlocked };
      for (const el of document.querySelectorAll('#store [data-buy]')) { if (el.getAttribute('aria-disabled') === 'true' || !el.classList.contains('s-buy')) continue; const id = el.dataset.buy;
        if (${JSON.stringify(skip)}.includes(id)) continue; if (V.revealFor(id, (c.up?.[id] ?? 0) + 1, w)) return id; } return null; })()`);
    if (id) return id;
    await tap(b, 'KeyE'); await sleep(350);
  }
  return null;
}
const errorsOf = async b => { const st = await b.ev('({ errors: __sw.errors, lost: __sw.lost })').catch(() => ({ errors: [{ kind: 'page', msg: 'page gone' }], lost: 0 }));
  const seen = new Set(); return [...st.errors, ...b.ev0].filter(e => { const k = e.msg.split('\n')[0].replace(/^Uncaught /, ''); if (seen.has(k)) return false; seen.add(k); return true; }).concat(st.lost ? [{ kind: 'contextlost', msg: st.lost + ' losses' }] : []); };
async function noErrors(pages) {
  let n = 0;
  for (const b of pages) for (const e of await errorsOf(b)) { n++; log(`    ERR [${e.kind} @${e.step}] ${e.msg.split('\n').slice(0, 3).join(' | ')}`); }
  const srv = server.errs.splice(0); for (const l of srv.slice(0, 8)) log('    SERVER ' + l);
  check(n === 0 && !srv.length, `no page or server errors (${n} page, ${srv.length} server lines)`);
}
const myCart = `(() => { const i = rr.crew.carts.findIndex(c => c.driver === rr.me.id); if (i < 0) return null; const p = rr.cartViews[i].pose, c = rr.crew.carts[i]; return { i, x: p.x, z: p.z, fuel: c.fuel ?? 1, wear: c.wear ?? 0, boost: c.boost ?? 0 }; })()`;
const cart0 = `(() => { const c = rr.crew.carts[0], v = rr.cartViews[0]?.pose; return c ? { x: v?.x ?? c.x, z: v?.z ?? c.z, fuel: c.fuel ?? 1, wear: c.wear ?? 0, boost: c.boost ?? 0, driver: c.driver } : null; })()`;
async function board(b) {
  for (let i = 0; i < 4; i++) {
    const c = await b.ev(cart0); await walkTo(b, c.x - 1.5, c.z); await sleep(300);
    await tap(b, 'KeyE', 100); if (await b.waitFor('rr.crew.carts.some(c => c.driver === rr.me.id)', 3)) return true;
  }
  return false;
}
// Steer the cart toward (x, z) with W / A / D held (CDP keys), until within r m or secs run out. Returns the distance left.
async function driveTo(b, x, z, { r = 3, secs = 30, gas = 'KeyW' } = {}) {
  const t0 = Date.now(); let held = new Set();
  const hold = async (k, on) => { if (on === held.has(k)) return; if (on) { held.add(k); await down(b, k); } else { held.delete(k); await up(b, k); } };
  let d = Infinity;
  while (Date.now() - t0 < secs * 1000) {
    const p = await b.ev(`(() => { const i = rr.crew.carts.findIndex(c => c.driver === rr.me.id); if (i < 0) return null; const P = rr.cartViews[i].pose; return [P.x, P.z, P.yaw]; })()`);
    if (!p) break;
    const dx = x - p[0], dz = z - p[1]; d = Math.hypot(dx, dz); if (d < r) break;
    const fx = -Math.sin(p[2]), fz = -Math.cos(p[2]), cross = fx * dz - fz * dx, dot = fx * dx + fz * dz;
    await hold(gas, true);
    const steer = Math.abs(cross) / d > 0.1 || dot < 0 ? (cross > 0 ? 'KeyD' : 'KeyA') : null;
    await hold('KeyA', steer === 'KeyA'); await hold('KeyD', steer === 'KeyD');
    await sleep(100);
  }
  for (const k of [...held]) await hold(k, false);
  return d;
}
// A standard-mapping pad (as an Xbox reports it) in place of navigator.getGamepads: main.js pollPad reads it every frame.
const BTN_RT = 7, BTN_X = 2, BTN_R3 = 11;
const fakePad = b => b.ev(`(() => { const btn = () => ({ pressed: false, touched: false, value: 0 });
  window.__pad = { id: 'Xbox fake (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, btn) };
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.__pad, null, null, null] }); return true; })()`);
const padBtn = (b, i, on) => b.ev(`(__pad.buttons[${i}] = { pressed: ${on}, touched: ${on}, value: ${on ? 1 : 0} }, __pad.timestamp++, true)`);
const padTap = async (b, i, ms = 200) => { await padBtn(b, i, true); await sleep(ms); await padBtn(b, i, false); await sleep(200); };
// fb4 games: a bot that plays the shop overlay (garage.js) the way a player does, reading the card (rr.garage.debug) and
// pressing real inputs: window key events ('key') or the fake pad's sticks, triggers and A ('pad'). want: the menu card
// to take ('gas' | 'fix'). It stops when the overlay shuts; window.__gbot keeps its counts.
const garageBot = (b, dev, want = null) => b.ev(`(() => { const dev = ${JSON.stringify(dev)}, want = ${JSON.stringify(want)}, G = rr.garage;
  const st = window.__gbot = { strokes: 0, knocks: 0, spins: 0, jacks: 0, kickT: 0, kinds: [], done: false };
  const held = new Set(), key = (code, on) => { if (on === held.has(code)) return; if (on) held.add(code); else held.delete(code);
    dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code === 'Space' ? ' ' : code.replace('Key', '').toLowerCase(), bubbles: true })); };
  const tapKey = code => { key(code, true); setTimeout(() => key(code, false), 60); };
  const P = () => window.__pad, btn = (i, on) => { P().buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }; P().timestamp++; };
  const tapBtn = i => { btn(i, true); setTimeout(() => btn(i, false), 90); }, axes = (x, y) => { P().axes[0] = x; P().axes[1] = y; P().timestamp++; };
  let last = 0, side = -1, ang = 0, knockAt = 0, chose = false, prev = performance.now();
  const f = now => { const dt = Math.min(0.05, (now - prev) / 1000), t = now / 1000; prev = now;
    if (!G.isOpen || st.stop) { st.why = { open: G.isOpen, down: rr.me.down ?? 0, stage: G.debug()?.stage, at: [+rr.me.x.toFixed(1), +rr.me.z.toFixed(1)], phase: rr.crew.phase }; for (const k of [...held]) key(k, false); if (dev === 'pad') { axes(0, 0); btn(6, false); btn(7, false); } st.done = true; return; }
    const d = G.debug();
    if (d.kind && st.kinds[st.kinds.length - 1] !== d.kind) st.kinds.push(d.kind);
    if (d.stage === 'menu') { if (!chose) { chose = true; if (want === 'fix') dev === 'pad' ? tapBtn(15) : tapKey('KeyD'); setTimeout(() => (dev === 'pad' ? tapBtn(0) : tapKey('Space')), 450); } }
    else if (d.stage === 'gas') { if (d.kick > 0) st.kickT += dt;
      if (t - last > 0.2 && d.pressure < 0.6) { last = t; side = -side; st.strokes++; if (dev === 'pad') axes(0, side); else { key(side < 0 ? 'KeyW' : 'KeyS', true); key(side < 0 ? 'KeyS' : 'KeyW', false); } } }
    else if (d.stage === 'fix' || d.stage === 'mfix') {
      if (d.kind === 'dent') { const ph = (d.ring / 1.1) % 1; if (ph > 0.63 && ph < 0.71 && t - knockAt > 0.4) { knockAt = t; st.knocks++; dev === 'pad' ? tapBtn(0) : tapKey('Space'); } }
      else if (d.kind === 'bolt') { ang += dt * Math.PI * 2 * 1.3; st.spins = ang / (2 * Math.PI);
        if (dev === 'pad') axes(Math.cos(ang), Math.sin(ang)); else { const code = ['KeyD', 'KeyS', 'KeyA', 'KeyW'][Math.floor((ang % (2 * Math.PI)) / (Math.PI / 2))]; for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) key(k, k === code); } }
      else if (d.kind === 'tire') { if (t - last > 0.22) { last = t; side = -side; st.jacks++; if (dev === 'pad') { btn(6, side < 0); btn(7, side > 0); } else { key('KeyA', side < 0); key('KeyD', side > 0); } } } }
    requestAnimationFrame(f); };
  requestAnimationFrame(f); return true; })()`);
const overlayOpen = "[...document.querySelectorAll('.garage-overlay')].some(e => e.style.display !== 'none')";
// A small JPEG of the shop card (design/shots/fb4-games-<name>.jpg): the canvas's box, at half size.
async function shopShot(b, name) {
  const r = await b.ev("(() => { const c = document.querySelector('.garage-overlay canvas'); const r = c?.getBoundingClientRect(); return r?.width ? [r.left, r.top, r.width, r.height] : null; })()");
  if (!r) return;
  const { data } = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 70, clip: { x: r[0], y: r[1], width: r[2], height: r[3], scale: 0.5 } });
  writeFileSync(new URL(`../design/shots/fb4-games-${name}.jpg`, import.meta.url), Buffer.from(data, 'base64'));
  log(`    shot fb4-games-${name}.jpg (${Math.round(data.length * 0.75 / 1024)} KB)`);
}

// ---------------------------------------------------------------- the flows
const FLOWS = {
  async 'reveal-mid'(port) {
    const b = await openPage(port, base, { preset: 'muni4', tier: 'low' }); const pages = [b];
    try {
      await openRange(b); await sleep(9000);   // past the morning's own reveal window (REVEAL.START)
      check((await b.ev('window.__upgrades?.beaconT ?? -1')) <= 0, 'no beacon up before the buy');
      await tap(b, 'Tab'); await sleep(700);
      check((await b.st()).store, 'Tab opens the shop mid-shift');
      const id = await findRevealTile(b);
      if (!check(!!id, `a buyable tier with a range prop is on a shop tab (${id})`)) return pages;
      const lvl0 = await b.ev(`rr.crew.up?.[${JSON.stringify(id)}] ?? 0`);
      await clickEl(b, `#store [data-buy="${id}"]`);
      const bought = await b.waitFor(`(rr.crew.up?.[${JSON.stringify(id)}] ?? 0) > ${lvl0}`, 4);
      check(!!bought, `clicking the ${id} tile buys tier ${lvl0 + 1}`);
      await tap(b, 'Escape'); const t0 = Date.now();
      check(!(await b.st()).store, 'Esc closes the shop');
      const lit = await b.waitFor('(window.__upgrades?.beaconT ?? 0) > 0', 10, 100); const dt = (Date.now() - t0) / 1000;
      check(!!lit && dt >= 1.5 && dt < 6, `the beacon lights on its own ${dt.toFixed(1)} s after the buy (about 3 s)`);
      const memo = await b.ev("document.getElementById('memo')?.textContent?.trim() ?? ''").catch(() => '');
      log(`    memo after the beacon: "${memo}"`);
      await sleep(8000);
      check((await b.ev('window.__upgrades?.beaconT ?? 0')) <= 0 && !(await b.ev('rr.scene.getObjectByName("upgrades.beacon")?.visible')), 'the beacon goes out after its 7 s');
      check((await b.ev('__centre.overlaps')) === 0, `no centre-text overlaps (${await b.ev('JSON.stringify(__centre.log.slice(0, 3))')})`);
    } finally { await noErrors(pages); await b.close(); }
  },
  async 'reveal-night'(port) {
    const b = await openPage(port, base, { preset: 'muni4', tier: 'low' }); const pages = [b];
    try {
      await openRange(b);
      const left = await b.ev('rr.crew.shiftSecs - rr.crew.shiftT');
      if (!check(left < SHIFT + 5, `the short shift (${left.toFixed(0)} s left)`)) return;
      const ended = await b.waitFor("rr.crew.phase === 'report'", left + 40, 500);
      if (!check(!!ended, 'the shift runs out and the report comes up')) return;
      await sleep(3000); await clearCards(b);
      for (let i = 0; i < 3 && !(await b.st()).store; i++) { await tap(b, 'Tab'); await sleep(800); }
      check((await b.st()).store, 'Tab opens the overnight shop over the report');
      const id = await findRevealTile(b);
      if (!check(!!id, `a buyable tier with a range prop (${id})`)) return;
      const lvl0 = await b.ev(`rr.crew.up?.[${JSON.stringify(id)}] ?? 0`);
      await clickEl(b, `#store [data-buy="${id}"]`);
      check(!!await b.waitFor(`(rr.crew.up?.[${JSON.stringify(id)}] ?? 0) > ${lvl0}`, 4), `clicking ${id} buys tier ${lvl0 + 1} overnight`);
      await sleep(1500);
      check((await b.ev('window.__upgrades?.beaconT ?? 0')) <= 0, 'no beacon on the report (it waits for the morning)');
      await tap(b, 'Escape'); await sleep(700);
      const pressed = await reportNext(b, 60);
      const t0 = Date.now();
      if (!check((await b.st()).phase === 'shift', `Next shift starts the morning (pressed ${pressed.join(' > ')})`)) return;
      const lit = await b.waitFor('(window.__upgrades?.beaconT ?? 0) > 0', 20, 100); const dt = (Date.now() - t0) / 1000;
      check(!!lit && dt >= 3 && dt < 12, `the beacon lights on its own ${dt.toFixed(1)} s into the morning (about 6 s)`);
      await sleep(9000);
      check((await b.ev('__centre.overlaps')) === 0, `no centre-text overlaps (${await b.ev('JSON.stringify(__centre.log.slice(0, 3))')})`);
    } finally { await noErrors(pages); await b.close(); }
  },
  async gas(port) {
    const b = await openPage(port, base, { preset: 'club4', tier: 'low' }); const pages = [b];
    try {
      await openRange(b);
      check(await board(b), 'E boards the cart');
      // laps of the open field until the tank is dry (W held, steering by A / D)
      const lap = [[20, -30], [-20, -30], [-20, -15], [20, -15]];
      const t0 = Date.now(); let k = 0, c = await b.ev(myCart);
      while (c && c.fuel > 0.001 && Date.now() - t0 < 120000) { await driveTo(b, ...lap[k++ % lap.length], { secs: 12 }); c = await b.ev(myCart); }
      log(`    fuel ${c?.fuel} after ${((Date.now() - t0) / 1000).toFixed(0)} s of driving`);
      if (!check(c && c.fuel <= 0.001, 'the tank runs dry')) return;
      const p0 = await b.ev(myCart); await holdKeys(b, ['KeyW'], 2500); const p1 = await b.ev(myCart);
      check(Math.hypot(p1.x - p0.x, p1.z - p0.z) < 0.8, `a dry cart does not move on W (${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2)} m)`);
      const prompt = await b.ev("document.getElementById('prompt')?.textContent ?? ''"); log(`    prompt while dry: "${prompt}"`);
      await tap(b, 'KeyE', 100); await sleep(1200);
      check(!(await b.st()).driving, 'E gets out');
      const dry = await b.ev(cart0);
      await walkTo(b, 33, 9.2); await sleep(500);
      log(`    prompt at the pump: "${await b.ev("document.getElementById('prompt')?.textContent ?? ''")}"`);
      await tap(b, 'KeyE');
      const open = await b.waitFor("[...document.querySelectorAll('.garage-overlay')].some(e => e.style.display !== 'none')", 3);
      if (!check(!!open, 'E at the pump opens the gas can')) return;
      await garageBot(b, 'key'); await sleep(1500); await shopShot(b, 'can');
      const can = await b.waitFor("rr.crew.players.find(p => p.id === rr.me.id)?.can", 15, 200);
      check(!!can, `W / S in turn fill the can (${JSON.stringify(await b.ev('window.__gbot'))})`);
      await b.waitFor("[...document.querySelectorAll('.garage-overlay')].every(e => e.style.display === 'none')", 6);
      if ((await b.ev("[...document.querySelectorAll('.garage-overlay')].some(e => e.style.display !== 'none')"))) await tap(b, 'Escape');
      await walkTo(b, dry.x - 1.6, dry.z); await sleep(500);
      log(`    prompt at the cart: "${await b.ev("document.getElementById('prompt')?.textContent ?? ''")}"`);
      await tap(b, 'KeyE');
      const fueled = await b.waitFor('(rr.crew.carts[0].fuel ?? 1) > 0.1', 4);
      check(!!fueled, `E pours the can in (fuel ${(await b.ev(cart0)).fuel})`);
      check(!(await b.ev("rr.crew.players.find(p => p.id === rr.me.id)?.can")), 'the can is used up');
      check(await board(b), 'E boards it again');
      const q0 = await b.ev(myCart); await holdKeys(b, ['KeyW'], 2500); const q1 = await b.ev(myCart);
      check(Math.hypot(q1.x - q0.x, q1.z - q0.z) > 3, `it drives again (${Math.hypot(q1.x - q0.x, q1.z - q0.z).toFixed(1)} m)`);
    } finally { await noErrors(pages); await b.close(); }
  },
  async dent(port) {
    const seat = await devCrew(base, presetSave('club4'), { name: 'Dent', freeGas: true });   // fb4 games: ramming laps used to run the tank dry before it could park
    const b = await openPage(port, base, { seat, tier: 'low' }); const pages = [b];
    try {
      await openRange(b);
      check(await board(b), 'E boards the cart');
      // the field's east edge is at x 64: drive into it at speed, back off, repeat, until the cart is DENTED
      const t0 = Date.now(); let c = await b.ev(myCart);
      // head-on into the pond's shore (a club crew without the duck kit can't drive in), then the field's east fence
      const rams = [[[-12, -55], [-12, -78]], [[-12, -55], [-12, -78]], [[40, -40], [80, -40]], [[40, -40], [80, -40]]];
      for (const [from, into] of rams) { if (c.wear >= 0.2 || Date.now() - t0 > 90000) break; await driveTo(b, ...from, { r: 4, secs: 15 }); await b.ev("window.__vmax = 0; (function f() { const i = rr.crew.carts.findIndex(c => c.driver === rr.me.id); if (i >= 0) __vmax = Math.max(__vmax, Math.abs(rr.cartViews[i].pose.v ?? 0)); if (__vmax >= 0) requestAnimationFrame(f); })(), true");
        await driveTo(b, ...into, { r: 1, secs: 5 }); c = await b.ev(myCart); const vmax = await b.ev("[__vmax, __vmax = -1][0]");
        await holdKeys(b, ['KeyS'], 1500);   // a cart nosed into the shore cannot turn (steering scales with speed): back off, as a driver does
        log(`    rammed ${into}: top speed ${vmax.toFixed(1)} m/s, stopped at ${c.x.toFixed(1)},${c.z.toFixed(1)}, wear ${c.wear}`); }
      log(`    crash events heard: ${await b.ev("__sw.ev.filter(e => e.t === 'crash').length")}`);
      const { wearTone } = await import('../web/js/garagerules.js');
      log(`    wear ${c?.wear} (${wearTone(c?.wear ?? 0)}) after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      if (!check(c && wearTone(c.wear) !== 'ok', `crashing dents the cart (wear ${c?.wear}, ${wearTone(c?.wear ?? 0)})`)) return;
      const dents = () => b.ev(`(() => { let n = 0; rr.cartViews[0]?.g?.traverse?.(o => { if (o.isMesh && o.visible && o.geometry?.drawRange && o.geometry.drawRange.count < Infinity) n = Math.max(n, o.geometry.drawRange.count); }); return n; })()`);
      const dentsOn = await dents(); log(`    dent mesh draw range: ${dentsOn} indices`);
      await holdKeys(b, ['KeyS'], 1500);   // back off whatever it last hit, then home by the open middle of the range
      await driveTo(b, 25, -20, { r: 4, secs: 30 });
      const d = await driveTo(b, 31, 8, { r: 1.5, secs: 40 }); log(`    parked ${d.toFixed(1)} m from the pump front`);
      await tap(b, 'KeyE', 100); await sleep(1200);
      await walkTo(b, 33, 9.2); await sleep(500);
      log(`    prompt at the pump: "${await b.ev("document.getElementById('prompt')?.textContent ?? ''")}"`);
      log(`    at the pump: ${await b.ev(`JSON.stringify({ me: [rr.me.x, rr.me.z].map(v => +v.toFixed(1)), driving: rr.crew.carts.some(c => c.driver === rr.me.id), hand: rr.me.hand, wand: rr.me.wand, garage: rr.crew.garage, broken: rr.crew.broken, cart: ${cart0} })`)}`);
      await tap(b, 'KeyE');
      if (!check(!!await b.waitFor("[...document.querySelectorAll('.garage-overlay')].some(e => e.style.display !== 'none')", 3), 'E at the pump opens the garage')) return;
      // a club cart that drove is also short of gas: the menu offers GAS | FIX. D picks FIX, Space takes it; then the spots.
      await sleep(400); await garageBot(b, 'key', 'fix');
      await b.waitFor('(rr.crew.carts[0].wear ?? 0) === 0', 40, 250);
      const w = (await b.ev(cart0)).wear;
      check(w === 0, `playing the damage spots clears the wear (${w}; ${JSON.stringify(await b.ev('window.__gbot'))})`);
      await sleep(4000); if (await b.ev("[...document.querySelectorAll('.garage-overlay')].some(e => e.style.display !== 'none')")) await tap(b, 'Escape');
      await sleep(600);
      const dentsOff = await dents();
      check(wearTone(w) === 'ok' && dentsOff < dentsOn, `the cart is LIKE NEW: the dents go (draw range ${dentsOn} -> ${dentsOff})`);
    } finally { await noErrors(pages); await b.close(); }
  },
  async turbo(port) {
    // fb4 games: the cart starts the shift parked at the pump with under half a tank (RR_DEV carts), so the pump serves it
    // and no other (driving laps to burn gas used to park it beside the pump, where the other cart was nearer)
    const seat = await devCrew(base, presetSave('club4'), { name: 'Turbo', carts: [{ fuel: 0.45, wear: 0 }] });
    const b = await openPage(port, base, { seat, tier: 'low' }); const pages = [b];
    try {
      await openRange(b);
      log(`    fuel ${(await b.ev(cart0)).fuel}`);
      await walkTo(b, 33, 9.2); await sleep(400);
      const fov0 = await b.ev('rr.camera.fov');
      await tap(b, 'KeyE'); await b.waitFor(overlayOpen, 3); await garageBot(b, 'key', 'gas');   // a steady W / S rhythm: the pressure stays green
      const fueled = await b.waitFor("rr.crew.carts[0].fuel == null", 30, 200);
      check(!!fueled, `a steady pump fills the tank (${JSON.stringify(await b.ev('window.__gbot'))}; cart ${JSON.stringify(await b.ev(cart0))}; ${JSON.stringify(await b.ev("__sw.ev.filter(e => e.t === 'fueled')"))})`);
      const boost = await b.waitFor('(rr.crew.carts[0].boost ?? 0) > 0 && rr.crew.carts[0].boost', 3, 100);
      if (!check(!!boost, `the fill is PERFECT: TURBO ${boost} s`)) return;
      await sleep(3500); if (await b.ev("[...document.querySelectorAll('.garage-overlay')].some(e => e.style.display !== 'none')")) await tap(b, 'Escape');
      check(await board(b), 'E boards the cart');
      await down(b, 'KeyW'); await sleep(1500);
      const fovT = await b.ev('rr.camera.fov'); const on = await b.ev('(rr.crew.carts[0].boost ?? 0)');
      await up(b, 'KeyW');
      check(fovT - fov0 > 4, `TURBO widens the chase cam: fov ${fov0.toFixed(1)} -> ${fovT.toFixed(1)} (boost ${on} s left)`);
      await b.waitFor('!(rr.crew.carts[0].boost > 0)', 15, 250); await sleep(2500);
      const fov1 = await b.ev('rr.camera.fov');
      check(Math.abs(fov1 - fov0) < 0.6, `and eases back after: fov ${fov1.toFixed(1)}`);
    } finally { await noErrors(pages); await b.close(); }
  },
  async shop(port) {
    // 1. keyboard: a cart at the pump, a third of a tank, beat up (four spots): the pump, then every spot
    const save = presetSave('club4');
    const solo = async (dev, name) => {
      const seat = await devCrew(base, save, { name, carts: [{ fuel: 0.3, wear: 0.95 }] });
      const b = await openPage(port, base, { seat, tier: 'low' });
      try {
        if (dev === 'pad') await fakePad(b);
        await openRange(b);
        const c0 = await b.ev(cart0); log(`    ${dev}: cart fuel ${c0.fuel}, wear ${c0.wear}`);
        await walkTo(b, 33, 9.2); await sleep(500);
        if (dev === 'pad') await padTap(b, BTN_X); else await tap(b, 'KeyE');
        if (!check(!!await b.waitFor(overlayOpen, 3), `${dev}: Interact at the pump opens the shop`)) return;
        await sleep(500); if (dev === 'key') await shopShot(b, 'menu');
        const t0 = Date.now(); await garageBot(b, dev, 'gas');
        await sleep(2200); await shopShot(b, `pump-${dev}`);
        const full = await b.waitFor('rr.crew.carts[0].fuel == null', 20, 100); const tGas = (Date.now() - t0) / 1000;
        const gb = await b.ev('window.__gbot');
        check(!!full, `${dev}: the pump fills the tank in ${tGas.toFixed(1)} s (${gb.strokes} strokes, kicked off ${gb.kickT.toFixed(1)} s)`);
        check(tGas < 12, `${dev}: a fill takes seconds`);
        check(!!await b.waitFor('(rr.crew.carts[0].boost ?? 0) > 0', 3, 100), `${dev}: a steady rhythm is a PERFECT fill (TURBO)`);
        // the card says FULL, then goes on to the repair by itself (the cart still needs it)
        const t1 = Date.now(); let shot = 0;
        await b.waitFor("rr.garage.debug()?.stage === 'fix'", 6, 100); await garageBot(b, dev);
        for (let i = 0; i < 160 && ((await b.ev(cart0)).wear ?? 0) > 0; i++) {
          const d = await b.ev('rr.garage.debug()');
          if (dev === 'key' && d?.kind && !(shot & (1 << ['dent', 'bolt', 'tire'].indexOf(d.kind)))) { await sleep(250); await shopShot(b, `fix-${d.kind}`); shot |= 1 << ['dent', 'bolt', 'tire'].indexOf(d.kind); }
          await sleep(250);
        }
        const tFix = (Date.now() - t1) / 1000, kinds = (await b.ev('window.__gbot')).kinds;
        check((await b.ev(cart0)).wear === 0, `${dev}: four damage spots fixed in ${tFix.toFixed(1)} s (${kinds.join(', ')})`);
        check(new Set(kinds).size === 3, `${dev}: a beat-up cart is a dent, a bolt and a tire`);
        check(!!await b.waitFor("rr.garage.debug()?.stage === 'done' || !rr.garage.isOpen", 3), `${dev}: the card says ALL TIGHT once the server agrees`);
        if (dev === 'key') await shopShot(b, 'done');
        await sleep(3500); check(!(await b.ev(overlayOpen)), `${dev}: and closes when there is nothing left to do`);
      } finally { await noErrors([b]); await b.close(); }
    };
    await solo('key', 'Kay'); await solo('pad', 'Pat');
    // 3. a crew of two on one beat-up cart: each takes a spot of their own, and it goes faster than one
    const sa = await devCrew(base, save, { name: 'Ana', carts: [{ fuel: 1, wear: 0.95 }] }), sb = await joinSeat(base, sa.code, 'Bea');
    const A = await openPage(port, base, { seat: sa, tier: 'low' }), B = await openPage(port, base, { seat: sb, tier: 'low' });
    try {
      await fakePad(B);
      await openRange(A); await B.waitFor("rr.crew.phase === 'shift'", 10); await sleep(2000); await clearCards(B);
      await walkTo(A, 32.2, 9.2); await walkTo(B, 33.8, 9.2); await sleep(600);
      await tap(A, 'KeyE'); await padTap(B, BTN_X);
      check(!!await A.waitFor(overlayOpen, 3) && !!await B.waitFor(overlayOpen, 3), 'two Rats open the shop on one cart');
      await sleep(400);
      const t0 = Date.now(); await garageBot(A, 'key'); await garageBot(B, 'pad');
      const by = new Set(), apart = []; let shot = false;
      for (let i = 0; i < 120 && ((await A.ev(cart0)).wear ?? 0) > 0; i++) {
        const rep = await A.ev('rr.crew.carts[0].rep ?? null'); for (const id of rep?.by ?? []) if (id) by.add(id);
        const sp = [await A.ev('rr.garage.debug()?.spot'), await B.ev('rr.garage.debug()?.spot')];
        // fb4-qa: only while two or more spots are open: on the last one both Rats share it by design (garagegames pickSpot)
        const open = (rep?.prog ?? []).filter(p => p < 3 - 1e-9).length;
        if (sp[0] >= 0 && sp[1] >= 0 && open >= 2) apart.push(sp[0] !== sp[1]);
        if (!shot && i >= 6 && rep?.by?.filter(Boolean).length >= 2) { shot = true; await shopShot(A, 'coop'); }
        await sleep(250);
      }
      const t = (Date.now() - t0) / 1000;
      check((await A.ev(cart0)).wear === 0, `two Rats fix a beat-up cart in ${t.toFixed(1)} s`);
      check(by.size === 2, `both Rats did steps on it (${[...by].join(', ')})`);
      check(apart.filter(Boolean).length > apart.length / 2, `mostly each on a spot of their own (${apart.filter(Boolean).length} of ${apart.length} looks)`);
    } finally { await noErrors([A, B]); await A.close(); await B.close(); }
  },
  async crew(port) {
    const save = presetSave('club4'); save.up = { ...save.up, hardhat: 1, mattress: 1, suit: 1, knife: 1 }; save.cash = Math.max(save.cash, 200000);   // fb4-tools: knives are a buy
    const sa = await devCrew(base, save, { name: 'Ana' });
    const sb = await joinSeat(base, sa.code, 'Bea'), sc = await joinSeat(base, sa.code, 'Cal');
    const A = await openPage(port, base, { seat: sa, tier: 'low' }), B = await openPage(port, base, { seat: sb, tier: 'low' });
    let C = await openPage(port, base, { seat: sc, tier: 'low' });
    const pages = [A, B, C];
    try {
      check(!!await A.waitFor('rr.crew.players.filter(p => p.online).length === 3', 15), 'three seats are on the crew');
      await openRange(A); await B.waitFor("rr.crew.phase === 'shift'", 10); await sleep(2000); await clearCards(B); await clearCards(C);
      // B faces C at 1.2 m with the knife out, nothing in reach to pick up, and swings (a click)
      await walkTo(C, 0, -12); await walkTo(B, 0, -10.8); await B.ev('rr.me.yaw = 0, true'); await sleep(800);
      await toHand(B, 'hands');   // fb4-tools: Q to the empty-hand slot (collection -> washer -> hands)
      check((await B.st()).hand === 'hands', `B holds the knife (${(await B.st()).hand})`);
      // fb4-tools (fb3-rev): a crewmate sees the knife in B's hand, third person
      const seen = await A.ev(`(() => { const o = rr.others.get(${JSON.stringify(sb.p)}); return o ? { carry: o.person.carry, shown: !!o.person.parts.karambit.visible, std: !!o.person.parts.knife.visible } : null; })()`);
      check(seen?.carry === 'karambit' && seen.shown && !seen.std, `A sees the karambit in B's hand (fb4-knife2: an old save's knife) (${JSON.stringify(seen)})`);
      await B.ev('window.__knocks = []; true');
      await C.ev(`window.__knocks = []; (() => { const s = rr.link; })(), true`);
      await click(B); await sleep(1200);
      const cState = await C.ev('({ down: rr.me.down ?? 0 })');
      const heard = await C.ev(`__sw.ev.filter(e => e.t === 'knife' || e.t === 'knock').map(e => e.t + ':' + (e.armour ?? '') + ':' + (e.id === rr.me.id ? 'me' : e.id ?? '-'))`);
      log(`    C heard: ${heard.join(', ')}`);
      check(heard.some(h => h.startsWith('knife:') && h.endsWith(':me')), "B's knife swing lands on C (the server names C)");
      check(heard.some(h => /^knock:(clang|suit):me$/.test(h)), 'the hit comes through the armour as a CLANG');
      const evs = await A.ev('JSON.stringify(rr.crew.players.map(p => [p.name, p.down ?? 0]))');
      log(`    after the swing: C down ${cState.down}, crew ${evs}`);
      check(!(cState.down > 0), 'the suit of armour keeps C on its feet (CLANG, no fall)');
      await sleep(7000);   // past the suit's 6 s window
      // A buys mid-shift; B sees the crew-wide tier
      await tap(A, 'Tab'); await sleep(700);
      const id = await findRevealTile(A);
      const lv = await B.ev(`rr.crew.up?.[${JSON.stringify(id)}] ?? 0`);
      if (check(!!id, `A finds a tier to buy (${id})`)) {
        await clickEl(A, `#store [data-buy="${id}"]`);
        check(!!await B.waitFor(`(rr.crew.up?.[${JSON.stringify(id)}] ?? 0) > ${lv}`, 4), `B's page shows the crew-wide ${id} tier`);
        check(!!await B.waitFor('(window.__upgrades?.beaconT ?? 0) > 0', 8, 100), "the beacon lights on B's page too");
      }
      await tap(A, 'Escape'); await sleep(500);
      // C leaves mid-shift (the tab closes) and rejoins on the same seat
      const cId = sc.p; await C.close(); await sleep(6000);
      const offline = await A.ev(`!rr.crew.players.find(p => p.id === ${JSON.stringify(cId)})?.online`);
      log(`    C offline on A's page after closing: ${offline}`);
      C = await openPage(port, base, { seat: sc, tier: 'low' }); pages[2] = C;
      const back = await C.waitFor(`rr.crew.phase === 'shift' && rr.me.id === ${JSON.stringify(cId)}`, 10);
      log(`    C after reopening: ${await C.ev('JSON.stringify({ phase: rr.crew.phase, me: rr.me.id })')}`);
      check(!!back, 'C rejoins mid-shift on the same seat');
      check(!!await A.waitFor(`!!rr.crew.players.find(p => p.id === ${JSON.stringify(cId)})?.online`, 5), "A's page shows C back on");
      // the shift runs out; everyone presses Next shift
      const left = await A.ev('rr.crew.shiftSecs - rr.crew.shiftT');
      const ended = await A.waitFor("rr.crew.phase === 'report'", left + 40, 500);
      if (!check(!!ended, 'the shift ends with three on the crew')) return;
      await sleep(4000);
      // all three at once, as a sofa crew: Sign when the card is done, then Ready (cdpkit reportNext)
      const presses = await Promise.all([A, B, C].map(P => reportNext(P, 90)));
      presses.forEach((p, i) => log(`    ${'ABC'[i]} pressed ${p.join(' > ')}`));
      const ready = await A.ev('JSON.stringify({ ready: rr.crew.readyIn, phase: rr.crew.phase })'); log(`    ready state ${ready}`);
      check(!!await A.waitFor("rr.crew.phase === 'shift'", 40, 500), 'the morning starts once the crew is ready');
      await sleep(5000);
      check((await A.ev('rr.crew.players.filter(p => p.online).length')) === 3, 'all three are on in the morning');
    } finally { await noErrors(pages); for (const p of pages) await p.close().catch(() => {}); }
  },
  async padknife(port) {
    const save = { ...presetSave('club4'), v: 6 }; save.up = { ...save.up, knife: 1 };   // fb4-tools: knives are a buy; fb4-knife2: a v6 save's tier 1 is the standard knife
    const b = await openPage(port, base, { save, tier: 'low' }); const pages = [b];
    try {
      await openRange(b); await fakePad(b); await walkTo(b, 0, -14); await clearCards(b);
      // fb4 answers: R3 pulls the knife out (Call of Duty style), R3 again puts it away; Y never reaches it
      await padTap(b, BTN_R3); await sleep(500);
      check((await b.st()).hand === 'hands', `R3: the knife is out (${(await b.st()).hand})`);
      await sleep(300); const kp = await b.ev("document.getElementById('prompt')?.textContent ?? ''");
      log(`    the knife's prompt: "${kp}"`);
      check(/RT swing the knife · R-click put it away/.test(kp), 'the prompt names RT and R3 (R-click), and the standard knife');
      const model = await b.ev('rr.knifeView.tier');
      check(model === 1, `first person: the standard knife's model (tier ${model})`);
      await shot(b, 'fb4-answers-knife-pad');
      await padTap(b, BTN_R3); await sleep(500); const away = (await b.st()).hand;
      await padTap(b, 3); await sleep(500); const y1 = (await b.st()).hand;
      await padTap(b, 3); await sleep(500); const y2 = (await b.st()).hand;
      log(`    R3 again: ${away}; Y, Y: ${y1}, ${y2}`);
      check(away === 'gear' && y1 === 'washer' && y2 === 'gear', 'R3 again puts it away; Y swaps collection and the washer only');
      await padTap(b, 3); await sleep(400); await padTap(b, BTN_R3); await sleep(400); await padTap(b, BTN_R3); await sleep(500);
      check((await b.st()).hand === 'washer', `out from the washer, R3 goes back to the washer (${(await b.st()).hand})`);
      await padTap(b, 3); await sleep(400); await padTap(b, BTN_R3); await sleep(500);
      check((await b.st()).hand === 'hands', `the knife is out (${(await b.st()).hand})`);
      const swings = () => b.ev("__sw.ev.filter(e => e.t === 'knife' && e.by === rr.me.id).length");
      // fb4 controls: Ⓧ held at the chute fills (Interact works fixed things), never also a swing
      const fp = await b.ev("import('/js/layout.js').then(L => [L.FILL_POINT.x, L.FILL_POINT.z])");
      await walkTo(b, fp[0], fp[1]); await sleep(600);
      const k0 = await swings();
      log(`    prompt at the chute: "${await b.ev("document.getElementById('prompt')?.textContent ?? ''")}"`);
      await padBtn(b, BTN_X, true); await sleep(900);
      const filling = await b.ev('(rr.crew.filling ?? []).includes(rr.me.id)');
      await padBtn(b, BTN_X, false); await sleep(1500);
      log(`    at the chute: filling ${filling}, swings ${await swings() - k0}`);
      check(filling && (await swings()) === k0, 'X held at the chute fills, with no knife swing');
      check(!await b.ev('(rr.crew.filling ?? []).includes(rr.me.id)'), 'letting go of X stops the fill');
      // RT in the open with nothing in reach: the knife swings (the control)
      await walkTo(b, 0, -14); await sleep(1500);
      const k1 = await swings(); await padTap(b, BTN_RT); await sleep(1000);
      check((await swings()) === k1 + 1, `RT in the open swings the knife (${(await swings()) - k1})`);
    } finally { await noErrors(pages); await b.close(); }
  },
  async boss(port) {
    const save = presetSave('club4'); save.mowe = { tame: false, lost: 0, encore: false, pack: true, beat: false, memo: null };
    const b = await openPage(port, base, { save, tier: 'low' }); const pages = [b];
    try {
      await openRange(b);
      const left = await b.ev('rr.crew.shiftSecs - rr.crew.shiftT');
      const on = await b.waitFor("rr.crew.mower?.kind === 'boss' && rr.crew.mower.phase === 'hunt'", left, 500);
      if (!check(!!on, 'the MOW-E fight starts on the Club boss day')) return;
      const prompt = () => b.ev("document.getElementById('prompt')?.textContent ?? ''");
      const seen = async ms => { const out = new Set(); for (let t = 0; t < ms; t += 250) { out.add(await prompt()); await sleep(250); } return [...out]; };
      await clearCards(b); await sleep(500);
      const foot = await seen(2000); log(`    on foot: ${JSON.stringify(foot)}`);
      check(foot.some(s => /washer out/i.test(s)), 'on foot, collecting, the prompt says washer out');
      check(await board(b), 'E boards the cart in the fight');
      const cart = await seen(2500); log(`    driving: ${JSON.stringify(cart)}`);
      check(!cart.some(s => /washer out/.test(s)), 'driving, no washer-out prompt');
      await tap(b, 'KeyE', 100); await sleep(1200);
      await walkTo(b, -12, -74); await b.waitFor('rr.me.diving', 6);
      const dive = await seen(2500); log(`    in the pond (diving ${await b.ev('rr.me.diving')}): ${JSON.stringify(dive)}`);
      check(await b.ev('!!rr.me.diving') && !dive.some(s => /washer out/.test(s)), 'diving, no washer-out prompt');
    } finally { await noErrors(pages); await b.close(); }
  },
  async float(port) {
    const b = await openPage(port, base, { preset: 'club4', tier: 'low' }); const pages = [b];
    try {
      await openRange(b);
      check(await b.ev('!!rr.crew.pond'), 'the pond has water');
      await walkTo(b, -12, -64);
      await down(b, 'Space');   // hold float as you walk in
      await walkTo(b, -12, -76);
      const wet = await b.waitFor('rr.me.diving', 6);
      if (!check(!!wet, 'walking into the pond goes under')) { await up(b, 'Space'); return; }
      const mine = "rr.crew.players.find(p => p.id === rr.me.id)";
      const y0 = await b.ev('rr.camera.position.y'); await sleep(2500);
      const s = [];
      for (let i = 0; i < 12; i++) { s.push(await b.ev(`({ y: rr.camera.position.y, air: ${mine}.air, p: document.getElementById('prompt')?.textContent ?? '' })`)); await sleep(250); }
      await up(b, 'Space');
      log(`    eye ${y0.toFixed(2)} -> ${s.at(-1).y.toFixed(2)}, air ${s[0].air} -> ${s.at(-1).air}, prompts ${JSON.stringify([...new Set(s.map(x => x.p))])}`);
      check(s.at(-1).y > -0.6, `held float keeps you at the top (eye ${s.at(-1).y.toFixed(2)} m; the bed is at -3)`);
      const breath = s.filter(x => x.p === 'Catching your breath');
      check(breath.length > 0, 'at the top the prompt says Catching your breath');
      check(s.at(-1).air >= s[0].air, `the air does not drain while you breathe (${s[0].air} -> ${s.at(-1).air})`);
    } finally { await noErrors(pages); await b.close(); }
  },
  async floatgrab(port) {
    // the card's treasure goal open: the morning's treasure roll always lands (crew.mjs rollTreasureToday)
    const save = presetSave('club4'); save.goals.done = save.goals.done.filter(g => g !== 'treasures'); save.goals.n.treasures = 0;
    const b = await openPage(port, base, { save, tier: 'low' }); const pages = [b];
    try {
      await openRange(b);
      const tr = await b.ev('rr.crew.pond?.treasure ? { x: rr.crew.pond.treasure.x, z: rr.crew.pond.treasure.z, id: rr.crew.pond.treasure.id } : null');
      if (!check(!!tr, `a treasure lies in the pond (${JSON.stringify(tr)})`)) return;
      await walkTo(b, -12, -64);
      await down(b, 'Space');   // float up as you go in, and stay at the top over the treasure
      await walkTo(b, tr.x, tr.z); await b.waitFor('rr.me.diving', 6); await sleep(3000);
      const prompt = await b.ev("document.getElementById('prompt')?.textContent ?? ''"); log(`    afloat over it: "${prompt}", eye ${(await b.ev('rr.camera.position.y')).toFixed(2)}`);
      check(/^E\s+Take the/.test(prompt), 'floating over the treasure, the prompt offers it on E (fb4 answers: Interact, like the chest)');
      await click(b); await sleep(1200);
      check(!await b.ev('!!rr.crew.players.find(p => p.id === rr.me.id)?.treasure'), 'a click (Use) does not take it');
      await tap(b, 'KeyE');
      const got = await b.waitFor('!!rr.crew.players.find(p => p.id === rr.me.id)?.treasure', 4);
      await up(b, 'Space');
      check(!!got, 'E while floating takes it');
    } finally { await noErrors(pages); await b.close(); }
  },
  // fb4 controls: Gary's chest is Interact's (design/controls.md "One rule"). Under the pond at the chest a click does not
  // open it; E does, and the chest lane's skill check (chestcheck.js) takes the screen.
  async chest(port) {
    const save = presetSave('club4'); save.caveChests = 0;
    const b = await openPage(port, base, { save, tier: 'low' }); const pages = [b];
    try {
      await openRange(b);
      if (!check(await b.ev('!!rr.crew.pond?.cave?.chest'), 'Gary\'s chest is in the Grotto')) return;
      const C = await b.ev("import('/js/cave.js').then(M => ({ t: M.CAVE.TUNNEL, ch: M.CAVE.CHEST }))");
      await walkTo(b, -12, -64); await b.waitFor('rr.me.diving', 6);   // into the pond, east through the mouth and the tunnel, to the chest
      for (const [x, z] of [[C.t.x0 - 3, C.t.z], [C.t.x0 + 1, C.t.z], [C.t.x1, C.t.z], [C.ch.x - 0.8, C.ch.z]]) await walkTo(b, x, z);
      await sleep(1500);
      const pr = await b.ev("document.getElementById('prompt')?.textContent ?? ''");
      log(`    at the chest: "${pr}"`);
      check(/E\s+Open the chest/.test(pr), 'the prompt names E for the chest');
      await click(b); await sleep(1200);
      check(!await b.ev('rr.chestCheck.isOpen || !!rr.crew.pond?.cave?.check'), 'a click does not open it');
      await tap(b, 'KeyE');
      check(!!await b.waitFor('rr.chestCheck.isOpen', 4), 'E opens it: the skill check takes the screen');
    } finally { await noErrors(pages); await b.close(); }
  },
  // fb4-tools: the three hand slots (design/fb4-tools.md). Muni day 3, no backpack: Q cycles collection <-> empty hands; at
  // the wand station Q grabs the hosed wand and puts it back; empty hands never pick up (the push picker stops scooping);
  // the Knives row is bought through the shop; the standard knife out is ~17 % faster than collecting (fb4-knife2).
  async hands(port) {
    const save = presetSave('muni3'); save.up = { ...save.up, knife: 0 }; save.cash = Math.max(save.cash, 5000);
    const b = await openPage(port, base, { save, tier: 'low' }); const pages = [b];
    const hand = async () => (await b.st()).hand;
    const toast = () => b.ev("document.getElementById('toast')?.textContent ?? ''");
    const prompt = () => b.ev("document.getElementById('prompt')?.textContent ?? ''");
    const pocket = () => b.ev('rr.me.pocket ?? 0');
    const run = async ms => { await b.ev('rr.me.yaw = 0, rr.me.pitch = 0, true'); const p0 = await b.ev('[rr.me.x, rr.me.z]'); await holdKeys(b, ['KeyW'], ms); await sleep(200); const p1 = await b.ev('[rr.me.x, rr.me.z]'); return Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); };
    try {
      await openRange(b);
      check(await hand() === 'gear', `collection is the default slot (${await hand()})`);
      await walkTo(b, 0, -8); await sleep(400);
      // fb4 controls: a slot exists once owned. No backpack, no knife: Q and 3 leave you collecting.
      await tap(b, 'KeyQ'); await sleep(400); const h1 = await hand();
      await tap(b, 'Digit3'); await sleep(400); const h2 = await hand();
      const t0 = await toast(); await tap(b, 'KeyV'); await sleep(400); const h3 = await hand(), t3 = await toast();
      check(h1 === 'gear' && h2 === 'gear' && h3 === 'gear', `nothing bought: Q, 3 and V keep collecting (${h1}, ${h2}, ${h3})`);
      check(t3 === t0 || !/Karambit|knife/i.test(t3), `no knife: V says nothing (toast "${t3}")`);
      // speed: collecting here, then with the knife out once the shop sells knives (away from the station's wet ground)
      await walkTo(b, 0, -6);
      const plain = await run(1500);
      const ws = await b.ev("import('/js/sim.js').then(S => [S.WASH.STATION.x, S.WASH.STATION.z])");
      await walkTo(b, ws[0] - 1.2, ws[1]); await sleep(400);
      const pw = await prompt();
      await tap(b, 'KeyE'); await sleep(500); const hw = await b.st();
      const pb = await prompt();
      await rightClick(b); await sleep(500); const hb = await hand();
      log(`    at the station: "${pw}" / "${pb}"`);
      check(hw.hand === 'washer' && hw.wand && hb === 'gear', `at the wand station E grabs the wand, the right button puts it back (${hw.hand}, ${hb})`);
      check(/^E\s+Grab the pressure washer/.test(pw) && /^E\s+Put the washer back/.test(pb), 'the station prompt names E');
      // buy knives in the shop (fb4-knife2: the standard knife; the karambit tier is locked till Tiered)
      await walkTo(b, 0, -6);
      await tap(b, 'Tab'); await sleep(700);
      let found = false; for (let i = 0; i < 8 && !found; i++) { found = await b.ev(`!!document.querySelector('#store [data-buy="knife"]')`); if (!found) { await tap(b, 'KeyE'); await sleep(350); } }
      const desc = await b.ev(`document.querySelector('#store [data-buy="knife"]')?.textContent ?? ''`);
      log(`    the Knives tile: "${desc.replace(/\s+/g, ' ').trim()}"`);
      check(/A knife each/.test(desc) && /17%/.test(desc) && !/karambit/i.test(desc), 'the tile sells the standard knife first');
      check(found && await clickEl(b, '#store [data-buy="knife"]'), 'the Knives tile is in the shop before the backpack');
      check(!!await b.waitFor('(rr.crew.up?.knife ?? 0) === 1', 4), 'buying it gives the crew knives');
      await sleep(800); const after = (await b.ev(`document.querySelector('#store [data-buy="knife"]')?.textContent ?? ''`)).replace(/\s+/g, ' ').trim();
      log(`    the Knives tile after: "${after}"`);
      check(/karambit/i.test(after) && /Tiered/.test(after), 'next on the tile: the karambit, locked till Tiered');
      await shot(b, 'fb4-knife2-shop-muni');
      await tap(b, 'Escape'); await sleep(600); await clearCards(b);
      await walkTo(b, 0, -6);
      const toastIs = re => b.waitFor(`${re}.test(document.getElementById('toast')?.textContent ?? '')`, 5);   // a boots line may be up first
      await tap(b, 'KeyQ'); await sleep(400); const q0 = await hand();
      await tap(b, 'KeyV'); const t1 = await toastIs(/Knife out/), k1 = await hand();
      await sleep(300); const kp = await prompt(); log(`    the knife's prompt: "${kp}"`);
      check(/Click swing the knife · V put it away/.test(kp), 'the prompt names Click and V, and the standard knife');
      await shot(b, 'fb4-answers-knife-keys');
      await tap(b, 'KeyV'); await sleep(400); const v2 = await hand();
      check(q0 === 'gear' && v2 === 'gear', `Q never reaches the knife (${q0}); V again puts it away (${v2})`);
      await tap(b, 'KeyV'); await sleep(400);
      await tap(b, 'Digit1'); const t2 = await toastIs(/Push picker out/), k2 = await hand();
      await tap(b, 'Digit3'); await sleep(400); const k3 = await hand();
      await tap(b, 'Digit2'); await sleep(400); const k4 = await hand();
      const wheel = async dy => { await b.page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 400, y: 300, deltaX: 0, deltaY: dy }); await sleep(400); return hand(); };
      const w1 = await wheel(120), w2 = await wheel(-120);
      log(`    knives: Q ${k1} "${t1}", 1 ${k2} "${t2}", 3 ${k3}, 2 ${k4}; wheel down ${w1}, up ${w2}`);
      check(k1 === 'hands' && k2 === 'gear' && k3 === 'hands' && k4 === 'hands', 'with knives: V takes the knife out, 1 and 3 pick, 2 (no backpack) does nothing');
      check(!!t1 && !!t2, 'a short line names each new slot');
      check(w1 === 'gear' && w2 === 'gear', `the mouse wheel leaves the knife for collection and never picks it (${w1}, ${w2})`);
      await tap(b, 'Digit3'); await sleep(300);
      // the knife on top of balls: no pick-up, no scoop; collecting again, the push picker scoops them
      const ball = await b.ev(`(() => { let best = null, bd = 1e9; for (const x of rr.balls.values()) { if (!x.rest || x.sunk || x.creek || x.hidden || x.kind === 'one' || x.y > 0.3) continue; const d = Math.hypot(x.x - rr.me.x, x.z - rr.me.z); if (d < bd) { bd = d; best = [x.x, x.z]; } } return best; })()`);
      if (check(!!ball, `a ball lies on the range (${JSON.stringify(ball)})`)) {
        const n0 = await pocket(); await walkTo(b, ball[0], ball[1]); await sleep(4200);   // past the knife's 4 s just-out hint
        const pr = await prompt(); await click(b); await sleep(900); const n1 = await pocket();
        log(`    the knife on the ball: pocket ${n0} -> ${n1}, prompt "${pr}"`);
        check(await hand() === 'hands' && n1 === n0, 'the knife out: no pick-up');
        check(/Switch to collecting/.test(pr), 'the prompt says how to pick up');
        await tap(b, 'Digit1'); await sleep(300); await walkTo(b, ball[0] + 0.3, ball[1] - 0.6); await b.waitFor(`(rr.me.pocket ?? 0) > ${n1}`, 4); const n2 = await pocket();
        log(`    collecting: pocket ${n1} -> ${n2}`);
        check(n2 > n1, 'collecting: the picker scoops it');
      }
      await walkTo(b, 0, -6); await toHand(b, 'hands'); await sleep(300);
      const blade = await b.ev("!!rr.camera.getObjectByName('knife')?.visible"), model = await b.ev('rr.knifeView.tier');
      const fast = await run(1500);
      log(`    1.5 s of W: collecting ${plain.toFixed(2)} m, knife ${fast.toFixed(2)} m (x${(fast / plain).toFixed(3)}), model tier ${model}`);
      check(blade && model === 1, 'the standard knife shows in first person');
      check(fast / plain > 1.12 && fast / plain < 1.2, 'the standard knife out runs ~17 % faster');
      await toHand(b, 'gear'); await sleep(300);
      check(!await b.ev("!!rr.camera.getObjectByName('knife')?.visible"), 'collecting: no knife in view');
    } finally { await noErrors(pages); await b.close(); }
  },
  // fb4-tools: with the backpack and knives, Q cycles collection -> washer -> hands -> collection; then the looking-down
  // shot of your own feet (design/shots/fb4-tools-feet.jpg).
  async handspack(port) {
    const save = presetSave('club4'); save.up = { ...save.up, knife: 1 };   // fb4-knife2: an old (v5) save that bought the knife
    const b = await openPage(port, base, { save, tier: 'low' }); const pages = [b];
    try {
      await openRange(b); await walkTo(b, 0, -8); await sleep(1500); await clearCards(b);
      check(await b.ev('rr.crew.up?.knife') === 2, `the old save's knife loads as the karambit (up.knife ${await b.ev('rr.crew.up?.knife')})`);
      log(`    before: ${JSON.stringify(await b.st())}`);
      const seq = [(await b.st()).hand]; for (let i = 0; i < 3; i++) { await tap(b, 'KeyQ'); await sleep(500); const s = await b.st(); seq.push(s.hand + (s.wand ? '+wand' : '') + (await b.ev("rr.camera.getObjectByName('knife')?.visible") ? '+blade' : '')); }
      log(`    Q x3: ${seq.join(' > ')}`);
      check(seq.join(' > ') === 'gear > washer+wand > gear > washer+wand', 'the backpack: Q swaps collection <-> washer (fb4 answers: the knife is V)');
      await tap(b, 'KeyV'); await sleep(500); const kv = await b.st();
      const blade = await b.ev("rr.camera.getObjectByName('knife')?.visible");
      await tap(b, 'KeyV'); await sleep(500); const back = await b.st();
      log(`    V: ${kv.hand} (blade ${blade}), V: ${back.hand}`);
      check(kv.hand === 'hands' && blade && back.hand === 'washer', 'V: the knife out from the washer, V: back to the washer');
      // fb4-knife2: the karambit runs ~22 % faster than collecting
      const run = async ms => { await b.ev('rr.me.yaw = 0, rr.me.pitch = 0, true'); const p0 = await b.ev('[rr.me.x, rr.me.z]'); await holdKeys(b, ['KeyW'], ms); await sleep(200); const p1 = await b.ev('[rr.me.x, rr.me.z]'); return Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); };
      await toHand(b, 'gear'); await walkTo(b, 0, -4); const plain = await run(1500);
      await walkTo(b, 0, -4); await toHand(b, 'hands'); await sleep(300); const model = await b.ev('rr.knifeView.tier'), fast = await run(1500);
      log(`    1.5 s of W: collecting ${plain.toFixed(2)} m, karambit ${fast.toFixed(2)} m (x${(fast / plain).toFixed(3)}), model tier ${model}`);
      check(model === 2, 'the karambit shows in first person');
      check(fast / plain > 1.19 && fast / plain < 1.26, 'the karambit out runs ~22 % faster');
      await toHand(b, 'washer');
      await board(b); const inCart = await b.st(); await tap(b, 'KeyE', 100); await sleep(1500);
      check(inCart.driving && (await b.st()).hand === 'gear', `out of the cart you are collecting (${(await b.st()).hand})`);
      // your own feet, looking straight down and nearly so
      await walkTo(b, 2, -10); await b.ev('rr.me.yaw = 0, true');
      for (const [pitch, name] of [[-1.05, 'feet'], [-0.9, 'feet-glance']])  {   // fb4 controls: -1.05 is the lowest look now
        await b.ev(`rr.me.pitch = ${pitch}, true`); await sleep(700);
        const shot = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 55, clip: { x: 0, y: 0, width: 1920, height: 1080, scale: 0.5 } });
        writeFileSync(`design/shots/fb4-tools-${name}.jpg`, Buffer.from(shot.data, 'base64'));
      }
      const boots = await b.ev(`(() => { const m = []; rr.scene.traverse(o => { if (o.isMesh && o.visible && o.geometry?.attributes?.color && o.parent && o.scale.x > 1.1 && o.scale.x < 1.2 && o.position.y === 0) m.push([o.position.x - rr.me.x, o.position.z - rr.me.z]); }); return m; })()`);
      log(`    boots (dx, dz from me): ${JSON.stringify(boots.map(p => p.map(v => +v.toFixed(2))))}`);
      const mine = boots.filter(([dx, dz]) => Math.hypot(dx, dz) < 1.5);   // other boot-shaped meshes (a mate's prints, props) stand further off
      check(mine.length === 2 && mine.every(([dx, dz]) => Math.hypot(dx, dz) < 0.25), 'looking down, your boots stand just under you');
    } finally { await noErrors(pages); await b.close(); }
  },
  // fb4-tools: the MOW-E fight, two ways. Solo on the base nozzle the gunk slap plays (fb3-rev: it never did); with two
  // seats, a knife swing inside the fight's no-knock window is a whiff, as a golf ball would be.
  async bossknife(port) {
    const save = { ...presetSave('club4'), v: 6 }; save.mowe = { tame: false, lost: 0, encore: false, pack: true, beat: false, memo: null }; save.up = { ...save.up, wand: 0, knife: 1 };   // fb4-knife2: v6, the standard knife
    const sa = await devCrew(base, save, { name: 'Ana' });
    const A = await openPage(port, base, { seat: sa, tier: 'low' }); const pages = [A];
    try {
      await openRange(A);
      const left = await A.ev('rr.crew.shiftSecs - rr.crew.shiftT');
      if (!check(!!await A.waitFor("rr.crew.mower?.kind === 'boss' && rr.crew.mower.phase === 'hunt'", left, 500), 'the MOW-E fight starts')) return;
      await clearCards(A); await toHand(A, 'washer');
      const s0 = await A.ev('rr.mowe.splats'), g0 = await A.ev('rr.crew.mower.gunk');
      await mouse(A, 'mousePressed');
      for (let t = 0; t < 60; t++) {   // 15 s: stay 4 m off MOW-E and aim at it
        await A.ev(`(() => { const m = rr.crew.mower, me = rr.me; if (!m) return; const dx = me.x - m.x, dz = me.z - m.z, d = Math.hypot(dx, dz) || 1; me.x = m.x + dx / d * 4; me.z = m.z + dz / d * 4; me.yaw = Math.atan2(-(m.x - me.x), -(m.z - me.z)); me.pitch = Math.atan2(0.9 - 1.65, 4); })()`);
        await sleep(250);
      }
      await mouse(A, 'mouseReleased');
      const s1 = await A.ev('rr.mowe.splats'), g1 = await A.ev('rr.crew.mower?.gunk ?? 0');
      log(`    solo, base nozzle, 15 s of spray: gunk ${g0.toFixed(3)} -> ${g1.toFixed(3)}, splats ${s0} -> ${s1}`);
      check(g1 < g0 - 0.03 && s1 > s0, 'solo: the gunk slap plays');
      // a second seat joins mid-fight; A's knife at B inside the fight's no-knock window is a whiff
      const sb = await joinSeat(base, sa.code, 'Bea'); const B = await openPage(port, base, { seat: sb, tier: 'low' }); pages.push(B);
      await B.waitFor("rr.crew.phase === 'shift'", 10); await sleep(2500); await clearCards(B);
      if (!check(await A.ev("rr.crew.mower?.kind === 'boss' && rr.crew.mower.phase === 'hunt'"), 'the fight is still on')) return;
      await toHand(A, 'hands');
      const spot = await A.ev('[rr.me.x, rr.me.z]');
      await walkTo(B, spot[0], spot[1] - 1.2); await A.ev('rr.me.yaw = 0, true'); await sleep(600);
      const reach = await A.ev(`import('/js/hand.js').then(H => { const b = rr.others.get(${JSON.stringify(sb.p)})?.to; return !!b && H.knifeReaches(rr.me, b); })`);
      check(reach, 'B stands where the knife reaches (so a miss is the window, not the aim)');
      await click(A); await sleep(1200);
      const heard = await A.ev(`__sw.ev.filter(e => e.t === 'knife' && e.by === rr.me.id).map(e => e.id ?? '-')`);
      const bDown = await B.ev('rr.me.down ?? 0');
      log(`    A's swings: ${JSON.stringify(heard)}, B down ${bDown}`);
      check(heard.length > 0 && heard.every(id => id === '-') && !(bDown > 0), 'mid-fight the knife whiffs (the no-knock window holds)');
    } finally { await noErrors(pages); for (const p of pages) await p.close().catch(() => {}); }
  },
  async dragon(port) {
    const pages = [];
    // rAF frame times over ms: [p50, p95] (the pass against the 8 s before it, CPU throttled 6x as on the Xbox)
    const frames = (P, ms) => P.ev(`new Promise(res => { const d = []; let l = performance.now(); const t0 = l; (function f(n) { d.push(n - l); l = n; if (n - t0 < ${ms}) requestAnimationFrame(f); else { d.sort((a, b) => a - b); res([d[Math.floor(d.length / 2)], d[Math.floor(d.length * 0.95)]].map(x => +x.toFixed(1))); } })(l); })`, ms + 20000);
    try {
      for (const [preset, tag] of [['muni4', 'muni'], ['club4', 'club']]) {
        const sa = await devCrew(base, presetSave(preset), { name: 'Ana' }), sb = await joinSeat(base, sa.code, 'Bea');
        const A = await openPage(port, base, { seat: sa, tier: 'low' }); pages.push(A);
        const B = await openPage(port, base, { seat: sb, tier: 'low' }); pages.push(B);
        await openRange(A); await B.waitFor("rr.crew.phase === 'shift'", 15); await clearCards(A); await clearCards(B);
        if (tag === 'club') for (const P of [A, B]) { const at = await P.ev('[rr.me.x, rr.me.z]'); await walkTo(P, at[0], at[1] - 8); }   // out from under the wash shed's roof
        for (const P of [A, B]) await P.ev('(() => { rr.me.yaw = 0; return true; })()');   // facing downrange, as at a mat
        if (tag === 'club') {   // the perf check: one pass with A's CPU at 1/6, then the normal shots below
          await A.page.send('Emulation.setCPUThrottlingRate', { rate: 6 });
          const calm = await frames(A, 8000);
          await http('POST', base + '/api/dev/dragon', { code: sa.code, now: true });   // fb4 eggs: no growl here (the pass alone)
          await A.waitFor('rr.dragon?.live', 5, 50);
          const pass = await frames(A, 7500);
          await A.page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
          log(`    perf (6x CPU, low): 8 s before p50 ${calm[0]} / p95 ${calm[1]} ms; during the pass p50 ${pass[0]} / p95 ${pass[1]} ms`);
          check(pass[1] <= calm[1] * 1.25 + 4, `club: the pass costs no more than noise (p95 ${calm[1]} -> ${pass[1]} ms)`);
          await A.waitFor('!rr.dragon.on', 10, 200); await sleep(1500);
        }
        const r = await http('POST', base + '/api/dev/dragon', { code: sa.code });
        check(r.status === 200, `${tag}: the dev route forces a fly-by (${r.status})`);
        // fb4 eggs: the side line comes with the warning growl, DRAGON.WARN s before the pass
        const warned = await A.waitFor("/dragon/i.test(document.getElementById('feed')?.textContent ?? '')", 3, 50);
        const fed = await A.ev("document.getElementById('feed')?.textContent ?? ''");
        check(!!warned, `${tag}: the side feed says it with the growl ("${fed.slice(0, 60)}")`);
        const [la, lb] = await Promise.all([A.waitFor('rr.dragon?.live && rr.dragon.t', 9, 50), B.waitFor('rr.dragon?.live && rr.dragon.t', 9, 50)]);
        check(!!la && !!lb, `${tag}: both seats fly it`);
        const [ta, tb] = [await A.ev('rr.dragon.t'), await B.ev('rr.dragon.t')];
        check(Math.abs(ta - tb) < 0.6, `${tag}: at the same moment (A ${ta.toFixed(2)} s, B ${tb.toFixed(2)} s in)`);
        log(`    ${tag}: ${await A.ev('rr.dragon.tris')} triangles`);
        await A.waitFor('rr.dragon.t > 2.6', 6, 50); await shot(A, `fb4-dragon-${tag}-in`);
        await A.waitFor('rr.dragon.t > 4.3', 6, 50); await shot(A, `fb4-dragon-${tag}-mid`);
        {   // a full-size crop round it, to judge the face
          const at = await A.ev("(() => { const v = new rr.camera.position.constructor(); rr.scene.getObjectByName('dragon').getWorldPosition(v).project(rr.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z]; })()");
          if (at[2] < 1) { const x = Math.max(0, Math.min(1920 - 480, at[0] - 240)), y = Math.max(0, Math.min(1080 - 300, at[1] - 150));
            const { data } = await A.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 75, clip: { x, y, width: 480, height: 300, scale: 1 } });
            writeFileSync(`design/shots/fb4-dragon-${tag}-close.jpg`, Buffer.from(data, 'base64')); }
          log(`    ${tag}: on screen at ${at.map(n => n.toFixed(2)).join(', ')}`);
        }
        await A.waitFor('rr.dragon.t > 5.4', 6, 50); await shot(A, `fb4-dragon-${tag}-loop`); await shot(B, `fb4-dragon-${tag}-seatb`);
        const elsewhere = await A.ev("[...document.querySelectorAll('body *')].filter(el => !el.closest('#feed') && !el.children.length && el.offsetParent && /dragon/i.test(el.textContent)).map(el => el.id || el.className).join(',')");
        check(elsewhere === '', `${tag}: no other text about it on screen (${elsewhere})`);
        check((await A.ev('__centre.overlaps')) === 0, `${tag}: no centre-text overlaps`);
        const gone = await A.waitFor('!rr.dragon.on', 10, 200);
        const freed = await A.ev("JSON.stringify({ inScene: !!rr.scene.getObjectByName('dragon'), freed: rr.dragon.freed })");
        check(!!gone && freed === '{"inScene":false,"freed":10}', `${tag}: after the pass it is out of the scene, its 3 geometries and 7 materials disposed (${freed})`);
        await noErrors([A, B]); await A.close(); await B.close(); pages.length = 0;
      }
    } finally { for (const p of pages) await p.close().catch(() => {}); }
  },
  async eggs(port) {
    const pages = [];
    const frames = (P, ms) => P.ev(`new Promise(res => { const d = []; let l = performance.now(); const t0 = l; (function f(n) { d.push(n - l); l = n; if (n - t0 < ${ms}) requestAnimationFrame(f); else { d.sort((a, b) => a - b); res([d[Math.floor(d.length / 2)], d[Math.floor(d.length * 0.95)]].map(x => +x.toFixed(1))); } })(l); })`, ms + 20000);
    const feedOf = P => P.ev("document.getElementById('feed')?.textContent ?? ''");
    const eggsOf = P => P.ev("[...rr.balls.values()].filter(b => b.kind === 'egg').map(b => ({ id: b.id, x: +b.x.toFixed(1), z: +b.z.toFixed(1), rest: !!b.rest, left: b.until ? +((b.until - performance.now()) / 1000).toFixed(1) : null })).sort((a, b) => a.id - b.id)");
    // A full-size crop round the nearest egg (a 520 x 320 window of the 1920 x 1080 view).
    const closeShot = async (P, name) => {
      const at = await P.ev("(() => { const e = [...rr.balls.values()].filter(b => b.kind === 'egg' && b.rest).sort((a, b) => Math.hypot(a.x - rr.me.x, a.z - rr.me.z) - Math.hypot(b.x - rr.me.x, b.z - rr.me.z))[0]; if (!e) return null; const v = new rr.camera.position.constructor(e.x, 0.2, e.z).project(rr.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z]; })()");
      if (!at || at[2] >= 1) return false;
      const x = Math.max(0, Math.min(1920 - 520, at[0] - 260)), y = Math.max(0, Math.min(1080 - 320, at[1] - 200));
      const { data } = await P.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 80, clip: { x, y, width: 520, height: 320, scale: 1 } });
      writeFileSync(`design/shots/${name}.jpg`, Buffer.from(data, 'base64'));
      return true;
    };
    // Stand 2.2 m from an egg, looking down at it.
    const standBy = (P, e, side = 1) => P.ev(`(() => { rr.me.x = ${e.x + 1.4 * side}; rr.me.z = ${e.z + 2.6}; rr.me.yaw = Math.atan2(${1.4 * side}, 2.6) + ${0.3 * side}; rr.me.pitch = -0.3; return true; })()`);   // off to one side of the picker
    try {
      const sa = await devCrew(base, presetSave('muni4'), { name: 'Ana' }), sb = await joinSeat(base, sa.code, 'Bea');
      const A = await openPage(port, base, { seat: sa, tier: 'low' }); pages.push(A);
      const B = await openPage(port, base, { seat: sb, tier: 'low' }); pages.push(B);
      await openRange(A); await B.waitFor("rr.crew.phase === 'shift'", 15); await clearCards(A); await clearCards(B);
      for (const P of [A, B]) await P.ev('(() => { rr.me.yaw = 0; rr.me.pitch = 0.04; return true; })()');   // facing downrange, as at a mat
      await sleep(1500);
      // The warning, then the pass with its eggs: A measured at 6x CPU (the Xbox), B takes the shots.
      await A.page.send('Emulation.setCPUThrottlingRate', { rate: 6 });
      const calm = await frames(A, 8000);
      const r = await http('POST', base + '/api/dev/dragon', { code: sa.code, dir: 1 });
      check(r.status === 200, `the dev route growls (${r.status})`);
      const [wa, wb] = await Promise.all([A, B].map(P => P.waitFor("/growling/i.test(document.getElementById('feed')?.textContent ?? '') && performance.now()", 3, 20)));
      check(!!wa && !!wb, `both side feeds say it with the growl ("${(await feedOf(B)).slice(0, 60)}")`);
      check(!(await A.ev('rr.dragon?.live')) && !(await B.ev('rr.dragon?.live')), 'and the dragon is not up yet (a warning first)');
      await sleep(400); await shot(B, 'fb4-eggs-warn');
      const t0 = Date.now();
      check(!!await B.waitFor('rr.dragon?.live', 9, 50), `the pass follows (${((Date.now() - t0) / 1000 + 0.4).toFixed(1)} s after the line)`);
      const [pass] = await Promise.all([frames(A, 7500), (async () => {
        await B.waitFor("[...rr.balls.values()].some(b => b.kind === 'egg')", 6, 20); await sleep(250); await shot(B, 'fb4-eggs-drop');
        await B.waitFor('rr.dragon.t > 5.2', 6, 50); await shot(B, 'fb4-eggs-drop2');
      })()]);
      check(!!await B.waitFor("[...rr.balls.values()].filter(b => b.kind === 'egg' && b.rest).length >= 3", 8, 100), 'its eggs land');
      const ground = await frames(A, 8000);
      await A.page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      log(`    perf (6x CPU, low): 8 s before p50 ${calm[0]} / p95 ${calm[1]} ms; the pass p50 ${pass[0]} / p95 ${pass[1]} ms; eggs on the grass p50 ${ground[0]} / p95 ${ground[1]} ms`);
      check(pass[1] <= calm[1] * 1.25 + 4 && ground[1] <= calm[1] * 1.25 + 4, `the pass and the eggs cost no more than noise (p95 ${calm[1]} -> ${pass[1]} / ${ground[1]} ms)`);
      const [ea, eb] = [await eggsOf(A), await eggsOf(B)];
      const online = await A.ev('rr.crew.players.filter(p => p.online).map(p => p.name)');
      log(`    eggs: ${JSON.stringify(ea)}; online: ${online.join(', ')}`);
      check(ea.length === [3, 3, 3, 4, 5][online.length] && ea.every(e => e.rest) && JSON.stringify(ea.map(e => [e.id, e.x, e.z])) === JSON.stringify(eb.map(e => [e.id, e.x, e.z])), `both pages have the same ${ea.length} eggs in the same spots`);
      check(ea.every(e => e.left > 35 && e.left < 53), `each with its time left (${ea.map(e => e.left).join(', ')} s)`);
      check(ea.every(e => Math.hypot(e.x - 27, e.z - 2) < 75), 'near the crew');
      check(!!await A.ev("rr.scene.getObjectByName('eggs')?.visible"), 'drawn (eggs.js)');
      await shot(A, 'fb4-eggs-field');
      // A close look at one: A stands by it.
      await standBy(A, ea[0]); await sleep(900);
      await shot(A, 'fb4-eggs-near'); check(await closeShot(A, 'fb4-eggs-close'), 'the egg on the grass, close up');
      // B grabs another and banks it.
      const pick = ea[1];
      const cash0 = await B.ev('rr.crew.cash');
      await walkTo(B, pick.x, pick.z + 0.6); await B.ev(`(() => { rr.me.x = ${pick.x}; rr.me.z = ${pick.z + 0.4}; return true; })()`); await sleep(400);
      for (let i = 0; i < 4 && (await eggsOf(B)).some(e => e.id === pick.id); i++) { await tap(B, 'KeyE', 100); await sleep(600); }
      check(!(await eggsOf(B)).some(e => e.id === pick.id), 'B picks it up (Use)');
      check(/Dragon egg! Worth 25 balls/.test(await feedOf(B)), `B's feed: "${(await feedOf(B)).slice(0, 70)}"`);
      check(/Bea grabbed a dragon egg/.test(await feedOf(A)), `A's feed says Bea has it`);
      // At the return, from a side where Use says "Drop ... in the bucket" (not where it boards the parked cart).
      for (const [dx, dz] of [[0, 1.4], [1.6, 0.8], [-1.6, 0.8], [2.2, -0.6], [-2.2, -0.6], [0, -1.6]]) {
        await walkTo(B, 27 + dx, 1.8 + dz); await B.ev(`(() => { rr.me.x = ${27 + dx}; rr.me.z = ${1.8 + dz}; return true; })()`); await sleep(500);
        if (/in the bucket/.test(await B.ev('document.body.innerText'))) break;
      }
      for (let i = 0; i < 4 && (await B.ev('rr.crew.cash')) <= cash0 && /in the bucket/.test(await B.ev('document.body.innerText')); i++) { await tap(B, 'KeyE', 100); await sleep(800); }
      const cash1 = await B.ev('rr.crew.cash'), knocked = await B.ev('(rr.me.dizzy ?? 0) > 0 || (rr.me.down ?? 0) > 0');
      log(`    banked: ${cash0} -> ${cash1}${knocked ? ' (B was floored on the way: the pocket spilled)' : ''}`);
      check(cash1 > cash0 || knocked, 'B banks it at the return (unless a customer ball floored B on the way)');
      // The rest blink in their last seconds, then go in a puff.
      const left = (await eggsOf(A)).filter(e => e.id !== pick.id);
      await standBy(A, left[0], -1);
      const wait = Math.max(0, Math.min(...left.map(e => e.left)) - 6);
      log(`    waiting ${wait.toFixed(0)} s for the last seconds`);
      await A.waitFor("[...rr.balls.values()].some(b => b.kind === 'egg' && b.until - performance.now() < 5000)", wait + 20, 100);   // into its last 5 s
      await standBy(A, (await eggsOf(A))[0] ?? left[0], -1); await sleep(500);
      const blink = await A.ev("new Promise(res => { const s = new Set(); const iv = setInterval(() => s.add(rr.scene.getObjectByName('eggs').children[0].count + ':' + (() => { const g = rr.scene.getObjectByName('eggs').children[0], m = new rr.camera.matrix.constructor(); let on = 0; for (let i = 0; i < g.count; i++) { g.getMatrixAt(i, m); if (Math.hypot(m.elements[0], m.elements[1], m.elements[2]) > 0.001) on++; } return on === g.count ? 'on' : 'off'; })()), 40); setTimeout(() => { clearInterval(iv); res([...s]); }, 1500); })");
      check(blink.some(s => s.endsWith('on')) && blink.some(s => s.endsWith('off')), `it blinks near the end (${blink.join(' ')})`);
      await closeShot(A, 'fb4-eggs-flicker'); await shot(A, 'fb4-eggs-flicker-view');
      check(!!await A.waitFor("![...rr.balls.values()].some(b => b.kind === 'egg')", 12, 200) && !!await B.waitFor("![...rr.balls.values()].some(b => b.kind === 'egg')", 3, 200), 'then they are gone on both pages');
      check(!!await A.waitFor("!rr.scene.getObjectByName('eggs').visible", 3, 100), 'and nothing of them is drawn');
      const elsewhere = await A.ev("[...document.querySelectorAll('body *')].filter(el => !el.closest('#feed') && !el.children.length && el.offsetParent && /dragon|egg/i.test(el.textContent)).map(el => el.id || el.className).join(',')");
      check(elsewhere === '', `no text about it outside the side feed (${elsewhere})`);
      check((await A.ev('__centre.overlaps')) === 0 && (await B.ev('__centre.overlaps')) === 0, 'no centre-text overlaps');
      await noErrors([A, B]);
    } finally { for (const p of pages) await p.close().catch(() => {}); }
  },
  async dizzy(port) {
    const pages = [];
    try {
      const sa = await devCrew(base, presetSave('muni4'), { name: 'Ana' }), sb = await joinSeat(base, sa.code, 'Bea');
      const A = await openPage(port, base, { seat: sa, tier: 'low' }); pages.push(A);
      const B = await openPage(port, base, { seat: sb, tier: 'low' }); pages.push(B);
      await openRange(A); await B.waitFor("rr.crew.phase === 'shift'", 15); await clearCards(A); await clearCards(B);
      const at = await A.ev('[rr.me.x, rr.me.z]');
      await A.ev('(() => { rr.me.yaw = 0; rr.me.pitch = -0.05; return true; })()');   // A looks down the range (-z) at B, 4 m off
      await B.ev(`(() => { rr.me.x = ${at[0] + 0.3}; rr.me.z = ${at[1] - 4}; rr.me.yaw = Math.PI; rr.me.pitch = -0.1; return true; })()`);
      await sleep(1500);
      const r = await http('POST', base + '/api/dev/dizzy', { code: sa.code, name: 'Bea' }), hit = r.json ?? {};
      check(r.status === 200 && hit.down > 0 && hit.dizzy >= 15 && hit.dizzy <= 20, `a golf ball floors B and sets ${hit.dizzy} s of dizziness (${r.status})`);
      check(!!await B.waitFor('rr.me.down === 0 && rr.me.dizzy > 0', 6, 50), 'B is back up, dizzy');
      const fed = await B.ev("document.getElementById('feed')?.textContent ?? ''");
      check(/seeing stars/i.test(fed), `B's side feed says it ("${fed.slice(0, 60)}")`);
      check(!!await A.waitFor("rr.scene.getObjectByName('dizzy-stars')?.visible", 3, 50), 'A sees the stars over B');
      await sleep(600);
      await shot(A, 'fb4-dizzy-mate');
      {   // a full-size crop round B's head, from A
        const p = await A.ev("(() => { const v = new rr.camera.position.constructor(); rr.scene.getObjectByName('dizzy-stars').getWorldPosition(v).project(rr.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z]; })()");
        if (p[2] < 1) { const x = Math.max(0, Math.min(1920 - 560, p[0] - 280)), y = Math.max(0, Math.min(1080 - 400, p[1] - 140));
          const { data } = await A.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 75, clip: { x, y, width: 560, height: 400, scale: 1 } });
          writeFileSync('design/shots/fb4-dizzy-mate-close.jpg', Buffer.from(data, 'base64')); }
        log(`    stars on A's screen at ${p.map(n => n.toFixed(2)).join(', ')}`);
      }
      const roll = await B.ev('new Promise(res => { const d = []; const t0 = performance.now(); (function f() { d.push(Math.abs(rr.camera.rotation.z)); if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(Math.max(...d)); })(); })', 10000);
      check(roll > 0.01 && roll < 0.07, `B's camera sways, gently (max roll ${roll.toFixed(3)} rad)`);
      await shot(B, 'fb4-dizzy-view');
      const p0 = await B.ev('[rr.me.x, rr.me.z]'); await holdKeys(B, ['KeyW'], 1500); const p1 = await B.ev('[rr.me.x, rr.me.z]');
      const gone = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ahead = p1[1] - p0[1];   // yaw PI faces +z
      check(gone > 2 && ahead / gone > 0.8, `B still walks where it pushes (${gone.toFixed(1)} m, ${(ahead / gone * 100).toFixed(0)}% of it ahead)`);
      check((await B.ev('__centre.overlaps')) === 0 && (await A.ev('__centre.overlaps')) === 0, 'no centre-text overlaps');
      const left = await B.ev('rr.me.dizzy');
      check(!!await A.waitFor("!rr.scene.getObjectByName('dizzy-stars')?.visible", left + 4, 200), `the stars go after ~${left.toFixed(0)} s more`);
      await sleep(400);
      const after = await B.ev('[rr.me.dizzy, Math.abs(rr.camera.rotation.z)]');
      check(after[0] === 0 && after[1] < 1e-6, `B is clear-headed again (dizzy ${after[0]}, roll ${after[1]})`);
      {   // the perf check, CPU at 1/6 as on the Xbox: A's frames clear-headed, then with A AND B dizzy (A's own stars, B's ring)
        const frames = ms => A.ev(`new Promise(res => { const d = []; let l = performance.now(); const t0 = l; (function f(n) { d.push(n - l); l = n; if (n - t0 < ${ms}) requestAnimationFrame(f); else { d.sort((a, b) => a - b); res([d[Math.floor(d.length / 2)], d[Math.floor(d.length * 0.95)]].map(x => +x.toFixed(1))); } })(l); })`, ms + 20000);
        await A.page.send('Emulation.setCPUThrottlingRate', { rate: 6 });
        const calm = await frames(6000);
        for (const name of ['Ana', 'Bea']) await http('POST', base + '/api/dev/dizzy', { code: sa.code, name, left: 14 });
        await A.waitFor("rr.me.dizzy > 0 && rr.scene.getObjectByName('dizzy-stars')?.visible", 3, 50);
        const dz = await frames(6000);
        await A.page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        log(`    perf (6x CPU, low): clear p50 ${calm[0]} / p95 ${calm[1]} ms; both dizzy p50 ${dz[0]} / p95 ${dz[1]} ms`);
        check(dz[1] <= calm[1] * 1.25 + 4, `dizziness costs no more than noise (p95 ${calm[1]} -> ${dz[1]} ms)`);
      }
    } finally { await noErrors(pages); for (const p of pages) await p.close().catch(() => {}); }
  },
  async promote(port) {
    // a Club crew whose card is done, never fought MOW-E (no backpack), early in the venue (no boss day)
    const save = presetSave('club4'); save.mowe = { tame: false, lost: 0, encore: false, pack: false, beat: false, memo: null };
    save.venueDay = 1; save.cash = Math.max(save.cash, 5e6);
    const b = await openPage(port, base, { save, tier: 'low' }); const pages = [b];
    try {
      await openRange(b);
      check(!(await b.ev('!!rr.me.pack')), 'no backpack at the Club before the fight');
      const left = await b.ev('rr.crew.shiftSecs - rr.crew.shiftT');
      if (!check(!!await b.waitFor("rr.crew.phase === 'report'", left + 40, 500), 'the shift runs out')) return;
      await sleep(3000);
      const pressed = await reportNext(b, 90);
      check((await b.ev('rr.crew.venue')) === 2 && (await b.st()).phase === 'shift', `Sign then Next promotes to the next venue (pressed ${pressed.join(' > ')}; venue ${await b.ev('rr.crew.venue')})`);
      await sleep(3000); await clearCards(b);
      check(await b.ev('!!rr.me.pack'), 'the backpack is there with no reload');
      await tap(b, 'KeyQ'); await sleep(800);
      check((await b.st()).hand === 'washer', `Q takes the washer out (${(await b.st()).hand})`);
    } finally { await noErrors(pages); await b.close(); }
  },
};

try {
  server = await startServer({ env: { SHIFT_SECS: String(SHIFT) } }); base = server.base;
  browser = await startBrowser({ headful: flag('--headful'), exe: opt('--browser') });
  log(`server ${base}, shift ${SHIFT} s; flows ${ONLY.join(' ')}`);
  try { const w = await openPage(browser.port, base, { preset: 'muni3', tier: 'low' }); await w.waitFor('document.hidden', 12, 500); await w.close(); } catch (e) { log('warm-up page failed', e.message); }
  for (const f of ONLY) { cur = f; log(`flow ${f}`); try { await FLOWS[f](browser.port); } catch (e) { check(false, 'crashed: ' + (e.stack ?? e.message).split('\n').slice(0, 3).join(' | ')); } }
} finally { await browser?.kill(); server?.kill(); }
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(checks, null, 2));
const bad = checks.filter(c => !c.ok);
log(`${checks.length} checks, ${bad.length} failed`);
process.exit(bad.length ? 1 : 0);
