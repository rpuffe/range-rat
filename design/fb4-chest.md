# fb4 chest: "Skill Check: Sleight of Paw" on Gary's chest (wave 4, chest lane)

## What the owner said

> "minigame idea!! for gary's chest, we should add a parody of the baulders gate lockpicking, where you have the whole
> party from baldurs gate, and you add the blessings and stuff, so it looks really silly, then we roll to open it, and
> you fail the first time, then you can use an inspiration, then roll again and get it."

The owner followed up four times during the lane:
- "lets use parody names please";
- make it a one-off parody party of fixed characters, not the crew's Rats;
- portraits: "our rats but with" the companions' features, in strong trope colours;
- "make sure we copy the dice roll, where we have the d20 spin and drop hard on the screen".

## The IP line I held

- I parodied the mechanic and presentation of a tabletop skill check: a d20, a DC, stacked buffs, Inspiration and a
  dramatic die. All of that is generic.
- The names are puns only. Every line is ours, 8 words or fewer, with no quotes from any game.
- The portraits are our own cartoon rats in generic archetype costume, drawn in code. They use no character's
  hairstyle, outfit, tattoo, symbol or colour scheme.
- The card is our own parchment style, and the layout is ours.

| Card | Archetype and look (trope colours) | Buff | Line |
|---|---|---|---|
| Shadowfart | Cleric: a dark hood with silver trim, a moonlike silver golf-ball pendant, a faint green cloud | Bless +1d4 | Prays to the Ball Return |
| Asterooon | Vampire rogue: pale fur, white swept hair, red eyes, fangs, a smug grin, a dark high collar | Sneak Peek +1d4 | Smirks at the lock |
| Gal-Ale | Wizard: a purple robe and pointed hat, a scruffy brown beard, a glowing range-ball orb | Enhance Paw +2 | Waves a glowing orb |
| Lay-Zeal | Fighter: a steel helm with a red plume, steel pauldrons, a red tabard, a sword | Action Surge +1 | Flexes at the chest |
| Hal-Sin-Cere | Druid: a leafy crown with little antlers, a green and brown cloak, a sprouting staff | Guidance +1d4 | Becomes a damp ferret |

Every card is 8 words or fewer (name, buff, value and line), and a test pins that. A mate's cheer card reads
"<name> cheers +1".

## What I built

