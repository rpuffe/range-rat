// Gary's review in cash, client side (web/js/garypay.js has the grades; server/venues/garypay.mjs pays). No THREE, no DOM
// of its own and nothing per frame. The money is said twice, because the verdict's own alert holds the centre of the
// screen for four seconds and a toast would expire behind it unseen: as an alert, which waits its turn behind that one,
// and as a line in the feed at the edge, which always shows. And once more on the end-of-shift card.
import { reviewLine } from '../garypay.js';

export default {
  id: 'garypay',
  venue: 0,
  create(ctx) {
    let today = null;
    return {
      onSnapshot(s, mine) { today = mine ?? null; },
      onEvent(e) {
        if (e.t !== 'garypay') return;
        const line = reviewLine(e.fails, e.cash, e.soon);
        ctx.feed?.(line);
        if (ctx.say) ctx.say('ALERT', line, { key: 'garypay', secs: 4 }); else ctx.toast?.(line, 4);
      },
      reportLines() { return today ? [reviewLine(today.f, today.c, !!today.soon)] : []; },
    };
  },
};
