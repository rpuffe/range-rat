// The venue seam, client side (council round 4, §3.0 and build item 3).
//
// Each venue module's look and feel lives in web/js/views/<id>.js and is plugged in with ONE line here.
// main.js calls the registered views; a view never edits main.js. The contract is in design/game-design.md
// ("How to add a venue module"); the short version:
//
//   export default {
//     id: 'tiered',            // the same id as the server module: s.mods[id] is its snapshot
//     venue: 2,                // active from this venue up (endless counts as 5)
//     create(ctx) {            // once, the first time the crew is at venue >= this one; build meshes here
//       return {               // the instance: every method optional
//         show(on),                         // the crew's venue moved across this view's line (hide / unhide)
//         onSnapshot(s, mine),              // every server tick; mine = s.mods?.[id]
//         onEvent(e),                       // every server event (before main.js's own handling)
//         tick(dt, t),                      // every frame, after the camera is placed (t: scene seconds)
//         prompt(btn, ibtn, hbtn) -> string|null  // the HUD prompt, ahead of the generic ones (btn: use, ibtn: E/Ⓧ, hbtn: Q/Ⓨ)
//         use() -> true                     // the use button (click / Space / Ⓐ) was pressed; true = consumed
//         release()                         // the use button came up (a held use: the Orbital's space vacuum)
//         interact() -> true                // the bucket button (E / Ⓧ); true = consumed
//         clamp(me) -> true                 // you placed my walker this frame (else clampToField runs)
//         speedMul(me) -> number|null       // walking speed multiplier here (null = the usual wade rule)
//         capturing() -> true               // freeze walking (a ride, a cutscene)
//         camera(cam, dt) -> true           // you placed the camera this frame (after main.js did)
//         stage() -> { scene, camera }|null // draw this scene instead of the range this frame (views/ratsq.js)
//         banner(s) -> string | {text, bg, fg} | null   // the Board's slogan when there's no Last Call / Gary
//         amb(s) -> { crowd?, ... }         // ambience overrides (e.g. the Stadium's crowd level)
//         reportLines(r) -> [string]        // plain-text lines for the shift report card
//         aim(input|null)                   // every frame: {bay, yaw, pitch, power, color, world} at a crew bay with balls
//       };
//     },
//   };
//
// ctx (built in main.js): { scene, camera, me, crew(), balls(), act(msg), toast(text, secs), say(kind, text, opts) (say.js: the one centre slot; toast is say('TOAST')), feed(text),
//   showMemo(text, target, secs), board, SFX, nameOf(id), pad(), keys, world(), playing(), driving(),
//   cartPose, cartViews, terrain, sky, rightNet, rightPoles, venues (venues.js parts: deck, stands, crowd, crowdBob, jumbo, car, carY),
//   mate(id) -> { g, body } | null (a crewmate's avatar) }.
// Full contract: design/game-design.md, "Round 4 venue seam".

import { createViews as run } from './registry.js';

// ---- the production list: one import and one entry per venue view (wave C) -------------------------------------
import tiered from './tiered.js';
//
import deck from './deck.js';
//
import stadium from './stadium.js';
//
import county from './county.js';
//
import orbit from './orbit.js';
//
import owner from './owner.js';
import glasscase from './glasscase.js';   // council round 12 #3d (builder 3): Ball No. 1 in a glass case by the return
import tourney from './tourney.js';
import landmarks from './landmarks.js';   // council round 13 #4 (builder 2): the Range landmarks   // council round 13 #1 (builder 2): the Members' Tournament
import greens from './greens.js';   // council round 10 #6: the landing marker at every venue, ON THE GREEN!   // endless (round 7 #9): crew colours and the statue
import goldrush from './goldrush.js';   // council round 14 #1 (builder 2): the Gold Rush's van, beams and Site 13's cart
import happyhour from './happyhour.js';   // council round 14 #2a (builder 2): Happy Hour's neon beams on the greens
import spruce from './spruce.js';   // pacing lane: Spruce up (spruce.js)
import cabin from './cabin.js';   // pacing lane: the Rat Cabin toys (cabin.js)
import washables from './washables.js';   // fb2-washables: the weird things, the boots' prints and your own boots
import robot from './robot.js';   // fb4-robot: GERALD, the range robot
import upgrades from './upgrades.js';   // fb3-vis: the upgrades that act on the range show there (upgradevis.js), and the purchase reveal
import spraymarks from './spraymarks.js';   // fb4-spray: a drop over everything that needs spraying, and the HUD's "3 TO SPRAY"
import secrets from './secrets.js';   // fb4 secrets: the hidden props for three finds (story.js FIND_SPOTS)
import ratsq from './ratsq.js';   // Range Rat²: the mouse hole under the Rat Cabin (ratsq/layout.js)
import shack from './shack.js';   // the Rat Shack: the inside of the Rat Cabin (shack/rules.js)
import ufo from './ufo.js';   // the Visitors: the saucer, the beam and the claims desk (uforules.js)
import living from './living.js';   // the Living World: wildlife, breeze, customers with personalities, little moments (living/)
import slots from './slots.js';   // Golf Ball Slots: the one-armed bandit in Rat Corner (slots/rules.js)
import jobs from './jobs.js';   // shift jobs: the required errands and the optional ones that pay (jobs.js)
import garypay from './garypay.js';   // Gary's review pays or fines in cash
import drinks from './drinks.js';   // the drinking game: opt-in, off by default (drinks/rules.js)
import market from './market.js';   // Fairway Futures: the betting board, Stadium on (market/rules.js)

export const VIEWS = [
  tiered,
  //
  deck,
  //
  stadium,
  //
  county,
  //
  orbit,
  //
  owner,
  //
  glasscase,
  //
  greens,
  //
  tourney,
  //
  landmarks,
  //
  goldrush,
  //
  happyhour,
  spruce,
  shack,   // ahead of the hole and the toys: inside, its buttons are the only ones
  ratsq,   // ahead of the cabin: at the hole, its Interact beats the hat stand's
  cabin,
  washables,
  robot,
  upgrades,
  spraymarks,
  secrets,
  ufo,
  living,
  slots,
  jobs,
  garypay,
  drinks,
  market,
];

// main.js: createViews(ctx) runs the list above (views/registry.js has the runner; tests use it directly).
export const createViews = (ctx, views = VIEWS) => run(ctx, views);
