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
  return { on, name: snap.encore ? 'MOW-E 2.0' : 'MOW-E', pct, cough, side: cough ? 'COUGHING · SPRAY!' : `GUNK ${pct}%` };
}

const CSS = `
#mowe-bar{position:fixed;left:50%;top:64px;transform:translateX(-50%);width:min(60vw,900px);z-index:28;pointer-events:none;opacity:0;transition:opacity .25s;
  font:900 clamp(18px,2.3vw,30px)/1 Consolas,ui-monospace,monospace;letter-spacing:.14em;color:#d8ffc8;text-shadow:0 0 8px rgba(120,255,140,.7),0 2px 0 #000}
#mowe-bar.on{opacity:1}
#mowe-bar .hd{display:flex;justify-content:space-between;align-items:flex-end;margin:0 4px 6px}
#mowe-bar .nm{font-size:1.25em}
#mowe-bar .fr{position:relative;height:clamp(20px,2.6vw,34px);border:3px solid #d8ffc8;background:rgba(8,14,8,.82);
  box-shadow:0 0 12px rgba(120,255,140,.55),inset 0 0 10px rgba(0,0,0,.8)}
#mowe-bar .tr,#mowe-bar .fl{position:absolute;inset:3px;transform-origin:0 50%}
#mowe-bar .tr{background:#fff1a8;transition:transform .55s ease-in .35s}
#mowe-bar .fl{background:linear-gradient(#a3902e,#6d5c19 60%,#4d4012);transition:transform .12s}
#mowe-bar.lo .fl{background:linear-gradient(#b8d94a,#7da12a 60%,#55701c)}
#mowe-bar .tk{position:absolute;inset:3px;background:repeating-linear-gradient(90deg,transparent 0 calc(5% - 3px),rgba(8,14,8,.9) calc(5% - 3px) 5%)}
#mowe-bar.cough .fr{border-color:#7dffb0;background:rgba(20,90,50,.85)}
#mowe-bar.cough .sd{color:#7dffb0}
`;

let el = null, fill = null, trail = null, nameEl = null, sideEl = null;
let shown = false, lastPct = -1, lastSide = '', lastName = '', lastCough = false, lastLo = false;

function dom() {
  if (el || typeof document === 'undefined') return el;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'mowe-bar';
  el.innerHTML = '<div class="hd"><span class="nm"></span><span class="sd"></span></div><div class="fr"><div class="tr"></div><div class="fl"></div><div class="tk"></div></div>';
  nameEl = el.querySelector('.nm'); sideEl = el.querySelector('.sd'); fill = el.querySelector('.fl'); trail = el.querySelector('.tr');
  document.body.appendChild(el);
  return el;
}

// Call every frame with the mower snapshot; it writes only on change.
export function bossBarTick(snap) {
  const s = bossBarSpec(snap);
  if (!s.on) { if (shown) { shown = false; el.classList.remove('on'); lastPct = -1; } return; }
  if (!dom()) return;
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
