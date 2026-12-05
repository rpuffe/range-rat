# Wave 3: run lane (runtime bugs, through real input)

Asked: a sweep of every preset under the Xbox profile (CPU 6x, Low and High) through real key and mouse input, night to
morning included; the preset bots re-run; real-flow checks of the upgrade beacon, the gas can, dents and the garage, a
2-4 seat crew, TURBO's view; 5-minute leak runs on `endless` and `cart-club`. Mid-wave the coordinator added the rev
lane's six fixes (9736507..6fb6cec), which had never been booted in a browser.

## Tools (all CDP over a headless Edge; nothing in the page is called that a player could not reach)

- `scripts/cdpkit.mjs`: the shared kit. A server (`RR_DEV=1`, any `SHIFT_SECS`), a browser, a page per seat on a dev
  crew (`/api/dev/crew`, extra seats over `/api/crew/:code/join`), the Xbox UA and CPU throttle, the graphics tier.
  Input is `Input.dispatchKeyEvent` / `dispatchMouseEvent` (a click lands on the first spot where the canvas is under
  the pointer, as a locked pointer would). An instrument script records page errors, console errors,
  `[frame] kept running after` lines, WebGL context losses and the server events the page hears (knife, knock, crash,
  buy, fueled, canned, poured, fixed, join, leave). `reportNext` plays the report the way a keyboard player does.
- `scripts/sweep.mjs`: every preset x tier. Steps: walk, sprint, jump, hand item, spray, shop (Tab, Q/E pages, Esc),
  Controls (H, pages, Esc), the cart (F, W, F) when one is owned, then the shift runs out and the night turns into the
  morning, 8 s of which are watched. Bad = an error, a context loss, a failed step, a centre overlap (`__centre`),
  DOM growth over 300 nodes, or server stderr.
- `scripts/flows.mjs`: the real flows: `reveal-mid`, `reveal-night`, `gas`, `dent`, `turbo`, `crew` (3 seats), and
  for the rev lane `padknife` (a fake standard-mapping pad in place of `navigator.getGamepads`), `boss`, `float`,
  `promote`.

## Bugs found and fixed

1. **A crash never dented a cart** (baa26cb). The driver's client model (`sim.js stepCart`) reverts a blocked step and
   bounces, so the server's sweep never saw `blocked` and `wearCart('crash')` was dead code in real play. The server
   now also calls it a crash when a cart that was over CRASH_SPEED all but stops with a blocked cell CRASH_PROBE ahead
   of its old nose (`garagerules.bounced`). Test: a driver on the client model ramming the pond gets exactly one dent;
   braking hard in the open gets none (fails without the fix). In the browser: 3 rams, 3 crash events, wear 0.24.
2. **A dry cart's prompt said "fill up at the shed pump"** (baa26cb), which a dry cart cannot reach. It now says
   `Out of gas · F out, fill a can` (`garagerules.tankPrompt`, 8 words or fewer, tested).
3. **The keyboard could not leave the report after the shop** (7c311cc). With the shop shut, focus sat on the Shop
   button; Enter re-opened the shop and Tab toggles it, so there was no key to reach Next shift. The arrow keys now
   move focus on every card the way the D-pad does (the shop and Controls keep their own arrows).
   `bindings.js` / `design/controls.md` no longer claim Tab moves focus.
4. **A second A on the report un-signed the franchise** (3cae5e5). Sign left focus on Sign, so the next press (meant
   for Ready) toggled it back. Your own Sign now moves focus to Ready.
5. **The garage card said LIKE NEW while the server kept the cart DENTED** (5edeff6). From 0.12 wear, two slipped turns:
   the card's float sum was 0.0199 (done, shut) and the server's 3-decimal sum 0.02 (still dented). Both now use
   `garagerules.fixTurn`. Test: every wear 0.02..1 x four quality sequences, the card and the server agree on every
   turn (fails without the fix).
