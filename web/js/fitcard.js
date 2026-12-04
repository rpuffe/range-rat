// "Everything should fit on the screen at all times, no scrolling" (the owner, wave 2; the `ui` lane).
// The day-end report's columns (#report > .split) never scroll: when what's in them is taller than the room, their
// text steps down (the CSS variable --fit, 1 → FIT_MIN) until it fits. Measured only when the content or the card's
// visibility changes (a MutationObserver) and on resize: never per frame.

export const FIT_MIN = 0.6, FIT_STEP = 0.05;
// The first guess from one measurement (text height scales about linearly with the font), never above 1 or below min.
export const fitGuess = (scrollH, clientH, min = FIT_MIN) =>
  !(scrollH > clientH + 1) || !(clientH > 0) ? 1 : Math.max(min, Math.floor((clientH / scrollH) * 100) / 100);

export function createFit(el, { watch = el, min = FIT_MIN, step = FIT_STEP } = {}) {
  if (!el || typeof MutationObserver === 'undefined') return { run() {} };
  let raf = 0;
  function run() {
    raf = 0;
    el.style.setProperty('--fit', '1');
    if (!el.clientHeight) return;   // hidden: measured again when it shows
    let k = fitGuess(el.scrollHeight, el.clientHeight, min);
    if (k < 1) el.style.setProperty('--fit', String(k));
    while (k > min && el.scrollHeight > el.clientHeight + 1) { k = Math.max(min, Math.round((k - step) * 100) / 100); el.style.setProperty('--fit', String(k)); }
  }
  const later = () => { if (!raf) raf = requestAnimationFrame(run); };
  new MutationObserver(later).observe(el, { childList: true, subtree: true, characterData: true });
  new MutationObserver(later).observe(watch, { attributes: true, attributeFilter: ['class'] });   // fb2 qa: also when watch is el (a card that shows by its own class)
  addEventListener('resize', later);
  return { run: later };
}
