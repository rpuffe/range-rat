// Range Rat client: draws the crew's shared range and sends what you do.
//
// The server owns the balls, pockets, cash and the shift clock (server/crew.mjs).
// This page owns your own walking and looking, flies balls with the same
// physics as the server (web/js/sim.js) so they look smooth between ticks,
// and hides a ball the moment you grab it (the server can say no).

import * as THREE from 'three';
import { washProgress } from './mud.js';
import { carryMotion, carryPulse } from './carrymotion.js';
import { washerTool, retriever, pickerGrip } from './equipment.js';
import { fairwayGeometry } from './landscape.js';
import { KIT } from './returnkit.js';
import { groundShade, shadeTexture } from './groundshade.js';
import { createSky } from './sky.js';
import { readPad, BTN, navTargets, navPick, aimTurn } from './pad.js';
import { createVR } from './vr.js';
import { walkTo, walkAt } from './walkers.js';   // steady walking between the server's ten snapshots a second
import { btn as bind, pageStep, titleHint, storeHint, driveHint, storyKeys } from './bindings.js';                                 // fb2 input: the one button map (every hint is generated from it)
import { newJump, stepJump } from './jump.js';                                         // fb2 input: the hop
import { inputHooks } from './inputhooks.js';                                          // fb2 input: hooks for the washer and dive lanes
import { createControls, ensureStyle } from './controlsui.js'; import { vrControlsHtml } from './vrrules.js';                                      // fb2 input: the Controls screen
import { padBindings, createPadHolds } from './padbind.js';                                            // owner playtest 3 §7.1-7.2: RT sprays, L3 sprints
import { primaryOf, menuA } from './menufocus.js';            // §7.3: every card works on a pad
import { goalShopIds, shopSort } from './promopanel.js';   // playthrough 5: the shop's order and ✦ GOAL tags
import { rowState } from './shoprules.js';               // wave 2 (ui lane): the shop is a paged modal, never scrolled
import { createShopView } from './shopview.js';
import { createHudSet } from './hudset.js';               // wave 2 (ui lane): HUD writes only on change (Xbox Edge's DOM is slow)
import { createFit } from './fitcard.js';                 // wave 2 (ui lane): the day-end report fits the screen, never scrolls
import { padKeyButton, createKeyPad } from './padkeys.js';   // the controller as key events (Edge on Xbox, browser mode)
import { createEmulationKeeper, focusGuard } from './padmode.js';                      // pad lane: no Xbox Edge mouse mode
import { createPadlog } from './padlog.js';                                            // §7.3: ?padlog
import { garyParked, garyPlate, chatBit, CHAT_END, CHAT_FEED } from './garyvisit.js';   // owner playtest 3 §6: Gary
import { KNIFE, nextHand, slotKey, cleanHand, canCollect, knifeOut, knifeToggle, handSpeedMul, handShows, handLine, knifeName, HAND_LINES } from './hand.js';   // fb4-tools: the hand slot (Y), the knife (fb4 answers: R3 / V)
import { createKnifeView } from './knife.js';
import { WASH_TARGETS } from './washtargets.js';   // fb2-washables: the weird things the spray can reach
import { BOOTS, bootsPrompt } from './washrules.js';
import { createBayLine } from './bayline.js';                                          // round 11 (owner): Build more bays
import { createBayKit, numberGeometry } from './baykit.js';
import { fixtureBuilt, LINE_Z } from './bays.js';
import { SIM, MATS, LINE, advanceBall, atStand, clampToField, SHOP, nextPrice, shopShows, tierLock, shopDay, shopVday as SHOP_VDAY, priceScale, perks,
  CART, BAYS, atBay, underReels, stepCart, cartBurst, gearPerks, WASH, money, SPRINT, sprintSecs, FIXTURES, FIXTURE_BY_ID, POND, inPond, onDock, FRIES, atShed, KIND_NAMES, KIND_BLURB, debutFloat, lobbyTagline,
  VENUE_RULES, GARY, BANK, BUCKETS } from './sim.js';
import { createBallReturn, createFieldReturns, createReturnHub } from './ballreturn.js';   // owner layout: the pipe from the return to the bank, the basket
import { atFieldReturn, FIELD_RETURNS, FIELD_RETURN, FILL_POINT } from './layout.js';   // council round 10 §C: the field ball returns
import { detailFor } from './detail.js';
import { stationsShown } from './stations.js';
import * as NET from './net.js';
import * as SFX from './sfx.js';
import { createSweep } from './sweep.js';
import { worldVday } from './clubdays.js';   // round 11: stagger the Club, one idea a day   // round 11 (builder "feel", expert #4): picking juice
import { createBoard } from './board.js';
import { createFun } from './fun.js';                                                   // wave 3, the fun lane: feel wins (design/fb3-fun.md)
import { sharedConfetti, confettiCount } from './confetti.js';   // round 6: one pooled confetti Points, shared (#3 bell, #5 huddle)
import * as AMB from './ambience.js';
import * as SET from './settings.js';
import { createSwing, strikeToLaunch } from './swing.js';
import { createScenery } from './scenery.js';
import { createKitchen } from './kitchen.js';
import { createChestCheck } from './chestcheck.js';   // fb4 chest: the Sleight of Paw skill check on Gary's chest
import { createGarage } from './garage.js';   // the machine shop: the pump and the repair games (garagerules.js, garagegames.js)
import { createGarageView } from './garageview.js';
import { createCartWear } from './cartwear.js';   // gas gauge, dents and smoke on the cart itself (fb2 carts)
import { BREAK_AT, BREAK_LINES, atMachine } from './breakdownrules.js';   // the breakdown event (design/council-upkeep.md)
import { GARAGE, GARAGE_LINES, atPump, cartAtPump, cartToServe, cartToPour, anyDry, fuelOf, wearOf, cartSpeedMul, tankPrompt } from './garagerules.js';
import { CARE, CARE_LINES, careState, careStep, careMark, careReset, carePoints, matesState, matesStep, driveUpState, driveUpStep, driveUpNeed, driveUpHint } from './cartcare.js';   // the breakdown popups and the drive-up shop
import { createMower } from './mower.js';
import { cartCage, cartHopper, cartReel, reelRail, collector, fryStock, hopperLoad, kitchenFront, pushPicker } from './pocketmuni.js';
import { crewChassis } from './municart.js';
import { dressCart } from './cartmodel.js';
import { roofSensor, tickSensor } from './waymow.js';   // fb4-auto: the WayMow roof sensor
import { dressGaryFigure, tickGaryFigure, regionalRoadster, perform } from './garyfig.js';
import { loadRigs } from './rigmodel.js';
import { SQUARE_HINT, createSquareHint } from './squarehint.js';
import { createGaryMarks } from './garymarks.js';   // build what's missing #4: Gary's mats, named on the mats   // the models pilot, asset 1: the carts
import { moweBoard, BOSS_LINES, BOSS, bossFighting, atPost as moweAtPost, canBlow as moweCanBlow, stampText as moweStampText, moweRow, mowedLine } from './mowe.js';   // council round 11 #1: the boss; round 13: the aimed whistle
import { nearestReturn as moweReturn } from './layout.js';   // council round 13 #5a (builder 1): the whistle blows 20 m or more from the nearest return
import { menuFor, GARY_LINE } from './menu.js';
import { setupRound2 } from './round2.js';
import { verdictLine } from './garypay.js';
import { gatherBoard, hornShout, gatherSign, signSecs, speechLine } from './garyhorn.js';   // fb-gary: the horn huddle
import { garyCountdown, oneBeam, oneBeamScale, ONE_BEAM, huddleLine, HUDDLE_CALL } from './huddlerules.js';
import { carryMul } from './giantrules.js';   // fb4-finale: a giant ball is heavy   // round 6 #5: the Board's GARY 3 · 2 · 1; council round 12 #3a: Ball No. 1's beam
import { createScuba } from './scuba.js';
import { createCave } from './cavebuild.js';   // fb2-dive: Gary's Grotto
import { CAVE, WALL_ARC, inCaveOnly, floorEye, topEye, buoyStep, canOpenChest } from './cave.js';
import { TUBE, diveTiers, eyeY, bedAt, TREASURE_BY_ID, atTube, hasTube, CREEK_DIVE, waterLook } from './dive.js';
let r2 = null;           // round-2 features, set up at the end of this file
let views = null;        // round-4 venue views (views/index.js), set up at the end of this file
import { buildPerson, seatedWorker, animatePerson, personAddress, SWING_IMPACT, SWING_SECS, releasePerson, geoCacheStats } from './people.js';
import { createCrowd } from './crowd.js';
import { createTerrain } from './terrain.js';
import { wadeFactor, stepDrift, cartSpeedAt, MAP } from './map.js';
import { SOUV } from './stadium.js';
import { applyCurrent } from './creekdive.js';   // council round 10 #5: builder 3's creek rules (the server ducks you under)
import { createViews } from './views/index.js';
import { joinLine } from './joinline.js';   // loop 11 (C #5)
import { guardFrame, guardContext } from './glguard.js';   // the perf lane: a frame throw or a lost context never leaves a dead screen
import { createPerf, wantsAA, isXbox } from './perf.js';
import { createPace } from './pace.js'; const pace = createPace({ search: location.search, storage: (() => { try { return sessionStorage; } catch { return null; } })(), clipboard: navigator.clipboard }); pace.bind(document.getElementById('pace-copy'));   // ?pace: the pace log
import { setHeavyRate } from './venues.js';
import { createProps } from './props.js';
import { tipCtx, createTipPointer, tipsAllowed, emptyBasketRat, withBasketAlarm } from './tips.js'; const tipPointer = createTipPointer();   // owner notes: a tip per new thing, and the arrow
import { PAYFLOAT, payRoute, createRoller, createHudPop } from './payfloat.js';   // council round 6 #7: only your own cash floats over you
import { bvLine, ceilingOf, priceOf, popupLine, reportRow, sealRow, gainText, signedMoney, targetStamp, kpiNoteOf, debrisHomeText } from './bvtext.js';
import { checkGate } from './morning.js';   // council round 12, 9.4 (builder 4): the checklist's quiet gate
import { clampBubbleY, clampBubbleSize } from './bubbleclamp.js';   // council round 12, 9.5 (builder 4): Gary's bubble clear of the HUD
import { contractLineOf, rivalLineOf, gaugeChip } from './bvtext.js';   // council round 12 (builder 4): the endless Board lines, the HUD gauge
import { goalText, starText } from './today.js';
import { robotSpotless } from './robotrules.js';   // fb4-robot
import { spotlessRow } from './dayend.js';   // round 11: the SPOTLESS RANGE stamp on the report   // owner playtest 3 §1 (builder 1): Ball Value in one look
import { atFill, siloFill } from './basket.js';   // owner playtest 3 §3.3: the bucket basket (builder 2)
import { nudgeLine, nudgeTarget, GARY_STALLED, garyExtra, createGaryLineGate, GARY_LINES } from './nudge.js';    // council round 6 #10 / round 7 #4: day 2, Gary's dealt stops, day 3
import { createStoryCard } from './storycard.js';         // round 12: the story beats' card overlay
import { garyHello, garyBye } from './story.js';           // round 12: Gary's lines change with the venue
import { createSay, SAY } from './say.js';                     // council round 7 #3: the one centre-text queue
import { PRI } from './centre.js';                             // council round 13 #2 (builder 3): the one arbiter's ladder
import { promptGate, PROMPT_BOX, boxesMeet, promptBand } from './promptgate.js';   // recs #1: which centre items hide the bottom prompt
import { createCentreWatch } from './centrewatch.js';          // council round 13 #2e: ?debug counts real on-screen overlaps
import { createFightMute, fightMuted, plateFade, worldTextHidden, garyBubbleShown } from './centrehooks.js';   // council round 13 #2b/#2c
import { SPAWN_PITCH } from './spawnlook.js';                  // council round 13 #6: the spawn pitch ease
import { createPayMerge, mergedLine } from './payfloat.js';    // council round 13 #2b: merged pops, at most 2
import { DECKCAM, CUT_LABEL, cutPlan, skips, cutAt } from './deckcam.js';   // council round 10 #4: the Deck Cam
import { keySkips, padSkips } from './flyover.js';   // fb4 story: the arrival flyover's skip rules
import { DRAGON_LINE } from './dragonrules.js';   // fb4 dragon: the daily fly-by's one side line
import { EGG_LINES } from './eggrules.js';       // fb4 eggs: the dragon's eggs' side lines
import { createEggs } from './eggs.js';          // fb4 eggs: drawn (built on the first warning; hidden while none is out)
import { AUTO } from './autopilot.js';                     // council round 10 §D: LB / F held at an autopilot cart
import { DISPATCH } from './county.js';                    // council round 10 §D: LB / F held on foot at the County
import { cardHtml, LAST_CARD } from './goals.js';
import { debrisBalls, LIFT } from './orbit.js';
import { createOnce, createNag, createFeed } from './quiet.js';   // the lines that would repeat // council round 11 8.8: "+10 balls home" over a landed piece         // council round 10 #1: the pause menu's Goals panel
import { SIGN_BY_ID, yawOf, tagSign, signActive } from './signs.js';   // sign facings (test/signs.test.mjs; ?signs checks the meshes)
import { createDusk } from './duskview.js';                // end of the day: the overhead walk-off between the stamp and the report
import { actPick, USE, INTERACT, pickFirst } from './actpick.js';                    // playthrough 4 C1: Ball No. 1 before a full pocket
import { poachShopTag } from './owner.js';               // council round 14 #5b (builder 3's hand-off): "Counts double today"
import { rowOf, rowIcons, gainNote } from './badgerules.js';   // wave 4 (report lane): the live leader badges; fb4 answers: the crown
import { createBadgeRow } from './badgeview.js';
import { createDayBeats } from './daybeats.js';   // wave 4 (report lane): the end of the day, one thing at a time
import { createRecap, reportRowsHtml } from './recap.js';  // round 11 (builder "today"): the night card, contracts, the locker; round 14 #0b: module rows
import { duskLevel, duskBall, liftStep, LOW_WATER, lowPondColor } from './lookrules.js';
import { installLowSigns } from './signlook.js';
import { skyK, floodsOn, lookHex } from './today.js';       // round 11 (builder "today"): Night Range, the cosmetics
import { initCredits } from './creditsui.js';                // fb4-polish: join-screen credits
import { initSkip } from './skip.js';                      // round 11: skip ahead (test), dev + localhost only
import { createReadyGate, READY } from './readygate.js';
import { createEdgeChevron } from './edgechev.js';          // council round 13 8.6 (builder 4)   // council round 13 8.2/8.3 (builder 4): the Ready press
import * as TEX from './textures.js';                      // the shared textures, preloaded behind the title card's bar
import { prewarm } from './prewarm.js';                    // and every shader compiled behind it (Textures and preloading)
import { dizzyK, noSprint, speedMul, weave, sway, steerWobble } from './dizzyrules.js';   // fb4-dizzy: a golf ball leaves you seeing stars
import { tickDizzy, tickMyStars } from './dizzyview.js';
import { doubleK } from './concussrules.js';   // owner feedback: half of golf-ball knockdowns leave you seeing double
import { createDoubleVision } from './concussview.js';
import { createLastMinute } from './lastminute.js';   // owner feedback: a big clock for the last minute

const EYE = 1.65;
const $ = id => document.getElementById(id);
// The one centre-text queue (council round 7 #3): every centre string goes through say(kind, text, opts), one at a time.
// ?debug warns on lines over 8 words; window.rr.say shows the queue and its dropped count.
const sayer = createSay({ $, dev: new URLSearchParams(location.search).has('debug'), feed: t => feed(t) });   // round 13: a PA that waited 6 s goes to the feed
// round 13 #2e: __centre.overlaps; round 14 #0d (builder 4): Gary's bubble and the pay floats count when they sit in the centre
if (new URLSearchParams(location.search).has('debug')) window.__centre = createCentreWatch({ camera: () => camera,
  sprites: () => [...(garyView?.bubble ? [{ id: 'gary-bubble', text: garySays?.text ?? '', sprite: garyView.bubble.sprite, opacity: garyView.bubble.sprite.material.opacity }] : []), ...board.floatSprites()] });
const say = sayer.say;
const garyGate = createGaryLineGate();   // council round 14 6.4 (builder 4): one Gary line at a time (nudge.js)
// Round 12: the story card takes its turn from the same queue (nothing else draws centre text while it's up).
// fb4 controls (owner: "barely see" your feet looking down): the lowest look. At -1.4 the boots sat mid-screen; at
// -1.05 they sit at the bottom edge. Boots rinse from -0.85 (washrules BOOTS.LOOK_DOWN); pick-ups and dives don't aim.
const PITCH_MIN = -1.05;
const B = id => bind(id, document.body.classList.contains('pad') ? 'pad' : 'key');   // fb2 input: the button text for the device last used (bindings.js)
const storyCard = createStoryCard({ sayer, cueReady: cue => r2?.cueReady?.(cue) ?? true /* round 13 #7b */, keys: () => storyKeys(document.body.classList.contains('pad') ? 'pad' : 'key') });   // the story card is its own modal: A / Space / click
let garySays = null;   // round 12: { text, t } his venue's hello in the bubble while he waits at the gate
const bubbleV = new THREE.Vector3(), bubbleAt = { x: 0, z: 0, half: 0 };   // council round 12, 9.5: his bubble's top ≤ 70 % up the screen (bubbleclamp.js)
const sweep = createSweep({ root: document.getElementById('crosshair')?.parentElement ?? document.body, sfx: SFX });   // round 11: the sweep

// ---------------------------------------------------------------- scene
const canvas = $('c');
const requestedAA = wantsAA(SET.get(), navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: requestedAA });
function aaStatus(settings) {
  if (wantsAA(settings, navigator.userAgent) !== requestedAA) return 'Reload to apply';
  const active = renderer.getContext().getContextAttributes()?.antialias;
  return active ? 'Active' : requestedAA ? 'Unavailable' : 'Inactive';
}
renderer.shadowMap.enabled = true;
// Graphics tiers + the ?perf overlay (perf.js): pixel ratio / render-height cap come from resize() via perf.size().
const perf = createPerf({ renderer, ua: navigator.userAgent, graphics: SET.get().graphics, search: location.search });
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 3000);
const edgeChev = createEdgeChevron({ camera });   // council round 13 8.6 (builder 4): the huddle call's chevron
const sky = createSky(scene);
const shade = groundShade(scene, shadeTexture());

// Textures (textures.js): generated a slice at a time behind the title card's bar, uploaded as each lands. Materials
// take them now; until a texture's pixels arrive it shows its plain average, so the scene never goes black.
// The bar: the textures fill the first 70 %, the shader pre-compile (prewarm.js, at the end of this file) the rest.
const loadBar = p => {
  const bar = $('loadbar'); if (!bar) return;
  bar.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  bar.firstElementChild.style.transform = `scaleX(${p.toFixed(3)})`;
  if (p >= 1) bar.classList.add('done');
};
TEX.configure({ low: perf.low });   // Low (Xbox): half-size textures and no bump maps
TEX.setAnisotropy(perf.low ? 2 : 4);
const lowSigns = perf.low ? installLowSigns() : null;   // owner: signs were black on Low; unlit paper there (signlook.js)
TEX.preload({ renderer, onProgress: p => loadBar(0.7 * p) });

const lambert = color => new THREE.MeshLambertMaterial({ color });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), TEX.mat('grass', 0x5f8f3a, { world: 2.4, mode: 'top', macro: 0.35 }));
// The fairway lies 5 mm over this. From a height that is finer than the depth buffer can tell apart, and the two
// flickered (thousands of pixels a frame from 60 m up). Pushed back, the ground loses to whatever lies on it.
Object.assign(ground.material, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 });
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.name = 'ground';
scene.add(ground);

// Fairway and service yard share one opaque surface.
{
  const g = fairwayGeometry();
  const s = new THREE.Mesh(g, TEX.mat('mow', 0xffffff, { world: 0.93, mode: 'top', macro: 0.4, vertexColors: true }));
  s.position.y = 0.005; s.receiveShadow = true; s.name = 'mow-stripes';
  scene.add(s);
}
// Dimple Creek: the creek, its crossings, the flags, Dimples Rock, the Old Tractor (map.js rules).
const terrain = createTerrain({ scene, low: perf.low });
let terrainVenue = -1, terrainPond = null;
const world = () => ({ venue: crew?.venue ?? 0, vday: worldVday(crew?.venue, crew?.venueDay, crew?.endless), ret: crew?.up?.returns ?? 0, amph: crew?.up?.amph ?? 0 });   // round 11: ret, the tube's posts   // round 11: the Club day (clubdays.js)
const shopVday = () => worldVday(crew?.venue, SHOP_VDAY(crew?.phase, crew?.venueDay ?? 0), crew?.endless);   // the Club day the shop shops for (round 14 #0b: the lobby too)

// The mats. Customers (crowd.js) walk in at the gate, grab a bucket at the
// stand, hit it from a mat, and walk out. A filthy mat gets refused.
// Round 11 (owner, bays.js): the whole line (the new wing too); only the built bays show (bayline.js, per snapshot).
const bayMeshes = [], bayKit = createBayKit(scene), numberFaces = numberGeometry();
for (const m of LINE) {
  const mat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 1.6), TEX.textured(lambert(0x2f6b2a), 'turf'));   // own material: props.js gives each its mud
  mat.position.set(m.x, 0.02, LINE_Z); mat.receiveShadow = true; scene.add(mat);
  // The mat's number (1-10) on its back edge, so "Mat 4" is a callout (a waiting customer names it).
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff6dc'; g.font = '900 88px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(m.i + 1), 64, 68, 114);
  const num = new THREE.Mesh(numberFaces,
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  num.position.set(m.x, 0.045, LINE_Z + 0.62); num.renderOrder = 1; scene.add(tagSign(num, `mat.${m.i + 1}`, { x: 0, y: 1, z: 0 }));
  bayMeshes.push({ mat, num });
}
const bayLine = createBayLine({ meshes: bayMeshes });
import { matOfShot } from './customers.js';   // round 10 #3 (builder 2): the swing cue for the upper bays
const crowd = createCrowd({ scene, shade, people: { buildPerson, animatePerson, releasePerson, SWING_IMPACT, SWING_SECS } });   // recs #8: a dropped customer gives its looks back
// A ball leaving a mat: that mat's golfer swings (catch the swing just before impact).
// Council round 10 #3: the upper bays too (customers.js matOfShot reads the spawn point).
function customerSwing(x, y, z) {
  const i = matOfShot(x, y, z);
  if (i >= 0) { crowd.onMatShot(i); bayKit.shot(i, crew.ct); }
}

// The ball return (owner layout; it was the bucket stand): the bin by the mats where picked balls turn into cash.
const stand = new THREE.Group();
const box = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1.2), TEX.textured(lambert(0x8a5a32), 'metal', { world: 1.5 }));   // painted steel (its own material: the mud tints it)
box.position.y = 0.5; box.castShadow = true; stand.add(box);
const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.25, 0.45, 16, 1, true),
  new THREE.MeshLambertMaterial({ color: 0x2f6fbf, side: THREE.DoubleSide }));
bucket.position.set(0, 1.22, 0); stand.add(bucket);
stand.position.set(SIM.STAND.x, 0, SIM.STAND.z);
scene.add(stand);
// Build what's missing #1 (design/models-pilot.md): the return reads "bank here" from across the range. The kit's funnel
// takes the blue bucket's place (the bucket stays, hidden: props.js finds it for the mud lip). ?classic: the old look.
const CLASSIC = new URLSearchParams(location.search).has('classic');
if (!CLASSIC) { stand.add(createReturnHub()); bucket.visible = false; box.material.color.setHex(0xe84225); }   // FHI red, like the field returns (the mud tint starts from it)

// Scenery: nets, trees, hills, the parking lot and entrance, the clubhouse, props.
const scenery = createScenery(scene, { lowDetail: perf.low });
let sceneT = 0;
const rightPoles = scenery.rightPoles ?? null;   // and its poles (scenery.js splits them out for the County)
// The right side net, handed to the venue views (the County takes it down). Found, not owned: scenery.js builds it.
let rightNet = null;
scene.getObjectByName('scenery')?.traverse(o => { if (!rightNet && o.isMesh && !o.isInstancedMesh && o.position.x === MAP.NETS.side && o.position.y === 8) rightNet = o; });

// The Board (Ball Value, KPIs, quota, Balls Outstanding) and the ball silo: the bank, on the old stand's spot.
const confetti = sharedConfetti(scene);
const fun = createFun({ scene, camera, confetti, SFX, meId: () => me.id, crew: () => crew, low: () => perf.low, reduceMotion: () => SET.get().reduceMotion });
let cineOn = false;
const MATE_NEAR = 0.7;   // m: a crewmate closer than this would show the inside of their head
const funSt = { x: 0, z: 0, foot: false, sprinting: false, driving: false, turbo: false, block: false, moving: false };   // fun.tick's frame state, reused
const board = createBoard(scene, { low: perf.low, x: BANK.x, z: BANK.z + 1.2, onCross: d => { if (d === 'up') SFX.cash(1); }, minGap: perf.low ? 0.5 : 0 });   // the perf lane: Low redraws the Board at most 2 a second   // round 6 #3: the target ding
// The pipe from the return to the silo (through the washer once it's bought), and the customers' basket.
const ballReturn = createBallReturn(scene, { pool: detailFor(perf.profile).pipeBalls });
const fieldReturns = createFieldReturns(scene, { classic: CLASSIC });   // council round 10 §C: the red boxes out in the field (+1 draw call)
// Council round 10 §D: the drone dispatch zone, a thin ring on the ground while it lasts (1 draw call, hidden otherwise).
const dispatchRing = (() => {
  const m = new THREE.Mesh(new THREE.RingGeometry(DISPATCH.R - 0.35, DISPATCH.R, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.55, depthWrite: false }));
  m.position.y = 0.06; m.visible = false; m.renderOrder = 2; scene.add(m);
  return {
    show(e) { m.position.x = e.x; m.position.z = e.z; m.visible = true; },
    sync(z) { m.visible = !!z; if (z) { m.position.x = z.x; m.position.z = z.z; m.material.opacity = 0.25 + 0.3 * Math.min(1, z.left / 5); } },
  };
})();
const atFieldRet = p => !driving() && !p.diving && atFieldReturn(p, crew.up?.returns ?? 0);

// Mud on the fixtures customers see (Curb Appeal): the road sign, the stand, the mats.
// Each fixture's material browns as its mud rises; the wand cleans it.
const fixtureMats = {};
let signRef = null;
const pondMeshes = [];
const MUD = new THREE.Color(0x5a3d1e);
{
  const sign = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#1d4d2f'; x.fillRect(0, 0, 512, 256);
  x.fillStyle = '#fff8ec'; x.textAlign = 'center';
  x.font = 'bold 54px system-ui, sans-serif'; x.fillText('MUNI RANGE', 256, 110);
  x.font = '600 26px system-ui, sans-serif'; x.fillText('a Fairway Holdings property', 256, 160);
  x.font = 'italic 24px system-ui, sans-serif'; x.fillText('Every Ball Matters.™', 256, 205);
  TEX.signFinish(x, 512, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshLambertMaterial({ map: tex });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), signMat);
  panel.position.y = 2.0; sign.add(tagSign(panel, 'road.field'));
  // A second face for the road (and the promotion reveal camera): one DoubleSide plane read mirrored from there.
  const roadFace = tagSign(panel.clone(), 'road.road'); roadFace.rotation.y = Math.PI; sign.add(roadFace);
  for (const px of [-1.4, 1.4]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2), TEX.mat('wood', 0x6b5a45, { repeat: [1, 3] })); post.position.set(px, 1.1, -0.02); sign.add(post); }
  const fx = FIXTURE_BY_ID.sign;
  sign.position.set(fx.x, 0, fx.z); sign.rotation.y = yawOf(SIGN_BY_ID['road.field'].normal);   // faces the field
  scene.add(sign);
  fixtureMats.sign = { mat: signMat, base: new THREE.Color(0xffffff) };
  signRef = { canvas: c, ctx: x, tex };      // repainted per venue (round2.js)
}
fixtureMats.stand = { mat: box.material, base: box.material.color.clone() };
scene.traverse(o => {   // the customer mats were built above; find them by position
  if (o.isMesh && o.geometry?.parameters?.width === 1.6 && o.geometry.parameters.height === 0.04) {
    const m = LINE.find(m => Math.abs(m.x - o.position.x) < 0.01);
    if (m) { o.material = o.material.clone(); fixtureMats['mat' + m.i] = { mat: o.material, base: o.material.color.clone() }; }
  }
});
function paintFixtures(fx) {
  for (const [id, mud] of Object.entries(fx ?? {})) {
    const fm = fixtureMats[id];
    // props.js draws the mats' mud; the sign and the return wear its decals (council round 10 §B), so only a light tint
    if (fm && !fm.mat.userData.mudOverlay) fm.mat.color.copy(fm.base).lerp(MUD, Math.min(1, mud) * (fm.mat.userData.mudDecal ? 0.3 : 0.85));
  }
}

// The pond: a sunken bowl with a murky surface, a muddy bottom and a jetty on the near shore.
// It opens with the Range Club; until then it isn't on the map (round2.js toggles it).
// Owner: the pond and river were brown on Low. Low gets an unlit blue surface with a slow ripple sheen (one texture, no lights);
// scuba.js keeps the colour on a blue ramp for Low (lookrules.js), so a murky pond is a darker blue, never brown.
let pondSheen = null;
if (perf.low && typeof document !== 'undefined') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#e8f4ff'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) { const x = (i * 53) % 128, y = (i * 37) % 128, w = 8 + (i * 7) % 18; g.fillStyle = i % 2 ? 'rgba(255,255,255,0.75)' : 'rgba(60,110,150,0.22)'; g.fillRect(x, y, w, 2); g.fillRect(x - 128, y, w, 2); }
  pondSheen = new THREE.CanvasTexture(c); pondSheen.wrapS = pondSheen.wrapT = THREE.RepeatWrapping; pondSheen.repeat.set(4, 4); pondSheen.colorSpace = THREE.SRGBColorSpace;
}
const pondWater = new THREE.Mesh(new THREE.CircleGeometry(POND.r, 48), perf.low
  ? new THREE.MeshBasicMaterial({ color: lowPondColor(1), map: pondSheen, transparent: true, opacity: LOW_WATER.POND_OPACITY, side: THREE.DoubleSide })
  : new THREE.MeshLambertMaterial({ color: 0x2f6f73, transparent: true, opacity: 0.78, side: THREE.DoubleSide }));
pondWater.rotation.x = -Math.PI / 2; pondWater.position.set(POND.x, 0.03, POND.z); scene.add(pondWater);
const pondBed = new THREE.Mesh(new THREE.CircleGeometry(POND.r, 48), TEX.mat('stones', 0x3b3322, { world: 1.2, mode: 'top' }));
pondBed.rotation.x = -Math.PI / 2; pondBed.position.set(POND.x, POND.BOTTOM - 0.06, POND.z); scene.add(pondBed);
const pondWall = new THREE.Mesh(new THREE.CylinderGeometry(POND.r, POND.r, -POND.BOTTOM + 0.1, 48, 1, true, WALL_ARC.start, WALL_ARC.length),
  TEX.mat('dirt', 0x4a3f2a, { side: THREE.BackSide, repeat: [12, 1] }));
pondWall.position.set(POND.x, POND.BOTTOM / 2, POND.z); scene.add(pondWall);
{
  const dock = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 3.6), TEX.mat('wood', 0x8b6b45, { world: 1.2 }));
  dock.position.set(POND.DOCK.x, 0.25, POND.DOCK.z - 0.6); dock.castShadow = true; scene.add(dock);
  const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.9, 10), lambert(0xd9382b));
  pump.position.set(POND.DOCK.x + 0.7, 0.75, POND.DOCK.z + 0.6); scene.add(pump);
  pondMeshes.push(pondWater, pondBed, pondWall, dock, pump);
  for (const m of pondMeshes) m.visible = false;
}
const diveLight = new THREE.SpotLight(0xd8ffe8, 0, 10, 0.5, 0.5, 1);
camera.add(diveLight); camera.add(diveLight.target); diveLight.target.position.set(0, 0, -3);
const surfaceFog = { color: new THREE.Color(), near: 0, far: 0 };
let diveEye = null;   // the diver's smoothed eye height while sinking into the pond
// The underwater world: caustics, light shafts, kelp, fish, a catfish, lost-and-found junk, bubbles.
const scuba = createScuba(scene, camera, POND, { onPing: ({ pan }) => SFX.glint?.(pan) });
const cave = createCave(scene, { low: perf.low });   // static meshes, drawn only while you are under
const swimS = { y: 0, vy: 0 };   // the diver's eye: rises while Ⓐ / Space / Click is held, sinks when it is let go (cave.js buoyStep)
let swimHeld = false, swimT = 0, swimGrabbed = false, afloatNow = false;
const floatHeld = () => inputHooks.floatUp || (swimHeld && (!swimGrabbed || swimT > 0.3));   // fb2: A / Space (inputHooks.floatUp) floats; a held Use still does too
pondMeshes.push(scuba.group); scuba.group.visible = false;
let treasureShown = null, lostFoundKey = '';   // what scuba.js is showing: the sunk treasure and the glass case

