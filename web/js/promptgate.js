// The bottom prompt ("Hold RT: wash the statue", "RT  Pick up") and the centre arbiter (recs #1, fb2-qa UX issue 1).
// Pure: no DOM (test/promptgate.test.mjs). main.js asks it at the prompt's 10 Hz tick.
//
// The prompt is the bottom line, not a centre item: it is not in centre.js's ladder and never claims the arbiter.
// It used to hide while ANY centre item showed (round 7 #3), so the morning memo or a toast blanked "Hold RT: wash the X"
// at 4 of 7 venues. Now:
//   hide    a full centre card or modal holds the centre: the story card (and the note, epilogue and end cards: priority
//           0) or a stamp (the bell's, MOW-E CLEAN). The shop, the pause and the minigames are menus (main.js menuOpen).
//   check   a memo, a PA card, an ALERT, a toast, a tip: the prompt stays up unless that item's box meets the prompt's band
//           (a tall memo at Text size 150 %, say). main.js measures once per item (and per text change, per resize).
//   show    nothing is up, or a standing line that lives at the screen's edge (the checklist).
import { PRI } from './centre.js';

const HIDE_KINDS = new Set(['CARD', 'STAMP']);
// The element each checked kind draws in (say.js elOf). A kind with no box here (the checklist: top left) never hides it.
export const PROMPT_BOX = { MEMO: 'memo', PA: 'pa-card', TIP: 'hint', ALERT: 'toast', TOAST: 'toast' };

export function promptGate(item) {
  if (!item) return 'show';
  if (item.pri === PRI.STORY || HIDE_KINDS.has(item.kind)) return 'hide';
  return PROMPT_BOX[item.kind] ? 'check' : 'show';
}

// Do two screen boxes ({ top, bottom, left, right } in px) meet, with `pad` px of air between them?
// An empty box (no height or width: not laid out yet) meets nothing.
export function boxesMeet(a, b, pad = 0) {
  if (!a || !b || !(a.bottom > a.top) || !(b.bottom > b.top) || !(a.right > a.left) || !(b.right > b.left)) return false;
  return a.top < b.bottom + pad && b.top < a.bottom + pad && a.left < b.right + pad && b.left < a.right + pad;
}

// The band the prompt occupies: from its top, at least LINES lines tall (it may wrap to two), full text width.
export const PROMPT_LINES = 2.2;
export const promptBand = (r, fontPx) => r && { top: r.top, left: r.left, right: r.right, bottom: Math.max(r.bottom, r.top + PROMPT_LINES * fontPx) };
