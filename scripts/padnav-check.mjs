// Range Rat: can every menu be worked with the controller alone? Drives the real game in a headless browser.
//
//   node scripts/padnav-check.mjs [--modes pad,keys,desktop] [--json out.json]
//
// Three passes, each on a fresh crew:
//   pad      an Xbox user agent and a standard gamepad (Edge's "game controls" mode): the Gamepad API only.
//   keys     an Xbox user agent and NO gamepad: the controller arrives as key events (web/js/padkeys.js), the way
//            Edge's browser mode sends the D-pad. Arrows, Enter and the VK_GAMEPAD_* keys.
//   desktop  a PC: keyboard and mouse. Tab, the arrows, Esc and a click still do what they did.
// Each pass opens, moves through, confirms on and backs out of: the title, the lobby, the shop (three ways in), the
// pause card, Settings, Controls, the day's beats and the report. On every card it also walks the focus graph
// (pad.js navPick, the same code the game moves focus with) and fails if a control can't be reached from the
// primary one, or can't get back to it.
// From a worktree under .claude/ run it through a symlink (APP.md, "Controller menus").
import { writeFileSync } from 'node:fs';
import { startServer, startBrowser, openPage, cdp, http, sleep, INSTRUMENT, XBOX_UA } from './cdpkit.mjs';

const arg = n => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
const MODES = (arg('--modes') ?? 'pad,keys,desktop').split(',');
const TRACE = process.argv.includes('--trace');
const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, VIEW: 8, MENU: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
// keys mode: what stands for each button. The D-pad and A as Edge's browser mode is reported to send them; the rest
// as Windows' gamepad keys.
const XKEY = { UP: ['ArrowUp', 'ArrowUp', 38], DOWN: ['ArrowDown', 'ArrowDown', 40], LEFT: ['ArrowLeft', 'ArrowLeft', 37], RIGHT: ['ArrowRight', 'ArrowRight', 39],
  A: ['Enter', 'Enter', 13], B: ['', 'GamepadB', 196], Y: ['', 'GamepadY', 198], RB: ['', 'GamepadRightShoulder', 199], LB: ['', 'GamepadLeftShoulder', 200],
  MENU: ['', 'GamepadMenu', 207], VIEW: ['', 'GamepadView', 208] };
// desktop mode: the keyboard's own key for the same intent.
const DKEY = { UP: ['ArrowUp', 'ArrowUp', 38], DOWN: ['ArrowDown', 'ArrowDown', 40], LEFT: ['ArrowLeft', 'ArrowLeft', 37], RIGHT: ['ArrowRight', 'ArrowRight', 39],
  A: ['Enter', 'Enter', 13], B: ['Escape', 'Escape', 27], RB: ['KeyE', 'e', 69], LB: ['KeyQ', 'q', 81], MENU: ['Escape', 'Escape', 27], VIEW: ['KeyH', 'h', 72], SHOP: ['Tab', 'Tab', 9] };

const FAKE_PAD = `(() => { const btn = () => ({ pressed: false, touched: false, value: 0 });
  window.__pad = { id: 'Xbox fake (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, btn) };
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.__pad, null, null, null] }); })();`;
// What a player sees of the menus, and the focus graph of the card on top.
const VIEW = `(async () => { const { navTargets, navPick } = await import('/js/pad.js'); const $ = id => document.getElementById(id), up = id => !!$(id) && !$(id).classList.contains('hidden');
  const root = $('endcard') ?? document.getElementById('recapcard') ?? ['market', 'controls', 'settings', 'pause', 'store', 'report', 'lobby', 'title'].map($).find(el => el && !el.classList.contains('hidden')) ?? null;
  const a = document.activeElement, name = el => !el || el === document.body ? null : el.id || (el.dataset.buy ? 'buy:' + el.dataset.buy : el.dataset.toggle ? 'toggle:' + el.dataset.toggle : el.dataset.set ? 'set:' + el.dataset.set : el.dataset.tab ? 'tab:' + el.dataset.tab : el.dataset.page ? 'page:' + el.dataset.page : el.className || el.tagName);
  const out = { root: root?.id ?? null, focus: name(a), inRoot: !!root && root.contains(a) && a !== root, phase: window.rr?.crew?.phase ?? null, beats: !!$('daybeats') && !$('daybeats').classList.contains('hidden'), story: !!document.querySelector('#story-card.on'),
    padClass: document.body.classList.contains('pad'), value: a?.value ?? null, text: a?.textContent?.trim().slice(0, 40) ?? null, tab: document.querySelector('#store .tab.on')?.dataset.tab ?? null,
    page: document.querySelector('#controls [aria-selected="true"]')?.dataset.page ?? null, ring: a && a !== document.body ? getComputedStyle(a).outlineStyle !== 'none' && parseFloat(getComputedStyle(a).outlineWidth) > 0 : false };
  if (root) { const ts = navTargets(root), dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const reach = from => { const seen = new Set([from]), q = [from]; while (q.length) { const c = q.pop(); for (const [dx, dy] of dirs) { const n = navPick(c, ts, dx, dy); if (n && !seen.has(n)) { seen.add(n); q.push(n); } } } return seen; };
    const start = ts.find(el => el.hasAttribute('data-primary')) ?? ts[0];
    if (start) { const fwd = reach(start); out.targets = ts.length; out.unreachable = ts.filter(t => !fwd.has(t)).map(name); out.trapped = ts.filter(t => fwd.has(t) && !reach(t).has(start)).map(name); } }
  return out; })()`;