// The snack shed: a little hut with a counter, a sack of potatoes, and a fryer.
const shedSign = (() => {
  const g = new THREE.Group();
  g.add(kitchenFront());
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), lambert(0x9c7b4b)); sack.scale.y = 0.8; sack.position.set(-1.6, 0.35, -1.4); g.add(sack);
  const fries = fryStock(FRIES.MAX); g.add(fries);
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = '#b52c18'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#fff8ec';
  x.font = 'bold 34px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('KITCHEN', 128, 44); TEX.signFinish(x, 256, 64, { screws: false });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.5), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  g.position.set(FRIES.SHED.x, 0, FRIES.SHED.z + 2.25);
  sign.position.copy(SIGN_BY_ID['shed.sign'].pos).sub(g.position); sign.rotation.y = yawOf(SIGN_BY_ID['shed.sign'].normal); g.add(tagSign(sign, 'shed.sign'));
  const boards = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 0.05), TEX.mat('wood', 0x6b5a45, { world: 1.2 })); boards.position.set(0, 1.45, -1.23); g.add(boards);
  scene.add(g);
  return { g, fries, boards, sign };
})();

// Last Call floodlights: on for the final minute of a shift. Playthrough 5 A8: at 420 with distance decay the near
// grass (20-25 m from the masts) took ~6× the sun's light and read neon lime from 1:30; with no decay, FLOOD_I each
// is a warm lift about the dusk sun's level where all three overlap, near and far alike.
const FLOOD_I = 0.7;
const floods = [-14, 0, 14].map(x => {
  const l = new THREE.SpotLight(0xfff1c8, 0, 140, 0.55, 0.4, 0);
  l.position.set(x, 14, 8); l.target.position.set(x * 0.6, 0, -55);
  scene.add(l, l.target);
  return l;
});

// Crew bays: orange mats with a little flag, for hitting balls at the cart.
for (const b of BAYS) {
  const mat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 1.8), TEX.mat('turf', 0xd9822b));
  mat.position.set(b.x, 0.025, b.z); mat.receiveShadow = true; scene.add(mat);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6), lambert(0xeeeeee));
  pole.position.set(b.x - 0.9, 0.8, b.z + 0.9); scene.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.35), new THREE.MeshLambertMaterial({ color: 0xff7a1a, side: THREE.DoubleSide }));
  flag.position.set(b.x - 0.6, 1.45, b.z + 0.9); scene.add(flag);
}

// The wash station: a pressure washer on a cart-sized concrete pad, with a hose reel.
{
  const st = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.BoxGeometry(5, 0.06, 4), TEX.mat('concrete', 0x9c9a93, { world: 2.5, bump: 1 }));
  pad.position.set(-3.2, 0.03, 0); pad.receiveShadow = true; st.add(pad);
  const unit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.6), lambert(0x2f6fbf));
  unit.position.y = 0.4; unit.castShadow = true; st.add(unit);
  const reel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 20), lambert(0xf2c94c));
  reel.position.set(0, 1.0, 0); reel.rotation.y = Math.PI / 2; st.add(reel);
  st.position.set(WASH.STATION.x, 0, WASH.STATION.z);
  scene.add(st);
}

// Spray: a short-lived stream of droplets from the wand along where I'm looking.
const SPRAY_N = 90;
const sprayGeo = new THREE.BufferGeometry();
sprayGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPRAY_N * 3), 3));
const sprayPts = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ color: 0xdff4ff, size: 0.07, transparent: true, opacity: 0.85 }));
sprayPts.frustumCulled = false;
scene.add(sprayPts);
const drops = Array.from({ length: SPRAY_N }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
let dropNext = 0;

// ---------------------------------------------------------------- the cart
// Both carts face -Z. Gary and the classic setting use a simple driver.
function cartDriver(parent, simple) {
  const driver = new THREE.Group();
  driver.visible = false;
  parent.add(driver);
  if (!simple) return { driver };
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.55, 4, 10), lambert(0xffffff));
  torso.position.set(0, 1.35, 0.2); driver.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10), lambert(0xf1c9a5));
  head.position.set(0, 1.9, 0.2); driver.add(head);
  return { driver, torso };
}

function regionalCart() {
  const g = new THREE.Group();
  const white = lambert(0xf2efe6), dark = lambert(0x2b2b30), green = lambert(0x2e7d4f);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 2.4), white);
  body.position.y = 0.55; body.castShadow = true; g.add(body);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.25, 0.7), green);
  hood.position.set(0, 0.88, -0.85); g.add(hood);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 0.6), dark);
  seat.position.set(0, 0.88, 0.25); g.add(seat);
  const wheels = [];
  for (const [x, z] of [[-0.72, -0.8], [0.72, -0.8], [-0.72, 0.85], [0.72, 0.85]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 14), dark);
    w.rotation.z = Math.PI / 2; w.position.set(x, 0.3, z); w.castShadow = true; g.add(w); wheels.push(w);
  }
  // Whoever's driving.
  const { driver, torso } = cartDriver(g, true);
  const v = { g, body, hood, wheels, seat, driver, torso };
  dressCart(v);
  scene.add(g);
  return v;
}

function buildCart() {
  const chassis = crewChassis();
  const { g, model } = chassis;
  const cage = cartCage(); model.add(cage);
  // Gang reels out front: one bank of discs, rebuilt when the tier changes.
  const reels = new THREE.Group(); reels.position.set(0, 0.28, -CART.REEL_AHEAD); g.add(reels);
  // The hopper behind the seat; its white fill rises with the load.
  // Owner playtest 3 §5.3: the hopper and its fill hang on a hinge at the back edge, so it can tip at the return.
  const tipper = new THREE.Group(); tipper.position.set(0, 0.8, 1.35); g.add(tipper);
  tipper.add(cartHopper());
  const fill = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1, 0.54), lambert(0xf4f1e8));
  fill.position.set(0, 0, -0.3); fill.scale.y = 0.001; tipper.add(fill);
  const loadTop = hopperLoad();
  loadTop.position.z = -0.3; loadTop.visible = false; tipper.add(loadTop);
  const { driver, torso } = cartDriver(model, CLASSIC);
  const sensor = roofSensor(); model.add(sensor.g);
  scene.add(g);
  return { ...chassis, reels, fill, loadTop, tipper, tipK: 0, driver, torso, cage, reelWidth: 0, flash: 0, sensor };
}
function setReels(c, width) {
  if (c.reelWidth === width) return;
  c.reels.clear();
  c.reels.add(cartReel(width));
  if (c.rail) c.g.remove(c.rail);
  c.rail = reelRail(width);
  c.rail.position.z = c.reels.position.z;
  c.g.add(c.rail);
  c.reelWidth = width;
}
// Gary from Regional: a white cart flying a Dimples pennant.
let garyView = null;
const garyPose = { x: 60, z: 14, yaw: 0 };
function classicGary() {
  const v = regionalCart();
  v.body.material = lambert(0xffffff);
  v.driver.visible = true; v.torso.material.color.set(0x2b3a67);      // navy blazer
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6), lambert(0xcccccc));
  pole.position.set(0.6, 1.6, 1.0); v.g.add(pole);
  const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.35), new THREE.MeshBasicMaterial({ color: 0x1d4d2f, side: THREE.DoubleSide }));
  pennant.position.set(0.9, 2.2, 1.0); v.g.add(pennant);
  const dimples = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  dimples.position.set(0.9, 2.2, 1.005); v.g.add(dimples);
  // Round 6 #5: a hat and a right arm, so he can salute a full huddle (v.salute: 1 → 0 over a second).
  v.hat = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 0.12, 12), lambert(0x1d4d2f));
  v.hat.position.set(0, 2.08, 0.2); v.driver.add(v.hat);
  v.arm = new THREE.Group(); v.arm.position.set(-0.3, 1.6, 0.2); v.driver.add(v.arm);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.42, 3, 8), lambert(0x2b3a67));
  arm.position.y = -0.27; v.arm.add(arm);
  return v;
}
function buildGary() {
  const v = CLASSIC ? classicGary() : regionalRoadster();
  if (!CLASSIC) scene.add(v.g);
  // Owner playtest 3 §6.1/6.3: his nameplate ("GARY · REGIONAL MANAGER" on his first visit day, "GARY" after) and his
  // speech bubble (while a Rat chats to him). World sprites: +2 draw calls, only while he's on site.
  v.plate = textSprite({ w: 512, scale: 2.6, bg: 'rgba(20,16,32,0.7)', fg: '#ffffff' }); v.plate.sprite.position.y = CLASSIC ? 2.6 : 2.85; v.g.add(v.plate.sprite);
  v.bubble = textSprite({ w: 512, scale: 2.6, bg: '#fbf6e8', fg: '#2a2418', italic: true }); v.bubble.sprite.position.y = 3.15; v.bubble.sprite.visible = false; v.g.add(v.bubble.sprite);
  v.bubbleEnd = 0;   // seconds left of "Right, then."
  v.salute = 0;
  v.notes = 0;     // council round 8 #2: a stall, "taking notes": the same arm up as a clipboard for GARY.STALL s
  return v;
}
// The fleet (council round 4): one view per cart the crew owns, each { ...buildCart(), pose } (mesh, reels, mud, flash).
const cartViews = [];
const cartPose = { x: CART.PARK.x, z: CART.PARK.z, yaw: CART.PARK.yaw, v: 0 };  // where I draw the first cart (cartViews[0].pose)
const pendingCart = new Set();      // balls my cart scooped that the server hasn't confirmed
const crewCarts = () => crew.carts ?? (crew.cart ? [crew.cart] : []);   // the snapshot's carts (or the legacy single cart)
let engine = null;

// ---------------------------------------------------------------- balls
// Every ball on the field is one instance of one mesh: hundreds of balls, one draw call.
const ballMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(SIM.BALL_R, 12, 8), lambert(0xffffff), SIM.MAX_BALLS + 64);   // tinted per instance by kind
ballMesh.setColorAt(0, new THREE.Color(0xf4f1e8));   // allocate instance colours up front
const glowMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(SIM.BALL_R, 12, 8),
  new THREE.MeshBasicMaterial({ color: 0x9dff6a }), SIM.MAX_BALLS + 64);   // glow balls (Last Call): worth ×2
glowMesh.frustumCulled = false; glowMesh.count = 0; scene.add(glowMesh);
const squareMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(SIM.BALL_R * 1.7, SIM.BALL_R * 1.7, SIM.BALL_R * 1.7), lambert(SQUARE_HINT.COLOR), 400);
squareMesh.frustumCulled = false; squareMesh.count = 0; scene.add(squareMesh);
const KIND_COLOR = { range: 0xf4f1e8, lead: 0x7d8790, gold: 0xffc928, splitter: 0x8fd3ff, bouncy: 0xb36bff, square: 0xf4f1e8,
  souvenir: 0xff4f9a, hazard: 0x8cff1a, hazwet: 0x3fd8ff };   // round 11: Stadium souvenirs; County hazards (hazwet: sprayed, views/county.js)
const kindColor = {}; for (const [k, c] of Object.entries(KIND_COLOR)) kindColor[k] = new THREE.Color(c);
ballMesh.castShadow = true;
ballMesh.frustumCulled = false;
ballMesh.count = 0;
scene.add(ballMesh);
const balls = new Map();            // id -> { id, x, y, z, vx, vy, vz, rest, acc, hidden }
const pending = new Set();          // ball ids I grabbed that the server hasn't confirmed yet

