# fb2-knight: suits of armour, above the mattress

**Owner said:** "Can we do suits of armor as an upgrade above mattresses."

## The rule (judgement calls, all constants in `ARMOUR` in `web/js/armourrules.js`)
| Armour | A hit does |
|---|---|
| Mattress | first hit every 12 s: BOING, nothing. Inside the window: 25% of balls, 1 s get-up |
| **Suit of armour** (25 000, Tiered Range on, needs the mattress) | **first hit every `SUIT_CD` = 6 s: CLANG, nothing.** Inside the window: **`SUIT_LOSS` = 10% of balls (rounded down), `SUIT_SECS` = 0: no knockdown at all** |

- The suit *replaces* the mattress (the mattress's 12 s / 25% numbers stop applying), and the mattress look is hidden. It
  still needs the mattress (which needs the hats) so the upgrade chain reads hat, mattress, suit.
- No-fall is the stagger: the Rat keeps walking, 10% of the balls spill, no mud, no `knockdowns` stat, no venue
  `knockDown` mod hook (those count real knockdowns). Ball No. 1 stays in your hands.
- **Grace:** a cart or Gary still on top of you after a CLANG gets `BOING_GRACE` 1.5 s of quiet; after a 10% hit
  `SUIT_GRACE` 1.5 s. Without it a no-fall hit would re-trigger every tick under a cart and drain 10% each tick.
- Why 6 s / 10%: a stray ball is always free, standing in a line of fire is still a slow leak (60 balls lose 6 per
  hit, roughly one hit per 1.5 s of exposure) but never a fall. Strictly ordered: hat 50% < mattress 25% < suit 10%, and
  cd 12 s > 6 s. A hit is never meaningless: the loss is always at least 1 ball from 10 carried, and a bare Rat or
  a Rat in a hat still has it much worse. Tests pin the ordering.
- **Price 25 000 at Tiered (venue 2)**: the same shelf as the Foam cannon (20 000, venue 2), above the second cart (15 000)
  and the Club's mattress (5 000), far under Autopilot (250 000). The preset bots never buy it, so presets are unchanged
  (a tester buys it at Tiered).
- Shop text is built from the constants (`SUIT_ROW`, same data format as the other rows, so the ui lane's overlay shows it):
  "Replaces the mattress. The first hit every 6 s does nothing. CLANG. A hit inside that window drops only 10% of your
  balls and you stay on your feet."

## Look
`people.js`: `suitGeo(rig, low)` (chest and back plate, gold crest, belt, two pauldrons, two tassets, merged into one torso
mesh) and `helmetGeo(plume, low)` (steel dome, visor slit, crest ridge and a plume in the Rat's shirt colour, one head mesh;
cached per colour, so Rats share it when colours match). Same attach pattern as the mattress (classic child of torso/head,
rig attached to the Torso/Head bones, lazily). Visibility toggles only on change (`setSuit`); the suit hides the hard hat and
the mattress. Low graphics: fewer sphere segments (about 40% fewer verts). No lights, no per-frame work. Rig sizing reuses
the mattress's 1.9x and Z 0.5; **the rigged look is eyeballed from the mattress sizes, not tuned in a render.**

## Audio and floats
`SFX.clang()` (bright inharmonic square partials over a thud, louder than boing). A "CLANG!" float on a save and on a
10% hit; a toast to the Rat hit ("CLANG. Dropped N, still standing."). Events: `knock.armour` is `'clang'` (saved) or `'suit'`.

## Tests
`test/armour.test.mjs` (suit rule cases incl. grace and rounding, ordering of the armours, gating, text matches numbers,
the real `Crew.knockDown` path with a knife and a cart, mattress-alone unchanged) and `test/knight.test.mjs` (the look:
visibility swap, shared geometry, Low is cheaper). The old `armourOf` shape assertions gained `suit: false`.

## Notes for others
- Washer lane: `knockDown(victim, 'knife')` works unchanged with a suit.
- `make-presets.mjs` currently fails on origin/main too ("mid.mjs stuck at Club on seal 0/1"): not from this lane; presets untouched.
