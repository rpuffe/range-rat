// The Controls screen (fb2 input lane): the pad diagram and the keyboard keys, all read from bindings.js so it can't
// disagree with the game. Fits one screen with no scrolling; LB / RB (or Q / E) turn the page; every control is a
// real <button>, so the pad's spatial focus works on it. DOM is built when a page changes, never per frame.
import { PAD, CONTEXTS, padMap, keyRows, ruleLine, controlsFoot, bothHtml } from './bindings.js';

export const PAGES = [
  { id: 'pad-foot', tab: 'Pad: on foot', dev: 'pad', ctx: 'foot' },
  { id: 'pad-cart', tab: 'Pad: driving', dev: 'pad', ctx: 'cart' },
  { id: 'pad-swim', tab: 'Pad: swimming', dev: 'pad', ctx: 'swim' },
  { id: 'pad-menu', tab: 'Pad: menus', dev: 'pad', ctx: 'menu' },
  { id: 'pad-garage', tab: 'Pad: pump, repairs', dev: 'pad', ctx: 'garage' },
  { id: 'keys', tab: 'Keyboard', dev: 'key' },
];
const LEFT = ['LT', 'LB', 'LS', 'L3', 'DU', 'DPAD', 'DD', 'VIEW'];
const RIGHT = ['RT', 'RB', 'Y', 'X', 'B', 'A', 'RS', 'R3', 'MENU'];
const CHIP = { A: '#3fb950', B: '#e5534b', X: '#4c8dff', Y: '#e8c23a' };

const CSS = `
#controls { background: rgba(14, 12, 24, 0.92); overflow: hidden; font-size: min(calc(clamp(14px, 2.5vh, 30px) * var(--ts, 1)), 2.55vh); gap: 0.5em; place-content: center; }   /* fb2 qa: was 2vh (tabs 11.5 px at 720p, under the 0.8em floor); capped at 2.55vh so 125 / 150% text still fits */
#controls h1 { font-size: 2em; }
#controls .cx-tabs { display: flex; gap: 0.4em; justify-content: center; align-items: center; flex-wrap: wrap; }
#controls .cx-tabs button { font-size: 0.9em; padding: 0.3em 0.8em; }
#controls .cx-tabs button[aria-selected="true"] { background: var(--accent); color: #2a1d10; }
#controls .cx-tabs span { color: var(--dim); font-size: 0.8em; }
#controls .cx-body { display: grid; grid-template-columns: 1fr minmax(0, 30em) 1fr; gap: 0.8em; align-items: center; width: min(96vw, 66em); margin: 0 auto; }
#controls .cx-col { display: flex; flex-direction: column; gap: 0.3em; font-size: 0.9em; }
#controls .cx-col.l { align-items: flex-end; text-align: right; }
#controls .cx-col.r { align-items: flex-start; text-align: left; }
#controls .cx-row { display: flex; gap: 0.5em; align-items: center; background: var(--panel); border-radius: 0.5em; padding: 0.25em 0.6em; }
#controls .cx-col.l .cx-row { flex-direction: row-reverse; }
#controls .cx-chip { min-width: 2.4em; text-align: center; border-radius: 1em; padding: 0 0.5em; color: #1b1308; background: #d9d3c8; font-weight: 800; font-size: 0.85em; }
#controls svg { width: 100%; height: auto; max-height: 46vh; }
#controls svg .pc { fill: #3a3550; stroke: #6b6488; stroke-width: 2; }
#controls svg .pc.dim { opacity: 0.35; }
#controls svg .pc.on { stroke: var(--accent); stroke-width: 3.5; }
#controls svg text { font: 800 14px system-ui, sans-serif; fill: #1b1308; stroke: none; text-anchor: middle; dominant-baseline: central; }
#controls .cx-keys { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.6em; width: min(98vw, 110em); margin: 0 auto; font-size: 0.72em; text-align: left; }   /* fb4 answers: six columns (the chest's too) wrapped every label to 2-3 lines and pushed the title off the top at 1080p and 720p */
#controls .cx-keys h3 { margin: 0 0 0.3em; font-size: 1.05em; color: var(--accent); }
#controls .cx-keys .cx-row { margin-bottom: 0.1em; justify-content: space-between; }
#controls kbd { font: inherit; font-weight: 800; background: #d9d3c8; color: #1b1308; border-radius: 0.35em; padding: 0 0.45em; white-space: nowrap; }
#controls .cx-foot { font-size: 0.85em; }
#controls .cx-rule { margin: 0; color: var(--accent); font-weight: 700; }
@media (max-aspect-ratio: 1/1) { #controls .cx-body { grid-template-columns: 1fr; } #controls .cx-keys { grid-template-columns: 1fr 1fr; } }
`;
let styled = false;
export function ensureStyle(doc) {
  if (styled || !doc) return;
  const s = doc.createElement('style'); s.textContent = CSS; doc.head.appendChild(s); styled = true;
}

