// Council round 13 #4 (builder 2): the Range landmarks' look. Each is built once, the first time the crew reaches the
// Club, and shown by tier (crew.up.landmark: the snapshot's s.up?.landmark, or the shop's level); they stay at every later
// venue, like the bays. The rules are ../landmarks.js.
//   1 the Members' Bell: a brass bell in a striped frame by the return. At the Club, Ⓐ beside it rings a bonus flight (the server
//     says when it can: s.mods.tourney.bell 1 open / 2 rung). Later it rings itself for the venue's peak (sound only).
//   2 the dimpl Tap Wall: a neon tap wall on the deck's bar end, lower-case logo.
//   3 Stretch fireworks: launch racks on both stand roofs; a rocket over each answered Stretch section, a volley on a
//     GRAND SLAM.
//   4 Site 13's inspector: drawn by views/county.js (his jacket).
//   5 a star named Gary: GARY as a constellation over the Lift (over the glass case in endless): bright stars at the
//     letters' corners joined by faint lines, face down so it reads from the range and from the EVA under it, and a
//     plaque at the Lift's base. Bought: the reveal (views/upgrades.js 'rr-reveal') tilts your view up to it for 2 s and
//     Gary says his line. fb4-orbit (owner: "the star named gary is not super clear what we bought"): the old 5 x 7 dot
//     word stood edge on to anyone below it, so from the range and the EVA it was a thin line of dots.
// Xbox budget: the bell 2 meshes, the wall 2, the racks 1 InstancedMesh, the sparks 1 Points, the star 1 Points + 1
// LineSegments (static geometry), the plaque 2 meshes.
import * as THREE from 'three';
import { bellFrame, bellCup, BELL_ART } from '../bellkit.js';
import { BELL, BELL_PROMPT, BELL_VENUES, bellStateOf, LANDMARK, landmarkTier, STAR, STAR_CARD, STAR_TILT, STAR_PLAQUE, starStrokes } from '../landmarks.js';
import { starTiltWeight } from '../caserules.js';
import { mergeParts } from '../boxmerge.js';
import { twoFaces } from '../signkit.js';
import { MAP } from '../map.js';
import { SECTIONS } from '../stadium.js';
import { CASE } from '../caserules.js';

const SPARKS = 160, BURST = 40, BURST_SECS = 1.8;
const RACK_X = 82, RACK_Y = 6.7;
const near = (me, p, r) => !!me && Math.hypot(me.x - p.x, me.z - p.z) <= r;
const bellHere = (venue, endless) => BELL_VENUES.includes(venue) && !endless;

