# Feedback wave 2, lane `ui`: the menus and the HUD

The owner asked for a UI designer on the menus and the HUD. The style guide this lane wrote first (so the input lane's
Controls screen could follow it) is `design/ui-style.md`.

## Item 1: the end-of-day report and the shop

> "we need to redesign the end of day menu, when you click open shop, it should be a new window over top of the thing
> so you can actually do stuff with the controller without scrolling. everything should fit on the screen at all
> times, no scrolling. maybe we can use right and left bump to page through different item types in the shop. We also
> see a ton of random shit with green checks after we buy them, this is too much to enjoy, so lets make that better."

Before (`design/shots/fb2-ui-before-*.jpg`): the overnight shop unfolded inside the report's scrolling column. At
1280×720 that column was 1,531 px of content in a 435 px box (3.5 screens of scrolling); at 1080p, 2,264 in 673. Maxed
rows stayed in the list with a green ✓, so a late crew scrolled past a wall of ticks to find anything to buy.

What I built:
- **One shop modal** (`#store`, `web/js/shopview.js`) opens over whatever is up: the report, the lobby, or the range
  mid-shift (the old in-shift store is the same modal now). A flat scrim, a fixed-size panel inside the TV safe area
  (5% off every edge).
- **Tabs, paged with LB / RB** (keyboard Q / E; tabs are also clickable): Crew, Machines, Carts, Range, Owned. A tab
  only shows when it has rows. Each tab's badge is how many things you can buy there now, or ✦ when one is a goal on
  the card. A tab with more rows than fit is cut into pages ("Page 1 of 2"); LB / RB step through every page of every
  tab, wrapping.
- **Never scrolls.** `shoprules.js` `shopGrid` reads the root font size once when the shop opens (and on resize) and
  works out how many tiles fit: 3 × 3 at 720p and 1080p, 2 × 2 at the 150% text size. Rows are `minmax(0, 1fr)` and a
  tile's description is clamped to two lines, so the grid fits by construction.
