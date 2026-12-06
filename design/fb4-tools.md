# Wave 4: tools lane (the hand slots, the Knife upgrade, your feet, three fb3-rev fixes)

## 1. Three hand slots, and the knife as its own upgrade

The owner: "The knife should be its own thing. It shouldn't be the same as the thing that we use to pick up balls ...
we need it to be basically three things ... And maybe we make the knife an upgrade, so you can buy a knife as an
upgrade, and that makes you like walk faster ... make it three separate things: pressure washer, ball collection, or
empty hand / knife."

Built (`web/js/hand.js` holds the rules; the server owns `p.hand`):
- Three slots: `gear` (ball collection: pockets, retriever tube, range bucket or push picker, the crew's gear row),
  `washer`, `hands` (empty hands, or the knife once the crew owns Knives). Collection is the default.
- Y / Q cycles them. With the backpack: collection -> washer -> hands -> collection. Before it: collection <-> hands,
  except at the wand station by the cart bay, where Y grabs the hosed wand, and Y with the wand out puts it back (to
  collection), so the wave 1 wand flow and its tips stay true.
- Only the collection slot picks balls up (the server's `pickup` refuses otherwise; the push picker stops scooping). The
  washer no longer picks a ball up on a pad's RT (the old `wandA` rule is gone: picking up is the collection slot's).
- Knife out: KNIFE.SPEED (x1.17) and the swing. Empty hands without a knife: normal speed, no pick-up. Washer: as before.
- The **Karambits** shop row (`up.knife`, crew-wide, Crew tab): Muni day 2, $60 (x crew-size scale, so $132 for four).
  "A Fade claw knife with a finger ring. Out, you run 17% faster. Everyone knows this. A swing knocks a crewmate
  flat." Every sentence is what the code does. A just-bought tip: "Karambits! Q to empty hands: run faster." (Ⓨ on a
  pad, from bindings.js).
- Showing it: first person draws the slot (the gear model, the wand, or the Fade knife on the left; nothing for empty
  hands); a crewmate's rig carries the same (the bucket / tube / wand / knife, `heldOf` in main.js), which also fixes
  "mates never see your knife"; each Y press shows a short toast through the centre arbiter (`handLine`, <= 8 words:
  "Range bucket out.", "Pressure washer out.", "Karambit out. You run faster.", "Empty hands. No picking up.").
- Prompts: a ball in reach with the wrong slot says "Ⓨ  Switch to collecting" (Ball No. 1 too); the washer's prompt
  says "Ⓨ swap" with the backpack; the backpack's first-14-s hint is "Ⓨ  Washer out" while collecting; for 4 s after the
  knife comes out, "RT swing the karambit · Ⓨ swap". The MOW-E "washer out" prompt is unchanged (it keys on the washer not
  being out, and is skipped in a cart or the water).
