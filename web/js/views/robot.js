// fb4-robot: GERALD, the range robot's look (rules: web/js/robotrules.js; server: server/venues/robot.mjs).
//
// A tall, thin cream robot in a Corporate-blue band, a screen face with two cyan eyes, an orange antenna light, a chest
// badge that says GERALD, a grey water tank on his back, stubby legs and big feet. (MOW-E is a low, wide mower: Gerald
// is a lanky upright butler.) The torso is merged into a few draws (staticmerge.js); the head, the two arms and the legs
// are groups he moves. Every animation is a transform on one of those parts, no allocation per frame:
//   walk    the legs swing, the body bobs and waddles
//   crank   the left arm reaches the handle; its wrist turns with the washer's own handle (washer.js CRANK_ANG)
//   spray   the right arm raises its nozzle at the target and a mist cone pulses
//   idle    the head swivels slowly and the eyes blink
//   beats   a wave when a Rat comes close, a startled hop when he stops for someone, a happy spin when a spray of his
//           makes something clean
// Further than robotrules ROBOT_ANIM_M from the camera (40 m; 20 m on Low, the Xbox's tier), only his position and heading
// move (fb4-polish: Low used to drop his animation everywhere, so Xbox players never saw it).
import * as THREE from 'three';
import { mergeStatic } from '../staticmerge.js';
import { CRANK_ANG } from '../washer.js';
import { LINE_GAP, lineFor, robotAnimates } from '../robotrules.js';

const WAVE_R = 3, WAVE_GAP = 10, HOP_SECS = 0.45, SPIN_SECS = 0.9, WAVE_SECS = 1.4;
const SHOULDER_Y = 1.25, ARM_REST = -1.35;
const TAU = Math.PI * 2;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

