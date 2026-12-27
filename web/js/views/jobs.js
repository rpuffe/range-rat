// Shift jobs, client side (web/js/jobs.js has the table and the words; server/venues/jobs.mjs the counters and the pay).
// DOM only, no THREE: the list is two short groups in the HUD, a panel on the pause card, a toast per finished job and the
// lines on the end-of-shift card. Nothing here runs per frame: onSnapshot compares a small signature and touches the DOM
// only when it changed, and there is no tick. The pause panel has no buttons, so the card's controller reach is unchanged.
import { rowsOf, headings, rowParts, toastText, reportLines } from '../jobs.js';

// The list sits low on the left, above the spray count and the store hint: the top left is the value line and the goal
// strip, the middle left the feed, the middle the crosshair and the prompt, and the right the crew roster and the swing dial.
const CSS = `
#jobs { position: absolute; left: var(--hud-x); bottom: calc(var(--hud-y) + 5.6em); width: max-content; max-width: min(26em, 44vw);
  font-size: 1.05em; line-height: 1.3; color: #fff8ec; background: rgba(16, 61, 56, 0.9); border-radius: 0.52em; padding: 0.4em 0.8em 0.5em;
  text-shadow: none; }
#jobs.hidden, #jobs:empty { display: none; }
#jobs h4 { margin: 0.35em 0 0.1em; font-size: 0.78em; letter-spacing: 0.08em; color: #ffd23f; }
#jobs h4:first-child { margin-top: 0; }
#jobs .job, .pause-jobs .job { display: flex; justify-content: space-between; gap: 1.2em; align-items: baseline; text-align: left; }
#jobs .job .r, .pause-jobs .job .r { display: flex; gap: 0.8em; white-space: nowrap; font-variant-numeric: tabular-nums; }
#jobs .job .pay, .pause-jobs .job .pay { color: #ffda61; font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums; }
#jobs .job.done, .pause-jobs .job.done { opacity: 0.55; }
.pause-jobs { text-align: left; }
.pause-jobs h3 { margin: 0 0 0.2em; }
.pause-jobs h4 { margin: 0.4em 0 0.1em; font-size: 0.8em; letter-spacing: 0.08em; color: #ffd23f; }
`;

export default {
  id: 'jobs',
  venue: 0,
  create(ctx) {
    const doc = typeof document !== 'undefined' ? document : null;
    if (!doc) return {};
    const style = doc.createElement('style'); style.textContent = CSS; doc.head.appendChild(style);
    const box = doc.createElement('div'); box.id = 'jobs'; box.className = 'hidden'; box.setAttribute('aria-hidden', 'true');
    (doc.getElementById('hud') ?? doc.body).appendChild(box);
    let wire = null, hudKey = '', panelHtml = '', panelOn = false;

    const rowHtml = r => `<div class="job ${r.done ? 'done' : 'open'}"><span>${r.done ? '✓' : '○'} ${esc(r.text)}</span><span class="r">${rowParts(r).map((t, i) => (t ? `<span class="${i ? 'pay' : 'n'}">${esc(t)}</span>` : '')).join('')}</span></div>`;
    const listHtml = w => {
      const g = rowsOf(w), h = headings(w);
      return (g.req.length ? `<h4>${h.req}</h4>${g.req.map(rowHtml).join('')}` : '') + (g.opt.length ? `<h4>${h.opt}</h4>${g.opt.map(rowHtml).join('')}` : '');
    };
    // The pause card's panel, beside the goal card's. Built from here so main.js stays as it is.
    function panel(on) {
      const root = doc.getElementById('pause');
      let el = root?.querySelector('.pause-jobs');
      if (!on || !root || !wire?.r?.length) { el?.remove(); panelHtml = ''; panelOn = false; return; }
      if (!el) { el = doc.createElement('div'); el.className = 'sheet promo pause-jobs'; const row = root.querySelector('.row'); if (row) row.before(el); else root.append(el); panelHtml = ''; }
      const html = `<h3>Today’s jobs</h3>${listHtml(wire)}`;
      if (html !== panelHtml) { panelHtml = html; el.innerHTML = html; }
      panelOn = true;
    }

    // The report card is drawn from the same snapshot, a moment before this view hears it, so the lines come in late and
    // the card (which redraws only when its own numbers change) would never show them. Put them in once, and leave them to
    // the card whenever it prints them itself.
    function reportNow() {
      const host = doc.getElementById('report-extra'), lines = reportLines(wire);
      if (!host || !lines.length || host.querySelector('[data-jobs]') || host.textContent.includes(lines[0])) return;
      const el = doc.createElement('div'); el.dataset.jobs = '1';
      el.innerHTML = lines.map(l => `<p class="note">${esc(l)}</p>`).join('');
      host.insertBefore(el, host.querySelector('.promo'));   // where the card's own redraw prints them
    }

    return {
      show(on) { box.classList.toggle('hidden', !on || !hudKey); },
      onSnapshot(s, mine) {
        wire = mine ?? null;
        const live = s?.phase === 'shift' && !!mine?.r?.length, left = live ? mine.r.filter(x => !x[3]) : [], k = left.length ? JSON.stringify(left) : '';   // done jobs leave the screen (the pause card keeps them)
        if (k !== hudKey) { hudKey = k; box.innerHTML = k ? listHtml({ ...mine, r: left }) : ''; box.classList.toggle('hidden', !k); document.body.classList.toggle('jobs-up', !!k); }
        const paused = !doc.getElementById('pause')?.classList.contains('hidden');
        if (paused || panelOn) panel(paused);
        if (s?.phase === 'report') reportNow();
      },
      onEvent(e) {
        if (e.t !== 'job') return;
        const t = toastText(e);
        if (t) ctx.toast?.(t, 2.4);
      },
      reportLines() { return reportLines(wire); },
    };
  },
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