function addBall(b) {
  if (balls.has(b.id)) return;
  balls.set(b.id, { ...b, acc: 0, hidden: false, ...(b.life ? { until: performance.now() + b.life * 1000 } : {}) });   // fb4 eggs: when an egg goes
}
function removeBall(id) {
  balls.delete(id);
  pending.delete(id);
}
const ballM = new THREE.Matrix4(), ballQ = new THREE.Quaternion(), ballP = new THREE.Vector3(), ballS = new THREE.Vector3();
// Gold balls get a beacon: a soft pillar of light you can see from the stand.
const beaconMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.35, 9, 10, 1, true).translate(0, 4.5, 0),
  new THREE.MeshBasicMaterial({ color: 0xffd54a, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 8);
beaconMesh.frustumCulled = false; beaconMesh.count = 0; scene.add(beaconMesh);
// Council round 11 8.11 (A #9): balls vanished at dusk. From T−90 a resting ball past DUSK_BALL.FAR m from the camera
// draws ×1.25, and the ball material gets an emissive lift of 0.35 (material-wide: no new draw call, no per-instance
// shader), so the closing scramble is a hunt you can see.
// Owner feedback (look lane): the lift now ramps in with the sky (lookrules.js), and from the cart it is stronger and every
// resting ball past 4 m grows, so balls read at sunset from the chase camera. Rules and numbers: lookrules.js.
let duskLift = -1;
const oneBeamAt = { x: 0, z: 0, carried: null };   // council round 12 #3a: huddlerules.js oneBeam's out object
function drawBalls() {
  let i = 0, g = 0, q = 0, beacons = 0;
  const level = crew?.phase === 'shift' ? duskLevel(skyK(crew.today, crew.shiftT / crew.shiftSecs), (crew.shiftSecs ?? 0) - (crew.shiftT ?? 0)) : 0;
  const db = duskBall(level, driving()), dusk = db.scale > 1, lift = liftStep(db.lift);
  if (lift !== duskLift) { duskLift = lift; ballMesh.material.emissive.setScalar(lift); squareMesh.material.emissive.setScalar(lift); }
  const cx = camera.position.x, cz = camera.position.z, far2 = db.farM * db.farM;
  // Council round 12 #3a (builder 3): Ball No. 1's gold beam takes the first beacon instance: 25 m on the ball while it's
  // down, a 4 m pillar over its carrier (drawn where I see them) while it's carried. No new draw call.
  const ob = oneBeam(crew, balls.values(), oneBeamAt);
  if (ob) {
    const o = ob.carried && ob.carried !== me.id ? others.get(ob.carried)?.g?.position : null;
    const ox = ob.carried === me.id ? me.x : o ? o.x : ob.x, oz = ob.carried === me.id ? me.z : o ? o.z : ob.z;
    const r = oneBeamScale(!!ob.carried, performance.now() / 1000);
    ballM.compose(ballP.set(ox, ob.carried ? ONE_BEAM.CARRY_Y : 0, oz), ballQ, ballS.set(r, ob.carried ? ONE_BEAM.CARRY_SY : ONE_BEAM.SY, r));
    beaconMesh.setMatrixAt(beacons++, ballM);
  }
  eggList.length = 0;
  for (const b of balls.values()) {
    if (b.hidden || b.kind === 'one' || i >= ballMesh.instanceMatrix.count) continue;   // Ball No. 1 is drawn by ending.js
    if (b.kind === 'egg') { eggList.push(b); continue; }   // fb4 eggs: drawn by eggs.js
    // A real ball is sub-pixel past ~40 m; grow far ones so the field reads as dots.
    const s = Math.max(1, Math.hypot(b.x - me.x, b.z - me.z) / 25) * (b.kind === 'glow' ? 1.3 : 1)
      * (dusk && b.rest && (b.x - cx) * (b.x - cx) + (b.z - cz) * (b.z - cz) > far2 ? db.scale : 1);
    if (b.rest && b.y > 0 && b.y < 0.14 && (b.x - cx) ** 2 + (b.z - cz) ** 2 < 144)
      shade.ball(b.x, b.z, SIM.BALL_R * s);
    ballM.compose(ballP.set(b.x, b.y, b.z), ballQ, ballS.set(s, s, s));
    if (b.kind === 'glow') glowMesh.setMatrixAt(g++, ballM);
    else if (b.kind === 'square') { if (q < squareMesh.instanceMatrix.count) squareMesh.setMatrixAt(q++, ballM); }
    else { ballMesh.setColorAt(i, kindColor[b.kind] ?? kindColor.range); ballMesh.setMatrixAt(i++, ballM); }
    if ((b.kind === 'gold' || b.kind === 'souvenir') && b.rest && beacons < 8) {   // round 11: a souvenir's gold ring
      const pulse = 1 + 0.08 * Math.sin(performance.now() / 300 + beacons);
      ballM.compose(ballP.set(b.x, 0, b.z), ballQ, ballS.set(pulse, 1, pulse));
      beaconMesh.setMatrixAt(beacons++, ballM);
    }
  }
  beaconMesh.count = beacons; beaconMesh.instanceMatrix.needsUpdate = true;
  glowMesh.count = g; glowMesh.instanceMatrix.needsUpdate = true;
  squareMesh.count = q; squareMesh.instanceMatrix.needsUpdate = true;
  if (ballMesh.instanceColor) ballMesh.instanceColor.needsUpdate = true;
  ballMesh.count = i;
  ballMesh.instanceMatrix.needsUpdate = true;
  eggs.draw(eggList, me, performance.now());   // fb4 eggs: returns at once with none out
}
function clearBalls() { for (const id of [...balls.keys()]) removeBall(id); }

// ---------------------------------------------------------------- carrying gear
let gearLevel = -1;
const myGear = new THREE.Group();   // my own picker, placed in the world at my feet each frame
scene.add(myGear);
const fpGear = new THREE.Group();   // hand-held gear, hung off the camera so it sits in view
camera.add(fpGear);
scene.add(camera);
const knifeView = createKnifeView(camera);   // fb2-washer: the knife, on the left (fb4-knife2: the standard knife or the karambit)
let packAt = -1e9;   // when the backpack arrived (its hint shows for a while)
let handAt = -1e9;   // fb4-tools: when I last changed my hand slot (the knife's hint shows for a moment)
// fb4-tools: what a Rat's hand slot shows: their gear tier (collection), 'wand', 'knife' or 'none' (empty hands).
const heldOf = (hand, gear, knife) => { const s = handShows(hand, knife); return s === 'gear' ? gear ?? 0 : s; };
const myHeld = () => heldOf(me.hand, me.gear, my.knife);
const collectors = new Map();
const carryFx = carryMotion(scene, camera, perf.low, () => SET.get().reduceMotion);
const pulse = carryPulse();
function tactile(bank = false) {
  if (vr.presenting && (SET.get().reduceMotion || vr.buzz(bank ? 0.7 : 0.35, bank ? 90 : 35, bank))) return;   // no VR controller (a pad on a PC headset): the pad rumbles below
  if (lastInput === 'pad' && pad && !SET.get().reduceMotion) pulse(navigator.getGamepads?.()?.[pad.index], performance.now(), bank);
}
let displayLoad = 0;
let activeCollector = null;
let washer = null, stride = 0, carrySwing = 0;
function setMyGear(level) {
  myGear.clear(); fpGear.clear();
  activeCollector = null;
  if (level === 'wand') fpGear.add(washer ??= washerTool());
  else if (level >= 1 && level <= 3) {
    if (!collectors.has(level)) {
      const tool = level === 1 ? retriever() : collector(level);
      if (level === 3) tool.grip = pickerGrip(tool.root);
      collectors.set(level, tool);
    }
    activeCollector = collectors.get(level);
    (level === 3 ? myGear : fpGear).add(activeCollector.root);
  }
  carryFx.equip(level, activeCollector);
  gearLevel = level;
}

// ---------------------------------------------------------------- crew mates
const others = new Map();           // id -> { g, to: {x, z, yaw}, down }

const tagTmp = new THREE.Vector3();
// A one-line world sign whose text can change (Gary's plate and bubble): redrawn only when the text does.
function textSprite({ w = 512, scale = 2.6, bg, fg, italic = false }) {
  const c = document.createElement('canvas'); c.width = w; c.height = 64;
  const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(scale, scale * 64 / w, 1); sprite.renderOrder = 10;
  let shown = null;
  return { sprite, set(text) {
    if (text === shown) return;
    shown = text;
    x.clearRect(0, 0, w, 64);
    x.font = `${italic ? 'italic ' : ''}600 32px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const tw = Math.min(w - 16, x.measureText(text).width + 40);
    x.fillStyle = bg; x.beginPath(); x.roundRect((w - tw) / 2, 8, tw, 48, 18); x.fill();
    x.fillStyle = fg; x.fillText(text, w / 2, 33, w - 40);
    tex.needsUpdate = true;
  } };
}
function nameTag(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.font = '800 33px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const width = Math.min(248, Math.ceil(x.measureText(text).width) + 52);
  const left = (256 - width) / 2;
  x.fillStyle = '#103d38'; x.beginPath(); x.roundRect(left, 6, width, 52, 21); x.fill();
  x.fillStyle = color; x.beginPath(); x.arc(left + 19, 32, 9, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#fff9e6'; x.fillText(text, 137, 33, width - 46);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  s.scale.set(1.6, 0.4, 1); s.renderOrder = 10;
  // Up close a tag would fill the screen (playtest 3: a teenager at the next bay): hide it within 3 m.
  s.onBeforeRender = (r, sc, cam) => { s.material.opacity = Math.min(1, Math.max(0, (s.getWorldPosition(tagTmp).distanceTo(cam.position) - 2.5) / 1.5)); };
  return s;
}

function workerLook(p) {
  const seed = [...p.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
  return { seed, staff: true, shirt: parseInt(p.color.slice(1), 16), hat: lookHex(p.look?.hat) ?? undefined, vest: lookHex(p.look?.vest) ?? undefined, pocket: !CLASSIC, low: perf.low };
}

function addMate(p) {
  const g = new THREE.Group();
  const person = buildPerson(workerLook(p));
  const body = person.root;
  g.add(body);
  const tag = nameTag(p.name, p.color); tag.position.y = (body.userData.height ?? 1.8) + 0.35; g.add(tag);
  if (p.helper) { body.scale.setScalar(0.88); tag.position.y -= 0.2; }
  const badges = p.helper ? null : createBadgeRow();   // wave 4: the leader badges, over the name
  if (badges) { badges.group.position.y = tag.position.y + 0.38; g.add(badges.group); }
  g.position.set(p.x, 0, p.z); body.rotation.y = p.yaw ?? 0;   // facing their way from the first frame: the turn is eased now
  scene.add(g);
  others.set(p.id, { g, body, person, tag, badges, gear: null, gearLevel: -1, helper: !!p.helper, lookKey: lookKeyOf(p), to: { x: p.x, z: p.z, yaw: p.yaw }, down: 0, last: { x: p.x, z: p.z } });
}
let canGeo = null, canMat = null;
// What a crewmate is carrying: the bucket and tube are held; the push picker rolls ahead.
function setMateGear(o, level) {
  if (o.gearLevel === level) return;
  o.gearLevel = level;
  o.person.setCarry(level === 'wand' || level === 'knife' || level === 'karambit' ? level : level === 1 ? 'tube' : level === 2 ? 'bucket' : level === 3 ? 'picker' : 'none');   // fb4-knife2: the crew's knife tier picks the model
  if (o.gear) { o.body.remove(o.gear); o.gear = null; o.drum = null; }
  if (level !== 'wand' && level >= 3) { o.gear = pushPicker(); o.drum = o.gear.getObjectByName('drum'); o.body.add(o.gear); }
}
const lookKeyOf = p => (p.look ? (p.look.hat ?? '') + '|' + (p.look.vest ?? '') : '');   // round 11: a new look rebuilds the mate
function removeMate(id) {
  const o = others.get(id);
  if (!o) return;
  scene.remove(o.g);
  o.tag.material.map.dispose();
  o.tag.material.dispose();
  releasePerson(o.person);
  others.delete(id);
}

// ---------------------------------------------------------------- me
const me = { id: null, x: SIM.SPAWN.x, z: SIM.SPAWN.z, yaw: Math.PI / 2, pitch: -0.2, pocket: 0, down: 0, placed: false };
const vr = createVR({ renderer, camera, scene, me, fpGear, menu: () => menuRoot() ?? document.querySelector('#story-card.on, #daybeats:not(.hidden)'), settings: SET.get, cine: () => !!r2?.revealing, seat: () => driving() ? myPose() : null, swing: { on: () => swing.enabled, strike: s => { armLoft = 0.3; swing.strikeBy(s); armLoft = null; } }, shop: () => toggleStore(true), pour: () => { const id = ['deposit', 'tube', 'fieldret'].find(canDo); if (id) ACTS[id].press(); return !!id; }, swap: () => { if (playing() && !r2?.cctvOn) cycleHand(); }, knife: () => ACTS.slash.can() && ACTS.slash.press() /* the use table's own knife entry, and nothing else on it */, search: location.search, onEnd: () => resize() });   // ?vr: the headset (vr.js)
let crew = { phase: 'lobby', day: 1, shiftT: 0, shiftSecs: SIM.SHIFT_SECS, cash: 0, players: [] };
let link = null, seat = null, report = null, paused = false;
const nameOf = id => crew.players.find(p => p.id === id)?.name ?? 'Someone';
const recap = createRecap({ link: () => link, crew: () => crew, report: () => report, me });   // round 11 (builder "today")

function onMsg(m) {
  if (m.k === 'welcome') {
    me.id = m.you;
    clearBalls();
    for (const b of m.balls) addBall(b);
    report = m.report;
    applySnapshot(m.s);
    const mine = m.s.players.find(p => p.id === me.id);
    if (mine && !me.placed) { me.x = mine.x; me.z = mine.z; me.yaw = mine.yaw; me.placed = true; }
    $('code').textContent = m.code;
    document.body.classList.toggle('test-crew', !!m.s.test);   // round 11: the TEST CREW tag (skip ahead)
    if (crew.phase !== 'report') sayer.open();   // a rejoin: nothing replays (the PA card never re-queues), nothing stays locked
    r2?.rejoin(report);   // hotfix: a rejoin into the ending report gets its end card back
    if (!m.s.test) recap.welcome(m);   // round 11: a saved crew coming back sees "Previously on Range Rat" (not a skip-ahead test crew: that night was the bots')
    showPhase();
  } else if (m.k === 'tick') {
    for (const e of m.ev) onEvent(e);
    applySnapshot(m.s);
  } else if (m.k === 'ack') {
    for (const id of m.denied ?? []) { carryFx.reject(id); const b = balls.get(id); if (b) b.hidden = false; pending.delete(id); pendingCart.delete(id); }
  }
}

// Round 11, builder "feel": the sweep's word, the bank rattle, the warm tray and the bar's cold mugs.
function feelEvent(e) {
  if (e.t === 'sweep') (e.by === me.id ? m => say('TOAST', m, { key: 'sweep' }) : feed)(e.by === me.id ? (e.bonus ? 'Clean sweep! +1% Hustle.' : 'Clean sweep!') : `${nameOf(e.by)}: clean sweep!`);
  else if (e.t === 'cash' && e.n >= SFX.RATTLE.FROM && e.kind !== 'helper' && e.kind !== 'machine') SFX.rattle(e.n);
  else if (e.t === 'tray') { if (!e.on && e.by === me.id) toast('You carried a hot dog out. Crew fed.', 2); else if (e.on && e.by === me.id) toast(`Spare dog on the warm tray (${e.n}).`, 1.6); }
  else if (e.t === 'deckCold' && e.by === me.id) toast(`On the bar, cold (${e.n}). The next order takes it.`, 1.8);
}
function onEvent(e) {
  r2?.onEvent(e);
  views?.onEvent(e);
  if (e.t === 'story') storyCard.add(e.id);   // round 12: once per crew, the server decides when
  if (e.t === 'dragon') flyDragon(e);   // fb4 dragon: the daily fly-by, the server's moment
  if (e.t === 'dragonwarn') warnDragon(e);   // fb4 eggs: its growl over the hills, DRAGON.WARN s before
  if (e.t === 'badge' && crew.players.filter(p => p.online).length > 1 && once.today('badge:' + e.id)) feed(gainNote(e.id, e.by === me.id ? 'You' : nameOf(e.by)), crew.players.find(p => p.id === e.by)?.color);   // wave 4: a badge changed hands (the feed, never the centre)
  if ((e.t === 'cash' && e.n > 0) || (e.t === 'washed' && e.id != null)) {
    const earner = others.get(e.by);
    if (earner) earner.person.joy = 1;
  }
  feelEvent(e);
  fun.event(e);   // wave 3: the till, the goal's confetti, the haul's coins
  if (e.t === 'deckFall') onDeckFall(e);   // council round 10 #4: the Deck Cam (views/deck.js plays the fall)
  if (e.t === 'tube' && e.id === me.id) {
    const field = FIELD_RETURNS.find(r => r.id === e.at);
    const target = field ? new THREE.Vector3(field.x, FIELD_RETURN.H - 0.27, field.z + FIELD_RETURN.D / 2)
      : new THREE.Vector3(TUBE.BOX.x, 0.63, TUBE.BOX.z + 0.28);
    carryFx.bank(e.n ?? me.pocket, target);
    tactile(true);
  }
  if (e.t === 'tube' && e.at) { fieldReturns.thunk(); fieldReturns.whoosh(e.at, e.n ?? 8, camera.position); }   // round 11: the batch whooshes home   // council round 10 §C: a pocket went in a field return
  if (e.t === 'auto') { if (e.by === me.id) toast(e.mode === 'harvest' ? 'WayMow: harvesting.' : 'WayMow: lapping the Track.', 2); else feed(`${nameOf(e.by)} set the cart to ${e.mode}`); }
  if (e.t === 'waymow') feed(e.name ? `A WayMow cart waits politely for ${e.name}.` : 'A WayMow cart waits politely.');   // fb4-auto
  if (e.t === 'clockout' && e.on && e.by !== me.id && e.of > 1) feed(`${nameOf(e.by)} wants to clock out (${e.n} / ${e.of}). Hold ${B('call')} to agree.`);
  if (e.t === 'poach') board.rivalTick('−5 %', 3);   // round 14 #5b (builder 3's hand-off): SITE 13's red tick, 3 s
  if (e.t === 'dispatch') { if (e.by === me.id) { toast('Drones, here!', 2); } else feed(`${nameOf(e.by)}: "Drones, here!"`); dispatchRing.show(e); }
  switch (e.t) {
    case 'spawn': addBall({ id: e.id, x: e.x, y: e.y, z: e.z, vx: e.vx, vy: e.vy, vz: e.vz, rest: false, kind: e.kind, curve: e.curve ?? 0, ...(e.no ? { no: e.no } : {}), ...(e.slow ? { slow: e.slow } : {}), ...(e.life ? { life: e.life } : {}) }); if (e.kind === 'egg') eggDropped(); else if (e.kind !== 'one') customerSwing(e.x, e.y, e.z); break;   // fb4-finale: a giant's number and its slow fall
    case 'sink': {
      let b = balls.get(e.id);
      if (!b) { addBall({ id: e.id, x: e.x, y: bedAt(e.x, e.z), z: e.z, vx: 0, vy: 0, vz: 0, rest: true, kind: e.kind }); b = balls.get(e.id); }
      Object.assign(b, { x: e.x, z: e.z, y: bedAt(e.x, e.z), vx: 0, vy: 0, vz: 0, rest: true, sunk: true, drifting: false, drift: null });
      break;
    }
    case 'dive': {
      if (e.id === me.id) toast(e.on ? (e.creek ? 'Under the creek. Grab balls before your air runs out.' : 'Under the pond. Grab balls before your air runs out.') : 'Surfaced. Bank what you found.', 2);
      const who = e.id === me.id ? me : crew.players.find(p => p.id === e.id);
      if (who && crew.pond?.unlocked) e.on ? scuba.plunge(who.x, who.z, e.id === me.id) : scuba.surface(who.x, who.z, { mine: e.id === me.id, bag: e.bag ?? 0 });
      break;
    }
    case 'sent': {
      e.id === me.id ? toast(`Sent up: ${e.n}.`, 1.6) : feed(`${nameOf(e.id)} sent up ${e.n}`); SFX.scoop();
      const who = e.id === me.id ? me : crew.players.find(p => p.id === e.id);
      if (who) scuba.sendBag(who.x, who.z);   // round 6 #9: the net bag climbs the line to the dock
      break;
    }
    case 'hauled': e.id === me.id ? toast(`Hauled up: ${e.n}. Bank them at the return.`, 2) : feed(`${nameOf(e.id)} hauled up ${e.n}`); SFX.scoop(); break;
    case 'thunk': SFX.bonk(); break;
    case 'treasure':
      if (e.phase === 'carried') (e.by === me.id ? toast : feed)(`${e.by === me.id ? 'You have' : nameOf(e.by) + ' has'} ${TREASURE_BY_ID[e.id]?.name ?? 'something'}. Take it to the return.`, 3);
      if (e.phase === 'sunk') feed(`Something glints in the Deep End: ${TREASURE_BY_ID[e.id]?.name ?? 'an item'}`);
      if (e.phase === 'banked') {
        SFX.jackpot(); scuba.reveal(e.id);   // round 6 #9: its slot in the case spins under a sparkle
        const t = TREASURE_BY_ID[e.id];
        toast(`Recovered: ${t?.name ?? 'an item'}. ${t?.blurb ?? ''} Finder's fee ${money(e.fee ?? 0)}, as a gesture.`, 6);
      }
      break;
    case 'chest': {   // fb2-dive: Gary's Grotto pays the whole crew
      SFX.jackpot();
      if (!chestCheck.isOpen) toast(`${e.name}: ${money(e.fee ?? 0)} for the crew`, 5);   // fb4 chest: the overlay shows the pay itself
      if (e.by !== me.id) feed(`${nameOf(e.by)} opened the chest`);
      break;
    }
    case 'chestcheck': if (e.by !== me.id) feed(`${nameOf(e.by)} is rolling for the chest`); break;   // fb4 chest
    case 'gasp':
      SFX.bonk();
      if (e.id === me.id) { me.placed = false; toast('Out of air! Your bag spilled.', 3); }   // the server put us on the dock: take its position
      else feed(`${nameOf(e.id)} ran out of air`);
      break;
    case 'rest': { const b = balls.get(e.id); if (b) { b.x = e.x; b.z = e.z; b.y = SIM.BALL_R; b.vx = b.vy = b.vz = 0; b.rest = true; b.drifting = false; b.drift = null; if (b.kind === 'egg' && !b.landed) eggLanded(b); } break; }
    case 'drift': {   // the server's word on a ball floating down the creek
      const b = balls.get(e.id);
      if (b) Object.assign(b, { drifting: true, rest: false, vx: 0, vy: 0, vz: 0, y: SIM.BALL_R, drift: { branch: e.branch, s0: e.s0, v: e.v, s: Math.max(e.s0, b.drift?.s ?? e.s0), ...(e.snag != null ? { snag: e.snag } : {}) } });
      break;
    }
    case 'snag': {   // council round 10 #5: on the creekbed, divers only (the glint shows it)
      const b = balls.get(e.id);
      if (b) Object.assign(b, { x: e.x, y: e.y, z: e.z, vx: 0, vy: 0, vz: 0, rest: true, drifting: false, creek: true });
      break;
    }
    case 'mower':
      mowe.event(e); moweEvent(e);   // council round 11 #1 (builder 1): the boss's phases (one centre line each, once a fight)
      break;
    case 'moweHit': case 'moweShove': case 'moweTarget': case 'moweYank': mowe.event(e); break;
    case 'moweLaser': case 'moweCough': case 'moweHalf': case 'moweStage': mowe.event(e); moweEvent(e); break;   // the laser's beep and zap, the cough's line, the half-clean line
    case 'moweWhistle': mowe.event(e); moweEvent(e); break;   // round 13 #5c: the whistle's sound and its feed line
    case 'moweBank': SFX.scoop(); moweEvent(e); break;   // the tame pet banks at a return: THUNK (the Board said BRINGING n HOME)
    case 'rake':
      for (const m of e.moves ?? []) { const b = balls.get(m.id); if (b) { b.x = m.x; b.z = m.z; b.y = SIM.BALL_R; b.vx = b.vy = b.vz = 0; b.rest = true; } }
      break;
    case 'honk': if (!e.tame || Math.hypot((crew.mower?.x ?? 1e3) - me.x, (crew.mower?.z ?? 1e3) - me.z) < 25) SFX.horn('mower'); break;   // the tame pet's beep is a local one
    case 'garyFed': (e.by === me.id ? toast : feed)(GARY_LINE, 3); break;
    case 'freehelper': if (!fightMuted(crew.mower)) feed(`${e.name} has clocked in to pick up balls. Paid in pizza.`); break;
    case 'custwait': if (playing()) feedOften('custwait', `A customer is waiting for a clean mat (Mat ${e.mat + 1}).`, () => 'Customers are waiting for clean mats.'); break;
    case 'refuse': if (playing() && !fightMute.refuse(crew.mower)) feedOften(...(e.why === 'nobucket' ? ['nobucket', 'No buckets. A customer left.', n => `No buckets. ${n} customers left.`] : ['mat', `A customer gave up on Mat ${e.mat + 1} and left. Hose the mats!`, n => `${n} customers left over dirty mats. Hose them!`])); break;
    case 'bucket': ballReturn.bucketIn(e.by); if (e.by === me.id) SFX.scoop(); break;   // owner playtest 3 §3.3: a bucket you filled dropped in
    case 'accuracy': {   // fb-golf: a free range ball landed near a flag (golfrules.js)
      board.floatText(e.x, 1.6, e.z, `+${money(e.cash)} ${e.label}`, '#ffd54a');
      if (e.by === me.id) { SFX.cash(); if (!accTold) { accTold = true; toast('Close to a flag pays a little', 3); } }   // the one tip, once
      break;
    }
    case 'gone':
      if (balls.get(e.id)?.kind === 'egg') eggGone(e, balls.get(e.id));   // fb4 eggs: grabbed, or its time ran out
      if (pendingCart.delete(e.id)) { SFX.scoop(); tactile(); }
      removeBall(e.id);
      break;
    case 'cash':
      floatPay(e);
      if (e.by === me.id && (e.deposit || e.kind === 'cart')) {
        if (e.deposit) carryFx.bank(e.n);
        tactile(true);
      }
      if (e.n > 0) ballReturn.banked(e.n);   // owner layout: they roll down the pipe to the bank
      if (e.by === me.id && !e.target) SFX.cash(e.n);   // round 14 6.5: the cash HUD's pop says it (no centre toast)
      break;
    case 'enthusiasm':
      SFX.ping();
      if (e.stall) {   // council round 8 #2: a crew ball stalls him for GARY.STALL s (3 a visit)
        if (garyView) garyView.notes = GARY.STALL;
        if (e.by === me.id) toast(GARY_STALLED, 2.5); else feed(`${nameOf(e.by)} stalled Gary. He's taking notes.`, 2.5);
      } else (e.by === me.id ? toast : feed)(e.by === me.id ? 'DING. Gary has noted your enthusiasm.' : `${nameOf(e.by)} hit Gary's cart. Gary has noted their enthusiasm.`, 2.5);
      break;
    case 'ping': {
      SFX.ping();
      if (cartViews[e.cart ?? 0]) cartViews[e.cart ?? 0].flash = 1;   // each cart pings on its own
      if (!e.prize) break;
      SFX.jackpot();
      const who = e.by === me.id ? 'You' : nameOf(e.by);
      toast(e.prize === 'jackpot' ? `PING! ${who} hit the cart. JACKPOT: ${e.n} balls hoovered up`
        : e.prize === 'boost' ? `PING! ${who} hit the cart. TURBO for ${CART.BOOST_SECS} seconds`
        : `PING! ${who} hit the cart. Balls are worth ×${e.mult} for the rest of the day`, 3);
      break;
    }
    case 'board': break;
    case 'gary':
      // Playthrough 4 A17: no seconds in the warning (solo's is longer), and no "stay out of his way" while stall lines are up.
      if (e.phase === 'warn') { SFX.horn('gary'); garyGate.reset(); say('ALERT', "Gary's coming: clean up, then huddle.", { key: 'gary' }); garySays = { text: garyHello(crew.venue), t: Infinity, near: false, pop: 0 }; }   // round 12: his hello, in his bubble (council round 11 8.9: his whole wait)
      // Council round 14 6.4 (builder 4): the drive's line only when it can hold its 3 s (nothing at ALERT up or queued),
      // else it's skipped (it was up < 1 s)
      else if (!sayer.centre.busy(PRI.ALERT)) say('ALERT', Object.values(crew.mods?.nudge ?? {}).includes('gary:stall') ? "Gary's driving. Ping him or huddle." : 'Gary is inspecting. Stay out of his way.', { key: 'gary', secs: Math.max(SAY.SECS.ALERT, GARY_LINES.INSPECT_HOLD) });
      break;
    case 'garyChat':   // §6.3: no PA, no centre text: the chatter's feed line, and his "Right, then." when it ends
      if (e.on && e.by === me.id) feed(CHAT_FEED);
      if (!e.on && garyView) garyView.bubbleEnd = 1;
      break;
    case 'garyIntro':   // §6.1: he lifts his clipboard at the crew as he passes the return
      if (e.phase === 'wave' && garyView) garyView.notes = GARY.STALL;
      break;
    case 'check': {
      const names = { sign: 'Sign', mats: 'Mats', cart: 'Cart', stand: 'Stand', kitchen: 'Kitchen' };
      board.floatText(e.x, 3.2, e.z, `${e.ok ? '✓' : '✗'} ${names[e.stop] ?? e.stop}`, e.ok ? '#6fcf7c' : '#ff6b5b');
      (e.ok ? SFX.cash : SFX.bonk)(1);
      if (!e.ok) garyGate.failedCheck();   // round 14 6.4: the stall/chat lines may show from now on (once each)
      break;
    }
    case 'huddleCall':   // council round 13 8.6 (builder 4, B #11): the far and diving Rats are called to Gary's huddle
      feed(huddleLine(e.calls, nameOf));
      if (e.calls?.some(c => c.id === me.id)) edgeChev.show(SIM.STAND.x, SIM.STAND.z, HUDDLE_CALL.CHEVRON);
      break;
    case 'garyHorn':   // fb-gary: his air horn at the return; the bubble gets crosser, the Rats still away get the chevron
      SFX.airhorn(e.n);
      garySays = { text: hornShout(e.n), t: 2.6, near: true, pop: 0.5, keep: true };
      say('ALERT', gatherSign(e.sign), { key: 'gary', secs: signSecs(e.n) });   // the one sign, up the whole time he honks
      if (e.out?.includes(me.id)) edgeChev.show(SIM.STAND.x, SIM.STAND.z, 2);
      break;
    case 'garySpeech':   // fb-gary: the motivational line, then the verdict and he leaves
      garySays = { text: speechLine(e.line), t: 3.4, near: true, pop: 0.5, keep: true };
      break;
    case 'verdict':
      if (e.gained) SFX.jackpot();
      garySays = null; { const won = !!(e.moweWon ?? crew.moweBeat); setTimeout(() => feed('Gary: “' + garyBye(crew.venue, won) + '”'), 4200); }   // round 12: "Saw the mower" once after a Club win (builder 1's moweBeat)   // round 12: his sign-off (the feed: edge text), after his verdict line
      if (e.huddle && garyView) garyView.salute = 1;   // round 6 #5: hat up, arm up (round2.js adds the confetti puff)
      say('ALERT', verdictLine(e), { key: 'gary', secs: 4 });   // views/garypay.js adds the cash to this same line
      break;
    case 'fueled':
      SFX.cash(1);
      if (e.perfect && e.by === me.id) toast(GARAGE_LINES.perfect, 2.5, 'garage');
      break;
    case 'fixed': SFX.cash(1); if (e.by === me.id) toast(GARAGE_LINES.fixed, 2.5, 'garage'); break;
    case 'canned': SFX.cash(1); if (e.by === me.id) toast(GARAGE_LINES.canned, 3, 'garage'); break;
    case 'poured': SFX.scoop(); if (e.by === me.id) toast(GARAGE_LINES.poured, 3, 'garage'); break;
    case 'break': if (crew.phase === 'shift') { SFX.bonk?.(0.5); toast(BREAK_LINES[e.machine] ?? 'A machine is down!', 3, 'break'); } break;   // one centre line; the smoke and the prompt say the rest
    case 'mended': SFX.cash(1); if (e.by === me.id) toast(BREAK_LINES.fixed, 2, 'break'); break;
    case 'crash': if (cartViews[e.cart ?? 0]) cartViews[e.cart ?? 0].flash = 0.6; SFX.bonk?.(0.6); break;
    case 'served':
      if (e.item === 'beer' && e.quality !== 'burnt') beersPoured++;
      if (e.by === me.id && e.float) kitchen.payoff(e.float);   // playthrough 5 B12: the SERVED card shows the payoff
      break;
    case 'fries':
      if (e.by === me.id) { SFX.scoop(); toast(`Fryer: ${e.stock}/${FRIES.MAX}`, 1.2, 'fries'); }
      break;
    case 'debut':   // council round 11 #3: the morning memo said it; the first ball only floats "NEW ×1.5" (no memo)
      SFX.jackpot();
      debutFloatOn(e.id, debutFloat(e.kind, e.told !== false), e.x, e.z);
      break;
    case 'landed': case 'winch': {   // council round 11 8.8: what a piece of debris brings home (only the Orbital's climb counts it)
      const n = e.t === 'winch' ? 1 : e.n ?? 0;
      if (n > 0 && crew?.venue === 5 && !crew.endless) board.floatText(LIFT.x, 3.2, LIFT.z, debrisHomeText(n, debrisBalls(1, crew.goals?.crew ?? crew.players.filter(p => p.online).length)), '#9fe8ff');
      break;
    }
    case 'kick': { const b = balls.get(e.id); if (b) Object.assign(b, { x: e.x, y: e.y, z: e.z, vx: e.vx, vy: e.vy, vz: e.vz, rest: false, acc: 0 }); break; }
    case 'memo':
      if (!e.quiet) showMemo(e.text, e.target, e.story ? SAY.STORY_MEMO : SAY.SECS.MEMO, e.today ? 'TODAY · ' + e.today : e.flavor);   // council round 11 #3: 5 s on a story morning   // round 11: Today's line takes the flavour's slot   // a PA line in the same tick still goes first (PA outranks MEMO)
      break;
    case 'rally': rallyLine(e); break;   // the gauge slipped, or the 30 s re-check (the bell lock drops it after the bell)
    case 'lastcall': {   // the Closing Bell (round 6 #3): the horn, then the server's one-line rally (null when endless)
      SFX.horn();
      rallyLine(e);   // an ALERT: waits behind a PA card or a memo (15 s at most); never after the bell
      break;
    }
    case 'quota':   // the bell's verdict: one short line (the stamp's slot); the report card waits 2 s and carries the numbers
      stampUntil = performance.now() + 2000; setTimeout(showPhase, 2050);
      // The bell, then the stamp (board.js): the one centre element, so any toast clears. APPROVED: jackpot + confetti;
      // DENIED: the trombone, with the reason (<= 8 words) under it.
      SFX.bell?.();
      sayer.bell();   // the bell lock: queued toasts drop, PA cards and memos wait for the report to close
      setTimeout(() => {
        const st = { ...e, why: e.why ?? (e.idle ? 'Missed: nothing was banked today.' : 'Missed: not clean enough.') };
        say('STAMP', e.hit ? 'APPROVED' : `DENIED. ${st.why}`, { data: { show: () => { board.stamp(st, { low: perf.low }); (e.hit ? SFX.jackpot : SFX.trombone)?.(); } } });
      }, 450);
      break;
    case 'spotless':
      if (e.by === 'robot') { feed(robotSpotless(e.target)); break; }   // fb4-robot: Gerald's cleans go to the feed, not the centre
      SFX.jackpot();
      if (!/^(mat|cart)/.test(e.target ?? '') || once.today('spotless:' + e.target.replace(/\d+$/, ''))) toast(e.target && !/^cart\d?$/.test(e.target)
        ? `Spotless ${e.target.startsWith('mat') ? 'mat' : e.target}! The range is cleaner.`
        : 'Spotless cart! The range is cleaner.', 3);   // owner playtest 3 §1.4: the one price
      // §1.3: "+$0.05 a ball" over the fixture, green, for the hoser only (world text; the others see its pip turn green).
      if (e.gain && e.by === me.id && FIXTURE_BY_ID[e.target]) board.floatText(FIXTURE_BY_ID[e.target].x, 2.2, FIXTURE_BY_ID[e.target].z, gainText(e.gain), '#6fd36f');
      break;
    case 'buy': {
      const item = SHOP.find(i => i.id === e.id);
      // Playthrough 4 A16/A19: one short toast, then the item's tip jumps the queue (about 3 s after the buy).
      (e.by === me.id ? toast : feed)(`${e.by === me.id ? 'You' : nameOf(e.by)} bought: ${item?.tiers[e.level]?.name ?? e.id}`, 1.4);
      hinter.bought(e.id);
      break;
    }
    case 'knife': {   // fb2-washer: a swing (mates see the blade sweep), and a thud when it lands
      if (e.by !== me.id) { const o = others.get(e.by); o?.person.swingKnife(); if (o) SFX.knifeSwish?.(); }
      if (e.id) SFX.knifeHit?.();
      break;
    }
    case 'pack': {   // fb2-washer: the crew's backpack washer arrives (crew-wide)
      SFX.packOn?.(); packAt = performance.now();
      say('ALERT', HAND_LINES.pack, { key: 'pack', secs: 3.5 });
      break;
    }
    case 'knock': {
      // fb2-armour: e.armour says what the server's armourHit decided: 'boing' (a mattress: nothing happened), 'mattress' or
      // 'hat' (floored, but only e.lost balls spilled), or 'bare'. One float over the Rat, one short toast to the Rat hit.
      const armour = e.armour ?? 'bare', hat = armour === 'hat' || armour === 'mattress' || armour === 'suit';
      const o = e.id === me.id ? me : others.get(e.id)?.g?.position;
      if (armour !== 'bare' && !SET.get().reduceMotion) {
        if (e.id === me.id) tactile(true);
        else others.get(e.id)?.person.armourImpact(armour);
      }
      if (armour === 'clang') {   // fb2-knight: the suit's free save
        SFX.clang();
        if (o) board.floatText(o.x, 2.4, o.z, 'CLANG!', '#cfd8e6');
        if (e.id === me.id) toast('CLANG. The armour takes it.', 1.6);
        break;
      }
      if (armour === 'suit') {   // a hit inside the window: a tenth lost, still on your feet
        SFX.clang();
        if (o) board.floatText(o.x, 2.4, o.z, 'CLANG!', '#cfd8e6');
        if (e.id === me.id) toast(e.lost ? `CLANG. Dropped ${e.lost}, still standing.` : 'CLANG. Still standing.', 1.8);
        break;
      }
      if (armour === 'boing') {
        SFX.boing();
        if (o) board.floatText(o.x, 2.4, o.z, 'BOING!', '#ff9ad5');
        if (e.id === me.id) toast('BOING. The mattress takes it.', 1.6);
        break;
      }
      (hat ? SFX.clonk : SFX.bonk)();
      if (hat && o) board.floatText(o.x, 2.4, o.z, 'CLONK!', '#ffd21f');
      const how = e.by === 'knife' ? 'got knifed' : e.by === 'cart' ? 'got run over by the cart' : e.by === 'gary' ? 'got run over by Gary from Regional' : 'got knocked flat';
      if (e.id === me.id && e.by === 'mower') { const t = mowedLine(moweMowed, performance.now() / 1000); if (t) toast(t, 2.4); }   // council round 14 #4d (builder 1): the long line once a fight, then "Mowed again!" at most every 20 s
      else if (e.id === me.id && hat) { if (e.lost) toast(`CLONK. Dropped ${e.lost}, kept the rest.`, 1.8); }   // nothing dropped: the float says it
      else if (e.id === me.id) toast(e.by === 'knife' ? 'Knifed! You got knocked flat.' : e.by === 'cart' ? 'You got run over by the cart.' : e.by === 'gary' ? 'Gary ran you over. He did not slow down.' : 'BONK. You got knocked flat.', 2.4);
      else if (nameOf(e.id) !== 'Someone' || !crew.helpers?.some(h => h.id === e.id)) feed(`${nameOf(e.id)} ${how}`);   // the hired help fall over quietly
      break;
    }
    case 'join': if (e.id !== me.id) { feed(`${e.name} joined the crew`); } break;
    case 'leave': removeMate(e.id); break;
    case 'shift':
      report = e.report ?? null;
      if (e.phase === 'report') pace.record(report, { venueName: VENUE_RULES[report?.venue ?? 0]?.name, value: crew.value, debris: crew.mods?.orbit?.d?.length });
      if (e.phase === 'shift') me.placed = false;   // no 'range is open' toast: the PA line and the memo say it (one thing at a time)
      crew.phase = e.phase;
      if (e.phase !== 'report') sayer.open();   // the report closed: held PA cards and memos go
      if (e.phase !== 'report') dusk.stop();    // clock-in: the stand-ins go, the real avatars and the camera are back
      else stampUntil = dusk.queue({ at: stampUntil, ending: !!report?.ending, left: report?.left ?? null /* round 12, 9.9: the server's count */, onDone: () => { stampUntil = 0; showPhase(); } }) ?? stampUntil;   // the walk-off, then the card
      showPhase();
      break;
  }
}

// The Last Call rally line (round 6 #3; dealt per Rat in round 7 #4): one ALERT, keyed so a re-check updates it.
function rallyLine(e) {
  const line = e.needs?.[me.id] ?? e.need;
  if (line && crew.phase === 'shift' && once.today('rally:' + line)) say('ALERT', line, { key: 'rally' });   // the re-check never repeats the words
}

// Your own banks: the cash HUD's pop (round 14 6.5, below); they were "+$32.50 · 8 × $4.06" over you (council round 6 #7). Helpers, drones, gutters, the tether
// and a driverless cart roll into one "+$1,240 · 31" over the stand every 2 s; other Rats' big banks go to the feed.
// Council round 13 #2b: no pops while a priority 0–1 centre item, the hush or a story card is up; at most 2 up; one
// source's pops within 1.5 s merge into "+$51.98 ×7".
// wave 3 run lane: his bubble is up and he is ahead of the camera (within ~37 deg): no allocation, a few multiplies
const garyAhead = () => { if (!garyView?.bubble?.sprite.visible) return false; const e = camera.matrixWorld.elements, fx = -e[8], fz = -e[10], dx = garyPose.x - camera.position.x, dz = garyPose.z - camera.position.z; return fx * dx + fz * dz > 0.8 * Math.hypot(fx, fz) * Math.hypot(dx, dz); };
const popsHidden = () => worldTextHidden({ centreUp: !!sayer.centre.up() || sayer.centre.fading, story: storyCard.up, hushing: !!r2?.hushing, garyBubble: garyAhead() });   // hotfix round 10 A H1: any centre item (wave 3: its fade, and Gary's bubble)
const payRoll = createRoller(({ cash, n }) => { if (!popsHidden()) board.floatText(SIM.STAND.x, 2.4, SIM.STAND.z, `+${money(cash)} · ${n}`, '#ffd54a'); });
// Council round 14 6.5 (A #5, builder 4): your own banks pop by the cash HUD (top left), counting up, and never claim
// the centre (no own-bank toast, no world float over you). payfloat.js createHudPop; drawn by a short rAF loop that
// stops once the pop has faded (no per-frame cost while idle).
const hudPop = createHudPop();
let hudPopEl = null, hudPopOn = false, hudPopWash = false;
function hudPopDraw() {
  const now = performance.now() / 1000, o = hudPop.opacity(now);
  if (!hudPopEl) { hudPopEl = document.createElement('span'); hudPopEl.id = 'cash-pop'; $('cash')?.after(hudPopEl); }
  if (!hudPopEl.textContent) hudPopEl.style.left = `calc(${$('cash').offsetLeft + $('cash').offsetWidth}px + 0.4em)`;   // beside the cash, measured once a pop
  hudPopEl.textContent = o > 0 ? `+${money(hudPop.value(now))}${hudPopWash ? ' + wash' : ''}` : '';
  hudPopEl.style.opacity = String(o);
  if (o > 0) requestAnimationFrame(hudPopDraw); else { hudPopOn = false; hudPopWash = false; }
}
function floatPay(e) {
  const route = payRoute(e, me.id, crew.players.map(p => p.id));
  if (route === 'roll') { payRoll.add(e.cash, e.n); return; }
  if (route === 'rat') { if (e.n >= PAYFLOAT.RAT_FEED_MIN) feed(`${nameOf(e.by)} banked ${money(e.cash)} · ${e.n}`, crew.players.find(p => p.id === e.by)?.color); return; }
  hudPop.add(e.cash, performance.now() / 1000); if (popupLine(e).wash) hudPopWash = true;
  if (!hudPopOn) { hudPopOn = true; requestAnimationFrame(hudPopDraw); }
}
// Council round 11 #3: a kind's first ball wears a world float once it lands (polled, ≤ 6 s; no per-frame work).
function debutFloatOn(id, text, x, z, n = 0) {
  const b = id != null ? balls.get(id) : null;
  if (b && !b.rest && n < 40) { setTimeout(() => debutFloatOn(id, text, x, z, n + 1), 150); return; }
  board.floatText(b?.x ?? x ?? SIM.STAND.x, (b?.y ?? 0) + 1.4, b?.z ?? z ?? SIM.STAND.z, text, '#ffd54a');
}
// Memos (the morning memo, reveal cards) are MEMO items in the queue: they wait their turn, never knock.
function showMemo(text, target, secs = 7, flavor = '') {
  // Owner playtest 3 §1.2: the memo's target is the bar's % ("Today: 60% clean by the bell." already says it).
  say('MEMO', text, { secs, data: { flavor: flavor ?? '', target: target != null && !text.includes(target + '%') ? `TARGET  ${target}%` : '' } });
}

let spawnT = Infinity;               // council round 13 #6: seconds since clock-in, for the pitch ease
let wandAt = 0;                     // when I grabbed the wand (playtest round 2 #10: the full prompt for 3 s, then "Click spray")
let my = perks();                   // what the crew's upgrades add up to
let gp = gearPerks(0);              // what my own carrying gear adds up to
function applySnapshot(s) {
  crew = s;
  H.text($('cash'), money(s.cash ?? 0));   // playthrough 5 B9: a rejoin's first snapshot shows the real cash (not $0 until it changes)
  if (paused) pauseGoals();   // council round 10 #1: the Goals panel stays live while paused
  my = perks(s.up);
  if (s.mats) crowd.sync(s.mats, s.ct);
  bayKit.update(s);
  bayLine.update(s, r2?.venueParts);   // round 11 (owner): only the built bays exist; a new one looks fresh for its first day
  const mine = s.players.find(p => p.id === me.id);
  if (mine && !me.placed) { me.x = mine.x; me.z = mine.z; me.yaw = mine.yaw; me.pitch = (s.venue ?? 0) >= SPAWN_PITCH.VENUE_FROM ? SPAWN_PITCH.FROM : 0; me.placed = true; spawnT = s.phase === 'shift' ? 0 : Infinity; }   // clocked in at the yard (round 13 #6: the pitch eases down at venues ≥ 1)
  me.can = !!mine?.can;   // carrying a full gas can
  const pocket = $('pocket');
  if (mine?.saveSecs != null) {
    const label = (my.armour.suit ? 'Armor' : 'Mattress') + (mine.saveSecs > 0 ? ' · ' + mine.saveSecs + 's' : ' ready');
    if (pocket.dataset.guard !== label) pocket.dataset.guard = label;
  } else if (pocket.dataset.guard) delete pocket.dataset.guard;
  H.cls(pocket, 'charging', mine?.saveSecs > 0);
  { const had = !!me.pack; me.pack = !!s.pack; me.hand = cleanHand(mine?.hand); if (me.pack && !had && s.phase === 'shift') packAt = performance.now(); }   // fb2-washer
  me.gear = mine?.gear ?? 0; if (!!mine?.wand && !me.wand) wandAt = performance.now(); me.wand = !!mine?.wand;   // the wand's full prompt runs 3 s from here
  me.diving = !!mine?.diving; me.creek = !!mine?.creek; me.dive = mine?.dive ?? 0; me.air = mine?.air ?? diveTiers(me.dive).air; me.bag = mine?.bag ?? 0; me.treasure = mine?.treasure ?? null;
  { // the Lost & Found case and the treasure glinting in the Deep End
    const lf = s.pond?.lostFound ?? [], lk = lf.join(',');
    if (lk !== lostFoundKey) { lostFoundKey = lk; scuba.setFound(lf); }
    const t = s.pond?.treasure, tk = t ? `${t.id}@${t.x.toFixed(2)},${t.z.toFixed(2)}` : '';
    if (tk !== treasureShown) { treasureShown = tk; t ? scuba.setTreasure(t.id, t.x, t.z) : scuba.setTreasure(null); }
    cave.setOpen(!!s.pond?.unlocked); cave.setChest(!!s.pond?.cave?.chest);
    scuba.setMates(s.players.filter(p => p.diving && inPond(p)));   // round 6 #9: the surface boil over every diver
  }
  me.grime = mine?.grime ?? 0; me.one = mine?.one || false;   // fb4-finale: the giant's number (1: Ball No. 1)
  shedSign.boards.visible = !s.fries?.open;
  shedSign.fries.count = s.fries?.open ? Math.min(FRIES.MAX, Math.max(0, s.fries.stock | 0)) : 0;
  gp = gearPerks(me.gear);
  const held = myHeld();   // fb4-tools: the hand slot decides what hangs in view
  if (held !== gearLevel) setMyGear(held);
  applyCarts(s.carts ?? (s.cart ? [s.cart] : []));
  paintFixtures(s.fixtures);
  garyMarks.update(s);
  const v = s.value ?? {};
  board.update({ bv: v.bv, rate: v.rate, upkeep: v.upkeep, hustle: v.hustle, curb: v.curb, pond: s.pond?.unlocked ? v.pond ?? 0 : null, fries: s.fries?.open ? v.fries ?? 0 : null,
    kpiLabel: VENUE_RULES[s.venue ?? 0]?.kpi ?? null, kpi: v.kpi ?? null, kpiNote: kpiNoteOf(s.mods), slogan: views?.banner(s) ?? null,   // round 4: the venue's own gauge
    quota: s.quota?.target ?? null, pace: s.pace ?? null, outstanding: s.outstanding, lastCall: s.lastCall, title: s.title, silo: siloFill(s.silo, s.filled), live: s.phase === 'shift',
    // Owner playtest 3 §1.1/§6.4 (builder 1): the price, the bar's ceiling and target share, the pips, the Seal, the banner.
    price: priceOf(v, s.seal ?? v.seal ?? 1), seal: s.seal ?? v.seal ?? 1, ceiling: ceilingOf(v), q: s.quota?.q ?? null, venue: s.venue ?? 0,
    fixtures: s.fixtures, nMats: s.nMats, garyToday: s.phase === 'shift' && !!s.garyToday && !s.gary,
    // Council round 10 (builder 1): the goal strip (goals.js strip), the FED chip and its ring.
    goals: s.goals?.strip ?? null, fed: v.fed ?? 1, fedLeft: s.fedRing ?? 0,
    today: s.phase === 'shift' ? s.today?.chip ?? null : null, stars: s.endless ? s.stars ?? 0 : null,   // round 11 (builder "today"): the Board's TODAY chip, endless stars
    contract: s.endless && s.phase === 'shift' ? contractLineOf(s.contract, goalText, starText) : null, rival: s.endless ? rivalLineOf(s.rival) : null,   // council round 12 (builder 4): 6c, 8
    gary: s.gary?.phase === 'warn' ? `GARY FROM REGIONAL · 0:${String(Math.ceil(s.gary.t)).padStart(2, '0')}` : s.gary?.phase === 'drive' ? gatherBoard(s.gary) ?? garyCountdown(s.gary) ?? 'GARY IS INSPECTING' : moweBoard(s.mower) });   // council round 11 #1: the boss, the tame pet
  // He is visible through the warning, including the occasional spot check, and
  // on the once-ever drive-by (s.garyIntro).
  // Round 11: on Promotion Day he rides along again once his verdict is in (s.garyIntro.ride).
  const gw = (s.gary && !(s.gary.phase === 'done' && s.garyIntro?.ride) ? s.gary : null) ?? (s.garyIntro ? { ...s.garyIntro, phase: 'intro' } : null);
  if (gw) {
    if (!garyView) { garyView = buildGary(); Object.assign(garyPose, { x: gw.x, z: gw.z, yaw: gw.yaw }); }
    garyView.g.visible = gw.phase === 'drive' || gw.phase === 'warn' || gw.phase === 'intro' || garyView.salute > 0;   // he stays for his salute
    garyView.to = gw;
    garyView.plate.set(garyPlate(!!gw.first));
  } else if (garyView) garyView.g.visible = false;
  floods.forEach(l => { l.intensity = floodsOn(s.phase === 'shift' ? s.today : null, s.lastCall) ? FLOOD_I : 0; });   // round 11: Night Range keeps them on
  const seen = new Set();
  const people = [...s.players, ...(s.helpers ?? []).map(h => ({ ...h, helper: true, color: '#b9c0c8', online: true }))];
  for (const p of people) {
    seen.add(p.id);
    if (p.id === me.id) {
      if (p.launch || me.launch) { me.x = p.x; me.z = p.z; }
      me.flight = p.launch ? Math.max(me.launch ? me.flight : 0, p.launch.left - p.down) : 0;
      me.launch = p.launch;
      me.pocket = p.pocket; me.down = p.down; me.dizzy = p.dizzy ?? 0; me.double = p.double ?? 0; continue;
    }
    if (others.has(p.id) && others.get(p.id).lookKey !== lookKeyOf(p)) removeMate(p.id);   // round 11: they changed hats overnight
    if (!others.has(p.id)) addMate(p);
    const o = others.get(p.id);
    walkTo(o, p.x, p.z, performance.now()); o.to.yaw = p.yaw; o.to.jy = p.jy ?? 0; o.flight = p.launch ? Math.max(o.launch ? o.flight : 0, p.launch.left - p.down) : 0;
    o.launch = p.launch; o.down = p.down; o.dizzy = p.dizzy ?? 0;
    o.g.visible = (p.online || p.down > 0) && !p.diving && !(s.carts ?? [s.cart]).some(c => c?.driver === p.id);   // drivers are drawn in their cart; divers are the boil
    setMateGear(o, p.helper ? 1 : heldOf(p.hand, p.gear, my.knife));   // fb4-tools: a mate shows their slot (the knife too, fb3-rev)
    if (p.can && !o.canMesh) { o.canMesh = new THREE.Mesh(canGeo ??= new THREE.BoxGeometry(0.22, 0.3, 0.12), canMat ??= lambert(0xd8352a)); o.canMesh.position.set(0.42, 0.55, 0.1); o.body.add(o.canMesh); }   // a mate's gas can, in hand
    if (o.canMesh) o.canMesh.visible = !!p.can;
    o.person.setPack(!!s.pack && !p.helper);   // fb2-washer: the backpack washer shows on every Rat
    o.badges?.set(rowOf(s.badges, p.id, s.players.length));   // wave 4: only rewrites the row when this Rat's badges change (fb4 answers: the crown first)
    if (!p.helper) { o.person.setShoes(s.up?.shoes ?? 0); o.person.setDive(p.dive ?? 0); o.person.setBoots(p.grime ?? 0); }   // fb2-washables: their boots, yellow to caked brown; fb3-vis: the shoes row's colour
  }
  for (const id of [...others.keys()]) if (!seen.has(id)) removeMate(id);
  renderRoster();
  renderShop();
  r2?.onSnapshot(s);
  recap.render();   // round 11 (builder "today"): the report's Today / contract / locker panel
  views?.onSnapshot(s);     // after r2: venues.js has built this venue's parts by now
}

// The carts from the server. While I drive one, my own pose is the truth and the
// server's is only for everyone else; when I climb in, I start from its pose.
let wasCart = -1;                   // the cart I drove last snapshot (-1: on foot)
const myCartIdx = () => crewCarts().findIndex(c => c.driver === me.id);
const driving = () => myCartIdx() >= 0;
const myPose = () => cartViews[myCartIdx()]?.pose ?? cartPose;        // the pose of the cart I drive
function applyCarts(list) {
  list.forEach((c, i) => {
    let v = cartViews[i];
    if (!v) {
      v = cartViews[i] = buildCart();
      v.pose = Object.assign(i ? {} : cartPose, { x: c.x, z: c.z, yaw: c.yaw, v: 0 });
    }
    if (!v.wear) v.wear = createCartWear(v);
    setReels(v, my.cartReel);
    const d = c.driver && crew.players.find(p => p.id === c.driver);
    v.driver.visible = !!d && !(vr.presenting && d.id === me.id);   // ?vr: I sit where my own driver's head is
    if (d && CLASSIC) v.torso.material.color.set(d.color);
    if (d && !CLASSIC) {
      const { hat, mattress, suit } = my.armour;
      const key = d.id + '|' + d.color + '|' + lookKeyOf(d) + '|' + (suit ? 3 : mattress ? 2 : hat ? 1 : 0);
      if (v.driverKey !== key) {
        if (v.worker) v.worker.geometry.dispose();
        v.driver.clear();
        v.worker = seatedWorker(workerLook(d), hat, mattress, suit);
        v.driver.add(v.worker);
        v.driverKey = key;
      }
    }
    v.hood?.material.color.setHex(lookHex(crew.cartPaint) ?? 0x2e7d4f);   // round 11: the crew's cart paint (stars)
  });
  const mine = list.findIndex(c => c.driver === me.id);
  if (mine >= 0 && mine !== wasCart) { const c = list[mine]; Object.assign(cartViews[mine].pose, { x: c.x, z: c.z, yaw: c.yaw, v: 0 }); pendingCart.clear(); }
  if (mine < 0 && wasCart >= 0) {
    // I got out (or lost the cart): stand on the driver's side, facing where it faces.
    const P = cartViews[wasCart]?.pose ?? cartPose;
    me.x = P.x - Math.cos(P.yaw) * 1.4; me.z = P.z + Math.sin(P.yaw) * 1.4; me.yaw = P.yaw;
    pendingCart.clear();
  }
  wasCart = mine;
}

// ---------------------------------------------------------------- the shop
// Wave 2 (ui lane): one modal (#store) over the report, the lobby or the range, paged by tabs (shopview.js). Only
// rendered while it is open, and only when something it shows changes, so focus survives the 10 Hz ticks.
let shopKey = '';
const shopView = createShopView({ root: $('store'), esc: s => esc(s) });
createFit(document.querySelector('#report > .split'), { watch: $('report') });
createFit($('settings')); createFit($('pause'));   // fb2 qa: at 150% text both cards ran past the 720p safe area (settings scrolled 1008 > 720): fit them like the report
function renderShop() {
  if (!storeOpen) return;
  { const v = crew.venue ?? 0, rows = crew.endless ? null : crew.goals?.rows;   // wave 4 (report lane): the goal card beside the shop
    shopView.goals(rows?.length ? { title: v >= LAST_CARD ? 'The Last Bucket' : `Goals for ${VENUE_RULES[v + 1]?.name ?? 'the next range'}`, rows } : null); }
  const size = Math.max(1, crew.players.filter(p => p.online).length);   // the server prices by Rats online
  const day = shopDay(crew.phase, crew.day ?? 1), vday = shopVday();
  const goalIds = goalShopIds(crew.goals?.rows);   // playthrough 5: a row the card asks for wears ✦ GOAL
  const key = JSON.stringify([crew.cash, crew.up, size, crew.phase, me.gear, me.dive, crew.venue, day, vday, [...goalIds], crew.mods?.poach?.price, crew.mods?.poach?.dbl]);
  if (key === shopKey) return;
  shopKey = key;
  const scale = priceScale(size);
  const rows = shopSort(SHOP.filter(item => shopShows(item, crew.venue ?? 0, day, crew.endless, size, vday, crew.up)),   // playthrough 3: the Owner's projects first in endless
      { endless: !!crew.endless, maxed: item => !item.tiers[(item.personal ? (item.id === 'dive' ? me.dive ?? 0 : me.gear ?? 0) : crew.up?.[item.id] ?? 0) + 1] })   // playthrough 5: maxed rows last
      .map(item => {
      const mineLvl = item.id === 'dive' ? me.dive ?? 0 : me.gear ?? 0;
      const lvl = item.personal ? mineLvl : crew.up?.[item.id] ?? 0, now = item.tiers[lvl], next = item.tiers[lvl + 1];
      const price = item.repeat === 'day' ? crew.mods?.poach?.price ?? null : nextPrice(item.id, crew.up, size, mineLvl, crew.venue ?? 0, day, crew.endless, vday);   // council round 13 #4b (builder 2): the poach is priced off yesterday (s.mods.poach)
      const state = rowState({ next, price, cash: crew.cash });
      return { id: item.id, title: item.title, now: now.name, next: next ? next.name : now.name, desc: next ? next.desc : now.desc, lvl, n: item.tiers.length - 1, state,
        priceText: price == null ? '' : money(price), goal: !!next && goalIds.has(item.id),
        tag: item.repeat === 'day' && price != null ? poachShopTag(crew.mods?.poach) ?? '' : '',
        lock: state === 'locked' ? (item.repeat === 'day' ? 'Tomorrow' : tierLock(item, lvl, crew.venue ?? 0, day, vday) ?? VENUE_RULES[next.minVenue ?? item.minVenue ?? 0]?.name ?? 'later') : '' };
    });
  shopView.render({ title: crew.phase === 'report' ? 'Overnight shop' : 'Shop', cash: money(crew.cash), rows,
    note: size > 1 ? `Prices are ×${scale.toFixed(1)} for a crew of ${size}.` : '' });
}
// The report's and the lobby's Shop button opens the modal over the card; Ⓑ (or Back) closes it again.
document.addEventListener('click', e => { if (e.target.closest?.('.shop-toggle')) toggleStore(true); });
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-buy]'), id = b?.dataset.buy;
  if (id && link && b.getAttribute('aria-disabled') !== 'true') link.act({ t: 'buy', id });   // a tile you can't afford (or locked) only shows
});

