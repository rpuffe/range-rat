// The one button map. Every on-screen hint and the Controls screen are generated from this table, so a hint can't
// drift from the real binding (design/controls.md is the prose version). Pure: no DOM, no three (test/bindings.test.mjs).
//
// An action has: id, ctx (where it applies), pad (a PAD key below), key (the keyboard label), label (short, for the
// Controls screen). Hints: btn('use', 'pad') -> 'RT'; btn('use', 'key') -> 'Click'.

export const PAD = {
  A: 'Ⓐ', B: 'Ⓑ', X: 'Ⓧ', Y: 'Ⓨ', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT',
  LS: 'L stick', RS: 'R stick', L3: 'L-click', R3: 'R-click', DU: 'D-pad ↑', DD: 'D-pad ↓', DPAD: 'D-pad', MENU: '☰', VIEW: '⧉', PAGE: 'LB / RB',
};
// fb4 controls: the raw keyboard names a minigame's own hint uses (the kitchen), spelled here like PAD (scripts/buttonlint.mjs).
export const KEY = { SPACE: 'Space', ESC: 'Esc', CLICK: 'Click' };

export const CONTEXTS = [
  { id: 'foot', name: 'On foot' },
  { id: 'cart', name: 'Driving' },
  { id: 'swim', name: 'Swimming' },
  { id: 'menu', name: 'Menus and shop' },
  { id: 'garage', name: 'Pump and repairs' },
  { id: 'chest', name: "Gary's chest" },
];

