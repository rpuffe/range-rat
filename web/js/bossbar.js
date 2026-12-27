// The MOW-E boss bar (owner: "a giant health meter for MOW-E, kinda like a Fallout health bar").
// A wide, segmented bar across the top of the screen through the wash fight: MOW-E's name over it, the gunk left as the
// fill (it drains as the crew sprays), and a pale "chunk" trail that catches up a beat later so every hit reads.
// Xbox rules: the DOM is touched only when the 5 % step, the cough or the name changes (about 20 writes a fight); the
// fill and trail move by transform (compositor only); nothing here allocates per frame.
import { gunkPct } from './mowe.js';

// Pure: what the bar shows for a mower snapshot. -> { on, name, pct, cough, side }
export function bossBarSpec(snap) {
  const on = !!snap && snap.kind === 'boss' && snap.phase === 'hunt';
  if (!on) return { on: false, name: '', pct: 0, cough: false, side: '' };
  const cough = !!snap.cough, pct = gunkPct(snap.gunk);
  const stage = snap.stage ?? 1;
  const name = (snap.encore ? 'MOW-E 2.0' : 'MOW-E') + (snap.enraged ? ' · ENRAGED' : stage === 2 ? ' · ANGRY' : '');
  // the one thing to do about what it is doing now; clumps in the air are the last thing named
  const tell = snap.lane ? (snap.lane.locked ? 'DODGE!' : 'CHARGE') :
    snap.laser ? (snap.laser.lock ? 'STEP OUT!' : 'LASER') :
    snap.spin ? (snap.spin.on ? 'BLADES!' : 'BLADES · BACK OFF!') :
    snap.shots?.length || snap.lob ? 'INCOMING · MOVE!' : '';
  const left = snap.shakeIn ?? 0, clock = left > 0 && left <= 30 ? ` · 0:${String(left).padStart(2, '0')}` : '';   // the last half minute: it is about to shake the rest off (no bounty)
  const side = (cough ? 'COUGHING · SPRAY!' : tell ? `${tell} · ${pct}%` : `GUNK ${pct}%`) + clock;
  return { on, name, pct, cough, side, stage };
}

const CSS = `
#mowe-bar{position:fixed;left:50%;top:clamp(54px,7vh,92px);transform:translateX(-50%);width:min(58vw,920px);z-index:28;pointer-events:none;opacity:0;transition:opacity .2s;
  font:900 clamp(12px,1.54vw,25px)/1.1 system-ui,sans-serif;letter-spacing:.025em;color:#fff4d1;
  padding:.36em .69em .46em;border:.12em solid #ffe3a0;background:#113f38;border-radius:.86em;box-shadow:0 .21em #092b29}
#mowe-bar.on{opacity:1}
body:has(#mowe-bar.on) #value{visibility:hidden}
#mowe-bar .hd{display:flex;justify-content:space-between;align-items:center;margin:0 .18em .3em}
#mowe-bar .nm{color:#ffcf56}
#mowe-bar.s2{background:#5a3a14;border-color:#ffb84a}
#mowe-bar.hot{background:#8a1d18;border-color:#ff6a3a;box-shadow:0 .21em #3a0a08,0 0 1.2em rgba(255,60,30,.75)}
#mowe-bar.hot .nm{color:#fff}
#mowe-bar .mk{position:absolute;top:0;bottom:0;width:.22em;margin-left:-.11em;background:#fff4d1;opacity:.9}
#mowe-bar .fr{position:relative;height:clamp(18px,2vw,34px);border-radius:99px;overflow:hidden;background:#092b29}
#mowe-bar .tr,#mowe-bar .fl{position:absolute;inset:3px;transform-origin:0 50%}
#mowe-bar .tr{background:#fff1a8;transition:transform .55s ease-in .35s}
#mowe-bar .fl{background:linear-gradient(#ffcc58,#ef8231 60%,#cf5522);transition:transform .12s}
#mowe-bar.lo .fl{background:linear-gradient(#b8d94a,#7da12a 60%,#55701c)}
#mowe-bar .tk{position:absolute;inset:3px;background:repeating-linear-gradient(90deg,transparent 0 calc(5% - 3px),rgba(8,14,8,.9) calc(5% - 3px) 5%)}
#mowe-bar.cough .fr{border-color:#7dffb0;background:rgba(20,90,50,.85)}
#mowe-bar.cough .sd{color:#7dffb0}
`;

let el = null, fill = null, trail = null, nameEl = null, sideEl = null;
let hot = false, angry = false, shown = false, lastPct = -1, lastSide = '', lastName = '', lastCough = false, lastLo = false;

function dom() {
  if (el || typeof document === 'undefined') return el;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'mowe-bar';
  el.innerHTML = '<div class="hd"><span class="nm"></span><span class="sd"></span></div><div class="fr"><div class="tr"></div><div class="fl"></div><div class="tk"></div><div class="mk" style="left:66%"></div><div class="mk" style="left:33%"></div></div>';
  nameEl = el.querySelector('.nm'); sideEl = el.querySelector('.sd'); fill = el.querySelector('.fl'); trail = el.querySelector('.tr');
  document.body.appendChild(el);
  return el;
}

// Call every frame with the mower snapshot; it writes only on change.
export function bossBarTick(snap) {
  const s = bossBarSpec(snap);
  if (!s.on) { if (shown) { shown = false; el.classList.remove('on'); lastPct = -1; lastSide = sideEl.textContent = ''; } return; }
  if (!dom()) return;
  if (hot !== !!snap.enraged) { hot = !!snap.enraged; el.classList.toggle('hot',hot); }
  if (angry !== (s.stage === 2)) { angry = s.stage === 2; el.classList.toggle('s2',angry); }
  if (s.name !== lastName) { lastName = s.name; nameEl.textContent = s.name; }
  if (s.side !== lastSide) { lastSide = s.side; sideEl.textContent = s.side; }
  if (s.pct !== lastPct) {
    const k = `scaleX(${Math.max(0, s.pct) / 100})`;
    if (lastPct < 0) { trail.style.transition = 'none'; trail.style.transform = k; void trail.offsetWidth; trail.style.transition = ''; }   // a fresh fight: no trail sweep
    else trail.style.transform = k;
    fill.style.transform = k; lastPct = s.pct;
  }
  const lo = s.pct <= 33;
  if (lo !== lastLo) { lastLo = lo; el.classList.toggle('lo', lo); }
  if (s.cough !== lastCough) { lastCough = s.cough; el.classList.toggle('cough', s.cough); }
  if (!shown) { shown = true; el.classList.add('on'); }
}