- **Tiles**: the whole tile is the button. Name, price (orange when you can pay, dim when you can't), the next tier and
  its level ("2/4"), and the description. A locked row shows 🔒 and "Unlocks: Tiered Entertainment Range". Rows you
  can buy come first in each tab, then the ones you can't afford, then the locked ones.
- **Bought items collapse**: a maxed row leaves its tab for the **Owned** tab, a compact list (name, what you have,
  "max" or "2/4"), no ticks. Part-bought rows show in both: their tab (to buy the next tier) and Owned.
- **Pad**: D-pad / left stick move focus over the grid, Ⓐ buys, Ⓑ closes and hands focus back to the Shop button it
  came from. The shop opens on the first page with a ✦ goal you can afford, else the first with anything you can afford,
  and focuses that tile; with nothing affordable it focuses Back. A tile you can't afford or that is locked is still
  focusable (so you can read it) but is `aria-disabled` and Ⓐ does nothing on it. After a buy, focus stays on that tile,
  or moves to the next one along if it left (`menufocus.js`).
- **The report itself never scrolls either.** It is a flat card inside the safe area, the HUD is hidden behind it (its
  numbers sat over the report; the report shows the bank), the stats are the left column and the ledger, goal card and
  recap panel the right. `web/js/fitcard.js` measures the columns only when their content (or the card's visibility)
  changes and steps the text down (`--fit`, 1 → 0.6) until it fits. Day 6 at the Club fits at 100% text at 720p; at
  150% text it shrinks to fit.
- Purchases are unchanged: every tile sends the same `{ t: 'buy', id }` the old Buy buttons sent, crew-wide.

Judgement calls:
- **The in-shift store became the same modal.** One shop to learn. D-pad ↑ still opens and closes it mid-shift; over
  the report or the lobby D-pad ↑ at the top row does nothing (closing a menu by walking off its top edge only made
  sense where D-pad ↑ opened it).
- **Tabs by kind, not by price.** Crew (gear, shoes, hats, help, dive gear, the pressure washer), Machines (washer,
  filler, kitchen, returns, pond, gutters, service plan), Carts (cart, ATV / duck, electric, drones, tether), Range
  (bays, ads, amenities, spruce, landmarks, cabin, the Owner's projects, the poach). A row the table doesn't know goes
  to Range, so a new row is never lost.
- **Owned keeps part-bought rows too.** "What do we have?" is a real question at the Club; maxed rows only show there.
- **Capped at 3 × 3** even on a big screen: nine things at once is plenty to read from the couch.
- **The report's "Anyone on the crew can buy…" line is gone**; the crew-code line stays. One footer line.
- **Back button** in the shop's corner, for mouse players and as the safe focus when nothing is affordable.

Checked in headless Edge with a fake Xbox pad (`navigator.getGamepads` stubbed, real `pollPad` path, no mouse):
lobby → D-pad → Shop → Ⓐ opens → RB through every page → Ⓐ buys → Ⓑ closes back to Shop; shift → D-pad ↑ opens → Ⓑ;
report → D-pad → Shop → Ⓐ → RB through every page → LB → Ⓑ back to the report. On every page: no element in the modal
has `scrollHeight > clientHeight`, no tile or Owned line is clipped, the panel is inside the 5% safe area, and the
report's columns have `scrollHeight <= clientHeight`. Run at 1280×720 and 1920×1080, at 100% and 150% text, on the
club2 preset and on endless (the most rows: Range runs to two pages). All pass. Keyboard only (CDP key events, no
mouse): Tab opens, E / Q page, the arrows move focus, Enter buys (focus moves to the next tile when the bought row
maxes out), Esc closes back to the Shop button without opening the pause menu.

Shots: `fb2-ui-before-report-{720,1080}.jpg`, `fb2-ui-before-shop-{720,1080}.jpg`, `fb2-ui-after-report-{720,1080}.jpg`,
`fb2-ui-after-report-shop-{720,1080}.jpg`, `fb2-ui-after-lobby-shop-{720,1080}.jpg`, `fb2-ui-after-store-{720,1080}.jpg`,
`fb2-ui-after-owned-720.jpg`.

Tests: `test/shoprules.test.mjs` (every SHOP row has a tab, row states, the grid fits the safe area at 720p / 1080p /
4K at every text size, sheets and the Owned tab, badges, the start page, paging, keeping your page after a buy) and
`test/menu.test.mjs` (the shop's primary skips a tile you can't afford, else Back).

## Item 2: the HUD pass

> "add a ui designer to this to help us with the menus and the hud" (and the wave's top rule: performance on the Xbox)

What I found: `hud()` runs every frame and wrote `textContent` on the cash, the value line, the pocket, the clock and the
prompt, toggled classes and set the stamina / air bar widths every frame, whether or not anything changed. Every
snapshot (10 Hz) rebuilt the roster's and the lobby roster's `innerHTML`, and the shop's HTML was rendered into three
places (the lobby, the report and the store, hidden or not) whenever the cash changed. The swing arc wrote its style
and cleared its canvas every frame while idle. The to-do arrow rotated with a CSS transition every frame. A CSS
`filter` sat on the full-screen WebGL canvas while diving.

What I built:
- `web/js/hudset.js`: write-on-change helpers (`text`, `cls`, `style`, `bar` quantized to 1%, `turn` quantized to 5°,
  `html` keyed). Every per-frame HUD write in `hud()`, the roster, the lobby and the to-do arrow goes through it.
- The shop renders only while it is open.
- The swing arc writes its opacity only on change and clears an idle canvas once.
- The underwater look: the canvas `filter` is replaced by a flat tint on the HUD layer (the fog and the dive light do
  the real work).
- Readability: the HUD corners moved in from 16 px to `max(16px, 3vw / 3vh)` for TV overscan; the store hint went from
  0.75em to 0.85em; the to-do arrow lost its per-frame transition; the memo's big blurred shadow is a small hard one.
- Uncluttered: the HUD hides behind the report; the "Tab store · Shift sprint" crib now only shows on the Muni's first
  three days (the shop nudge still names the button when there is something to buy).
- Not built, as the brief said: a gas / repair gauge (the carts lane put it on the carts, in the world).

Perf, headless Edge, CPU throttled ×6 (`Emulation.setCPUThrottlingRate {rate: 6}`), Club day 2 shift, standing, 12 s,
two runs each, against origin/main at the time (`cde9ed0`):

| | frame avg | p95 | style recalcs / s | layouts / s | recalc ms / s | layout ms / s | DOM nodes |
|---|---|---|---|---|---|---|---|
| before | 86.2 / 80.5 ms | 153 / 127 ms | 12.8 / 13.5 | 12.5 / 13.0 | 5.7 / 4.6 | 22.3 / 24.4 | 6,487 / 6,799 |
| after | 80.6 / 75.8 ms | 126 / 117 ms | 5.2 / 6.3 | 2.6 / 3.5 | 1.9 / 1.8 | 4.4 / 6.9 | 522 / 548 |

Layouts drop about 4×, layout time about 4×, and the page has a twelfth of the DOM nodes (the three hidden copies of
the shop were most of it). The frame average in headless is dominated by software WebGL, so it moves less; on the Xbox,
where layout and style are the slow part, the saving is the layout and recalc columns.

## Item 3: the style guide

`design/ui-style.md` (pushed first, `600abaa`): type sizes, colours (`--good`, `--gold` and the safe-area variables are
now in `:root`), the focus ring, spacing and the safe area, pad hints, menu behaviour, the HUD rules. The input lane's
`design/controls.md` agrees: LB / RB page tabs, Q / E on the keyboard.

## The input lane's Controls screen

Checked against the guide in headless Edge: it fits at 1280×720 and 1920×1080 (no element scrolls), pages with LB / RB
and Q / E, has the pause card's flat scrim, and uses the same key-cap pad hints. Nothing to change.

## Notes for other lanes
- New HUD text: write it through `H` (`hudset.js`) in `main.js`, never `el.textContent = …` in a per-frame path.
- A new card that could outgrow the screen: page it (shop) or give it a `createFit` (report).
- A new shop row: add its id to `TAB_OF` in `shoprules.js` (unknown ids land in Range; a test checks every SHOP row).

## Commits
- `600abaa` UI style guide.
- `204776f` the shop modal, the report fit, the HUD pass.
- `5017f5f` the keyboard check; (this commit) the Controls screen check and the commit list.
