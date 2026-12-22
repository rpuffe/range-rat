// Golf Ball Slots (web/js/slots/rules.js has the rules, the pay table and the safety list): the one-armed bandit on
// Rat Corner's paving, from the Range Club on. The server module (server/venues/slots.mjs) decides every spin; this
// view draws what the snapshot says (s.mods.slots), so every Rat standing round the machine sees the same reels.
//
// What it costs away from the machine: one distance check a frame. The model (slots/kit.js) is fetched the first
// time a Rat comes within SLOTS.LOAD metres and is in the scene only inside SLOTS.SHOW. The panel is one HTML
// element, written only when its text changes, shown inside SLOTS.WATCH. main.js is untouched.
//
// Interact pulls. The feel, in order: the lever (a clonk and a pulse), the drums run with a tick, stop left to right with a clonk
// and a pulse each, and when the first two match the third runs on over a rising tone. A win flashes the bulbs and
// rings the till; a big one pours gold balls into the tray; the jackpot is told to the whole crew. Reduce Motion
// keeps the bulbs steady, pours nothing and never flashes the screen.
import * as SET from '../settings.js';
import { money } from '../sim.js';
import { BTN } from '../pad.js';
import { carryPulse } from '../carrymotion.js';
import { SLOTS, SYMBOLS, NAMES, STRIP, STOPS, PAYS, PAY_BY_ID, LIMITS, LINES, capFor, spinBlock, near, pushOut, teased, stopAt, reelAt } from '../slots/rules.js';

const GOLD = '#f3b63a', KEY_L = 'BracketLeft', KEY_R = 'BracketRight', STORE = 'rr-slots-chip';
const css = (el, s) => { el.style.cssText = s; return el; };
const div = (s, text = '') => { const d = css(document.createElement('div'), s); if (text) d.textContent = text; return d; };

