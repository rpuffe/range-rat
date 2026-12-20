// Owner feedback: "add a bigger countdown when there is one minute left". A large clock at the top of the screen for
// the last LAST.FROM seconds of a shift, red and pulsing for the last LAST.URGENT. One HTML element, made the first
// time it is needed, and touched only when the second changes (no per-frame DOM work, no draw calls).
export const LAST = { FROM: 60, URGENT: 10 };

// What to show with `left` seconds to go: null (nothing), or { text, urgent, key } where key changes once a second.
export function lastMinute(left, out = {}) {
  if (!(left > 0) || left > LAST.FROM) return null;
  const s = Math.floor(left);   // the same second the small clock shows
  out.key = s; out.urgent = s <= LAST.URGENT;
  out.text = s >= 60 ? '1:00' : s > LAST.URGENT ? `0:${String(s).padStart(2, '0')}` : String(s);
  return out;
}

export function createLastMinute(doc = globalThis.document) {
  let el = null, key = -1, urgent = null, memo;
  // The memo card opens top-centre: the clock steps aside while one is up.
  const covered = () => { memo ??= doc.getElementById?.('memo') ?? null; return !!memo && !memo.classList.contains('hidden'); };
  const S = {};
  const make = () => {
    el = doc.createElement('div'); el.id = 'last-minute'; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;left:50%;top:9%;transform:translateX(-50%);z-index:6;pointer-events:none;display:none;'
      + 'font:900 clamp(56px,11vh,132px)/1 system-ui,sans-serif;letter-spacing:.02em;color:#fff7e0;'
      + 'text-shadow:0 4px 0 #2a2d33,0 0 18px rgba(0,0,0,.55);font-variant-numeric:tabular-nums;transition:transform .18s ease-out';
    doc.body.append(el);
  };
  return {
    // left: seconds to go in the shift (anything else hides it). calm: Reduce Motion (no pulse).
    tick(left, calm) {
      const s = covered() ? null : lastMinute(left, S);
      if (!s) { if (key !== -1) { el.style.display = 'none'; key = -1; urgent = null; } return; }
      if (s.key === key) return;
      if (!el) make();
      if (key === -1) el.style.display = 'block';
      key = s.key; el.textContent = s.text;
      if (s.urgent !== urgent) { urgent = s.urgent; el.style.color = urgent ? '#ff5a45' : '#fff7e0'; }
      if (urgent && !calm) { el.style.transform = 'translateX(-50%) scale(1.28)'; setTimeout(() => { if (el) el.style.transform = 'translateX(-50%) scale(1)'; }, 120); }
    },
  };
}
