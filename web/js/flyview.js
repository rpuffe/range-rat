// fb4 story: the arrival flyover's client side (the rules and the camera keys: flyover.js). round2.js owns it: it
// hears the story card's 'rr-story' events, moves the main camera after main.js placed it (as the Deck Cam does, so
// the next frame puts it back), and shows two letterbox bars and an edge label (never centre text). When the
// briefing's beat ends here (watched or skipped) it tells the server once (onDone), which lets the shift clock run.
// Nothing touches the pointer lock or full screen. Idle, tick() is one null check.
import * as THREE from 'three';
import { FLY, FLY_LABEL, flyKeys, flyVenueOf, newFly, flyStep, flyStory, flyPose } from './flyover.js';

// camera: the main camera. ok(): may this Rat's camera fly now (flyover.js flyOk). onDone(venue): the beat ended here.
// pad(): is the pad the device in use (the label's wording).
export function createFlyview({ camera, ok = () => true, onDone = null, pad = () => false, now = () => performance.now() / 1000 } = {}) {
  let st = null, el = null;
  const pose = { p: [0, 0, 0], l: [0, 0, 0] };
  const P = new THREE.Vector3(), L = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  function dom() {
    if (el || typeof document === 'undefined') return el;
    const s = document.createElement('style');
    s.textContent = `#flyover { position: fixed; inset: 0; pointer-events: none; z-index: 55; opacity: 0; transition: opacity 0.6s ease; }
#flyover.on { opacity: 1; }
#flyover i { position: absolute; left: 0; right: 0; height: ${FLY.BARS * 100}%; background: #000; }
#flyover i.top { top: 0; } #flyover i.bot { bottom: 0; }
#flyover span { position: absolute; left: max(16px, 2vw); bottom: calc(${FLY.BARS * 100}% + 0.6em); color: #fbf6e8;
  font: 700 clamp(0.8em, 2vh, 1.1em) "Courier New", ui-monospace, monospace; letter-spacing: 0.08em; text-shadow: 0 1px 3px #000; }`;
    document.head.append(s);
    el = document.createElement('div'); el.id = 'flyover'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<i class="top"></i><i class="bot"></i><span></span>';
    document.body.append(el);
    return el;
  }
  const show = on => { const e = dom(); if (!e) return; if (on) e.querySelector('span').textContent = pad() ? FLY_LABEL.pad : FLY_LABEL.kb; e.classList.toggle('on', on); };
  return {
    // A story card shown or a beat ended (storycard.js 'rr-story' detail).
    story(d) {
      const v = flyVenueOf(d?.id);
      if (v == null) return;
      const t = now();
      if (d.phase === 'card' && !st && ok()) { st = newFly(v, t); show(true); }
      flyStory(st, d, t);
      if (d.phase === 'end') { if (st) show(false); onDone?.(v); }
    },
    // Once a frame, after the camera is placed.
    tick(dt) {
      if (!st) return;
      const { w, done } = flyStep(st, now(), dt);
      if (done) { st = null; show(false); return; }
      flyPose(flyKeys(st.venue), st.u, pose);
      P.fromArray(pose.p); L.fromArray(pose.l);
      M.lookAt(P, L, camera.up); Q.setFromRotationMatrix(M);
      camera.position.lerp(P, w);
      camera.quaternion.slerp(Q, w);
    },
    get on() { return !!st; },                          // the camera is (still) flying, the blend out included
    get flying() { return !!st && st.endAt == null; },  // the briefing is still up: its inputs go to the card
  };
}