// GARY as a constellation (landmarks.js starStrokes: the letters' strokes in a unit grid, x right, y up). The stars are
// the strokes' corners (one Points draw, a soft round glow), the lines the strokes (one LineSegments draw). Built in the
// XY plane; apply() turns it face down over the Lift.
function starGeometry() {
  const { stars, segs } = starStrokes();
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(stars.flatMap(([x, y]) => [x, y, 0]), 3));
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(segs.flatMap(([a, b]) => [a[0], a[1], 0, b[0], b[1], 0]), 3));
  return { pg, lg };
}
// The word's basis over the Lift: its x (reading direction) runs north (-z), its y (up the letters) east (+x). Looking up
// at a sky-high plane from the east, its nearer (east) edge is higher on screen, so the letters stand upright.
const FLAT = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0));
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.22, 'rgba(255,246,200,0.95)'); r.addColorStop(0.5, 'rgba(255,214,110,0.35)'); r.addColorStop(1, 'rgba(255,200,80,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
// The Tap Wall, thickness along x: a framed dark panel and, on both sides, six brass taps with coloured handles over a drip tray.
const HANDLES = [0xe04e37, 0xf3b63a, 0x1d7f6b, 0xfbf1dc, 0x3d7fd6, 0xe04e37];
export function tapWallGeometry() {
  const P = [{ w: 0.2, h: 1.8, d: 3.2, color: 0x1b1d24, y: 0.9 }], BRASS = 0xd9a441;
  for (const y of [0.05, 1.79]) P.push({ w: 0.28, h: 0.1, d: 3.3, color: 0xfbf1dc, y });
  for (const z of [-1.62, 1.62]) P.push({ w: 0.28, h: 1.84, d: 0.1, color: 0x1d7f6b, y: 0.92, z });
  for (const s of [-1, 1]) {
    P.push({ w: 0.05, h: 0.12, d: 2.8, color: BRASS, x: s * 0.125, y: 0.86 }, { w: 0.24, h: 0.05, d: 2.8, color: BRASS, x: s * 0.2, y: 0.36 });
    HANDLES.forEach((color, i) => {
      const z = -1.15 + i * 0.46;
      P.push({ w: 0.16, h: 0.07, d: 0.07, color: BRASS, x: s * 0.2, y: 0.84, z }, { w: 0.06, h: 0.16, d: 0.06, color: BRASS, x: s * 0.26, y: 0.75, z }, { w: 0.08, h: 0.24, d: 0.1, color, x: s * 0.23, y: 1.0, z });
    });
  }
  return mergeParts(P);
}
function neonTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 138;
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px ui-rounded, system-ui, sans-serif';
  g.shadowColor = '#ff3fae'; g.shadowBlur = 22; g.fillStyle = '#ff7cc8'; g.fillText('dimpl', 256, 66); g.shadowBlur = 8; g.fillStyle = '#ffe3f3'; g.fillText('dimpl', 256, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// The plaque at the Lift's base: a brass plate on a short post, tipped back, facing the bays (+x).
function plaqueMesh() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2414'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#e8c25a'; g.lineWidth = 6; g.strokeRect(5, 5, 246, 86);
  g.fillStyle = '#ffe08a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let px = 30; g.font = `800 ${px}px system-ui, sans-serif`;
  while (g.measureText(STAR_PLAQUE.toUpperCase()).width > 228 && px > 14) { px -= 2; g.font = `800 ${px}px system-ui, sans-serif`; }
  g.fillText(STAR_PLAQUE.toUpperCase(), 128, 40);
  g.font = '600 18px system-ui, sans-serif'; g.fillText('\u2605  look up  \u2605', 128, 72);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const grp = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), new THREE.MeshLambertMaterial({ color: 0x3b2a1c })); post.position.y = 0.4; grp.add(post);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshBasicMaterial({ map: tex }));
  plate.position.set(0.06, 0.86, 0); plate.rotation.set(0, Math.PI / 2, 0); plate.rotateX(-0.6); grp.add(plate);
  return grp;
}