// ---------------------------------------------------------------- actions
function nearestBall(reach = gp.reach, pointed = true) {
  let best = null, bd = reach;
  const handsFull = Math.abs(crew.mods?.stadium?.hands?.[me.id] ?? 0) >= SOUV.HANDS;   // the server refuses a fourth souvenir, so never ask
  const at = pointed ? vr.point(reach) : null;   // ?vr: of the balls in reach, the one my hand points at
  for (const b of balls.values()) {
    if (b.hidden || b.y > 0.4 || !!b.sunk !== !!me.diving || (handsFull && b.kind === 'souvenir')) continue;
    let d = Math.hypot(b.x - me.x, b.z - me.z);
    if (at && d < reach) d = Math.min(reach * 0.999, Math.hypot(b.x - at.x, b.z - at.z));
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}
const carrying = () => me.pocket + pending.size;
const playing = () => link && crew.phase !== 'lobby' && !paused && !menuOpen();

// A free cart within reach (the server boards the nearest one).
const nearCart = () => crewCarts().some((c, i) => !c.driver && cartViews[i] && Math.hypot(cartViews[i].pose.x - me.x, cartViews[i].pose.z - me.z) < CART.BOARD_REACH);
let accTold = false;
const canSwing = () => crew.phase === 'shift' && atBay(me) && !driving() && !me.wand;   // fb-golf: empty-handed you hit free range balls
// Council round 10 §D: LB / F held. At an undriven cart with Autopilot owned, a tap still climbs in and a 0.6 s hold
// switches it lap <-> harvest. On foot at the County with drones and no cart near, a 0.6 s hold is "Drones, here!".
let yHold = null;   // { kind: 'auto' | 'dispatch' | 'clockout', t, sent? }
// Playthrough 5: "Card done · clock out". The server offers it (crew.clockOut = { n, of }) once the card is done; a Rat
// votes by holding LB / F away from a cart (CLOCKOUT_HOLD s first, so a stray tap never rings the bell), and letting
// go takes the vote back. Every online Rat holding rings the bell now (solo: at once). It outranks "Drones, here!".
const CLOCKOUT_HOLD = 0.6;
const canClockOut = () => !!crew.clockOut && playing() && !driving() && !me.diving;
function clockOutRelease() { if (yHold?.kind === 'clockout' && yHold.sent) link?.act({ t: 'clockout', on: false }); }
const autoOwned = () => !!my.autopilot && (crew.venue ?? 0) >= 3;
const dronesOwned = () => !!crew.mods?.county?.drones?.length && crew.phase === 'shift';
const nearAutoMode = () => {   // the mode of the undriven cart in reach ('lap' | 'harvest'), or null
  const i = crewCarts().findIndex((c, k) => !c.driver && cartViews[k] && Math.hypot(cartViews[k].pose.x - me.x, cartViews[k].pose.z - me.z) < CART.BOARD_REACH);
  return i < 0 ? null : crew.mods?.stadium?.auto?.[i] ?? 'harvest';
};
// fb4-tools: Ⓨ (Q on the keyboard) swaps the hand slot on foot (hand.js): ball collection <-> the washer (the backpack's;
// before it only at the wand station). A short line says what is now in hand. design/controls.md has the map.
// fb4 controls: Q / Y (dir 1) and the mouse wheel (dir ±1) step through the owned slots; 1 / 2 / 3 and the wand station
// (to) pick one. A slot the crew doesn't own (hand.js handSlots) is skipped, and a number key for one does nothing.
// fb4 answers: the knife is off the cycle, on its own button (toggleKnife: R3 / V); knifeFrom is where it goes back to.
let knifeFrom = 'gear';
function swapHand(dir = 1, to = null) {
  if (!playing() || me.down > 0 || driving() || me.diving || creekDiving(me)) return false;
  if (me.one) { toast(HAND_LINES.carry, 1.6, 'hand'); return false; }   // fb4-qa: a giant takes both hands (the server agrees)
  const h = to ?? nextHand(me.hand, { pack: me.pack, knife: my.knife, dir });
  if (h === cleanHand(me.hand)) return false;
  if (h === 'hands') knifeFrom = cleanHand(me.hand);
  link.act(to ? { t: 'hand', to } : { t: 'hand', dir });
  me.hand = h; me.wand = h === 'washer';   // optimistic: the server's snapshot confirms (and wins)
  if (h === 'washer') wandAt = performance.now();
  handAt = performance.now();
  if (h === 'hands' && my.knife) { SFX.knifeSwish?.(); knifeView.inspect(); }   // the knife comes out with its inspect (the karambit's twirl)
  const word = handLine(h, { gear: me.gear, knife: my.knife });
  if (once.ever('hand:' + word)) toast(word, 1.6, 'hand');   // what it does, once; after that you can see it
  return true;
}
const canSlash = () => playing() && crew.phase === 'shift' && me.down <= 0 && !driving() && !me.diving && !r2?.cctvOn && !deckCam.on && !chatting && knifeOut(me.hand, my.knife);
let slashAt = 0;
function knifeSlash() {
  const now = performance.now();
  if (!canSlash() || now - slashAt < KNIFE.CD * 1000) return false;
  slashAt = now; knifeView.swing(); SFX.knifeSwish?.();
  link.act({ t: 'knife' });
  return true;
}
// fb4 controls: LB / F is "Call", holds only: the clock-out vote, else "Drones, here!". A tap does nothing.
function callPress() {
  if (!playing() || me.down > 0 || yHold) return;
  if (canClockOut()) { yHold = { kind: 'clockout', t: 0 }; return; }
  if (!driving() && dronesOwned() && !me.diving) yHold = { kind: 'dispatch', t: 0 };
}
function callRelease() { if (yHold?.kind === 'auto') return; clockOutRelease(); yHold = null; }
// The cart's WayMow switch rides on Interact: a tap at the cart climbs in, a 0.6 s hold switches lap <-> harvest.
function autoRelease() { const h = yHold; if (h?.kind !== 'auto') return; yHold = null; if (h.t < AUTO.HOLD_SECS) link.act({ t: 'board' }); }
function cartHoldTick(dt) {
  if (!yHold) return;
  if (!playing() || me.down > 0 || driving()) { clockOutRelease(); yHold = null; return; }
  if (yHold.kind === 'clockout') {   // held: the vote stays in until release (the server clears it at the bell)
    if (!crew.clockOut) { yHold = null; return; }
    if ((yHold.t += dt) >= CLOCKOUT_HOLD && !yHold.sent) { yHold.sent = true; link.act({ t: 'clockout', on: true }); }
    return;
  }
  if ((yHold.t += dt) < (yHold.kind === 'auto' ? AUTO.HOLD_SECS : DISPATCH.HOLD_SECS)) return;
  link.act({ t: yHold.kind === 'auto' ? 'auto' : 'dispatch' });
  yHold = null;
}   // owner playtest 3 §7.1: no swinging a pressure washer

// Separate buttons, so no action ever has to guess:
//   use    (left click / RT): pick up a ball, or hold at a crew bay to swing
//   bucket (E / Ⓧ): drop balls in the bucket stand, feed the tube, haul the bag
//   hand   (Q / Ⓨ): swap the hand item (collection <-> the washer)
//   knife  (V / R3): the knife out, then away again (fb4 answers)
//   call   (F / LB): the holds (clock out, drones)
//   jump   (Space / Ⓐ): a hop (jump.js); float up while swimming
// The flows' and the console's handle on Interact (scripts/flows.mjs): a tap.
function interact() { interactPress(); interactRelease(); }
// fb2 input: Y / Q cycles the hand slot (swapHand).
function cycleHand() { swapHand(); }
// fb4 answers: R3 / V. No knife owned: nothing at all (no toast, no prompt). Carrying a giant: swapHand's "Both paws".
function toggleKnife() {
  const to = knifeToggle(me.hand, knifeFrom, { pack: me.pack, knife: my.knife });
  return to ? swapHand(1, to) : false;
}
// The pond is drained (and its dock closed) until the Club turns the water on.
const wetPond = p => !!crew.pond?.unlocked && (inPond(p) || (!!p.diving && inCaveOnly(p.x, p.z))), dockOpen = p => !!crew.pond?.unlocked && onDock(p);
// Council round 10 #5: diving in Dimple Creek (from the Club; the server ducks you under after 2 s in the water).
const creekDiving = p => !!p.diving && !!p.creek;   // the snapshot's players[].creek (crew.mjs creekStep)
const nearStation = () => Math.hypot(me.x - WASH.STATION.x, me.z - WASH.STATION.z) < WASH.GRAB;
// Under the pond: the chest and the treasure (fb4 answers: both Interact's, like Gary's chest).
const chestNear = () => canOpenChest({ x: me.x, z: me.z, diving: me.diving, down: me.down, creekDiving: creekDiving(me) }, crew.pond?.cave);
const treasureNear = () => { const tr = crew.pond?.treasure; return !!tr && !me.treasure && Math.hypot(tr.x - me.x, tr.z - me.z) <= POND.REACH + 0.5; };
function act() {
  if (!playing() || me.down > 0 || driving()) return;
  if (me.diving) {
    if (me.bag + pending.size >= diveTiers(me.dive).bag) { toast(`Bag full: send it up (${B('send')}) or surface`); return; }
    const b = nearestBall(POND.REACH);
    if (b) grab(b);
    return;
  }
  if (!canCollect(me.hand)) return;   // fb4-tools: only the ball-collection slot picks up
  // Playthrough 4 C1: Ball No. 1 rides outside the pocket, so a full one never blocks it (actpick.js).
  const pick = actPick({ near: nearestBall(), carrying: carrying(), pocket: gp.pocket, scoop: !!gp.scoop, holdingOne: me.one });
  if (pick?.full) { if (!/^Full/.test($('prompt').textContent)) toast('Full: take them to the ball return'); return; }
  if (pick?.grab) grab(pick.grab);
}

// ---- swinging at a crew bay ------------------------------------------------
let spraying = false, washSecs = 0, washSent = 0;
// Round 6 #4: what the landing ring needs each frame (the Tiered view draws it): your aim and the backswing's power,
// or your last swing's power before you wind up. null away from a crew bay or with empty pockets.
let aimPower = 0.7;
function aimInput() {
  if (!playing() || !canSwing() || me.down > 0) return null;
  const bay = BAYS.find(b => Math.hypot(me.x - b.x, me.z - b.z) < 1.4);
  if (!bay) return null;
  const st = swing.state, power = st.phase !== 'idle' && st.power > 0.04 ? st.power : aimPower;
  return { bay, yaw: me.yaw, pitch: me.pitch, power, color: crew.players?.find(p => p.id === me.id)?.color, world: world() };
}
// A real golf swing at the crew bays (swing.js): drag down and flick up, or
// pull the right stick back and push it through. Tempo and drift matter.
let armLoft = null;
const swing = createSwing({ canvas, onStrike(strike) {
  if (!canSwing()) return;
  aimPower = Math.max(0.05, strike.power ?? aimPower);   // round 6 #4: the landing ring uses your last swing's power
  const l = strikeToLaunch(strike, me.yaw, armLoft ?? me.pitch);   // ?vr: my head looks down at the ball, so an arm swing brings its own loft
  link.act({ t: 'swing', yaw: +l.yaw.toFixed(3), pitch: +l.pitch.toFixed(3), power: +l.power.toFixed(3), curve: +(strike.drift ?? 0).toFixed(3) });
  SFX.swing(Math.min(1, l.power));
} });
// The snack shed's kitchen (kitchen.js): peel, slice, fry, serve. Each serve is baskets of fries.
const SIZZLE = { on: null };
const kitchen = createKitchen({
  state: () => crew,   // the live snapshot, for venue additions to the kitchen (the Upper Deck mug meter reads state().mods?.deck)
  root: document.body,
  onServe({ item, quality, onePeel, ahead }) { link?.act({ t: 'serve', item: item ?? 'fries', quality, onePeel: !!onePeel, ...(ahead ? { ahead: true } : {}) }); },   // round 11: pour ahead
  onSound(name) {
    if (name === 'peel' || name === 'salt') SFX.scoop();
    else if (name === 'chop' || name === 'roll') SFX.swing(0.15);
    else if (name === 'clink') SFX.cash(1);
    else if (name === 'squirt' || name === 'pour') SFX.scoop();
    else if (name === 'grill') { SIZZLE.on ??= SFX.sprayLoop(); SIZZLE.on.set(1); setTimeout(() => SIZZLE.on?.set(0), 600); }
    else if (name === 'ding') SFX.cash(1);
    else if (name === 'serve') SFX.jackpot();
    else if (name === 'sizzle-on') { SIZZLE.on ??= SFX.sprayLoop(); SIZZLE.on.set(1); }
    else if (name === 'sizzle-off') SIZZLE.on?.set(0);
  },
});
// fb4 chest: Gary's chest runs a skill check (chestcheck.js draws it; the server rolls). Only the opener and divers in the cave see it.
const chestCheck = createChestCheck({ onAct: a => link.act({ t: 'check', act: a }), sound: (n, arg) => SFX[n]?.(arg), meId: () => me.id, money, onOpen: () => { keys.clear(); releaseAct(); releaseMouse(); } });
// The machine shop (garage.js): Interact at the pump on foot, or stopping a cart that needs it in the service spot (cartcare.js), opens the pump and the repairs for that cart.
const garageView = createGarageView(scene);
const garage = createGarage({
  root: document.body,
  state: () => crew,
  meId: () => me.id,
  onGas: ({ cart, secs, sweet }) => link?.act({ t: 'gas', cart, secs, sweet }),
  onCan: ({ secs, sweet }) => link?.act({ t: 'can', secs, sweet }),   // the same pump, into a gas can
  onFix: ({ cart, spot, q }) => link?.act({ t: 'fix', cart, spot, q }),   // one step on one damage spot (garagerules repairTurn)
  onMend: ({ q }) => link?.act({ t: 'mend', q }),   // a broken machine: one bolt turn
  onPay: () => link?.act({ t: 'mendpay' }),         // ...or pay to skip
  onSound(name) { if (name === 'pour') SFX.scoop(); else if (name === 'clink' || name === 'ding') SFX.cash(1); else if (name === 'chop') SFX.swing(0.15); },
});
const garageJobs = c => ({ gas: !!crew.garage?.gas && fuelOf(c) < 0.999, fix: !!crew.garage?.repair && !crew.broken && wearOf(c) >= GARAGE.WEAR_MIN });   // one repair loop at a time: the cart's repair waits while a machine is down
const garageCart = () => (driving() ? (cartAtPump(crewCarts()[myCartIdx()]) ? crewCarts()[myCartIdx()] : null) : atPump(me) ? cartToServe(crewCarts().filter(c => (!c.driver || c.driver === me.id) && (garageJobs(c).gas || garageJobs(c).fix))) : null);   // fb4 games: the nearest cart that needs a job (a sound cart parked nearer the pump used to hide a dented one)
// The gas can (garagerules.js): a cart has run dry, so a Rat on foot fills a can at the pump, carries it over and pours it in.
const canPour = () => playing() && crew.phase === 'shift' && me.down <= 0 && !me.diving && !me.wand && !driving() && !!me.can && !!crew.garage?.gas && !!cartToPour(me, crewCarts());
const canCan = () => playing() && crew.phase === 'shift' && me.down <= 0 && !me.diving && !me.wand && !driving() && !me.can && !!crew.garage?.gas && atPump(me) && anyDry(crewCarts());
const canGarage = () => { if (!playing() || crew.phase !== 'shift' || me.down > 0 || me.diving || me.wand || driving() || !crew.garage?.open) return false; const c = garageCart(); if (!c) return false; const j = garageJobs(c); return j.gas || j.fix; };
// A broken machine (breakdownrules.js): the same overlay: spin its bolts, or the pay-to-skip card.
let garageMach = null, garageCan = false;   // fb3-rev: which job the overlay is on (a machine, the gas can, else a cart)
const canMend = () => playing() && crew.phase === 'shift' && me.down <= 0 && !me.diving && !me.wand && !driving() && !!crew.broken && atMachine(me, crew.broken.machine);
function openMend() { releaseMouse(); keys.clear(); garageCan = false; garageMach = crew.broken.machine; garage.open({ machine: garageMach, label: BREAK_AT[garageMach].label, cost: crew.broken.cost }); }
function openGarage() { garageMach = null; garageCan = false; releaseMouse(); keys.clear(); const c = garageCart(), j = garageJobs(c); garage.open({ cart: c.i, gas: j.gas, fix: j.fix }); }
function openKitchen() { releaseMouse(); keys.clear(); kitchen.open({ menu: menuFor(crew.venue ?? 0) }); }
// MOW-E, the Club's mower: it rakes a lane of balls into a tidy row and flattens Rats.
if (CLASSIC) loadRigs(['gary']);
const mowe = createMower({ scene, confetti, camera });
const garyMarks = createGaryMarks(scene);   // build what's missing #4: a clipboard by every mat Gary will check (red: it fails)
mowe.setTargets(id => id === me.id ? me : others.get(id)?.g.position ?? null);
// The boss fight (fb2-washer): one centre line per moment, once a fight (the build-up's is the PA caption); the win's STAMP and
// confetti. The wash itself is the washer's spray (updateSpray, target 'mower').
let moweSaid = new Set();
const moweMowed = { n: 0, at: 0 };   // council round 14 #4d: the mowed line's per-fight state (mowedLine), reset on the warn
// Council round 12 #5d (builder 1): the whistle at the MOW-E post, once a shift on a pet day (crew.moweWhistle 1: ready).
// Council round 13 #5a: the whistle on a lanyard. Ⓐ at the post takes it (state 1); the carrier (state 3) blows it out in
// the field, 20 m or more from the nearest return, with no ball in reach (Ⓐ picks up first).
const canWhistle = () => playing() && crew.phase === 'shift' && crew.moweWhistle === 1 && me.down <= 0 && !driving() && !me.diving && !me.wand && moweAtPost(me);
const canBlowWhistle = () => playing() && crew.phase === 'shift' && crew.moweWhistle === 3 && crew.moweWhistleBy === me.id && me.down <= 0 && !driving() && !me.diving && !me.wand
  && !nearestBall() && moweCanBlow(me, moweReturn(me.x, me.z, crew.up?.returns ?? 0));
const ratName = id => id === me.id ? 'You' : crew.players?.find(p => p.id === id)?.name ?? 'A Rat';
function moweEvent(e) {
  if (e.t === 'moweWhistle') { feed(e.take ? BOSS_LINES.took(ratName(e.by)) : BOSS_LINES.blew(ratName(e.by))); return; }   // round 13 #5c
  if (e.t === 'moweBank') { if (e.whistle) feed(BOSS_LINES.brought(e.n)); return; }
  const once = (k, text) => { if (!moweSaid.has(k)) { moweSaid.add(k); say('ALERT', text, { key: 'mowe' }); } };   // one key: a new phase's line replaces the last
  if (e.t === 'moweCough') { once('cough', BOSS_LINES.cough); return; }   // the first splutter teaches the safe window; later ones are just the splutter
  if (e.t === 'moweHalf') { once('half', BOSS_LINES.half); return; }
  if (e.t === 'moweStage') { if (e.n === 2) once('stage2', BOSS_LINES.stage2); else if (e.n >= 3) once('stage3', BOSS_LINES.stage3); return; }   // a new stage: its roar's one line
  if (!e.boss) return;
  if (e.phase === 'warn') { moweSaid = new Set(); moweMowed.n = 0; }
  if (e.phase === 'tamed') sayer.forget('mowe');   // the stamp never shares the screen with a phase line
  if (e.phase === 'hunt') once('start', BOSS_LINES.wash);   // the one start line: what to do
  else if (e.phase === 'tamed') {
    if (e.tidy) feed(BOSS_LINES.tidy);
    const text = moweStampText({ encore: !!e.crash, shook: !!e.shook });
    say('STAMP', text, { secs: 3, data: { show: () => { mowe.stamp(true, text); SFX.jackpot(); }, hide: () => mowe.stamp(false) } });
    for (const dx of [-2.5, 2.5]) confetti.burst(SIM.STAND.x + dx, 1.2, SIM.STAND.z, { n: confettiCount(140, perf.low, 70), secs: 2.5, speed: 5, up: 11 });
    if (e.shook) feed(BOSS_LINES.noBounty);
    if (e.n) feed(BOSS_LINES.coughed(e.n));   // they're on the grass behind it
  }
}
// Owner playtest 3 §6.3: hold Ⓐ / Click / Space within GARY.CHAT_R of a parked Gary to keep him talking (it comes
// before picking up). The server checks the reach, the budget and that he's parked; this only decides the press.
let chatting = false;
const canChat = () => playing() && me.down <= 0 && !driving() && !me.diving && garyParked(crew.gary) && crew.gary.stalled < GARY.STALL_BUDGET
  && Math.hypot(crew.gary.x - me.x, crew.gary.z - me.z) <= GARY.CHAT_R;
// Owner playtest 3 §3.3: hold Use at the dispenser's side to fill buckets (the server checks the reach and the chutes).
let filling = false;
const canFill = () => playing() && crew.phase === 'shift' && me.down <= 0 && !driving() && !me.diving && !me.wand && atFill(me);
// fb4 controls: the one table behind both act buttons. actpick.js orders it (USE for RT / click, INTERACT for Ⓧ / E); the
// HUD prompt names the first entry that applies and the press runs that same entry, so the two can't disagree.
//   can()       it applies here and now
//   say(b, pad) the prompt line (b: the text of the button whose list it is in); null: no line of its own
//   press(pad)  do it; false hands the press to the next entry (a venue view that didn't take it)
//   hand        true: the use button's hand-item actions; their prompt comes after every fixed thing's
const diveOk = () => playing() && me.diving && me.down <= 0 && !driving() && !creekDiving(me);
const kitchenOk = () => playing() && crew.fries?.open && atShed(me) && !me.wand;
const viewLine = () => views?.prompt(B('use'), B('interact'), me.wand || !me.pack || nearestBall() || !canCollect(me.hand) ? null : B('hand')) ?? null;   // the hand button for the washer hint (recs #7): only while collecting, where Y gives the washer (fb4 answers: from the knife it gives collection); none with a ball in reach
const treasureName = () => TREASURE_BY_ID[crew.pond?.treasure?.id]?.name ?? 'treasure';
function fillLine(b) {
  return crew.filling?.includes(me.id) ? `Basket ${crew.basket ?? 0}/${crew.basketMax ?? BUCKETS.BASKET}` : (crew.basket ?? 0) >= (crew.basketMax ?? BUCKETS.BASKET) ? 'Basket full'
    : (crew.filling?.length ?? 0) >= 2 ? 'Both chutes busy' : `Hold ${b}: fill a bucket`;
}
function diveLine(b, pad) {
  const ibtn = B('interact');
  const tr = treasureNear(), main = tr ? `${ibtn}  Take the ${treasureName()}`   // fb4 answers: the treasure is Interact's (ACTS.treasure)
    : nearestBall(POND.REACH) && !afloatNow ? `${b}  Grab`
    : chestNear() ? `${ibtn}  Open the chest`   // fb4 controls: the chest is Interact's (ACTS.chest)
    : afloatNow ? 'Catching your breath' : `Hold ${B('float')}  Float up`;
  return `${main}${me.bag > 0 && !chestNear() && !tr ? `  ·  ${ibtn}  Send up ${me.bag}/${diveTiers(me.dive).bag}` : ''}`;   // air is the bar
}
function wandLine(b) {
  const hbtn = B('hand'), fresh = performance.now() - wandAt < 3000;
  if ((me.grime ?? 0) > 0 && fresh) return bootsPrompt(b);   // fb2-washables: the first seconds with the washer out and muddy boots: how to rinse them (look down)
  if (spraying || rtSpray) return '';   // recs #7 (fb2-qa UX 4): already spraying, no "Hold RT to spray"
  return fresh ? `Hold ${b} to spray · ${hbtn} ${me.pack ? 'swap' : 'put it back'}` : `Hold ${b} to spray`;
}
function swingLine(pad) {
  const how = `${pad ? 'Pull back, push through' : 'Flick'} to swing`;
  return me.pocket > 0 ? `${how} · ${(crew.venue ?? 0) >= 2 ? 'land it in a green' : 'hit the cart'} (${me.pocket})` : `${how} · land close to a flag`;
}
const pickNow = () => actPick({ near: nearestBall(), carrying: carrying(), pocket: gp.pocket, scoop: !!gp.scoop, holdingOne: me.one });
const ACTS = {
  whistle: { can: () => canWhistle() || canBlowWhistle(), say: b => (canWhistle() ? BOSS_LINES.whistle(b) : BOSS_LINES.blow(b)), press: () => link.act({ t: 'whistle' }) },   // council round 12 #5d; round 13 #5a: take it at the post, blow it in the field
  chat: { can: canChat, say: b => (chatting ? '' : `Hold ${b}: chat to Gary`), press: () => { chatting = true; link.act({ t: 'chat', on: true }); } },   // §6.3: while chatting his bubble is the exchange
  fill: { can: canFill, say: fillLine, press: () => { filling = true; link.act({ t: 'fill', on: true }); } },
  dive: { can: diveOk, say: (b, pad) => (creekDiving(me) ? null : diveLine(b, pad)), press: () => {   // fb2-dive: under the pond, a tap grabs what is in reach; held (or with nothing in reach) you float up
    swimHeld = true; swimT = 0; swimGrabbed = !afloatNow && !!nearestBall(POND.REACH);   // fb3-rev: floating, loose balls wait; fb4 controls: the chest is Interact's; fb4 answers: the treasure too
    if (swimGrabbed) act();
  } },
  view: { can: () => playing() && me.down <= 0 && !!viewLine(), say: viewLine, use: pad => views.use(pad), interact: () => views.interact() },   // a venue view's own action (the Lift, debris, the bell, toys)
  mend: { can: canMend, say: b => `${b}: fix the ${BREAK_AT[crew.broken.machine].label}`, press: openMend },
  pour: { can: canPour, say: b => `${b}: pour the gas into the cart`, press: () => link.act({ t: 'pour' }) },
  garage: { can: canGarage, say: b => `${b}: ${garageJobs(garageCart()).gas ? 'fill up' : 'repair'} the cart`, press: openGarage },   // on foot (in the seat Interact is Get out: there the shop opens by itself, cartcare.js driveUpStep)
  can: { can: canCan, say: b => `${b}: fill a gas can`, press: () => { releaseMouse(); keys.clear(); garageMach = null; garageCan = true; garage.open({ can: true }); } },
  kitchen: { can: kitchenOk, say: b => `${b}: kitchen · fries ${crew.fries.stock}/${crew.fries.max}`, press: openKitchen },
  spray: { hand: true, can: () => me.wand && playing() && me.down <= 0, say: wandLine, press: () => { spraying = true; } },   // fb4-tools: the washer only sprays (picking up is the collection slot's)
  huddle: { can: () => playing() && !me.one && r2?.target() === 'huddle', say: () => '', press: () => r2.press(false) },   // round 6 #5: held; the banner says HOLD … TOGETHER (one text)
  crank: { can: () => playing() && r2?.target() === 'crank', say: b => r2.prompt(b), press: () => r2.press(true) },   // fb4 controls: a tap latches it on both devices; circle a stick or the mouse
  unlatch: { can: () => !!r2?.latched(), say: b => r2.prompt(b), press: () => r2.unlatch() },   // a second tap lets go (so does Ⓑ / Esc)
  swing: { hand: true, can: () => playing() && me.down <= 0 && canSwing(), say: (b, pad) => swingLine(pad), press: () => {} },   // the swing module handles the bay
  slash: { hand: true, can: canSlash, say: b => (performance.now() - handAt < 4000 ? `${b} swing the ${knifeName(my.knife)} · ${B('knife')} put it away` : null), press: knifeSlash },   // fb2-washer: Click or RT with nothing else to do swings the knife; fb4-tools: the knife's hint, just after it comes out (fb4 answers: R3 / V puts it away)
  pickup: { hand: true, can: () => playing() && me.down <= 0 && !driving() && !me.diving && canCollect(me.hand) && !!pickNow(), say: b => {   // fb4-tools: only the collection slot picks up
    const p = pickNow();
    if (!p?.grab) return null;   // full: the bottom line says where to go
    if (p.grab.kind === 'one') return `${b}  Pick up Ball No. ${p.grab.no ?? 1}`;   // fb4-finale: the giants are numbered
    return `${b}  Pick up`;
  }, press: act },
  leave: { can: () => playing() && me.down <= 0 && driving(), say: () => null, press: () => link.act({ t: 'leave' }) },   // the driving line says how
  chest: { can: () => diveOk() && chestNear(), say: b => `${b}  Open the chest`, press: () => link.act({ t: 'chest' }) },
  treasure: { can: () => diveOk() && treasureNear(), say: b => `${b}  Take the ${treasureName()}`, press: () => link.act({ t: 'treasure' }) },   // fb4 answers: like the chest (floating too: the server allows it)
  station: { can: () => playing() && me.down <= 0 && !driving() && !me.diving && !me.pack && nearStation(), say: b => (me.wand ? `${b}  Put the washer back`   // before the backpack: the hosed wand
    : `${b}  Grab the pressure washer${crewCarts().some(c => (c.mud ?? 0) > 0.05) ? crewCarts().length > 1 ? ' (a cart is muddy)' : ' (the cart is muddy)' : ''}`), press: () => swapHand(1, me.wand ? 'gear' : 'washer') },
  board: { can: () => playing() && me.down <= 0 && !driving() && !me.diving && nearCart(), say: b => {   // council round 10 §D: with the WayMow owned a hold switches its mode
    const pick = pickUse() === 'pickup' && pickNow()?.grab ? `${B('use')}  Pick up   ·   ` : '';
    return autoOwned() ? `${pick}${b}  Drive · hold: ${nearAutoMode() === 'harvest' ? 'lap the Track' : 'harvest'}` : `${pick}${b}  Drive the cart`;
  }, press: () => { if (autoOwned()) yHold = { kind: 'auto', t: 0 }; else link.act({ t: 'board' }); } },
  send: { can: () => playing() && me.diving && me.down <= 0 && me.bag > 0, say: b => `${b}  Send up ${me.bag}/${diveTiers(me.dive).bag}`, press: () => link.act({ t: 'send' }) },   // clip the bag to the line
  haul: { can: () => playing() && !me.diving && dockOpen(me) && (crew.pond?.line ?? 0) > 0, say: b => `Hold ${b}  Haul up the bag (${crew.pond.line})`, press: () => r2?.haulBegin() },   // hold to haul the bag up
  tube: { can: () => playing() && !me.diving && crew.pond?.unlocked && hasTube(crew.up) && atTube(me) && (carrying() > 0 || !!me.treasure), say: b => `${b}  Feed the tube${crew.pond.tube ? ` (${crew.pond.tube} in flight)` : ''}`, press: () => link.act({ t: 'feed' }) },
  fieldret: { can: () => playing() && !me.diving && atFieldRet(me) && (carrying() > 0 || !!me.treasure), say: b => `${b}  Send them home`, press: () => link.act({ t: 'feed' }) },   // council round 10 §C (3 words)
  deposit: { can: () => playing() && !me.diving && atStand(me) && (carrying() > 0 || me.one || !!me.treasure), say: b => (carrying() ? `${b}  Bank ${carrying()} ball${carrying() === 1 ? '' : 's'}` : null), press: () => link.act({ t: 'deposit' }) },   // Ball No. 1 rides outside the pocket
};
const canDo = id => !!ACTS[id].can();
const pickUse = () => pickFirst(USE, canDo), pickInteract = () => pickFirst(INTERACT, canDo);
// Run the first entry of `order` that applies and takes the press. which: 'use' | 'interact' (a view has one of each).
function runPick(order, which, pad) {
  for (const id of order) {
    if (!canDo(id)) continue;
    const a = ACTS[id], f = a[which] ?? a.press;
    if (f(pad) !== false) return id;
  }
  return null;
}
// RT / click: the hand item (and a venue's own use, the dive's grab).
function pressAct(fromPad = false) {
  SFX.unlock();
  if (!playing()) return;
  runPick(USE, 'use', fromPad);
}
function releaseAct() {
  spraying = false; swimHeld = false;
  views?.release();   // fb4-orbit: a held venue use (the space vacuum) lets go
}
// Ⓧ / E: every fixed thing. A tap does it or opens it; the holds (fill, chat, haul, the huddle, the WayMow switch) last
// until the button comes up. The latched crank lets go on the next tap, on Ⓑ / Esc, or when you walk off the handle.
function interactPress() {
  SFX.unlock();
  if (!playing() || me.down > 0) return;
  runPick(INTERACT, 'interact');
}
function interactRelease() {
  if (chatting) { chatting = false; link?.act({ t: 'chat', on: false }); }
  if (filling) { filling = false; link?.act({ t: 'fill', on: false }); }
  r2?.haulEnd();
  if (!r2?.latched()) r2?.release();
  autoRelease();
}
// Ⓑ / Esc in play: let go of a latched crank (or a view's latch). True if something let go.
const backOut = () => !!(r2?.unlatch() || views?.unlatch());

// ---- driving -----------------------------------------------------------------
// The perf lane: the carts lane called squareHint() here but never made it, so the first square ball under the reels threw
// a ReferenceError in the frame loop and froze the game (the owner's "crashes periodically when driving").
const squareHint = createSquareHint();
function driveCart(dt, px, py, lt, rt) {
  const throttle = Math.max(-1, Math.min(1, (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) + rt - lt - py));
  const steer = Math.max(-1, Math.min(1, (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + px + steerWobble(dzK, sceneT)));   // fb4-dizzy: a mild wobble
  const i = myCartIdx(), c = crewCarts()[i], P = cartViews[i]?.pose;
  if (!c || !P) return;
  // Owner feedback: the cart sprints. Hold Shift, or click the left stick, with your foot down: a short burst on its own bar.
  const boosted = (c.boost ?? 0) > 0, going = throttle > 0.2;
  if (!going) padSprint = false;
  const wantSprint = going && !boosted && (keys.has('ShiftLeft') || keys.has('ShiftRight') || padSprint);
  if (wantSprint && cartStam > 0) { cartStam = Math.max(0, cartStam - dt); cartRest = 0; if (!cartStam) padSprint = false; }
  else if ((cartRest += dt) > SPRINT.REGEN_DELAY) cartStam = Math.min(CART.SPRINT_SECS, cartStam + dt * CART.SPRINT_SECS / 3);
  const cartSprint = wantSprint && cartStam > 0;
  const vmax = my.cartSpeed * cartSpeedMul(c, crew.garage) * cartBurst(boosted, cartSprint) * cartSpeedAt(P.x, P.z, world());   // a low tank slows it, empty stops it, wear slows it a little (garagerules.js)   // x1.3 on the Ping Track
  const dry = vmax <= 0;   // out of gas: the cart does not move at all (not even in reverse); a gas can gets it going
  stepCart(P, dry ? 0 : throttle, steer, dt, vmax, world(), cartSprint ? CART.SPRINT_ACCEL : undefined);
  if (dry) P.v = 0;
  me.x = P.x; me.z = P.z;
  // The gang reels scoop whatever they roll over.
  const room = my.cartCap - (c.load ?? 0) - pendingCart.size;
  let n = 0;
  for (const b of balls.values()) {
    if (n >= 8 || n >= room) break;
    if (b.kind === 'square' && !b.hidden && b.y <= 0.4 && underReels(P, b, my.cartReel) && squareHint(b, performance.now() / 1000)) board.floatText(b.x, SQUARE_HINT.FLOAT_Y, b.z, SQUARE_HINT.TEXT, '#ff9a4a');   // the reels roll past it: say why
    if (b.hidden || b.y > 0.4 || b.kind === 'square' || !underReels(P, b, my.cartReel)) continue;   // squares jam the reels (round 6 #8)
    b.hidden = true; pendingCart.add(b.id); n++;
    link.act({ t: 'pickup', ball: b.id, cart: true });
  }
  if (n) sweep.pick(performance.now() / 1000, n);   // round 11: the reels sweep too
  if (engine) engine.set(Math.min(1, Math.abs(P.v) / my.cartSpeed));   // §7.4: over the base top speed, so turbo never raises the pitch
}
function grab(b) {
  b.hidden = true; pending.add(b.id);
  // Round 11 (sweep.js): ×N by the crosshair, the climbing blip. Not for pond-dive grabs: they go to the dive bag, which
  // the server's sweep doesn't count, so the ×N would show a bonus that is never paid.
  if (!b.sunk && !me.diving) { sweep.pick(performance.now() / 1000); fun.pick(); }   // wave 3: the tube clicks, the bucket plunks
  if (!b.sunk && !me.diving && !['one', 'souvenir', 'hazard', 'hazwet'].includes(b.kind)) {
    carryFx.pickup(b);
    tactile();
  }
  link.act(b.sunk ? { t: 'pickup', ball: b.id, pond: true } : { t: 'pickup', ball: b.id });
}
// The push picker scoops up whatever you roll over, no button needed.
function scoop() {
  if (!gp.scoop || !playing() || me.down > 0 || !canCollect(me.hand)) return;
  for (let n = 0; n < 4 && carrying() < gp.pocket; n++) {
    const b = nearestBall(gp.scoop);
    if (!b) return;
    grab(b);
  }
}
const startShift = () => link?.act({ t: 'start' });

// ---------------------------------------------------------------- joining
async function enter(how, preset) {
  // Never waits on the preload (owner): a texture still generating shows its flat average until it lands.
  const name = $('name').value.trim();
  const code = $('join-code').value.trim().toUpperCase();
  $('join-error').textContent = '';
  if (how === 'join' && !code) return wrongCode('Type a crew code first.');
  try {
    seat = how === 'create' ? await NET.createCrew(name) : how === 'skip' ? await NET.skipCrew(name, preset) : await NET.joinCrew(code, name);
  } catch (e) { if (/No crew/.test(e.message)) { if (code === NET.codeFromUrl() || code === NET.lastUsed().code) crewClosed(); else wrongCode('No crew with that code. Check it and try again.'); } else $('join-error').textContent = e.message; return; }
  if (seat.tips) { hinter.markSeen(seat.tips); delete seat.tips; }   // round 11: skip ahead (test): old things' tips are seen
  rejoining = null;   // a rejoin still trying for the old crew stops at its next step
  NET.rememberUsed(seat.code, name);
  go();
}

// A typed code nobody has is a typo far more often than a closed crew: keep it, to be fixed.
function wrongCode(line) { $('join-error').textContent = line; $('join-code').focus(); }
// Playthrough 5 A9: a stale code (an old link, a crew that closed) says so kindly and offers the way on.
function crewClosed() {
  $('join-error').textContent = 'That crew has closed. Start a new one?';
  $('join-code').value = '';
  $('create').focus();
}

function go() {
  link?.close();
  me.placed = false;
  link = NET.connect(seat, onMsg, status => {
    if (status === 'lost' || status === 'kicked') rejoin();
    else $('net').textContent = status === 'online' ? '' : 'Reconnecting…';
  });
  $('title').classList.add('hidden');
  $('hud').classList.remove('hidden');
}

// After a deploy or a long nap the server may not have this crew loaded (or
// may have dropped this player). Joining again loads the crew from its save
// and gets a seat, the same one if it still exists.
let rejoining = null;
function rejoin() {
  if (rejoining) return rejoining;
  $('net').textContent = 'Reconnecting…';
  const code = seat.code, mine = rejoining = (async () => {
    for (let i = 0; ; i++) {
      let got = null, err = null;
      try { got = await NET.joinCrew(code, NET.lastUsed().name ?? ''); } catch (e) { err = e; }
      if (rejoining !== mine) { if (got && seat) NET.saveSeat(seat); return; }   // I started or joined another crew meanwhile: the late join must not take this tab's seat
      if (got) { seat = got; go(); return; }
      if (NET.seatIsGone(err)) return seatGone(err);
      await new Promise(r => setTimeout(r, NET.retryMs(i)));
      if (rejoining !== mine) return;
    }
  })().finally(() => { if (rejoining === mine) rejoining = null; });
  return mine;
}
// No way back in. From the range, start on a fresh page: the old crew's carts and props are still in this one.
const GONE = 'range-rat.gone';
function seatGone(e) {
  link?.close(); link = null;
  NET.forgetSeat();
  const closed = e.status === 404;
  if ($('title').classList.contains('hidden')) {
    try { sessionStorage.setItem(GONE, closed ? 'closed' : e.message); location.reload(); return; } catch { /* no storage: say it here */ }
  }
  $('net').textContent = '';
  $('hud').classList.add('hidden');
  $('title').classList.remove('hidden');
  if (closed) crewClosed(); else $('join-error').textContent = e.message;
}

// Night one (council round 4, §4.5): the live lobby roster, the share link, the crew code on
// the report and pause cards, and the late-joiner's what-to-do toast.
let joinToastFor = null;
function renderLobby() {
  const code = $('code').textContent;
  document.querySelectorAll('.crew-code-text').forEach(el => H.text(el, code));   // wave 2: the writes here only on change
  if (crew.phase !== 'lobby') return;
  H.text($('lobby-code'), code);
  $('lobby-link').textContent = NET.joinLink(code).replace(/^https?:\/\//, '');
  H.html($('lobby-roster'), JSON.stringify(crew.players.map(p => [p.color, p.online, p.name, p.id === me.id])), () => crew.players.map(p => `<li style="--c:${p.color}" class="${p.online ? '' : 'off'}"><span class="dot"></span>${esc(p.name)}${p.id === me.id ? ' <i>(you)</i>' : ''}</li>`).join(''));
  const n = crew.players.filter(p => p.online).length || crew.players.length;
  H.text($('start'), `Open the range (${n} Rat${n === 1 ? '' : 's'} here)`);
  $('lobby').querySelector('.shop-toggle')?.classList.toggle('hidden', (crew.day ?? 1) <= 1 && (crew.venue ?? 0) === 0);
  const goal = $('lobby').querySelector('.goal-line');   // playtest round 2 #15: day 1 has no target
  if (goal) H.text(goal, lobbyTagline(crew.venue ?? 0, !!crew.endless, crew.day ?? 1));   // council round 11 8.13: one per venue
}
function copyJoinLink() {
  const url = NET.joinLink($('code').textContent);
  const done = () => { $('copy-link').textContent = 'Copied!'; setTimeout(() => { $('copy-link').textContent = 'Copy link'; }, 1800); };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done, () => {});
  else { const t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch {} t.remove(); }
}
$('copy-link').addEventListener('click', copyJoinLink);
let stampUntil = 0;   // the bell's stamp holds the report card this long (round 6 #3); the 'quota' event sets it
function showPhase() {
  $('hud').classList.toggle('in-lobby', crew.phase === 'lobby');   // the lobby card owns the screen
  $('lobby').classList.toggle('hidden', crew.phase !== 'lobby' || !link);
  $('report').classList.toggle('hidden', crew.phase !== 'report' || !report || !!report?.ending || performance.now() < stampUntil);   // the ending has its own card
  document.body.classList.toggle('report-open', !$('report').classList.contains('hidden'));   // playthrough 5 A9: the toast moves up
  $('crewline').classList.toggle('hidden', crew.phase === 'report');   // playtest round 2 #14: the report's panels would sit on the crew list
  renderLobby();
  if (crew.phase === 'shift' && link && joinToastFor !== link) {
    joinToastFor = link;
    const left = Math.max(0, crew.shiftSecs - crew.shiftT);
    if (crew.shiftT > 3 && left > 5) toast(joinLine(crew, left), 4);   // loop 11 (C #5): names a live event
  }
  if (crew.phase === 'report' && !$('report').classList.contains('hidden')) sayer.report();   // the card is open: feedback may show again
  if (crew.phase === 'report' && report) {
    $('report-body').innerHTML = `<h2>Day ${report.day} is done</h2>
      <p class="big-stat">${signedMoney(report.cash)} <small>${report.deposited} balls banked</small></p>
      ${report.helped ? `<p>Banked by hired help <b>${report.helped}</b></p>` : ''}
      ${report.carted ? `<p>Scooped by the cart <b>${report.carted}</b></p>` : ''}
      ${report.swings ? `<p>Hit the Cart <b>${report.pings ?? 0} pings from ${report.swings} swings</b></p>` : ''}
      ${report.knockdowns ? `<p>Knockdowns <b>${report.knockdowns}</b></p>` : ''}
      ${report.runOver ? `<p>Run over <b>${report.runOver}</b></p>` : ''}
      ${report.unwashed > 0 ? `<p>Unwashed at the bell <b>${report.unwashed} · missed ${money(report.lostPremium ?? 0)}</b></p>` : ''}
      <p>In the bank <b id="report-bank">${money(crew.promotedTo ? crew.cash : report.bank)}</b></p>
      ${report.mowe ? `<p class="stamp hit"><b>${moweRow(report.mowe)}</b></p>` : ''}
      ${reportRowsHtml(report.rows)}
      ${report.quota ?`<p class="stamp ${report.quota.hit ? 'hit' : 'miss'}">${targetStamp(report.quota)} <b${!report.quota.hit && (report.quota.need != null ? report.quota.clean >= report.quota.need : report.quota.bv >= report.quota.target) ? ' class="pass"' : ''}>${report.quota.need != null ? reportRow(report.quota) : `BV ${money(report.quota.bv >= 100 ? Math.round(report.quota.bv) : report.quota.bv)} / ${money(report.quota.target >= 100 ? Math.round(report.quota.target) : report.quota.target)}`}${report.quota.hit ? ` · +${money(report.quota.bonus)}` : ''}</b></p>` : ''}
      ${report.quota?.gauge != null ? `<p${report.quota.gaugeOk ? '' : ' class="stamp miss"'}>${crew.venue === 3 ? 'Crowd (last 2 min)' : crew.venue === 4 ? 'Zoning at the bell' : 'Venue gauge at the bell'} <b>${Math.round(report.quota.gauge * 100)}% · ${report.quota.gaugeOk ? 'held' : report.quota.out ?? report.quota.why ?? 'under 50%'}</b></p>` : ''}
      ${report.sealCash > 0 ? `<p>${sealRow(report.sealCash).replace(': ', ': <b>')}</b></p>` : ''}
      ${report.spotless ? `<p class="stamp hit"><b>${spotlessRow(report.spotless, money)}</b></p>` : ''}
      ${report.tomorrow ? `<p class="dim">${report.tomorrow}</p>` : ''}`;
  }
  if (crew.phase === 'report' && report && !$('report').classList.contains('hidden')) startBeats();   // wave 4: the beats play over it, once
  if (crew.phase === 'shift') relockMouse();
  else releaseMouse();
}

$('create').addEventListener('click', () => enter('create'));
initSkip({ onPick: id => enter('skip', id) });
initCredits();   // fb4-polish: the title's Credits line, authors and licences only (web/js/creditsui.js)   // round 11: "Skip ahead (test)" on dev + localhost only (web/js/skip.js)
$('join').addEventListener('click', () => enter('join'));
$('join-code').addEventListener('keydown', e => { if (e.key === 'Enter') enter('join'); });
$('start').addEventListener('click', startShift);
// Council round 13 8.2/8.3 (builder 4): Next shift / Ready ignores Ⓐ/Space for 1.5 s after a card closes and wants a
// fresh press (a held Space's key-up skipped the final report); it shows pressed at once, and a double press is one.
const readyGate = createReadyGate();
const readyNow = () => performance.now() / 1000;
// Wave 4 (report lane): the day's beats (daybeats.js) over the report. Ready waits out the grace after them too, so the
// Ⓐ / Space that skipped the last beat never readies.
const dayBeats = createDayBeats({ centre: sayer.centre, onDone: () => { if (!$('report').classList.contains('hidden')) focusFirst($('report')); } });
function startBeats() {
  const v = crew.venue ?? 0, goals = crew.endless || !crew.goals?.rows?.length ? null : crew.goals;
  dayBeats.start({ key: `${$('code').textContent}:${report.day}`, report, bank: crew.promotedTo ? crew.cash : report.bank, goals, callouts: report.callouts,
    goalsTitle: v >= LAST_CARD ? 'The Last Bucket' : `The goal card: ${VENUE_RULES[v + 1]?.name ?? 'the next range'}` });
}
setInterval(() => readyGate.frame(readyNow(), !!document.querySelector('#story-card.on') || !!$('endcard') || dayBeats.up), 100);
for (const [ev, fn] of [['keydown', e => readyGate.keyDown(readyNow(), e.repeat)], ['keyup', e => readyGate.keyUp(readyNow())]])
  document.addEventListener(ev, e => { if (e.key === ' ' || e.key === 'Enter') fn(e); }, true);
$('next').addEventListener('click', e => {
  if (!readyGate.allow(readyNow(), e.detail > 0 ? 'mouse' : null)) return;
  const b = $('next'); b.style.filter = 'brightness(0.75)'; b.style.transform = 'scale(0.96)';
  setTimeout(() => { b.style.filter = ''; b.style.transform = ''; }, READY.PRESSED * 1000);
  startShift();
});
// The clock-out button with a free mouse (the pointer is usually locked: F does it then): press holds the vote.
$('clockout').addEventListener('pointerdown', e => { e.preventDefault(); if (canClockOut()) yHold = { kind: 'clockout', t: 0 }; });
for (const ev of ['pointerup', 'pointerleave']) $('clockout').addEventListener(ev, () => { if (yHold?.kind === 'clockout') { clockOutRelease(); yHold = null; } });
$('resume').addEventListener('click', () => pause(false));
$('settings-open').addEventListener('click', () => openSettings(true));
$('pause-shop').addEventListener('click', () => { pause(false, false); toggleStore(true); });   // the shop without the D-pad: Menu, then Shop
$('controls-open').addEventListener('click', () => openControls(true));
$('controls-open-title')?.addEventListener('click', () => openControls(true));
$('store-close').addEventListener('click', () => toggleStore(false));
$('leave').addEventListener('click', () => { link?.close(); link = null; try { sessionStorage.clear(); } catch {} location.reload(); });
{
  const last = NET.lastUsed();
  if (last.name) $('name').value = last.name;
  if (last.code) $('join-code').value = last.code;
  const s = NET.seatInTab();
  const linked = NET.codeFromUrl();    // the ?c=CODE share link: prefill the code, ask for a name
  if (linked) { $('join-code').value = linked; if (!(s && s.code === linked)) { if (last.name) enter('join'); else $('name').focus(); } }
  if (s && (!linked || s.code === linked)) { seat = s; rejoin(); }       // a reload: back into the same seat
  let gone = null; try { gone = sessionStorage.getItem(GONE); sessionStorage.removeItem(GONE); } catch {}
  if (gone && !linked) { if (gone === 'closed') crewClosed(); else $('join-error').textContent = gone; }   // seatGone sent me here
}

// ---------------------------------------------------------------- input
// The static hint lines are written from bindings.js once (the CSS shows the pad or keyboard one).
if (isXbox(navigator.userAgent)) document.body.classList.add('pad');
$('title-kb').textContent = titleHint('key'); $('title-gp').textContent = titleHint('pad');
$('storehint-kb').textContent = storeHint('key'); $('storehint-gp').textContent = storeHint('pad');
const keys = new Set();
const typing = () => ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
// Key events that are really the controller (padkeys.js) become pad buttons: pollPad reads them with the real ones.
// The kitchen, the garage, the chest and the Controls screen read the arrows themselves (held, or to turn a page), so there they stay keys.
const keyPad = createKeyPad(), ownKeys = () => kitchen.isOpen || garage.isOpen || chestCheck.isOpen || !$('controls').classList.contains('hidden');
const padKeyOpts = () => ({ xbox: isXbox(navigator.userAgent) && !ownKeys(), typing: typing() && document.activeElement.type !== 'range' });
let lastKey = '';   // for ?padlog
addEventListener('keydown', e => {
  lastKey = `${e.code || '-'}/${e.key}/${e.keyCode}`;
  const kb = padKeyButton(e, padKeyOpts());
  if (kb >= 0) { keyPad.press(kb, performance.now()); e.preventDefault(); return; }
  lastInput = 'mouse';   // keyboard and mouse are one device here
  document.body.classList.remove('pad');   // fb2 input: the hints follow the device last used
  if (typing()) { if ((e.code === 'ArrowUp' || e.code === 'ArrowDown') && menuArrow(e)) e.preventDefault(); return; }   // up / down leave a name box or a slider (left / right stay its own)
  if (chestCheck.isOpen) { if (chestCheck.handleKey(e)) e.preventDefault(); return; }
  if (kitchen.isOpen) { if (kitchen.handleKey('down', e)) e.preventDefault(); if (!kitchen.isOpen && crew.phase === 'shift') lockMouse(); return; }
  if (garage.isOpen) { if (garage.handleKey('down', e)) e.preventDefault(); if (!garage.isOpen && crew.phase === 'shift') lockMouse(); return; }
  if (dayBeats.up) {   // wave 4: Space next, Esc to the report; fb4-qa: Tab still opens the shop (the report under it)
    if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) dayBeats.next(); else if (e.code === 'Escape') dayBeats.summary();
    else if (e.code === 'Tab' && !e.repeat && link) { dayBeats.summary(); toggleStore(true); }
    e.preventDefault(); return;
  }
  if (deckCam.on && !e.repeat) { deckCamEnd(); e.preventDefault(); return; }   // council round 10 #4: any key skips the Deck Cam
  // Round 12: a story card up (and no menu): Space / Enter next, Esc skips the beat. Nothing else sees the key.
  // fb4 story: under the arrival flyover any other key skips the briefing too (keySkips).
  if (r2?.flying && storyCard.up && !menuOpen() && keySkips(e.code)) { if (!e.repeat) storyCard.skip(); e.preventDefault(); return; }
  if (storyCard.up && !menuOpen() && ['Space', 'Enter', 'Escape'].includes(e.code)) { if (!e.repeat) (e.code === 'Escape' ? storyCard.skip() : storyCard.press()); e.preventDefault(); return; }
  if (['market', 'drinks'].includes(menuRoot()?.id)) {   // these two lie over another card: no game key reaches under them
    if (e.code === 'Escape') { if (!e.repeat) menuRoot().querySelector('[data-back]').click(); e.preventDefault(); return; }
    if (!menuArrow(e)) return;
    e.preventDefault(); return;
  }
  if (storeOpen && shopView.handleKey(e)) { e.preventDefault(); return; }   // wave 2: Q / E page the shop, the arrows move focus
  if (menuArrow(e)) { e.preventDefault(); return; }   // wave 3 run lane: the arrows move focus on every other card too
  SFX.unlock();
  keys.add(e.code);
  if (e.code === 'Space' && !e.repeat) jumpPress = true;   // fb2 input: Space jumps (click is Use); in water it floats you up (inputHooks.floatUp)
  if (e.code === 'KeyE' && !e.repeat && !r2?.cctvOn) interactPress();   // fb4 controls: Interact
  if (e.code === 'KeyQ' && !e.repeat && !r2?.cctvOn) cycleHand();   // the hand item
  if (e.code === 'KeyV' && !e.repeat && !r2?.cctvOn) toggleKnife();   // fb4 answers: the knife out / away
  const slot = /^Digit[123]$/.test(e.code) && !e.repeat && !r2?.cctvOn ? slotKey(+e.code[5], { pack: me.pack, knife: my.knife }) : null;
  if (slot) swapHand(1, slot);   // fb4 controls: 1 / 2 / 3 pick a slot (CS:GO style)
  if (e.code === 'KeyH' && !e.repeat && link && !r2?.cctvOn) openControls(true);   // the Controls screen
  if (e.code === 'KeyF' && !e.repeat) callPress();   // fb4 controls: Call (hold: clock out, drones)
  // fb4 controls: Esc closes the open mode before it pauses: a latched crank, then the CCTV (cctv.js reads its own Esc), the shop.
  if (e.code === 'Escape' && link && !e.repeat) { if (storeOpen) toggleStore(false); else if (r2?.cctvOn) {} else if (!backOut()) pause(!paused); }
  if (e.code === 'Tab' && link) { e.preventDefault(); toggleStore(); }
  if (e.code === 'KeyC' && !e.repeat && link && !r2?.cctvOn) r2?.toggleCCTV();   // Corporate CCTV (from the Club)
});
addEventListener('keyup', e => { const kb = padKeyButton(e, { xbox: isXbox(navigator.userAgent) }); if (kb >= 0 && keyPad.release(kb)) return;   // whatever has focus by now: a key-button that went down comes up
  if (chestCheck.isOpen) return; if (kitchen.isOpen) { kitchen.handleKey('up', e); return; } if (garage.isOpen) { garage.handleKey('up', e); return; } keys.delete(e.code); if (e.code === 'KeyE') interactRelease(); if (e.code === 'KeyF') callRelease(); });
// The window lost focus: the key-up or button-up will never come, so every hold lets go here (a held cart tap does not board).
addEventListener('blur', () => { keys.clear(); keyPad.clear(); clockOutRelease(); yHold = null; releaseAct(); interactRelease(); });
addEventListener('pointerdown', () => SFX.unlock());
// Pointer lock can be refused (embedded views, no user gesture): swallow that
// and fall back to the arrow keys for looking.
function lockMouse() { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch {} }
// Owner playtest 3 §7.3: on a pad the pointer lock is never touched. Releasing it on Xbox Edge shows the system
// cursor ("it releases the mouse"), and a pad press is no user gesture to get it back. The game never leaves full screen (test/pad.test.mjs).
let lastInput = 'mouse';   // 'pad' | 'mouse': the device that moved last
let jumpPress = false;     // A / Space went down since the last frame (jump.js)
function releaseMouse() { if (lastInput === 'mouse' && document.pointerLockElement === canvas) document.exitPointerLock?.(); }
function relockMouse() { if (lastInput === 'mouse') lockMouse(); }
addEventListener('mousedown', () => { lastInput = 'mouse'; document.body.classList.remove('pad'); }, true);
addEventListener('mousemove', e => { if (e.movementX || e.movementY) { lastInput = 'mouse'; document.body.classList.remove('pad'); } }, true);
canvas.addEventListener('pointerdown', e => { if (playing()) swing.pointerDown(e); });
addEventListener('pointerdown', e => { if (kitchen.isOpen) kitchen.handlePointer('down', e); else if (garage.isOpen) garage.handlePointer('down', e); });
addEventListener('pointermove', e => { if (kitchen.isOpen) kitchen.handlePointer('move', e); else if (garage.isOpen) garage.handlePointer('move', e); else if (swing.enabled) swing.pointerMove(e); });
addEventListener('pointerup', e => { if (kitchen.isOpen) kitchen.handlePointer('up', e); else if (garage.isOpen) garage.handlePointer('up', e); else if (swing.enabled) swing.pointerUp(e); });
canvas.addEventListener('mousedown', e => {
  if (deckCam.on) { deckCamEnd(); return; }   // council round 10 #4: a click skips the Deck Cam
  if (storyCard.up && e.button === 0) { storyCard.press(); return; }   // round 12: a click moves the story card on
  if ((e.button !== 0 && e.button !== 2) || !playing()) return;
  if (document.pointerLockElement !== canvas) lockMouse();
  if (e.button === 2) { if (!r2?.cctvOn) interactPress(); return; }   // fb4 answers: the right button is a second Interact (E)
  pressAct();
});
canvas.addEventListener('contextmenu', e => e.preventDefault());   // the right button is Interact, never the page menu
addEventListener('mouseup', e => { if (e.button === 0) releaseAct(); if (e.button === 2) interactRelease(); r2?.setMouseDown(false); });
addEventListener('mousedown', e => { if (e.button === 0) r2?.setMouseDown(true); });
// The wheel zooms the CCTV; in play it steps the hand slot (fb4 controls), one step per notch however fast it spins.
let wheelAt = 0, wheelSum = 0;
addEventListener('wheel', e => {
  if (r2?.cctvOn) { r2.wheel(e); return; }
  if (!playing() || menuOpen()) return;
  wheelSum += e.deltaY; const now = performance.now();
  if (Math.abs(wheelSum) < 40 || now - wheelAt < 140) return;
  wheelAt = now; swapHand(Math.sign(wheelSum)); wheelSum = 0;
}, { passive: true });
addEventListener('mousemove', e => {
  r2?.mouseMove(e);
  if (r2?.capturing()) return;                      // cranking, CCTV, or a venue reveal
  if (document.pointerLockElement !== canvas || driving() || swing.dragging) return;
  me.yaw -= e.movementX * 0.0025 * SET.get().look;
  me.pitch = Math.max(PITCH_MIN, Math.min(1.2, me.pitch - e.movementY * 0.0025 * SET.get().look * (SET.get().invertY ? -1 : 1)));
});
// The store: open any time with Tab / D-pad up. The range keeps going while you shop. Wave 2 (ui lane): the same modal
// opens over the report and the lobby (their Shop button, or Tab); closing it hands focus back to that Shop button.
let storeOpen = false;
const shopHost = () => ['report', 'lobby'].map($).find(el => !el.classList.contains('hidden') && !el.querySelector('.shop-toggle')?.classList.contains('hidden')) ?? null;
function toggleStore(on = !storeOpen) {
  if (!link || on === storeOpen) return;
  const host = shopHost();
  if (on && menuOpen() && !host) return;
  if (on && !host && crew.phase === 'lobby') return;
  storeOpen = on;
  $('store').classList.toggle('hidden', !on);
  $('store').classList.toggle('in-shift', on && !host);
  shopKey = '';
  if (on) { renderShop(); shopView.open(); releaseMouse(); keys.clear(); return; }
  shopView.close();
  if (host) host.querySelector('.shop-toggle')?.focus();
  else if (crew.phase === 'shift' && !menuOpen()) relockMouse();
}
// Settings (web/js/settings.js): a card of its own, reached from the pause menu.
function openSettings(on) {
  $('settings').classList.toggle('hidden', !on);
  $('pause').classList.toggle('hidden', on || !paused);
  if (on) { SET.render($('settings'), { aaStatus, vr: vr.on, onBack: () => openSettings(false) }); focusFirst($('settings')); }
  else if (paused) $('settings-open').focus();   // fb2 qa: B hands focus back to the Settings button
  else focusFirst($('pause'));
}
// The Controls screen (controlsui.js, from bindings.js): from the title card, the pause menu, View or H.
// It opens over whatever card is up (or over play, which it pauses) and gives that back on close.
let controlsUI = null, controlsBack = null;
function openControls(on) {
  const el = $('controls');
  if (!el) return;
  if (!on) {
    if (el.classList.contains('hidden')) return;
    el.classList.add('hidden');
    const back = controlsBack; controlsBack = null;
    // fb2 qa: B hands focus back to the button that opened the Controls screen (design/ui-style.md); on the title
    // this also keeps focus off the name box (focusing it on Xbox opens the system keyboard)
    if (back === 'pause') { $('pause').classList.remove('hidden'); $('controls-open').focus(); }
    else if (back === 'title') { $('title').classList.remove('hidden'); $('controls-open-title').focus(); }
    else if (back === 'play') pause(false);
    return;
  }
  if (!el.classList.contains('hidden')) return;
  const from = !$('pause').classList.contains('hidden') ? 'pause' : !$('title').classList.contains('hidden') ? 'title' : playing() ? 'play' : null;
  if (!from && menuOpen()) return;   // a report, shop or card of its own: leave it alone
  if (from === 'play') pause(true);
  controlsBack = from === 'play' ? 'play' : from;
  $('pause').classList.add('hidden'); $('title').classList.add('hidden');
  if (vr.presenting) {   // in a headset the card shows the two hands, and offers the walkthrough again
    controlsUI = null; ensureStyle(document); el.onkeydown = null;
    el.innerHTML = vrControlsHtml(SET.get().vrHand === 'left');
    el.querySelector('#controls-back').addEventListener('click', () => openControls(false));
    el.querySelector('#controls-coach').addEventListener('click', () => { vr.coach.again(); openControls(false); if (paused) pause(false); });
  } else controlsUI = createControls(el, { onBack: () => openControls(false), startDev: document.body.classList.contains('pad') ? 'pad' : 'key' });
  el.classList.remove('hidden');
  focusFirst(el);
}
SET.onChange(s => {
  SFX.setVolumes({ master: s.master, sfx: s.sfx }); AMB.setVolume(s.ambience);
  const pa = r2?.pa; if (pa) { pa.setVolume(s.pa); pa.setVoiceEnabled(s.paMode === 'voice'); }
  perf.setGraphics(s.graphics);
});
const hinter = SET.createHinter();
// First-time hints are TIP items: the lowest kind, shown only after 2 s of quiet, dropped after 60 s in the queue.
let beersPoured = 0;
function showHint(msg) { say('TIP', msg); }
// The pause menu's Goals panel (council round 10 #1; builder 1's goals.js card): what the crew needs, as the report shows it.
let pauseGoalsKey = '';
function pauseGoals() {
  const root = $('pause'), rows = crew.goals?.rows ?? [];
  let el = root?.querySelector('.pause-goals');
  if (!root || !rows.length) { el?.remove(); pauseGoalsKey = ''; return; }
  if (!el) { el = document.createElement('div'); el.className = 'sheet promo pause-goals'; const row = root.querySelector('.row'); if (row) row.before(el); else root.append(el); }
  const v = crew.venue ?? 0, title = v >= LAST_CARD ? 'The Last Bucket' : `The goal card: ${VENUE_RULES[v + 1]?.name ?? 'the next range'}`;
  const key = JSON.stringify([title, rows, crew.goals.reward]);
  if (key !== pauseGoalsKey) { pauseGoalsKey = key; el.innerHTML = '<h3>' + esc(title) + '</h3>' + cardHtml(rows, { rewardNow: crew.goals.reward ?? 0, esc }); }
}
function pause(on, relock = true) {   // relock false: another card opens next (the shop), so the mouse stays free
  if (!link) return;
  if (!on) { $('settings').classList.add('hidden'); $('controls').classList.add('hidden'); controlsBack = null; }
  paused = on;
  if (on) { pauseGoals(); $('pause-shop').classList.toggle('hidden', crew.phase !== 'shift'); }
  $('pause').classList.toggle('hidden', !on);
  if (on) { releaseMouse(); focusFirst($('pause')); } else if (relock && crew.phase === 'shift') relockMouse();
}

// ---------------------------------------------------------------- controller
// Menus are driven with the D-pad or left stick plus Ⓐ, like a console app.
const menuOpen = () => kitchen.isOpen || garage.isOpen || chestCheck.isOpen || !!$('endcard') || !!recap.el() || ['title', 'lobby', 'report', 'pause', 'settings', 'controls', 'store', 'drinks', 'market'].some(id => !$(id).classList.contains('hidden'));
const menuRoot = () => $('endcard') ?? recap.el() ?? ['market', 'drinks', 'controls', 'settings', 'pause', 'store', 'report', 'lobby', 'title'].map($).find(el => !el.classList.contains('hidden')) ?? null;
// Owner playtest 3 §7.3: a card's primary button ([data-primary], the shop's first affordable Buy) takes focus.
const focusPrimary = root => { if (root) primaryOf(navTargets(root), root.id)?.focus(); };
function focusFirst(root) { if (root && !root.contains(document.activeElement)) focusPrimary(root); }
// Wave 3 (run lane): the arrow keys move focus on a card the way the D-pad does (design/controls.md "Move focus"). Before,
// only the shop and the Controls screen took them, so after the report's shop closed (focus back on its Shop button) a
// keyboard had no way to Next shift: Tab toggles the shop, Enter re-opened it. The shop and the Controls screen keep
// their own arrow handling; a focused text box or slider keeps its native arrows (typing() returns earlier).
const ARROW_DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function menuArrow(e) {
  const a = ARROW_DIR[e.code], root = a ? menuRoot() : null;
  if (!root || root.id === 'store' || root.id === 'controls') return false;
  const cur = root.contains(document.activeElement) ? document.activeElement : null;
  const to = !cur && root.id === 'title' ? $('create') : navPick(cur, navTargets(root), a[0], a[1]);
  if (to && to !== cur) to.focus();
  return true;
}
// Whenever a different card becomes the menu root, focus its primary (not the title: its first target is the
// name box, and focusing that on Xbox opens the system keyboard), and hold Ⓐ off for a moment (menufocus.js).
let menuWas = null, menuAt = 0;
function trackMenu(root) {
  if (root === menuWas) return;
  menuWas = root; menuAt = performance.now(); navHeld = 0.28;
  if (root && root.id !== 'title') focusFirst(root);
}

const jmp = newJump();   // my hop: jmp.y is the height above the ground (cosmetic; the ground rules never change)
let pad = null, navHeld = 0, rtSpray = false;
const padHolds = createPadHolds({ [BTN.RT]: releaseAct, [BTN.X]: interactRelease, [BTN.LB]: callRelease });
const padlog = createPadlog(new URLSearchParams(location.search).has('padlog'));
// Edge on Xbox starts every page in mouse mode (a virtual cursor): say it's a gamepad, and keep saying so (padmode.js).
const padMode = createEmulationKeeper({ nav: navigator, targets: [window, document] });
function pollPad(dt) {
  padMode.tick(dt);
  pad = readPad(vr.pads(navigator.getGamepads?.()), pad, keyPad.held(performance.now()));
  padHolds.step(pad);
  if (dayBeats.up) {   // wave 4: the day's beats eat the pad: Ⓐ next, Ⓑ to the report
    if (pad?.active) { document.body.classList.add('pad'); lastInput = 'pad'; }
    if (pad?.pressed[BTN.A]) dayBeats.next();
    else if (pad?.pressed[BTN.B]) dayBeats.summary();
    rtSpray = false; return [0, 0];
  }
  const root = menuRoot();
  const wasRoot = menuWas;
  trackMenu(root);
  if (root !== wasRoot) padMode.poke();   // every card change: report, end card, shop, next day
  if (pad && !kitchen.isOpen) focusGuard({ root, active: document.activeElement, doc: document, primary: () => primaryOf(navTargets(root), root.id) })?.focus();   // never leave the pad on a dead control
  padlog.update({ key: lastKey, emu: navigator.gamepadInputEmulation, down: pad?.down, root, active: document.activeElement, fullscreen: document.fullscreenElement, lock: document.pointerLockElement });
  if (!pad) { rtSpray = false; navHeld = 0; return [0, 0]; }   // no pad yet: its first press must still move focus (a pad only appears once a button goes down)
  if (pad.active) { document.body.classList.add('pad'); lastInput = 'pad'; }
  if (chestCheck.isOpen) { rtSpray = false; chestCheck.stepPad(pad); return [0, 0]; }
  if (kitchen.isOpen) { rtSpray = false; kitchen.stepPad(pad, dt); return [0, 0]; }
  if (garage.isOpen) { rtSpray = false; garage.stepPad(pad, dt); return [0, 0]; }
  if (root) {
    rtSpray = false;
    const dx = (pad.down[BTN.RIGHT] ? 1 : 0) - (pad.down[BTN.LEFT] ? 1 : 0) || Math.round(pad.lx);
    const dy = (pad.down[BTN.DOWN] ? 1 : 0) - (pad.down[BTN.UP] ? 1 : 0) || Math.round(pad.ly);
    if (dx || dy) {
      if ((navHeld -= dt) <= 0) {
        const targets = navTargets(root), cur = root.contains(document.activeElement) ? document.activeElement : null;
        const to = !cur && root.id === 'title' ? $('create')   // fb2 qa: the title's first step lands on Start, not the name box (that opens the Xbox keyboard)
          : dx && !dy && SET.padAdjust(cur, dx) ? cur : navPick(cur, targets, dx, dy);   // a focused slider eats left/right
        if (to && to !== cur) to.focus();
        else if (!to && root.id === 'store' && pad.pressed[BTN.UP] && !shopHost()) { toggleStore(false); return [0, 0]; }   // D-pad ↑ at the top closes the in-shift shop
        navHeld = navHeld < -1 ? 0.12 : 0.28;   // first step slow, then repeat
      }
    } else navHeld = 0;
    if (pad.pressed[BTN.A]) {   // Ⓐ never clicks a button that wasn't already focused (menufocus.js)
      const focused = root.contains(document.activeElement) && document.activeElement !== root ? document.activeElement : null;
      const what = menuA({ focused, sinceOpen: (performance.now() - menuAt) / 1000 });
      if (what === 'focus') focusPrimary(root);
      else if (what === 'click') focused.click();
      else if (what === 'input') focused.focus();   // on Xbox, a focused input opens the keyboard
    }
    if (pad.pressed[BTN.Y] && root.id === 'report' && crew.players.filter(p => p.online).length > 1) $('next').click();   // Ⓨ: Ready
    if (root.id === 'controls') { controlsUI?.step(pageStep(pad)); if (pad.pressed[BTN.B] || pad.pressed[BTN.MENU] || pad.pressed[BTN.VIEW]) openControls(false); }   // LB / RB turn the page
    if (root.id === 'store') { const d = pageStep(pad); if (d) shopView.page(d); }   // wave 2 (ui lane): LB / RB page the shop
    if (pad.pressed[BTN.B] && root.id === 'pause') pause(false);
    if (pad.pressed[BTN.B] && root.id === 'recapcard') recap.close();   // round 11: the night card
    if ((pad.pressed[BTN.B] || pad.pressed[BTN.MENU]) && root.id === 'settings') openSettings(false);
    if (pad.pressed[BTN.B] && root.id === 'store') toggleStore(false);   // §7.3: View no longer opens or closes the shop
    if (pad.pressed[BTN.MENU] && root.id === 'pause') pause(false);
    return [0, 0];
  }
  if (pad.pressed.some(Boolean)) SFX.unlock();
  if (storyCard.up) {   // round 12: Ⓐ next card, Ⓑ skip the beat (eaten here: no pick-up, no unlatch); you can still walk
    if (pad.pressed[BTN.A]) { storyCard.press(); pad.pressed[BTN.A] = false; }
    if (pad.pressed[BTN.B]) { storyCard.skip(); pad.pressed[BTN.B] = false; }
    if (r2?.flying && padSkips(pad.pressed, BTN.A)) storyCard.skip();   // fb4 story: any other button skips the flyover's briefing
  }
  if (r2?.flying) { rtSpray = false; return [0, 0]; }   // fb4 story: the flyover eats the pad (the sticks too)
  if (deckCamPad(pad)) { rtSpray = false; return [0, 0]; }   // council round 10 #4: the cut eats the pad (and a press skips it)
  // fb4 controls (design/controls.md): A jumps (floats up in water), RT uses your hand, X works things (and the cart),
  // Y swaps the hand slot, LB calls (holds), B backs out (and gets out of a cart).
  if (pad.pressed[BTN.A]) jumpPress = true;
  if (pad.pressed[BTN.RT] && !driving() && !r2?.cctvOn) { padHolds.start(BTN.RT); pressAct(true); }
  if (pad.pressed[BTN.B] && !backOut() && driving() && playing()) link.act({ t: 'leave' });
  if (pad.pressed[BTN.X] && !r2?.cctvOn) { padHolds.start(BTN.X); interactPress(); }
  if (pad.pressed[BTN.Y] && !r2?.cctvOn) cycleHand();
  if (pad.pressed[BTN.LB] && !r2?.cctvOn) { padHolds.start(BTN.LB); callPress(); }
  if (pad.pressed[BTN.VIEW] && !r2?.cctvOn) openControls(true);
  if (pad.pressed[BTN.MENU]) pause(true);
  if (pad.pressed[BTN.UP]) toggleStore(true);
  if (pad.pressed[BTN.DOWN] && !r2?.cctvOn) r2?.toggleCCTV();
  const pb = padBindings(pad, { wand: me.wand, driving: driving(), cctv: !!r2?.cctvOn, swing: swing.enabled, rtSpray });   // §7.1-7.2 (padbind.js)
  rtSpray = pb.rtSpray;
  if (pb.sprint) padSprint = true;
  if (pb.knife) toggleKnife();   // fb4 answers: R3, never at a crew bay (the right stick is the club there)
  if (swing.enabled) { swing.stepPad(pad, dt, performance.now()); if (swing.state.phase === 'idle' && !vr.presenting && !r2?.capturing()) me.yaw -= aimTurn(pad.rx, pad.ry) * dt * SET.get().look; }   // sideways aims, back starts the swing
  else if (!driving() && !r2?.capturing() && !views?.lockLook()) {
    me.yaw -= pad.rx * 2.6 * dt * SET.get().look;
    me.pitch = Math.max(PITCH_MIN, Math.min(1.2, me.pitch - pad.ry * 1.8 * dt * SET.get().look * (SET.get().invertY ? -1 : 1)));
  }
  return [pad.lx, pad.ly];
}

// ---------------------------------------------------------------- HUD
// Your own feedback: a TOAST in the queue (3 s to live: stale feedback is dropped, never shown late). `key` updates in place.
// Cart care (cartcare.js): one popup each time the cart I drive gets worse (dented, breaking down, low, dry), with a
// sound and a pointer to the shed; a mate hears one feed line. Stop a cart that needs the shop in the service spot and
// the shop opens with the driver still seated (in the seat, Interact is "Get out", so nothing else could open it).
const careSt = careState(), careMates = matesState(), upSt = driveUpState(), careAt = { x: GARAGE.AT.x, z: GARAGE.AT.z, y: 4.6, s: 1 };
let careArrowUntil = 0, drySeen = false;
let careItem = null, careKind = null, careCart = -1, careRetry = 0;   // the popup that is waiting in the centre queue, and whose it is
// The popup is on screen: now it counts as told, and now the sound, the buzz and the pointers go with it.
function careShown() {
  careMark(careSt, careCart, careKind);
  if (careKind === 'rough') SFX.clang();
  SFX.sputter(); tactile();
  edgeChev.show(GARAGE.AT.x, GARAGE.AT.z, CARE.POINT_SECS);
  if (carePoints(careKind)) careArrowUntil = performance.now() + CARE.ARROW_SECS * 1000;
}
// The bobbing arrow over the shed, for a while after a serious popup, while I drive (renderTodo scales the target, so it is reset here).
function careTarget() {
  if (performance.now() > careArrowUntil || !driving()) return null;
  careAt.y = 4.6; careAt.s = 1;
  return careAt;
}
const upNeed = c => !!crew.garage && me.down <= 0 && driveUpNeed(c, !!crew.garage.gas, !!crew.garage.repair && !crew.broken);
function fuelWatch(dt) {
  const shift = crew.phase === 'shift' && !!crew.garage, i = shift ? myCartIdx() : -1, c = i >= 0 ? crewCarts()[i] : null;
  // A Rat on foot hears about a dry cart once (the driver gets the empty line below; the red can flag over the cart says where).
  const dry = shift && !!crew.garage.gas && anyDry(crewCarts());
  if (dry && !drySeen && i < 0 && !me.can) toast(GARAGE_LINES.stalled, 3, 'fuel');
  drySeen = dry;
  if (!shift) { careReset(careSt); careItem = null; careArrowUntil = 0; return; }
  // One popup at a time. The queue may hold it behind a story card and drop it after 15 s (say.js TTL): it is told
  // only once it has been up, so a dropped one is asked for again.
  if (careItem) { if (careItem.shownAt != null) { careShown(); careItem = null; } else if (careItem.state === 'dropped') { careItem = null; careRetry = performance.now() + 1000; } }
  const kind = careItem || performance.now() < careRetry ? null : careStep(careSt, i, crewCarts(), crew.garage);
  if (kind) { careKind = kind; careCart = i; careItem = say('ALERT', CARE_LINES[kind], { key: kind === 'rough' ? 'carewear' : 'carefuel', secs: CARE.SHOW_SECS }); if (!careItem) careRetry = performance.now() + 1000; }
  { const m = matesStep(careMates, crewCarts(), me.id, crew.garage); if (m >= 0) feed(CARE_LINES.mate(nameOf(crewCarts()[m].driver))); }
  // The drive-up. A card, the pause menu or a story card up: nothing counts, and the spot stays as it was.
  if (i >= 0 && (!playing() || storyCard.up)) { upSt.still = 0; return; }
  const P = i >= 0 && crew.garage.open ? cartViews[i]?.pose : null;
  if (driveUpStep(upSt, P ? i : -1, P?.x ?? 0, P?.z ?? 0, P?.v ?? 0, !!P && upNeed(c), dt) && garageCart()) { P.v = 0; careArrowUntil = 0; openGarage(); }
}
function toast(msg, secs = 2.5, key) { say('TOAST', msg, { secs: Math.min(4, secs ?? 2.5), key }); }
// The checklist and the nudge slot step aside while the PA card, a memo or the stamp holds the centre (owner playtest).
// Council round 13 #2a: the arbiter decides. textBusy: a memo or anything above it (story, stamp, ALERT, PA) up or waiting.
const textBusy = () => sayer.centre.busy(PRI.MEMO) || storyCard.up;
const fightMute = createFightMute();   // round 13 #2c: the boss owns the screen (the nags wait; one summary line after)
// Council round 12, 9.4 (builder 4): the checklist slot stays down while any centre text shows or waits, and for 1 s
// after the last (morning.js checkGate), so it never flickers up between two of them.
const checkSt = { lastBusy: -Infinity };
const checkClear = () => checkGate(checkSt, { busy: sayer.centre.busy() || storyCard.up, waiting: sayer.pending > 0 || !!storyCard.model?.ready, t: performance.now() / 1000 });
// The checklist line is an idle claim on the arbiter (priority 4, steps aside for anything): it draws only while it is up.
let checkClaim = false;
function checkUp(want) {
  if (want !== checkClaim) { checkClaim = want; if (want) sayer.centre.request({ id: 'check', pri: PRI.CHECK, idle: true, kind: 'CHECK' }); else sayer.centre.release('check'); }
  const up = want && sayer.centre.up()?.id === 'check';
  if (up && !checkDrawn) sayer.clearOthers($('todo'));   // its first frame is its own, at any frame rate
  checkDrawn = up;
  return up;
}
let checkDrawn = false;
// fb4 dragon: the daily fly-by. dragon.js loads on the first one, builds the model per pass and frees it after.
// It waits (up to 10 s) while this Rat's screen is taken by a story card, a camera move or the chest's overlay.
let dragon = null;
const dragonHeld = () => storyCard.up || !!r2?.revealing || !!r2?.cctvOn || deckCam.on || chestCheck.isOpen || crew.phase !== 'shift';
function flyDragon(e) {
  import('./dragon.js').then(({ createDragon }) => {
    dragon ??= createDragon({ scene, camera, held: dragonHeld, honk: (pan, k) => SFX.dragonHonk(pan, k), hic: pan => SFX.dragonHic(pan) });
    dragon.fly(e);
  });
}
// fb4 eggs: the warning: the growl from the side it will come from and the one side line (it was the pass's line), every
// Rat at the same moment. dragon.js loads and the egg shader compiles now, so nothing hitches when the pass starts.
function warnDragon(e) {
  SFX.dragonGrowl(e.dir < 0 ? 0.6 : -0.6);
  if (once.ever('dragon')) feed(DRAGON_LINE, '#ffb347');   // after that the growl is enough
  import('./dragon.js');
  eggs.warm(renderer, camera);
}
// fb4 eggs: the dragon's eggs (eggrules.js; the server drops them as balls of kind 'egg').
const eggs = createEggs({ scene, camera });
const eggList = [];   // drawBalls's eggs this frame (reused)
const eggNear = b => { const d = Math.hypot(b.x - me.x, b.z - me.z); return { vol: Math.max(0, 1 - d / 70), pan: Math.max(-1, Math.min(1, (b.x - me.x) / 30)) }; };
function eggDropped() {   // the first of a pass says it in the side feed
  if (once.today('eggs')) feed(EGG_LINES.drop, '#ff7a2a');
}
function eggLanded(b) {
  b.landed = true;
  eggs.land(b.x, b.z);
  const n = eggNear(b); if (n.vol > 0) SFX.eggThud(n.pan, n.vol);
}
function eggGone(e, b) {
  if (e.pop) { eggs.pop(b.x, b.z); const n = eggNear(b); if (n.vol > 0) SFX.eggPop(n.pan, n.vol); return; }
  if (!e.by) return;
  if (e.by === me.id) { SFX.eggGrab(); feed(EGG_LINES.mine, '#ff7a2a'); }
  else if (crew.players.some(p => p.id === e.by)) feed(EGG_LINES.theirs(nameOf(e.by)), crew.players.find(p => p.id === e.by)?.color);
}
// Other Rats' news: a quiet 3-line feed on the left, 3 s a line (council round 3).
const once = createOnce({ day: () => crew.day ?? 0 }), nagLine = createNag({ now: () => performance.now() / 1000 });
const putFeed = createFeed($('feed'));
function feed(msg, color) { putFeed(msg, color); }   // a function: modules made above are handed it
function feedOften(key, one, many) { const line = nagLine(key, one, many); if (line) feed(line); }

// Day 1's shared checklist (crew.todo from the server): one step at a time, ticked off by anyone on
// the crew, with a bobbing arrow over the thing to go to (owner playtest: show, don't tell).
const TODO_TEXT = {
  pick: (t, k) => `Pick up a ball · ${k.btn}`,
  bank: (t, k) => `Bank them at the return · ${k.ibtn}  ${t.n}/${t.of}`,
  sign: (t, k) => me.wand ? `Spray the sign · hold ${k.btn}` : `Grab the pressure washer · ${k.ibtn}`,
  buy: (t, k) => { const p = cheapest(); return crew.cash >= p ? `Buy something · ${k.shop}` : `Bank ${money(p)}, then shop · ${money(crew.cash)}`; },
};
// The cheapest thing in the shop right now (prices scale with the Rats online).
function cheapest() {
  const size = Math.max(1, crew.players.filter(p => p.online).length), day = shopDay(crew.phase, crew.day ?? 1);
  let best = Infinity;
  const vday = shopVday();
  for (const item of SHOP) if (shopShows(item, crew.venue ?? 0, day, crew.endless, 1, vday, crew.up)) { const p = nextPrice(item.id, crew.up, size, item.id === 'dive' ? me.dive ?? 0 : me.gear ?? 0, crew.venue ?? 0, day, crew.endless, vday); if (p != null && p < best) best = p; }
  return Number.isFinite(best) ? best : 15;
}
const TODO_DONE = { pick: 'Picked up!', bank: 'Banked!', sign: 'Spotless!', buy: 'Bought!' };
const todoArrow = (() => {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, depthTest: false });
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.8, 16), mat); head.rotation.x = Math.PI; head.position.y = 0.4;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.8, 10), mat); shaft.position.y = 1.2;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 32), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthTest: false }));
  ring.rotation.x = -Math.PI / 2;
  g.add(head, shaft); head.renderOrder = shaft.renderOrder = ring.renderOrder = 999;
  scene.add(g); scene.add(ring); ring.visible = g.visible = false;
  return { g, ring };
})();
let todoKey = '', todoSeen = null, todoDoneT = 0, todoT = 0, basketStocked = false, basketWas = null;
function todoTarget(id) {
  const ball = () => { const b = nearestBall(80, false); return b ? { x: b.x, z: b.z, y: 0.6, s: 0.6 } : null; };
  if (id === 'pick') return ball();
  if (id === 'bank') return carrying() === 0 ? ball() : { x: SIM.STAND.x, z: SIM.STAND.z, y: 2.6, s: 1 };
  if (id === 'sign') { const sg = FIXTURE_BY_ID.sign; return me.wand ? { x: sg.x, z: sg.z, y: 3.4, s: 1 } : { x: WASH.STATION.x, z: WASH.STATION.z, y: 2.2, s: 1 }; }
  return null;
}
function renderTodo(dt) {
  const el = $('todo'); if (!el) return;
  todoT += dt;
  const list = crew.todo, pad = document.body.classList.contains('pad');
  let doneNow = null;
  if (list) {
    const done = new Set(list.filter(t => t.done).map(t => t.id));
    if (todoSeen) for (const id of done) if (!todoSeen.has(id)) { SFX.ping(); doneNow = id; }
    todoSeen = done;
    todoDoneT = list.every(t => t.done) ? todoDoneT + dt : 0;
  } else { todoSeen = null; todoDoneT = 0; }
  const cur = list?.find(t => !t.done) ?? null;
  // Day 2's one-line suggestion (council round 6 #10) uses this slot and arrow, only once the checklist is gone.
  basketStocked = crew.phase === 'shift' && (basketStocked || (crew.basket ?? 0) > 0);   // playthrough 5 A5: it held buckets this shift
  const basketRat = basketWas = fightMuted(crew.mower) ? null : emptyBasketRat(crew, basketStocked, FILL_POINT, basketWas);   // round 13 #2c: muted in the fight
  { const sum = fightMute.step(crew.mower); if (sum) feed(sum); }   // "3 customers left during the fight."
  ballReturn.alarm(!!basketRat);   // the dispenser's lamp
  const nudgeWant = !list || todoDoneT >= 3 ? garyExtra(withBasketAlarm(crew.mods?.nudge?.[me.id] ?? null, basketRat === me.id), garyParked(crew.gary)) : basketRat === me.id ? 'am:basket' : null;   // round 13 8.1: the alarm is the checklist's next line; §6.3: parked, chat him
  // Council round 14 6.4 (builder 4): one Gary line at a time, held ≥ 4 s; the stall/chat lines once, after a failed check
  const garyLine = garyGate.pick(nudgeWant, performance.now() / 1000);
  const nudge = garyLine ?? (typeof nudgeWant === 'string' && nudgeWant.startsWith('gary:') ? null : nudgeWant);
  const clear = checkClear();   // round 12, 9.4: every frame, so the 1 s quiet counts from the last text (was !textBusy())
  const show = checkUp((!!list && todoDoneT < 3 || !!nudge) && playing() && clear);   // round 13 #2a: through the arbiter
  const tg = show && nudge ? nudgeTarget(nudge, me.wand, me, { cart: crewCarts().reduce((m, c) => (!m || (c.mud ?? 0) > (m.mud ?? 0) ? c : m), null), gary: crew.gary ? (crew.gary.phase === 'drive' ? garyPose : crew.gary) : null, nMats: crew.nMats ?? 10 }) : show && cur ? todoTarget(cur.id)
    : !list && !nudge ? careTarget() ?? tipPointer.target(dt, crew, me, playing() && !textBusy()) : null;   // owner notes: the arrow points at a new thing's tip
  todoArrow.g.visible = todoArrow.ring.visible = !!tg;
  if (tg) {
    const bob = Math.sin(todoT * 4) * 0.2;
    const dist = Math.hypot(tg.x - me.x, tg.z - me.z), far = dist > 8 ? dist / 8 : Math.max(0.45, dist / 8);   // grows with distance; small when you're on it
    tg.s *= far; tg.y *= Math.sqrt(far);
    todoArrow.g.position.set(tg.x, tg.y + bob * far, tg.z); todoArrow.g.scale.setScalar(tg.s * 0.62);
    const dir = document.getElementById('todo-dir');
    if (dir) { let rel = Math.atan2(-(tg.x - me.x), -(tg.z - me.z)) - me.yaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); H.turn(dir, -rel); }   // wave 2: 5° steps, on change
    todoArrow.ring.position.set(tg.x, 0.05, tg.z); todoArrow.ring.scale.setScalar(tg.s * (1 + 0.15 * Math.sin(todoT * 4)));
  }
  if (doneNow && show && doneNow !== 'buy') toast(TODO_DONE[doneNow], 1.4);   // playthrough 4 A19: a purchase's one toast is "You bought: X"
  const k = { btn: B('use'), ibtn: B('interact'), hbtn: B('hand'), shop: B('shop') };
  const key = show ? JSON.stringify([nudge, cur?.id, cur?.n, pad, me.wand, crew.cash >= cheapest(), cur?.id === 'buy' ? crew.cash : 0, todoDoneT > 0, !!tg]) : '';
  if (key === todoKey) return;
  todoKey = key;
  el.innerHTML = !show ? '' : nudge ? `<b>${tg ? '<span id="todo-dir">↑</span> ' : ''}${(nudgeLine(nudge) ?? '').replace('{interact}', k.ibtn)}${nudge === 'shop' ? ` · ${k.shop}` : ''}</b>`
    : todoDoneT > 0 || !cur ? '<b>You know the job. Go.</b>'
    : `<b>${todoTarget(cur.id) ? '<span id="todo-dir">↑</span> ' : ''}${TODO_TEXT[cur.id](cur, k)}</b><span class="dots">${list.map(t => t.done ? '●' : '○').join(' ')}</span>`;
}

