// The perf lane (design/fb2-perf.md): keep the game alive through the two things that read as a "crash" on the Xbox.
//
// 1. A throw inside the frame loop. main.js asks for the next frame at the END of frame(), so one exception anywhere in
//    a frame (a cart view, a venue tick, a HUD line) used to stop requestAnimationFrame for good: the picture froze and
//    the game looked crashed, though the server kept playing. guardFrame() wraps the frame so the next one is always
//    asked for first, still renders the scene on a throw, and logs each distinct error once (not 60 a second).
// 2. A lost WebGL context (the console reclaims GPU memory, a driver reset). three.js already calls preventDefault() on
//    webglcontextlost so the browser may restore it; guardContext() adds the rest: a short note while it's out, Low
//    graphics after it comes back (the loss usually means memory pressure), and a page reload if it hasn't come back in
//    RELOAD_MS (the seat rejoins from sessionStorage, as any refresh does).
export const GL_GUARD = { RELOAD_MS: 6000, MAX_LOGGED: 8 };

// The error log's key: the message and the first stack frame, so one bug repeating each frame logs once.
export const errKey = e => String(e?.message ?? e) + '|' + String(e?.stack ?? '').split('\n')[1]?.trim();

// guardFrame(body, { raf, render, log }) -> frame(now). `body(now)` is the old frame minus its own requestAnimationFrame.
export function guardFrame(body, { raf = globalThis.requestAnimationFrame, render = null, log = (...a) => console.error(...a), max = GL_GUARD.MAX_LOGGED } = {}) {
  const seen = new Set();
  let errors = 0;
  function frame(now) {
    raf(frame);
    try { body(now); }
    catch (e) {
      errors++;
      const k = errKey(e);
      if (!seen.has(k) && seen.size < max) { seen.add(k); log('[frame] kept running after:', e); }
      try { render?.(); } catch { /* the context may be gone; the next frame tries again */ }
    }
  }
  frame.errors = () => errors;
  return frame;
}

// guardContext({ canvas, onLost, onRestored, reload, setTimer, clearTimer }) -> { lost, losses }.
export function guardContext({ canvas, onLost = () => {}, onRestored = () => {}, reload = () => globalThis.location.reload(),
  setTimer = globalThis.setTimeout, clearTimer = globalThis.clearTimeout, reloadMs = GL_GUARD.RELOAD_MS } = {}) {
  let lost = false, losses = 0, timer = null;
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault?.();   // three.js does this too; without it the browser never restores the context
    if (lost) return;
    lost = true; losses++;
    try { onLost(losses); } catch { /* never let the note stop the reload */ }
    timer = setTimer(() => { if (lost) reload(); }, reloadMs);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (!lost) return;
    lost = false;
    if (timer != null) clearTimer(timer);
    timer = null;
    try { onRestored(losses); } catch { /* the renderer re-uploads everything on its own */ }
  });
  return { get lost() { return lost; }, get losses() { return losses; } };
}
