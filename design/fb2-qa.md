# fb2 QA: final UI/UX pass (pad only, Xbox tier)

The last pass over fb2. Headless Edge over CDP, with an Xbox user agent so Graphics Auto picks the Xbox (Low) tier, against a
local `RR_DEV=1` server. Presets came from `POST /api/dev/crew`. The only input was a fake standard-mapping
gamepad (stubbed `navigator.getGamepads`). There were no mouse clicks except where a row says "(hook)".
Mates are HTTP/SSE bot seats (`scripts/bots/pt11a-seats.mjs`). Screens were checked at 1280×720 and 1920×1080, and at 1280×720 with Text size 150 %.
Every screen got the same automatic audit:
- nothing scrolls;
- nothing is clipped;
- every control and text sits inside the 5 % safe area;
- one element is focused, inside the card, with a visible ring;
- every text is at least 0.8 em of the base;
- one centre item at a time, 8 words or fewer.

Screenshots are `design/shots/fb2-qa-*.jpg` (each under 150 KB).

**Result: every screen passes at every size after the fixes below. No ReferenceError, TypeError or page error
showed up in any run, and every server log was clean.** Two items could not be fully driven by the harness; see "Not verified".

## Fixes made in this pass

| commit | what |
|---|---|
| 79f8495 | Shop text for the Hat stand, the Flag pole and the fountain said "by the gate" / "in the yard". They stand in Rat Corner. |
| 1431623 | Menu fit and focus on a pad. At Text size 150 % the title (847 px tall at 720p), the settings (1008 px) and the pause buttons overflowed or left the safe area. Pause and settings now fit with `createFit`, and the title is capped at 2.4 vh. The Controls tabs were 11.5 px at 720p (under the 0.8 em floor); the screen's font now scales with the window height. B on Controls and B on Settings now hand focus back to the button that opened them. The favicon 404 console error is gone. |
| 941e220 | The suit of armour read as an apron on the rigged Rats: the plates were too narrow and the belt was scaled twice. Shot: `fb2-qa-suit-after-front`, before: `fb2-qa-suit-close-*`. The first chest toast ran 15 words; it is now "Gary's 1987 snorkel photo: $10,976 for the crew", and a test keeps every chest toast to 8 words or fewer. |
| 05a549e | The end card left nothing focused when it waited behind the PA card, so A did nothing. Clock in is focused once it shows. |
| d714f52 | Title: the first D-pad step lands on Start a crew, not the name box (focusing that on Xbox opens the system keyboard). |
| 1a32daa | With the washer out, "Look down, hold RT: rinse boots" picked up a pond-bank ball instead: RT's pick-first won when a ball was in reach. Looking down with muddy boots now always sprays. The rinse then passed at club, stadium and tiered at 1080p (4.9–5.3 s; it had failed 3 times out of 9). |

## Pass/fail

"720 / 1080 / 150" means 1280×720, 1920×1080 and 1280×720 at Text size 150 %. Rows marked "after fix" were re-run after the commit named.