6. **Gary's hello over the fading "Gary's coming" toast** (fadb6a2). His bubble hid only while the centre model had an
   item up; the moment the toast left the model it came back, while the toast was still fading out on screen (club2,
   club4, club4-1p at a 90 s shift). The bubble now also waits for `centre.fading` (exposed by say.js).
7. **A pay float over Gary's hello** (fadb6a2). The floats gave way to every centre text but his bubble. They now also
   step aside while his bubble is up and he is ahead of the camera (a dot product, no allocation), and wait for a fade
   too. Test: test/run3.test.mjs (both fail without the fix). Rerun of the three presets, both tiers: 0 overlaps.

## The rev lane's fixes, in a browser (all pass)

| fix | flow | evidence |
|---|---|---|
| 1 pad RT after a Use never swings | padknife | RT at the chute: filling on, 0 knife events; RT in the open: 1 |
| 2 chest / treasure open while floating | floatgrab | Space held into the pond over the treasure: `Click  Take the Sunglasses` at the top, the click takes it |
| 3 no "washer out" in a cart or the pond | boss | on foot: `Q: washer out, then spray MOW-E`; driving: the drive line; diving: Grab / Float up |
| 4 gas can with the dry cart in the field | gas | the can screen opens, Space fills, the pour gives 0.40, the cart drives 14.5 m |
| 5 float held as you walk in | float | at the top `Catching your breath`, air 20 -> 20 over 3 s |
| 6 promotion grants the backpack | promote | untamed Club crew, Sign > Next: venue 2, `me.pack` true, Q gives the washer, no reload |

## Other flows (pass)

- reveal-mid: buy `returns` mid-shift, the beacon lights 2.6 s after Esc, out after 7 s, no overlaps.
- reveal-night: buy `cart` on the report, no beacon on the report, Next, the beacon lights 6.0 s into the morning.
- dent: rams dent (wear 0.24), park in the bay, Use opens the garage, the wrench clears it, the dent mesh's draw range
  goes 180 -> 36 (LIKE NEW).
- turbo: a timed pump is PERFECT (TURBO 9.9 s), the chase cam goes 70 -> 77 deg and back to 70.
- crew (3 seats, the suit, rerun after the rebase): B's knife lands on C as a CLANG with no fall; A's mid-shift buy shows on B's page with its
  beacon; C closes the tab and rejoins on the same seat mid-shift; the shift ends with three and the morning starts.

## Judgement calls

- A cart nosed into a wall cannot turn while W is held (steering scales with speed). That is how a car behaves, so it
  stays; the flows back off with S like a driver.
- The garage bay: a cart parked at the pump's front (z 6.5) is 5.6 m out, past CART_R 5.5, and offers nothing. The
  bay spots are at z 10; left as designed, the flow parks in the bay.
- Presets: regenerated. They differ from 9d1f31c's because 28 gameplay commits landed since (gas burn, washables,
  the fun lane); regenerating at 9d1f31c in a scratch worktree reproduced the committed files byte for byte, so the
  drift is the game, not the bots. The 4P campaign completes to endless. The 2P chain still stalls at the Tiered
  (orders 6/15) as it did at 9d1f31c (7/15); club4-2p keeps its earlier snap.

## Leaks and stress (`xbox-stress --leaks --secs 300`, CPU 6x, Xbox UA, Auto tier)

| scenario | p50 | p95 | p99 | worst | heap | geo | tex | errors |
|---|---|---|---|---|---|---|---|---|
| endless | 49.1 | 79.7 | 99.3 | 179 | 19.8 -> 21.9 MB (0.42/min) | 545 -> 648 | 135 -> 135 | 0 |
| cart-club | 40.0 | 77.7 | 98.4 | 219 | 18.0 -> 20.1 MB (0.43/min) | 444 -> 574 | 121 -> 125 | 0 |

The geometry growth is bounded, not a leak: the people part cache (`people.js`, LRU capped at 256), the cart's mud
splotches (first drawn when the mud builds up, counted by three.js on first render) and a lazy GLTF.