function renderRoster() {
  renderLobby();   // the lobby's roster is live too
  const rk = JSON.stringify([crew.players.map(p => [p.id, p.name, p.color, p.online, p.down > 0 || p.dizzy > 0, p.pocket]), (crew.helpers ?? []).map(h => [h.name, h.down > 0]), me.id, crew.badges ?? null]);
  H.html($('roster'), rk, () => crew.players.map(p => `<li style="--c:${p.color}" class="${p.online ? '' : 'off'}">
    ${rowIcons(crew.badges, p.id, crew.players.length) ? `<span class="bdg">${rowIcons(crew.badges, p.id, crew.players.length)}</span>` : ''}<span class="dot"></span>${esc(p.name)}${p.id === me.id ? ' <i>(you)</i>' : ''}
    <span class="pk">${p.down > 0 || p.dizzy > 0 ? '💫' : p.pocket > 3 ? p.pocket : '●'.repeat(p.pocket)}</span></li>`).join('')
    + (crew.helpers?.length ? `<li class="help">${crew.helpers.map(h => esc(h.name) + (h.down > 0 ? ' 💫' : '')).join(', ')} <i>(hired)</i></li>` : ''));   // wave 2: only when it changes
}
const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// The perf lane: the prompt line is worked out at 10 Hz (it scans the balls several times) and written only on change.
let promptT = 0;
// Recs #1 (fb2-qa UX 1): the prompt hides for a full centre card or a stamp, and for a memo, PA card, toast or tip only
// when its box meets the prompt's band. Measured once per item, text change and window size (a layout read), not per tick.
let promptKey = null, promptKeyV = -1, promptKeyW = 0, promptKeyH = 0, promptMeets = false;
function promptBlocked() {
  const item = sayer.centre.up(), g = promptGate(item);
  if (g !== 'check') return g === 'hide';
  if (item === promptKey && item.v === promptKeyV && innerWidth === promptKeyW && innerHeight === promptKeyH) return promptMeets;
  const el = $(PROMPT_BOX[item.kind]), pr = $('prompt');
  const a = el?.getBoundingClientRect(), fs = parseFloat(getComputedStyle(pr).fontSize) || 16;
  if (!a || !(a.height > 0)) return false;   // not laid out yet: show it, and measure again next tick
  promptMeets = boxesMeet(a, promptBand(pr.getBoundingClientRect(), fs), fs * 0.4);
  promptKey = item; promptKeyV = item.v; promptKeyW = innerWidth; promptKeyH = innerHeight;
  return promptMeets;
}
let hudGaugeKey = null;   // council round 12, 7e (builder 4): the HUD gauge's last text (DOM only on change)
const H = createHudSet();   // wave 2 (ui lane): every per-frame HUD write below goes through H (write on change only)
function hud(dt = 0) {
  renderTodo(dt);
  H.text($('cash'), money(crew.cash));
  const v = crew.value;
  // One line: BV · target · gear (the KPIs live on the Board, council round 3).
  H.cls($('value'), 'hidden', !!crew.todo);
  // Wave 2: the "Tab store · Shift sprint" crib is for new crews: gone after the Muni's day 3 (the shop nudge still says how).
  H.cls($('storehint'), 'hidden', (!!crew.todo && crew.todo.find(t => !t.done)?.id !== 'buy') || (crew.venue ?? 0) > 0 || (crew.day ?? 1) > 3);
  // Owner playtest 3 §1.2 (builder 1): "$2.62 a ball · 62% clean · need 60%" (bvtext.js bvLine), then CARD DONE (round 10) / LAST CALL.
  const r2line = r2 ? r2.hudLine() : '';
  { // council round 12, 7e (builder 4): the venue gauge after the line ("· crowd 82%"), red under 50 %; DOM only on change
    const gc = v ? gaugeChip(crew.venue ?? 0, v.kpi, !!crew.endless) : null, gk = gc ? gc.text + (gc.red ? '!' : '') : '';
    if (gk !== hudGaugeKey) { hudGaugeKey = gk; const el = $('value-gauge'); el.textContent = gc ? gc.text : ''; el.classList.toggle('red', !!gc?.red); }
  }
  H.text($('value-main'), v ? `${bvLine({ value: v, quota: crew.quota, venue: crew.venue ?? 0, endless: !!crew.endless, pace: crew.pace, seal: crew.seal ?? v.seal ?? 1 })}${r2line ? ' · ' + r2line : ''}${crew.lastCall ? ' · LAST CALL' : ''}` : '');
  const n = carrying(), cap = gp.pocket, pad = document.body.classList.contains('pad');
  const btn = B('use');          // use: pick up, spray, hold at a crank (RT / click)
  const ibtn = B('interact');    // the bucket stand (X / E)
  const cbtn = B('call');        // Call (LB / F): the clock-out hold
  const hbtn = B('hand');        // the hand item (Y / Q)
  const mc = crewCarts()[myCartIdx()];          // the cart I drive, if any
  if (mc) {
    const load = (mc.load ?? 0) + pendingCart.size;
    H.text($('pocket'), `Cart ${load} / ${my.cartCap}${(mc.boost ?? 0) > 0 ? `  TURBO ${Math.ceil(mc.boost)}s` : ''}`);
  } else {   // council round 11 8.12 (C #11): the pocket is the server's pocket (a souvenir or hazard in hand is not in it)
    let pn = me.pocket; for (const id of pending) { const k = balls.get(id)?.kind; if (k !== 'souvenir' && k !== 'hazard' && k !== 'hazwet') pn++; }
    displayLoad = pn;
    const sv = Math.abs(crew.mods?.stadium?.hands?.[me.id] ?? 0);   // souvenirs in hand: their own ×2 chip by the pocket
    H.text($('pocket'), (cap <= 8 ? '●'.repeat(Math.min(pn, cap)) + '○'.repeat(Math.max(0, cap - pn)) : `${pn} / ${cap}`) + (sv ? `  ★${sv} ×2` : ''));
  }
  const left = Math.max(0, crew.shiftSecs - crew.shiftT);
  H.text($('clock'), crew.phase === 'shift' ? `Day ${crew.day} · ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : `Day ${crew.day}`);
  lastMinuteClock.tick(crew.phase === 'shift' && playing() && !crew.lastBucket ? left : Infinity,   // not frozen through the Last Bucket
     !!SET.get().reduceMotion);
  const load = (mc?.load ?? 0) + pendingCart.size;
  if ((promptT -= dt) <= 0) { promptT = 0.1;
    const collecting = canCollect(me.hand);   // fb4-tools: is the ball-collection slot out?
    const u = pickUse(), ix = pickInteract(), useAt = u && !ACTS[u].hand ? u : null, useHand = u && ACTS[u].hand ? u : null;
    const sayOf = (id, b) => (id ? ACTS[id].say(b, pad) ?? null : null);
    let line;
    H.cls($('prompt'), 'driving', !!mc);
    H.text($('prompt'), !playing() || r2?.cctvOn || storyCard.up || promptBlocked() || crew.phase !== 'shift' || dusk.active ? ''   // ambient: it hides under a full centre card or a stamp, or an item whose box meets it (recs #1; was any centre item, round 7 #3), and in the walk-off (playthrough 5 A9: a stale "Full")
    : me.down > 0 ? 'Seeing stars…'
    : bossFighting(crew.mower) && me.pack && !me.wand && !driving() && !me.diving ? (!knifeOut(me.hand, my.knife) ? BOSS_LINES.needWasher(hbtn)   // fb3-rev: Y does nothing in a cart or the pond   // fb2-washer: how to start washing
      : knifeFrom === 'washer' ? BOSS_LINES.needWasher(B('knife')) : BOSS_LINES.knifeAway(B('knife')))   // fb4 answers: the knife away first (R3 / V goes back to where it came from)
    : bossFighting(crew.mower) && me.wand && Math.hypot(crew.mower.x - me.x, crew.mower.z - me.z) > (my.washReach ?? WASH.RANGE) + 1.5 + BOSS.BODY_R ? BOSS_LINES.closer
    : crew.lastBucket?.phase === 'huddle' ? ''          // round 6 #5: the banner says HOLD Ⓐ TOGETHER (one text)
    : me.one ? ''   // the Last Bucket banner says it
    : r2?.hauling() ? r2.prompt(btn)   // the dock haul's progress
    : (line = sayOf(useAt, btn)) != null ? line   // fb4 controls: the pick the press runs (actpick.js): fixed things first
    : (line = sayOf(ix, ibtn)) != null ? line
    : me.diving && creekDiving(me) ? 'Walk out of the creek sideways to surface'
    : dockOpen(me) ? 'Walk into the pond to dive for sunk balls'
    : atShed(me) && !crew.fries?.open && (crew.up?.shed ?? 0) >= 1 ? 'The kitchen is boarded up'   // recs #5: one name, KITCHEN. Owner notes: no shed in the world until it opens (stations.js)
    : driving() && load < my.cartCap && !(crew.garage?.gas && fuelOf(mc) <= 0.001) && (line = driveUpHint(upSt, me.x, me.z, upNeed(mc), B('leave'))) != null ? line   // cartcare.js: stopping at the shed opens it
    : driving() && crew.garage?.gas && tankPrompt(fuelOf(mc), B('leave')) ? tankPrompt(fuelOf(mc), B('leave'))   // a dry cart: get out, fetch a can (wave 3 run lane)
    : driving() ? (load >= my.cartCap ? 'Hopper full: drive to the ball return' : `${driveHint(pad ? 'pad' : 'key')} · ${B('leave')} get out`)
    : (line = sayOf(useHand, btn)) != null ? line   // then the hand item: spray, swing at a bay, the knife, pick up
    : me.pack && performance.now() - packAt < 14000 && collecting ? `${hbtn}  Washer out`   // fb2-washer: the backpack's hint, for a while
    : !collecting && nearestBall() ? `${hbtn}  Switch to collecting`   // fb4-tools: only the collection slot picks up
    : me.can ? 'Carrying gas · take it to the dry cart'
    : n >= cap ? 'Full: head to the ball return' : ''); }   // fb2-perf: worked out at 10 Hz; H.text writes only on change
  { // playthrough 5: the clock-out button (the server offers it once the card is done)
    const co = $('clockout'), offer = crew.clockOut && playing() ? crew.clockOut : null;
    H.cls(co, 'hidden', !offer);
    if (offer) {
      const held = yHold?.kind === 'clockout', many = (offer.of ?? 1) > 1;
      H.cls(co, 'holding', held);
      H.text(co, held && !yHold.sent ? 'Clocking out… keep holding'
        : held ? (many ? `Clocking out · ${offer.n} / ${offer.of} holding` : 'Clocking out…')
        : `Card done · clock out (hold ${cbtn})${many && offer.n ? ` · ${offer.n} / ${offer.of}` : ''}`);
    }
  }
  H.cls($('air'), 'hidden', !me.diving);
  if (me.diving) H.bar($('air').firstElementChild, (me.air ?? POND.AIR) / diveTiers(me.dive).air);
  const inCart = driving(), maxStam = inCart ? CART.SPRINT_SECS : sprintSecs(crew.up?.shoes), stamNow = inCart ? cartStam : stamina, stamHide = stamNow >= maxStam - 0.01;   // in the cart, the bar is the cart's sprint
  H.cls($('stamina'), 'hidden', stamHide);
  if (!stamHide) H.bar($('stamina').firstElementChild, stamNow / maxStam);
  swing.setEnabled(playing() && canSwing() && me.down <= 0);
  swing.render($('swinghud'));
}

// ---------------------------------------------------------------- spraying
const sprayRay = new THREE.Raycaster(), sprayDir = new THREE.Vector3(), sprayFrom = new THREE.Vector3(), cartCentre = new THREE.Vector3();
let washTarget = 'cart', sprayHit = null;
const rinse = document.getElementById('rinse');
let shownProgress = null;
function showRinse(id) {
  const mud = id?.startsWith('cart') ? crewCarts()[Number(id.slice(4)) || 0]?.mud : crew?.fixtures?.[id];
  const prop = id?.startsWith('w:') && WASH_TARGETS.find(w => 'w:' + w.id === id);
  const pct = prop ? 100 - Math.round(prop.dirt * 100) : washProgress(mud);
  if (pct === shownProgress) return;
  shownProgress = pct;
  rinse.hidden = pct === null;
  if (pct === null) return;
  rinse.classList.toggle('done', pct === 100);
  rinse.textContent = pct === 100 ? '✓ Clean' : pct + '%';
  rinse.style.setProperty('--rinse', pct + '%');
}
function flushWash(now) {
  if (washSecs > 0) link.act({ t: 'wash', secs: +washSecs.toFixed(3), target: washTarget });
  sprayStats.sent += washSecs; washSecs = 0; washSent = now;
}
const sprayAim = new THREE.Vector3(), sprayV = new THREE.Vector3();
function updateSpray(dt, now) {
  const on = (spraying || rtSpray) && me.wand && playing() && me.down <= 0 && !r2?.cctvOn && !driving() && !chatting;   // §7.1: RT or Ⓐ / Click
  sprayHit = null;
  if (sprayHiss) sprayHiss.set(on ? 1 : 0);
  if (on) {
    const hand = vr.aim(), eye = hand?.pos ?? camera.position;   // ?vr: the washer sprays where my hand points it
    if (hand) sprayDir.copy(hand.dir); else camera.getWorldDirection(sprayDir);
    // Owner notes: the droplets leave the nozzle tip (washerTool's 'nozzleTip') and fly to where the crosshair lands.
    const tipObj = fpGear.getObjectByName('nozzleTip');
    if (tipObj) tipObj.getWorldPosition(sprayFrom); else sprayFrom.set(0.34, -0.19, -1.47).applyQuaternion(camera.quaternion).add(camera.position);
    const R = my.washReach ?? WASH.RANGE, foam = !!my.foam;   // owner playtest 3 §5.1: 7 m, 9 m with the turbo nozzle; the foam cannon
    const reach = sprayDir.y < -0.02 ? Math.min(R + 2, (eye.y - 0.04) / -sprayDir.y) : R;
    sprayAim.copy(eye).addScaledVector(sprayDir, reach);
    sprayV.copy(sprayAim).sub(sprayFrom);
    const flight = sprayV.length() / 16;
    sprayV.normalize().multiplyScalar(16); sprayV.y += 4.9 * flight;   // lob it a touch so gravity brings it onto the aim point
    // The foam cannon: a wide, slow, white cone of fat foam (twice the droplets, three times the spread).
    sprayPts.material.size = foam ? 0.2 : 0.11; sprayPts.material.color.setHex(foam ? 0xffffff : 0xdff4ff);
    const jit = foam ? 3.6 : 1.2, nDrops = foam ? (perf.low ? 5 : 8) : (perf.low ? 2 : 4);   // fb2-washer: half the droplets on Low (the Xbox tier)
    for (let i = 0; i < nDrops; i++) {
      const d = drops[dropNext++ % SPRAY_N];
      d.life = Math.min(foam ? 0.8 : 0.6, flight + (foam ? 0.2 : 0.08)); d.p.copy(sprayFrom);
      d.v.copy(sprayV).multiplyScalar(foam ? 0.85 : 1).add(sprayJit.set((Math.random() - 0.5) * jit, (Math.random() - 0.5) * jit * 0.6, (Math.random() - 0.5) * jit));
    }
    // On target? The nearest of the cart (a ~1.5 m sphere) and the fixtures along the spray, within reach.
    sprayRay.set(eye, sprayDir);
    let best = null, bestD = Infinity;
    const consider = (id, x, y, z, r) => {
      cartCentre.set(x, y, z);
      const along = cartRel.copy(cartCentre).sub(eye).dot(sprayDir);
      if (along < 0 || along > R + r) return;
      if (sprayRay.ray.distanceToPoint(cartCentre) < r && along < bestD) { bestD = along; best = id; }
    };
    crewCarts().forEach((c, i) => { const P = cartViews[i]?.pose; if (P) consider(i ? 'cart' + i : 'cart', P.x, 1.0, P.z, 1.5); });   // 'cart' is the first
    for (const [id, o] of others) if (!o.helper && o.g.visible) consider('p:' + id, o.g.position.x, 1.0, o.g.position.z, 0.6);   // Hose a Friend
    for (const fx of FIXTURES) if (fixtureBuilt(fx.id, crew?.nMats ?? 10)) consider(fx.id, fx.x, fx.id === 'sign' ? 2.0 : fx.id === 'stand' ? 0.6 : 0.1, fx.z, fx.r);   // round 11: no unbuilt bay
    if (crew?.venue === 4) for (const b of balls.values()) if (b.rest && (b.kind === 'hazard' || b.kind === 'hazwet')) consider('h:' + b.id, b.x, 0.1, b.z, 0.7);   // round 11: County hazards
    if (bossFighting(crew?.mower)) consider('mower', crew.mower.x, 0.9 * mowe.size, crew.mower.z, 1.5 * mowe.size);   // the boss is drawn bigger than the pet
    for (const w of WASH_TARGETS) if (w.dirt > 0) consider('w:' + w.id, w.x, w.y, w.z, w.r);   // fb2-washables: this venue's weird things (the server checks the reach)
    if (me.pitch < BOOTS.LOOK_DOWN && (me.grime ?? 0) > 0) best = 'self';   // looking down at your boots: the server rinses a layer every 1.5 s (washrules BOOTS.LOOK_DOWN)
    if (best) { if (washTarget !== best) { flushWash(now); washTarget = best; } washSecs += dt; }
    sprayHit = best;
    if (hand) vr.buzz(best ? 0.45 : 0.18);   // the wand hums, and bites when it is on something
    sprayStats.frames++; if (best) sprayStats.hits++;
  }
  showRinse(sprayHit);
  if (washSecs > 0 && now - washSent > 250) flushWash(now);
  const pos = sprayGeo.attributes.position.array;
  drops.forEach((d, i) => {
    if (d.life > 0) { d.life -= dt; d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); }
    const vis = d.life > 0;
    pos[i * 3] = vis ? d.p.x : 0; pos[i * 3 + 1] = vis ? d.p.y : -50; pos[i * 3 + 2] = vis ? d.p.z : 0;
  });
  sprayGeo.attributes.position.needsUpdate = true;
}
let sprayHiss = null;
const sprayStats = { frames: 0, hits: 0, sent: 0 };

// ---------------------------------------------------------------- loop
function resize() {
  const w = innerWidth, h = innerHeight;
  perf.size(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

let last = performance.now(), fall = 0;
const skyAt = new THREE.Vector3(), sprayJit = new THREE.Vector3(), cartRel = new THREE.Vector3();   // reused every frame (no GC hitches)
let ambOn = false, ambT = 0;
let stamina = sprintSecs(0), restT = 0, sprinting = false, padSprint = false, cartStam = CART.SPRINT_SECS, cartRest = 0;
// fb4-dizzy: my dizziness this frame (dizzyrules.js): k 0..1, whether it is on (standing, dry), and the reused outputs.
let dzK = 0, dzOn = false, dzTweetT = 0, dblK = 0, dblOn = false;
const doubleVision = createDoubleVision(canvas), lastMinuteClock = createLastMinute();
const dzMove = { fx: 0, fz: 0 }, dzCam = { roll: 0, yaw: 0, pitch: 0 };
// ---------------------------------------------------------------- the Deck Cam (council round 10 #4)
// On a deckFall each client cuts its own camera to a fixed shot of the fall (deckcam.js: 2.6 s, 1.8 s for the shift's
// later falls), letterboxed, "DECK CAM · Ⓑ skip" at the bottom-left edge (edge text, never centre). It is the main
// camera, moved after everything else placed it; the next frame puts it back exactly. Movement input is ignored while
// it runs; any key, mouse button or pad button, or a stick pushed past 0.5, skips it. The once-ever PA card (and any
// memo) waits for the cut (say.js hold). views/deck.js reads ctx.deckCam.on to slow the drop and calls
// ctx.deckCam.bonk() on the BONK, which cuts back. No new draw calls: two DOM bars and a label.
const deckCam = { on: false, t: 0, secs: 0, from: null, at: null, wait: null, bonked: false, armed: false, el: null,
  bonk() { if (deckCam.on) deckCam.bonked = true; } };
function deckCamDom() {
  if (deckCam.el) return deckCam.el;
  const st = document.createElement('style');
  st.textContent = `#deckcam { position: fixed; inset: 0; pointer-events: none; z-index: 55; display: none; }
#deckcam.on { display: block; }
#deckcam i { position: absolute; left: 0; right: 0; height: ${DECKCAM.BARS * 100}%; background: #000; }
#deckcam i.top { top: 0; } #deckcam i.bot { bottom: 0; }
#deckcam span { position: absolute; left: max(16px, 2vw); bottom: calc(${DECKCAM.BARS * 100}% + 0.6em); color: #fbf6e8;
  font: 700 clamp(0.8em, 2vh, 1.1em) "Courier New", ui-monospace, monospace; letter-spacing: 0.08em; text-shadow: 0 1px 3px #000; }
#deckcam span::before { content: "● "; color: #e53935; }`;
  document.head.append(st);
  const el = document.createElement('div');
  el.id = 'deckcam'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i class="top"></i><i class="bot"></i><span></span>';
  document.body.append(el);
  return (deckCam.el = el);
}
function deckCamStart(p) {
  Object.assign(deckCam, { on: true, t: 0, secs: p.secs, from: p.from, at: p.at, bonked: false, armed: false, wait: null });
  sayer.hold(p.secs + 3);   // the PA card waits for the cut, as the memo waits for the PA (released when it ends; this is a cap)
  const el = deckCamDom();
  el.querySelector('span').textContent = document.body.classList.contains('pad') ? CUT_LABEL.pad : CUT_LABEL.kb;
  el.classList.add('on');
}
function deckCamEnd() {
  if (!deckCam.on) return;
  deckCam.on = false;
  deckCam.el?.classList.remove('on');
  sayer.hold(0);   // skipped or done: the PA card goes now
}
function onDeckFall(e) {
  const p = cutPlan(e, { driving: driving(), diving: !!me.diving, lift: !!views?.capturing?.(), kitchen: kitchen.isOpen,
    menu: !kitchen.isOpen && menuOpen(), down: me.down, replays: SET.get().deckReplays !== false });
  if (!p) return;
  if (p.wait) { deckCam.wait = { ...p, until: performance.now() / 1000 + p.until }; sayer.hold(p.until + p.secs); return; }   // the cook
  deckCamStart(p);
}
// Once a frame, after the camera is placed (and before the walk-off, which never overlaps a shift's fall).
function deckCamTick(dt) {
  if (deckCam.wait) {
    const w = deckCam.wait;
    if (performance.now() / 1000 > w.until) deckCam.wait = null;
    else if (!kitchen.isOpen) { deckCam.wait = null; if (playing() && me.down <= 0 && !driving()) deckCamStart(w); else sayer.hold(0); }
  }
  if (!deckCam.on) return;
  deckCam.t += dt;
  if (!cutAt(deckCam.t, deckCam.secs, deckCam.bonked).on || me.down > 0 || driving() || !playing()) { deckCamEnd(); return; }
  camera.position.set(deckCam.from.x, deckCam.from.y, deckCam.from.z);
  camera.lookAt(deckCam.at.x, deckCam.at.y, deckCam.at.z);
}
// A pad during the cut: a fresh press or a stick pushed past 0.5 (a stick already held when it started must come
// back first, so a Rat who was walking still sees it) skips. Returns true while the cut eats the pad.
function deckCamPad(p) {
  if (!deckCam.on) return false;
  const sticks = [p.lx, p.ly, p.rx, p.ry];
  if (!deckCam.armed) deckCam.armed = sticks.every(v => Math.abs(v) <= DECKCAM.STICK);
  if (skips({ buttons: p.pressed, sticks: deckCam.armed ? sticks : [] })) deckCamEnd();
  return true;
}

function frameBody(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  vr.begin();
  sweep.update(now / 1000, dt);   // round 11: the ×N fades after the sweep
  const [px, py] = pollPad(dt);

  const drivingNow = driving();
  let walking = 0;
  {   // fb4-dizzy: the server's seconds, counted down between snapshots once you are up; nothing in the water
    if (me.dizzy > 0 && !(me.down > 0)) me.dizzy = Math.max(0, me.dizzy - dt);
    const on = playing() && me.dizzy > 0 && !(me.down > 0) && !me.diving && !wetPond(me) && !creekDiving(me);
    dzK = on ? dizzyK(me.dizzy) : 0;
    if (on && !dzOn) { SFX.tweet?.(1); dzTweetT = 4.5; }
    else if (on && (dzTweetT -= dt) <= 0 && dzK > 0.25) { SFX.tweet?.(dzK); dzTweetT = 4.5; }
    dzOn = on;
    if (me.double > 0 && !(me.down > 0)) me.double = Math.max(0, me.double - dt);   // seeing double: the server's seconds, counted down between snapshots
    const dbl = playing() && me.double > 0 && !(me.down > 0);
    if (dbl && !dblOn && once.ever('concussed')) feed('Concussed. There are two of everything.', '#ffe14a');
    dblOn = dbl; dblK = dbl ? doubleK(me.double) : 0;
  }
  if (drivingNow && playing()) driveCart(dt, px, py, pad?.lt ?? 0, pad?.rt ?? 0);
  else if (engine) engine.set(0);
  // fb2 input: the hop (jump.js). In water A / Space floats you up instead (inputHooks.floatUp: the dive lane reads it).
  {
    const wet = !!me.diving || wetPond(me) || creekDiving(me);
    const aHeld = keys.has('Space') || !!pad?.down[BTN.A];
    inputHooks.floatUp = wet && playing() && me.down <= 0 && !drivingNow && aHeld;
    const can = playing() && !wet && me.down <= 0 && !drivingNow && !r2?.capturing() && !views?.capturing() && !deckCam.on && !r2?.cctvOn && !r2?.revealing && swing.state.phase === 'idle' && !vr.presenting;   // no hop in a headset: a view that bobs without me hurts. Floating up in water is not this
    fun.hop(stepJump(jmp, dt, jumpPress, can)); jumpPress = false;
  }
  if (!drivingNow && playing() && me.down <= 0 && !r2?.capturing() && !views?.capturing() && !deckCam.on) {   // the Deck Cam: you stand still
    let fx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + px;
    let fz = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0) + py;
    const m = Math.hypot(fx, fz); if (m > 1) { fx /= m; fz /= m; }
    if (dzK > 0) { weave(fx, fz, dzK, sceneT, dzMove); fx = dzMove.fx; fz = dzMove.fz; }   // fb4-dizzy: the walk weaves
    const sy = Math.sin(me.yaw), cy = Math.cos(me.yaw);
    // Sprint: hold Shift, or click the left stick (it lasts until you stop or run out).
    const moving = m > 0.2;
    if (!moving) padSprint = false;
    if (dzOn && noSprint(me.dizzy)) padSprint = false;   // fb4-dizzy: no sprint for the first few seconds
    const wantSprint = (keys.has('ShiftLeft') || keys.has('ShiftRight') || padSprint) && moving && !(dzOn && noSprint(me.dizzy));
    const maxStam = sprintSecs(crew.up?.shoes);
    if (wantSprint && stamina > 0) { stamina = Math.max(0, stamina - dt); restT = 0; if (!stamina) padSprint = false; }
    else if ((restT += dt) > SPRINT.REGEN_DELAY) stamina = Math.min(maxStam, stamina + dt * maxStam / 3);
    sprinting = wantSprint && stamina > 0;
    const speed = my.walk * (sprinting ? SPRINT.SPEED : 1) * (wetPond(me) || creekDiving(me) ? diveTiers(me.dive).swim : (views?.speedMul(me) ?? wadeFactor(me.x, me.z, world())) * handSpeedMul(me.hand, my.knife)) * carryMul(me.one) * speedMul(dzK);   // fb4-tools: the knife out runs faster; fb4-finale: a giant ball is heavy
    walking = Math.min(m, 1);
    stride += walking * speed * dt * 1.85;
    me.x += (fx * cy + fz * sy) * speed * dt;
    me.z += (-fx * sy + fz * cy) * speed * dt;
    if (m > 0.05) { const drum = myGear.getObjectByName('drum'); if (drum) drum.rotation.x -= m * my.walk * dt / 0.28; }
    if (!views?.clamp(me)) clampToField(me, world());
    me.yaw += ((keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)) * 2.2 * dt;
    me.pitch = Math.max(PITCH_MIN, Math.min(1.2, me.pitch + ((keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0)) * 1.5 * dt));
  }
  // Council round 10 #5: under in the creek, the current carries you downstream (0.8 m/s; the server does the same).
  if (!drivingNow && playing() && me.down <= 0 && creekDiving(me)) {
    applyCurrent(me, dt, world());
  }
  if (link && me.placed) link.move(me.x, me.z, me.yaw, drivingNow ? myPose() : null, jmp.y);
  if (crew.phase === 'shift') crew.shiftT += dt;        // smooth between server ticks

  { const W = world(); for (const b of balls.values()) { if (b.drifting) stepDrift(b, dt); else advanceBall(b, dt, W); } }   // the perf lane: one world() a frame, not one per ball
  if (terrainPond !== !!crew.pond?.unlocked) terrain.setPond(terrainPond = !!crew.pond?.unlocked);   // the CLOSED flat stays until the pond fills (Club day 2)
  if (terrainVenue !== (crew.venue ?? 0) && !r2?.revealing) {
    terrainVenue = crew.venue ?? 0; terrain.setVenue(terrainVenue);
    shedSign.sign.visible = signActive(SIGN_BY_ID['shed.sign'], terrainVenue);   // recs #5: from the Club the eave's KITCHEN board names it (one board, not two)
  }
  terrain.tick(dt, sceneT);
  scoop();
  // My own gear: hand-held things hang below the view, the picker rolls ahead.
  if (activeCollector?.grip) {
    activeCollector.grip.rotation.x = -0.205 * THREE.MathUtils.smoothstep(me.pitch, -0.47, 0);
  }
  // Only the carried gear swings. Keep the view and spray aim steady.
  carrySwing += (walking - carrySwing) * Math.min(1, dt * 10);
  const swingK = activeCollector && !SET.get().reduceMotion ? carrySwing : 0;
  fpGear.position.set(0.018 * Math.sin(stride) * swingK, 0.012 * Math.cos(2 * stride) * swingK, 0);
  fpGear.rotation.z = 0.027 * Math.sin(stride) * swingK;
  myGear.position.set(me.x, jmp.y, me.z);
  myGear.rotation.set(0, me.yaw, 0);
  myGear.visible = fpGear.visible = me.down <= 0 && !drivingNow && !r2?.cctvOn && !r2?.revealing && !me.diving && !deckCam.on
    && !r2?.hushing;   // council round 12 #3b (builder 3): the bank's hush frames the crack, no bucket in the way
  carryFx.pose(dt, fpGear, playing() && (myGear.visible || drivingNow));
  if (!sprayHiss && me.wand) sprayHiss = SFX.sprayLoop?.() ?? null;
  updateSpray(dt, now);
  knifeView.update(dt, knifeOut(me.hand, my.knife) && myGear.visible && !me.diving && playing(), now / 1000, my.knife);   // fb4-tools: the empty-hand slot, once the crew owns knives (fb4-knife2: my.knife is the tier, the model)

  // The carts: my own pose for the one I drive, the others eased toward the server's.
  const myIdx = myCartIdx();
  crewCarts().forEach((c, i) => {
    const v = cartViews[i];
    if (!v) return;
    const P = v.pose, mine = i === myIdx;
    if (!mine) {
      const kc = 1 - Math.exp(-dt * 10);
      P.x += (c.x - P.x) * kc; P.z += (c.z - P.z) * kc;
      let dy = c.yaw - P.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      P.yaw += dy * kc;
    }
    v.g.position.set(P.x, 0, P.z);
    v.g.rotation.y = P.yaw;
    v.calm = SET.get().reduceMotion;
    const spin = mine ? P.v : 0;
    for (const r of v.reels.children) r.rotation.x -= spin * dt / 0.26;
    tickSensor(v.sensor, !!my.autopilot, !c.driver && crew.phase === 'shift', dt);   // fb4-auto: WayMow (an undriven cart drives itself all shift)
    v.wear?.update(fuelOf(c), wearOf(c), !!crew.garage?.gas, !!crew.garage?.repair); v.wear?.tick(sceneT);   // gauge, dents, smoke: a no-op until a bucket changes
    const retained = c.tip > 0 ? THREE.MathUtils.smoothstep(c.tip / CART.UNLOAD_SECS, 0.42, 0.76) : 1;
    v.fill.scale.y = Math.max(0.001, Math.min(1, ((c.load ?? 0) + (mine ? pendingCart.size : 0)) / Math.max(1, my.cartCap)) * 0.45 * retained);
    v.fill.position.y = v.fill.scale.y / 2;   // in the tipper's frame (its hinge is at y 0.8)
    v.loadTop.visible = v.fill.scale.y > 0.08;
    v.loadTop.position.y = v.fill.scale.y;
    // §5.3: c.tip counts the 1.5 s tip down; the hopper swings up and back over it (eased, so the 10 Hz snapshot reads smooth).
    const tipGoal = (c.tip ?? 0) > 0 ? Math.sin(Math.PI * Math.min(1, 1 - c.tip / CART.UNLOAD_SECS + 0.12)) : 0;
    v.tipK += (tipGoal - v.tipK) * (1 - Math.exp(-dt * 10));
    v.tipper.rotation.x = 1.05 * v.tipK;
    if (c.tip > 0 && !v.pouring && v.tipK > 0.68 && c.load > 0) {
      v.pouring = true;
      carryFx.bank(c.load, undefined, v.tipper);
    }
    if (!(c.tip > 0)) v.pouring = false;
    const mud = c.mud ?? 0;
    v.dirt.count = Math.max(0, Math.min(16, Math.ceil(mud * 16 - 0.5)));
    v.dirt.visible = v.dirt.count > 0;
    v.body.material.color.setRGB(0.95 - 0.45 * mud, 0.94 - 0.55 * mud, 0.9 - 0.65 * mud);
    // A ping lights the bullseyes up, then they fade back.
    v.flash = Math.max(0, v.flash - dt * 1.5);
    const glow = v.flash > 0 && (v.flash * 12) % 2 > 1;
    v.marks.material.color.setHex(glow ? 0xfff27a : 0xd9382b);
  });
  if (!engine && drivingNow) engine = SFX.cartEngine();

  const skyKNow = crew.phase === 'shift' ? skyK(crew.today, crew.shiftT / crew.shiftSecs) : crew.phase === 'report' ? 1 : 0;
  sky.setTime(skyKNow);
  shade.begin(sky.sunDir, sky.sun.castShadow);
  shade.cast(SIM.STAND.x, SIM.STAND.z, 0, 2.4, 1.6);
  if (!CLASSIC) {
    shade.landmark(SIM.STAND.x, SIM.STAND.z, KIT.hub);
    for (const r of FIELD_RETURNS) if (r.tier <= (crew.up?.returns ?? 0)) shade.landmark(r.x, r.z, KIT.field);
  }
  shade.cast(BANK.x, BANK.z, 0, 4.7, 3.8);
  shade.cast(52, 22, 0, 18, 6);
  if (shedSign.g.visible) shade.cast(shedSign.g.position.x, shedSign.g.position.z, 0, 4.2, 2.7);
  if (garageView.group.visible) shade.cast(garageView.group.position.x, garageView.group.position.z, 0, 10, 4);
  for (const v of cartViews) if (v?.g.visible) shade.vehicle(v.g, false, v.reels.visible ? v.reelWidth : 0, CART.REEL_AHEAD);
  for (const w of WASH_TARGETS) {
    if ((me.x-w.x)**2 + (me.z-w.z)**2 < 45**2) shade.washable(w);
  }
  const k = 1 - Math.exp(-dt * 12);
  for (const o of others.values()) {
    walkAt(o, performance.now(), o.g.position);
    o.g.position.y += ((o.to.jy ?? 0) - o.g.position.y) * k;   // fb2 input: their hop (snapshot jy)
    if (o.launch && o.flight < BOSS.FLIGHT) {
      const u = Math.min(1,(o.flight += dt)/BOSS.FLIGHT);
      o.g.position.set(o.launch.x+(o.to.x-o.launch.x)*u, 6*u*(1-u), o.launch.z+(o.to.z-o.launch.z)*u);
    }
    o.body.rotation.y += Math.atan2(Math.sin(o.to.yaw - o.body.rotation.y), Math.cos(o.to.yaw - o.body.rotation.y)) * k;   // turn, do not snap
    if (o.g.visible) shade.person(o.g.position.x, o.g.position.z, 0, o.helper ? 0.88 : 1, o.down > 0);
    const speed = Math.hypot(o.g.position.x - o.last.x, o.g.position.z - o.last.z) / Math.max(dt, 1e-3);
    o.last.x = o.g.position.x; o.last.z = o.g.position.z;
    const mode = o.down > 0 ? 'knocked' : speed > 0.4 ? (o.gearLevel === 2 ? 'carry' : 'walk') : 'idle';
    o.person.setMattress(!!crew.up?.mattress && !!crew.up?.hardhat);   // fb2-armour
    o.person.setSuit(!!crew.up?.suit && !!crew.up?.mattress && !!crew.up?.hardhat);   // fb2-knight
    o.person.setHardHat(!!crew.up?.hardhat);   // fb-gary: the Hard hats upgrade shows on every Rat
    if (o.drum && mode === 'walk') o.drum.rotation.x -= speed * dt / 0.28;
    animatePerson(o.person, dt, { mode, speed, dizzy: o.dizzy > 0, reduceMotion: SET.get().reduceMotion });
    if (o.dizzy > 0 && !(o.down > 0)) o.dizzy = Math.max(0, o.dizzy - dt);
    if (o.dizzy > 0 || o.stars?.visible) tickDizzy(o, o.dizzy, sceneT);   // fb4-dizzy: the stars round their head
  }
  crowd.update(dt, camera, SET.get().reduceMotion);
  bayKit.shadows(shade,me);
  for (const t of scenery.shadeTrees) {
    if ((me.x - t.x) ** 2 + (me.z - t.z) ** 2 < 65 ** 2) shade.cast(t.x, t.z, 0, 5.2 * t.s, 3.6 * t.s);
  }

  // Knocked flat: the camera drops to the grass and tips over, then gets up.
  // Movement resumes from the server's landing spot. Only the view interpolates the flight.
  const flight = me.launch ? Math.min(1,(me.flight += dt)/BOSS.FLIGHT) : 1;
  fall += ((me.down > 0 && flight > .72 ? 1 : 0) - fall) * Math.min(1, dt * (me.down > 0 ? 12 : 4));
  if (lowSigns) lowSigns.setLight(skyKNow);
  if (pondSheen) { pondSheen.offset.x += dt * 0.012; pondSheen.offset.y += dt * 0.007; }   // Low's pond ripple
  sky.follow(skyAt.set(me.x, 0, me.z));
  if (drivingNow) {
    // Chase cam: behind and above my cart, looking a little ahead of it.
    const P = myPose(), fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    camera.position.set(P.x - fx * 7, 3.6, P.z - fz * 7);
    camera.lookAt(P.x + fx * 6, 0.8, P.z + fz * 6);
  } else {
    const creek = !drivingNow && creekDiving(me), under = (wetPond(me) && !drivingNow) || creek;
    // eyeY follows the bed down into the Deep End; in the creek the eye sits BED + 0.55 (council round 10 #5)
    // Owner feedback: the descent reads as depth: the eye sinks from the surface to the bed over ~2 s, not a snap.
    // fb2-dive: the eye is buoyant: hold Ⓐ / Space / Click to rise, let go and it sinks. At the top (the surface, or the roof's air pocket) you take a breath.
    if (under && !creek) {
      if (diveEye === null) { swimS.y = topEye(me.x, me.z); swimS.vy = 0; }
      if (swimHeld) swimT += dt;
      const afl = buoyStep(swimS, floatHeld(), dt, floorEye(me.x, me.z, eyeY), topEye(me.x, me.z));
      diveEye = swimS.y + (afl ? Math.sin(now / 420) * 0.025 : 0);
      if (afl !== afloatNow) { afloatNow = afl; link?.act({ t: 'float', on: afl }); }
    } else { diveEye = null; if (afloatNow) { afloatNow = false; link?.act({ t: 'float', on: false }); } }   // fb3-rev: the server keeps a float request until you are under, so out of the water it is cleared
    camera.position.set(me.x, creek ? CREEK_DIVE.BED + CREEK_DIVE.EYE : under ? diveEye : EYE - fall * (EYE - 0.25) + jmp.y, me.z);
    if (flight < 1) {
      camera.position.x += (me.launch.x-me.x)*(1-flight);
      camera.position.z += (me.launch.z-me.z)*(1-flight);
      if (!SET.get().reduceMotion) camera.position.y += 5.6*flight*(1-flight);
    }
    if (crew.phase === 'lobby' && (crew.venue ?? 0) >= 2) camera.position.z += 6;   // council round 11 8.15 (C #9): the lobby view clears the deck's pillars
    if (under !== !!scene.userData.under) {    // murky green, a flashlight, the surface overhead
      scene.userData.under = under;
      // Owner (Xbox): after leaving the pond everything stayed faded. The fog's distances were set for the
      // water and never put back (the sky only resets its colour): save them going under, restore them coming up.
      if (under) { surfaceFog.color.copy(scene.fog.color); surfaceFog.near = scene.fog.near; surfaceFog.far = scene.fog.far; scene.fog.color.set(0x1f4a3a); }
      else { scene.fog.near = surfaceFog.near || 120; scene.fog.far = surfaceFog.far || 900; scene.fog.color.copy(surfaceFog.color); }
      document.body.classList.toggle('underwater', under);
      diveLight.intensity = under ? 60 : 0;
      cave.setUnder(under);
      scuba.setUnder(under);   // a creek dive (council round 10 #5) takes this same path, so its fog is restored on surfacing too
    }
    // The creek runs clear teal (waterLook(1)) against the murky pond; the same 9 m fog keeps the frame cheap.
    if (under) { scene.fog.near = 0.5; scene.fog.far = creek ? CREEK_DIVE.FOG_FAR : 9; scene.fog.color.set(creek ? waterLook(1).fog : 0x1f4a3a); }
    if (spawnT <= SPAWN_PITCH.SECS) { spawnT += dt; me.pitch += SPAWN_PITCH.delta(crew.venue, spawnT, dt); }   // round 13 #6: added, so the stick still counts
    { const tilt = SET.get().reduceMotion ? 0.3 : 1; sway(dzK * tilt, sceneT, dzCam);   // fb4-dizzy: a gentle sway that fades
      camera.rotation.set(me.pitch + fall * 1.1 * tilt + dzCam.pitch, me.yaw + dzCam.yaw, fall * 0.6 * tilt + dzCam.roll, 'YXZ'); }
  }
  // MOW-E shakes the ground (mower.js: a charge going by, the blades, a clump landing, the roar). The eye only, and never
  // in a headset or with Reduce Motion on.
  { const k = mowe.shake;
    if (k > 0 && !vr.presenting && !SET.get().reduceMotion) { camera.position.x += Math.sin(sceneT * 71) * k * 0.3; camera.position.y += Math.sin(sceneT * 93 + 1) * k * 0.4; camera.rotation.z += Math.sin(sceneT * 57) * k * 0.03; } }

  funSt.x = me.x; funSt.z = me.z; funSt.sprinting = sprinting; funSt.driving = drivingNow; funSt.turbo = drivingNow && (crewCarts()[myCartIdx()]?.boost ?? 0) > 0;
  if (cineOn !== !!(r2?.revealing || r2?.cctvOn)) document.body.classList.toggle('cine-on', cineOn = !!(r2?.revealing || r2?.cctvOn));   // a reveal, a flyover or the security cameras: the job list steps aside
  funSt.foot = !drivingNow && !!playing() && me.down <= 0 && !me.diving && !wetPond(me) && !creekDiving(me); funSt.block = !!r2?.cctvOn || !!r2?.revealing || deckCam.on;
  fun.tick(dt, funSt);   // wave 3: the sprint's wider view, the hop's dip, the dash, the loafers' squeak, the coins
  if (scuba.group.visible) {
    const tier = diveTiers(me.dive);
    cave.tick(now / 1000);
    scuba.tick(dt, now / 1000, { creek: creekDiving(me), cave: wetPond(me) && inCaveOnly(me.x, me.z), air01: (me.air ?? tier.air) / tier.air,
      clarity: crew.pond?.clarity ?? 1, glintR: tier.glintR, light: tier.light, balls });   // balls: the torch glints (round 6 #9)
  }
  views?.tick(dt, sceneT);  // round-4 venue views, after the camera is placed
  views?.aim(aimInput());   // round 6 #4: the landing ring at a crew bay
  views?.camera(camera, dt);
  r2?.tick(dt, now);       // after the camera: CCTV and the venue reveal drive it when active
  dragon?.tick(dt);        // fb4 dragon: nothing between fly-bys
  deckCamTick(dt);         // council round 10 #4: the Deck Cam moves the main camera while it runs
  cartHoldTick(dt);        // council round 10 §D: LB / F held at an autopilot cart, or for the drones
  dusk.tick(dt);           // the end-of-day walk-off: last word on the camera while it runs
  tickMyStars(camera, !drivingNow && !r2?.cctvOn && !r2?.revealing && !deckCam.on && !dusk.active ? dzK : 0, sceneT);   // fb4-dizzy: my own stars, in view
  hinter.tick(dt, { playing: !!playing() && !menuOpen() && tipsAllowed(crew, me.id) && sayer.centre.quietFor() && !storyCard.up,   // round 13 #2a: a tip never queues   // tips.js (playthrough 4 A15: a carried-over day's finished checklist no longer blocks them)
    // (owner notes: venue/pad/show used to sit inside the comment above, so every hint was marked seen and never shown)
    venue: crew.venue ?? 0, pad: document.body.classList.contains('pad'), show: (msg, id) => { showHint(msg); tipPointer.point(id); },
    day: crew.day, cash: crew.cash, signMud: crew.fixtures?.sign ?? 0, pocketFull: gp.pocket > 0 && carrying() >= gp.pocket, washerCash: crew.washer?.credit ?? 0, onDock: dockOpen(me), beers: beersPoured, deckOrder: !!crew.mods?.deck?.order,
    baysFresh: !!bayLine.fresh,   // round 11 (owner): a just-built bay (bayline.js) gets its one tip
    ...tipCtx(crew, me) });   // owner notes: up, myDive, mats' mud (tips.js)
  board.tick(dt);
  board.hideFloats(popsHidden());   // round 14 6.6, hotfix: pay floats gone at once while any centre item is up
  confetti.tick(dt);        // the shared confetti pool (round 6: the bell's stamp, the huddle)
  mowe.update(crew.mower ?? null, me.id, crew.players?.[0]?.color); mowe.setPost(crew.moweWhistle > 0, crew.moweWhistle === 1, crew.moweWhistle === 3 && crew.moweWhistleBy !== me.id ? crew.moweWhistleBy : null);   // round 13 #5a: the whistle on its post, or on a mate's lanyard
  garyMarks.tick(sceneT);
  mowe.tick(dt, sceneT, me);   // playtest round 9: this call had slipped into the comment above (MOW-E froze at the origin)
  if (mowe.root.visible) shade.vehicle(mowe.root, true);
  drawBalls();
  shade.finish();
  chestCheck.sync(crew.pond?.cave?.check ?? null, !!me.diving && inCaveOnly(me.x, me.z)); chestCheck.tick(dt);   // fb4 chest (not playing(): that is false while the overlay is up)
  kitchen.tick(dt);
  if (kitchen.isOpen && (!atShed(me) || me.down > 0)) kitchen.close();
  garage.tick(dt);
  if (garage.isOpen && (crew.phase !== 'shift' || (garageCan ? !atPump(me) : garageMach ? !atMachine(me, garageMach) : !garageCart()) || me.down > 0)) garage.close();   // fb3-rev: the can needs only the pump (the dry cart is out in the field)
  garageView.show(crew.garage?.open && crew.phase !== 'lobby');
  garageView.smoke(crew.phase === 'shift' ? crew.broken?.machine ?? null : null, sceneT);
  fuelWatch(dt);
  scenery.tick(dt, sceneT += dt, crew.phase === 'shift' ? crew.shiftT / crew.shiftSecs : crew.phase === 'report' ? 1 : 0, SET.get().reduceMotion);
  // Ambience: birds by morning, crickets at dusk, distant thwacks, the floodlight hum, muffled underwater.
  if (!ambOn) { const h = SFX.audioHandle(); if (h) { AMB.attach(h.ctx, h.master, h.isMuted); AMB.startAmbience(); ambOn = true; } }
  if (ambOn && (ambT -= dt) <= 0) {
    ambT = 0.3;
    AMB.setAmbience({ timeOfDay01: crew.phase === 'shift' ? crew.shiftT / crew.shiftSecs : crew.phase === 'report' ? 1 : 0.1, lastCall: !!crew.lastCall,
      underwater: !!scene.userData.under, nearField: me.z < -5 ? 1 : 0, crowd: crew.phase === 'shift' ? 0.6 : 0, ...views?.amb(crew) });
  }
  if (garyView?.g.visible && garyView.to) {
    const kg = 1 - Math.exp(-dt * 8);
    garyPose.x += (garyView.to.x - garyPose.x) * kg; garyPose.z += (garyView.to.z - garyPose.z) * kg;
    let dy = garyView.to.yaw - garyPose.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); garyPose.yaw += dy * kg;
    garyView.g.position.set(garyPose.x, 0, garyPose.z); garyView.g.rotation.y = garyPose.yaw;
    if (CLASSIC) dressGaryFigure(garyView);
    let kSalute = 0, kNotes = 0;
    if (garyView.salute > 0) {   // round 6 #5: the salute, ~1.2 s: the arm comes up to the brim and the hat lifts
      garyView.salute = Math.max(0, garyView.salute - dt / 1.2);
      const k = Math.sin(Math.PI * (1 - garyView.salute));
      kSalute = k;
      if (CLASSIC) {
        garyView.arm.rotation.z = -2.6 * k; garyView.arm.rotation.x = -0.5 * k;
        garyView.hat.position.y = 2.08 + 0.18 * k; garyView.hat.rotation.x = -0.35 * k;
      }
      if (garyView.salute <= 0 && garyView.to.phase !== 'drive') garyView.g.visible = false;
    } else if (garyView.notes > 0) {   // round 8 #2: stalled, the arm up in front of him (his clipboard), then down
      garyView.notes = Math.max(0, garyView.notes - dt);
      const k = Math.min(1, garyView.notes * 3, (GARY.STALL - garyView.notes) * 3);
      kNotes = k;
      if (CLASSIC) { garyView.arm.rotation.x = -1.3*k; garyView.arm.rotation.z = -0.3*k; }
    }
    if (CLASSIC) tickGaryFigure(garyView, dt, kSalute, Math.max(kNotes, garyView.to.inspecting ? 1 : 0));
    else perform(garyView, dt, kSalute, kNotes, SET.get().reduceMotion);
    // §6.3: his side of the chat, a three-word bit every 2 s, then "Right, then." for a second.
    const ch = garyView.to.chat;
    garyView.bubbleEnd = Math.max(0, garyView.bubbleEnd - dt);
    if (ch) { garyView.chatT = (garyView.chatT ?? garyView.to.chatT ?? 0) + dt; garyView.bubble.set(chatBit(garyView.chatT)); }
    else { garyView.chatT = null; if (garyView.bubbleEnd > 0) garyView.bubble.set(CHAT_END); else if (garySays?.t > 0) garyView.bubble.set(garySays.text); }
    if (garySays) { garySays.t -= dt; if (garySays.t <= 0 || (garyView.to.phase !== 'warn' && !garySays.keep)) garySays = null; }   // round 12: his hello, only while he waits at the gate
    // Council round 11 8.9 (A #7): easy to miss. It stays up for his whole wait, and says it again (a 0.5 s pop) once,
    // when a Rat first comes within 8 m.
    if (garySays && !garySays.near && Math.hypot(garyPose.x - me.x, garyPose.z - me.z) < 8) { garySays.near = true; garySays.pop = 0.5; }
    { const k = 2.6 * (1 + 0.25 * Math.sin(Math.PI * Math.min(1, (garySays?.pop ?? 0) / 0.5))); if (garySays?.pop > 0) garySays.pop = Math.max(0, garySays.pop - dt); garyView.bubble.sprite.scale.set(k, k * 64 / 512, 1); }   // textSprite's 2.6 × 64/512
    garyView.bubble.sprite.visible = garyBubbleShown({ chatting: !!ch, ending: garyView.bubbleEnd > 0, says: !!garySays, centreUp: !!sayer.centre.up() || sayer.centre.fading });   // hotfix round 10 A H2; wave 3 run lane: and while the last one fades out (the sweep caught his hello over the fading "Gary's coming")
    if (garyView.bubble.sprite.visible) {   // playthrough 5 A7: in chat reach (1-2.5 m) a bubble at 3.15 m sat off the top of the screen
      const d = Math.hypot(garyPose.x - camera.position.x, garyPose.z - camera.position.z);
      garyView.bubble.sprite.position.y = Math.max(2.3, Math.min(3.15, camera.position.y + 0.45 * d));   // ≤ ~29° above level
      // Council round 12, 9.5 (C #6, builder 4): the bubble's top stays under 70 % of the screen's height (NDC y 0.4),
      // clear of the HUD, whatever the pitch: lower it (down to 1.9 m) until its top projects there. No allocation.
      const sp = garyView.bubble.sprite;
      // Council round 14 6.2 (builder 4): at most 9 % of the screen tall, and it fades out inside 2.5 m (not in a chat: the
      // bubble IS the exchange there, so it only shrinks)
      sp.material.opacity = clampBubbleSize(sp, camera, bubbleV, sp.scale.x, sp.scale.y, { fade: !ch });
      bubbleAt.x = garyView.g.position.x + sp.position.x; bubbleAt.z = garyView.g.position.z + sp.position.z; bubbleAt.half = sp.scale.y / 2;
      sp.position.y = clampBubbleY(sp.position.y, bubbleAt, camera, bubbleV);   // bubbleclamp.js
    }
    garyView.plate.sprite.visible = !garyView.bubble.sprite.visible;   // one label over him at a time (the bubble may sit at the plate's height)
  }
  // Council round 13 #2b (C #7): name plates (Rats, helpers, Gary) go within 15 m of the return during the hush, the
  // note card and the epilogue. One pass, no allocation.
  {
    const bid = storyCard.up ? storyCard.beat?.id : null, hush = !!r2?.hushing || bid === 'note' || bid === 'epilogue';
    for (const o of others.values()) if (o.tag) { o.tag.visible = plateFade(o.g.position.x, o.g.position.z, SIM.STAND, hush) > 0; if (o.badges) o.badges.group.visible = o.tag.visible; }
    if (garyView && hush && !plateFade(garyView.g.position.x, garyView.g.position.z, SIM.STAND, hush)) garyView.plate.sprite.visible = garyView.bubble.sprite.visible = false;
  }
  if (link) hud(dt);
  carryFx.tick(dt, displayLoad);
  ballReturn.update(stationsShown(crew).washer); ballReturn.basket(crew.basket ?? 0, crew.filling?.length ?? 0, crew.basketMax ?? BUCKETS.BASKET); ballReturn.machine(crew.up?.filler ?? 0, crew.machT ?? null); ballReturn.bays(crew.phase === 'shift' ? crew.mats : null, crew.venue); ballReturn.silo(siloFill(crew.silo, crew.filled)); ballReturn.tick(dt); fieldReturns.update(crew.up?.returns ?? 0); fieldReturns.tick(dt, camera.position); dispatchRing.sync(crew.mods?.county?.zone);   // §3.3: the basket's heap   // the pipe runs through the washer once it's in the world
  props.tick(dt, sceneT, crew.phase === 'shift' ? crew.shiftT / crew.shiftSecs : crew.phase === 'report' ? 1 : 0);   // station details (props.js)
  perf.tick(now);
  window.rr?.shotCam?.(camera);   // ?debug only: overview shots place the camera here (nothing sets it in play)
  vr.place();
  const stage = views?.stage();   // Range Rat²: a view may show its own scene instead of the range (views/ratsq.js)
  for (const o of others.values()) o.body.visible = !!stage || cineOn || deckCam.on || drivingNow || o.down > 0 || Math.hypot(o.g.position.x - me.x, o.g.position.z - me.z) > MATE_NEAR;
  if (!chestCheck.isOpen || vr.presenting) renderer.render(stage?.scene ?? scene, stage ? vr.stageCam(stage.camera) ?? stage.camera : camera);   // fb4 chest: the check's overlay covers the whole screen; skip the 3D frame under it
  doubleVision.tick(vr.presenting || chestCheck.isOpen || stage ? 0 : dblK, sceneT, !!SET.get().reduceMotion);   // seeing double: a shifted copy of the frame just drawn (concussview.js); never in a headset
}
// The perf lane (glguard.js): the next frame is asked for first, so one throw can never freeze the picture for good.
const frame = guardFrame(frameBody, { render: () => renderer.render(scene, camera), raf: vr.on ? () => {} : undefined });   // ?vr: three.js drives the loop, so a headset's frames reach it
// A lost WebGL context: a note while it's out, Low graphics once it's back, a reload (the seat rejoins) if it stays lost.
guardContext({ canvas, onLost: () => toast('Graphics reset. One moment...', 4), onRestored: () => { perf.setGraphics('low'); toast('Back. Graphics set to Low.', 3); } });
// Round-2 features (round2.js) get the things main.js owns.
r2 = setupRound2({
  scene, camera, $, toast, say, unsay: sayer.forget, centre: sayer.centre, centreBusy: p => sayer.centre.busy(p) /* round 13 #2b: the washer tip */, whenPaIdle: sayer.whenPaIdle /* council round 12, 4c: the end card waits on it */, arch: scenery.setArch, board, SFX, nameOf, me, keys, floods, showMemo, pondMeshes, terrain,
  get sign() { return signRef; },
  link: () => link, crew: () => crew, report: () => report, driving, pad: () => pad, balls: () => balls,
  views: () => views, menu: () => menuOpen(),   // fb4 story: no flyover over a menu
  ratPose: id => { if (id === me.id) return me; const o = others.get(id); return o ? { x: o.g.position.x, z: o.g.position.z, yaw: o.g.rotation.y } : null; },   // fb4-finale: who holds a giant
  settings: SET.get,   // fb4-finale: reduce motion calms the quake
  crowd, others, workerLook,   // the finale's cast: the regulars on the mats, the crew at the return
  perfLow: () => perf.low,   // round 6 #5: half the confetti on the low tier
});
// Round 4: the venue views (views/index.js). Everything a view may touch comes in through this ctx.
views = createViews({
  scene, camera, renderer, me, board, SFX, keys, terrain, sky, rightNet, rightPoles, cartPose, cartViews, world, nameOf, toast, say, feed, showMemo,
  headset: () => vr.presenting,   // ?vr: a view with its own stage takes its look from the head
  perf,                      // round 6: views read perf.low (the Tiered flags drop to 32 px, the ring re-aims at 5 Hz)
  chevron: (x, z, secs) => edgeChev.show(x, z, secs),   // council round 13 #7a (builder 2): the screen-edge chevron toward the inspector
  venues: r2.venueParts,     // venues.js parts: the deck, both stands and crowds (crowdBob), the jumbotron, the Lift car (carY)
  crew: () => crew, balls: () => balls, pad: () => pad, act: msg => link?.act(msg),
  playing: () => !!playing(), driving: () => !!driving(),
  screenHeld: () => storyCard.up || !!r2?.revealing,   // fb4-qa: the purchase reveal waits out the cards and the flyover (views/upgrades.js)
  dusking: () => !!dusk.state?.cam,   // playthrough 4 C5: the end-of-day overhead camera is up (the Orbital view hides the Lift tower)
  deckCam,                   // council round 10 #4: views/deck.js slows the drop while deckCam.on and calls deckCam.bonk() on the BONK
  mate: id => others.get(id) ?? null,   // fb4-orbit: a crewmate's avatar { g, body } (the Orbital view lifts riders to the car and gives them the vacuum)
  crowd, scenery,   // the Living World (views/living.js): where the customers and the near trees are
});
perf.attach({ sun: sky.sun, crowd, scuba, ballMesh, venueRate: setHeavyRate, toast: m => toast(m, 3) });
// Station details and the cheap graphics pass (props.js), scaled by the perf profile.
const props = createProps({ scene, camera, renderer, perf, sky, me, cartViews, fpGear, myGear, others,
  crew: () => crew, sprayTarget: () => sprayHit, sprayOn: () => (spraying || rtSpray) && me.wand && playing() && me.down <= 0, ballCount: () => balls.size });