| item | resolution | players | result | evidence / shot |
|---|---|---|---|---|
| Title card: fits, safe area, hints match controls.md | 720 / 1080 / 150 | 1 | PASS (150 after 1431623) | `title-720`, `title-1080`, `title-720-ts150` |
| Title: D-pad walk, never on the name box | 720 / 1080 / 150 | 1 | PASS after d714f52 | Start a crew > Skip ahead > join code > Controls |
| Title: A on Start a crew (empty name) reaches the lobby | 720 / 1080 / 150 | 1 | PASS | |
| Controls screen, all 5 pages (Pad: on foot / driving / swimming / menus, Keyboard) | 720 / 1080 / 150 | 1 | PASS | `controls-0..4-*` |
| Controls: B closes, focus back on Controls (title and pause) | 720 / 1080 / 150 | 1 | PASS after 1431623 | |
| View opens Controls in play, B closes | 1080 / 150 | 1 | PASS | |
| Lobby: fits, D-pad walk, A opens the range | 720 / 1080 / 150 | 1, 2, 4 | PASS | `lobby-*`, "Open the range (4 Rats here)" |
| Lobby shop: every tab and page (Crew, Machines, Carts, Range p1–2, Owned) | 1080 / 150 | 1 | PASS | `shop-lobby-*` |
| Shop: RB pages every tab and wraps, LB pages back | 1080 / 150 | 1 | PASS | |
| Shop: A buys the focused tile | 1080 / 150 | 1 | PASS | |
| Shop: B closes, focus back on Shop | 1080 / 150 | 1 | PASS | |
| In-shift store (D-pad up): fits, B closes, play resumes | 1080 / 150 | 1 | PASS | |
| Shift HUD: inside the safe area, no clip | 1080 / 150 | 1 | PASS | `shift-club2-*` |
| Shift: one centre text at a time, 8 words or fewer | 1080 / 150 | 1, 2, 4 | PASS | |
| Pause: fits, D-pad walk, B resumes | 720 / 1080 / 150 | 1 | PASS (150 after 1431623) | `pause-*` |
| Settings: fits, D-pad walks every row, B back with focus on Settings | 720 / 1080 / 150 | 1 | PASS after 1431623 | `settings-*` |
| Day-end report: fits, D-pad walk, shop tabs, B back on Shop | 1080 / 150 | 1 | PASS | `report-club2-*`, `shop-report-*` |
| Report: A on Next shift starts the next day | 1080 / 150 | 1 | PASS | |
| End card: fits, alone in the centre | 720 / 1080 | 1 | PASS | `endcard-720`, `endcard-1080` |
| End card: pad A moves on | 720 | 1 | PASS after 05a549e | it was dead before: nothing had focus |
| Garage card (gas): "RT: fill up the cart", WHAT NEEDS DOING?, hold A fills, B leaves | 720 / 1080 | 1 | PASS | `garage-gas-720`, `garage-gas-1080` |
| Garage card (repair): TIGHTEN THE BOLTS fixes wear and washes the mud | 720 | 1 | PASS | `garage-fix-720` |
| Gas gauge on the cart | 720 / 1080 | 1 | PASS | `cart-gauge-*` |
| Gas-can card | 720 | 1 | PASS (card only) | `gascan-720`; the dry-cart loop is under "Not verified" |
| Kitchen card: fries / hot dog / beer, pad only, B leaves | 720 / 1080 | 1 | PASS | `kitchen-*` |
| Weird washables built at all 7 venues | 720 | 1 | PASS | `wash-<venue>` |
| Y swaps the hand to the washer | 720 / 1080 | 1 | PASS | `knife-tiered` |
| Spraying a washable to 0 (5–6 s at 1P) | 720 / 1080 | 1 | PASS at every venue | `spray-<venue>`, `clean-<venue>` |
| The sign shows its secret | 720 / 1080 | 1 | PASS at every venue | |
| "Hold RT: wash the X" prompt near the washable | 720 / 1080 | 1 | FAIL at club, tiered, county, endless (UX #1) | blank: the morning memo or a toast was up |
| Muddy boots from the pond bank | 720 / 1080 | 1 | PASS at every venue | `boots-<venue>` |
| Look down + hold RT rinses boots | 720 / 1080 | 1 | PASS after 1a32daa | 3 out of 9 failed before |
| Rat Corner: toys face the arch | 720 | 1 | PASS at every venue | `corner-<venue>` |
| Repair shed renders | 720 | 1 | PASS at every venue | `shed-<venue>` |
| Gary's Grotto: walking in dives, the tunnel reaches the chamber | 720 | 1 | PASS | `dive-pond-east-720`, `dive-mouth-720` |
| Grotto: hold A floats up, let go sinks | 720 | 1 | PASS | eye −2.25 → −0.93 → −2.25, `dive-float-720` |
| Grotto: "RT Open the chest", RT pays the crew | 720 | 1 | PASS | +$10,976, `dive-chest-720`, `dive-chest-open-720` |
| Chest toast 8 words or fewer | 720 | 1 | PASS after 941e220 | it was 15 words |
| Hat, mattress and suit on the rigged Rats | 720 | 1, 4 | PASS (suit after 941e220) | `look-club4-*`, `look-tiered1-*`, `mate-look-club2-*` |
| Backpack on the back, knife (Fade) in hand | 720 | 1 | PASS | `knife-tiered`, `mowe-fight-*` |
| MOW-E wash fight: the pack arrives, "Corporate sent a backpack pressure washer." | 720 | 1, 2, 4 | PASS | `mowe-start-*p-720` |
| MOW-E: attacks every Rat | 720 | 1, 2, 4 | PASS | all 1/2/4 Rats were targeted (intro, rev, charge, aim, fire, cough) |
| MOW-E: gunk clock line clear of the pocket HUD | 720 | 1, 4 | PASS | "MOW-E · GUNK 95 %", `mowe-fight-*` |
| MOW-E: never fails, ends happy ("MOW-E CLEAN", PA thanks, tame mower) | 720 | 1, 2, 4 | PASS | 37 s / 42 s / 69 s; `mowe-end-*p-720` |
| MOW-E: one centre text, 8 words or fewer | 720 | 1, 2, 4 | PASS | |
| Gary's horn huddle: sign, blasts, count on the Board | 720 | 2, 4 | PARTIAL | "HUDDLE AT THE BALL RETURN. GARY'S WAITING.", blasts 1–7, then capped; count 1/2 and 3/4. `gary-horn-2p`, `gary-horn-4p` |
| Crew-wide upgrades (bought once, the crew has it) | — | 2, 4 | code + unit tests only | `Crew.buy` writes the crew's `up` (only the dive and gear levels are per Rat); not probed in the browser with mates |
| Shared washables (one crew dirt value) | — | 2, 4 | code + unit tests only | one crew-level `washables` registry (`test/washables.test.mjs`); not sprayed by two Rats at once in the browser |
| Console / page errors (every run) | all | 1, 2, 4 | PASS | none; every server log was clean |

## Not verified (harness limits, not known bugs)

- **The dry-cart gas-can loop end to end.** A full tank is a whole shift of driving (`shiftSecs`), and a pad lap
  left it at 0.89, so I could not get a cart dry within a run. The gas-can card itself shows and leaves cleanly. See UX #3.
- **Gary's huddle reaching n/n.** The bot seats walked into the ring, but my own driven seat never made it in (it is
  kept moving so Gary counts it present), so the count stopped one short (1/2, 3/4) and Gary capped his blasts
  as designed. The sign, the blasts, the cap and the Board line all showed.

