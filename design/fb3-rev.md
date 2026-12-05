# Wave 3: rev lane (code review of the last two waves)

Scope: `git diff 1a8f351^..origin/main -- web/js server scripts/bots`, reviewed for real bugs.

## 1. The free-identifier check (scripts/freeidents.mjs, test/freeidents.test.mjs)

Why: bootSh (washables.js), plugging (main.js) and INSPECTOR_LABEL (county.mjs) each shipped as a ReferenceError that
`node --test` could not see, because nothing imports the browser views.

What: a zero-dependency checker. It borrows the acorn parser Node bundles (`node --expose-internals`), builds every
module's scopes, and reports (a) any identifier reference no scope declares that is not a known global, (b) any relative
import or `export { } from` of a name the target does not export, or of a missing file. It scans web/js, server and
scripts/bots. Browser modules also flag Node-only globals (`process`, `Buffer`). Names the debug hooks publish with
`window.x =` count as globals.

Judgement calls:
- acorn via `--expose-internals` instead of a hand tokenizer: a real parser has no false positives from regexes in
  strings, templates or comments. Node has bundled it at that path since v12 and the Dockerfile's node:22 still does.
- The test runs the checker in a child process (the flag cannot be set from inside a test file).

Proof it is reliable: on main it reports nothing after triage; on e69ed89^ it reports exactly `washables.js:93 bootSh`;
on 9d1f31c it reports `main.js:2322 plugging`; on 49789e0^ it reports `county.mjs:286 INSPECTOR_LABEL`; deleting
`export` from DIVE_ROW in dive.js reports `sim.js:7 NOT EXPORTED DIVE_ROW`.

Triage of its first run on main: two true hits, both `createServer` in scripts/bots/pt10a-drive.mjs and pt11a-drive.mjs
(round 10): a `freePort` helper that called an unimported `createServer`. It was never called, so it was dead code;
deleted. Two false positives fixed in the checker (`export { X } from` is not a read; `window.rr =` publishes `rr`).

## 2. Two statements 30eed48 (the washer lane) pushed into trailing comments in server/crew.mjs

- `this.moweMemo = this.moweSt.memo ?? null; delete this.moweSt.memo;` ended up after the new pack line's `//`. Effect:
  the MOW-E win memo ("MOW-E says thanks. Whistle at his post.") was never restored on load, so a crew that won, then
  reloaded (server restart, rejoin from the save) never saw it; and `memo` stayed inside moweSt, so every later save
  carried it forever.
- `this.stats.runOver++;` after MOW-E's knockDown went into the comment: the report's "Run over N" stopped counting
  MOW-E's charges and lasers (carts and Gary still counted).

Fix: both restored as code. Tests: test/rev3.test.mjs #1 and #2 (red before, green after).
Lint: the existing test/nocodeincomments only caught a comment that ENDS in a call. Added STMT_IN_COMMENT (an `x++;`,
a `delete x;` or a `this.x = ...;` inside a `//` comment), run over every web/js and server file: zero hits on main
after the fix, red on both original lines.
- test/seam.test.mjs: the Club goldens were re-recorded for one cause, the runOver count (taking out the `++` gives
  60acf977 / e6d9d4ed again). The presets were not regenerated. `make-presets` moves every preset, muni3 included, and
  MOW-E never plays there, so they were already stale from other lanes' work. That is left for whoever next changes
  prices or goals.

## 3. Review of the diff by area (three read-only reviewers on disjoint areas, then each finding re-checked here)

Confirmed and fixed (test/rev3.test.mjs unless noted):
- **#3 A crew promoted past the Club untamed had no backpack until a reload.** The "venue 2+ always has the pack" rule
  only ran in the constructor; promote() never set it, and no boss day comes at Tiered to grant it. Fix: promote() sets
  it silently, the same as a reload does. Judgement call: no 'pack' ALERT on promotion morning (the reveal owns the centre
  text), matching the reload path.
- **#4 A cart over a standing mattress or suit wearer counted a run-over and cart wear on every 20 Hz packet** (one knock,
  runOver 7, wear 0.28 instead of 0.04). The run-over loop only skips Rats who are down, and armour keeps them standing.
  Fix: cart and Gary count (and the cart wears) only when the hit actually put the Rat down. MOW-E is unchanged: its
  immunity window already limits it to one hit.
- **#5 Float up held as you step into the pond was dropped.** The client's eye starts at the top, so it sends
  `float on` in the same message as the step in. The server sets `diving` later, in the pond tick, so `afloat` stayed
  false and never got re-sent. Result: "Catching your breath" on screen while the air drained. Fix: the server keeps the
  request (`p.floatOn`) and applies it when you go under. The client now sends `float off` when it leaves the water, so
  the request never goes stale.
- **#6 Pad RT with the knife out did two things at once.** RT picked a ball up (or fed a chute, pumped gas, cranked or
  swung at a bay) and also swung the knife. Only the wand pickup returned 'pick', so the separate RT-edge knife fired
  after every other Use and could flatten a mate in front. design/controls.md says the knife swings only with nothing in
  reach. Fix: the pad goes through pressAct's guarded swing, the same as the keyboard; the RT-edge call is gone. The
  test is source-level and pins a single call site, after every other Use.
- **The chest (and treasure) prompt showed while floating, but the press did nothing.** pressAct skipped every grab
  while afloat, though the server allows both and the dive doc's shot shows the chest opened while floating. Fix: when
  afloat, a press opens the chest or takes the treasure; loose balls still wait (the server refuses them while afloat).
  Traced, not unit-tested (main.js).
- **During the MOW-E fight the prompt said "Ⓨ: washer out" while you were driving or diving,** where Y does nothing; it
  also hid the cart's drive line. Fix: that line is skipped in a cart or in the water. Traced.
- **The gas can overlay closed the frame after it opened when no cart was parked at the pump.** The per-frame close
  check used `!garageCart()` (a cart within 5.5 m of the pump), but the can is offered exactly when a cart has run dry
  out in the field. A one-cart crew could never fill a can (the "never a softlock" promise in garagerules.js). Fix: the
  overlay remembers it is on the can (`garageCan`) and closes only when you leave the pump. Traced; the server's
  canInput needs no cart near.

Confirmed, NOT fixed (needs a design call or another lane's area):
- **Mates never show the knife.** main.js setMateGear shows it only at gear 0, but the pack exists only from the Club,
  where gear is at least 2 (the bucket floor). So a mate's knife swing animates a hidden mesh. The people rig has one
  carry slot (bucket or knife), so showing it is a visual call for the vis/people owner.
- **The MOW-E gunk splat sound never plays for a solo crew on the base nozzle** (one flush removes 0.0083 per snapshot,
  under the 0.019 threshold). Audio polish, low value.