async function openBare(port, base, { xbox }) {   // no seat: the title card
  const bv = await http('GET', `http://127.0.0.1:${port}/json/version`), bws = await cdp(bv.json.webSocketDebuggerUrl);
  const { targetId } = await bws.send('Target.createTarget', { url: 'about:blank', newWindow: true, background: false }); bws.close();
  const t = (await http('GET', `http://127.0.0.1:${port}/json/list`)).json.find(x => x.id === targetId), page = await cdp(t.webSocketDebuggerUrl);
  await page.send('Page.enable'); await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  if (xbox) await page.send('Emulation.setUserAgentOverride', { userAgent: XBOX_UA });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: INSTRUMENT });
  await page.send('Page.bringToFront'); await page.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
  await page.send('Page.navigate', { url: `${base}/?debug&perf` });
  const b = { page };
  b.ev = async expr => { const r = await page.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  b.close = async () => { page.close(); await http('GET', `http://127.0.0.1:${port}/json/close/${t.id}`).catch(() => {}); };
  for (let i = 0; i < 600; i++) { if (await b.ev("!!document.getElementById('create') && !document.getElementById('create').disabled && !document.getElementById('title').classList.contains('hidden') && getComputedStyle(document.getElementById('create')).pointerEvents !== 'none'").catch(() => false)) break; await sleep(100); }
  await sleep(5000);   // the range is still being built behind the title: frames are long until it is
  return b;
}

function driver(b, mode) {
  const key = async ([code, k, vk], ms) => { const p = { code, key: k, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
    await b.page.send('Input.dispatchKeyEvent', { ...(code === 'Enter' ? { type: 'keyDown', text: '\r', unmodifiedText: '\r' } : { type: 'rawKeyDown' }), ...p }); await sleep(ms); await b.page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...p }); };
  const press = async (name, ms = 110) => {
    if (mode === 'pad') { await b.ev(`(__pad.buttons[${BTN[name]}] = { pressed: true, touched: true, value: 1 }, 1)`); await sleep(ms); await b.ev(`(__pad.buttons[${BTN[name]}] = { pressed: false, touched: false, value: 0 }, 1)`); }
    else await key((mode === 'keys' ? XKEY : DKEY)[name], ms);
    await sleep(380);
    if (TRACE) console.log(`    ${mode} ${name} ->`, JSON.stringify(await b.ev(VIEW).then(v => [v.root, v.focus, v.phase, v.padClass])));
  };
  return { press, view: () => b.ev(VIEW), settle: () => sleep(750) };
}