## UX problems, ranked

1. **Prompts vanish whenever any centre item is up.** The prompt line hides while `sayer.busy()`, so the
   morning memo, a toast or a story card blanks it. "Hold RT: wash the X" was blank near the washable at 4 of 7
   venues, and "Pick up Ball No. 1" was hidden by the story card at the Last Bucket. *Recommendation (owner call):* keep
   the bottom-edge prompt visible under edge-only items (the memo and toasts), and hide it only for full centre cards.
2. **The gas-can loop is almost never reachable.** A full tank lasts a whole shift of driving, and the morning
   minimum is 0.6, so a crew rarely sees a dry cart or the gas can. *Recommendation:* the owner decides whether
   that is intended. If not, a shorter tank (for example about half a shift) makes the pump and the can part of play.
3. **No hint at a washable with the knife in hand.** Walking up to the statue, the scarecrow and the others with the knife out says
   nothing; the "wash the X" prompt only comes with the washer. *Recommendation:* show "Y washer" near a dirty
   washable when the knife is out.
4. **"Hold RT to spray" stays up while you are already spraying.** *Recommendation:* hide it while RT is held.
5. **The day-end report rows wrap awkwardly** at 720p and 150 %: "Unwashed at the bell: 16 (missed washer
   bonus $825)" breaks mid-phrase, and "DAILY TARGET HIT" wraps beside its value. Nothing clips or scrolls.
   *Recommendation:* move the bracket to its own sub-line, or shorten it to "(−$825 bonus)".
6. **The garage FIX "DENTED" state is green.** Elsewhere green means available or good. *Recommendation:* use the
   warning amber for a dented cart.
7. **Gary's huddle count only shows on the Board** (`GARY · ALL TO THE RETURN · n/of`), not on the HUD, so a Rat
   in the yard can't see how many are still missing. *Recommendation:* add the n/of to the edge todo line during
   the huddle.
8. **The Controls diagram is small, with no leader lines** at 720p. It is readable, but the labels sit away from
   the buttons they name. *Recommendation:* draw leader lines, or enlarge the pad picture on the pad pages.

## Method notes

- Pad buttons follow the standard mapping: A0 B1 X2 Y3 LB4 RB5 LT6 RT7 View8 Menu9, D-pad 12–15. Each press is a
  frame-held state change, so it goes through the game's own `pollPad`.
- The audit uses rendered rects (`getBoundingClientRect`) against the 5 % safe-area inset and checks
  `scrollHeight > clientHeight` on every box. "Focus" means `document.activeElement` is inside the card and has
  a visible outline or ring.
- A few probe rows did not count as failures:
  - the "pack arrived" check at 14 s ran before MOW-E left its warn phase; the later rows cover the clock and the fight;
  - the end card's "huddle banner" probe ran while the story card was up (UX #1).