- The knife swing no longer waits for "nothing in reach": the knife slot never picks up, so RT / click with the knife
  out always swings (still after every other Use in pressAct, test/rev3 #6 unchanged).

Judgement calls:
- **Leaving a cart: collection.** Climbing in already reset the slot (the wand went back on its reel); it now resets to
  collection, so you climb out ready to pick up, which is what a cart driver walks off to do.
- **Venue and price: Muni day 2, $60.** Reachable long before the backpack (Club day 3). Cheap on purpose: it is a fun
  item whose speed only applies while you can't pick anything up, and sneakers are $15. Day 2 so day 1 stays the
  onboarding set.
- **No free knife for old Club saves.** Waves 2-3 gave the knife with the backpack; now every crew buys it (it is $60 or
  $132). The presets don't own it. Owner call below if that feels like a takeaway.
- **The backpack arriving changes nobody's slot** (it used to force the knife out). Default collection stays.
- **Empty hands with no knife is a real slot** even before anything is bought, as briefed: the cycle is collection <->
  hands from day 1. The toast says "Empty hands. No picking up." so an accidental Q is obvious, and the pick-up prompt
  says how to get back.
- **Pre-backpack station wand = the washer slot.** It sets `hand: 'washer'` too, so one model covers both. Walking past
  the hose drops it back to collection.
- **The old `{t:'wand'}` packet is the hand cycle** (an old client tab still works).
- **The "Ⓨ washer" washables prompt** stays as is: from empty hands the washer is two presses away, but the toast names
  each slot as you go.
- `inputHooks.cycleHand` (an unused fb2 hook) is gone; Y / Q calls swapHand directly.

Controls: no binding moved (the coordinator's controls pass is coming). Y / Q keeps the hand cycle; its label is now
"Hand: collect, washer, knife". design/controls.md updated.

Tests (updated because they encoded the two-slot design, said in the commit): test/washer.test.mjs (the hand rules,
the backpack's starting slot, the Y cycle, the knife's swing now needs `up.knife` and the empty-hand slot; new: only
collection picks up, Knives is a crew-wide pre-backpack buy), test/recs.test.mjs #4 (now "no knife before the Knife
upgrade"), test/economy.test.mjs (the wand: Y away from the station cycles to empty hands), test/onboarding.test.mjs
(Knives on day 2), test/pad.test.mjs (wandA removed).

## 2. The knife and the no-knock window (fb3-rev's suspicion: confirmed, fixed)

A golf ball skips Rats while `custT < lookUntil`: the Deck Cam after a customer falls off the deck (deck.mjs), the MOW-E
fight, and the win's fountain. `knifeSwing` did not check it, so a knife knocked a mate down where a ball could not.
Now inside the window every swing is a whiff (the swing and its event still happen, no victim). Test: washer.test.mjs
"the knife respects the no-knock window exactly as a golf ball does", red without the line, green with it. In the
browser: the bossknife flow, a swing at a mate mid-fight.

## 3. The MOW-E gunk slap, solo (fb3-rev)

`web/js/mower.js` compared each snapshot's gunk to the previous one (a 0.019 step), and a solo Rat on the base nozzle
takes about 0.008 a snapshot, so it never slapped. Now it counts from the last slap (joining mid-fight or gunk growing
back resets the mark). The unused `splatT` became `splats`, a counter scripts read as `rr.mowe.splats`.

## 4. Your feet

The owner: "When I look down, my feet are like 2 feet in front of me ... I should be able to just like barely see them
when I look down."

Your own boots are two meshes in `web/js/views/washables.js` (`showBoots`). They stood 0.85 m ahead of the camera. Now
0.05 m (heel at your centre, toe ~0.25 m out), 0.13 m either side, and they start drawing at pitch -0.7 (was -0.55;
washrules BOOTS.SHOW_DOWN) since they only enter the view near -0.8. Shots: design/shots/fb4-tools-feet-glance.jpg
(pitch -1.0: the toes peek in at the bottom) and design/shots/fb4-tools-feet.jpg (pitch -1.4, the look-down limit: the
camera is then 10 degrees off vertical, so whatever is under you is just below the centre of the view).

## 5. The karambit (coordinator follow-up)

The straight Fade knife is now a karambit, an original model authored in code (`web/js/karambit.js`): a short claw
blade (an extruded crescent of two quadratic curves, edge on the inside of the curve), a slim dark grip and a finger
ring (a torus). The wave 2 Fade gradient runs hilt to tip along the claw (`bladeT`). No Valve / CS:GO model, texture or
measurement was used: it is the generic real-world knife type drawn from its parts.
- First person (`web/js/knife.js`): reverse grip on the left, ring on top of the fist, claw curving down and out under
  it. The swing is a hooked slash: the fist rakes across and the claw hooks down and back (KNIFE.ANIM, unchanged).
- Inspect: two spins round the finger ring (1.1 s) when the knife comes out (Y / Q to the empty-hand slot with
  Karambits owned) and after 8 s standing still with it out. Transforms only (a pivot group at the ring); a swing or
  putting the knife away cuts it; input is never blocked (it is a view-only animation).
- Mates (`web/js/people.js`): the same three parts merged into one vertex-coloured mesh, held reverse grip, turned so the
  claw shows its face to someone in front, at 2.2x real size so it reads across the range.
- Text: shop row "Karambits" / "A karambit each", the toast "Karambit out. You run faster.", the tip "Karambits! ...",
  the prompt "swing the karambit", the Upgrades view "A Fade karambit in every Rat's empty hand".
- Shots: before design/shots/fb4-tools-knife-before-{fp,swing,mate}.jpg; after
  design/shots/fb4-tools-karambit-{fp,swing,mate}.jpg; mid-twirl design/shots/fb4-tools-karambit-twirl.jpg
  (`node scripts/knife-shot.mjs <prefix>` makes all four).

Asset search (the CC0, then CC-BY rule). Nothing downloaded, so nothing in CREDITS.md:
- Poly Pizza: no karambit. CC0 knives (Naikiri Knife by MilkAndBanana, Knife by Quaternius) are straight blades;
  Butterfly Knife and Talwar are CC-BY 3.0 and not karambits.
- Kenney: no karambit or curved knife in its asset packs.
- Quaternius: the Modular Weapons Pack (CC0) has no karambit.
- Sketchfab, CC-BY, low-poly, the authors' own work (CS:GO-skin ones excluded): TORI106 "Knife_Karambit" (1,024
  faces), Long Nguyễn "Karambit GOLD" (956), and heavier ones (-Arthur- 4,379, Diamonddogkz 4,992). Sketchfab's
  download needs a signed-in account (its Download API says so), so per the rule I skipped them and kept the code model.

## Checks in headless Edge (scripts/flows.mjs)

New flows: `hands`, `handspack`, `bossknife`; `crew`, `padknife`, `boss` updated for the three slots (the crew flow now
also checks that A sees the knife in B's hand).

Results (all PASS, 0 page or server errors):
- hands: Q, Q gives "Empty hands. No picking up." then "Push picker out."; the station grabs and returns the wand;
  standing on a ball with empty hands: pocket 0 -> 0 and the prompt "Q  Switch to collecting"; back to collecting the
  picker scoops it (0 -> 1); the Knives tile (renamed Karambits since, section 5) read "$60 A knife each Knife out, you
  run 17% faster. Everyone knows this. A swing knocks a crewmate flat." and buying it sets up.knife; 1.5 s of W: 8.28 m empty-handed, 9.69 m with the
  knife (x1.170); the blade shows in first person and hides when collecting.
- handspack: Q x3 = gear > washer+wand > hands+blade > gear; out of the cart you are collecting; boots at
  (+-0.13, -0.05) m from you.
- crew: A sees the knife in B's hand (carry knife, mesh visible); B's swing at C lands as a CLANG (the suit).
- padknife: pad RT at the chute fills with no swing; RT in the open swings.
- boss: on foot (collecting) the prompt is "Q: washer out, then spray MOW-E"; none in the cart or the pond.
- bossknife: solo on the base nozzle, 15 s of spray: gunk 1.000 -> 0.510, 24 slaps (was 0 before the fix, by
  fb3-rev's arithmetic); a second seat joins, stands where the knife reaches, and A's swing mid-fight is a whiff.
- promote FAILS at "the shift runs out", and fails identically on origin/main (6b1961c) in a clean worktree: not this
  lane's; left for whoever owns flows/promotion.

## Perf

`node scripts/xbox-stress.mjs --scenarios boots,washer[,club4p] --secs 40`, origin/main vs this branch. The PC was
at 100 % CPU from other lanes' runs throughout, so single runs swing 2x either way; boots and washer were run
interleaved (base, mine, base, mine). p50 / p95 ms:

| scenario | base 1 | mine 1 | base 2 | mine 2 |
|---|---|---|---|---|
| boots | 30.2 / 89.7 | 38.7 / 89.8 | 39.2 / 60.2 | 40 / 67.2 |
| washer | 154.4 / 297.7 | 19.2 / 200 | 76.1 / 134.7 | 63.2 / 139.7 |
| club4p (one run each) | 96.3 / 263.5 | 57.6 / 158.5 | | |

0 errors in every run. Within the noise; nothing here adds per-frame work: the slot is read when a snapshot or a Y
press changes it (setMyGear / setMateGear already return early when unchanged), the toast is one say() per press,
the boots moved but are the same two meshes, and the slap counter is an integer.

## Commits

- MOW-E: the gunk slap plays for a solo crew too
- Your own feet stand under you, not 0.85 m ahead
- Hands: three slots on Y / Q; Knives is its own buy; the knife respects the no-knock window
- Presets: regenerated (the Karambits row)
- The knife is a karambit: an original claw model in code, a hooked slash, an inspect twirl
- Flows: hands, handspack, bossknife; crew / padknife / boss for the three slots; this log

## Owner questions

- **Old Club crews lose the free knife.** Waves 2-3 handed it out with the backpack. Recommendation: keep it a buy
  ($60, $132 for four): it is cheap, and "the knife is an upgrade" was the ask. The alternative is granting up.knife to
  any save that already has the backpack.
- **Should empty hands exist before Knives are bought?** As briefed, it does (collection <-> empty hands from day 1),
  but without a knife it only stops you picking up. Recommendation: keep it (it is the knife's slot and the toast says
  what it is); if new players trip on it, hide the slot until Knives are owned (one line in hand.js nextHand).
- **Looking straight down** (the -1.4 limit) puts your feet just below the centre of the view, since the camera is then
  10 degrees off vertical; "barely visible" happens around pitch -0.8 to -1.0. If they should stay at the edge even
  fully down, the fix is a shallower pitch limit, which is the controls pass's call.
- **"Q: washer out" from empty hands** takes two presses with the backpack (hands -> collection -> washer). The toast
  names each slot, so it reads fine; the controls pass may want a direct washer button later.

## For the controls pass

No binding added or moved. Y / Q is the hand cycle; RT / click swings the knife only in the empty-hand slot with knives
owned; the washer's pad-RT pick-up (padbind wandA) is gone because only the collection slot picks up.
