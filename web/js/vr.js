// Range Rat in a headset: the ?vr spike. Look and walk around the range; the HUD and menus stay on the flat page.
//
// The game places `camera` in world space every frame. In a headset the camera sits on a rig instead: the game moves
// the rig (where I stand, which way my body faces) and the headset moves the camera on it.
//   begin(): start of a frame. The rig goes back to identity, so the game's camera code runs as it does on a screen.
//            The head's yaw and pitch become me.yaw / me.pitch, so walking and aiming follow where I look.
//   place(): just before the render. The rig takes the pose the game gave the camera (position and yaw only: a
//            forced pitch or roll in a headset is what makes people sick) and three.js puts the head on top of it.
// The reference space is 'local' (its origin is the head when the session starts), so a seated and a standing player
// both see from the game's eye height.
import * as THREE from 'three';
import { VR, wrap, snapTurn, xrPad } from './vrrules.js';

const OFF = { on: false, presenting: false, begin() {}, place() {}, pads: p => p };

export function createVR({ renderer, camera, scene, me, search = '', nav = globalThis.navigator, doc = globalThis.document, onEnd = () => {} }) {
  if (!new URLSearchParams(search).has('vr')) return OFF;
  const xr = renderer.xr, rig = new THREE.Group(), e = new THREE.Euler(), q = new THREE.Quaternion();
  let base = 0, lastYaw = 0, pending = 0, session = null, flatFov = camera.fov, headYaw = 0, headPitch = 0;
  rig.name = 'vr-rig'; scene.add(rig); rig.add(camera);
  xr.enabled = true; xr.setReferenceSpaceType('local');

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
  xr.addEventListener('sessionstart', () => { base = lastYaw = me.yaw; pending = 0; headYaw = headPitch = 0; flatFov = camera.fov; btn.textContent = 'Exit VR'; });
  // three.js writes the headset's field of view into the camera while a session runs: put the flat one back.
  xr.addEventListener('sessionend', () => { session = null; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.fov = flatFov; camera.zoom = 1; idle(true); onEnd(); });

  return {
    on: true, rig,
    get presenting() { return xr.isPresenting; },
    begin() {
      rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
      if (!xr.isPresenting) return;
      const s = snapTurn(pending, wrap(me.yaw - lastYaw));
      pending = s.pending; base += s.turn;
      // The head, straight from the headset. With tracking lost there is no pose: keep the last one.
      const o = xr.getFrame()?.getViewerPose(xr.getReferenceSpace())?.transform.orientation;
      if (o) { e.setFromQuaternion(q.set(o.x, o.y, o.z, o.w), 'YXZ'); headYaw = e.y; headPitch = e.x; }
      me.yaw = lastYaw = base + headYaw; me.pitch = headPitch;
    },
    place() {
      if (!xr.isPresenting) return;
      e.setFromQuaternion(camera.quaternion, 'YXZ');
      // First person, the game's camera yaw is mine (the head's is already in it): the rig faces my body. Any other
      // camera (the cart's chase view, a flyover, the end-of-day overhead) is the game's: the rig faces its way.
      const mine = Math.abs(wrap(e.y - me.yaw)) < VR.MINE;
      rig.position.copy(camera.position); rig.rotation.set(0, mine ? base : e.y, 0);
    },
    pads(real) { const p = xr.isPresenting ? xrPad(session?.inputSources) : null; return p ? [p] : real; },
  };
}
