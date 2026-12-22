// Per-venue re-dress for Range Rat: the same map, promoted up the ladder.
// Muni -> Club -> Tiered -> Stadium -> County -> Orbital, plus endless.
// Groups are built lazily the first time a venue needs them and are cumulative.
// Everything outside the field (x -60..60, z -150..0) or above head height / behind the mats.
// Round 4 (council-round4.md §3.0): the venue modules' views (views/*.js) reach the pieces they animate through
// `parts` (createVenues(...).parts): the Tiered deck, both Stadium stands and crowds, the jumbotron, the Lift car.
import * as THREE from 'three';
import { deckCrown, valance, liveries, replaceShape } from './venueart.js';
import { MAP } from './map.js';
import { SIGN_BY_ID, yawOf, tagSign, JUMBO } from './signs.js';
import { buildJumbo } from './jumbokit.js';
import { LINE_Z } from './bays.js';   // the mat line's z (the Club's awning and dividers follow it)
import { standGeometry, fanMaterial, buildFans } from './stands.js';
import { buildLift, lightYs, mastR } from './lift.js';
import { deckGeometry, buildDividers } from './deckkit.js';
import { mergeParts } from './boxmerge.js';
import { standParts, twoFaces, paintLines, TOY, FACE_OFFSET } from './signkit.js';
import * as TEX from './textures.js';   // the shared textures (preloaded behind the title card)

export const SIGN_TEXT = [
  { title: 'MUNI RANGE', sub: 'a Fairway Holdings property', tag: 'Every Ball Matters.™' },
  { title: 'RANGE CLUB', sub: 'a Fairway Holdings property', tag: 'Members Welcome. Mostly.' },
  { title: 'TIERED ENTERTAINMENT RANGE', sub: 'a Fairway Holdings property', tag: 'Now With More Levels.' },
  { title: 'STADIUM RANGE', sub: 'a Fairway Holdings property', tag: 'Please Do Not Feed The Crowd.' },
  { title: 'COUNTY RANGE', sub: 'a Fairway Holdings property', tag: 'Zoned For Fun.' },
  { title: 'ORBITAL RANGE', sub: 'a Fairway Holdings property', tag: 'Every Ball Matters. Everywhere.' },
  { title: 'UNDER NEW MANAGEMENT', sub: 'Range Rats LLC', tag: 'Every Ball Matters. To Us.' },
];
const SIGN_BG = ['#1d4d2f', '#14402a', '#2a1f5c', '#7a1f2b', '#3a5a2a', '#0b1030', '#5a3b12'];

// Redraws the road-sign canvas (same layout as main.js's sign) for venue 0..6.
export function paintSign(x, w, h, venue) {
  const v = Math.max(0, Math.min(6, venue | 0));
  const t = SIGN_TEXT[v], sx = w / 512, sy = h / 256;
  x.save(); x.scale(sx, sy);
  x.fillStyle = SIGN_BG[v]; x.fillRect(0, 0, 512, 256);
  if (v >= 1) { x.strokeStyle = '#e8b04a'; x.lineWidth = 6; x.strokeRect(10, 10, 492, 236); }
  x.fillStyle = '#fff8ec'; x.textAlign = 'center';
  let px = 54; x.font = `bold ${px}px system-ui, sans-serif`;
  while (x.measureText(t.title).width > 470 && px > 22) { px -= 2; x.font = `bold ${px}px system-ui, sans-serif`; }
  x.fillText(t.title, 256, 110);
  x.font = '600 26px system-ui, sans-serif'; x.fillText(t.sub, 256, 160);
  x.font = 'italic 24px system-ui, sans-serif'; x.fillText(t.tag, 256, 205);
  x.restore();
  TEX.signFinish(x, w, h);   // paint grain, edge grime, screws (textures.js)
}

const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
export const DECK_CUT = 0.35;   // council round 12, 4a: the Tiered deck floor's opacity while the camera is under it
export const DECK_NEAR = 4;     // council round 13 #6: the cutaway starts this far out from the deck's footprint
const BOX = new THREE.BoxGeometry(1, 1, 1);