function build() {
  // One vertex-coloured material for every painted part, so each moving part merges into ONE draw (the perf rule).
  const vc = new THREE.MeshLambertMaterial({ vertexColors: true }), col = new THREE.Color();
  const cream = 0xf1ead8, blue = 0x2a5db0, grey = 0x6d747c, dark = 0x23272d, yellow = 0xf2c230;
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x5ff3ff }), bulbM = new THREE.MeshBasicMaterial({ color: 0xff8a1a });
  const paint = (geo, hex) => { col.setHex(hex); const n = geo.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
  const mesh = (geo, m, x, y, z) => { const o = typeof m === 'number' ? new THREE.Mesh(paint(geo, m), vc) : new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
  const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const cyl = (rt, rb, h, m, x, y, z, seg = 14) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z);

  const root = new THREE.Group(), body = new THREE.Group();
  root.name = 'robot';
  root.add(body);
  const torso = new THREE.Group();
  torso.add(cyl(0.3, 0.34, 0.95, cream, 0, 1.02, 0));          // the water-heater torso
  torso.add(cyl(0.345, 0.345, 0.14, blue, 0, 1.2, 0));          // the Corporate band
  torso.add(cyl(0.36, 0.36, 0.1, blue, 0, 0.58, 0));            // the hip ring
  torso.add(cyl(0.18, 0.2, 0.62, grey, 0, 1.05, 0.36, 10));     // the tank on his back
  torso.add(cyl(0.06, 0.06, 0.1, dark, 0, 1.42, 0.36, 8));      // its cap
  for (const s of [-1, 1]) torso.add(cyl(0.09, 0.09, 0.12, dark, s * 0.33, SHOULDER_Y, -0.05, 10).rotateZ(Math.PI / 2));   // shoulder hubs
  {
    const c = document.createElement('canvas'); c.width = 128; c.height = 48;
    const x = c.getContext('2d');
    x.fillStyle = '#fff8ec'; x.fillRect(0, 0, 128, 48);
    x.strokeStyle = '#2a5db0'; x.lineWidth = 4; x.strokeRect(2, 2, 124, 44);
    x.fillStyle = '#1d2430'; x.font = 'bold 28px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GERALD', 64, 26);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), new THREE.MeshLambertMaterial({ map: tex }));
    badge.position.set(0, 0.98, -0.335); badge.rotation.y = Math.PI; torso.add(badge);   // faces his front (-z)
  }
  body.add(torso);
  mergeStatic(torso);

  const head = new THREE.Group(); head.position.y = 1.56; body.add(head);
  head.add(cyl(0.05, 0.05, 0.1, dark, 0, -0.04, 0, 8));         // the neck
  head.add(box(0.48, 0.34, 0.4, cream, 0, 0.17, 0));
  head.add(box(0.4, 0.24, 0.02, dark, 0, 0.17, -0.205));          // the screen
  const eyes = new THREE.Group(); eyes.position.set(0, 0.19, -0.218); head.add(eyes);
  for (const s of [-1, 1]) eyes.add(box(0.07, 0.09, 0.01, eyeM, s * 0.09, 0, 0));
  head.add(cyl(0.012, 0.012, 0.22, dark, 0.14, 0.44, 0, 6));      // the antenna
  const bulb = mesh(new THREE.SphereGeometry(0.045, 8, 6), bulbM, 0.14, 0.56, 0); head.add(bulb);

  // The crank arm (his left, -x): a reach forward to the handle's hub; the wrist turns, its grip on the knob.
  const crankArm = new THREE.Group(); crankArm.position.set(-0.36, SHOULDER_Y, -0.05); body.add(crankArm);
  crankArm.add(box(0.09, 0.09, 0.62, grey, 0, 0, -0.31));
  const wrist = new THREE.Group(); wrist.position.z = -0.64; crankArm.add(wrist);
  wrist.add(cyl(0.06, 0.06, 0.05, dark, 0, 0, 0, 10).rotateX(Math.PI / 2));
  wrist.add(box(0.04, 0.28, 0.04, grey, 0, 0.14, 0));
  wrist.add(box(0.1, 0.08, 0.1, blue, 0, 0.28, -0.02));           // the grip, on the knob
  // The spray arm (his right, +x): a nozzle, and the mist.
  const sprayArm = new THREE.Group(); sprayArm.position.set(0.36, SHOULDER_Y, -0.05); body.add(sprayArm);
  sprayArm.add(box(0.09, 0.09, 0.56, grey, 0, 0, -0.28));
  sprayArm.add(cyl(0.035, 0.05, 0.18, yellow, 0, 0, -0.62, 8).rotateX(Math.PI / 2));
  const mist = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xc8f0ff, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
  mist.rotation.x = Math.PI / 2; mist.position.z = -1.9; mist.visible = false; sprayArm.add(mist);   // the tip at the nozzle, wide at the target
  crankArm.rotation.x = sprayArm.rotation.x = ARM_REST;

  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 0.15, 0.56, 0); body.add(leg);
    leg.add(box(0.13, 0.44, 0.13, grey, 0, -0.22, 0));
    leg.add(box(0.2, 0.09, 0.32, dark, 0, -0.49, -0.05));
    legs.push(leg);
  }
  mergeStatic(head, { keep: o => o === eyes || o === bulb }); mergeStatic(eyes);
  mergeStatic(crankArm, { keep: o => o === wrist }); mergeStatic(wrist);
  mergeStatic(sprayArm, { keep: o => o === mist });
  for (const l of legs) mergeStatic(l);
  root.visible = false;
  return { root, body, head, eyes, bulb, crankArm, wrist, sprayArm, mist, legs };
}

