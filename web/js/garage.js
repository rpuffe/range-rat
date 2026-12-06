// Range Rat machine shop: the pump and the repair minigames, in the kitchen's style (kitchen.js): a DOM overlay with a 2D
// canvas, fed by main.js (handlePointer / handleKey / stepPad, and tick(dt) a frame). The gestures are pure rules in
// garagegames.js; the numbers the server checks are in garagerules.js. fb4 games lane: design/fb4-games.md.
//   GAS    work the pump handle up and down (a stick, LT / RT in turn, W / S, or a drag) to build pressure. The green
//          doubles the flow; too much and the hose kicks off. Every Rat on the pump adds to the same tank.
//   CAN    the same pump, into a gas can (open({ can: true }), onCan): a Rat fills it here for a cart that ran dry,
//          carries it over and pours it in (main.js, one press). The can holds GARAGE.CAN_FILL of a tank.
//   FIX    the cart has 1..4 damage spots (garagerules repairJob), each its own job: knock out a DENT (Ⓐ as the ring
//          closes on it), spin a BOLT (a stick round), jack a TIRE (LT, RT in turn). A crew spreads over the spots.
//   MFIX   a broken machine (breakdownrules.js): spin its bolts.
// Reports go to the server in small rate-limited chunks (the server owns fuel and wear):
//   onGas({ cart, secs, sweet })            seconds of flow, and the part of them in the green
//   onCan({ secs, sweet })                  the same, into the can
//   onFix({ cart, spot, q: 'good'|'ok' })   one step on one damage spot (garagerules repairTurn: the same sum both ends)
//   onMend({ q })                           one bolt turn on a broken machine
// state(): the live snapshot ({ carts, players, broken, cash }); meId(): my player id.
// No top-level DOM access: built lazily on first open(). Closed, tick() returns at once (no per-frame cost).
import { GARAGE, GARAGE_JOKES, fuelOf, wearOf, wearTone, jobTone, flowOf, jobFor, jobWear, repairTurn, spotKinds, spotDone, atPump, cartAtPump } from './garagerules.js';
import { PUMP, newPump, strokeStep, pumpStep, newSpin, spinStep, spinTurn, newJack, jackStep, ringPhase, knockQ, pickSpot } from './garagegames.js';
import { BREAK, hitValue } from './breakdownrules.js';
import { btn, PAD } from './bindings.js';