export default {
  id: 'slots',
  venue: SLOTS.FROM,
  create(ctx) {
    const me = ctx.me, calm = () => !!SET.get().reduceMotion, pulse = carryPulse();
    let kit = null, loading = null, failed = false, inScene = false, shown = true, heard = false;
    let stakes = [1, 2, 5], recs = {}, spin = null, rest = [0, 0, 0], phase = '', cash = 0;
    let sel = Math.max(0, Math.min(2, Number(localStorage.getItem(STORE)) || 0)), sentAt = -1e9, prevL = false, prevR = false;
    let dist = Infinity, leverT = 0, flashT = 0, prizeT = -1, prizeN = 0, tickT = 0, teaseN = 0, losses = 0, glowT = 0;
    const stopped = [true, true, true], ends = [0, 0, 0], NONE = Object.freeze([0, 0]);
    let tease = false, coolUntil = 0, panelT = 0;
    let panel = null, parts = null, panelKey = '', line = '', lineGold = false, veil = null, dayRow = null;

    function load() {
      if (loading || failed || kit) return;
      loading = import('../slots/kit.js').then(m => {
        kit = m.buildSlots(!!ctx.perf?.low);
        kit.group.position.set(SLOTS.x, 0, SLOTS.z); kit.group.rotation.y = SLOTS.YAW;
        for (let k = 0; k < 3; k++) kit.setReel(k, rest[k]);
        kit.upload(); loading = null;
      }).catch(e => { failed = true; loading = null; console.warn('[slots]', e); });
    }
    function inView(on) {
      if (!kit || on === inScene) return;
      if (on) ctx.scene.add(kit.group); else ctx.scene.remove(kit.group);
      inScene = on;
    }
    const buzz = big => { const pad = ctx.pad?.(); if (pad && !calm()) pulse(navigator.getGamepads?.()?.[pad.index], performance.now(), big); };
    const mine = () => recs[me.id] ?? NONE;
    // A Rat inside the Rat Shack stands a few metres from the machine on the map, and is nowhere near it.
    const indoors = () => ctx.crew()?.mods?.shack?.in?.[me.id] != null;
    // Why I cannot pull right now (the same rule the server runs), or null.
    function block() {
      const [staked, spins] = mine();
      return spinBlock({ phase, fit: me.down <= 0 && !ctx.driving(), near: near(me), busy: !!spin, cool: performance.now() < coolUntil,
        stake: stakes[sel], cash, staked, spins, cap: capFor(stakes) });
    }
    const atMachine = () => shown && heard && phase === 'shift' && ctx.playing() && !ctx.driving() && me.down <= 0 && near(me) && !indoors();
    function say(text, gold = false) { line = text; lineGold = gold; }

    // ---- the panel: the pay table, the chips and the limit, for whoever stands near ------------------------------
    function buildPanel() {
      panel = css(document.createElement('div'), 'position:fixed;right:1.2vw;top:50%;transform:translateY(-50%);width:min(23em,30vw);padding:.7em .9em;border-radius:.8em;background:#fbf1dcf2;color:#2a1d1b;font-size:clamp(11px,1.05vw,16px);line-height:1.3;box-shadow:0 3px 0 #2a1d1b55;pointer-events:none;z-index:5');
      panel.id = 'slots-panel';
      const title = div('font-weight:900;letter-spacing:.06em;font-size:1.25em;color:#b5321f', LINES.title);
      const sub = div('font-size:.8em;opacity:.75;margin-bottom:.4em', LINES.sub);
      const result = div('min-height:2.6em;font-weight:700;margin:.2em 0 .4em'); result.id = 'slots-line';
      const chips = div('display:flex;gap:.4em;align-items:center;margin:.3em 0');
      const chipEls = [0, 1, 2].map(() => div('padding:.15em .6em;border-radius:1em;border:2px solid #2a1d1b;font-weight:800'));
      chips.append(div('font-weight:800;letter-spacing:.05em', 'CHIP'), div('opacity:.6', '◀'), ...chipEls, div('opacity:.6', '▶'));
      const limit = div('font-size:.9em;margin-bottom:.5em'); limit.id = 'slots-limit';
      const table = div('display:grid;grid-template-columns:1fr auto;gap:.05em .8em;font-size:.88em;border-top:2px solid #2a1d1b33;padding-top:.4em');
      for (const p of PAYS) table.append(div('', p.text), div('font-weight:800;text-align:right', `×${p.x}`));
      const small = div('font-size:.72em;opacity:.7;margin-top:.5em', LINES.small);
      panel.append(title, sub, result, chips, limit, table, small);
      (document.getElementById('hud') ?? document.body).append(panel);
      parts = { result, chipEls, limit };
    }
    function paintPanel(on) {
      if (!on) { if (panel && panelKey !== 'off') { panel.style.display = 'none'; panelKey = 'off'; document.body.classList.remove('slots-open'); } return; }
      const [staked, spins] = mine(), cap = capFor(stakes), why = block();
      const key = [line, lineGold, sel, stakes.join(), staked, spins, why === 'cap' || why === 'cash' ? why : '', spin?.by ?? ''].join('|');
      if (key === panelKey) return;
      if (!panel) buildPanel();
      panelKey = key; panel.style.display = ''; document.body.classList.add('slots-open');
      parts.result.textContent = line || (spin ? (spin.by === me.id ? 'The reels are turning.' : LINES.busy(ctx.nameOf(spin.by))) : '');
      parts.result.style.color = lineGold ? '#a8660a' : '';
      parts.chipEls.forEach((el, i) => { el.textContent = money(stakes[i]); el.style.background = i === sel ? '#f3b63a' : 'transparent'; el.style.opacity = i === sel ? '1' : '.55'; });
      parts.limit.textContent = why === 'cap' ? LINES.cap : why === 'cash' ? LINES.cash : `Staked today ${money(staked)} of ${money(cap)} · ${spins} of ${LIMITS.SPINS} pulls`;
    }
    // A gold wash over the screen for the jackpot. Never with Reduce Motion, never in a headset.
    function wash(k) {
      if (k <= 0) { if (veil) veil.style.display = 'none'; return; }
      veil ??= document.body.appendChild(css(document.createElement('div'), 'position:fixed;inset:0;pointer-events:none;z-index:4;background:radial-gradient(circle,#f3b63a00 35%,#f3b63a 100%);display:none'));
      veil.style.display = ''; veil.style.opacity = String(Math.min(0.5, k));
    }

    function begin(s) {
      spin = { by: s.by, i: s.i, r: s.r, t: s.t, n: s.n };
      stopped.fill(false); tickT = 0; teaseN = 0; flashT = 0; prizeT = -1;
      tease = teased(s.r); for (let k = 0; k < 3; k++) ends[k] = stopAt(s.r, k);
      say('');
    }
    // The reels are down (the server said so, or its clock ran out on a dropped link).
    function land() {
      if (!spin) return;
      rest = spin.r; spin = null; stopped.fill(true); coolUntil = performance.now() + LIMITS.COOL * 1000;
      if (kit) { for (let k = 0; k < 3; k++) kit.setReel(k, rest[k]); kit.upload(); }
    }
    function pull() {
      const now = performance.now();
      if (block() || now - sentAt < 700) return true;   // (my last pull has not come back yet)
      sentAt = now;
      ctx.act({ t: 'slots', k: 'spin', i: sel, n: mine()[1] });
      leverT = 1; ctx.SFX.clonk?.(); buzz(false);
      return true;
    }
    function step(d) {
      const next = Math.max(0, Math.min(stakes.length - 1, sel + d));
      if (next === sel) return;
      sel = next; ctx.SFX.tubeClick?.();
      try { localStorage.setItem(STORE, String(sel)); } catch { /* private mode: the chip is not remembered */ }
    }

    const api = {
      show(on) { shown = on; if (!on) { land(); inView(false); paintPanel(false); wash(0); glowT = 0; } },
      onSnapshot(s, m) {
        if (s.phase === 'shift' && phase !== 'shift') dayRow = null;
        phase = s.phase; cash = s.cash ?? 0;
        heard = !!m;
        if (!m || !shown) { if (spin) land(); return; }
        stakes = m.k; recs = m.p ?? {};
        if (sel >= stakes.length) sel = 0;
        if (m.s) {
          if (!spin || spin.n !== m.s.n) begin(m.s);
          else if (Math.abs(m.s.t - spin.t) > 0.3) spin.t = m.s.t;   // run on smoothly; resync on a drift
        } else {
          if (spin) land();
          if (m.l && !spin) { rest = m.l.r; }
        }
      },
      onEvent(e) {
        if (e.t !== 'slots' || !shown) return;
        const hear = dist < SLOTS.WATCH && !indoors(), iAm = e.by === me.id || e.id === me.id;
        if (e.k === 'spin') { if (hear && !iAm) { leverT = 1; ctx.SFX.clonk?.(); } return; }
        if (e.k === 'day') { dayRow = LINES.row(money(e.in), money(e.out)); return; }
        if (e.k === 'no') { if (iAm) ctx.toast(e.why === 'cap' ? LINES.cap : LINES.cash, 3); return; }
        if (e.k !== 'end') return;
        const r = spin?.r ?? rest, was = teased(r);
        land();
        const row = e.pay > 0 ? PAY_BY_ID[e.id] : null, won = row ? '+' + money(e.pay) : '';
        if (row?.id === 'jackpot') {   // the whole crew hears this one, wherever they are
          ctx.say?.('ALERT', LINES.alertJackpot(money(e.pay)), { key: 'slots' });
          ctx.feed?.(LINES.feedJackpot(e.name, money(e.pay)), GOLD);
          ctx.SFX.jackpot?.(); ctx.SFX.fanfare?.();
        } else if (row && e.big) ctx.feed?.(LINES.feedBig(e.name, row.text, won), GOLD);
        if (e.why === 'bell' && iAm && row) ctx.feed?.(LINES.bell(money(e.pay)), GOLD);
        if (!hear && !iAm) return;
        if (row) {
          say(LINES.win(row.text, won) + ' ' + row.note, true);
          flashT = row.id === 'jackpot' ? 6 : e.big ? 3.5 : 1.5;
          if (row.x >= 5 && !calm()) { prizeT = 0; prizeN = row.id === 'jackpot' ? 99 : e.big ? 14 : 6; }
          if (row.id !== 'jackpot') { ctx.SFX.cash?.(e.big ? 3 : row.x >= 5 ? 2 : 1); if (e.big) ctx.SFX.fanfare?.(); else if (row.x >= 5) ctx.SFX.bell?.(880); }
          if (row.id === 'jackpot' && !calm() && !ctx.headset?.()) glowT = 1.6;
          if (iAm) buzz(true);
        } else {
          say(was ? LINES.miss : LINES.lose[losses++ % LINES.lose.length]);
          if (was && iAm) ctx.SFX.trombone?.(); else ctx.SFX.plunk?.();
        }
      },

      tick(dt, t) {
        dist = Math.hypot(me.x - SLOTS.x, me.z - SLOTS.z);
        if (!shown || !heard) { if (inScene) inView(false); paintPanel(false); return; }
        if (!kit && dist < SLOTS.LOAD) load();
        inView(dist < SLOTS.SHOW);
        const hear = dist < SLOTS.WATCH && !indoors(), quiet = calm();
        if (glowT > 0) { glowT -= dt; wash(glowT / 1.6 * 0.5); }
        if (spin) {
          spin.t += dt;
          let moving = false;
          for (let k = 0; k < 3; k++) {
            const done = spin.t >= ends[k];
            if (inScene) kit.setReel(k, reelAt(spin.r, k, spin.t, ends[k]));
            if (done && !stopped[k]) { stopped[k] = true; if (hear) { ctx.SFX.clonk?.(); if (spin.by === me.id) buzz(false); } }
            if (!done) moving = true;
          }
          if (inScene) kit.upload();
          if (hear && moving && (tickT -= dt) <= 0) {
            if (stopped[1] && tease) { ctx.SFX.sweepTick?.(teaseN++); tickT = 0.13; }   // the third drum runs on: the tone climbs
            else { ctx.SFX.tubeClick?.(); tickT = 0.075; }
          }
          if (spin.t > ends[2] + 3) land();   // the server never said: the link dropped
        }
        // Stepping the chip: the pad's left and right, or the bracket keys, while I stand at the machine.
        if (atMachine()) {
          const pad = ctx.pad?.(), l = !!pad?.down[BTN.LEFT] || ctx.keys.has(KEY_L), r = !!pad?.down[BTN.RIGHT] || ctx.keys.has(KEY_R);
          // (The drinks picker and the CCTV step with the same buttons: while either is up the chip stays put.)
          if (((l && !prevL) || (r && !prevR)) && !ctx.crew()?.mods?.drinks?.g && !document.querySelector('.cctv.on')) step(l && !prevL ? -1 : 1);
          prevL = l; prevR = r;
        }
        if ((panelT -= dt) <= 0) { panelT = 0.15; paintPanel(hear && phase === 'shift' && ctx.playing()); }   // read at about 7 Hz, written only on a change
        if (!inScene) return;
        if (leverT > 0) leverT = Math.max(0, leverT - dt / 0.6);
        kit.lever.rotation.x = Math.sin(Math.PI * Math.min(1, (1 - leverT) * 1.6)) * (leverT > 0 ? 1.05 : 0);
        // The bulbs: one colour for the lot. Warm and slow at rest, quick while it turns, gold and white on a win.
        if (flashT > 0) flashT = Math.max(0, flashT - dt);
        const c = kit.bulbs.material.color;
        if (flashT > 0) { if (quiet) c.setHex(0xffe9a8); else c.setHex(Math.floor(t * 9) % 2 ? 0xffffff : 0xf3b63a); }
        else if (quiet) c.setHex(0xf3b63a);
        else { const k = spin ? 0.6 + 0.4 * Math.sin(t * 16) : 0.78 + 0.22 * Math.sin(t * 1.8); c.setRGB(0.95 * k, 0.71 * k, 0.23 * k); }
        // A win's gold balls: out of the top of the window, down into the tray. Fixed arcs, nothing allocated.
        if (prizeT >= 0) {
          prizeT += dt;
          const n = Math.min(kit.prizeMax, prizeN);
          kit.prize.visible = true; kit.prize.count = n;
          for (let i = 0; i < n; i++) {
            const u = prizeT - i * 0.07, a = i * 2.399, vx = Math.cos(a) * 0.9, vz = 1.1 + 0.7 * Math.abs(Math.sin(a * 1.7));
            if (u < 0) { kit.setBall(i, 0, -5, 0); continue; }
            const y = 0.95 + 2.6 * u - 4.9 * u * u;
            kit.setBall(i, vx * u * 0.8, Math.max(0.08, y), 0.7 + vz * u * 0.6);
          }
          kit.prize.instanceMatrix.needsUpdate = true;
          if (prizeT > n * 0.07 + 2.2) { prizeT = -1; kit.prize.visible = false; kit.prize.count = 0; }
        }
      },

      // Only when a pull would go through: at my limit, short of cash or while a mate spins, Interact is the
      // game's again (the panel says why), so a Rat can still pour and mend beside the machine.
      prompt(btn, ibtn) { return atMachine() && !block() ? LINES.pull(ibtn, money(stakes[sel])) : null; },
      // Interact only. The use button is the hand's (pick up, spray, swing): it must never spend the crew's cash.
      interact() { return atMachine() && !block() ? pull() : null; },
      // The cabinet is solid to a Rat on foot. Returning null leaves the field's own clamp to run after this.
      clamp(m) { if (shown && heard && !ctx.driving()) pushOut(m); return null; },
      reportLines() { return dayRow ? [dayRow] : []; },

      // For scripts (?debug): rr.slots. rig() needs the dev server (RR_DEV); it does nothing anywhere else.
      debug: { get spin() { return spin; }, get rest() { return rest; }, get stakes() { return stakes; }, get mine() { return mine(); }, get sel() { return sel; }, get kit() { return kit; },
        get inScene() { return inScene; }, get loaded() { return !!kit; }, get line() { return line; }, get block() { return block(); }, get symbols() { return rest.map(s => NAMES[SYMBOLS[STRIP[s % STOPS]]]); },
        rig: id => ctx.act({ t: 'slots', k: 'rig', id }), pull: () => api.interact(), step, at: SLOTS },
    };
    if (globalThis.rr) globalThis.rr.slots = api.debug;
    return api;
  },
};
