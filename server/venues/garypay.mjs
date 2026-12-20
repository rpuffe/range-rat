// Gary's review in cash (web/js/garypay.js has the grades and the why). A venue module, so crew.mjs is untouched.
// It does not read the verdict event: that is pushed after this module's tick and the server may flush it before the
// next one. It watches Gary himself instead: the walkthrough going to 'done' with its stand check made is the verdict.
// Saved as save.mods.garypay: { day }, the last day his cash was paid, so back-to-back visits and a day played again
// after a restart pay nothing more. The day's review rides on the snapshot until the next morning, for the report card.
import { reviewCash, paysToday, cappedFine } from '../../web/js/garypay.js';

const cents = v => Math.round(v * 100) / 100;

export default {
  id: 'garypay',
  venue: 0,

  init: (crew, saved) => ({ day: Number.isInteger(saved?.day) && saved.day > 0 ? saved.day : 0, today: null, judged: null }),
  startShift(crew, st) { st.today = null; st.judged = null; },

  tick(crew, st) {
    const g = crew.gary;
    if (crew.phase !== 'shift' || !g || g.phase !== 'done' || st.judged === g) return;
    const stand = g.checks?.find(c => c.stop === 'stand');
    if (!stand) return;
    st.judged = g;
    const fails = g.fails + (stand.ok ? 0 : 1);
    if (!paysToday(crew.day, st.day)) {
      st.today = { f: fails, c: 0, soon: 1 };
      crew.events.push({ t: 'garypay', fails, cash: 0, soon: true });
    } else {
      const want = cappedFine(reviewCash(fails, crew.valueNow().bv, crew.venue, crew.onlineCount()), crew.stats.cash);
      const cash = crew.payCash(want);
      st.day = crew.day;
      st.today = { f: fails, c: Math.round(cash) };
      crew.stats.garyCash = cents((crew.stats.garyCash ?? 0) + cash);
      crew.events.push({ t: 'garypay', fails, cash });
    }
    crew.dirty = true;
  },

  snapshot: (crew, st) => st.today ?? undefined,
  toSave: (crew, st) => (st.day > 0 ? { day: st.day } : undefined),
};