async function pass(mode, port, base) {
  const xbox = mode !== 'desktop', rows = [];
  const check = (menu, what, ok, detail = '') => { rows.push({ mode, menu, what, ok: !!ok, detail: ok ? '' : String(detail) }); if (!ok) console.log(`  FAIL ${mode} · ${menu} · ${what} ${detail ? '(' + detail + ')' : ''}`); return !!ok; };
  const graph = (menu, v) => { check(menu, 'every control can be reached', v.unreachable && !v.unreachable.length, JSON.stringify(v.unreachable)); check(menu, 'no control traps focus', v.trapped && !v.trapped.length, JSON.stringify(v.trapped)); };
  const J = v => JSON.stringify({ root: v.root, focus: v.focus, phase: v.phase });

  // ---- the title: start a crew without a pointer
  { const b = await openBare(port, base, { xbox }); if (mode === 'pad') await b.ev(FAKE_PAD);
    const d = driver(b, mode); let v = await d.view();
    check('title', 'is up', v.root === 'title', J(v)); graph('title', v);
    await d.press('DOWN'); v = await d.view();
    check('title', 'the first step lands on Start a crew, not the name box', v.focus === 'create', J(v));
    if (xbox) check('title', 'the focused button has a visible ring', v.ring);
    await d.press('DOWN'); const below = (await d.view()).focus; await d.press('UP'); v = await d.view();
    check('title', 'focus moves down and back up', below && below !== 'create' && v.focus === 'create', `${below} -> ${v.focus}`);
    await d.press('UP'); v = await d.view(); check('title', 'up reaches the name box', v.focus === 'name', J(v));
    await d.press('DOWN'); v = await d.view(); check('title', 'down leaves the name box', v.focus === 'create', J(v));
    await d.press('A'); let made = false;
    for (let i = 0; i < 80 && !made; i++) { await sleep(250); made = (await d.view()).root === 'lobby'; }
    check('title', 'confirm on Start a crew makes a crew (the lobby)', made, J(await d.view()));
    await b.close(); }

  // ---- a crew on day 4 at the Muni: the lobby, the shop, pause, Settings, Controls, the report
  const b = await openPage(port, base, { preset: 'muni4', xbox, tier: 'auto' }); if (mode === 'pad') await b.ev(FAKE_PAD);
  const d = driver(b, mode); await d.settle();
  let v = await d.view();
  check('lobby', 'is up', v.root === 'lobby', J(v)); graph('lobby', v);
  await d.press('RIGHT'); v = await d.view(); if (v.focus !== 'quiet shop-toggle') { await d.press('RIGHT'); v = await d.view(); }
  check('lobby', 'focus reaches the Shop button', v.focus === 'quiet shop-toggle', J(v));
  await d.press('A'); await d.settle(); v = await d.view();
  check('shop (lobby)', 'confirm on Shop opens it with focus inside', v.root === 'store' && v.inRoot, J(v)); graph('shop (lobby)', v);
  await d.press('B'); await d.settle(); v = await d.view();
  check('shop (lobby)', 'back closes it and returns focus to the Shop button', v.root === 'lobby' && v.focus === 'quiet shop-toggle', J(v));
  await d.press('LEFT'); v = await d.view(); check('lobby', 'focus returns to Open the range', v.focus === 'start', J(v));
  await d.press('A');
  for (let i = 0; i < 60 && (await d.view()).phase !== 'shift'; i++) await sleep(250);
  check('lobby', 'confirm on Open the range starts the shift', (await d.view()).phase === 'shift');
  await sleep(2500);
  for (let i = 0; i < 12 && (await d.view()).story; i++) { await d.press('B'); await sleep(700); }
  check('story card', 'back skips it', !(await d.view()).story);

  // in the shift
  await d.press(mode === 'desktop' ? 'SHOP' : 'UP'); await d.settle(); v = await d.view();
  check('shop (in shift)', mode === 'desktop' ? 'Tab opens it' : 'D-pad up opens it', v.root === 'store' && v.inRoot, J(v)); graph('shop (in shift)', v);
  if (xbox) check('shop (in shift)', 'the focused tile has a visible ring', v.ring);
  const f0 = v.focus; await d.press('RIGHT'); const f1 = (await d.view()).focus; await d.press('DOWN'); const f2 = (await d.view()).focus;
  check('shop (in shift)', 'focus moves between tiles', f1 !== f0 || f2 !== f1, `${f0} ${f1} ${f2}`);
  const t0 = (await d.view()).tab; await d.press('RB'); await d.settle(); v = await d.view();
  check('shop (in shift)', 'the next tab opens with focus inside', v.tab !== t0 && v.inRoot, `${t0} -> ${v.tab} ${J(v)}`); graph('shop (in shift), next tab', v);
  await d.press('A'); await d.settle(); v = await d.view();
  check('shop (in shift)', 'after confirm, focus is still on a live control', v.root === 'store' && v.inRoot, J(v));
  await d.press('B'); await d.settle(); v = await d.view();
  check('shop (in shift)', 'back closes it, straight to play', v.root === null && v.phase === 'shift', J(v));

  await d.press('MENU'); await d.settle(); v = await d.view();
  check('pause', 'opens with focus on Back to work', v.root === 'pause' && v.focus === 'resume', J(v)); graph('pause', v);
  await d.press('RIGHT'); v = await d.view(); check('pause', 'focus moves to Shop', v.focus === 'pause-shop', J(v));
  await d.press('A'); await d.settle(); v = await d.view();
  check('shop (from pause)', 'opens with focus inside', v.root === 'store' && v.inRoot, J(v));
  await d.press('B'); await d.settle(); check('shop (from pause)', 'back closes it, straight to play', (await d.view()).root === null);

  await d.press('MENU'); await d.settle(); await d.press('RIGHT'); await d.press('RIGHT'); v = await d.view();
  check('pause', 'focus moves to Settings', v.focus === 'settings-open', J(v));
  await d.press('A'); await d.settle(); v = await d.view();
  check('settings', 'opens with focus on the first slider', v.root === 'settings' && String(v.focus).startsWith('set:'), J(v)); graph('settings', v);
  if (mode !== 'desktop') { const before = v.value; await d.press('LEFT'); v = await d.view(); check('settings', 'left / right moves the focused slider', v.value !== before, `${before} -> ${v.value}`); await d.press('RIGHT'); }
  let onToggle = false; for (let i = 0; i < 10 && !onToggle; i++) { await d.press('DOWN'); v = await d.view(); onToggle = String(v.focus).startsWith('toggle:'); }
  check('settings', 'focus walks down to a toggle', onToggle, J(v));
  if (onToggle && v.focus !== 'toggle:graphics' && v.focus !== 'toggle:antialias') { const before = v.text; await d.press('A'); const after = (await d.view()).text; check('settings', 'confirm flips the toggle', after !== before, `${before} -> ${after}`); await d.press('A'); }
  await d.press('B'); await d.settle(); v = await d.view();
  check('settings', 'back returns to pause, focus on Settings', v.root === 'pause' && v.focus === 'settings-open', J(v));
  await d.press('RIGHT'); await d.press('A'); await d.settle(); v = await d.view();
  check('controls', 'opens from pause with focus inside', v.root === 'controls' && v.inRoot, J(v)); graph('controls', v);
  const p0 = v.page; await d.press('RB'); v = await d.view(); check('controls', 'the page turns', v.page !== p0, `${p0} -> ${v.page}`);
  await d.press('B'); await d.settle(); v = await d.view();
  check('controls', 'back returns to pause, focus on Controls', v.root === 'pause' && v.focus === 'controls-open', J(v));
  await d.press('B'); await d.settle(); check('pause', 'back closes it', (await d.view()).root === null);
  await d.press('VIEW'); await d.settle(); check('controls', 'opens from play', (await d.view()).root === 'controls');
  await d.press('B'); await d.settle(); check('controls', 'back returns to play', (await d.view()).root === null);
  if (mode === 'desktop') {   // the mouse, and the arrows that look around
    await d.press('MENU'); await d.settle();
    const [x, y] = await b.ev("(() => { const r = document.getElementById('resume').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()");
    for (const type of ['mousePressed', 'mouseReleased']) await b.page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
    await d.settle(); check('pause', 'a mouse click on Back to work closes it', (await d.view()).root === null);
    await d.press('UP'); await d.settle(); check('play', 'the up arrow does not open the shop on a PC', (await d.view()).root === null);
  }

  // the bell: the day's beats, then the report
  let rep = false; for (let i = 0; i < 400 && !rep; i++) { await sleep(500); rep = (await d.view()).phase === 'report'; }
  check('report', 'the shift ends', rep);
  let sawBeats = false; for (let i = 0; i < 24 && !sawBeats; i++) { sawBeats = (await d.view()).beats; if (!sawBeats) await sleep(500); }   // the beats come up a few seconds after the bell, over the report
  if (sawBeats) { await d.press('A'); await sleep(500); for (let i = 0; i < 6 && (await d.view()).beats; i++) { await d.press('B'); await sleep(900); } check("the day's beats", 'confirm steps on, back goes to the report', !(await d.view()).beats); }
  for (let i = 0; i < 40 && (await d.view()).root !== 'report'; i++) await sleep(500);
  await d.settle(); v = await d.view();
  check('report', 'opens with focus on a button', v.root === 'report' && v.inRoot, J(v)); graph('report', v);
  let onShop = v.focus === 'quiet shop-toggle'; for (const dir of ['RIGHT', 'DOWN', 'RIGHT', 'UP', 'LEFT', 'RIGHT']) { if (onShop) break; await d.press(dir); onShop = (await d.view()).focus === 'quiet shop-toggle'; }
  check('report', 'focus reaches the Shop button', onShop, J(await d.view()));
  await d.press('A'); await d.settle(); v = await d.view();
  check('shop (report)', 'opens with focus inside', v.root === 'store' && v.inRoot, J(v)); graph('shop (report)', v);
  await d.press('B'); await d.settle(); v = await d.view();
  check('shop (report)', 'back returns to the report, focus on Shop', v.root === 'report' && v.focus === 'quiet shop-toggle', J(v));
  let onNext = false; for (const dir of ['LEFT', 'UP', 'LEFT', 'DOWN', 'LEFT']) { await d.press(dir); const f = (await d.view()).focus; if (f === 'next' || f === 'sign-btn') { onNext = true; break; } }
  check('report', 'focus returns to Next shift', onNext, J(await d.view()));
  for (let n = 0; n < 4 && (await d.view()).phase === 'report'; n++) { await d.press('A'); for (let i = 0; i < 40 && (await d.view()).phase === 'report'; i++) await sleep(250); if ((await d.view()).phase === 'report') { await d.settle(); const f = (await d.view()).focus; if (f !== 'next' && f !== 'sign-btn') await d.press('LEFT'); } }
  check('report', 'confirm on Next shift starts the next day', (await d.view()).phase !== 'report', J(await d.view()));
  const errs = await b.ev('__sw.errors'); check('page', 'no script errors', !errs.length && !b.ev0.length, JSON.stringify([...errs, ...b.ev0]).slice(0, 400));
  await b.close();

  // ---- a crew at the Stadium: the betting board (web/js/views/market.js), from the lobby
  { const m = await openPage(port, base, { preset: 'stadium1', xbox, tier: 'auto' }); if (mode === 'pad') await m.ev(FAKE_PAD);
    const e = driver(m, mode); await e.settle();
    let w = await e.view();
    check('lobby (Stadium)', 'is up', w.root === 'lobby', J(w)); graph('lobby (Stadium)', w);
    for (const dir of ['UP', 'UP', 'RIGHT', 'LEFT', 'DOWN']) { if (w.focus === 'market-open-lobby') break; await e.press(dir); w = await e.view(); }
    check('lobby (Stadium)', 'focus reaches Fairway Futures', w.focus === 'market-open-lobby', J(w));
    await e.press('A'); await e.settle(); w = await e.view();
    check('market', 'confirm opens the board with focus on a market', w.root === 'market' && /^mk-\w+-y$/.test(w.focus ?? ''), J(w)); graph('market', w);
    if (xbox) check('market', 'the focused button has a visible ring', w.ring);
    const m0 = w.focus; await e.press('RIGHT'); const m1 = (await e.view()).focus; await e.press('DOWN'); const m2 = (await e.view()).focus;
    check('market', 'focus moves across a row and down the board', /-n$/.test(m1 ?? '') && m2 !== m1 && m2 !== m0, `${m0} ${m1} ${m2}`);
    const used = () => m.ev("Object.values(rr.crew.mods?.market?.p ?? {}).reduce((s, p) => s + p.u, 0)");
    const u0 = await used(); await e.press('A'); await e.settle(); w = await e.view();
    check('market', 'confirm buys one lot and focus stays on that button', (await used()) === u0 + 1 && w.focus === m2 && w.inRoot, `${u0} -> ${await used()} ${J(w)}`);
    await e.press('B'); await e.settle(); w = await e.view();
    check('market', 'back closes it and returns focus to its button', w.root === 'lobby' && w.focus === 'market-open-lobby', J(w));
    const errs2 = await m.ev('__sw.errors'); check('page (Stadium)', 'no script errors', !errs2.length && !m.ev0.length, JSON.stringify([...errs2, ...m.ev0]).slice(0, 400));
    await m.close(); }
  return rows;
}

const srv = await startServer({ env: { SHIFT_SECS: '75' } }), br = await startBrowser();
let all = [];
try { for (const m of MODES) { console.log(`pass: ${m}`); all = all.concat(await pass(m, br.port, srv.base)); } }
finally { await br.kill(); srv.kill(); }
const byMenu = new Map();
for (const r of all) { const k = `${r.mode} · ${r.menu}`; const e = byMenu.get(k) ?? { n: 0, bad: [] }; e.n++; if (!r.ok) e.bad.push(r.what); byMenu.set(k, e); }
for (const [k, e] of byMenu) console.log(`${e.bad.length ? 'FAIL' : 'ok  '} ${k} (${e.n - e.bad.length}/${e.n})${e.bad.length ? ': ' + e.bad.join('; ') : ''}`);
const bad = all.filter(r => !r.ok).length;
console.log(`${all.length - bad}/${all.length} checks passed`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify(all, null, 1));
process.exit(bad ? 1 : 0);