export default {
  id: 'landmarks',
  venue: 1,
  create(ctx) {
    const root = new THREE.Group(); root.name = 'landmarks'; ctx.scene.add(root);

    // 1. The bell in its frame (bellkit.js). Only the bell swings.
    const bell = new THREE.Group(); bell.position.set(BELL.POST.x, 0, BELL.POST.z); root.add(bell);
    const bellMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a2010 });
    const cup = new THREE.Mesh(bellCup(ctx.perf?.low), bellMat); cup.position.y = BELL_ART.HANG;
    bell.add(new THREE.Mesh(bellFrame(ctx.perf?.low), bellMat), cup);
    let swingT = -1;

    // 2. The Tap Wall: a dark panel with a row of brass taps and a pink neon "dimpl" on both sides, at the deck's bar end.
    const wall = new THREE.Group(); wall.position.set(19.2, 3, 3.6); root.add(wall);
    wall.add(new THREE.Mesh(tapWallGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a2319 })));
    const neon = new THREE.Mesh(twoFaces(2.3, 0.62).rotateY(Math.PI / 2).scale(1.2, 1, 1), new THREE.MeshBasicMaterial({ map: neonTexture(), transparent: true, depthWrite: false })); neon.position.y = 1.38; wall.add(neon);

    // 3. The racks: three on each stand roof (one InstancedMesh), and the sparks.
    const racks = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.8, 3), new THREE.MeshLambertMaterial({ color: 0x444a55 }), 6);
    { const m = new THREE.Matrix4(); SECTIONS.forEach((sc, i) => { m.makeTranslation(sc.side * RACK_X, RACK_Y + 0.4, sc.zc); racks.setMatrixAt(i, m); }); }
    racks.frustumCulled = false; root.add(racks);
    const spos = new Float32Array(SPARKS * 3), svel = new Float32Array(SPARKS * 3), scol = new Float32Array(SPARKS * 3);
    const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(spos, 3)); sgeo.setAttribute('color', new THREE.BufferAttribute(scol, 3));
    const sparks = new THREE.Points(sgeo, new THREE.PointsMaterial({ size: 0.9, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    sparks.frustumCulled = false; sparks.visible = false; root.add(sparks);
    const bursts = [0, 1, 2, 3].map(() => ({ t: -1 }));
    const col = new THREE.Color();
    function burst(x, y, z, hue) {
      const k = bursts.findIndex(b => b.t < 0); if (k < 0) return;
      bursts[k].t = 0;
      for (let i = 0; i < BURST; i++) {
        const j = (k * BURST + i) * 3, a = i * 2.399, e = Math.acos(1 - 2 * ((i + 0.5) / BURST));
        spos[j] = x; spos[j + 1] = y; spos[j + 2] = z;
        svel[j] = Math.sin(e) * Math.cos(a) * 9; svel[j + 1] = Math.cos(e) * 9; svel[j + 2] = Math.sin(e) * Math.sin(a) * 9;
        col.setHSL((hue + i * 0.01) % 1, 0.9, 0.6); scol[j] = col.r; scol[j + 1] = col.g; scol[j + 2] = col.b;
      }
      sparks.visible = true; sgeo.attributes.color.needsUpdate = true;
    }
    const rocket = i => { const sc = SECTIONS[i]; if (sc) burst(sc.side * RACK_X, 26, sc.zc, (i * 0.17) % 1); };
    let volley = -1;

    // 5. The star: GARY as a constellation over the Lift (or the glass case in endless), and the plaque.
    const sg = starGeometry();
    const starPts = new THREE.Points(sg.pg, new THREE.PointsMaterial({ color: 0xfff0b8, map: glowTexture(), size: 18, sizeAttenuation: false, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const starLines = new THREE.LineSegments(sg.lg, new THREE.LineBasicMaterial({ color: 0xffe7a0, transparent: true, opacity: 0.4, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false }));
    const star = new THREE.Group(); star.add(starLines, starPts);
    for (const o of [star, starPts, starLines]) o.frustumCulled = false;
    root.add(star);
    const plaque = plaqueMesh(); plaque.position.set(MAP.LIFT.x + 2.3, 0, MAP.LIFT.z - 1.4); root.add(plaque);
    let tiltT = -1;   // s into the reveal's look up (-1: none)
    const onReveal = ev => {
      const r = ev?.detail;
      if (r?.id !== 'landmark' || r.level !== LANDMARK.STAR || !star.visible) return;
      ctx.say?.('PA', STAR_CARD, { key: 'star' });   // council round 14 #5c: Gary's line, with the look up
      tiltT = 0;
    };
    if (typeof window !== 'undefined') window.addEventListener('rr-reveal', onReveal);
    const look = { q: new THREE.Quaternion(), m: new THREE.Matrix4(), up: new THREE.Vector3(0, 1, 0) };

    let tier = 0, venue = 0, endless = false, bellState = 0;
    const apply = () => {
      bell.visible = tier >= LANDMARK.BELL;
      wall.visible = tier >= LANDMARK.TAP && venue >= 2;          // the deck stands from Tiered
      racks.visible = tier >= LANDMARK.FIREWORKS && venue >= 3;    // and the stands from the Stadium (the County hides the right one: kept)
      star.visible = tier >= LANDMARK.STAR && venue >= 5;
      plaque.visible = star.visible && !endless;   // endless: the glass case's plaque carries the line (caserules.js)
      // Over the Lift: flat in the sky, the word running north (-z) with its top to the east (+x, FLAT), so it reads to the
      // crew looking up at the Lift from the bays and the stand (east of it), and to a Rat on the EVA facing west. In endless
      // the case shot looks at it side on (STAR_TILT): upright, facing the stand, smaller.
      if (endless) { star.position.set(CASE.x, STAR_TILT.Y, CASE.z); star.rotation.set(0, 0, 0); star.scale.setScalar(STAR.ENDLESS_UNIT); }
      else { star.position.set(STAR.x, STAR.y, STAR.z); star.quaternion.setFromRotationMatrix(FLAT); star.scale.setScalar(STAR.UNIT); }
      star.updateMatrixWorld(true);
    };
    const ring = () => { swingT = 0; ctx.SFX?.bell?.(523); };

    return {
      show(on) { root.visible = on; },
      onSnapshot(s, mine) {
        const t = landmarkTier(s?.up ?? ctx.crew?.()?.up), v = s?.venue ?? 0, e = !!s?.endless;
        bellState = bellStateOf(s);
        if (t !== tier || v !== venue || e !== endless) { tier = t; venue = v; endless = e; apply(); }
        void mine;
      },
      onEvent(e) {
        if (e.t === 'buy' && e.id === 'landmark') {
          ctx.SFX?.jackpot?.();
          return;   // the star's line waits for its reveal (onReveal), so it lands with the look up
        }
        if (tier >= LANDMARK.BELL && (e.t === 'tourney' || e.t === 'happy') && e.phase === 'bell') ring();   // round 14 #3a: Tiered's ring is Happy Hour's
        if (tier >= LANDMARK.BELL && venue >= 2 && ((e.t === 'crowd' && e.kind === 'stretch') || (e.t === 'inspect' && e.phase === 'start'))) ring();   // the bell rings for the peak
        if (tier >= LANDMARK.FIREWORKS && e.t === 'crowd') {
          if (e.kind === 'souv' && e.stretch && e.req) rocket('ABCDEF'.indexOf(e.req));
          else if (e.kind === 'grandslam') { volley = 0; ctx.feed?.('GRAND SLAM! Every section answered!', '#ffd36b'); ctx.SFX?.jackpot?.(); }
        }
        if (tier >= LANDMARK.BELL && e.t === 'lastbucket' && e.phase === 'banked') { ring(); if (tier >= LANDMARK.FIREWORKS) volley = 0; }   // at the bank
      },
      tick(dt, t) {
        if (swingT >= 0) { swingT += dt; cup.rotation.x = Math.sin(swingT * 14) * 0.5 * Math.max(0, 1 - swingT / 1.5); if (swingT > 1.5) swingT = -1; }
        if (wall.visible) neon.material.color.setScalar(0.92 + 0.08 * Math.sin(t * 2));
        if (volley >= 0) {                                         // a GRAND SLAM: six rockets, a third of a second apart
          const k = Math.floor(volley / 0.33); volley += dt;
          if (Math.floor(volley / 0.33) !== k && k < 6) rocket(k);
          if (volley > 2.2) volley = -1;
        }
        let live = false;
        for (let k = 0; k < bursts.length; k++) {
          const b = bursts[k]; if (b.t < 0) continue;
          b.t += dt; live = true;
          if (b.t > BURST_SECS) { b.t = -1; for (let i = 0; i < BURST; i++) spos[(k * BURST + i) * 3 + 1] = -100; continue; }
          for (let i = 0; i < BURST; i++) {
            const j = (k * BURST + i) * 3;
            svel[j + 1] -= 6 * dt; spos[j] += svel[j] * dt; spos[j + 1] += svel[j + 1] * dt; spos[j + 2] += svel[j + 2] * dt;
          }
        }
        if (live) sgeo.attributes.position.needsUpdate = true; else sparks.visible = false;
        if (star.visible) { starPts.material.opacity = 0.85 + 0.15 * Math.sin(t * 1.3); starLines.material.opacity = 0.3 + 0.1 * Math.sin(t * 0.9); }
        if (tiltT >= 0) { tiltT += dt; if (tiltT > STAR_TILT.UP * 2 + STAR_TILT.HOLD) tiltT = -1; }
      },
      // The reveal's look up: turn the camera toward the star, smooth up, hold, back (2 s, starTiltWeight). Not in a cart or
      // on the Lift (the Orbital view places that camera and comes first in the list).
      camera(cam) {
        if (tiltT < 0 || !star.visible || ctx.driving?.()) return false;
        const w = starTiltWeight(STAR_TILT.AT + tiltT);
        if (w <= 0) return false;
        look.m.lookAt(cam.position, star.position, look.up); look.q.setFromRotationMatrix(look.m);
        cam.quaternion.slerp(look.q, w);
        return true;
      },
      // Interact (Ⓧ / E) at the bell, at the Club or Tiered: ring a bonus round (the server checks the window; bellState 1 = open).
      prompt(btn, ibtn) { return tier >= LANDMARK.BELL && bellHere(venue, endless) && bellState === 1 && near(ctx.me, BELL.POST, BELL.R) ? BELL_PROMPT(ibtn) : null; },
      interact() {
        if (tier < LANDMARK.BELL || !bellHere(venue, endless) || bellState !== 1 || !near(ctx.me, BELL.POST, BELL.R)) return false;
        ctx.act?.({ t: 'bell' });
        return true;
      },
    };
  },
};