// control: which physical control (for the pad diagram); several actions may share one in different contexts.
export const ACTIONS = [
  // on foot
  { id: 'move', ctx: ['foot', 'swim'], pad: 'LS', key: 'WASD', label: 'Move' },
  { id: 'look', ctx: ['foot', 'swim'], pad: 'RS', key: 'Mouse', label: 'Look' },
  { id: 'sprint', ctx: ['foot'], pad: 'L3', key: 'Shift', label: 'Sprint (hold)' },
  { id: 'jump', ctx: ['foot'], pad: 'A', key: 'Space', label: 'Jump' },
  // fb4 controls: Ⓧ / E works every fixed thing (tap: do it or open it; hold: keep doing it); RT / click uses your hand.
  { id: 'use', ctx: ['foot'], pad: 'RT', key: 'Click', label: 'Hand: pick up, spray, knife' },
  { id: 'interact', ctx: ['foot'], pad: 'X', key: 'E', label: 'Interact (hold: keep at it)' },
  { id: 'interact2', ctx: ['foot'], pad: null, key: 'Right click', label: 'Interact too (like E)' },   // fb4 answers: keyboard / mouse only
  // fb4 answers (owner): Y / Q / the wheel swap collection <-> the washer; the knife has its own button, Call of Duty style.
  { id: 'hand', ctx: ['foot'], pad: 'Y', key: 'Q', label: 'Collect / washer swap' },
  { id: 'knife', ctx: ['foot'], pad: 'R3', key: 'V', label: 'Knife out / put away' },
  { id: 'slot', ctx: ['foot'], pad: null, key: '1 / 2 / 3', label: 'Collect, washer, knife' },   // keyboard only (CS:GO style)
  { id: 'wheel', ctx: ['foot'], pad: null, key: 'Wheel', label: 'Collect / washer swap' },       // keyboard only
  { id: 'call', ctx: ['foot'], pad: 'LB', key: 'F', label: 'Hold: clock out, drones' },
  { id: 'cancel', ctx: ['foot'], pad: 'B', key: null, label: 'Let go, cancel swing' },   // on keys Esc lets go first (the pause row says so)
  { id: 'swing', ctx: ['foot'], pad: 'RS', key: 'Drag, flick', label: 'Swing at a bay', diagram: false },
  { id: 'shop', ctx: ['foot', 'cart'], pad: 'DU', key: 'Tab', label: 'Shop' },
  { id: 'cctv', ctx: ['foot'], pad: 'DD', key: 'C', label: 'CCTV' },
  { id: 'controls', ctx: ['foot', 'cart', 'swim'], pad: 'VIEW', key: 'H', label: 'Controls' },
  { id: 'pause', ctx: ['foot', 'cart', 'swim'], pad: 'MENU', key: 'Esc', label: 'Pause' },
  // driving
  { id: 'gas', ctx: ['cart'], pad: 'RT', key: 'W', label: 'Gas' },
  { id: 'brake', ctx: ['cart'], pad: 'LT', key: 'S', label: 'Brake, reverse' },
  { id: 'steer', ctx: ['cart'], pad: 'LS', key: 'A / D', label: 'Steer' },
  { id: 'leave', ctx: ['cart'], pad: 'X', key: 'E', label: 'Get out' },
  // swimming
  { id: 'float', ctx: ['swim'], pad: 'A', key: 'Space', label: 'Float up (hold)' },
  { id: 'grab', ctx: ['swim'], pad: 'RT', key: 'Click', label: 'Grab; EVA: vacuum (hold)' },   // fb4-orbit: the space vacuum
  { id: 'send', ctx: ['swim'], pad: 'X', key: 'E', label: 'Treasure, chest, send bag up' },   // fb4 answers: the treasure is Interact's
  // menus
  { id: 'nav', ctx: ['menu'], pad: 'DPAD', key: 'Arrows', label: 'Move focus' },
  { id: 'confirm', ctx: ['menu'], pad: 'A', key: 'Enter', label: 'Choose' },
  { id: 'back', ctx: ['menu'], pad: 'B', key: 'Esc', label: 'Back, close' },
  { id: 'page', ctx: ['menu'], pad: 'PAGE', key: 'Q / E', label: 'Page tabs', diagram: false },
  { id: 'pageL', ctx: ['menu'], pad: 'LB', key: 'Q', label: 'Previous tab' },
  { id: 'pageR', ctx: ['menu'], pad: 'RB', key: 'E', label: 'Next tab' },
  { id: 'ready', ctx: ['menu'], pad: 'Y', key: 'Enter', label: 'Ready (report)' },
  { id: 'closeMenu', ctx: ['menu'], pad: 'MENU', key: 'Esc', label: 'Close pause' },
  // the machine shop's minigames (fb4 games: garage.js, design/fb4-games.md). Both sticks pump and spin; a mouse drags.
  { id: 'gpump', ctx: ['garage'], pad: 'LS', key: 'W / S', label: 'Pump the handle' },
  { id: 'gspin', ctx: ['garage'], pad: 'RS', key: 'WASD', label: 'Spin a bolt round' },
  { id: 'gjack', ctx: ['garage'], pad: 'LT', key: 'A / D', label: 'Jack: LT, RT in turn' },
  { id: 'gknock', ctx: ['garage'], pad: 'A', key: 'Space', label: 'Knock a dent, choose' },
  { id: 'gspot', ctx: ['garage'], pad: 'PAGE', key: 'Tab', label: 'Next damage spot' },
  { id: 'gleave', ctx: ['garage'], pad: 'B', key: 'Esc', label: 'Leave the shop' },
  // Gary's chest: the Sleight of Paw skill check (fb4 chest: chestcheck.js, design/fb4-chest.md).
  { id: 'croll', ctx: ['chest'], pad: 'A', key: 'Space', label: 'Roll, Inspiration, cheer' },
  { id: 'cskip', ctx: ['chest'], pad: 'B', key: 'Esc', label: 'Skip (your view)' },
];

const BY_ID = new Map(ACTIONS.map(a => [a.id, a]));
export const action = id => BY_ID.get(id);

// The text for a button: btn('jump', 'pad') -> 'Ⓐ'; btn('jump', 'key') -> 'Space'. Unknown ids throw (a typo is a bug).
export function btn(id, dev) {
  const a = BY_ID.get(id);
  if (!a) throw new Error('bindings: unknown action ' + id);
  return dev === 'pad' ? PAD[a.pad] : a.key ?? '';
}

// 'pad' or 'key' from a body class list (main.js keeps `pad` on the body while the pad was the last device).
export const deviceOf = padOn => (padOn ? 'pad' : 'key');

