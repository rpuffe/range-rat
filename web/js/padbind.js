// Owner playtest 3 §7.1-7.2: what the pad does in play that isn't a menu. Pure (no DOM, no three),
// so test/pad.test.mjs can push a fake pad snapshot through it.
//   sprint: L3 (the left stick clicked in, like Call of Duty).
//   knife:  R3 (the right stick clicked in, fb4 answers): a tap pulls the knife out, another puts it away (hand.js
//           knifeToggle). Ignored while driving, in the CCTV, and at a crew bay, where the right stick is the club: a
//           stick pushed hard through a swing can click it by accident.
//   spray:  RT while you hold the wand (analog, with a gap between on and off so a resting
//           trigger never flickers). Never while driving (RT is the throttle) or in the CCTV (RT zooms).
import { BTN } from './pad.js';

export const RT_SPRAY = Object.freeze({ ON: 0.35, OFF: 0.2 });

// pad: a readPad() snapshot (or null). s: { wand, driving, cctv, swing, rtSpray } (swing: the bay swing is on;
// rtSpray: last frame's answer).
export function padBindings(pad, s = {}) {
  if (!pad) return { sprint: false, knife: false, rtSpray: false };
  const sprint = !!pad.pressed?.[BTN.LS];
  const knife = !!pad.pressed?.[BTN.RS] && !s.driving && !s.cctv && !s.swing;
  const can = !!s.wand && !s.driving && !s.cctv;
  const rt = pad.rt ?? 0;
  const rtSpray = can && (s.rtSpray ? rt >= RT_SPRAY.OFF : rt > RT_SPRAY.ON);
  return { sprint, knife, rtSpray };
}

// Holds the pad started in play. Each ends when its button comes up or the pad goes, whatever is on screen by then (a
// card, the cart, a flyover), so step() runs before any of them can eat the pad.
export function createPadHolds(ends) {   // { button: its release }
  const held = new Set();
  return {
    start(button) { held.add(button); },
    step(pad) { for (const b of [...held]) if (!pad?.down[b]) { held.delete(b); ends[b](); } },
  };
}
