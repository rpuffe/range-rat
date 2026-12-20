// Gary's review in cash, client side (web/js/garypay.js has the grades; server/venues/garypay.mjs pays). No THREE, no DOM
// of its own and nothing per frame: one toast when the server pays or fines, and one line on the end-of-shift card.
import { reviewLine } from '../garypay.js';

export default {
  id: 'garypay',
  venue: 0,
  create(ctx) {
    let today = null;
    return {
      onSnapshot(s, mine) { today = mine ?? null; },
      onEvent(e) { if (e.t === 'garypay') ctx.toast?.(reviewLine(e.fails, e.cash), 3.5); },
      reportLines() { return today ? [reviewLine(today.f, today.c)] : []; },
    };
  },
};
