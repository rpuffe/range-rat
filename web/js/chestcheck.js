// Range Rat: "Skill Check: Sleight of Paw", the overlay on Gary's chest (fb4 chest lane, design/fb4-chest.md).
// The server owns the check (checkrules.js, crew.mjs): the DC, the party's dice, every d20. This only draws it:
//   party   the DC slams in, the party lines up one parchment card at a time, each with a sting; mates tap Ⓐ to cheer
//   ready   the opener presses Ⓐ to roll
//   roll    a big d20 spins, drops hard (slam, shake, dust), lands on the server's number; the modifiers tally against the DC
//   fail    Use Inspiration? Ⓐ rerolls
//   won     SUCCESS, the pay; then the server ends the check and the overlay closes
// main.js calls sync(wire, inCave) and tick(dt) every frame, and routes keys / pad / clicks here while it is open.
// Closed with no check, sync and tick return at once. Built lazily on first open; the die and the cards are built once.
import { CHECK } from './checkrules.js';
import { portrait, cardImage, parchment, createD20 } from './chestart.js';
import { btn } from './bindings.js';

const W = 960, H = 540, SCALE = 4 / 3;
const GOLD = '#ffd45a', INK = '#fff8ec', DIM = '#d9c9ae', BAD = '#ff7a6a', GOOD = '#7ee08a', PARCH = '#3b2412';
const FONT = 'Georgia, "Times New Roman", serif', SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const CARD_W = 150, CARD_H = 250, CARD_Y = 120;
const SLAM = CHECK.SPIN + CHECK.DROP * 0.55;   // when the die hits the screen, inside the roll beat
const TALLY = SLAM + 0.35, RESULT = SLAM + 0.95;
const DUST = 14;

