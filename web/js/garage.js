// Range Rat machine shop: the pump and the wrench minigame, in the kitchen's style (kitchen.js): a DOM overlay with a 2D
// canvas, fed by main.js (handlePointer / handleKey / stepPad, and tick(dt) a frame).
//   GAS    hold Ⓐ to pump. The pressure needle swings; flow doubles while it is in the green. Any Rat on the pump adds to
//          the same tank, so a crew of four fills it in a few seconds. The pump clicks off at full.
//   CAN    the same pump, into a gas can (open({ can: true }), onCan): when a cart has run dry, a Rat fills the can here,
//          carries it to the cart and pours it in (main.js, one press). The can holds GARAGE.CAN_FILL of a tank.
//   FIX    tap Ⓐ as the wrench passes the green: a clean turn tightens a bolt, a slipped one still helps a little.
// Reports go to the server in small rate-limited chunks:
//   onGas({ cart, secs, sweet })      seconds held, and the part of them in the green
//   onCan({ secs, sweet })            the same, into the can
//   onFix({ cart, q: 'good'|'ok' })   one bolt turned
// state(): the live snapshot ({ carts, garage }); the overlay reads the cart's fuel and wear from it.
// No top-level DOM access: built lazily on first open().
import { GARAGE, GARAGE_JOKES, fuelOf, wearOf, wearTone, jobTone, fixTurn } from './garagerules.js';

