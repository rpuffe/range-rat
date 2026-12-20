// Gary's review in cash (web/js/garypay.js has the grades and the why). A venue module, so crew.mjs is untouched: it
// hears the verdict event Gary's walkthrough already pushes, pays or fines once, and says so with its own event.
// Nothing is saved: the day's review rides on the snapshot until the next morning, for the report card.
import { reviewCash } from '../../web/js/garypay.js';

export default {
  id: 'garypay',
  venue: 0,

  init: () => ({ seen: new WeakSet(), today: null }),
  startShift(crew, st) { st.today = null; },

  tick(crew, st) {
    if (crew.phase !== 'shift') return;
    for (const e of crew.events) {
      if (e.t !== 'verdict' || st.seen.has(e)) continue;
      st.seen.add(e);
      const cash = crew.payCash(reviewCash(e.fails, crew.valueNow().bv, crew.venue, crew.onlineCount()));
      st.today = { f: e.fails, c: Math.round(cash) };
      crew.stats.garyCash = Math.round(((crew.stats.garyCash ?? 0) + cash) * 100) / 100;
      crew.events.push({ t: 'garypay', fails: e.fails, cash });
      crew.dirty = true;
    }
  },

  snapshot: (crew, st) => st.today ?? undefined,
};