// Static HTML: both spellings, CSS (.pad .kb / body:not(.pad) .gp) shows the one in use.
export const hintHtml = id => `<span class="kb">${esc(btn(id, 'key'))}</span><span class="gp">${esc(PAD[BY_ID.get(id).pad])}</span>`;
// Both spellings of any text built per device (ruleLine, shopFoot, ...), for static HTML.
export const bothHtml = f => `<span class="kb">${esc(f('key'))}</span><span class="gp">${esc(f('pad'))}</span>`;
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

// The title card's one-line reminder.
export const titleHint = dev => dev === 'pad'
  ? `Left stick move · Right stick look · ${btn('jump', 'pad')} jump · ${btn('use', 'pad')} pick up · ${btn('interact', 'pad')} interact · ${PAD.MENU} pause`
  : `WASD move · Mouse look · ${btn('jump', 'key')} jump · ${btn('use', 'key')} pick up · ${btn('interact', 'key')} interact · ${btn('pause', 'key')} pause`;
// fb4 controls: the one rule, at the top of every Controls page.
export const ruleLine = dev => `${btn('interact', dev)} works things · ${btn('use', dev)} uses your hand · ${btn('hand', dev)} swaps it · hold = keep doing it · ${dev === 'pad' ? PAD.B : btn('pause', 'key')} backs out`;
// The other static helps: the Controls screen's and the shop's footers, the recap card, the Deck Cam (one place each).
export const controlsFoot = dev => (dev === 'pad' ? `${PAD.PAGE} turn the page · ${PAD.B} back` : 'Q / E or ← → turn the page · Esc back');
export const shopFoot = dev => (dev === 'pad' ? `${PAD.A} buy · ${PAD.B} close · ${PAD.PAGE} page` : 'Enter buy · Esc close · Q / E page · arrows move');
export const closeKeys = dev => (dev === 'pad' ? `${PAD.A} or ${PAD.B}` : 'Esc');
export const skipKey = dev => (dev === 'pad' ? PAD.B : 'any key');
export const storyKeys = dev => (dev === 'pad' ? { next: PAD.A, skip: PAD.B } : { next: 'Space', skip: 'Esc' });
export const driveHint = dev => (dev === 'pad' ? `${PAD.RT}/${PAD.LT} drive · stick steer` : 'W/S drive · A/D steer');
// fb4 controls: the day's beats, the CCTV's help line (scripts/buttonlint.mjs keeps every button name in this file).
export const beatKeys = dev => (dev === 'pad' ? `${PAD.A} next · ${PAD.B} to the report` : 'Space next · Esc to the report');
export const cctvHelp = dev => (dev === 'pad' ? `${PAD.LB}/${PAD.RB} feed · R-stick pan · ${PAD.LT}/${PAD.RT} zoom · ${PAD.A} flag · ${PAD.B} leave`
  : `Q/E feed · WASD pan · wheel zoom · click flag · ${btn('cctv', 'key')} or ${btn('pause', 'key')} leave`);
export const storeHint = dev => dev === 'pad'
  ? `${btn('shop', 'pad')} store · ${PAD.L3} sprint` : `${btn('shop', 'key')} store · ${btn('sprint', 'key')} sprint`;

// What each physical pad control does in a context: { RT: 'Use: pick up, spray', ... } (the diagram's labels).
export function padMap(ctx) {
  const out = {};
  for (const a of ACTIONS) if (a.ctx.includes(ctx) && a.pad && a.diagram !== false && !(a.pad in out)) out[a.pad] = a.label;
  return out;
}
// Keyboard rows for a context: [[keys, label], ...].
export const keyRows = ctx => ACTIONS.filter(a => a.ctx.includes(ctx) && a.id !== 'page' && a.key).map(a => [a.key, a.label]);

// LB / RB (or Q / E) as a page step: -1, 0, +1. src is a pad snapshot (pressed[]) or a keydown event.
export function pageStep(src) {
  if (!src) return 0;
  if (Array.isArray(src.pressed)) return src.pressed[5] ? 1 : src.pressed[4] ? -1 : 0;   // RB 5, LB 4
  const c = src.code;
  return c === 'KeyE' ? 1 : c === 'KeyQ' ? -1 : 0;
}