const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const chip = c => `<span class="cx-chip"${CHIP[c] ? ` style="background:${CHIP[c]};color:#fff"` : ''}>${esc(PAD[c] ?? c)}</span>`;
const row = (c, text) => `<div class="cx-row">${chip(c)}<span>${esc(text)}</span></div>`;

// The pad drawn from shapes (original art): body, triggers, bumpers, sticks, D-pad, face buttons. `used` highlights.
export function padSvg(used) {
  const on = c => (used[c] ? 'pc on' : 'pc dim');
  const face = (c, x, y) => `<g class="${on(c)}"><circle cx="${x}" cy="${y}" r="12" style="fill:${CHIP[c]}"/><text x="${x}" y="${y + 1}">${c}</text></g>`;
  return `<svg viewBox="0 0 400 250" role="img" aria-label="Xbox controller">
<path class="pc" d="M100 72 C100 48 128 42 160 42 H240 C272 42 300 48 300 72 L342 180 C352 218 322 232 298 214 L264 170 H136 L102 214 C78 232 48 218 58 180 Z"/>
<rect class="${on('LT')}" x="104" y="12" width="62" height="24" rx="9"/><rect class="${on('RT')}" x="234" y="12" width="62" height="24" rx="9"/>
<rect class="${on('LB')}" x="98" y="38" width="76" height="12" rx="6"/><rect class="${on('RB')}" x="226" y="38" width="76" height="12" rx="6"/>
<g class="${on('LS')}"><circle cx="138" cy="86" r="22"/><circle cx="138" cy="86" r="12" style="fill:#5c5680"/></g>
<g class="${on('L3')}"><circle cx="138" cy="86" r="6" style="fill:#d9d3c8;stroke:none"/></g>
<g class="${on('RS')}"><circle cx="232" cy="148" r="22"/><circle cx="232" cy="148" r="12" style="fill:#5c5680"/></g>
<g class="${on('R3')}"><circle cx="232" cy="148" r="6" style="fill:#d9d3c8;stroke:none"/></g>
<g class="${used.DU || used.DD || used.DPAD ? 'pc on' : 'pc dim'}"><path d="M160 130 h12 v-12 h14 v12 h12 v14 h-12 v12 h-14 v-12 h-12 z" style="fill:#2a2640"/></g>
<circle class="${on('VIEW')}" cx="184" cy="80" r="7"/><circle class="${on('MENU')}" cx="216" cy="80" r="7"/>
${face('Y', 268, 65)}${face('X', 243, 90)}${face('B', 293, 90)}${face('A', 268, 115)}
</svg>`;
}

export function createControls(root, { onBack, startDev = 'key' } = {}) {
  ensureStyle(root.ownerDocument);
  let idx = Math.max(0, PAGES.findIndex(p => p.dev === startDev));
  const html = () => `<h1>Controls</h1>
<div class="cx-tabs" role="tablist">${PAGES.map((p, i) => `<button type="button" class="quiet" role="tab" data-page="${i}" aria-selected="${i === idx}">${esc(p.tab)}</button>`).join('')}</div>
<p class="cx-rule"></p>
<div class="cx-page"></div>
<div class="row"><button type="button" id="controls-back" data-primary>Back</button></div>
<p class="keys cx-foot">${bothHtml(controlsFoot)}</p>`;
  function paint() {
    const p = PAGES[idx];
    root.querySelectorAll('[data-page]').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.page === idx)));
    root.querySelector('.cx-rule').textContent = ruleLine(p.dev);   // fb4 controls: the one rule, for this page's device
    const body = root.querySelector('.cx-page');
    if (p.dev === 'pad') {
      const m = padMap(p.ctx);
      body.innerHTML = `<div class="cx-body"><div class="cx-col l">${LEFT.filter(c => m[c]).map(c => row(c, m[c])).join('')}</div>${padSvg(m)}<div class="cx-col r">${RIGHT.filter(c => m[c]).map(c => row(c, m[c])).join('')}</div></div>`;
    } else {
      body.innerHTML = `<div class="cx-keys">${CONTEXTS.map(c => `<div><h3>${esc(c.name)}</h3>${keyRows(c.id).map(([k, l]) => `<div class="cx-row"><kbd>${esc(k)}</kbd><span>${esc(l)}</span></div>`).join('')}</div>`).join('')}</div>`;
    }
  }
  function set(i) { idx = (i + PAGES.length) % PAGES.length; paint(); }
  root.innerHTML = html();
  root.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => set(+b.dataset.page)));
  root.querySelector('#controls-back').addEventListener('click', () => onBack?.());
  root.onkeydown = e => {
    if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); onBack?.(); }
    else if (e.code === 'KeyQ' || e.code === 'ArrowLeft') { set(idx - 1); e.preventDefault(); }
    else if (e.code === 'KeyE' || e.code === 'ArrowRight') { set(idx + 1); e.preventDefault(); }
  };
  paint();
  return { step: d => { if (d) set(idx + d); }, get page() { return PAGES[idx].id; } };
}
