// Wave 4 (report lane): the end of the day, one thing at a time (the plan: beatrules.js). A full card over the report:
// the day's result and money, the goal card, then every Rat's callout, then it gets out of the way and the report
// below is the sign / Ready step. Each beat auto-advances; Ⓐ / Space / a click shows the next one now; Ⓑ / Esc goes
// straight to the report. On this client only: the server and the crew's Ready countdown never wait for it.
//
// It owns the centre while it is up (centre.js, priority 0, held), so it waits behind a story card and nothing else
// draws over it. It plays once a day per tab (sessionStorage): a reload or a rejoin goes straight to the report.
// Perf: the DOM is written once per beat (a 100 ms timer checks the clock); nothing per frame, no layout reads.
import { beatPlan, beatAt, skipTo, planSecs } from './beatrules.js';
import { cardHtml } from './goals.js';
import { signedMoney, targetStamp } from './bvtext.js';
import { money } from './sim.js';
import { PRI } from './centre.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const safeColor = c => (/^#[0-9a-f]{3,8}$/i.test(c) ? c : '#fff8ec');

const CSS = `
#daybeats { position: fixed; inset: 0; z-index: 87; display: grid; place-content: center; text-align: center; gap: 0.6em;
  padding: var(--safe-y, 5vh) var(--safe-x, 5vw); background: rgba(14, 12, 24, 0.94); cursor: pointer; }
#daybeats .kicker { font-size: 1.1em; font-weight: 700; color: var(--dim, #e8d6bd); letter-spacing: 0.08em; text-transform: uppercase; margin: 0; }
#daybeats .head { font-size: 3em; font-weight: 800; margin: 0; color: var(--accent, #ffb347); line-height: 1.1; }
#daybeats .who { font-size: 3.4em; font-weight: 800; margin: 0; line-height: 1.1; }
#daybeats .val { font-size: 1.8em; font-weight: 800; margin: 0; }
#daybeats .sub { font-size: 1.1em; color: var(--dim, #e8d6bd); margin: 0; }
#daybeats .stamp.hit { color: #6fcf7c; } #daybeats .stamp.miss { color: #ff8a7a; }
#daybeats .goal-card { text-align: left; font-size: 1.15em; margin: 0.4em auto 0; min-width: min(26em, 80vw); }
#daybeats .pips { letter-spacing: 0.3em; color: var(--dim, #e8d6bd); margin-top: 0.8em; }
#daybeats .pips b { color: var(--accent, #ffb347); }
#daybeats .keys { font-size: 0.85em; opacity: 0.7; margin: 0; }
`;

// centre: say.js's centre (request / release). onDone(): the report takes over (main.js focuses its primary).
export function createDayBeats({ centre, onDone = () => {} }) {
  let el = null, plan = null, data = null, t0 = 0, shown = -2, timer = 0, ticket = null, styled = false;
  const now = () => performance.now() / 1000;

  function html(b) {
    const d = data, n = plan.length, i = plan.indexOf(b);
    let body = '';
    if (b.kind === 'result') {
      const q = d.report.quota;
      body = `<p class="kicker">Day ${d.report.day} is done</p><p class="head">${esc(signedMoney(d.report.cash))}</p>
        <p class="sub">${esc(String(d.report.deposited ?? 0))} balls banked · ${esc(money(d.bank))} in the bank</p>
        ${q ? `<p class="val stamp ${q.hit ? 'hit' : 'miss'}">${esc(targetStamp(q))}${q.hit && q.bonus ? ' · +' + esc(money(q.bonus)) : ''}</p>` : ''}`;
    } else if (b.kind === 'goals') {
      body = `<p class="kicker">${esc(d.goalsTitle)}</p><p class="head">${esc(d.goals.head ?? '')}</p>${cardHtml(d.goals.rows, { rewardNow: d.goals.reward ?? 0, esc })}`;
    } else {
      const c = d.callouts[b.i];
      body = `<p class="head">${esc(c.title)}</p><p class="who" style="color:${safeColor(c.color)}">${esc(c.name)}</p>
        ${c.value ? `<p class="val">${esc(c.value)}</p>` : ''}${c.line ? `<p class="sub">${esc(c.line)}</p>` : ''}`;
    }
    const pips = plan.map((_, k) => (k === i ? '<b>●</b>' : k < i ? '●' : '○')).join('');
    return body + `<p class="pips">${pips}</p><p class="keys"><span class="gp">Ⓐ next · Ⓑ to the report</span><span class="kb">Space next · Esc to the report</span></p>`;
  }

  function step() {
    if (!el) return;
    if (ticket && ticket.state === 'queued') { t0 = now(); return; }   // behind a story card: the clock waits too
    if (ticket && ticket.state !== 'up' && ticket.state !== 'queued') { finish(); return; }   // snapped away
    const i = beatAt(plan, now() - t0);
    if (i < 0) { finish(); return; }
    if (i === shown) return;
    shown = i;
    el.classList.remove('hidden');
    el.innerHTML = html(plan[i]);
  }
  function finish() {
    if (!el) return;
    clearInterval(timer); timer = 0;
    el.remove(); el = null; plan = null; data = null; shown = -2;
    centre?.release('beats'); ticket = null;
    onDone();
  }

  return {
    get up() { return !!el; },
    get el() { return el; },
    // d: { key (once per tab), report, bank, goals (crew.goals or null), goalsTitle, callouts }
    start(d) {
      if (el || !d?.report || d.report.ending) return false;
      try { if (sessionStorage.getItem('rr-beats') === d.key) return false; sessionStorage.setItem('rr-beats', d.key); } catch {}
      if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
      data = { ...d, callouts: d.callouts ?? [] };
      plan = beatPlan({ goals: !!d.goals?.rows?.length, rats: data.callouts.length });
      el = document.createElement('div');
      el.id = 'daybeats'; el.className = 'hidden';
      el.addEventListener('click', () => this.next());
      document.body.appendChild(el);
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();   // a held Space can't click Ready below
      ticket = centre?.request({ id: 'beats', pri: PRI.END, kind: 'BEATS', hold: true }) ?? null;
      t0 = now(); shown = -2;
      timer = setInterval(step, 100);
      step();
      return true;
    },
    next() { if (el && shown >= 0) { t0 = skipTo(plan, t0, now()); step(); } },
    summary: finish,
    // the whole run's length (s), for the log and the checks
    secs: () => (plan ? planSecs(plan) : 0),
  };
}