const dusk = createDusk({ scene, camera, me, others, balls, crew: () => crew, buildPerson, animatePerson, perf, settings: SET.get, fpGear, myGear,
  quiet: () => sayer.busy('STAMP', 'MEMO') || sayer.visible?.key === 'rally' });   // playthrough 5 B3: the pill steps aside
SET.set({});   // re-apply saved settings now the PA exists
if (vr.on) renderer.setAnimationLoop(frame); else requestAnimationFrame(frame);
// Textures and preloading: once the textures are in, build every venue's group (hidden) and compile every shader
// behind the title card, so the first shift and a venue's reveal don't hitch. Never blocks a join. ?noprewarm: A/B.
if (!/[?&]noprewarm/.test(location.search)) TEX.ready.then(() => prewarm({ renderer, scene, camera, sun: sky.sun, build: [r2.venueParts.prebuild], onProgress: k => loadBar(0.7 + 0.3 * k) }))
  .then(s => console.info(`[prewarm] ${s.programs} shaders${s.async ? ' (async)' : ''}, ${s.textures} textures, ${s.ms} ms (compile ${s.compileMs})`))
  .catch(e => { console.warn('[prewarm]', e); loadBar(1); });
else TEX.ready.then(() => loadBar(1));

// Dev hook: /?debug exposes live state for poking at from the console.
if (new URLSearchParams(location.search).has('debug')) window.rr = { vr, geoCacheStats /* recs #8 */, interactPress, interactRelease /* fb4 lead: smoke holds Interact */, chestCheck /* fb4 chest */, garage /* fb4 games: garage.debug for scripts/flows.mjs */, cave, me, jmp, openControls, balls, others, act, interact, cartPose, cartViews, pressAct, releaseAct, get crew() { return crew; }, get report() { return report; }, dayBeats, startShift, get link() { return link; }, camera, sprayStats, todoArrow, say: sayer, ballReturn, fieldReturns, deckCam, onDeckFall, pauseGoals,
  scene, mowe, renderer, perf, knifeView, SFX /* fb4-finale: scripts/finale-video.mjs records the music */, flyDragon, get dragon() { return dragon; } /* fb4 dragon */, eggs /* fb4 eggs */ };   // round 14 #0e: scripts/smoke.mjs reads the mower root; scripts/xbox-stress.mjs reads renderer.info
// ?signs: draw each sign's facing and log any mesh whose world normal disagrees with signs.js (loaded only then).
if (new URLSearchParams(location.search).has('signs')) import('./signsdebug.js').then(m => m.installSignDebug({ scene, venue: () => crew ? (crew.endless ? 6 : crew.venue ?? 0) : 0 }));