export default {
  id: 'robot',
  venue: 3,
  create(ctx) {
    const g = build();
    ctx.scene.add(g.root);
    let on = false, have = false, mode = 'idle', side = null, aim = null;
    const to = { x: 0, z: 0, yaw: 0 };
    let walkPh = 0, hopT = 0, spinT = 0, waveT = 0, waveGap = 0, blinkT = 2.5, lineAt = -1e9, lineN = 0, crankSaid = false, clock = 0;
    const say = kind => { if (clock - lineAt < LINE_GAP) return; lineAt = clock; ctx.feed?.(lineFor(kind, lineN++)); };

    return {
      show(v) { on = v; g.root.visible = on && have; },
      onSnapshot(s, mine) {
        have = !!mine && s?.phase !== 'lobby';
        g.root.visible = on && have;
        if (!have) return;
        if (s.phase !== 'shift') crankSaid = false;
        to.x = mine.x; to.z = mine.z; to.yaw = mine.yaw;
        if (!g.placed) { g.placed = true; g.root.position.set(mine.x, 0, mine.z); g.root.rotation.y = mine.yaw; }
        const m = mine.m ?? 'idle';
        if (m === 'wait' && mode !== 'wait') { hopT = HOP_SECS; say('stop'); }
        if (m === 'crank' && !crankSaid) { crankSaid = true; say('crank'); }
        mode = m; side = mine.s ?? null; aim = mine.tx != null ? { x: mine.tx, z: mine.tz } : null;
        // A Rat close by while he isn't busy: a wave (one every WAVE_GAP s).
        if (waveGap <= 0 && (m === 'idle' || m === 'walk')) for (const p of s.players ?? []) {
          if (p.online === false || p.down > 0) continue;
          if (Math.hypot(p.x - mine.x, p.z - mine.z) < WAVE_R) { waveT = WAVE_SECS; waveGap = WAVE_GAP; break; }
        }
      },
      onEvent(e) {
        if (e.by !== 'robot') return;
        if (e.t === 'spotless' || (e.t === 'washed' && e.id)) spinT = SPIN_SECS;   // something he sprayed came clean
      },
      tick(dt, t) {
        if (!g.root.visible) return;
        clock = t;
        const r = g.root, k = Math.min(1, dt * 8);
        r.position.x += (to.x - r.position.x) * k;
        r.position.z += (to.z - r.position.z) * k;
        r.rotation.y += wrap(to.yaw - r.rotation.y) * k;
        if (waveGap > 0) waveGap -= dt;
        const cam = ctx.camera.position, dx = cam.x - r.position.x, dz = cam.z - r.position.z;
        if (!robotAnimates(dx * dx + dz * dz, !!ctx.perf?.low)) { g.mist.visible = false; return; }

        // Walk: legs swing, a bob and a waddle. Standing: the feet come together.
        const walking = mode === 'walk';
        walkPh = walking ? walkPh + dt * 7 : walkPh * Math.max(0, 1 - dt * 6);
        const sw = Math.sin(walkPh) * (walking ? 0.55 : 0);
        g.legs[0].rotation.x = sw; g.legs[1].rotation.x = -sw;
        g.body.position.y = walking ? Math.abs(Math.sin(walkPh)) * 0.05 : 0;
        g.body.rotation.z = walking ? Math.sin(walkPh) * 0.07 : 0;
        // The startled hop.
        if (hopT > 0) { hopT = Math.max(0, hopT - dt); g.body.position.y += Math.sin(Math.PI * (1 - hopT / HOP_SECS)) * 0.25; }
        // The happy spin.
        if (spinT > 0) { spinT = Math.max(0, spinT - dt); const u = 1 - spinT / SPIN_SECS; g.body.rotation.y = TAU * u * u * (3 - 2 * u); } else g.body.rotation.y = 0;

        // The crank arm: out to the hub, its wrist turning with the handle's own spin.
        const cranking = mode === 'crank' && side;
        const ca = cranking ? 0 : hopT > 0 ? 0.6 : ARM_REST;
        g.crankArm.rotation.x += (ca - g.crankArm.rotation.x) * Math.min(1, dt * 10);
        g.wrist.rotation.z = cranking ? (side === 'L' ? -1 : 1) * CRANK_ANG[side] : 0;
        // The spray arm: a nozzle at the target, the mist pulsing; or a wave; or at rest.
        let sa = hopT > 0 ? 0.6 : ARM_REST;
        g.sprayArm.rotation.z = 0;
        if (mode === 'spray' && aim) {
          sa = Math.atan2(0.6 - SHOULDER_Y, Math.max(0.5, Math.hypot(aim.x - r.position.x, aim.z - r.position.z)));
          g.mist.visible = true;
          const p = 1 + Math.sin(t * 18) * 0.12; g.mist.scale.set(p, 1, p);
        } else g.mist.visible = false;
        if (waveT > 0 && !cranking && mode !== 'spray') { waveT -= dt; sa = 2.7; g.sprayArm.rotation.z = Math.sin(t * 14) * 0.45; }
        g.sprayArm.rotation.x += (sa - g.sprayArm.rotation.x) * Math.min(1, dt * 10);

        // Idle: the head swivels (it looks at his work otherwise); the eyes blink; wide eyes on a hop.
        g.head.rotation.y = mode === 'idle' ? Math.sin(t * 0.7) * 0.6 : 0;
        if ((blinkT -= dt) <= 0) blinkT = 2.5 + (Math.sin(t * 13.7) + 1) * 1.5;
        g.eyes.scale.y = hopT > 0 ? 1.5 : blinkT < 0.12 ? 0.15 : 1;
        g.bulb.visible = mode === 'idle' || Math.sin(t * 8) > 0;   // the antenna blinks while he works
      },
    };
  },
};
