// The finale cinematic (owner wave 4, design/fb4-finale.md): after the note from inside Ball No. 1, a letterboxed camera
// sequence over the scene as it stands, then the $∞ flash and the end card. The shots and the timing are pure in
// finalerules.js; this plays them.
//   const fin = createFinale({ camera, music });
//   const r = await fin.play(shots, { onShot });   // { skipped }: any button (after FINALE.GRACE s) skips on this client
//   fin.tick(dt);                                  // per frame, after the game camera: drives the camera while playing
// The DOM is touched only at a cut (the caption, the dip to black), never per frame.
import * as THREE from 'three';
import { FINALE, shotAt, shotPose, finaleSecs, skipPressed } from './finalerules.js';

const CSS = `
#finale { position: fixed; inset: 0; z-index: 38; pointer-events: none; }
#finale .bar { position: absolute; left: 0; right: 0; height: ${FINALE.BAR * 100}vh; background: #000; transition: transform 0.6s ease; }
#finale .bar.top { top: 0; transform: translateY(-100%); }
#finale .bar.bot { bottom: 0; transform: translateY(100%); display: grid; place-content: center; }
#finale.on .bar { transform: none; }
#finale .cap { color: #fff3d6; font-weight: 800; letter-spacing: 0.06em; text-align: center; font-size: clamp(16px, 4.2vmin, 54px);
  text-shadow: 0 0.06em 0.25em #000; transition: opacity 0.25s; }
#finale .skip { position: absolute; right: 2vw; bottom: 0.6vh; font-size: clamp(10px, 1.6vmin, 20px); color: #b9ad94; letter-spacing: 0.1em; }
#finale .dip { position: absolute; inset: 0; background: #000; opacity: 0; transition: opacity ${FINALE.CUT / 2}s; }
#finale .dip.on { opacity: 1; }
body.finale-on #hud, body.finale-on #crewline, body.finale-on #ending-huddle, body.finale-on #toast { visibility: hidden; }
`;

export function createFinale({ camera, music = null, skipLabel = () => 'Any button: skip' }) {
  let el = null, capEl = null, dipEl = null, skipEl = null;
  function mount() {
    if (el || typeof document === 'undefined') return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'finale'; el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<div class="bar top"></div><div class="bar bot"><div class="cap"></div></div><div class="skip"></div><div class="dip"></div>';
    document.body.appendChild(el);
    capEl = el.querySelector('.cap'); dipEl = el.querySelector('.dip'); skipEl = el.querySelector('.skip');
  }

  let run = null;   // { shots, t, i, resolve, stopMusic, held0 }
  const pose = { pos: [0, 0, 0], look: [0, 0, 0] }, m4 = new THREE.Matrix4(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  // The buttons down now: keys (a keydown/keyup set), every pad's buttons, the mouse.
  const keys = new Set();
  const onKey = e => { if (e.type === 'keydown') keys.add('k:' + e.code); else keys.delete('k:' + e.code); };
  const onMouse = e => { if (e.type === 'mousedown') keys.add('m'); else keys.delete('m'); };
  function pressedNow(out) {
    out.clear();
    for (const k of keys) out.add(k);
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads ?? []) if (p) p.buttons.forEach((b, i) => { if (b?.pressed) out.add('p' + p.index + ':' + i); });
    return out;
  }
  const now = new Set();

  function play(shots, { onShot = null } = {}) {
    mount(); stop();
    return new Promise(resolve => {
      run = { shots, t: 0, i: -1, resolve, onShot, held0: new Set(pressedNow(now)), stopMusic: music?.(finaleSecs(shots)) ?? null };
      addEventListener('keydown', onKey); addEventListener('keyup', onKey); addEventListener('mousedown', onMouse); addEventListener('mouseup', onMouse);
      el.classList.add('on'); document.body.classList.add('finale-on');
      skipEl.textContent = skipLabel();
    });
  }
  function stop(skipped = false) {
    if (!run) return;
    const r = run; run = null;
    r.stopMusic?.();
    removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); removeEventListener('mousedown', onMouse); removeEventListener('mouseup', onMouse);
    keys.clear();
    if (el) { el.classList.remove('on'); dipEl.classList.remove('on'); capEl.textContent = ''; skipEl.textContent = ''; }
    document.body.classList.remove('finale-on');
    r.resolve({ skipped });
  }

  function tick(dt) {
    const r = run;
    if (!r) return false;
    r.t += Math.min(dt, 0.1);
    pressedNow(now);
    for (const b of [...r.held0]) if (!now.has(b)) r.held0.delete(b);   // a button held from before counts once let go
    if (skipPressed(r.t, now, r.held0)) { stop(true); return false; }
    const at = shotAt(r.shots, r.t);
    if (!at) { stop(false); return false; }
    if (at.i !== r.i) {   // a cut: the caption, a dip to black on either side
      r.i = at.i; capEl.style.opacity = '0';
      dipEl.classList.add('on');
      setTimeout(() => { if (run !== r) return; dipEl.classList.remove('on'); capEl.textContent = at.shot.cap; capEl.style.opacity = '1'; }, FINALE.CUT * 500);
      r.onShot?.(at.shot, at.i);
    }
    shotPose(at.shot, at.k, pose);
    camera.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    v.set(pose.look[0], pose.look[1], pose.look[2]);
    m4.lookAt(camera.position, v, up); camera.quaternion.setFromRotationMatrix(m4);
    return true;
  }
  return { play, stop: () => stop(true), tick, get playing() { return !!run; }, get t() { return run?.t ?? 0; } };
}
