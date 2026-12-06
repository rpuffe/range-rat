# fb4-trophy: the trophy shelf in the Rat Cabin window

## What the owner approved
A **trophy shelf in the cabin window** that fills with the end-of-day awards the crew has actually won (the Rat Cabin,
`design/fb4-cabin.md`, grows with its tiers; the awards are the report lane's, `design/fb4-report.md`).

## What I built

### The won set (server)
- `web/js/trophyrules.js` (pure). A category is one of the ten leader badges (`badgerules.js`): spent, cooked, hosed,
  scrubbed, carted, picked, pings, dived, buckets, dealt. Each has a shape (cup, plaque or statue) and its own colour.
- At the bell (`crew.mjs endShift`, right after the callouts), `wonAtBell` takes every badge held as the bell rang, plus
  Big Spender whenever the callouts name a BIG SPENDER or a solo YOU BOUGHT. `addTrophies` records each new one with the
  day it was **first** won: `trophies: { badgeId: day }`.
- In the save as `trophies` (only when there is one); `cleanTrophies` drops junk, and an old save reads empty. In the
  snapshot as `trophies` (same rule).
- A trophy stands on the shelf once its day is past (`shelfOf(won, day)`): the night it is won, nothing changes; the
  next morning it is there. Oldest first, so a new one goes on the end and the old ones never move.

### The shelf (`web/js/views/trophyshelf.js`, called from `views/cabin.js`)
- From cabin tier 2 (Radio: the lit window). Two plank shelves across the window, on its bottom rail and its cross bar,
  six slots each (ten trophies fill six and four), filled from the middle out, never on the centre post.
- The trophies stand in front of the warm pane, so they read as silhouettes in their colours: a cup (base, gold stem,
  coloured bowl, gold handles), a plaque (dark board, coloured face, gold strip), a little statue (plinth, coloured body,
  gold head, an arm holding a gold ball up).
- **Merged into the cabin's own solid mesh**: no extra draw call. The cabin's rebuild key is `lookKey + shelfKey`, so
  it rebuilds only when the set on the shelf changes (or the tier, a touch, the graphics tier). Nothing per frame.
- Low drops the trims (handles, the statue's arm and ball, the plaque's strip) and uses fewer sides.
- **No spoilers:** only won categories are drawn; no plank at all until the first trophy, and the second plank only
  when the first is full.

### Discovery
- The morning after a new trophy (`trophyNews`: in the shift's first 30 s, cabin tier 2+), `views/upgrades.js` queues a
  `trophy` reveal on its existing purchase-reveal queue: the same gold beam and arrow, over the window, at the usual
  6 s into the shift. When it fires, one feed line: "A new trophy for the Rat Cabin." (or "N new trophies ..."). No
  centre text.

## Judgement calls
- **Categories are the ten badges only.** MOST UPGRADES always comes with a spender (so Big Spender is won that night);
  the ledger's awards (Employee of the Shift, Fry Laureate ...) and SHOWED UP are not categories: every night has those,
  so the shelf would fill on night one and stop meaning anything. Ten is the cap the brief asked for.
- **Won = held at the bell**, not "was someone's callout": a Rat with two badges gets one callout but both count. Big
  Spender also counts from the callouts, so a tie at the top (the badge goes to nobody) still wins it.
- **First win only.** Winning a category again changes nothing (no counts, no upgrades to gold): the shelf is a list of
  what the crew has done, and it stays static.
- **Trophies won before the window exists are kept** and appear all at once when tier 2 is bought (its own purchase
  beacon covers that); no trophy news is given while there is no window to see it in.
- **The beacon goes over the window** (just out from the front wall, the arrow above the porch roof), not the cabin's
  middle, so it points at the shelf.
- **A late joiner** (more than 30 s into the shift) gets no trophy news: it is old news by then.
- Colours: spent green, cooked ketchup red, hosed blue, scrubbed steel, carted orange, picked golf-ball white, pings
  pink, dived teal, buckets brown, dealt purple. Shapes alternate cup / statue / plaque so a full shelf reads varied.

## Tests
`test/trophy.test.mjs` (9): every badge has a trophy; the won set at the bell (badges, Big Spender from the callouts, a
ledger award is not a category); first-win day kept, on the shelf from the next morning, oldest first, news only the
morning after; the saved set cleaned and an old save empty; the feed line; the shelf layout (one slot per trophy, two
rows, inside the frame, clear of the centre post, middle out); the morning news (window needed, early in the shift
only); the server (nothing until the bell, the bell records Big Spender and Ball Picker, the save round-trips, the
next morning's shelf and news).

## Headless Edge
`muni3` with cabin tier 2, $1M, nine categories won on earlier days; SHIFT_SECS 25; the solo Rat buys two upgrades;
the bell; the beats (Esc); Next shift. Checked:
- the bell's callout was "YOU BOUGHT 2 UPGRADES · $520 today"; the won set gained `spent: 3` at the report, and the
  cabin mesh did not change during the report;
- the next morning (day 4) the cabin's solid mesh grew by one trophy (5,532 → 5,868 vertices), still 2 meshes (solid,
  glow);
- the beacon came up over the window, the feed said "A new trophy for the Rat Cabin.", and the centre was empty;
- no page or server errors.

Shots: `design/shots/fb4-trophy-high-beacon.jpg` (the morning: beacon, feed line, the shelf of ten),
`-high-window.jpg` (the window, close), `-low-window.jpg` / `-low-beacon.jpg` (Low), `-first-window.jpg` (one trophy,
tier 4 with the window box).

## Perf
Static, nothing per frame. The shelf is merged into the cabin's solid mesh: **0 extra draw calls** (the cabin stays at 2
meshes, solid and glow, at tier 2; measured in the page). Ten trophies add 336 vertices or fewer each: a full shelf of ten
is about 3.4k vertices (about 1.1k triangles) on High, fewer on Low. Per snapshot: a filter over the ten ids and one string
compare (the rebuild key). The morning check runs once a day per client.

`node scripts/xbox-stress.mjs --scenarios boots,club4p --secs 40 --up '{"cabin":4}'` (6x CPU, Xbox UA): boots p50 29.6 /
p95 185, club4p p50 80 / p95 331.7, **0 errors** in both. Other lanes' servers and browsers loaded the machine during this run, so
the frame times are noise (wave 4 cabin and report lanes saw the same 2-3x swings). The presets have won nothing, so their
shelves are empty. The honest claim is the static one above.

## Commit
- `c79bd02` the won set at the bell, the save (server, rules, tests)
- `be56200` the shelf, the morning beacon and feed line, this log and the shots

Checks: `node --test test/` 1679 pass, 0 fail after the last rebase; `make preflight` clean.

## Left open
- Nothing is left from the brief. One option for the owner: a repeat win could polish a trophy (bronze, silver, gold). I left it out, so the shelf stays a simple list of firsts that never changes.
