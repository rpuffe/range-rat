// Range Rat in a headset (?vr). Look and walk around the range, hold the tool in your hand, and read the menus and
// the HUD on panels in the world (vrpanel.js).
//
// The game places `camera` in world space every frame. In a headset the camera sits on a rig instead: the game moves
// the rig (where I stand, which way my body faces) and the headset moves the camera on it.
//   begin(): start of a frame. The rig goes back to identity, so the game's camera code runs as it does on a screen.
//            The head's yaw and pitch become me.yaw / me.pitch, so walking and aiming follow where I look.
//   place(): just before the render. The rig takes the pose the game gave the camera (position and yaw only: a
//            forced pitch or roll in a headset is what makes people sick) and three.js puts the head on top of it.
// The reference space is 'local' (its origin is the head when the session starts), so a seated and a standing player
// both see from the game's eye height.
//
// Hands. The two controllers hang off `hands`, a group that sits where the rig last stood (it is never reset, so the
// game can ask where a hand is in the middle of a frame). The right one carries the game's first-person gear, so the
// washer's nozzle is wherever my hand puts it, and aim() gives the spray that hand's ray. The left one wears a watch.
// Menus. While a card is up, its picture floats ahead of me. The right hand's laser focuses what it points at and the
// trigger clicks it, through the real page element, so the game's own handlers run. The stick and A work as on a pad.
import * as THREE from 'three';
import { VR, ARM, COACH, wrap, snapTurn, xrPad, vrWords, otherHand, tipped, vignetteFor, groundPoint, armStrike, coachSay, coachDone, coachSignals, handTags, looksAt } from './vrrules.js';
import { isQuest } from './perf.js';
import { createDomMirror, createTextPanel } from './vrpanel.js';

const OFF = { on: false, presenting: false, begin() {}, place() {}, pads: p => p, aim: () => null, point: () => null, buzz: () => false, stageCam: () => null, coach: { step: 0, again() {} } };
const CLICKABLE = 'button, input, select, textarea, a[href], label, [tabindex]:not([tabindex="-1"])';
// The first-person gear is modelled where it sits in a flat view (the washer's grip is at 0.34, -0.29, -0.68 from the
// eye). This puts that grip in the palm.
const GRIP = [-0.34, 0.25, 0.68];