## Sweep

Two passes, 16 presets x Low / High, Xbox UA, CPU 6x, a 90 s shift (Low and High ran side by side, so the frame
times are a little worse than a lone run). Across every run: 0 page errors, 0 console errors, 0 `[frame] kept running`
lines, 0 WebGL context losses, 0 server stderr lines.

First pass, 17 runs bad, triaged:
- centre overlaps (club2 Low, club4 x2, club4-1p x2): real, fixed (bugs 6 and 7). Rerun: 0 overlaps on all six.
- F did not board (county1, orbital1, stadiumPromo, both tiers): the sweep. From the County on the autopilot carts lap on
  their own, faster than a walk; the cart step now runs after the cart (sprint pace) and presses F in reach. Rerun: boards.
- the Last Bucket night (lastbucket, lastbucket-4p): the finale stops the clock ("Corporate has paused the sun") until the
  crew brings Ball No. 1 home, by design. The night step now skips it and says why.
- DOM growth +302..+317 (county1, orbital1, stadium1): first builds, not a leak. On one stadium1 page, the shop opened 4
  times reads 542, 542, 546, 546 nodes; Controls 4 times 716 each; three nights 810, 844, 837. The limit is now 400.

Second pass of the bad ones (and the cart and Last Bucket reruns): 0 bad.

| preset | Low p50 / p95 ms | High p50 / p95 ms | DOM growth (Low) |
|---|---|---|---|
| club1 | 39 / 65.5 | 50.1 / 88.1 | +221 |
| club2 | 47.4 / 68.6 | 66.9 / 106 | +221 |
| club4 | 48 / 77.2 | 60.6 / 115.7 | +222 |
| club4-1p | 48 / 77.5 | 67.2 / 125.2 | +225 |
| club4-2p | 48.2 / 77.8 | 66.8 / 119.1 | +221 |
| county1 | 49.5 / 78.2 | 77.9 / 114.8 | +310 |
| endless | 66.6 / 97.4 | 88.3 / 145.5 | +182 |
| lastbucket | 57.4 / 79.9 | 69.7 / 196.8 | +203 |
| lastbucket-4p | 65.4 / 90.3 | 77.5 / 119.6 | +203 |
| muni3 | 38.3 / 50.3 | 39.6 / 67.7 | +186 |
| muni4 | 38.5 / 68.3 | 58.4 / 96.1 | +203 |
| orbital1 | 58.3 / 86.5 | 88 / 128.1 | +312 |
| stadium1 | 66.3 / 96.5 | 78.8 / 127.5 | +308 |
| stadiumPromo | 66.9 / 97.5 | 89.2 / 127.8 | +232 |
| tiered1 | 56.9 / 85.2 | 77.6 / 118 | +220 |
| tiered1-1p | 57 / 88.4 | 75.8 / 123.6 | +220 |


## Not checked

- The Last Bucket finale itself (carry Ball No. 1 home, the huddle, the end card): it needs a crew holding A together;
  the sweep only plays the shift around it.
- A chest (not the treasure) while floating: the same pressAct line as the treasure, checked through the treasure.
- The headful smoke run (scripts/smoke.mjs): not run; every check here is headless.

## Tests and commits

`node --test test/` before every push (last: all pass). New tests: test/garage.test.mjs (the crash on the client
model; the dry prompt; the card and the server agree on LIKE NEW), test/run3.test.mjs (the bubble and the floats wait
for the fade; the floats give way to Gary's bubble). Each fails without its fix.

ea29d5d tools (sweep, flows, cdpkit) · baa26cb crash dents, dry prompt · 7c311cc menu arrows · 3cae5e5 Sign focus ·
5edeff6 garage LIKE NEW · 191c3bb flows for the rev fixes · fadb6a2 centre overlaps · then the sweep fixes, the
presets and this log.
