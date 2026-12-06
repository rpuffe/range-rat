// The shop modal's DOM side (owner feedback wave 2, the `ui` lane). The rules (tabs, pages, the grid) are shoprules.js.
// One modal, #store, opens over whatever is up: the day-end report, the lobby, or the range mid-shift. It never
// scrolls: the grid is measured once on open (and on resize), and LB / RB (Q / E) page through it.
// Perf: it only writes the DOM when main.js hands it a changed model or the page changes; nothing per frame.
import { shopSheets, shopLayout, shopGoalRows, tabBadges, startSheet, stepSheet, keepSheet } from './shoprules.js';
import { focusMemo, focusRestore, primaryOf } from './menufocus.js';
import { navTargets, navPick } from './pad.js';

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function createShopView({ root, esc = s => String(s) }) {
  const panel = root.querySelector('.shop-modal');
  const head = panel.querySelector('.shop-head'), tabs = panel.querySelector('.shop-tabs'), body = panel.querySelector('.shop-body');
  let grid = null, sheets = [], cur = 0, want = null, model = null, open = false, fresh = true;
  // Wave 4 (report lane): the goal card beside the grid, read-only (no buttons: the focus walk never lands on it).
  const aside = document.createElement('aside');
  aside.className = 'shop-goals'; aside.setAttribute('aria-label', 'Goals');
  panel.appendChild(aside);
  let side = 0, goalsKey = '', lit = '', measuredGoals = false, goals = null;

  function measure() {
    const font = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    measuredGoals = !!goals?.rows?.length;
    ({ grid, side } = shopLayout({ w: innerWidth, h: innerHeight, font, goals: measuredGoals }));
    panel.classList.toggle('has-goals', side > 0);
    panel.style.setProperty('--side', side + 'em');
    panel.style.setProperty('--cols', grid.cols);
    panel.style.setProperty('--rows', grid.rows);
    panel.style.setProperty('--olines', grid.ownedLines);
  }
  addEventListener('resize', () => { if (open) { measure(); draw(true); } });

  const tile = r => {
    const off = r.state !== 'buy';
    const price = r.state === 'locked' ? '<span class="t-lock">🔒</span>' : `<span class="t-price">${esc(r.priceText)}</span>`;
    const lv = r.n > 1 ? `<span class="t-lv">${r.lvl}/${r.n}</span>` : '';
    return `<button type="button" class="tile s-${r.state}" data-buy="${esc(r.id)}"${off ? ' aria-disabled="true"' : ''}>
      <span class="t-top"><b>${esc(r.title)}</b>${r.goal ? '<span class="t-goal">✦ GOAL</span>' : ''}${r.tag ? `<span class="t-goal">${esc(r.tag)}</span>` : ''}${price}</span>
      <span class="t-next">${r.lvl > 0 ? 'Next: ' : ''}${esc(r.next)}${lv}</span>
      <span class="t-desc">${r.state === 'locked' ? `🔒 Unlocks: ${esc(r.lock || 'later')}` : esc(r.desc)}</span></button>`;
  };
  const ownedLine = r => `<li><b>${esc(r.title)}</b> <span>${esc(r.now)}</span>${r.n > 1 ? ` <i>${r.state === 'owned' ? 'max' : `${r.lvl}/${r.n}`}</i>` : ''}</li>`;

  // The goals panel: written only when its rows change; lit: the goal the focused tile would tick.
  function drawGoals() {
    const g = side > 0 ? goals : null;
    const key = g ? JSON.stringify([g.title, g.rows]) : '';
    if (key === goalsKey) return;
    goalsKey = key; lit = '';
    aside.innerHTML = !g ? '' : `<h3>${esc(g.title)}</h3><ul class="goal-card">` + shopGoalRows(g.rows).map(r =>
      `<li class="${r.done ? 'done' : 'open'}"${r.shop ? ` data-shop="${esc(r.shop)}"` : ''}><span class="tick">${r.done ? '✓' : '○'}</span><span class="gt">${esc(r.text)}${r.shop ? '<b>✦ in the shop</b>' : ''}</span></li>`).join('') + '</ul>';
  }
  function light(id) {
    if (id === lit) return;
    aside.querySelector('li.lit')?.classList.remove('lit');
    lit = id;
    if (id) aside.querySelector(`li[data-shop="${CSS.escape(id)}"]`)?.classList.add('lit');
  }
  root.addEventListener('focusin', e => light(e.target.closest?.('[data-buy]')?.dataset.buy ?? ''));

  function draw(keepFocus) {
    if (!model || !grid) return;
    drawGoals();
    if (!lit) light(root.contains(document.activeElement) ? document.activeElement.dataset?.buy ?? '' : '');
    sheets = shopSheets(model.rows, grid);
    cur = fresh ? startSheet(sheets) : keepSheet(want, sheets);
    fresh = false;
    const s = sheets[cur];
    want = s ? { tab: s.tab, page: s.page } : null;
    const memo = keepFocus ? focusMemo(document.activeElement, root) : null;
    const order = keepFocus ? [...root.querySelectorAll('[data-buy]')].map(el => el.dataset.buy) : [];
    head.innerHTML = `<h2>${esc(model.title)}</h2><span class="shop-cash">${esc(model.cash)} to spend</span>${model.note ? `<span class="shop-note">${esc(model.note)}</span>` : ''}`;
    tabs.innerHTML = `<span class="bump"><span class="gp">LB</span><span class="kb">Q</span></span>`
      + tabBadges(sheets).map(b => `<span class="tab${s && b.tab === s.tab ? ' on' : ''}" data-tab="${b.tab}">${esc(b.name)}${b.tab === 'owned' ? ` <i>${b.count}</i>` : b.buy ? ` <i class="${b.goal ? 'goal' : ''}">${b.goal ? '✦' : b.buy}</i>` : ''}</span>`).join('')
      + `<span class="bump"><span class="gp">RB</span><span class="kb">E</span></span>`
      + (s && s.pages > 1 ? `<span class="pageno">Page ${s.page + 1} of ${s.pages}</span>` : '');
    body.innerHTML = !s ? '<p class="shop-empty">Nothing in the shop yet.</p>'
      : s.tab === 'owned' ? `<ul class="owned">${s.rows.map(ownedLine).join('')}</ul>`
      : `<div class="shop-grid">${s.rows.map(tile).join('')}</div>`;
    if (!keepFocus) return;
    if (memo && !root.contains(document.activeElement)) focusRestore(memo, navTargets(root), 'store', order)?.focus();
    if (!root.contains(document.activeElement)) focusPrimary();
  }
  const focusPrimary = () => primaryOf(navTargets(root), 'store')?.focus();

  // Mouse: a tab click jumps to that tab's first page.
  root.addEventListener('click', e => {
    const t = e.target.closest?.('[data-tab]');
    if (!t) return;
    const i = sheets.findIndex(s => s.tab === t.dataset.tab);
    if (i >= 0 && i !== cur) { cur = i; drawPage(); }
  });
  // A page turn: the new page's primary takes focus (the first thing you can afford, else Back).
  function drawPage() { const s = sheets[cur]; want = s ? { tab: s.tab, page: s.page } : null; draw(false); focusPrimary(); }

  return {
    get isOpen() { return open; },
    // model: { title, cash (text), note, rows: [{ id, title, now, next, desc, lvl, n, state, priceText, lock, goal, tag }] }
    render(m) { model = m; if (open) draw(true); },
    // g: { title, rows } (goals.js rowsOf) or null. Its own path: a count ticking never rebuilds the tiles.
    goals(g) {
      goals = g?.rows?.length ? g : null;
      if (!open) return;
      if (!!goals !== measuredGoals) { measure(); draw(true); } else drawGoals();
    },
    open() { open = true; fresh = true; measure(); draw(false); focusPrimary(); },
    close() { open = false; sheets = []; want = null; },
    page(d) {
      if (!open || sheets.length < 2) return false;
      cur = stepSheet(cur, d, sheets.length);
      drawPage();
      return true;
    },
    // Keyboard while open: Q / E page, the arrows move focus like the D-pad. True when the key was used.
    handleKey(e) {
      if (!open) return false;
      if (e.code === 'KeyQ' || e.code === 'KeyE') { if (!e.repeat) this.page(e.code === 'KeyQ' ? -1 : 1); return true; }
      const a = ARROWS[e.code];
      if (a) {
        const cur0 = root.contains(document.activeElement) ? document.activeElement : null;
        const to = navPick(cur0, navTargets(root), a[0], a[1]);
        to?.focus();
        return true;
      }
      return false;
    },
    sheet: () => sheets[cur] ?? null,
  };
}