export function createVR({ renderer, camera, scene, me, fpGear = null, menu = () => null, settings = () => ({}), seat = () => null, cine = () => false, swing = null, knife = () => false, shop = () => {}, swap = () => {}, pour = () => false, search = '', nav = globalThis.navigator, doc = globalThis.document, onEnd = () => {} }) {
  // On for ?vr, and on its own in a headset's browser (?novr turns that off): nobody should need to know the switch.
  const asked = new URLSearchParams(search);
  if (asked.has('novr') || !(asked.has('vr') || isQuest(nav?.userAgent))) return OFF;
  const xr = renderer.xr, rig = new THREE.Group(), hands = new THREE.Group(), holder = new THREE.Group();
  const e = new THREE.Euler(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), o3 = new THREE.Vector3(), d3 = new THREE.Vector3();
  const head = new THREE.Vector3(), headLocal = new THREE.Vector3(), aimPos = new THREE.Vector3(), aimDir = new THREE.Vector3(), boardAt = new THREE.Vector3();
  const $ = id => doc.getElementById(id), now = () => globalThis.performance.now();
  let base = 0, lastYaw = 0, pending = 0, session = null, flatFov = camera.fov, headYaw = 0, headPitch = 0;
  let aimed = false, shownRoot = null, hover = null, trigWas = false, hudAt = 0, buzzAt = 0, lastT = 0, closeIn = 0, wasDown = false, frameDt = 0.016;
  const stoodAt = new THREE.Vector3(), handAt = new THREE.Vector3(), handVel = new THREE.Vector3(), peakVel = new THREE.Vector3();
  const stageRig = new THREE.Group(), stageEye = new THREE.PerspectiveCamera();
  stageRig.add(stageEye);
  let lostAt = 0, atTip = false, atWatch = false, atBack = false, touchAt = 0, rumbleAt = 0;
  let cardUp = false, cardMode = false, rootUp = false, cardYaw = 0, hadHand = false, armed = false, spent = false, peak = 0, hitch = false, slashAt = 0, seated = false, seatYaw = 0, skipTurn = false, facedYaw = 0, swingHint = '', screenOf = null, screenN = 0;
  const main = () => settings().vrHand === 'left' ? 'left' : 'right';   // the hand that holds the tool
  rig.name = 'vr-rig'; hands.name = 'vr-hands'; scene.add(rig, hands); rig.add(camera);
  holder.position.fromArray(GRIP);
  xr.enabled = true; xr.setReferenceSpaceType('local');

  // The panels: the floating card, the prompt board under my eye line, the watch on my left hand.
  const card = createDomMirror({ doc }), board = createTextPanel({ doc, w: 1024, h: 256 }), watch = createTextPanel({ doc, w: 512, h: 384, face: '#0c1512' });
  board.mesh.scale.set(1.1, 0.275, 1); board.mesh.rotation.order = 'YXZ';
  const sign = createTextPanel({ doc, w: 1024, h: 256, face: 'rgba(12,21,18,0.85)' });   // the walkthrough's sign, above the board
  sign.mesh.scale.set(0.84, 0.21, 1); sign.mesh.rotation.order = 'YXZ'; sign.mesh.visible = false;
  // My other arm, with a watch on it: the cash, the clock and where the shop and the menu are. Turn the wrist to read it.
  const arm = new THREE.Group(), sleeve = new THREE.MeshLambertMaterial({ color: 0x2f6b4a }), strap = new THREE.MeshLambertMaterial({ color: 0x1b1f22 });
  arm.add(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.3, 10).rotateX(Math.PI / 2).translate(0, -0.012, 0.25), sleeve),
    new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 12).rotateX(Math.PI / 2).translate(0, -0.012, 0.12), strap),
    new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.08).translate(0, 0.03, 0.12), strap));
  arm.add(watch.mesh);
  // Both hands, always: a work glove on each controller, and a plain sleeve behind the one that holds the tool.
  const hide = new THREE.MeshLambertMaterial({ color: 0xd8a657 }), cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.14, 10).rotateX(Math.PI / 2).translate(0, -0.012, 0.17), sleeve);   // short: a raised hand must not poke a sleeve in my face
  const glove = () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.034, 0.1).translate(0, -0.012, 0.05), hide),   // the palm
      new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.06).rotateX(0.5).translate(0, -0.03, -0.018), hide),   // fingers, curled round the grip
      new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.066).rotateY(0.45).translate(-0.052, -0.004, 0.022), hide));   // the thumb, on the inside
    return g;
  };
  watch.mesh.scale.set(0.092, 0.069, 1); watch.mesh.position.set(0, 0.038, 0.12); watch.mesh.rotation.x = -Math.PI / 2;
  Object.assign(watch.mesh.material, { depthTest: true, depthWrite: true, transparent: false, alphaTest: 0.5 }); watch.mesh.renderOrder = 0;   // on my arm, not over the world, and solid: a shadow behind it must not paint over it
  scene.add(card.mesh, board.mesh, sign.mesh);
  const flat = (geo, color) => { const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, fog: false, toneMapped: false, transparent: true, opacity: 0.9 })); mesh.renderOrder = 1001; mesh.frustumCulled = false; mesh.visible = false; return mesh; };
  const beam = flat(new THREE.CylinderGeometry(0.0025, 0.0025, 1, 6).rotateX(Math.PI / 2).translate(0, 0, -0.5), 0xffd23f);   // 1 m down -Z, stretched to the hit
  const dot = flat(new THREE.SphereGeometry(0.012, 10, 8), 0xffffff);
  const reticle = flat(new THREE.RingGeometry(0.009, 0.014, 20), 0xffffff);
  const glow = flat(new THREE.PlaneGeometry(1, 1), 0xffd23f);   // over the focused control, in the card's own unit square
  glow.material.opacity = 0.28; glow.position.z = 0.002; card.mesh.add(glow);
  reticle.position.z = -2; camera.add(reticle); scene.add(beam, dot);
  // The club at a bay: it is in my tool hand while a swing is on offer.
  const club = new THREE.Group(), clubLook = new THREE.MeshLambertMaterial({ color: 0xc9d3d8 });
  club.add(new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 1, 8).rotateX(Math.PI / 2).translate(0, 0, -0.5), clubLook),
    new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.03).translate(-0.04, 0.01, -1), new THREE.MeshLambertMaterial({ color: 0x2b3438 })));
  club.rotation.x = -0.95; club.visible = false;
  // A mini-game (the kitchen, the machine shop, Gary's chest) draws on its own canvas: that canvas is the screen.
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  screen.renderOrder = 1000; screen.frustumCulled = false; screen.visible = false; scene.add(screen);
  const screens = new Map();
  // The comfort vignette: the edges of the view close in while I move, which is what settles the stomach.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float k; varying vec2 p; void main() { float r = length(p), open = mix(1.1, 0.34, k); gl_FragColor = vec4(0.0, 0.0, 0.0, k * smoothstep(open, open + 0.22, r)); }' }));
  // A cut to black and back, for any view that is not from my own eyes: a camera that flies with me in it turns the stomach.
  const blink = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
  blink.position.z = -0.3; blink.renderOrder = 1000; blink.frustumCulled = false; blink.visible = false; camera.add(blink);
  const stillAt = new THREE.Vector3(); let still = false, stillYaw = 0, stillT = 0, dark = 0, cutting = false, eyeFix = 0, eyeOff = 0, eyeCut = false, firstPose = true;
  shade.position.z = -0.5; shade.renderOrder = 999; shade.frustumCulled = false; shade.visible = false; camera.add(shade);

  const ctrl = [0, 1].map(i => {
    const c = xr.getController(i);
    const g = glove(); c.add(g);
    const tag = createTextPanel({ doc, w: 512, h: 400, face: 'rgba(12,21,18,0.88)' });   // what this hand's buttons do, when I look at it
    tag.mesh.scale.set(0.15, 0.117, 1); tag.mesh.position.set(0, 0.1, -0.1);   /* ahead of the hand, clear of the watch on the wrist */ tag.mesh.visible = false; c.add(tag.mesh); c.userData.tag = tag;
    c.addEventListener('connected', ev => { c.userData.hand = ev.data?.handedness; g.scale.x = c.userData.hand === 'left' ? -1 : 1; });
    c.addEventListener('disconnected', () => { c.userData.hand = null; });
    c.userData.glove = g; hands.add(c); return c;
  });
  const lefty = () => main() === 'left';
  const hand = side => ctrl.find(c => c.userData.hand === side && c.visible) ?? null;
  const pressed = (side, i) => { for (const s of session.inputSources) if (s.handedness === side && s.gamepad?.buttons[i]?.pressed) return true; return false; };
  const stow = () => { if (fpGear && fpGear.parent === holder) camera.add(fpGear); };   // the gear goes back in front of the eye
  // The tool rides the main hand and the watch the other, whichever is tracked now (the tool hand is a setting).
  function dress() {
    const tool = hand(main()), off = hand(otherHand(main()));
    if (tool) { if (holder.parent !== tool) tool.add(holder, club, cuff); if (fpGear && fpGear.parent !== holder) holder.add(fpGear); } else stow();
    if (off ? arm.parent !== off : arm.parent === tool && !!tool) { if (off) off.add(arm); else arm.removeFromParent(); }   // never on the tool hand
    return tool;
  }

  const btn = doc.createElement('button');
  btn.id = 'vr-enter'; btn.type = 'button'; btn.disabled = true; btn.textContent = 'Looking for a headset';
  btn.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9999;padding:12px 22px;font:600 18px system-ui,sans-serif;border-radius:10px;border:2px solid #fff;background:#1d6b3a;color:#fff';
  doc.body.append(btn);
  const idle = ok => { btn.disabled = !ok; btn.textContent = ok ? 'Enter VR' : 'No VR in this browser'; };
  (nav.xr?.isSessionSupported?.('immersive-vr') ?? Promise.resolve(false)).then(idle, () => idle(false));
  btn.addEventListener('click', async () => {
    if (session) { session.end(); return; }
    try { session = await nav.xr.requestSession('immersive-vr'); await xr.setSession(session); }
    catch (err) { session = null; btn.textContent = 'VR did not start'; console.error('[vr]', err); }
  });
  xr.addEventListener('sessionstart', () => { firstPose = true; eyeOff = 0; eyeCut = false; still = cutting = false; dark = 0; base = lastYaw = me.yaw; pending = 0; headYaw = headPitch = 0; flatFov = camera.fov; shownRoot = null; btn.textContent = 'Exit VR'; btn.style.display = 'none'; });
  // three.js writes the headset's field of view into the camera while a session runs: put the flat one back.
  xr.addEventListener('sessionend', () => {
    session = null; aimed = false; stow(); card.show(null, 0);
    for (const mesh of [card.mesh, board.mesh, sign.mesh, blink, beam, dot, reticle, shade, screen, club]) mesh.visible = false;
    seated = armed = false;
    rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.fov = flatFov; camera.zoom = 1; btn.style.display = ''; idle(true); onEnd();
  });

  const up = el => !!el && !el.hidden && !el.closest('.hidden');
  const shown = el => up(el) && el.textContent.trim() !== '';
  const typed = el => el?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]), textarea');   // focusing one opens the headset's keyboard
  const text = (id, cls) => { const el = $(id); return shown(el) && (!cls || el.classList.contains(cls)) ? el.textContent.trim().replace(/\s+/g, ' ') : ''; };

  // Where my head really faces: in my own view that is me.yaw, but under a camera of the game's (the end of the day) it is not.
  const gaze = () => hands.rotation.y + headYaw;
  const ahead = (mesh, far) => { const g = gaze(); mesh.position.set(head.x - Math.sin(g) * far, head.y - 0.05, head.z - Math.cos(g) * far); mesh.rotation.set(0, g, 0); };
  // A mini-game that is open: its canvas on a screen ahead of me. The game's own pad controls play it.
  function games() {
    let cv = null;
    for (const el of doc.querySelectorAll('.kitchen-overlay')) if (el.style.display !== 'none') { cv = el.querySelector('canvas'); break; }
    if (cv !== screenOf) {
      screenOf = cv; screen.visible = !!cv;
      if (cv) {
        if (!screens.has(cv)) { const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; screens.set(cv, tex); }
        screen.material.map = screens.get(cv); screen.material.needsUpdate = true;
        const ks = Math.min(1.9 / cv.width, 1.25 / cv.height); screen.scale.set(cv.width * ks, cv.height * ks, 1); ahead(screen, 1.8);   // a tall window must not hang through the grass
      }
    }
    if (cv && ++screenN % 2 === 0) screen.material.map.needsUpdate = true;   // the picture, every other frame
    return !!cv;
  }
  // My tool hand's own motion: a swing at a bay, a slash with the knife.
  function motion(t, tool, busy) {
    if (tool) { if (hadHand && !hitch) handVel.lerp(v.copy(tool.position).sub(handAt).divideScalar(frameDt), 0.5); else handVel.set(0, 0, 0); handAt.copy(tool.position); }   // after a hitch the hand's jump is not a speed
    hadHand = !!tool;
    // over the ground, in the world: the hands group is turned as the rig was
    const c = Math.cos(hands.rotation.y), s = Math.sin(hands.rotation.y), vx = handVel.x * c + handVel.z * s, vz = -handVel.x * s + handVel.z * c;
    const swinging = !!tool && !busy && !!swing?.on();
    club.visible = swinging; swingHint = swinging ? 'Hold the trigger and swing' : '';
    if (!swinging) armed = spent = false;
    else {
      const held = pressed(main(), 0), fwd = Math.max(0, vx * -Math.sin(me.yaw) + vz * -Math.cos(me.yaw));   // only the way I aim counts: not the backswing
      if (!held) { if (armed && peak > ARM.MIN) hit(); armed = spent = false; }
      else if (!spent) {
        if (!armed) { armed = true; peak = 0; }
        if (fwd > peak) { peak = fwd; peakVel.set(vx, 0, vz); }
        else if (peak > ARM.MIN && fwd < peak * 0.5) hit();   // through the ball
      }
    }
    if (!swinging && tool && !busy && handVel.length() > ARM.KNIFE && t - slashAt > 500) { slashAt = t; api.slashes++; knife(); }   // the game's own rule says whether the knife is out and may cut
  }
  function hit() {
    const s = armStrike(peak, peakVel.x, peakVel.z, me.yaw);
    armed = false; spent = true;   // one swing a squeeze
    swing.strike(s); api.buzz(0.35 + 0.55 * Math.min(1, s.power), 110, true);
  }
  // Things done with the body, as in any shop-sim: tap the watch to open the shop, and reach over the
  // shoulder to swap what I hold. Each is one more way to do what a button already does, so nothing depends on them.
  // The walkthrough: one control at a time on the board, each ticked off by doing it. Seen once, kept in storage.
  const kept = { get: () => { try { return globalThis.localStorage?.getItem('rr-vr-coach'); } catch { return null; } }, set: on => { try { on ? globalThis.localStorage?.setItem('rr-vr-coach', '1') : globalThis.localStorage?.removeItem('rr-vr-coach'); } catch { /* private mode */ } } };
  let coachI = kept.get() ? COACH.length : 0, sig = coachSignals(), free = {}, coachBase = null, coachSat = false, coachEnd = 0;
  const coachAt = new THREE.Vector3();
  function coach(t, dt, tool, live) {
    if (coachI >= COACH.length) return;
    if (up($('store'))) sig.shop = true;
    if (up($('pause'))) sig.menu = true;
    if (live) {
      sig.age += dt;
      const step = Math.hypot(head.x - coachAt.x, head.z - coachAt.z);
      if (!seated && step < 0.5 && step > dt * 0.8) sig.walked += step;   // the stick, not a sway of the head
      if (coachBase !== null && !seated && !coachSat && Math.abs(wrap(base - coachBase)) > 0.01) sig.turned = true;   // nor the step out of the cart
      const off = arm.parent;
      if (off?.visible && off !== tool && v.copy(headLocal).sub(off.position).length() < 0.6 && o3.set(0, 1, 0).applyQuaternion(off.quaternion).dot(v.normalize()) > 0.5) sig.watched += dt;
      if (tool) for (const [k, i] of [['use', 0], ['act', 4], ['swap', 1]]) { const on = pressed(main(), i); if (!on) free[k] = true; else if (free[k]) sig[k] = true; }   // a button held from before is not a press
    }
    coachAt.copy(head); coachBase = base; coachSat = seated;
    if (!coachDone(coachI, sig)) return;
    coachI++; sig = coachSignals(); free = {}; api.buzz(0.4, 40, true);
    if (coachI >= COACH.length) { kept.set(true); coachEnd = t + 7000; }
  }
  const coachLines = t => coachSay(coachI, lefty()) ?? (t < coachEnd ? ['', 'That is everything', `${lefty() ? 'B' : 'Y'}, then Controls, shows it again`] : null);
  function tags(tool) {
    o3.set(-Math.sin(headYaw) * Math.cos(headPitch), Math.sin(headPitch), -Math.cos(headYaw) * Math.cos(headPitch));
    for (const c of ctrl) {
      const tag = c.userData.tag, on = c.visible && !!c.userData.hand && settings().vrTags !== false && !swing?.on() && looksAt(o3, v.copy(c.position).sub(headLocal), tag.mesh.visible);
      tag.mesh.visible = on;
      if (on) { tag.mesh.lookAt(head); tag.set(handTags(c === tool, lefty(), cardUp).map((text, i) => ({ text, size: 58, color: i % 2 ? '#fff' : '#ffe9a8' }))); }
    }
  }
  function touches(t, tool, busy) {
    if (!tool) return;   // the latches stay set: a hand lost behind the head must not swap again as it flickers back
    const tip = tipped(o3.set(1, 0, 0).applyQuaternion(tool.quaternion).y, v.set(0, 1, 0).applyQuaternion(tool.quaternion).y, atTip);
    if (busy) { atTip = tip; return; }   // a hand tipped while a card is up has not poured when it closes
    // the watch: both hands hang off the same group, so their own positions compare
    const near = watch.mesh.visible && arm.parent?.visible && arm.parent !== tool && v.copy(watch.mesh.position).applyQuaternion(arm.parent.quaternion).add(arm.parent.position).distanceTo(tool.position) < VR.TAP;
    if (near && !atWatch && t - touchAt > 700) { touchAt = t; api.taps++; api.buzz(0.6, 50, true); shop(); }
    atWatch = near;
    // the holster: the hand behind my head, about shoulder high (not at a bay: a backswing goes there too)
    v.copy(tool.position).sub(headLocal);
    const back = v.x * Math.sin(headYaw) + v.z * Math.cos(headYaw), side = Math.abs(v.x * Math.cos(headYaw) - v.z * Math.sin(headYaw));
    const reach = !swing?.on() && !seated && back > VR.BACK && v.y > -0.2 && side < 0.3;
    if (reach && !atBack && t - touchAt > 700) { touchAt = t; api.holsters++; sig.swap = true; api.buzz(0.8, 70, true); swap(); }
    atBack = reach;
    // the pour: tip the hand over, and what I carry goes in whatever takes it here (the bucket, a tube). Away from one, nothing.
    if (tip && !atTip && !swing?.on() && !seated) { api.tips++; if (pour()) api.buzz(0.7, 90, true); }
    atTip = tip;
  }
  // The card that is up, floating ahead of me, and the laser that works it.
  function menus(t) {
    const up0 = menu(), root = up0?.getClientRects().length ? up0 : null;   // a card that is in the page but not laid out is not up
    card.show(root, t); rootUp = !!root;   // up for the buttons from the first frame, before its picture is painted
    if (root !== shownRoot && (!root || card.rect)) {   // a new card: set it down ahead of where I look now
      shownRoot = root;
      if (root) ahead(card.mesh, 1.7);
    }
    // A card left behind my back (the view was cut, or I turned right round) comes back in front after a moment.
    if (root && Math.abs(wrap(Math.atan2(head.x - card.mesh.position.x, head.z - card.mesh.position.z) - gaze())) > 1.7) { if (t - lostAt > 900) { ahead(card.mesh, 1.7); lostAt = t; } } else lostAt = t;
    const r = root && card.rect;
    const trig = !!session && pressed(main(), 0), click = trig && !trigWas;   // read every frame: a trigger held as a card opens is not a press
    trigWas = trig;
    beam.visible = dot.visible = false;
    if (!r) { card.mesh.visible = false; hover = null; return false; }
    const k = Math.min(1.9 / r.width, 1.25 / r.height);
    card.mesh.scale.set(r.width * k, r.height * k, 1); card.mesh.updateMatrixWorld(true);
    // The ray, in the panel's own space: it is the unit square on z = 0, facing +Z.
    m4.copy(card.mesh.matrixWorld).invert();
    o3.copy(aimPos).applyMatrix4(m4); d3.copy(aimPos).add(aimDir).applyMatrix4(m4).sub(o3);
    const along = d3.z < 0 ? -o3.z / d3.z : -1, u = o3.x + d3.x * along + 0.5, w = 0.5 - (o3.y + d3.y * along);
    let el = null;
    if (along > 0 && u >= 0 && u <= 1 && w >= 0 && w <= 1) {
      const raw = doc.elementFromPoint(r.left + u * r.width, r.top + w * r.height);
      el = raw?.closest(CLICKABLE) ?? raw;
      if (el && !root.contains(el)) el = null;
      dot.position.set(u - 0.5, 0.5 - w, 0).applyMatrix4(card.mesh.matrixWorld); dot.visible = true;
      beam.position.copy(aimPos); beam.lookAt(dot.position); beam.scale.set(1, 1, aimPos.distanceTo(dot.position)); beam.visible = true;
    }
    if (el !== hover) { hover = el; if (el?.matches?.(CLICKABLE) && !el.disabled && !typed(el)) el.focus({ preventScroll: true }); }
    if (click && hover && !hover.disabled) { if (typed(hover)) hover.focus({ preventScroll: true }); hover.click(); }
    const f = doc.activeElement, fr = f && f !== root && root.contains(f) ? f.getBoundingClientRect() : null;
    glow.visible = !!fr;
    if (fr) { glow.position.set((fr.left + fr.width / 2 - r.left) / r.width - 0.5, 0.5 - (fr.top + fr.height / 2 - r.top) / r.height, 0.002); glow.scale.set(fr.width / r.width, fr.height / r.height, 1); }
    return true;
  }
  // The HUD's words, read off the page five times a second: prompts on the board, the numbers on the watch.
  function hud(t, dt, menuUp) {
    const on = !menuUp && up($('hud'));
    const tell = on ? coachLines(t) : null;
    board.mesh.visible = on; watch.mesh.visible = arm.visible = on; sign.mesh.visible = !!tell;
    if (tell) sign.set([{ text: tell[0], size: 36, color: '#8fe3ff' }, { text: tell[1], size: 68, color: '#ffd23f' }, { text: tell[2], size: 42 }]);
    reticle.visible = on && !(aimed && me.wand);
    if (!on) return;
    if (t - hudAt > 200) {
      hudAt = t;
      const say = (id, cls) => vrWords(text(id, cls), lefty());
      board.set([{ text: text('rinse'), size: 44, color: '#8fe3ff' }, { text: say('prompt'), size: 52 }, { text: text('toast', 'show'), size: 40, color: '#ffe9a8' }, { text: text('pa-card', 'on'), size: 34, color: '#ffd9a0' },   /* the PA only talks: it is not a card to answer, and must not take the hands */ { text: say('hint', 'show'), size: 34, color: '#d8f5e2' }, { text: swingHint, size: 34, color: '#ffd23f' }, { text: text('memo'), size: 28, color: '#f3ead2' }]);
      watch.set([{ text: text('cash'), size: 104, color: '#ffe066' }, { text: [text('clock'), text('pocket')].filter(Boolean).join('  '), size: 56 }, { text: text('value-main'), size: 40, color: '#d8f5e2' }, { text: lefty() ? 'A Shop   B Menu' : 'X Shop   Y Menu', size: 40, color: '#8fe3ff' }]);
    }
    // The board trails my gaze, low enough to stay out of the way: it drifts over, it is not bolted to my face.
    v.set(head.x - Math.sin(gaze()) * 1.3, head.y - 0.5, head.z - Math.cos(gaze()) * 1.3);
    if (boardAt.distanceTo(v) > 4) boardAt.copy(v); else boardAt.lerp(v, Math.min(1, dt * 3));
    board.mesh.position.copy(boardAt);
    board.mesh.rotation.set(-0.35, Math.atan2(head.x - boardAt.x, head.z - boardAt.z), 0);
    sign.mesh.position.copy(boardAt).y += 0.3; sign.mesh.rotation.set(-0.2, board.mesh.rotation.y, 0);
  }

  const api = {
    coach: { get step() { return coachI; }, again() { coachI = 0; sig = coachSignals(); free = {}; kept.set(false); } },
    on: true, slashes: 0, taps: 0, tips: 0, holsters: 0, rumbles: 0, get eyeFix() { return eyeFix; }, get dark() { return dark; }, get still() { return still; },
    rig, hands, holder, card, board, sign, watch, shade, club, screen,
    get presenting() { return xr.isPresenting; },
    begin() {
      rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
      if (!xr.isPresenting) return;
      const t = now(), dt = Math.min(0.1, (t - lastT) / 1000); hitch = t - lastT > 100; lastT = t; frameDt = Math.max(0.004, dt);
      const s = snapTurn(pending, wrap(me.yaw - lastYaw));
      if (seated) { base = seatYaw; pending = 0; }   // in the cart my body faces the way it drives
      else if (skipTurn) { skipTurn = false; pending = 0; }   // the step out of it set me.yaw: that is not a turn of the stick
      else if (settings().vrTurn === 'smooth') { base += wrap(me.yaw - lastYaw); pending = 0; } else { pending = s.pending; base += s.turn; }
      // The head, straight from the headset. With tracking lost there is no pose: keep the last one.
      const pose = xr.getFrame()?.getViewerPose(xr.getReferenceSpace())?.transform;
      if (pose) { e.setFromQuaternion(q.set(pose.orientation.x, pose.orientation.y, pose.orientation.z, pose.orientation.w), 'YXZ'); headYaw = e.y; headPitch = e.x; headLocal.set(pose.position.x, pose.position.y, pose.position.z);
        // My eyes stay at the game's eye height, sat or stood, wherever the headset put its origin: a head that rides
        // half a metre low puts every card through the grass. A lasting change (I sat down) is followed, a bob is not.
        const want = -headLocal.y;
        if (firstPose) { firstPose = false; eyeFix = want; }
        eyeOff = Math.abs(want - eyeFix) > VR.EYE_SLACK ? eyeOff + dt : 0;
        if (eyeOff > VR.EYE_WAIT) eyeCut = true; }
      me.yaw = lastYaw = base + headYaw; me.pitch = headPitch;
      // Where things are in the world this frame: the head, and the ray I point with (my right hand, else my gaze).
      hands.updateMatrixWorld(true);
      head.copy(headLocal).applyMatrix4(hands.matrixWorld);
      const right = dress();
      if (right) { aimPos.setFromMatrixPosition(right.matrixWorld); aimDir.set(0, 0, -1).transformDirection(right.matrixWorld); }
      else { aimPos.copy(head); aimDir.set(-Math.sin(me.yaw) * Math.cos(me.pitch), Math.sin(me.pitch), -Math.cos(me.yaw) * Math.cos(me.pitch)); }
      const gameUp = games(), menuUp = menus(t) || gameUp;
      cardUp = menuUp || rootUp;
      aimed = !!right && !menuUp;
      motion(t, right, menuUp || seated);
      touches(t, right, cardUp || cine());
      coach(t, dt, right, !cardUp && !cine() && up($('hud')));
      tags(right);
      if (me.down > 0 && !wasDown && !settings().reduceMotion) api.buzz(1, 220, true, true);   // knocked flat: both hands feel it
      wasDown = me.down > 0;
      hud(t, dt, menuUp);
    },
    place() {
      if (!xr.isPresenting) return;
      e.setFromQuaternion(camera.quaternion, 'YXZ');
      // First person, the game's camera yaw is mine (the head's is already in it): the rig faces my body. Any other
      // camera (the cart's chase view, a flyover, the end-of-day overhead) is the game's: the rig faces its way.
      const P = seat();
      // A camera that stands off from me but still looks my way (the lobby's step back, the arc of a knock-down) is mine.
      const myWay = Math.abs(wrap(e.y - me.yaw)) < VR.MINE;
      const film = !P && (cine() || (!myWay && Math.hypot(camera.position.x - me.x, camera.position.z - me.z) > VR.AWAY)), mine = !film && myWay;   // a flyover is never mine, even as it sweeps past the way I face
      const carry = (film || still) && card.mesh.visible;   // the briefing card rides along with me
      if (carry) { hands.updateMatrixWorld(); hands.worldToLocal(v.copy(card.mesh.position)); cardYaw = card.mesh.rotation.y - hands.rotation.y; }   // hands still holds the rig's last pose: begin() reset the rig itself
      rig.position.copy(camera.position); rig.rotation.set(0, mine ? base : e.y, 0);
      // Such a view is shown as stills: black, then stood still where the camera is, and black again before it has
      // gone far. I am never carried along. The way back to my own eyes is a cut too.
      if (film || still) {
        const t = lastT, far = rig.position.distanceTo(stillAt) > VR.CUT_FAR || Math.abs(wrap(rig.rotation.y - stillYaw)) > 0.9;
        if (!still) { still = true; cutting = true; stillAt.copy(hands.position).y -= eyeFix; stillYaw = hands.rotation.y; }   // start from where I stand
        else if (!film || (far && t - stillT > VR.CUT_MS)) cutting = true;
        if (cutting && dark > 0.97) { cutting = false; stillT = t; if (film) { stillAt.copy(rig.position); stillYaw = rig.rotation.y; } else still = false; }
        if (still) { rig.position.copy(stillAt); rig.rotation.set(0, stillYaw, 0); }
      }
      if (eyeCut && dark > 0.97) { eyeCut = false; eyeOff = 0; eyeFix = -headLocal.y; }   // my height is put right in the dark, not slid
      dark += ((cutting || eyeCut ? 1 : 0) - dark) * Math.min(1, frameDt * 9);
      blink.visible = dark > 0.01; blink.material.opacity = dark;
      rig.position.y += eyeFix;
      if (carry) { rig.updateMatrixWorld(); card.mesh.position.copy(rig.localToWorld(v)); card.mesh.rotation.y = rig.rotation.y + cardYaw; }
      // Driving, I sit in the cart and look out over the wheel. The game's chase camera swings round behind it, and a
      // view that moves without me is the surest way to feel ill.
      if (P) { seated = true; seatYaw = P.yaw; rig.position.set(P.x - Math.sin(P.yaw) * 0.05, (P.y ?? 0) + VR.SEAT_EYE + eyeFix, P.z - Math.cos(P.yaw) * 0.05); rig.rotation.set(0, P.yaw, 0); }
      else if (seated) { seated = false; skipTurn = true; base = seatYaw; rig.rotation.set(0, base, 0); }
      // How fast the ground is going by under me, a jump cut aside: that is what the vignette answers.
      const dt = frameDt, step = Math.hypot(rig.position.x - stoodAt.x, rig.position.z - stoodAt.z);
      stoodAt.copy(rig.position);
      const spin = Math.abs(wrap(rig.rotation.y - facedYaw)) / dt; facedYaw = rig.rotation.y;   // the cart turning me (a snap turn is one frame: let it pass)
      // The cart's engine in both hands: a low hum that rises with the speed.
      if (seated && !settings().reduceMotion && step / dt > 0.4 && lastT - rumbleAt > 110) { rumbleAt = lastT; api.rumbles++; api.buzz(0.06 + 0.22 * Math.min(1, step / dt / 9), 60, true, true); }
      const want = settings().vrVignette !== false && step < 2 ? Math.max(vignetteFor(step / dt), spin < 6 ? Math.min(1, spin / 2.5) : 0) : 0;
      closeIn += (want - closeIn) * Math.min(1, dt * (want > closeIn ? 8 : 3));
      shade.visible = closeIn > 0.01; shade.material.uniforms.k.value = closeIn;
      hands.position.copy(rig.position); hands.rotation.copy(rig.rotation);
    },
    pads(real) {
      if (!xr.isPresenting) return real;
      // A card opening or closing changes what the buttons mean. Until every button is let go, none counts: or the
      // A that pressed "Start" is an Interact the moment the card goes, and the X that opened the shop moves its focus.
      let lifted = true;
      if (cardUp !== cardMode) { for (const s of session?.inputSources ?? []) for (const b of s.gamepad?.buttons ?? []) if (b.pressed) lifted = false; if (lifted) cardMode = cardUp; }
      const p = xrPad(session?.inputSources, lefty(), cardMode);
      if (p && !lifted) for (const b of p.buttons) { b.pressed = false; b.value = 0; }
      return p ? [p] : real;
    },
    // The ray the hand tool works along: { pos, dir } while my right hand is tracked in play, else null (use the gaze).
    // A view with a scene and a camera of its own (views.stage in main.js): three.js hangs the headset off the camera's
    // parent, and that camera has none, so my head was at the middle of its floor. This eye stands where the view's
    // camera is and looks its way, level; the view's own camera is left alone for the view to move.
    stageCam(cam) {
      if (!xr.isPresenting || !cam) return null;
      e.setFromQuaternion(cam.quaternion, 'YXZ');
      stageRig.position.copy(cam.position).y += eyeFix; stageRig.rotation.set(0, e.y, 0); stageRig.updateMatrixWorld(true);
      stageEye.near = cam.near; stageEye.far = cam.far;
      return stageEye;
    },
    aim() { return aimed ? { pos: aimPos, dir: aimDir } : null; },
    // The spot on the ground my tool hand points at, within `reach` of my feet (a pick-up takes the ball nearest it).
    point(reach) { return aimed ? groundPoint(aimPos, aimDir, me, reach) : null; },
    // A pulse in the tool hand (both: in each hand). force skips the gap that keeps a held spray from stacking pulses.
    buzz(strength = 0.3, ms = 40, force = false, both = false) {
      const t = now(); if (!session) return false;
      let any = false;
      for (const s of session.inputSources) if (both || s.handedness === main()) { const a = s.gamepad?.hapticActuators?.[0]; if (a?.pulse) { any = true; if (force || t - buzzAt >= 60) a.pulse(strength, ms)?.catch?.(() => {}); } }
      if (force || t - buzzAt >= 60) buzzAt = t;
      return any;   // false: no VR controller took it
    },
  };
  return api;
}