const W = 640, H = 420;
const INK = '#fff8ec', DIM = '#e8d6bd', ACCENT = '#ffb347', GREEN = '#6fcf7c', BAD = '#ff8a7a';
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const CARD = { w: 250, h: 220, y: 90, x: i => 60 + i * 280 };
const REPORT_EVERY = 0.4;      // s between pump reports
const NEEDLE_HZ = 0.42;        // needle sweeps per second
const GREEN_BAND = [0.38, 0.62];
const WRENCH_HZ = 0.6;
const FIX_ZONE = [0.4, 0.6];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = a => a[Math.floor(Math.random() * a.length)];
const tri = t => { const k = t - Math.floor(t); return k < 0.5 ? k * 2 : 2 - k * 2; };   // 0..1..0
function rrect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function text(c, s, x, y, size, col = INK, align = 'center', maxW) {
  c.font = `800 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col;
  if (maxW) c.fillText(s, x, y, maxW); else c.fillText(s, x, y);
}

export function createGarage({ root, onGas, onCan, onFix, onMend, onPay, onSound, state } = {}) {
  let opened = false, built = false, wrapEl = null, cv = null, c = null;
  let S = null;                       // { stage: 'menu'|'gas'|'fix'|'done', cart, jobs, t, ... }
  let sel = 0;
  const held = { key: false, ptr: false, pad: false };
  const snd = n => { try { onSound && onSound(n); } catch { /* sound must never break the shop */ } };
  const isHeld = () => held.key || held.ptr || held.pad;
  const cartNow = () => state?.()?.carts?.find(k => k.i === S.cart) ?? null;

  function begin(stage) {
    S.stage = stage; S.st = 0; S.pump = 0; S.acc = 0; S.sweet = 0; S.local = S.stage === 'fix' ? wearOf(cartNow()) : S.stage === 'mfix' ? (state?.()?.broken?.hits ?? 0) : S.can ? 0 : fuelOf(cartNow()); S.shown = S.local;
    S.lock = 0.25; S.msg = ''; S.flash = 0; S.bolts = 0; S.lastQ = null; S.wasHeld = false;
  }
  const cashNow = () => state?.()?.cash ?? 0;
  function choose(i) {
    if (S.jobs.mach) {   // a broken machine (breakdownrules.js): the wrench, or pay to skip
      if (i === 0) begin('mfix');
      else if (S.mach.cost != null && cashNow() >= S.mach.cost) { try { onPay && onPay(); } catch { /* the server decides */ } S.stage = 'paid'; S.st = 0; snd('clink'); }
      return;
    }
    begin(i === 0 ? 'gas' : 'fix');
  }
  function menu() {
    if (S.jobs.mach) { S.stage = 'menu'; S.st = 0; S.lock = 0.25; sel = 0; return; }
    if (S.jobs.gas && S.jobs.fix) { S.stage = 'menu'; S.st = 0; S.lock = 0.25; sel = 0; return; }
    begin(S.jobs.gas ? 'gas' : 'fix');
  }
  function finish(kind) {
    S.stage = 'done'; S.st = 0; S.kind = kind;
    S.joke = pick(GARAGE_JOKES[kind]);
    snd('ding');
  }
  const needle = () => 0.5 + 0.5 * Math.sin(S.t * Math.PI * 2 * NEEDLE_HZ * 2);
  const inGreen = () => { const n = needle(); return n >= GREEN_BAND[0] && n <= GREEN_BAND[1]; };
  const wrench = () => tri(S.t * WRENCH_HZ);

  function press() {
    if (!S) return;
    if (S.stage === 'menu') { if (S.lock <= 0) choose(sel); return; }
    if (S.stage === 'done') { if (S.st > 0.5) leaveOrMenu(); return; }
    if (S.stage === 'mfix' && S.lock <= 0) {
      const w = wrench(), good = w >= FIX_ZONE[0] && w <= FIX_ZONE[1];
      S.lastQ = good ? 'good' : 'ok'; S.flash = 0.35; S.bolts++;
      try { onMend && onMend({ q: S.lastQ }); } catch { /* the server decides */ }
      S.local = Math.max(S.local, 0) + (good ? 1 : 0.5); snd(good ? 'clink' : 'chop');
      if (S.local >= 3 - 1e-9) finish('fixed');
    }
    if (S.stage === 'fix' && S.lock <= 0) {
      const w = wrench(), good = w >= FIX_ZONE[0] && w <= FIX_ZONE[1];
      S.lastQ = good ? 'good' : 'ok'; S.flash = 0.35; S.bolts++;
      try { onFix && onFix({ cart: S.cart, q: S.lastQ }); } catch { /* the server decides */ }
      S.local = fixTurn(S.local, S.lastQ);   // the server's own sum (wave 3 run lane)
      snd(good ? 'clink' : 'chop');
      if (S.local === 0) { S.jobs.fix = false; finish('fixed'); }
    }
  }
  function leaveOrMenu() {
    if (S.jobs.mach) close();
    else if (S.jobs.gas || S.jobs.fix) { if (S.jobs.gas && S.jobs.fix) menu(); else begin(S.jobs.gas ? 'gas' : 'fix'); } else close();
  }
  function setHeld(src, v) { const was = held[src]; held[src] = v; if (v && !was) press(); }

  function pointerPos(e) {
    if (!cv) return null;
    const r = cv.getBoundingClientRect();
    return r.width ? { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H } : null;
  }
  const cardAt = p => { if (!p) return -1; for (let i = 0; i < 2; i++) if (p.x >= CARD.x(i) && p.x <= CARD.x(i) + CARD.w && p.y >= CARD.y && p.y <= CARD.y + CARD.h) return i; return -1; };
  function handlePointer(type, e) {
    if (!opened || !S) return;
    if (S.stage === 'menu') {
      const i = cardAt(pointerPos(e));
      if (type === 'move' && i >= 0) sel = i;
      else if (type === 'down' && i >= 0 && S.lock <= 0) { sel = i; choose(i); }
      return;
    }
    if (type === 'down') setHeld('ptr', true); else if (type === 'up') setHeld('ptr', false);
  }
  function handleKey(type, e) {
    if (!opened || !S || !e) return false;
    const k = e.code || e.key, down = type === 'down';
    if (down && (k === 'Escape' || e.key === 'Escape')) { close(); return true; }
    if (k === 'Space' || k === 'Enter' || e.key === ' ' || e.key === 'Enter') { if (down && e.repeat) return true; setHeld('key', down); return true; }
    const L = k === 'ArrowLeft' || k === 'KeyA', R = k === 'ArrowRight' || k === 'KeyD';
    if ((L || R) && S.stage === 'menu') { if (down && !e.repeat) sel = clamp(sel + (R ? 1 : -1), 0, 1); return true; }
    return L || R || k === 'ArrowUp' || k === 'ArrowDown' || k === 'KeyW' || k === 'KeyS';
  }
  let padNav = 0;
  function stepPad(pad, dt) {
    void dt;
    if (!opened || !S) return;
    if (!pad) { if (held.pad) setHeld('pad', false); padNav = 0; return; }
    const down = pad.down || [], pressed = pad.pressed || [];
    if (pressed[1]) { close(); return; }
    const sx = pad.lx || 0, dirNow = sx > 0.6 ? 1 : sx < -0.6 ? -1 : 0;
    let nav = (pressed[15] ? 1 : 0) - (pressed[14] ? 1 : 0);
    if (!nav && dirNow && dirNow !== padNav) nav = dirNow;
    padNav = dirNow;
    if (nav && S.stage === 'menu') sel = clamp(sel + nav, 0, 1);
    setHeld('pad', !!(down[0] || down[7]));
  }

  function tick(dt) {
    if (!opened || !S) return;
    dt = clamp(dt || 0, 0, 0.05);
    S.t += dt; S.st += dt; S.lock = Math.max(0, S.lock - dt); S.flash = Math.max(0, S.flash - dt);
    const cart = cartNow();
    if (S.stage === 'gas') {
      const srv = S.can ? 0 : fuelOf(cart);
      if (isHeld() && S.lock <= 0 && S.local < 1) {
        const g = inGreen(), amt = dt * (g ? GARAGE.SWEET_X : 1) / GARAGE.FILL_SECS / (S.can ? GARAGE.CAN_FILL : 1);
        S.local = Math.min(1, Math.max(S.local, srv) + amt); S.pump += dt; S.acc += dt; if (g) { S.sweet += dt; S.sweetAcc = (S.sweetAcc ?? 0) + dt; }
        if (S.acc >= REPORT_EVERY) { flush(); }
        if (Math.floor(S.t * 8) !== Math.floor((S.t - dt) * 8)) snd('pour');
      } else { if (S.acc > 0) flush(); S.local = Math.max(S.local, srv); }
      S.shown += (S.local - S.shown) * Math.min(1, dt * 12);
      if (S.local >= 0.999) { flush(); S.jobs.gas = false; finish(S.can ? 'can' : S.sweet / Math.max(0.01, S.pump) >= GARAGE.PERFECT_SWEET && S.pump >= GARAGE.PERFECT_MIN * GARAGE.FILL_SECS * 0.5 ? 'perfect' : 'full'); }
    } else if (S.stage === 'mfix' || S.stage === 'paid') {
      const b = state?.()?.broken;
      if (!b) finish('fixed');   // fixed by a mate, by the clock, or by the fee
      else if (S.stage === 'mfix') { S.local = Math.max(S.local, b.hits ?? 0); S.shown += (S.local - S.shown) * Math.min(1, dt * 10); }
    } else if (S.stage === 'fix') {
      S.shown += (S.local - S.shown) * Math.min(1, dt * 10);
    } else if (S.stage === 'done' && S.st > 3) leaveOrMenu();
    draw();
  }
  function flush() {
    if (S.acc <= 0) return;
    const rep = { secs: +S.acc.toFixed(3), sweet: +Math.min(S.acc, S.sweetAcc ?? 0).toFixed(3) };
    try { if (S.can) onCan && onCan(rep); else onGas && onGas({ cart: S.cart, ...rep }); } catch { /* the server decides */ }
    S.acc = 0; S.sweetAcc = 0;
  }

  // ---- drawing ------------------------------------------------------------------
  function drawCart(x, y, tone) {
    c.fillStyle = tone === 'rough' ? '#9aa0a6' : '#f1f3f5'; rrect(c, x, y, 250, 70, 14); c.fill();
    c.fillStyle = '#2d6a4f'; c.fillRect(x + 20, y - 38, 150, 8); c.fillRect(x + 28, y - 36, 6, 40); c.fillRect(x + 156, y - 36, 6, 40);
    c.fillStyle = '#34495e'; c.fillRect(x + 190, y - 8, 46, 14);
    c.fillStyle = '#222'; for (const dx of [48, 202]) { c.beginPath(); c.arc(x + dx, y + 74, 20, 0, 7); c.fill(); c.fillStyle = '#888'; c.beginPath(); c.arc(x + dx, y + 74, 8, 0, 7); c.fill(); c.fillStyle = '#222'; }
  }
  function drawGauge(x, y, w, h, lvl, label, good = true) {
    c.fillStyle = 'rgba(255,255,255,0.12)'; rrect(c, x, y, w, h, 12); c.fill();
    const fh = h * clamp(lvl, 0, 1);
    c.fillStyle = good ? (lvl < GARAGE.LOW ? BAD : GREEN) : (lvl > 0.5 ? BAD : ACCENT); rrect(c, x, y + h - fh, w, Math.max(fh, 2), 10); c.fill();
    c.strokeStyle = INK; c.lineWidth = 3; rrect(c, x, y, w, h, 12); c.stroke();
    text(c, label, x + w / 2, y + h + 20, 18, DIM);
  }
  function drawBar(y, pos, zone, label) {
    const x0 = 70, x1 = 570;
    c.fillStyle = 'rgba(255,255,255,0.14)'; rrect(c, x0, y, x1 - x0, 34, 17); c.fill();
    c.fillStyle = 'rgba(111,207,124,0.85)'; c.fillRect(x0 + (x1 - x0) * zone[0], y, (x1 - x0) * (zone[1] - zone[0]), 34);
    c.strokeStyle = INK; c.lineWidth = 3; rrect(c, x0, y, x1 - x0, 34, 17); c.stroke();
    const nx = x0 + (x1 - x0) * pos;
    c.fillStyle = ACCENT; c.fillRect(nx - 4, y - 8, 8, 50);
    text(c, label, 320, y - 22, 18, DIM);
  }
  function drawMenu() {
    text(c, S.jobs.mach ? `THE ${S.mach.label.toUpperCase()} IS DOWN` : 'WHAT NEEDS DOING?', 22, 34, 36, ACCENT, 'left');
    const cart = cartNow();
    const cards = S.jobs.mach ? [['WRENCH', '3 TURNS', true], ['FIX NOW', S.mach.cost == null ? '' : `$${S.mach.cost}`, S.mach.cost != null && cashNow() >= S.mach.cost]] : [['GAS', `${Math.round(fuelOf(cart) * 100)}% FULL`, S.jobs.gas], ['FIX', wearTone(wearOf(cart)) === 'ok' ? 'LIKE NEW' : wearTone(wearOf(cart)) === 'worn' ? 'DENTED' : 'BEAT UP', S.jobs.fix]];
    cards.forEach(([name, sub, on], i) => {
      const x = CARD.x(i), y = CARD.y, hot = i === sel;
      c.fillStyle = hot ? 'rgba(255,179,71,0.25)' : 'rgba(255,255,255,0.08)'; rrect(c, x, y, CARD.w, CARD.h, 18); c.fill();
      c.strokeStyle = hot ? ACCENT : 'rgba(255,248,236,0.3)'; c.lineWidth = hot ? 5 : 2; rrect(c, x, y, CARD.w, CARD.h, 18); c.stroke();
      text(c, S.jobs.mach ? (i === 0 ? '🔧' : '💵') : i === 0 ? '⛽' : '🔧', x + CARD.w / 2, y + 80, 70);
      text(c, name, x + CARD.w / 2, y + 150, 34, on ? INK : DIM);
      const tone = !on ? DIM : S.jobs.mach ? GREEN : jobTone(i === 0 ? 'gas' : 'fix', cart) === 'bad' ? BAD : ACCENT;   // recs #7: DENTED is a warning (amber), not green
      text(c, on ? sub : S.jobs.mach ? sub || 'NOT ENOUGH' : 'ALL GOOD', x + CARD.w / 2, y + 190, 20, tone);
    });
  }
  function drawCan(x, y) {
    c.fillStyle = '#d8352a'; rrect(c, x + 40, y - 20, 130, 150, 16); c.fill();
    c.fillStyle = '#9c231b'; c.fillRect(x + 56, y + 70, 98, 10); c.fillRect(x + 56, y + 96, 98, 10);
    c.fillStyle = '#d8352a'; rrect(c, x + 60, y - 50, 70, 40, 10); c.fill();
    c.fillStyle = '#1d1d1f'; c.fillRect(x + 170, y - 10, 36, 10); c.fillRect(x + 196, y - 34, 10, 34);
    text(c, 'GAS', x + 105, y + 30, 34, INK);
  }
  function drawGas() {
    const cart = cartNow();
    text(c, S.can ? 'FILL THE GAS CAN' : 'FILL THE TANK', 22, 34, 36, ACCENT, 'left');
    if (S.can) drawCan(80, 160); else drawCart(80, 130, wearTone(wearOf(cart)));
    drawGauge(500, 80, 70, 200, S.shown, S.can ? 'CAN' : `${Math.round(S.shown * 100)}%`);
    drawBar(320, needle(), GREEN_BAND, isHeld() ? (inGreen() ? 'DOUBLE FLOW' : 'PUMPING') : 'HOLD TO PUMP');
    if (isHeld() && S.local < 1) { c.strokeStyle = inGreen() ? GREEN : INK; c.lineWidth = 8; c.beginPath(); c.moveTo(330, 150); c.quadraticCurveTo(420, 120, 500, 150); c.stroke(); }
  }
  function drawFix() {
    const cart = cartNow(), m = S.stage === 'mfix';
    text(c, m ? `FIX THE ${S.mach.label.toUpperCase()}` : 'TIGHTEN THE BOLTS', 22, 34, 36, ACCENT, 'left');
    if (m) { c.fillStyle = '#c0392b'; rrect(c, 160, 100, 160, 140, 14); c.fill(); c.fillStyle = '#1b2a1b'; c.fillRect(185, 125, 110, 40); text(c, '⚙', 240, 205, 44, INK); text(c, 'OUT OF ORDER', 240, 268, 18, BAD); } else drawCart(80, 130, wearTone(S.local));
    if (m) drawGauge(500, 80, 70, 200, S.shown / 3, `${Math.min(3, Math.floor(S.local + 1e-9))} / 3`);
    else drawGauge(500, 80, 70, 200, S.shown, `${Math.round(S.shown * 100)}% WORN`, false);
    drawBar(320, wrench(), FIX_ZONE, S.flash > 0 ? (S.lastQ === 'good' ? 'CLEAN TURN' : 'SLIPPED') : 'TAP IN THE GREEN');
    for (let i = 0; i < (m ? 3 : 8); i++) { c.fillStyle = i < (m ? Math.floor(S.local + 1e-9) : S.bolts % 9) ? GREEN : 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc((m ? 205 : 130) + i * 40, m ? 290 : 250, 10, 0, 7); c.fill(); }
    void cart;
  }
  function drawDone() {
    text(c, S.kind === 'fixed' ? (S.jobs.mach ? 'BACK IN BUSINESS' : 'ALL TIGHT') : S.kind === 'perfect' ? 'PERFECT FILL' : S.kind === 'can' ? 'CAN FULL' : 'FULL TANK', 320, 150, 52, S.kind === 'perfect' ? ACCENT : GREEN);
    if (S.kind === 'can') text(c, 'CARRY IT TO THE DRY CART', 320, 215, 28, INK);
    if (S.kind === 'perfect') text(c, `TURBO ${GARAGE.PERFECT_BOOST} S`, 320, 215, 28, INK);
    text(c, S.joke, 320, 280, 20, DIM, 'center', 600);
  }
  function hint() {   // device-aware like kitchen.js: a keyboard acts on Space / click, never on the A key (that steers left)
    const pad = typeof document !== 'undefined' && !!document.body?.classList.contains('pad');
    const use = pad ? 'Ⓐ' : 'Space', leave = pad ? 'Ⓑ to leave' : 'Esc to leave';
    if (S.stage === 'menu') return `${pad ? 'D-pad or stick' : 'Left / Right'} to choose · ${use} to start · ${leave}`;
    if (S.stage === 'gas') return `Hold ${use} to ${S.can ? 'fill the can' : 'pump'} · stay in the green · ${leave}`;
    if (S.stage === 'fix' || S.stage === 'mfix') return `Tap ${use} when the wrench hits the green · ${leave}`;
    return `${use} to continue`;
  }
  function draw() {
    if (!c) return;
    c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    c.clearRect(0, 0, W, H);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(46,38,66,0.96)'); g.addColorStop(1, 'rgba(26,20,38,0.98)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (S.stage === 'menu') drawMenu(); else if (S.stage === 'gas') drawGas(); else if (S.stage === 'fix' || S.stage === 'mfix') drawFix(); else if (S.stage === 'paid') { text(c, 'PAID', 320, 190, 52, GREEN); text(c, 'THE MECHANIC WAVES', 320, 260, 22, DIM); }
    else if (S.stage === 'never') drawFix(); else drawDone();
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(0, H - 40, W, 40);
    text(c, hint(), 320, H - 20, 19, DIM, 'center', 610);
  }

  function build() {
    built = true;
    wrapEl = document.createElement('div');
    wrapEl.className = 'kitchen-overlay garage-overlay';
    wrapEl.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(10,8,20,0.55);z-index:60;touch-action:none;user-select:none;-webkit-user-select:none';
    cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
    cv.style.cssText = `width:min(94vw,${Math.round((90 * W) / H)}vh);aspect-ratio:${W}/${H};height:auto;border:4px solid var(--accent,${ACCENT});border-radius:20px;background:var(--panel,rgba(28,22,40,0.82));box-shadow:0 12px 40px #000a;touch-action:none;cursor:crosshair`;
    c = cv.getContext('2d'); wrapEl.appendChild(cv); (root || document.body).appendChild(wrapEl);
  }
  // open({ cart: index, gas: bool, fix: bool }): the jobs this cart needs right now.
  function open(opts = {}) {
    if (!built) build();
    S = { t: 0, st: 0, lock: 0.25, cart: opts.cart | 0, jobs: { gas: !!opts.gas || !!opts.can, fix: !!opts.fix && !opts.can }, stage: 'menu', can: !!opts.can };
    if (opts.machine) { S.jobs = { mach: true }; S.mach = { id: opts.machine, label: opts.label ?? 'machine', cost: opts.cost ?? null }; }
    else if (!S.jobs.gas && !S.jobs.fix) S.jobs.gas = true;
    opened = true; wrapEl.style.display = 'flex';
    held.key = held.ptr = held.pad = false;
    menu(); draw();
  }
  function close() {
    if (!opened) return;
    if (S && S.acc > 0) flush();
    opened = false; if (wrapEl) wrapEl.style.display = 'none';
    held.key = held.ptr = held.pad = false;
  }
  return { open, close, get isOpen() { return opened; }, handlePointer, handleKey, stepPad, tick };
}