- **`web/js/checkrules.js`** (new, pure, shared by the server and the client) holds:
  - the party, `partyFor` and `newCheck` (a seeded DC of 15 to 18, and the party's 1d4s rolled by the server);
  - `rollFor`, which holds the script rule;
  - `checkAct` (roll, cheer, skip), `checkTick` (the timed beats) and `checkWire` (the snapshot copy).
- **`server/crew.mjs`**:
  - `openChest` no longer pays. It starts the check, using a seeded rng of its own (`treasureSeed ^ day ^ chest count`).
  - The `{t:'check', act}` input routes to `checkInput`. A cheer must come from a diver in the cave.
  - `stepCheck` runs from `tick`. `payChest` is the old payout, unchanged, and it fires when the check is won.
  - The bell pays a check that is still rolling, so a chest is never lost.
  - Air does not drain for any diver while a check is up, so nobody drowns mid-roll.
  - The snapshot carries `pond.cave.check`, so a Rat who rejoins mid-roll picks up the beat.
- **`web/js/chestcheck.js`** (new) is the overlay. It is one canvas in the kitchen and garage overlay style, and it
  owns the screen.
  - The DC badge slams in.
  - The party lines up one parchment card at a time, each with its own rising sting.
  - The opener presses Ⓐ to roll. Other Rats in the cave press Ⓐ to cheer (+1, once each, three at most).
  - The die spins high, drops hard and slams. The slam brings a thud, a screen shake and a dust burst, then one or
    two bounces.
  - The modifiers fly in and tally against the DC.
  - On a fail the die dims and cracks, with the trombone. Then "Use Inspiration? Ⓐ Reroll".
  - On a pass you get "SUCCESS" or "NAT 20!", the fanfare and a gold flash with rays, then the pay ("SUCCESS: $X for
    the crew").
  - Ⓑ closes your own view. On a later chest, the opener's Ⓑ skips the whole show.
- **`web/js/chestart.js`** (new) holds the art:
  - the five portraits and a cheering-Rat portrait, drawn once and cached;
  - the parchment cards, drawn once each and cached;
  - the d20, a 2D render of a real icosahedron.
  - The die's buffers are allocated once. It back-face culls, so no sort or allocation is needed per frame.
  - The front face carries the server's number. The spin eases the rotation back to rest, so the face that lands is
    always the server's roll.
- **`web/js/sfx.js`** gains `sting(i)`, `diceWhoosh`, `diceSlam` and `fanfare`, all synthesised. The failed roll
  reuses `trombone`.
- **`web/js/bindings.js`** gains context `chest` ("Gary's chest") with `croll` (A / Space: roll, Inspiration, cheer) and
  `cskip` (B / Esc: skip your view). The keyboard Controls page grows a sixth column, and `design/controls.md` is
  updated to match.
- **`web/js/main.js`** has small hooks only:
  - it creates the overlay and calls `sync` and `tick` each frame;
  - while the overlay is up, it routes keys and the pad to the overlay, and `menuOpen` counts it;
  - on open it releases float, keys and the mouse lock;
  - the old payout toast is hidden while the overlay shows the pay;
  - Rats outside the cave get a feed line, "X is rolling for the chest";
  - `rr.chestCheck` is exposed in `?debug`.

## Judgement calls

1. **How scripted are later chests?**
   - **The run's first chest follows the owner's script exactly:** all five cards, a slow beat, a first roll that
     always fails (a nat 1 or a near miss), and an Inspiration reroll that is always a **nat 20**. I chose the nat 20
     over "a clear pass" because a stacked +14 makes a clear pass look like a rolled 4, which reads flat.
   - **Later chests** are three cards on a rotating line-up, with quicker beats (about 4 s against 7.3 s).
     - The first roll is honest, and seeded on the server. It passes about half the time.
     - A fail always offers Inspiration, and Inspiration always passes (a nat 20 or a clear pass), so the chest always
       opens.
     - The opener can skip straight to the pay with Ⓑ. The first chest cannot be skipped by its opener; their Ⓑ only
       closes their own view.
2. **Never a dead end.** If the opener does nothing (AFK, or disconnected), the roll and the Inspiration each go by
   themselves after 12 s. The bell pays a check still in progress.
3. **Who sees it?** The opener, plus every Rat diving in the cave. Everyone else gets one feed line. A Rat on the grass
   or in a cart is never interrupted.
4. **Air pauses for every diver while a check runs, not only those in the cave.** It is the simplest rule that
   guarantees nobody drowns mid-roll. A check lasts seconds, so there is no real exploit.
5. **Pay is unchanged** (`chestFee`, and the first chest at 2x). It is paid once, when the check is won. The server
   rolls everything, and the client never reports a number.
6. **One centre text.** The overlay owns the screen while it is up, and the old payout toast is suppressed while it
   shows the pay.
7. **The party is fixed, per the owner's follow-up.** Crew size no longer changes who lines up. Co-op comes from cheers
   (+1 each).

## Checks

- **Tests:**
  - `test/checkrules.test.mjs` (new) covers the 8-word cards, the first-chest script over 300 seeds, the cheer rules
    and opener-only rolls, later chests (shorter, rotating, an honest first roll, always opens, skip), the timeouts,
    and the wire.
  - In `test/cave.test.mjs`, the old chest test now plays the check before it checks the pay; that test encoded the
    old instant pay. Two new server tests cover the air pause, cheers from the cave, the wire, opener-only rolls,
    an opener who leaves, and the bell paying mid-check.
- **Headless Edge, two seats on the `club4` preset with `caveChests` 0:**
  - the first seat swims into the Grotto and clicks the chest, and the second seat swims in beside it;
  - the script ran DC → line-up → nat 1 with a crack and the trombone → Inspiration → nat 20 → SUCCESS with the pay;
  - air held for the whole check, then drained again;
  - no page errors on either seat and no server errors.
  - the mate's Space added "Bea cheers +1", which went into the roll.
  - A later chest (`caveChests` 3) ran three cards, an honest first roll (6 + 5 against DC 17, FAILED), then
    Inspiration and a pass.
- **Shots** in `design/shots/`:
  - first chest: `fb4-chest-dc.jpg`, `-lineup.jpg` (with portraits), `-lineup-mate.jpg` (the mate's cheer prompt),
    `-spin.jpg` (mid-spin), `-slam.jpg` (the slam and dust), `-fail.jpg` and `-inspiration.jpg` (the nat 1, crack and
    prompt), `-success.jpg` (the nat 20 burst and the pay);
  - a later chest: `fb4-chest-later-lineup.jpg` and `fb4-chest-later-inspiration.jpg`.
- **Two bugs the browser check caught, both fixed:**
  - The viewer test first used `playing()`, which is false while any menu is up. The overlay counts as a menu, so a
    mate's overlay closed and reopened every frame.
  - The input lock after opening first ran on the frame clock, so a page with no frames could never press. It now uses
    wall time.

## Perf

The other lanes were loading the machine, so every number was taken side by side with an `origin/main` worktree at
the same time. (All are p50 / p95 ms at CPU 6x, headless Edge with the Xbox user agent.)

**`xbox-stress`, 40 s per scenario. The overlay is closed in all of these, so each frame costs one `sync` call that
returns at once.**

| scenario | origin/main | fb4-chest |
|---|---|---|
| boots | 58.6 / 88.2 | 49.6 / 89.4 |
| club4p | 105.6 / 193.3 | 80.0 / 148.0 |

Both runs logged 0 errors. The differences are load noise, not a change.

**The overlay itself.** This is the Grotto, with the opener's seat at CPU 6x from the opened chest to the success.

| | p50 | p95 |
|---|---|---|
| First build: the 3D scene drawn under the overlay, and the canvas redrawn whole every frame | 97.3 | 176.0 |
| Shipped: the 3D frame skipped while the overlay owns the screen, the still part cached on its own layer, and the waits redrawn at 12 Hz | 28.5 | 59.7 |
| The same spot with the overlay closed | 70.0 | 109.7 |

So the check is cheaper than the game it covers.

- DOM writes happen only on open and close; everything in between is drawn on the canvas.
- Portraits and cards are drawn once and cached, and the die makes no allocation per frame.

## Left for the owner

- **Opening the chest is unchanged.** It is the swim Use button (RT on the pad, Click on the keyboard), as the prompt
  says. Inside the check, Ⓐ / Space rolls, as the owner described. The controls remap lane may want Ⓐ to open it too.
- **The bonus is large.** With all five buffs (up to +15), only a nat 1 can fail the first roll, so the scripted fail
  is always a nat 1. To get the "near miss" version, the DC or the buffs need to move: for example a DC of 22 to 24,
  "a hard lock". My recommendation is to keep it: the nat 1 with a crack and a trombone is the funnier beat.