function textPlane(text, w, h, bg, fg, px, flip) {
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.max(32, Math.round(256 * h / w));
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `bold ${px}px system-ui, sans-serif`; x.fillText(text, c.width / 2, c.height / 2 + 2);
  TEX.signFinish(x, c.width, c.height, { screws: false });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  if (flip) m.rotation.y = Math.PI;
  return m;
}

// One InstancedMesh from a list of [x,y,z,sx,sy,sz] boxes.
function boxes(list, mat, shadow) {
  const im = new THREE.InstancedMesh(BOX, mat, list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  list.forEach((b, i) => { p.set(b[0], b[1], b[2]); s.set(b[3], b[4], b[5]); im.setMatrixAt(i, m.compose(p, q, s)); });
  im.instanceMatrix.needsUpdate = true; im.castShadow = !!shadow; im.frustumCulled = false;
  return im;
}
const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(BOX, mat); m.scale.set(w, h, d); m.position.set(x, y, z); return m; };

// Venue animation rate for the heavy loops (the neon colours; the stadium crowd's bob moved into its shader). 0 = every frame. perf.js sets it.
let heavyHz = 0;
export function setHeavyRate(hz) { heavyHz = Number.isFinite(hz) && hz > 0 ? hz : 0; }

export function createVenues(scene, { low = () => false } = {}) {
  const built = {};
  const groups = {};
  // parts: what the venue views may drive. crowdBob is the stand crowd's bob height (the Stadium view sets it from
  // Crowd Sentiment); carY is the Lift car's height (the Orbital view sets it during a ride; it rests on the platform).
  const live = { flags: [], neon: null, crowd: [], car: null, blinkers: null, debris: [], jumbo: null,
    deck: null, stands: { left: null, right: null }, crowdBob: 0.35, carY: 1.5, groups };
  let venue = 0, endless = false, blinkMat = null;
  let style = -1, roofLine, wingLine, crown, canopyPaint;

  function grp(name) { const g = new THREE.Group(); g.name = 'venue_' + name; g.visible = false; scene.add(g); groups[name] = g; return g; }

  const builders = {
    club() {
      const g = grp('club');
      // Council round 12, 4a: the awning's underside is in the sun's shade; a little emissive keeps it green, not black.
      const green = TEX.mat('paint', 0x1d6b3a, { world: 1.5, emissive: 0x123a22 });
      // awning over the mat line: roof on 6 posts (back row, behind the mats)
      // fb3-vis: the roof and valance are the Club amenities row (Covered bays, up.amen): bare posts and a beam until it is
      // bought (live.setCovered, views/upgrades.js), so the purchase shows.
      const canvas = lambert(0xffffff,{vertexColors:true});
      roofLine = new THREE.Mesh(valance(1,47),canvas);
      roofLine.position.set(0,2.85,LINE_Z-1.55);
      const cover = [box(47, 0.25, 3.2, green, 0, 3.1, LINE_Z), roofLine];   // roof, front valance
      g.add(...cover);
      const posts = []; for (let i = 0; i < 6; i++) posts.push([-22 + i * 8.8, 1.5, LINE_Z + 1.45, 0.18, 3, 0.18]);
      posts.push([0, 3.0, LINE_Z + 1.45, 44.2, 0.16, 0.16]);   // fb3-vis: the beam along the post tops (the frame without its roof)
      g.add(boxes(posts, TEX.mat('metal', 0xe8e2d0, { world: 1 }), true));
      // white dividers between the mats (mats at x -18..18 step 4; dividers at +-2 offsets)
      // Round 11 (bays.js): in build order, so the drawn count follows the bays built: the old ten's eleven, then the new
      // wing's (x -28..-48: -26, -30 .. -50). live.setBays(n) shows n + 1 (n + 2 once the wing starts: the crew bay's gap).
      // Pocket Muni (deckkit.js): a cream board in a teal frame, still one instanced draw.
      const dv = []; for (let i = 0; i <= 10; i++) dv.push([-20 + i * 4, LINE_Z + 1.0]);
      for (let i = 0; i <= 6; i++) dv.push([-26 - i * 4, LINE_Z + 1.0]);
      const dvm = buildDividers(dv, lambert(0xffffff, { vertexColors: true, emissive: 0x2a2319 })); g.add(dvm);
      // the wing's own awning (the old one stops at x -23.5): one roof and valance, stretched over the wing bays built
      const wing = new THREE.Group(); g.add(wing);
      const wRoof = box(1, 0.25, 3.2, green, 0, 3.1, LINE_Z);
      const wVal = new THREE.Mesh(valance(1,18).scale(1/18,1,1),canvas);
      wVal.position.copy(roofLine.position);
      const wPost = box(0.18, 3, 0.18, TEX.mat('metal', 0xe8e2d0, { world: 1 }), 0, 1.5, LINE_Z + 1.45);
      wing.add(wRoof, wVal, wPost);
      cover.push(wRoof, wVal);
      wingLine = wVal; canopyPaint = green;
      live.setCovered = on => { live.covered = !!on; for (const m of cover) m.visible = live.covered; };
      live.setCovered(live.covered ?? true);
      live.setBays = n => {
        n = Math.max(0, n | 0);
        dvm.count = n <= 10 ? Math.min(11, n + 1) : Math.min(dv.length, n + 2);
        const w = Math.max(0, n - 10);
        wing.visible = w > 0;
        if (!w) return;
        const x0 = -23.5, x1 = -26 - 4 * w - 0.5, len = x0 - x1, cx = (x0 + x1) / 2;
        wRoof.scale.x = wVal.scale.x = len; wRoof.position.x = wVal.position.x = cx; wPost.position.x = x1 + 0.4;
      };
      live.setBays(live.bayN ?? 10);
      // KITCHEN board under the shed's front eave (signs.js 'kitchen'; it used to sit inside the roof, placed for an
      // old shed position). Faces the counter side (-z).
      const K = SIGN_BY_ID.kitchen, k = textPlane('KITCHEN', 2.0, 0.5, '#b52c18', '#fff5ce', 42, false);
      k.position.set(K.pos.x, K.pos.y, K.pos.z); k.rotation.y = yawOf(K.normal); g.add(tagSign(k, 'kitchen'));
      // two club flags beside the Board (board.js: 6 m wide at BANK + (0, 1.2), turned BOARD_YAW 35°). Playthrough 5
      // B6: they stood 1.2 m in front of it and covered the price and the FED chip; now each pole is 4.6 m out along
      // the Board's width, a little behind its face, and its flag flies outward, away from the Board.
      const BY = 35 * Math.PI / 180, bx = 26, bz = 7.2;
      for (const side of [-1, 1]) {
        const px = bx + side * 4.6 * Math.cos(BY) - 0.3 * Math.sin(BY), pz = bz - side * 4.6 * Math.sin(BY) - 0.3 * Math.cos(BY);
        const pole = box(0.07, 5, 0.07, lambert(0xcccccc), px, 2.5, pz); g.add(pole);
        const geo = new THREE.PlaneGeometry(1.4, 0.8); geo.translate(0.7, 0, 0);
        const flag = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x1d6b3a, side: THREE.DoubleSide }));
        flag.position.set(px, 4.5, pz); g.add(flag);
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.2), new THREE.MeshBasicMaterial({ color: 0xe8b04a, side: THREE.DoubleSide }));
        stripe.position.set(0.7, 0, 0.01); flag.add(stripe);
        live.flags.push({ m: flag, ph: side * 1.8, yaw: BY + (side < 0 ? Math.PI : 0) });   // along the Board's line, outward
      }
    },
    tiered() {
      // The Upper Deck: x +-20 (it used to run to 23.5, over the ball washer at 21.5), z 2..6, top y 3.
      // The stairs climb from x -25 to the deck's left end at -20. The deck loungers stand at its rail (z 2.4).
      const g = grp('tiered');
      // Council round 12, 4a (builder 4): the black slab. The underside read as a void (black-on-black under a top-lit
      // deck), so the decking glows a warm wood (emissive, one material, no new draw call) and the back wall is a mid
      // grey. And a cutaway: while the camera is under the deck the floor fades to 35 % (DECK_CUT), set in the floor's
      // own onBeforeRender, so it needs no hook in main.js and costs nothing per frame beyond two compares.
      const deckMat = TEX.mat('wood', 0xa98157, { world: 1.6, emissive: 0x2a2218, transparent: true });
      const floor = box(40, 0.3, 4, deckMat, 0, 2.85, 4);         // floor slab x -20..20, z 2..6, top y 3: decking
      floor.onBeforeRender = (_r, _s, cam) => {
        // council round 13 #6 (builder 3): and within DECK_NEAR m of its footprint (the late rows look past its right end)
        const p = cam.position, under = p.y < 2.75 && p.x > -20 - DECK_NEAR && p.x < 20 + DECK_NEAR && p.z > 2 - DECK_NEAR && p.z < 6 + DECK_NEAR;
        const o = under ? DECK_CUT : 1;
        if (deckMat.opacity !== o) { deckMat.opacity = o; deckMat.depthWrite = o >= 1; }
      };
      g.add(floor);
      // Pocket Muni (deckkit.js): the legs, the back wall, the bay posts, the striped beam, the rail and the stairs are
      // one vertex-coloured mesh (they were seven draws of grey concrete). A little emissive: the wall's +z face and
      // everything under the floor are in the sun's shade.
      const frame = new THREE.Mesh(deckGeometry(low()), lambert(0xffffff, { vertexColors: true, emissive: 0x2a2319 }));
      crown = new THREE.Mesh(deckCrown(2),lambert(0xffffff,{vertexColors:true}));
      crown.name = 'deck-crown'; g.add(crown);
      frame.name = 'deck_frame'; frame.castShadow = true; g.add(frame);
      live.deck = { group: g, xMin: -20, xMax: 20, y: 3, zRail: 2.4, stairsX: -24.55 };
      // neon strips: one instanced mesh, per-instance colour cycled in tick
      const nm = new THREE.InstancedMesh(BOX, new THREE.MeshBasicMaterial({ color: 0xffffff }), 11);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
      for (let i = 0; i < 10; i++) { p.set(-18 + i * 4, 2.6, 1.95); s.set(3.4, 0.08, 0.08); nm.setMatrixAt(i, m4.compose(p, q, s)); nm.setColorAt(i, new THREE.Color(0xff00aa)); }
      p.set(0, 5.1, 2.15); s.set(40, 0.08, 0.08); nm.setMatrixAt(10, m4.compose(p, q, s)); nm.setColorAt(10, new THREE.Color(0x00ffee));
      nm.instanceMatrix.needsUpdate = true; nm.frustumCulled = false;
      g.add(nm); live.neon = nm;
    },
    stadium() {
      const g = grp('stadium');
      // Pocket Muni stands (stands.js): one merged mesh a stand, one InstancedMesh of fans a stand. The fans are
      // written once; their bob is in the shader (live.fans: uT, uBob), so tick() only sets two numbers.
      const standMat = lambert(0xffffff, { vertexColors: true, emissive: 0x2a2319 });
      const fanMat = fanMaterial(); live.fans = fanMat.userData.fans;
      for (const side of [-1, 1]) {
        // Each stand is its own group (parts.stands.left / .right): the County hides the right one ("relocated to
        // the County Fair") because the Yards are where it stood.
        const sg = new THREE.Group(); sg.name = side < 0 ? 'stand_left' : 'stand_right'; g.add(sg);
        live.stands[side < 0 ? 'left' : 'right'] = sg;
        const st = new THREE.Mesh(standGeometry(side), standMat); st.scale.x = side; st.name = 'stand'; sg.add(st);
        const im = buildFans(side, low(), fanMat); sg.add(im);
        live.crowd.push({ im, side: side < 0 ? 'left' : 'right', stand: sg });
      }
      // The jumbotron, behind the bank (jumbokit.js): one merged frame and the screen. The screen faces the field
      // (-z, signs.js 'jumbo'), so views/stadium.js draws on it unmirrored.
      const jb = buildJumbo(lambert(0xffffff, { vertexColors: true, emissive: 0x2a2319 })), j = jb.group;
      jb.screen.rotation.y = yawOf(SIGN_BY_ID.jumbo.normal); tagSign(jb.screen, 'jumbo');
      j.position.set(JUMBO.x, 0, JUMBO.z); g.add(j);   // map review R4: behind the repair shed (signs.js JUMBO)
      live.jumbo = j;
    },
    county() {
      const g = grp('county');
      const wood = TEX.mat('wood', 0xf4f1e8, { world: 1 });
      const pk = [], rail = [], mail = [], post = [];
      for (const side of [-1, 1]) {
        const x = side * 122;
        for (let z = -262; z <= 20; z += 0.9) pk.push([x, 0.55, z, 0.12, 1.1, 0.06]);
        rail.push([x, 0.35, -121, 0.06, 0.1, 282], [x, 0.8, -121, 0.06, 0.1, 282]);
        for (let z = -250; z <= 0; z += 50) { post.push([side * 125, 0.6, z, 0.1, 1.2, 0.1]); mail.push([side * 125, 1.3, z, 0.35, 0.3, 0.6]); }
      }
      g.add(boxes(pk, wood, false)); g.add(boxes(rail, wood)); g.add(boxes(post, lambert(0x6b5a45)));
      g.add(boxes(mail, lambert(0x2d4fa0)));
      const flagsM = []; for (let z = -250; z <= 0; z += 50) for (const sd of [-1, 1]) flagsM.push([sd * 125, 1.55, z, 0.05, 0.18, 0.28]);
      g.add(boxes(flagsM, lambert(0xd33)));
      // COUNTY LINE sign (faces +x, readable from the field edge)
      g.add(standSign('county', 'COUNTY LINE', { w: 3.2, h: 1.0, y: 2.6, frame: TOY.cream, bg: '#16604f', at: [-119, -30] }));
    },
    orbital() {
      // The Lift (MAP.LIFT, beside the Mower Shed): a 2.6 m platform, the tower just behind it (+z), and the car,
      // which rests on the platform and rises only with riders (parts.carY; the Orbital view drives it).
      const g = grp('orbital');
      // Pocket Muni (lift.js): the mast, the pad and the car are one mesh each on one material.
      const L = MAP.LIFT, tz = L.z + 1.9;
      const lift = buildLift(L, lambert(0xffffff, { vertexColors: true, emissive: 0x332b20 }), live.carY);
      g.add(lift.tower, lift.pad, lift.car);
      live.tower = lift.tower;   // playthrough 4 C5: the Orbital view hides it under the dusk camera
      live.car = lift.car;
      // blinking lights up the tower, one on each flank of every collar: one instanced mesh, one shared material that toggles
      blinkMat = new THREE.MeshBasicMaterial({ color: 0xff2200 });
      const lights = []; for (const y of lightYs()) for (const s of [-1, 1]) lights.push([L.x + s * (mastR(y) + 0.32), y, tz, 0.3, 0.3, 0.3]);
      const bl = boxes(lights, blinkMat); g.add(bl); live.blinkers = bl;
      // floating ball debris: sprites, high up
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 28, 0, 6.3); x.fill();
      x.fillStyle = '#c9ccd2'; for (const [a, b] of [[22, 24], [38, 22], [30, 38], [44, 36], [20, 40]]) { x.beginPath(); x.arc(a, b, 3, 0, 6.3); x.fill(); }
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const sm = new THREE.SpriteMaterial({ map: tex, fog: false, transparent: true, depthWrite: false });   // council round 12, 4b: no alpha drew black squares round the balls
      const spots = [[-30, 70, -40], [20, 90, -90], [-60, 110, 10], [50, 80, -20], [0, 130, -60], [75, 100, 30]];
      for (const [px, py, pz] of spots) { const s = new THREE.Sprite(sm); s.scale.set(3, 3, 1); s.position.set(px, py, pz); g.add(s); live.debris.push({ s, y0: py, ph: px }); }
    },
    endless() {
      const g = grp('endless');
      g.add(standSign('forsale', 'FOR SALE', { w: 1.2, h: 0.6, y: 1.3, frame: TOY.cream, bg: '#e04e37', at: [10, 11] }));
    },
  };

  // A framed sign on two posts that reads from both sides (signkit.js): the frame and the face, two draw calls.
  function standSign(id, text, { w, h, y, frame, bg, at }) {
    const sg = new THREE.Group(), c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
    const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
    paintLines(x, c.width, [[text, c.height / 2 + 3, Math.round(c.height * 0.62), '#fbf1dc']]);
    TEX.signFinish(x, c.width, c.height, { screws: false });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(twoFaces(w, h), new THREE.MeshBasicMaterial({ map: tex, ...FACE_OFFSET })); face.position.y = y;
    sg.add(new THREE.Mesh(mergeParts(standParts({ w, h, y, frame, low: low() })), lambert(0xffffff, { vertexColors: true })), tagSign(face, id));
    sg.position.set(at[0], 0, at[1]); sg.rotation.y = yawOf(SIGN_BY_ID[id].normal);
    return sg;
  }

  function ensure(name) { if (!built[name]) { built[name] = true; builders[name](); } }
  // Textures and preloading (prewarm.js): build every venue's group now, hidden, so its shaders compile and its
  // textures upload behind the title card instead of on the promotion. Hidden groups cost no draw calls.
  live.prebuild = () => { for (const k of Object.keys(builders)) ensure(k); };

  function setVenue(v, isEndless) {
    venue = Math.max(0, Math.min(5, v | 0)); endless = !!isEndless;
    if (endless) venue = 5;
    const want = { club: venue >= 1, tiered: venue >= 2, stadium: venue >= 3, county: venue >= 4, orbital: venue >= 5, endless };
    for (const k of Object.keys(want)) { if (want[k]) ensure(k); if (groups[k]) groups[k].visible = want[k]; }
    const id = endless ? 6 : venue;
    if (style !== id) {
      if (want.club) {
        canopyPaint.color.setHex(liveries[id].trim).multiplyScalar(canopyPaint.userData.rrLift ?? 1);
        replaceShape(roofLine,valance(id,47));
        replaceShape(wingLine,valance(id,18).scale(1/18,1,1));
      }
      if (want.tiered) replaceShape(crown,deckCrown(id));
      style = id;
    }
  }

  const col = new THREE.Color();
  let heavyAcc = 0;
  function tick(dt, t) {
    if (venue >= 1 && live.flags.length) for (const f of live.flags) {
      f.m.rotation.y = (f.yaw ?? 0) + Math.sin(t * 4 + f.ph) * 0.35; f.m.scale.x = 0.9 + 0.1 * Math.sin(t * 7 + f.ph);
    }
    // The neon colours run at heavyHz on Xbox / Low.
    let heavy = true;
    if (heavyHz > 0) { heavyAcc += dt; if (heavyAcc < 1 / heavyHz) heavy = false; else heavyAcc %= 1 / heavyHz; }
    if (heavy && venue >= 2 && live.neon) {
      const n = live.neon.count;
      for (let i = 0; i < n; i++) { col.setHSL((t * 0.15 + i * 0.09) % 1, 1, 0.55); live.neon.setColorAt(i, col); }
      live.neon.instanceColor.needsUpdate = true;
    }
    if (venue >= 3 && live.fans) { live.fans.uT.value = t; live.fans.uBob.value = live.crowdBob; }
    if (venue >= 5) {
      if (live.car) live.car.position.y = live.carY;
      if (blinkMat) blinkMat.color.setHex(Math.sin(t * 5) > 0 ? 0xff2200 : 0x330800);
      for (const d of live.debris) { d.s.position.y = d.y0 + Math.sin(t * 0.7 + d.ph) * 2; d.s.material.rotation = t * 0.2; }
    }
  }

  return { setVenue, tick, parts: live };
}
