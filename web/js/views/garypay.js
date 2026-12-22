// Gary's review in cash, client side (web/js/garypay.js has the grades; server/venues/garypay.mjs pays). No THREE, no DOM
// of its own and nothing per frame. The cash joins the verdict's own alert (the same key, so it updates in place), and
// the end-of-shift card says it in full.
import { reviewLine, verdictLine } from '../garypay.js';

export default {
  id: 'garypay',
  venue: 0,
  create(ctx) {
    let today = null, verdict = null;
    return {
      onSnapshot(s, mine) { today = mine ?? null; },
      onEvent(e) {
        if (e.t === 'verdict') verdict = e;
        else if (e.t === 'garypay' && e.cash) ctx.say?.('ALERT', verdictLine(verdict ?? e, e.cash), { key: 'gary', secs: 4 });
      },
      reportLines() { return today ? [reviewLine(today.f, today.c, !!today.soon)] : []; },
    };
  },
};