export function createChestCheck({ root, onAct, sound, meId, money = n => `$${Math.round(n)}`, onOpen } = {}) {
  let opened = false, built = false, wrapEl = null, cv = null, c = null, die = null;
  let w = null, phase = null, seq = 0, pt = 0, skipSeq = 0, cheered = 0, lockTo = 0;   // lockTo: no press before this performance.now() (the press that opened it, a double tap)
  let cardsShown = 0, dcShown = false, rolledShown = 0, slammed = false, tallied = false, resulted = false;
  let axX = 0.6, axY = 0.8, axZ = 0;   // the spin axis of the roll in flight
  let bg = null, glowWin = null, glow20 = null;   // gradients, made once
  let layer = null, lc = null, layerKey = '', since = 0;   // the still layer (drawStill)
  const snd = (n, arg) => { try { sound && sound(n, arg); } catch { /* sound never breaks the check */ } };
  const act = a => { try { onAct && onAct(a); } catch { /* the server decides */ } };
  const dev = () => (typeof document !== 'undefined' && document.body?.classList.contains('pad') ? 'pad' : 'key');
  const mine = () => !!w && w.by === (meId ? meId() : null);
  const roll = () => w?.rolls?.at(-1) ?? null;

  function build() {
    built = true;
    wrapEl = document.createElement('div');
    wrapEl.className = 'kitchen-overlay chest-overlay';
    wrapEl.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:#08121b;z-index:62;touch-action:none;user-select:none;-webkit-user-select:none';
    cv = document.createElement('canvas'); cv.width = W * SCALE; cv.height = H * SCALE;
    cv.style.cssText = 'width:min(98vw,170vh);aspect-ratio:16/9;height:auto;border-radius:18px;box-shadow:0 12px 40px #000a';
    c = cv.getContext('2d'); wrapEl.appendChild(cv); (root || document.body).appendChild(wrapEl);
    die = createD20();
    layer = document.createElement('canvas'); layer.width = cv.width; layer.height = cv.height; lc = layer.getContext('2d');
    bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#13283a'); bg.addColorStop(1, '#0a1520');
    const glow = col => { const g = c.createRadialGradient(W / 2, 270, 40, W / 2, 270, 240); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); return g; };
    glowWin = glow('rgba(126,224,138,0.5)'); glow20 = glow('rgba(255,214,90,0.75)');
    cv.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
  }
  function open() {
    if (!built) build();
    opened = true; wrapEl.style.display = 'flex'; lockTo = performance.now() + 350; layerKey = ''; since = 1;
    try { onOpen && onOpen(); } catch { /* main.js housekeeping */ }
  }
  function close() {
    if (!opened) return;
    opened = false; if (wrapEl) wrapEl.style.display = 'none';
    w = null; phase = null;
  }

  // A new beat from the server: reset the local clock to the server's and fire the beat's one-off effects.
  function enter(next) {
    const newSeq = next.seq !== seq;
    if (newSeq) { seq = next.seq; cardsShown = 0; dcShown = false; rolledShown = 0; }
    phase = next.phase; pt = next.t;
    if (phase === 'party' || newSeq) { cardsShown = phase === 'party' ? cardsShown : next.party.length; dcShown = dcShown || phase !== 'party'; }
    if (phase === 'roll') {
      const n = next.rolls.length, k = (seq * 7 + n * 3) % 5;
      axX = [0.6, -0.7, 0.3, 0.9, -0.4][k]; axY = [0.8, 0.7, -0.95, 0.4, -0.9][k]; axZ = 0.2;
      const l = Math.hypot(axX, axY, axZ); axX /= l; axY /= l; axZ /= l;
      slammed = pt > SLAM; tallied = pt > TALLY; resulted = pt > RESULT;
      if (pt < 0.4) snd('diceWhoosh');
    } else { slammed = tallied = resulted = true; }
    if (phase === 'won' && next.skipped && rolledShown === 0) snd('fanfare');
    rolledShown = next.rolls.length;
    if (next.rolls.length) die.setRoll(next.rolls.at(-1).d);
  }

  // Every frame: the server's word (crew.pond.cave.check) and whether I am in the cave to see it.
  function sync(next, inCave) {
    if (!next) { if (opened) close(); return; }
    const me = meId ? meId() : null;
    const viewer = next.by === me || !!inCave;
    if (!viewer || skipSeq === next.seq) { if (opened) close(); return; }
    if (!opened) open();
    const prevCheers = w?.seq === next.seq ? w.cheers.length : next.cheers.length;
    if (next.seq !== seq || next.phase !== phase) enter(next);
    else if (Math.abs(next.t - pt) > 1.2) pt = next.t;   // a stall or a rejoin: take the server's clock
    if (next.cheers.length > prevCheers) snd('sting');
    w = next;
  }

  // ---- input ------------------------------------------------------------------------------------------
  function press() {
    if (!opened || !w || performance.now() < lockTo) return;
    if (mine()) { if (phase === 'ready' || phase === 'fail') { act('roll'); lockTo = performance.now() + 500; } return; }
    if ((phase === 'party' || phase === 'ready') && cheered !== w.seq) { cheered = w.seq; act('cheer'); }
  }
  function skip() {
    if (!opened || !w) return;
    if (mine() && !w.first && phase !== 'roll' && phase !== 'won') act('skip');   // later chests: the opener skips the show
    skipSeq = w.seq; close();
  }
  function handleKey(e) {
    if (e.repeat) return true;
    if (['Space', 'Enter', 'NumpadEnter'].includes(e.code)) { press(); return true; }
    if (['Escape', 'Backspace'].includes(e.code)) { skip(); return true; }
    return true;   // the overlay owns the keyboard while it is up
  }
  function stepPad(pad) {
    if (!pad?.pressed) return;
    if (pad.pressed[0]) press();
    else if (pad.pressed[1]) skip();
  }

  // ---- drawing ---------------------------------------------------------------------------------------------
  function text(s, x, y, size, col = INK, align = 'center', font = SANS, weight = 800, maxW) {
    c.font = `${weight} ${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col;
    if (maxW) c.fillText(s, x, y, maxW); else c.fillText(s, x, y);
  }
  function outline(s, x, y, size, col, stroke = '#1a0f08', font = FONT) {
    c.font = `900 ${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = Math.max(3, size / 9); c.strokeStyle = stroke; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y);
  }
  const mods = () => w.party.reduce((s, k) => s + k.v, 0) + w.cheers.reduce((s, k) => s + k.v, 0);
  function drawHeader() {
    parchment(c, 24, 14, 470, 74);
    text('SKILL CHECK', 259, 38, 18, '#8e1b1b', 'center', FONT, 900);
    text('Sleight of Paw', 259, 66, 30, PARCH, 'center', FONT, 900);
    // The DC badge: slams in at the top of the party beat.
    const k = phase === 'party' ? Math.min(1, Math.max(0, (pt - 0.2) / 0.25)) : 1;
    if (phase === 'party' && k > 0 && !dcShown) { dcShown = true; snd('diceSlam'); }
    if (k <= 0) return;
    const s = 1 + (1 - k) * 2.2, x = 860, y = 58;
    c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha = k;
    c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c.lineTo(Math.cos(a) * 52, Math.sin(a) * 52); } c.closePath();
    c.fillStyle = '#5a1414'; c.fill(); c.lineWidth = 5; c.strokeStyle = GOLD; c.stroke();
    text('DC', 0, -22, 16, GOLD, 'center', FONT, 900);
    text(String(w.dc), 0, 10, 46, INK, 'center', FONT, 900);
    c.restore();
  }
  function cardsVisible() {
    if (phase !== 'party') return w.party.length;
    return Math.max(0, Math.min(w.party.length, Math.floor((pt - CHECK.INTRO) / CHECK.CARD[w.first ? 0 : 1]) + 1));
  }
  function drawCards(dim) {
    const n = w.party.length, gap = 22, x0 = (W - (n * CARD_W + (n - 1) * gap)) / 2, vis = cardsVisible(), beat = CHECK.CARD[w.first ? 0 : 1];
    if (vis > cardsShown) { cardsShown = vis; snd('sting', vis - 1); }
    for (let i = 0; i < vis; i++) {
      const since = phase === 'party' ? pt - (CHECK.INTRO + i * beat) : 9, k = Math.min(1, since / 0.3);
      const y = CARD_Y + (1 - k) * 160, x = x0 + i * (CARD_W + gap);
      c.globalAlpha = k * (dim ? 0.3 : 1);
      const tilt = (i % 2 ? 1 : -1) * 0.025;
      c.save(); c.translate(x + CARD_W / 2, y + CARD_H / 2); c.rotate(tilt); c.drawImage(cardImage(w.party[i], CARD_W, CARD_H), -CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H); c.restore();
    }
    c.globalAlpha = 1;
  }
  function drawCheers(dim) {
    if (!w.cheers.length) return;
    c.globalAlpha = dim ? 0.4 : 1;
    w.cheers.forEach((ch, i) => {
      const x = 40 + i * 210, y = 396;
      c.fillStyle = 'rgba(246,231,193,0.95)'; c.fillRect(x, y, 196, 40); c.strokeStyle = '#8a6430'; c.lineWidth = 2; c.strokeRect(x, y, 196, 40);
      c.drawImage(portrait('cheer'), x + 4, y + 4, 32, 32);
      text(`${ch.name} cheers +${ch.v}`, x + 116, y + 20, 15, PARCH, 'center', FONT, 800, 150);
    });
    c.globalAlpha = 1;
  }
  function drawBonus() {
    text(`Bonus +${mods()}   vs   DC ${w.dc}`, W / 2, 452, 22, GOLD, 'center', FONT, 900);
  }
  // The die in the roll beat: spin high, drop hard, slam (shake, dust), bounce, settle; then tally and the verdict.
  function drawRoll() {
    const r = roll(); if (!r) return;
    const t = phase === 'roll' ? pt : 9, cx = W / 2, cy = 270, top = cy - 150;
    let x = cx, y, rad, a;
    if (t < CHECK.SPIN) { y = top + Math.sin(t * 9) * 10; rad = 70; }
    else if (t < SLAM) { const u = (t - CHECK.SPIN) / (SLAM - CHECK.SPIN); y = top + (cy - top) * u * u; rad = 70 + 45 * u; }
    else { const s = t - SLAM; y = cy - Math.abs(Math.sin(s * 13)) * 34 * Math.exp(-s * 6); rad = 115; }
    a = t < SLAM ? 16 * (SLAM - t) + 4 * (SLAM - t) * (SLAM - t) : 0.16 * Math.sin((t - SLAM) * 20) * Math.exp(-(t - SLAM) * 7);
    if (t >= SLAM && !slammed) { slammed = true; snd('diceSlam'); }
    // the shake
    const sh = t >= SLAM && t < SLAM + 0.3 ? (1 - (t - SLAM) / 0.3) * 10 : 0;
    if (sh) c.translate(Math.sin(t * 91) * sh, Math.cos(t * 77) * sh);
    // dust and sparks, straight from the time since the slam (no particle state)
    const ds = t - SLAM;
    if (ds > 0 && ds < 0.7) {
      const k = 1 - ds / 0.7;
      for (let i = 0; i < DUST; i++) {
        const ang = Math.PI + (i / (DUST - 1)) * Math.PI, sp = 260 + (i % 3) * 90;
        c.globalAlpha = k * 0.8; c.fillStyle = i % 2 ? '#e8d6a0' : '#fff0b8';
        c.beginPath(); c.arc(cx + Math.cos(ang) * sp * ds, cy + rad * 0.85 + Math.sin(ang) * sp * ds * 0.45, 5 + 5 * k, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
    }
    const verdict = t >= RESULT, nat20 = r.d === 20, nat1 = r.d === 1;
    // a shadow under the die
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(cx, cy + 128, rad * (0.55 + (y - top) / (cy - top) * 0.45), 16, 0, 0, 7); c.fill();
    if (verdict && r.pass) {   // the glow behind a pass; rays for a nat 20
      c.fillStyle = nat20 ? glow20 : glowWin; c.fillRect(cx - 260, cy - 260, 520, 520);
      if (nat20) { c.save(); c.translate(cx, cy); c.rotate(pt * 0.6); c.fillStyle = 'rgba(255,220,120,0.25)'; for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(300, -22); c.lineTo(300, 22); c.closePath(); c.fill(); } c.restore(); }
    }
    die.draw(c, x, y, rad, axX, axY, axZ, a, verdict && nat20 ? '#d99a1e' : '#c23a2b', verdict && !r.pass ? 1 : 0, verdict && !r.pass, verdict && nat20 ? '#fff6c8' : '#ffe7a8');
    if (sh) c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    // the tally, one piece at a time
    if (t >= TALLY) {
      if (!tallied) { tallied = true; snd('sting', 2); }
      const k = i => Math.min(1, Math.max(0, (t - TALLY - i * 0.18) / 0.15));
      c.globalAlpha = k(0); text(`${r.d}`, 300, 455, 40, INK, 'center', FONT, 900);
      c.globalAlpha = k(1); text(`+ ${r.mods}`, 400, 455, 34, GOLD, 'center', FONT, 900);
      c.globalAlpha = k(2); text(`= ${r.total}`, 520, 455, 40, INK, 'center', FONT, 900);
      c.globalAlpha = k(3); text(`vs DC ${w.dc}`, 680, 455, 30, DIM, 'center', FONT, 900);
      c.globalAlpha = 1;
    }
    if (verdict) {
      if (!resulted) { resulted = true; snd(r.pass ? 'fanfare' : 'trombone'); }
      const label = nat20 ? 'NAT 20!' : nat1 ? 'NAT 1!' : r.pass ? 'SUCCESS' : r.total >= w.dc - 2 ? 'SO CLOSE…' : 'FAILED';
      outline(label, cx, 108, 58, r.pass ? GOLD : BAD);
      if (nat20 && t - RESULT < 0.5) { c.fillStyle = `rgba(255,230,140,${(0.55 * (1 - (t - RESULT) / 0.5)).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    }
  }
  function prompt() {
    const d = dev(), A = btn('croll', d), B = btn('cskip', d), me = mine();
    const skipTxt = me && !w.first ? `${B} skip` : !me ? `${B} close` : '';
    let s = '';
    if (phase === 'party') s = me ? 'The party is buffing you…' : cheered === w.seq ? 'Cheered!' : `${A} Cheer them on (+1)`;
    else if (phase === 'ready') s = me ? `${A} Roll the d20` : cheered === w.seq ? 'Cheered! Waiting on the roll' : `${A} Cheer them on (+1)`;
    else if (phase === 'roll') s = '';
    else if (phase === 'fail') s = me ? `Use Inspiration?  ${A} Reroll` : 'Inspiration! One more roll';
    else if (phase === 'won') s = w.fee != null ? `SUCCESS: ${money(w.fee)} for the crew` : 'SUCCESS';
    return [s, skipTxt];
  }
  // The still part (background, header, cards, cheers, bonus): drawn straight while the party lines up, then kept on a
  // layer of its own and redrawn only when it changes (a phase, a cheer), so a frame is one drawImage plus the die.
  function drawStill(rolling) {
    c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    drawHeader();
    drawCards(rolling);
    drawCheers(rolling);
    if (!rolling) drawBonus();
  }
  function draw() {
    const rolling = phase === 'roll' || phase === 'fail' || phase === 'won';
    if (phase === 'party') drawStill(false);
    else {
      const key = `${seq}|${rolling}|${w.cheers.length}`;
      if (key !== layerKey) { layerKey = key; const main = c; c = lc; drawStill(rolling); c = main; }
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(layer, 0, 0);
      c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    }
    if (rolling) drawRoll();
    const [s, sk] = prompt();
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, H - 50, W, 50);
    if (s) {
      const pulse = (phase === 'ready' || phase === 'fail') && mine() ? 1 + Math.sin(pt * 6) * 0.04 : 1;
      c.save(); c.translate(W / 2, H - 25); c.scale(pulse, pulse); text(s, 0, 0, 26, phase === 'won' ? GOLD : INK, 'center', SANS, 900); c.restore();
    }
    if (sk) text(sk, W - 20, H - 25, 18, DIM, 'right');
  }

  // Every frame while the die moves or the party lines up; the waits (a pulsing prompt) redraw about 12 times a second.
  function tick(dt) {
    if (!opened || !w) return;
    pt += dt; since += dt;
    const busy = phase === 'party' || (phase === 'roll' && pt < RESULT + 0.6);
    if (!busy && since < 1 / 12) return;
    since = 0;
    draw();
  }
  // For scripts (rr.chestCheck.debug in ?debug): where the show is.
  const debug = () => (w ? { seq, phase, pt: +pt.toFixed(2), cards: cardsShown, rolls: w.rolls, mine: mine(), open: opened } : { open: opened });
  return { sync, tick, handleKey, stepPad, press, skip, close, debug, get isOpen() { return opened; } };
}
