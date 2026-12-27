// Game controller support (Gamepad API, standard mapping: Xbox and friends).
//
// Pure parts live here so they can be tested in Node: reading a pad into a
// tidy snapshot with button edges, the stick swing, and spatial focus
// navigation for menus. main.js decides what each input does in each mode.
//
// Standard mapping: buttons 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT,
// 8 View, 9 Menu, 10 LS, 11 RS, 12-15 D-pad up/down/left/right.
// Axes 0/1 left stick x/y, 2/3 right stick x/y (y is +1 pulled toward you).

export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
export const DZ = 0.18;   // radial dead zone: a resting Xbox stick drifts up to ~0.1

// Glyphs for on-screen prompts (text-safe: no images, no fonts to load).
export const GLYPH = { A: 'Ⓐ', B: 'Ⓑ', X: 'Ⓧ', Y: 'Ⓨ', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', LS: 'L', RS: 'R', MENU: '☰', VIEW: '⧉' };

const dead = (x, y) => { const m = Math.hypot(x, y); if (m < DZ) return [0, 0]; const k = (m - DZ) / (1 - DZ) / m; return [x * k, y * k]; };

// The first connected pad, as a snapshot: sticks (dead-zoned), triggers 0..1,
// buttons held, and which were pressed/released since the last read.
// extra: buttons held some other way (padkeys.js: the controller arriving as key events). They are OR-ed in,
// so a press that arrives both ways is still one press. With no pad connected they make a snapshot on their own.
export function readPad(pads, prev, extra = null) {
  const gp = [...(pads ?? [])].find(p => p && p.connected && (p.mapping === 'standard' || p.buttons.length >= 16));
  if (!gp && !extra && !prev?.down?.some(Boolean)) return null;   // one more snapshot after the last key-button lets go, for its release
  const btns = gp?.buttons ?? [], axes = gp?.axes ?? [];
  const val = i => { const b = btns[i]; return b ? (typeof b === 'object' ? b.value || (b.pressed ? 1 : 0) : b) : extra?.[i] ? 1 : 0; };
  const down = Array.from({ length: Math.max(btns.length, extra?.length ?? 0, gp ? 0 : prev?.down?.length ?? 0) }, (_, i) => { const b = btns[i];
    return !!extra?.[i] || (b != null && ((typeof b === 'object' ? b.pressed : b > 0.5) || (i === BTN.LT || i === BTN.RT ? val(i) > 0.5 : false))); });
  const [lx, ly] = dead(axes[0] ?? 0, axes[1] ?? 0);
  const rawR = [axes[2] ?? 0, axes[3] ?? 0];
  const [rx, ry] = dead(rawR[0], rawR[1]);
  const was = prev?.down ?? [];
  return {
    id: gp?.id ?? 'keys', index: gp?.index ?? -1, lx, ly, rx, ry, rawR, lt: val(BTN.LT), rt: val(BTN.RT), down,
    pressed: down.map((d, i) => d && !was[i]), released: down.map((d, i) => !d && !!was[i]),
    active: down.some(Boolean) || Math.hypot(lx, ly) > 0 || Math.hypot(rx, ry) > 0,
  };
}

// ---- the stick swing --------------------------------------------------------
// Pull the right stick toward you to wind up (how far = power, like the
// mouse drag), then push it forward to strike. Tempo is the time from leaving
// the top to the push (a smooth, steady swing is a pure strike: see
// stickTempo), and the push's sideways lean curves the ball. Deterministic: the same stick
// path always gives the same shot. Letting the stick spring back to centre
// (no push) cancels at no cost; so does B.
// Power swing: with `over` (RT held: swing.js reads RT only) the rim is 115%,
// the same overswing a mouse gets by dragging further: more distance, a hook.
// settle: seconds the stick must rest at centre before it counts as let go
// (a smooth swing passes through the centre far quicker than that)
export const SWING = { rise: 0.05, leave: 0.12, push: 0.5, settle: 0.4, over: 1.15 };
// Tempo for a stick: a smooth, steady forward swing is a pure strike. The
// downswing (top to impact) may take up to ~0.55 s at full power, a little
// longer for a gentle chip, with no penalty for being quicker; beyond that it
// fades to a slack, short strike by ~1.4 s. (A thumbstick has to travel the
// whole gate, so it gets a roomier window than the mouse flick.)
export function stickTempo(dur, peak) {
  const full = 0.55 + 0.35 * Math.max(0, 1 - Math.min(1, peak));
  return Math.max(0, Math.min(1, 1 - (dur - full) / 0.85));
}
// Curve from the push's sideways lean at impact: a small wobble (under 0.1)
// is straight; leaning 0.65 or more is the full hook or slice.
export function stickDrift(x, peak) {
  const k = Math.max(0, Math.min(1, (Math.abs(x) - 0.1) / 0.55));
  return Math.sign(x) * k * Math.min(1, peak / 0.8);
}
export function stickPower(depth, over = false) {
  // depth is the dead-zoned pull, 0..1; full deflection (a little short of the rim) is 100%
  return Math.min(over ? SWING.over : 1, Math.max(0, depth / 0.95) * (over ? SWING.over : 1));
}
export function newStickSwing() { return { phase: 'idle', back: 0, tTop: 0, tDown: 0, restAt: undefined }; }
// Aiming at a crew bay: the right stick is the club, so only a clearly sideways push turns the view (rad/s, slow).
export const aimTurn = (x, y) => (Math.abs(x) > 0.3 && Math.abs(x) > 2 * Math.abs(y) ? x * 1.1 : 0);
// One step. stick: {x, y} dead-zoned right stick; now: milliseconds; over: RT held (the power swing).
// Returns null or an event: begin | back | down | strike {power, drift, tDown} | cancel.
export function stepStickSwing(s, stick, now, { over = false, allowed = true } = {}) {
  const depth = Math.max(0, stick.y), push = Math.max(0, -stick.y), mag = Math.hypot(stick.x, stick.y);
  const p = stickPower(depth, over);
  if (s.phase === 'idle') {
    if (allowed && p > SWING.rise && push === 0 && !aimTurn(stick.x, stick.y)) { Object.assign(s, { phase: 'back', back: p, tTop: now }); return { type: 'begin', back: p }; }
    return null;
  }
  if (s.phase === 'back') {
    // tTop: the last moment the stick was still at the top (holding there is free, like the mouse)
    if (p >= s.back) { s.tTop = now; s.back = p; return { type: 'back', back: s.back }; }
    if (p >= s.back - SWING.leave && push === 0) { s.tTop = now; return null; }
    if (p < s.back - SWING.leave || push > 0) {
      // leaving the top: tempo runs from the last moment at the top
      Object.assign(s, { phase: 'down', tDown: s.tTop, restAt: undefined });
      if (push >= SWING.push) return strike(s, stick, now);
      return { type: 'down', tDown: s.tDown };
    }
    return null;
  }
  if (s.phase === 'down') {
    if (push >= SWING.push) return strike(s, stick, now);
    if (p > s.back - 0.04 && push === 0) { s.phase = 'back'; s.back = Math.max(s.back, p); s.tTop = now; return { type: 'back', back: s.back }; }   // wound up again
    // the stick sprang back to centre and stayed there: no swing, no cost
    if (mag === 0) { s.restAt ??= now; if (now - s.restAt >= SWING.settle * 1000) return reset(s, 'cancel'); }
    else s.restAt = undefined;
    return null;
  }
  return null;
}
function strike(s, stick, now) {
  const ev = { type: 'strike', power: s.back, drift: stickDrift(stick.x, s.back), tDown: s.tDown, tempo: stickTempo((now - s.tDown) / 1000, s.back) };
  reset(s); return ev;
}
function reset(s, type = null) { Object.assign(s, newStickSwing()); return type ? { type } : null; }

// ---- spatial focus navigation ---------------------------------------------------
const FOCUSABLE = 'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';
export function navTargets(root) {
  if (!root) return [];
  return [...root.querySelectorAll(FOCUSABLE)].filter(el => {
    if (el.disabled || el.closest('.hidden') || el.getAttribute('aria-hidden') === 'true') return false;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.pointerEvents !== 'none' && +cs.opacity > 0.05;
  });
}
// the nearest target in a direction (dx, dy one of -1/0/1), favouring the straight line
export function navPick(from, targets, dx, dy) {
  if (!from) return targets[0] ?? null;
  const a = from.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null;
  for (const el of targets) {
    if (el === from) continue;
    const b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const along = (bx - ax) * dx + (by - ay) * dy, across = Math.abs((bx - ax) * dy) + Math.abs((by - ay) * dx);
    if (along <= 4) continue;
    const score = along + across * 2.2;
    if (!best || score < best.score) best = { el, score };
  }
  return best?.el ?? null;
}
