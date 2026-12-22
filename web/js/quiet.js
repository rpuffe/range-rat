// Fewer words on the screen. Pure rules (an injectable clock, day and store; no DOM) for lines that would otherwise repeat:
//   once.today(key)  true the first time in a shift          once.ever(key)  true the first time in this browser
//   nag(key, one, many)  the line to show now, or null: the first at once, the rest of that minute counted into the next.
export const NAG_SECS = 60;

export function createOnce({ day = () => 0, store = globalThis.localStorage } = {}) {
  let seenDay = null; const seen = new Set(), told = new Set();
  return {
    today(key) {
      const d = day();
      if (d !== seenDay) { seenDay = d; seen.clear(); }
      return !seen.has(key) && !!seen.add(key);
    },
    ever(key) {
      const k = 'rr-once-' + key;
      try { if (store.getItem(k)) return false; store.setItem(k, '1'); return true; } catch { return !told.has(k) && !!told.add(k); }   // private mode: once a page
    },
  };
}

export function createNag({ now = () => Date.now() / 1000, secs = NAG_SECS } = {}) {
  const m = new Map();
  return (key, one, many) => {
    const t = now(), s = m.get(key);
    if (s && t - s.at < secs) { s.held++; return null; }
    const n = (s?.held ?? 0) + 1;
    m.set(key, { at: t, held: 0 });
    return n > 1 ? many(n) : one;
  };
}
