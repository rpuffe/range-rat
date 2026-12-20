// The drinking game's view (web/js/drinks/rules.js has the rules; server/venues/drinks.mjs decides every moment).
// HTML only: a banner, a picker strip, one card and a few buttons. No meshes, no draw calls, nothing per frame but
// a countdown while a give-out is in hand. With the mode off the only trace is the switch itself (the lobby, the pause
// menu and Settings), so a crew that never turns it on sees the game as it was.
//
// The banner is its own element under the crew list, not the centre queue: a sip must not push the PA or a memo off
// the screen, or sit on top of one.
// The picker is a strip, not a card: it never takes the controls away from a Rat who is driving or underwater.
import { RULES, WHY, SAFETY_LINE, LIMITS, takeLine, stepPick, cleanTally } from '../drinks/rules.js';
import { PAD } from '../bindings.js';
import { BTN } from '../pad.js';
import * as SET from '../settings.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SHOW_SECS = 4.5, KEY_L = 'BracketLeft', KEY_R = 'BracketRight';
const CSS = `
#drinkbar { position: fixed; z-index: 88; right: var(--hud-x, 16px); top: 27%; transform: translateX(1em); opacity: 0; transition: 0.25s; pointer-events: none;
  background: rgba(20, 16, 32, 0.92); border: 0.16em solid #ffc94d; border-radius: 0.9em; padding: 0.55em 1.3em; text-align: center; color: #fff8ec; max-width: min(92vw, 24em); }
#drinkbar.show { opacity: 1; transform: none; }
#drinkbar.mine { border-color: #ff8a7a; }
#drinkbar.give { border-color: #6fcf7c; }
#drinkbar b { display: block; font-size: 1.7em; letter-spacing: 0.03em; }
#drinkbar small { display: block; color: #d9cfbd; font-size: 0.95em; }
#drinkbar .chips { display: flex; gap: 0.5em; justify-content: center; flex-wrap: wrap; margin: 0.45em 0 0.3em; }
#drinkbar .chip { padding: 0.2em 0.8em; border-radius: 1em; border: 0.14em solid var(--c, #fff8ec); opacity: 0.6; }
#drinkbar .chip.on { opacity: 1; background: var(--c, #fff8ec); color: #1a1426; font-weight: 700; }
body.report-open #drinkbar { top: 2%; }
.dcheck { display: inline-flex; align-items: center; justify-content: center; }
.dcheck.hidden { display: none; }
.dcheck::before { content: ''; display: grid; place-content: center; flex: none; width: 1.15em; height: 1.15em; margin-right: 0.5em; border: 0.14em solid currentColor; border-radius: 0.22em; box-sizing: border-box; font-size: 0.9em; font-weight: 900; line-height: 1; }
.dcheck.on::before { content: '\\2713'; background: #6fcf7c; border-color: #6fcf7c; color: #1a1426; }
#drinks .cols { display: flex; gap: 1em; justify-content: center; flex-wrap: wrap; text-align: left; }
#drinks .sheet { min-width: min(calc(100vw - 32px), 19em); max-width: 24em; padding: 0.9em 1.4em; }
#drinks .sheet p { display: block; margin: 0.28em 0; }
#drinks .sheet h2 { font-size: 1.25em; }
#drinks .take h2 { color: #ff8a7a; } #drinks .give h2 { color: #6fcf7c; }
#drinks h1 { font-size: 2.4em; }
.drinks-tally { margin: 0 auto; max-width: 30em; padding: 0.7em 1.6em; }
.drinks-tally h3 { margin: 0 0 0.3em; }
.drinks-tally p span { color: var(--dim); }
`;

