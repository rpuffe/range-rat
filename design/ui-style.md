# Range Rat UI style guide (menus and HUD)

Owner: the `ui` lane. Every new card, menu or HUD element follows this. It is short on purpose. The game is played with
an Xbox pad on a TV from the couch, in Edge on the Xbox, so the three rules that beat everything else are:

1. **Fits on screen, never scrolls.** A menu that has more than fits is *paged* (LB/RB), never scrolled. Check it at
   1280×720 and 1920×1080 at every text size (Settings: 100 / 125 / 150%).
2. **Cheap.** The DOM is slow on Xbox Edge. No per-frame text or style writes (write on change only), no
   `backdrop-filter`, no `filter` on large layers (never on the canvas), no big `box-shadow`, no animation on a
   full-screen layer. Opacity and transform on small elements are fine.
3. **Readable at couch distance.** Nothing smaller than 0.8em of the root size; HUD numbers are bold and high-contrast.

## Type

The root size is `clamp(16px, 2.2vmin, 28px) × --ts` (`--ts` is the Settings text size, 1 / 1.25 / 1.5). Everything is
sized in `em` so it scales with the screen and the setting. About 16px at 720p, 24px at 1080p.

| Use | Size | Weight |
| --- | --- | --- |
| Card title (`h1`) | 2.4–3.2em | 800 |
| Panel title (`h2`, the shop's header) | 1.4em | 800 |
| HUD headline (cash, pocket, clock) | 1.25em | 700 |
| Body, buttons, the prompt | 1em | 600 |
| Secondary (a tile's description, notes, pad hints) | 0.85em | 500 |
| The floor: never smaller | 0.8em | |

One line of centre text at a time, 8 words or fewer, through the `centre.js` arbiter. Toasts, hints and the prompt are
the arbiter's, not new layers.

## Colour (the `:root` variables in `web/index.html`)

| Var | Value | Use |
| --- | --- | --- |
| `--ink` | `#fff8ec` | text, the focus ring |
| `--dim` | `#e8d6bd` | secondary text |
| `--panel` | `rgba(28,22,40,.82)` | sheets and HUD chips |
| `--accent` | `#ffb347` | primary buttons, prices you can pay, the active tab |
| `--bad` | `#ff8a7a` | errors, a miss |
| `--good` | `#6fcf7c` | a hit, owned (use sparingly: one green mark per thing, never a wall of ticks) |
| `--gold` | `#ffd34a` | ✦ GOAL tags, rewards |

The modal scrim is a flat `rgba(14,12,24,.88)`: no blur, no gradient over the canvas.

## Focus ring

- Every focusable control shows focus as a **0.18em solid `--ink` outline, 0.18em offset** (already global for
  `button:focus-visible` and `.pad button:focus`). A tile adds an `--accent` border so the focused one reads from across
  the room. No glow, no scale animation.
- A card opening focuses its **primary** (`data-primary`; in the shop, the first thing you can afford). Ⓐ never clicks
  something that was not already focused (`menufocus.js`).
- An unaffordable or locked item stays focusable (so you can read it) but is `aria-disabled="true"` and dimmed; Ⓐ on it
  does nothing.

## Spacing and the safe area

- TV safe area: interactive menus keep everything inside **5% of each edge** (`--safe-x: 5vw`, `--safe-y: 5vh`).
  The HUD corners sit at `max(16px, 3vw)` / `max(16px, 3vh)` (critical HUD text only, nothing interactive).
- Spacing steps: 0.25em, 0.5em, 0.75em, 1em, 1.5em. Panels pad 1em; tiles gap 0.6em; radius 0.6em (buttons), 1em (sheets).
- Sizes are computed, not hoped for: a paged list measures the root font once on open (and on resize), and works out
  how many rows fit (`shoprules.js` `shopGrid`). Never on every frame.

## Pad hints

- Show both, let CSS pick: `<span class="gp">Ⓐ</span><span class="kb">Enter</span>` (`body.pad` hides `.kb`, otherwise
  `.gp` is hidden).
- Glyphs: Ⓐ Ⓑ Ⓧ Ⓨ, `LB` `RB` `LT` `RT`, ☰ (Menu), ⧉ (View), D-pad as `D-pad ↑`. They come from `pad.js` `GLYPH`.
- A menu's hint bar sits at the bottom of its panel, in `--dim` at 0.85em: `Ⓐ buy · Ⓑ close · LB / RB page`
  (keyboard: `Enter buy · Esc close · Q / E page · arrows move`).
  The button map itself belongs to `design/controls.md` (the input lane); a hint bar only repeats it.

## Menu behaviour

- **Ⓐ** confirms, **Ⓑ** backs out (closes a modal, folds a panel), **LB/RB** page tabs (keyboard **Q/E**),
  D-pad / left stick move focus spatially (`pad.js` `navPick`). Keyboard: Enter confirms, Esc backs out, Tab / mouse
  move focus; in the shop the arrow keys move focus too (`shopview.js` `handleKey`, reusable for a new modal).
- A sub-menu opens as a **modal over the card** (like the shop over the day-end report): it takes all input until Ⓑ,
  and Ⓑ hands focus back to the button that opened it.
- No wall of ticks: a done thing collapses (the shop's *Owned* tab, a count), it does not stay in the list with a green ✓.
- A card that can outgrow the screen is paged (the shop, `shoprules.js`) or fitted: `fitcard.js` steps its text
  down (`--fit`, to 0.6) when its content changes, as the day-end report does. Never `overflow: auto`.

## HUD

- Top-left: cash, then one value line. Top-right: the clock, the crew code and roster. Centre: crosshair, the prompt,
  one centre text. Bottom: stamina / air bars (only while they matter).
- In-world indicators (a cart's gas and wear, a machine's smoke) live in the world, not on the HUD.
- Every HUD write goes through a "write on change" helper (`hudset.js`): text, class and bar widths (bars quantized to
  1%). A rotating arrow quantizes its angle.
