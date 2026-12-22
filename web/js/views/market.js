// Fairway Futures' view (web/js/market/rules.js has the rules; server/venues/market.mjs lists, prices and settles).
// HTML only: one card (the board), one strip (the ticker), one sheet on the report (the settlement) and two buttons.
// No meshes and no draw calls. Nothing is written to the page per frame: the board is redrawn when the server's
// books change, the ticker when a market resolves, and the closing clock once a second while the board is open.
import { MKT, BY_ID, COPY, textOf, quip } from '../market/rules.js';
import { BTN } from '../pad.js';
import { money } from '../sim.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SHOW_SECS = 6;
const CSS = `
#market { background: rgba(10, 16, 14, 0.97); padding: var(--safe-y) var(--safe-x); gap: 0.45em; }
#market h1 { font-size: 2em; margin: 0; letter-spacing: 0.08em; color: #8fe3a2; }
#market .mk-sub { font-size: 0.8em; }
#market .mk-list { display: grid; gap: 0.3em; width: min(94vw, 46em); margin: 0 auto; }
#market .mk-row { display: grid; grid-template-columns: 5.2em 1fr 7.2em 7.2em; align-items: center; gap: 0.6em; text-align: left;
  background: rgba(255, 248, 236, 0.07); border-left: 0.3em solid #6fb7ff; border-radius: 0.5em; padding: 0.3em 0.7em; }
#market .mk-row.insider { border-left-color: #ffb347; }
#market .mk-tag { font-size: 0.62em; font-weight: 800; letter-spacing: 0.08em; color: #6fb7ff; }
#market .insider .mk-tag { color: #ffb347; }
#market .mk-q { font-weight: 700; line-height: 1.15; }
#market .mk-q small { display: block; font-weight: 500; font-size: 0.72em; color: var(--dim); }
#market .mk-row button { font-size: 0.85em; padding: 0.45em 0.2em; min-width: 0; margin: 0; }
#market .mk-row button:disabled { opacity: 0.35; }
#market .mk-row.res-yes .mk-y, #market .mk-row.res-no .mk-n { opacity: 1; background: #6fcf7c; color: #10261a; }
#market .mk-foot { font-size: 0.85em; color: var(--ink); }
#market .mk-small { font-size: 0.68em; max-width: 60em; margin: 0 auto; }
#mktick { position: fixed; z-index: 87; left: 50%; top: 15%; transform: translate(-50%, -0.6em); opacity: 0; transition: 0.25s; pointer-events: none; white-space: nowrap;
  max-width: 94vw; overflow: hidden; text-overflow: ellipsis; background: rgba(10, 16, 14, 0.93); border: 0.12em solid #8fe3a2; border-radius: 0.4em; padding: 0.3em 1em; color: #fff8ec; font-size: 0.95em; }
#mktick.show { opacity: 1; transform: translate(-50%, 0); }
#mktick b { color: #8fe3a2; letter-spacing: 0.06em; margin-right: 0.6em; }
#mktick i { font-style: normal; font-weight: 800; margin-right: 0.5em; }
#mktick .yes { color: #6fcf7c; } #mktick .no { color: #ff8a7a; } #mktick .void { color: #e8d6bd; }
.mk-settle { margin: 0 auto; width: min(94vw, 40em); padding: 0.6em 1.4em; border-left: 0.3em solid #8fe3a2; }
.mk-settle h3 { margin: 0 0 0.25em; color: #8fe3a2; letter-spacing: 0.06em; }
.mk-settle p { display: flex; justify-content: space-between; gap: 1em; margin: 0.12em 0; font-size: 0.9em; }
.mk-settle p > span:last-child { white-space: nowrap; font-weight: 700; }
.mk-settle .up { color: #6fcf7c; } .mk-settle .dn { color: #ff8a7a; }
.mk-settle .mk-line { display: block; color: var(--dim); font-size: 0.82em; }
.mk-settle .mk-net { border-top: 0.08em solid rgba(255, 248, 236, 0.25); padding-top: 0.25em; margin-top: 0.3em; font-size: 1.05em; font-weight: 800; color: var(--ink); }
`;
const signed = v => (v > 0 ? '+' : v < 0 ? '-' : '') + money(Math.abs(v));
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default {
  id: 'market',
  venue: MKT.VENUE,
  create(ctx) {
    const doc = document, $ = id => doc.getElementById(id);
    const style = doc.createElement('style'); style.textContent = CSS; doc.head.append(style);
    const card = $('market');
    const tick = doc.createElement('div'); tick.id = 'mktick'; tick.setAttribute('role', 'status'); tick.setAttribute('aria-live', 'polite'); doc.body.append(tick);
    const settleEl = doc.createElement('div'); settleEl.className = 'sheet mk-settle hidden';
    $('report')?.querySelector(':scope > .row')?.before(settleEl);

    let mine = null, phase = '', shiftT = 0, drawnV = -1, drawnOpen = -1, leftShown = -1, settleKey = '', queue = [], showing = 0, shown = false;
    const me = () => ctx.me.id;
    const myName = () => (ctx.crew()?.players ?? []).find(p => p.id === me())?.name ?? '';
    const mk = text => { const b = doc.createElement('button'); b.type = 'button'; b.className = 'quiet hidden'; b.textContent = text; return b; };
    const lobbyBtn = mk('Fairway Futures'), pauseBtn = mk('Fairway Futures');
    lobbyBtn.id = 'market-open-lobby'; pauseBtn.id = 'market-open-pause';
    { const row = doc.createElement('div'); row.className = 'row'; row.append(lobbyBtn); $('lobby')?.querySelector('.goal-line')?.before(row); }
    $('leave')?.before(pauseBtn);
    lobbyBtn.addEventListener('click', () => open());
    pauseBtn.addEventListener('click', () => open());

    // ---- the board ----------------------------------------------------------------------------------------------
    const isOpen = () => !card.classList.contains('hidden');
    const leftSecs = () => (mine?.o && mine.c != null ? Math.max(0, Math.ceil(mine.c - shiftT)) : -1);
    const footText = () => {
      if (!mine) return '';
      const used = mine.p?.[myName()]?.u ?? 0, left = leftSecs();
      const state = mine.halt ? COPY.halted : !mine.o ? COPY.closed : left >= 0 ? `Trading closes in ${clock(left)}.` : COPY.premarket;
      const left0 = Math.max(0, Math.min(MKT.PLAYER_LOTS - used, MKT.CREW_LOTS - (mine.t ?? 0)));
      return `One lot is ${money(mine.lot)}. You have ${left0} of ${MKT.PLAYER_LOTS} lots left today. ${state}`;
    };
    function rowHtml(m) {
      const d = BY_ID[m.id]; if (!d) return '';
      const h = mine.p?.[myName()]?.h?.[m.id], insider = d.kind === 'insider';
      const pos = h ? [h[0] ? `${h[0]} YES pays ${money(h[2])}` : '', h[1] ? `${h[1]} NO pays ${money(h[3])}` : ''].filter(Boolean).join(' · ') : '';
      const note = m.r ? (m.r === 'void' ? COPY.void : textOf(m.r === 'yes' ? d.yes : d.no, m.a)) : pos ? `You hold ${pos}` : insider ? `${m.fy + m.fn} of ${m.k * 2} lots taken` : 'The house knows the odds.';
      const off = side => (!mine.o || m.r || (side === 'y' ? m.fy : m.fn) >= m.k ? ' disabled' : '');
      const label = (side, word, c) => (m.r ? (m.r === 'void' ? 'VOID' : word) : `${word} ${c}¢`);
      return `<div class="mk-row ${insider ? 'insider' : 'honest'}${m.r ? ' res-' + m.r : ''}"><span class="mk-tag">${insider ? COPY.insiderTag : COPY.honestTag}</span>
  <span class="mk-q">${esc(textOf(d.q, m.a))}<small>${esc(note)}</small></span>
  <button type="button" class="mk-y" id="mk-${m.id}-y" data-id="${m.id}" data-side="y"${off('y')}>${label('y', 'YES', m.y)}</button>
  <button type="button" class="mk-n" id="mk-${m.id}-n" data-id="${m.id}" data-side="n"${off('n')}>${label('n', 'NO', m.n)}</button></div>`;
    }
    function render() {
      if (!mine) return;
      const f = doc.activeElement, keep = card.contains(f) && f.dataset.id ? `[data-id="${f.dataset.id}"][data-side="${f.dataset.side}"]` : null;
      drawnV = mine.v; drawnOpen = mine.o; leftShown = leftSecs();
      card.innerHTML = `<h1>${COPY.brand}</h1>
  <p class="mk-sub">${esc(COPY.tag)}</p>
  <div class="mk-list">${mine.m.map(rowHtml).join('') || `<p>${esc(mine.halt ? COPY.halted : COPY.closed)}</p>`}</div>
  <p class="mk-foot">${esc(footText())}</p>
  <p class="mk-small">${esc(COPY.insider)} Compliance is watching. ${esc(COPY.small)} A price is what you pay for each $1 it returns. Prices rise as the crew piles in.</p>
  <div class="row"><button type="button" id="market-back" data-primary data-back>Back</button></div>`;
      const again = keep && card.querySelector(keep);
      (again && !again.disabled ? again : card.querySelector('[data-back]')).focus();
    }
    card.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-back')) return close();
      if (b.dataset.id && !b.disabled) ctx.act({ t: 'market', k: 'buy', id: b.dataset.id, side: b.dataset.side });
    });
    card.addEventListener('keydown', e => { if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } });
    function open() { if (isOpen() || !mine) return; card.classList.remove('hidden'); render(); card.querySelector('.mk-row button:not(:disabled)')?.focus(); }
    function close() {
      if (!isOpen()) return;
      card.classList.add('hidden');
      [pauseBtn, lobbyBtn].find(b => b.getClientRects().length > 0)?.focus();   // whichever card it was opened from
    }

    // ---- the ticker ---------------------------------------------------------------------------------------------
    function resolved(e) {
      const d = BY_ID[e.id]; if (!d || !Object.values(mine?.p ?? {}).some(x => x.h?.[e.id])) return;   // nobody on the crew has a stake: no news
      const line = e.r === 'void' ? COPY.void : textOf(e.r === 'yes' ? d.yes : d.no, e.a);
      queue.push(`<b>${COPY.brand}</b><i class="${e.r}">${e.r === 'void' ? 'VOID' : 'RESOLVED ' + e.r.toUpperCase()}</i>${esc(textOf(d.q, e.a))} ${esc(line)}`);
    }

    // ---- the settlement, on the report --------------------------------------------------------------------------
    function drawSettle(r, show) {
      const key = show ? `${r.day}:${r.net}:${r.rows.length}` : '';
      if (key === settleKey) return;
      settleKey = key;
      settleEl.classList.toggle('hidden', !show);
      if (!show) return;
      const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
      const rows = r.rows.filter(x => x.staked > 0).map(x => {
        const d = BY_ID[x.id], net = x.paid - x.staked;
        return `<p><span>${esc(textOf(d.q, x.who))} <b>${x.res === 'void' ? 'VOID' : x.res.toUpperCase()}</b>${x.audit ? ' · AUDITED' : ''}</span><span class="${cls(net)}">${x.res === 'void' ? 'refunded' : signed(net)}</span></p>`;
      }).join('');
      const who = r.by.length > 1 ? `<span class="mk-line">${r.by.map(b => `${esc(b.name)} ${signed(b.paid - b.staked)}`).join(' · ')}</span>` : '';
      const derek = r.rows.some(x => x.audit) ? `<span class="mk-line">${esc(COPY.audit)} ${esc(COPY.auditThanks)}</span>`
        : r.derek != null ? `<span class="mk-line">${esc(COPY.clean[r.derek] ?? COPY.clean[0])}</span>` : '';
      settleEl.innerHTML = `<h3>${COPY.brand} · SETTLEMENT</h3>${rows}${who}${derek}
  ${r.staked > 0 ? `<p class="mk-net"><span>Net on the day</span><span class="${cls(r.net)}">${signed(r.net)}</span></p>` : ''}<span class="mk-line">${esc(quip(r))}</span>`;
    }

    return {
      onSnapshot(s, m) {
        mine = m ?? null; shiftT = s.shiftT ?? 0;
        if (!shown !== !mine) { shown = !!mine; lobbyBtn.classList.toggle('hidden', !shown); pauseBtn.classList.toggle('hidden', !shown); }
        // The range opened or shut under the board: put it away, so nobody is left on a card.
        if (s.phase !== phase) { if (phase && isOpen()) close(); phase = s.phase; }
        if (isOpen()) {
          if (!mine) close();
          else if (mine.v !== drawnV || mine.o !== drawnOpen) render();
          else { const l = leftSecs(); if (l !== leftShown) { leftShown = l; const f = card.querySelector('.mk-foot'); if (f) f.textContent = footText(); } }
        }
        const r = mine?.r;
        drawSettle(r, !!r && s.phase === 'report' && (r.staked > 0 || r.rows.length > 0));
      },
      onEvent(e) {
        if (e.t !== 'market') return;
        if (e.k === 'res') { if (!e.bell) resolved(e); }   // the bell's own are on the settlement
        else if (e.k === 'buy') { const d = BY_ID[e.id]; if (d) ctx.feed(`${e.by === me() ? 'You' : ctx.nameOf(e.by)} bought ${e.side === 'n' ? 'NO' : 'YES'} at ${e.c}¢: ${textOf(d.q, e.a)}`); }
        else if (e.k === 'no' && e.to === me()) ctx.toast(COPY.why[e.why] ?? COPY.why.shut, 3);
        else if (e.k === 'boot') ctx.feed(COPY.refundBoot);
      },
      tick(dt) {
        if (isOpen() && ctx.pad()?.pressed[BTN.B]) close();
        if (showing > 0) { if ((showing -= dt) <= 0) tick.classList.remove('show'); return; }
        if (queue.length) showNext();
      },
    };
    function showNext() { tick.innerHTML = queue.shift(); tick.classList.add('show'); showing = SHOW_SECS; }
  },
};