export default {
  id: 'drinks',
  venue: 0,
  create(ctx) {
    const doc = document, $ = id => doc.getElementById(id);
    const style = doc.createElement('style'); style.textContent = CSS; doc.head.append(style);
    const bar = doc.createElement('div'); bar.id = 'drinkbar'; bar.setAttribute('role', 'status'); bar.setAttribute('aria-live', 'polite'); doc.body.append(bar);
    const card = $('drinks');

    let on = false, out = new Set(), gives = [], myGive = null, otherGive = null, phase = '', tallyKey = '', seen = false;
    let queue = [], showing = 0, barKey = '';
    let aim = null, want = null, sentAt = -1e9, waitAt = -1e9, held = false, left = 0, mineN = 0, prevL = false, prevR = false;
    const me = () => ctx.me.id;
    const crew = () => ctx.crew() ?? {};
    const rats = () => (crew().players ?? []).filter(p => p.online);
    const iAmOut = () => out.has(me());
    const send = a => ctx.act({ t: 'drinks', ...a });
    const setOn = v => { on = v; send({ k: 'on', v }); paint(); };
    const setOut = v => { if (v) out.add(me()); else out.delete(me()); send({ k: 'out', v }); paint(); };

    // ---- the switch: the lobby, the pause menu and Settings ---------------------------------------------------
    const mk = (html, cls) => { const b = doc.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html; return b; };
    const lobbyOn = mk('Drinking game', 'quiet dcheck'), lobbyRules = mk('Drinking rules', 'quiet');
    lobbyOn.setAttribute('role', 'checkbox');
    const lobbyRow = doc.createElement('div'); lobbyRow.className = 'row'; lobbyRow.append(lobbyOn, lobbyRules);
    $('lobby')?.querySelector('.goal-line')?.before(lobbyRow);   // well above Open the range: the D-pad's left and right on that row must stay on that row
    lobbyOn.addEventListener('click', () => setOn(!on));
    lobbyRules.addEventListener('click', () => open());
    const pauseBtn = mk('Drinking game', 'quiet');
    $('leave')?.before(pauseBtn);
    pauseBtn.addEventListener('click', () => open());
    SET.addRow({ id: 'drinks', label: 'Drinking game (crew)', text: () => (on ? 'On' : 'Off'), click: () => setOn(!on) });
    SET.addRow({ id: 'drinksout', label: 'Sit out of drinks', show: () => on, text: () => (iAmOut() ? 'Sitting out' : 'Playing'), click: () => setOut(!iAmOut()) });

    // ---- the rules card ---------------------------------------------------------------------------------------
    const list = kind => RULES.filter(r => r.kind === kind).map(r => `<p>${esc(r.text)}</p>`).join('');
    function render() {
      card.innerHTML = `<h1>Drinking game</h1>
  <p>For adults playing together. ${esc(SAFETY_LINE)}</p>
  <div class="cols">
    <div class="sheet take"><h2>Take a sip when</h2>${list('take')}</div>
    <div class="sheet give"><h2>Give a sip when</h2>${list('give')}</div>
  </div>
  <p class="keys">Giving: pick a crewmate with <span class="gp">${PAD.DPAD} left and right</span><span class="kb">[ and ]</span>. No pick in ${LIMITS.PICK_SECS} seconds and it goes to a random Rat.</p>
  <p class="keys">Nobody is asked more than once every ${LIMITS.GAP} seconds, or ${LIMITS.CAP} times a shift.</p>
  <div class="row"><button type="button" class="quiet dcheck" role="checkbox" data-on>Drinking game (whole crew)</button><button type="button" class="quiet dcheck" role="checkbox" data-out>I'm sitting this out</button><button type="button" data-primary data-back>Back</button></div>`;
      card.querySelector('[data-on]').addEventListener('click', () => setOn(!on));
      card.querySelector('[data-out]').addEventListener('click', () => setOut(!iAmOut()));
      card.querySelector('[data-back]').addEventListener('click', close);
      card.onkeydown = e => { if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
    }
    const isOpen = () => !card.classList.contains('hidden');
    function open() { if (isOpen()) return; render(); paint(); card.classList.remove('hidden'); card.querySelector('[data-back]').focus(); }
    function close() {
      if (!isOpen()) return;
      card.classList.add('hidden');
      const back = [pauseBtn, lobbyRules].find(b => b.offsetParent !== null);
      back?.focus();
    }
    function check(b, v) { if (!b) return; b.classList.toggle('on', v); b.setAttribute('aria-checked', String(v)); }
    function paint() {
      check(lobbyOn, on);
      pauseBtn.classList.toggle('hidden', !on);   // off: the pause menu is as it was (Settings has the switch)
      check(card.querySelector('[data-on]'), on);
      const o = card.querySelector('[data-out]');
      if (o) { check(o, iAmOut()); o.classList.toggle('hidden', !on); }
    }

    // ---- the banner -------------------------------------------------------------------------------------------
    const name = id => (id === me() ? 'You' : ctx.nameOf(id));
    function put(key, cls, html) {
      if (key === barKey) return;
      barKey = key; bar.className = cls; bar.innerHTML = html;
    }
    function hide() { if (barKey) { barKey = ''; bar.classList.remove('show'); } }
    function moment(e) {
      if (e.k === 'sip') {
        const ids = e.ids ?? [e.id], mine = ids.includes(me());
        if (!ids.length) return;
        // A crew moment names who drinks, me first; Gary's is simply everyone.
        const who = e.ids ? [...(mine ? ['You'] : []), ...ids.filter(i => i !== me()).map(i => ctx.nameOf(i))] : name(e.id);
        const by = e.by ? (e.by === me() ? 'You' : ctx.nameOf(e.by)) : null;
        const line = esc(takeLine(e.rule, who, by));
        queue.push({ cls: mine ? 'show mine' : 'show', html: `<b>${mine ? 'TAKE A SIP' : line}</b><small>${mine && (by || ids.length > 1) ? line + ' · ' : ''}${esc(WHY[e.rule] ?? '')}</small>`, sfx: mine ? 'glug' : by === 'You' ? 'clink' : null });
        ctx.feed(`${takeLine(e.rule, who, by)} · ${WHY[e.rule] ?? ''}`);
      } else if (e.k === 'dragon') { if (!iAmOut()) queue.push({ cls: 'show', html: '<b>THE DRAGON</b><small>Grab an egg or take a sip</small>' });
      } else if (e.k === 'safe') { queue.push({ cls: 'show', html: '<b>Everyone got an egg</b><small>Nobody drinks</small>' }); ctx.feed('Everyone got a dragon egg. Nobody drinks');
      } else if (e.k === 'pass' && e.by === me()) queue.push({ cls: 'show', html: '<b>Nobody could take it</b><small>That one is on the house</small>' });
    }
    // The Rats a give in hand can go to: the server's list (g.ok), in roster order.
    const choices = g => rats().filter(p => p.id !== me() && (g.ok ? g.ok.includes(p.id) : !out.has(p.id)));
    const chips = g => choices(g).map(p => `<span class="chip${p.id === aim ? ' on' : ''}" style="--c:${esc(p.color)}">${esc(p.name)}</span>`).join('');
    // Drawn only when something on it changed (the give, the aim, the whole seconds left): no strings per frame.
    let pN = 0, pAim = null, pSecs = -1, oN = 0;
    function drawBar(dt) {
      if (myGive && left > 0 && on) {
        const n = held ? 0 : Math.ceil(left);
        if (pN !== myGive.n || pAim !== aim || pSecs !== n) {
          pN = myGive.n; pAim = aim; pSecs = n;
          put(`g${pN}:${aim}:${n}`, 'show give', `<b>GIVE A SIP</b><div class="chips">${chips(myGive)}</div><small>${held ? 'Pick when you are back on the range' : `<span class="gp">${PAD.DPAD} left and right</span><span class="kb">[ and ]</span> to choose · ${n}`}</small>`);
        }
        showing = 0;
        return;
      }
      pN = 0;
      if (showing > 0) { if ((showing -= dt) <= 0) hide(); return; }
      const next = queue.shift();
      if (next) { oN = 0; put('m' + performance.now(), next.cls, next.html); showing = SHOW_SECS; if (next.sfx) ctx.SFX[next.sfx]?.(); return; }
      if (on && otherGive) { if (oN !== otherGive.n) { oN = otherGive.n; put(`o${oN}`, 'show', `<b>${esc(ctx.nameOf(otherGive.by))} is choosing</b><small>Somebody is about to take a sip</small>`); } }
      else { oN = 0; hide(); }
    }
    function pick(dir) {
      if (!myGive) return;
      const ids = choices(myGive).map(p => p.id);
      const to = stepPick(ids, aim, dir);
      if (!to || to === aim) return;
      aim = want = to; sentAt = performance.now();   // the aim is absolute: every press sends where the strip now stands
      send({ k: 'to', id: to });
    }

    // ---- the report's tally -----------------------------------------------------------------------------------
    const tallyEl = doc.createElement('div'); tallyEl.className = 'sheet drinks-tally hidden';
    $('report')?.querySelector(':scope > .row')?.before(tallyEl);
    function drawTally(rows, show) {
      const key = show ? JSON.stringify(rows) : '';
      if (key === tallyKey) return;
      tallyKey = key;
      tallyEl.classList.toggle('hidden', !show);
      if (show) tallyEl.innerHTML = '<h3>Sips today</h3>' + rows.map(r => `<p><b>${esc(r.name)}</b><span>took ${r.took} · gave ${r.gave}</span></p>`).join('');
    }

    paint();
    return {
      onSnapshot(s, mine) {
        const was = on;
        on = !!mine?.on;
        out = new Set(mine?.out ?? []);
        gives = mine?.g ?? [];
        const g = myGive = gives.find(x => x.by === me()) ?? null;
        otherGive = gives.find(x => x.by !== me()) ?? null;
        // The range opened (or shut) under an open card: put it away, so nobody is left on a card mid-shift.
        if (s.phase !== phase) { if (phase && isOpen()) close(); phase = s.phase; }
        // A give-out in hand is read from the snapshot, not the event: it shows even if this page joined a moment late.
        if (g && g.n !== mineN) { mineN = g.n; aim = g.to; want = null; ctx.SFX.clink?.(); }
        if (!g) { left = 0; want = null; }
        else {
          left = g.left;
          // My pick stands until the server agrees: if its copy differs, say it again (a dropped message), unless that
          // Rat can no longer take it, in which case the strip follows the server.
          if (want && g.to !== want) {
            if (!g.ok || g.ok.includes(want)) { const t = performance.now(); if (t - sentAt > 250) { sentAt = t; send({ k: 'to', id: want }); } }
            else { want = null; aim = g.to; }
          } else if (!want) aim = g.to;
        }
        if (on !== was || !seen) { seen = true; paint(); }
        const rows = cleanTally(mine?.t);
        drawTally(rows, on && s.phase === 'report' && rows.length > 0);
        if (!on) { queue.length = 0; }
      },
      onEvent(e) {
        if (e.t !== 'drinks') return;
        if (e.k === 'on') {
          on = e.v === true; paint();
          if (!on) { ctx.feed('Drinking game off.'); return; }
          ctx.feed(`${e.by === me() ? 'You' : ctx.nameOf(e.by)} turned the drinking game on.`);
          // The rules, once, when it goes on: at once for whoever flipped it and anyone on a card; a Rat mid-shift gets a line.
          if (e.by === me() || crew().phase !== 'shift') open(); else ctx.toast('Drinking game on. Rules: pause menu.', 4);   // never over a shift, a kitchen or a garage
        } else if (e.k === 'out') {
          if (e.v) out.add(e.id); else out.delete(e.id);
          paint();
          if (e.id !== me()) ctx.feed(`${ctx.nameOf(e.id)} is ${e.v ? 'sitting out of the drinks' : 'back in for drinks'}.`);
        } else if (on && !iAmOut()) moment(e);
        else if (on && e.k === 'sip') ctx.feed(takeLine(e.rule, e.ids ? e.ids.map(i => ctx.nameOf(i)) : ctx.nameOf(e.id), e.by ? ctx.nameOf(e.by) : null));
      },
      tick(dt) {
        const pad = ctx.pad();
        if (isOpen()) { if (pad?.pressed[BTN.B]) close(); return; }
        if (!on && !barKey && !queue.length) return;
        // A give earned in the kitchen, at the chest or under a card: the buttons are not the picker's yet, so the server
        // holds the pick clock (rules.js hold) and the strip says so instead of counting down.
        held = !!myGive && !ctx.playing();
        if (held) { const t = performance.now(); if (t - waitAt > 500) { waitAt = t; send({ k: 'wait' }); } }
        if (left > 0) {
          if (!held) left -= dt;
          if (!held) {
            const l = !!pad?.down[BTN.LEFT] || ctx.keys.has(KEY_L), r = !!pad?.down[BTN.RIGHT] || ctx.keys.has(KEY_R);
            // Corporate CCTV steps its cameras with the same buttons: while it is open the pick stays put.
            if ((l && !prevL) || (r && !prevR)) { if (!doc.querySelector('.cctv.on')) pick(l && !prevL ? -1 : 1); }
            prevL = l; prevR = r;
          }
        }
        drawBar(dt);
      },
    };
  },
};