const W = 640, H = 420;
const INK = '#fff8ec', DIM = '#e8d6bd', ACCENT = '#ffb347', GREEN = '#6fcf7c', BAD = '#ff8a7a', MATE = '#7cc4ff';
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const CARD = { w: 250, h: 220, y: 90, x: i => 60 + i * 280 };
const REPORT_EVERY = 0.4;      // s between pump reports
const STEP_GAP = 0.36;         // s between one Rat's repair reports (the server's FIX_GAP / HIT_GAP is 0.3: room for jitter)
const RESYNC = 0.9;            // s after my last report, the card takes the server's job as it is
const LEVER = { x: 110, y: 205, r: 85 };           // the pump handle's slot: centre y, half its travel
const DIAL = { x: 318, y: 200, r: 92, a0: Math.PI * 0.75, sweep: Math.PI * 1.5 };
const CART = { x: 80, y: 120 };                    // the cart drawing on the repair card
const SPOT_AT = { tire: [[128, 194], [282, 194]], dent: [[165, 150], [245, 150]], bolt: [[175, 86], [300, 119]] };   // where each kind sits on it
const WORK = { x: 320, y: 305 };                   // the spot being worked, drawn big
const DENT_R = 24;
const SHORT = 0.97;            // the pump card's gauge stops here until the server says full

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = a => a[Math.floor(Math.random() * a.length)];
function rrect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function text(c, s, x, y, size, col = INK, align = 'center', maxW) {
  c.font = `800 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col;
  if (maxW) c.fillText(s, x, y, maxW); else c.fillText(s, x, y);
}
const KIND_NAME = { dent: 'DENT', bolt: 'LOOSE BOLT', tire: 'FLAT TIRE' };
// Where spot i sits on the cart drawing: its kind's own places, in turn (a second tire is the other wheel).
const spotPos = (kinds, i) => SPOT_AT[kinds[i]][kinds.slice(0, i).filter(k => k === kinds[i]).length % 2];

export function createGarage({ root, onGas, onCan, onFix, onMend, onPay, onSound, state, meId } = {}) {
  let opened = false, built = false, wrapEl = null, cv = null, c = null;
  let S = null;                       // { stage: 'menu'|'gas'|'fix'|'mfix'|'paid'|'done', cart, jobs, t, ... }
  let sel = 0;
  const keys = new Set();             // keyboard codes held while the overlay is open
  const ptr = { down: false, x: 0, y: 0, act: false };
  let padNow = null, padNav = 0;
  const snd = n => { try { onSound && onSound(n); } catch { /* sound must never break the shop */ } };
  const snap = () => state?.() ?? {};
  const cartNow = () => snap().carts?.find(k => k.i === S.cart) ?? null;
  const dev = () => (typeof document !== 'undefined' && document.body?.classList.contains('pad') ? 'pad' : 'key');
  const myId = () => (meId ? meId() : null);

  // ---- stages ----------------------------------------------------------------------------
  function begin(stage) {
    Object.assign(S, { stage, st: 0, lock: 0.25, flash: 0, msg: '', acc: 0, sweetAcc: 0, pump: 0, sweet: 0, queue: [], sentAt: -9 });
    if (stage === 'gas') { S.pumpS = newPump(); S.handle = 0; S.local = S.can ? 0 : fuelOf(cartNow()); S.shown = S.local; S.boost0 = cartNow()?.boost ?? 0; S.flowing = false; S.green = false; }
    if (stage === 'fix') { S.job = jobFor(cartNow()); S.shown = S.job.at; S.spot = pickSpot(S.job.prog.length, rank(), i => spotDone(S.job, i), busy); startSpot(); }
    if (stage === 'mfix') { S.hits = snap().broken?.hits ?? 0; startSpot(); }
  }
  function startSpot() { S.spin = newSpin(); S.jack = newJack(); S.ringT = 0; S.lastQ = null; S.flash = 0; }
  const cashNow = () => snap().cash ?? 0;
  function choose(i) {
    if (S.jobs.mach) {   // a broken machine (breakdownrules.js): the bolts, or pay to skip
      if (i === 0) begin('mfix');
      else if (S.mach.cost != null && cashNow() >= S.mach.cost) { try { onPay && onPay(); } catch { /* the server decides */ } S.stage = 'paid'; S.st = 0; snd('clink'); }
      return;
    }
    begin(i === 0 ? 'gas' : 'fix');
  }
  function menu() {
    if (S.jobs.mach || (S.jobs.gas && S.jobs.fix)) { S.stage = 'menu'; S.st = 0; S.lock = 0.25; sel = 0; return; }
    begin(S.jobs.gas ? 'gas' : 'fix');
  }
  function finish(kind) {
    S.stage = 'done'; S.st = 0; S.kind = kind;
    S.joke = pick(GARAGE_JOKES[kind]);
    snd('ding');
  }
  function leaveOrMenu() {
    if (S.jobs.mach) close();
    else if (S.jobs.gas || S.jobs.fix) { if (S.jobs.gas && S.jobs.fix) menu(); else begin(S.jobs.gas ? 'gas' : 'fix'); } else close();
  }

  // ---- co-op: who else is in the shop ------------------------------------------------------------
  // The Rats at the pump (on foot) or in a cart parked at it, me included, in id order: my place spreads a crew over the spots.
  function shopIds() {
    const s = snap(), carts = s.carts ?? [];
    return (s.players ?? []).filter(p => p.online !== false && (atPump(p) || carts.some(k => k.driver === p.id && cartAtPump(k)))).map(p => p.id).sort();
  }
  function rank() { const ids = shopIds(), i = ids.indexOf(myId()); return i < 0 ? 0 : i; }
  // A mate is on spot i: the server's job says someone else did the last step there.
  const busy = i => { const by = S.job?.by?.[i]; return by != null && by !== myId(); };

  // ---- input: every device turned into one frame's gestures ---------------------------------------
  const held = (...codes) => codes.some(k => keys.has(k));
  function gather() {
    const p = padNow, g = { y: 0, vx: 0, vy: 0, side: 0, act: false, spot: 0 };
    const kx = (held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0), ky = (held('KeyS', 'ArrowDown') ? 1 : 0) - (held('KeyW', 'ArrowUp') ? 1 : 0);
    if (p) {
      const lt = (p.lt ?? 0) > 0.5, rt = (p.rt ?? 0) > 0.5;
      g.y = Math.abs(p.ly) > 0.2 ? p.ly : Math.abs(p.ry) > 0.2 ? p.ry : lt && !rt ? -1 : rt && !lt ? 1 : 0;
      [g.vx, g.vy] = Math.hypot(p.lx, p.ly) > 0.5 ? [p.lx, p.ly] : [p.rx, p.ry];
      g.side = lt && !rt ? -1 : rt && !lt ? 1 : p.lx < -0.6 ? -1 : p.lx > 0.6 ? 1 : 0;
      g.act = !!p.pressed?.[0];
      g.spot = (p.pressed?.[5] ? 1 : 0) - (p.pressed?.[4] ? 1 : 0);
    }
    if (!g.y && ky) g.y = ky;
    if (!g.vx && !g.vy && (kx || ky)) { const m = Math.hypot(kx, ky); g.vx = kx / m; g.vy = ky / m; }
    if (!g.side && kx) g.side = kx;
    if (ptr.down) {   // a drag: the handle follows the pointer's height, the bolt its angle, the jack its side
      if (!g.y) g.y = clamp((ptr.y - LEVER.y) / LEVER.r, -1, 1);
      const dx = ptr.x - WORK.x, dy = ptr.y - WORK.y, m = Math.hypot(dx, dy);
      if (!g.vx && !g.vy && m > 18) { g.vx = dx / m; g.vy = dy / m; }
      if (!g.side) g.side = dx < -40 ? -1 : dx > 40 ? 1 : 0;
    }
    if (ptr.act) { g.act = true; ptr.act = false; }
    if (S.keyAct) { g.act = true; S.keyAct = false; }
    if (S.keySpot) { g.spot = S.keySpot; S.keySpot = 0; }
    return g;
  }

  // ---- the pump -------------------------------------------------------------------------------------
  // The card never calls the tank (or the can) full on its own: the server says so (its rate limit may trim a report that
  // arrived bunched up), and until then the gauge stops just short of the top and the pump keeps working.
  function tickGas(dt, g) {
    const cart = cartNow(), srv = S.can ? 0 : fuelOf(cart);
    if (S.can ? !!snap().players?.find(p => p.id === myId())?.can : srv >= 0.999) {
      flush(); S.jobs.gas = false;
      finish(S.can ? 'can' : (cart?.boost ?? 0) > S.boost0 + 0.5 ? 'perfect' : 'full');   // the server's TURBO is the PERFECT
      return;
    }
    S.handle = g.y;
    const strokes = S.lock <= 0 ? strokeStep(S.pumpS, g.y) : 0;
    if (strokes) snd('chop');
    const r = pumpStep(S.pumpS, dt, strokes);
    if (r.kicked) snd('chop');
    S.flowing = r.flow; S.green = r.green && S.flowing;
    if (S.flowing) {
      const sw = S.green ? dt : 0, amt = flowOf(dt, sw) / (S.can ? GARAGE.CAN_FILL : 1);
      S.local = Math.min(SHORT, Math.max(S.local, srv) + amt); S.pump += dt; S.acc += dt; S.sweet += sw; S.sweetAcc += sw;
      if (S.acc >= REPORT_EVERY) flush();
      if (Math.floor(S.t * 6) !== Math.floor((S.t - dt) * 6)) snd('pour');
    } else { if (S.acc > 0) flush(); if (!S.can && S.t - S.sentAt > RESYNC) S.local = srv; else S.local = Math.max(S.local, srv); }
    S.shown += (S.local - S.shown) * Math.min(1, dt * 12);
  }
  function flush() {
    if (S.acc <= 0) return;
    const rep = { secs: +S.acc.toFixed(3), sweet: +Math.min(S.acc, S.sweetAcc).toFixed(3) };
    try { if (S.can) onCan && onCan(rep); else onGas && onGas({ cart: S.cart, ...rep }); } catch { /* the server decides */ }
    S.acc = 0; S.sweetAcc = 0; S.sentAt = S.t;
  }

  // ---- the repair ------------------------------------------------------------------------------------
  // The card shows my steps at once (repairTurn, the server's own sum) and takes the server's job as it is once the server
  // has had time to see them all (RESYNC after my last report), so a refused step can never leave the card ahead of it.
  // ALL TIGHT waits for the server's wear to reach 0.
  function tickFix(dt, g) {
    const cart = cartNow(); if (!cart) return;
    if (wearOf(cart) <= 0) { S.jobs.fix = false; finish('fixed'); return; }
    const srvJob = jobFor(cart), sameJob = srvJob.w0 === S.job.w0 && srvJob.prog.length === S.job.prog.length;
    if (!sameJob || (!S.queue.length && S.t - S.sentAt > RESYNC)) S.job = srvJob;
    else { S.job = { ...S.job, prog: S.job.prog.map((p, i) => Math.max(p, srvJob.prog[i])), by: srvJob.by ?? S.job.by }; S.job.at = jobWear(S.job); }
    const n = S.job.prog.length;
    if (!sameJob) S.spot = -1;
    if (g.spot && n) for (let k = 1; k <= n; k++) { const i = ((Math.max(0, S.spot) + g.spot * k) % n + n) % n; if (!spotDone(S.job, i)) { if (i !== S.spot) { S.spot = i; startSpot(); } break; } }
    if (S.spot < 0 || spotDone(S.job, S.spot)) { const i = pickSpot(n, rank(), j => spotDone(S.job, j), busy); if (i !== S.spot) { S.spot = i; startSpot(); } }
    if (S.spot >= 0 && S.lock <= 0) {
      const kind = spotKinds(S.job.w0)[S.spot];
      let q = null;
      if (kind === 'dent') { S.ringT += dt; if (g.act) { q = knockQ(ringPhase(S.ringT)); S.ringT = 0; } }
      else if (kind === 'bolt') q = spinStep(S.spin, g.vx, g.vy, dt);
      else q = jackStep(S.jack, g.side, dt);
      if (q) step(q);
    }
    sendQueued(r => onFix && onFix({ cart: S.cart, spot: r.spot, q: r.q }));
    S.shown += (S.job.at - S.shown) * Math.min(1, dt * 10);
  }
  function step(q) {
    const r = repairTurn({ wear: S.job.at, rep: S.job }, S.spot, q, myId());
    if (!r) return;
    S.job = r.job; S.queue.push({ spot: S.spot, q }); S.lastQ = q; S.flash = 0.45;
    snd(spotDone(S.job, S.spot) ? 'ding' : q === 'good' ? 'clink' : 'chop');
  }
  function sendQueued(send) {
    if (!S.queue.length || S.t - S.sentAt < STEP_GAP) return;
    try { send(S.queue.shift()); } catch { /* the server decides */ }
    S.sentAt = S.t;
  }

  // ---- a broken machine: spin its bolts -------------------------------------------------------------------
  function tickMend(dt, g) {
    const b = snap().broken;
    if (!b) { finish('fixed'); return; }
    S.hits = !S.queue.length && S.t - S.sentAt > RESYNC ? b.hits ?? 0 : Math.max(S.hits, b.hits ?? 0);
    if (S.lock <= 0 && S.hits < BREAK.HITS - 1e-9) {
      const q = spinStep(S.spin, g.vx, g.vy, dt);
      if (q) { S.hits += hitValue(q); S.queue.push({ q }); S.lastQ = q; S.flash = 0.45; snd(q === 'good' ? 'clink' : 'chop'); }
    }
    sendQueued(r => onMend && onMend({ q: r.q }));
  }

  // ---- events from main.js ---------------------------------------------------------------------------
  function press() {   // Ⓐ / Space / click on a card: true when it was used here (else the game reads it as a knock)
    if (S.stage === 'menu') { if (S.lock <= 0) choose(sel); return true; }
    if (S.stage === 'done') { if (S.st > 0.5) leaveOrMenu(); return true; }
    return false;
  }
  function pointerPos(e) {
    if (!cv) return null;
    const r = cv.getBoundingClientRect();
    return r.width ? { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H } : null;
  }
  const cardAt = p => { if (!p) return -1; for (let i = 0; i < 2; i++) if (p.x >= CARD.x(i) && p.x <= CARD.x(i) + CARD.w && p.y >= CARD.y && p.y <= CARD.y + CARD.h) return i; return -1; };
  function spotAt(p) {
    if (!p || S.stage !== 'fix') return -1;
    const kinds = spotKinds(S.job.w0);
    for (let i = 0; i < kinds.length; i++) { const [x, y] = spotPos(kinds, i); if (Math.hypot(p.x - x, p.y - y) < 24) return i; }
    return -1;
  }
  function handlePointer(type, e) {
    if (!opened || !S) return;
    const p = pointerPos(e);
    if (S.stage === 'menu') {
      const i = cardAt(p);
      if (type === 'move' && i >= 0) sel = i;
      else if (type === 'down' && i >= 0 && S.lock <= 0) { sel = i; choose(i); }
      return;
    }
    if (p) { ptr.x = p.x; ptr.y = p.y; }
    if (type === 'down') {
      const s = spotAt(p);
      if (s >= 0 && !spotDone(S.job, s)) { if (s !== S.spot) { S.spot = s; startSpot(); } return; }   // a click on a damage marker picks that spot
      ptr.down = true; if (!press()) ptr.act = true;
    } else if (type === 'up') ptr.down = false;
  }
  const ACT_KEYS = ['Space', 'Enter'];   // fb4 controls: E opened the card, so E does nothing inside it (no double act)
  const GAME_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', ...ACT_KEYS];
  function handleKey(type, e) {
    if (!opened || !S || !e) return false;
    const k = e.code || e.key, down = type === 'down';
    if (down && (k === 'Escape' || e.key === 'Escape')) { close(); return true; }
    if (!GAME_KEYS.includes(k)) return false;
    if (!down) { keys.delete(k); return true; }
    if (e.repeat) return true;
    keys.add(k);
    if (S.stage === 'menu' && ['KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight'].includes(k)) sel = clamp(sel + (k === 'KeyD' || k === 'ArrowRight' ? 1 : -1), 0, 1);
    if (k === 'Tab') S.keySpot = e.shiftKey ? -1 : 1;
    if (ACT_KEYS.includes(k) && !press()) S.keyAct = true;
    return true;
  }
  function stepPad(pad) {
    if (!opened || !S) return;
    padNow = pad || null;
    if (!pad) { padNav = 0; return; }
    const pressed = pad.pressed || [];
    if (pressed[1]) { close(); return; }
    const sx = pad.lx || 0, dirNow = sx > 0.6 ? 1 : sx < -0.6 ? -1 : 0;
    let nav = (pressed[15] ? 1 : 0) - (pressed[14] ? 1 : 0);
    if (S.stage === 'menu') { if (!nav && dirNow && dirNow !== padNav) nav = dirNow; if (nav) sel = clamp(sel + nav, 0, 1); }
    else if (nav && S.stage === 'fix') S.keySpot = nav;   // the D-pad also steps through the spots
    padNav = dirNow;
    if (pressed[0] && press()) padNow = { ...pad, pressed: [] };   // Ⓐ on a card is not also a knock
  }

  function tick(dt) {
    if (!opened || !S) return;
    dt = clamp(dt || 0, 0, 0.05);
    S.t += dt; S.st += dt; S.lock = Math.max(0, S.lock - dt); S.flash = Math.max(0, S.flash - dt);
    const g = gather(); if (padNow) padNow = { ...padNow, pressed: [] };   // a pad press is read once
    if (S.stage === 'gas') tickGas(dt, g);
    else if (S.stage === 'fix') tickFix(dt, g);
    else if (S.stage === 'mfix') tickMend(dt, g);
    else if (S.stage === 'paid') { if (!snap().broken) finish('fixed'); }
    else if (S.stage === 'done' && S.st > 3) leaveOrMenu();
    if (opened) draw();
  }

  // ---- drawing ------------------------------------------------------------------------------------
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
  function drawMenu() {
    text(c, S.jobs.mach ? `THE ${S.mach.label.toUpperCase()} IS DOWN` : 'WHAT NEEDS DOING?', 22, 34, 36, ACCENT, 'left');
    const cart = cartNow();
    const cards = S.jobs.mach ? [['SPIN BOLTS', `${BREAK.HITS} BOLTS`, true], ['FIX NOW', S.mach.cost == null ? '' : `$${S.mach.cost}`, S.mach.cost != null && cashNow() >= S.mach.cost]] : [['GAS', `${Math.round(fuelOf(cart) * 100)}% FULL`, S.jobs.gas], ['FIX', wearTone(wearOf(cart)) === 'ok' ? 'LIKE NEW' : wearTone(wearOf(cart)) === 'worn' ? 'DENTED' : 'BEAT UP', S.jobs.fix]];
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
  function drawLever() {
    const { x, y, r } = LEVER, hy = y + clamp(S.handle, -1, 1) * r;
    c.fillStyle = 'rgba(255,255,255,0.12)'; rrect(c, x - 14, y - r - 14, 28, r * 2 + 28, 14); c.fill();
    c.strokeStyle = 'rgba(255,248,236,0.4)'; c.lineWidth = 2; rrect(c, x - 14, y - r - 14, 28, r * 2 + 28, 14); c.stroke();
    c.fillStyle = S.pumpS.kick > 0 ? BAD : ACCENT; rrect(c, x - 46, hy - 13, 92, 26, 13); c.fill();
    text(c, '▲', x, y - r - 34, 22, DIM); text(c, '▼', x, y + r + 34, 22, DIM);
  }
  function drawDial() {
    const { x, y, r, a0, sweep } = DIAL, ang = v => a0 + sweep * clamp(v, 0, 1);
    const arc = (v0, v1, col) => { c.strokeStyle = col; c.lineWidth = 22; c.beginPath(); c.arc(x, y, r, ang(v0), ang(v1)); c.stroke(); };
    arc(0, PUMP.FLOW, 'rgba(255,255,255,0.15)'); arc(PUMP.FLOW, PUMP.GREEN[0], 'rgba(255,248,236,0.45)');
    arc(PUMP.GREEN[0], PUMP.GREEN[1], GREEN); arc(PUMP.GREEN[1], 0.9, 'rgba(255,248,236,0.45)'); arc(0.9, 1, BAD);
    const a = ang(S.pumpS.p);
    c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6)); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill();
    const word = S.pumpS.kick > 0 ? ['KICKED OFF!', BAD] : S.green ? ['DOUBLE FLOW', GREEN] : S.flowing ? (S.pumpS.p > PUMP.GREEN[1] ? ['EASY NOW', ACCENT] : ['FASTER', DIM]) : ['PUMP IT', DIM];
    text(c, word[0], x, y + r + 34, 30, word[1]);
  }
  function drawGas() {
    const mates = shopIds().length - 1;
    text(c, S.can ? 'FILL THE GAS CAN' : 'FILL THE TANK', 22, 34, 36, ACCENT, 'left');
    if (!S.can && mates > 0) text(c, `+${mates} RAT${mates > 1 ? 'S' : ''} PUMPING`, 618, 34, 22, MATE, 'right');
    drawLever(); drawDial();
    drawGauge(510, 70, 70, 210, S.shown, S.can ? 'CAN' : `${Math.round(S.shown * 100)}%`);
    if (S.flowing) { c.strokeStyle = S.green ? GREEN : INK; c.lineWidth = 8; c.beginPath(); c.moveTo(420, 130); c.quadraticCurveTo(470, 80, 510, 100); c.stroke(); }
  }
  function drawSpotIcon(kind, x, y, s, col) {
    c.fillStyle = col; c.strokeStyle = col; c.lineWidth = Math.max(2, s / 6);
    if (kind === 'tire') { c.beginPath(); c.arc(x, y, s, 0, 7); c.stroke(); c.beginPath(); c.arc(x, y, s * 0.35, 0, 7); c.fill(); }
    else if (kind === 'bolt') { c.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); } c.closePath(); c.fill(); }
    else { c.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.3; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); c.lineTo(x + Math.cos(a + 0.5) * s * 0.55, y + Math.sin(a + 0.5) * s * 0.55); } c.stroke(); }   // a crumple: cracks out from the middle
  }
  function drawPips(x, y, prog, steps) {
    for (let i = 0; i < steps; i++) {
      const f = clamp(prog - i, 0, 1), px = x + (i - (steps - 1) / 2) * 34;
      c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.arc(px, y, 11, 0, 7); c.fill();
      if (f > 0) { c.fillStyle = GREEN; c.beginPath(); c.arc(px, y, 11 * Math.sqrt(f), 0, 7); c.fill(); }
    }
  }
  function drawWork(kind, prog) {
    const { x, y } = WORK;
    if (kind === 'dent') {
      c.fillStyle = '#c9ced3'; c.beginPath(); c.arc(x, y, DENT_R, 0, 7); c.fill(); drawSpotIcon('dent', x, y, DENT_R * 0.7, '#5b6168');
      c.strokeStyle = 'rgba(111,207,124,0.45)'; c.lineWidth = 14; c.beginPath(); c.arc(x, y, DENT_R, 0, 7); c.stroke();
      const ph = ringPhase(S.ringT), rr = DENT_R * 3 * (1 - ph);   // on the dent at phase 2/3
      c.strokeStyle = knockQ(ph) === 'good' ? GREEN : INK; c.lineWidth = 6; c.beginPath(); c.arc(x, y, Math.max(3, rr), 0, 7); c.stroke();
    } else if (kind === 'bolt') {
      c.strokeStyle = 'rgba(255,255,255,0.2)'; c.lineWidth = 14; c.beginPath(); c.arc(x, y, 62, 0, 7); c.stroke();
      c.strokeStyle = GREEN; c.beginPath(); c.arc(x, y, 62, -Math.PI / 2, -Math.PI / 2 + spinTurn(S.spin) * Math.PI * 2); c.stroke();
      c.save(); c.translate(x, y); c.rotate((S.spin.a ?? -Math.PI / 2) + Math.PI / 2); drawSpotIcon('bolt', 0, 0, 34, '#c9ced3'); c.fillStyle = '#5b6168'; c.fillRect(-6, -40, 12, 22); c.restore();
      text(c, '↻', x + 92, y, 40, DIM);
    } else {
      const lift = prog / GARAGE.SPOT_STEPS;
      c.fillStyle = '#e0b02a'; c.fillRect(x - 30, y + 30 - lift * 24, 60, 14 + lift * 24);
      c.fillStyle = '#222'; c.beginPath(); c.arc(x, y - lift * 24, 40, 0, 7); c.fill(); c.fillStyle = '#888'; c.beginPath(); c.arc(x, y - lift * 24, 14, 0, 7); c.fill();
      for (const [sd, lab] of [[-1, PAD.LT], [1, PAD.RT]]) {
        const on = S.jack.side === sd;
        c.fillStyle = on ? ACCENT : 'rgba(255,255,255,0.15)'; rrect(c, x + sd * 110 - 34, y - 22, 68, 44, 12); c.fill();
        text(c, dev() === 'pad' ? lab : sd < 0 ? '◀' : '▶', x + sd * 110, y, 24, on ? '#2a1d10' : DIM);
      }
    }
  }
  function drawFix() {
    const kinds = spotKinds(S.job.w0), n = kinds.length, mine = S.spot;
    text(c, 'FIX THE CART', 22, 34, 36, ACCENT, 'left');
    const left = S.job.prog.filter((_, i) => !spotDone(S.job, i)).length;
    text(c, left ? `${left} SPOT${left > 1 ? 'S' : ''} LEFT` : 'CHECKING…', 540, 34, 24, left ? INK : DIM, 'right');
    drawCart(CART.x, CART.y, wearTone(S.shown));
    for (let i = 0; i < n; i++) {
      const [x, y] = spotPos(kinds, i), done = spotDone(S.job, i), mate = !done && i !== mine && busy(i);
      c.fillStyle = done ? GREEN : i === mine ? ACCENT : mate ? MATE : 'rgba(30,24,44,0.9)'; c.beginPath(); c.arc(x, y, 20, 0, 7); c.fill();
      if (i === mine && !done) { c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 25 + Math.sin(S.t * 6) * 2, 0, 7); c.stroke(); }
      if (done) text(c, '✓', x, y + 1, 24, '#14301a'); else drawSpotIcon(kinds[i], x, y, 11, i === mine || mate ? '#2a1d10' : INK);
      if (mate) text(c, 'MATE', x, y - 32, 14, MATE);
    }
    drawGauge(570, 70, 46, 190, S.shown, 'WEAR', false);
    if (mine < 0) { text(c, left ? 'YOUR MATES HAVE IT' : 'CHECKING…', 320, 300, 30, MATE); return; }
    const prog = S.job.prog[mine];
    text(c, S.flash > 0 ? (S.lastQ === 'good' ? 'CLEAN!' : 'SLOPPY') : KIND_NAME[kinds[mine]], 40, 262, 26, S.flash > 0 ? (S.lastQ === 'good' ? GREEN : ACCENT) : INK, 'left');
    drawWork(kinds[mine], prog);
    drawPips(520, 320, prog, GARAGE.SPOT_STEPS);
  }
  function drawMend() {
    text(c, `FIX THE ${S.mach.label.toUpperCase()}`, 22, 34, 36, ACCENT, 'left');
    c.fillStyle = '#c0392b'; rrect(c, 60, 80, 150, 130, 14); c.fill(); c.fillStyle = '#1b2a1b'; c.fillRect(82, 100, 106, 38); text(c, 'OUT OF ORDER', 135, 186, 16, BAD);
    drawWork('bolt', 0);
    text(c, S.flash > 0 ? (S.lastQ === 'good' ? 'CLEAN!' : 'SLOPPY') : 'SPIN THE BOLTS', 40, 262, 26, S.flash > 0 ? (S.lastQ === 'good' ? GREEN : ACCENT) : INK, 'left');
    drawPips(520, 320, S.hits, BREAK.HITS);
  }
  function drawDone() {
    text(c, S.kind === 'fixed' ? (S.jobs.mach ? 'BACK IN BUSINESS' : 'ALL TIGHT') : S.kind === 'perfect' ? 'PERFECT FILL' : S.kind === 'can' ? 'CAN FULL' : 'FULL TANK', 320, 150, 52, S.kind === 'perfect' ? ACCENT : GREEN);
    if (S.kind === 'can') text(c, 'CARRY IT TO THE DRY CART', 320, 215, 28, INK);
    if (S.kind === 'perfect') text(c, `TURBO ${GARAGE.PERFECT_BOOST} S`, 320, 215, 28, INK);
    text(c, S.joke, 320, 280, 20, DIM, 'center', 600);
  }
  // The hint line: every button named through bindings.js (btn / PAD), for the device last used.
  function hint() {
    const d = dev(), pad = d === 'pad', leave = `${btn('gleave', d)} to leave`, spin = pad ? `Spin ${btn('gpump', d)} round` : `${btn('gspin', d)} round in turn, or drag circles`;
    if (S.stage === 'menu') return `${btn('nav', d)} to choose · ${btn('gknock', d)} to start · ${leave}`;
    if (S.stage === 'gas') return pad ? `${btn('gpump', d)} up and down, or ${PAD.LT} ${PAD.RT} in turn · stay in the green · ${leave}` : `${btn('gpump', d)} in turn, or drag the handle · stay in the green · ${leave}`;
    if (S.stage === 'fix' && S.spot >= 0) {
      const kind = spotKinds(S.job.w0)[S.spot], next = `${btn('gspot', d)} next spot`;
      if (kind === 'dent') return `${btn('gknock', d)} as the ring hits the dent · ${next} · ${leave}`;
      if (kind === 'bolt') return `${spin} · ${next} · ${leave}`;
      return `${pad ? `${PAD.LT}, ${PAD.RT}` : btn('gjack', d)} in turn, fast · ${next} · ${leave}`;
    }
    if (S.stage === 'mfix') return `${spin} · ${leave}`;
    if (S.stage === 'fix') return leave;
    return `${btn('gknock', d)} to continue`;
  }
  function draw() {
    if (!c) return;
    c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    c.clearRect(0, 0, W, H);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(46,38,66,0.96)'); g.addColorStop(1, 'rgba(26,20,38,0.98)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (S.stage === 'menu') drawMenu(); else if (S.stage === 'gas') drawGas(); else if (S.stage === 'fix') drawFix(); else if (S.stage === 'mfix') drawMend();
    else if (S.stage === 'paid') { text(c, 'PAID', 320, 190, 52, GREEN); text(c, 'THE MECHANIC WAVES', 320, 260, 22, DIM); }
    else drawDone();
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
  // open({ cart: index, gas: bool, fix: bool }) / open({ can: true }) / open({ machine, label, cost }).
  function open(opts = {}) {
    if (!built) build();
    S = { t: 0, st: 0, lock: 0.25, cart: opts.cart | 0, jobs: { gas: !!opts.gas || !!opts.can, fix: !!opts.fix && !opts.can }, stage: 'menu', can: !!opts.can, queue: [], sentAt: -9 };
    if (opts.machine) { S.jobs = { mach: true }; S.mach = { id: opts.machine, label: opts.label ?? 'machine', cost: opts.cost ?? null }; }
    else if (!S.jobs.gas && !S.jobs.fix) S.jobs.gas = true;
    opened = true; wrapEl.style.display = 'flex';
    keys.clear(); ptr.down = false; ptr.act = false; padNow = null;
    menu(); draw();
  }
  function close() {
    if (!opened) return;
    if (S?.stage === 'gas' && S.acc > 0) flush();
    if (S?.queue?.length && S.t - S.sentAt >= STEP_GAP) sendQueued(r => (S.stage === 'mfix' ? onMend && onMend({ q: r.q }) : onFix && onFix({ cart: S.cart, spot: r.spot, q: r.q })));   // the last step, if its gap is up
    opened = false; if (wrapEl) wrapEl.style.display = 'none';
    keys.clear(); ptr.down = false; padNow = null;
  }
  // For scripts/flows.mjs (rr.garage.debug in ?debug): what is on the card, so a bot can play it like a player.
  const debug = () => (S ? { stage: S.stage, spot: S.spot ?? null, kind: S.stage === 'fix' && S.spot >= 0 ? spotKinds(S.job.w0)[S.spot] : S.stage === 'mfix' ? 'bolt' : null, ring: S.ringT ?? 0, pressure: S.pumpS?.p ?? 0, kick: S.pumpS?.kick ?? 0, job: S.job ?? null } : null);
  return { open, close, get isOpen() { return opened; }, handlePointer, handleKey, stepPad, tick, debug };
}
