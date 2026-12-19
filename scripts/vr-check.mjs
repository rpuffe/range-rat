// The ?vr spike on the real game, with a fake headset (no hardware needed).
//   node scripts/vr-check.mjs [--preset muni3] [--shots <dir>] [--headful] [--quest] [--lefty]
// --lefty saves the left hand as the tool hand first: the tool, the laser and the sticks all swap.
// --quest sends a Quest browser's user agent, so Graphics Auto builds the console tier as it does on the headset.
// From a worktree under .claude/, run it through a symlink (see APP.md, Range Rat²).
//
// FAKE_XR stands in for the browser's WebXR device: two eyes side by side on the page's own canvas, a head the script
// turns, and two controllers with sticks. It answers only what three.js asks of a session, so a pass here says the
// game's side is wired right (the rig, head-relative walking, snap turn, the way back out). It says nothing about a
// real headset's frame rate or comfort.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, clearCards, sleep } from './cdpkit.mjs';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };

const FAKE_XR = `(() => {
  const W = 1920, H = 1080, EYE = 0.032;
  const S = window.__xr = { lost: false, head: { yaw: 0, pitch: 0, x: 0, y: 0, z: 0 }, left: { x: 0, y: 0 }, right: { x: 0, y: 0 }, frames: 0, session: null,
    hands: { left: { x: -0.2, y: -0.3, z: -0.35, yaw: 0, pitch: 0, trigger: false }, right: { x: 0.2, y: -0.3, z: -0.35, yaw: 0, pitch: 0, trigger: false } } };
  const mat = ({ yaw, pitch, x, y, z }) => { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return new Float32Array([cy, 0, -sy, 0,  sy * sp, cp, cy * sp, 0,  sy * cp, -sp, cy * cp, 0,  x, y, z, 1]); };
  const pose = dx => { const { yaw, pitch, x, y, z } = S.head, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // R = Ry(yaw) * Rx(pitch), column-major, then the eye's sideways offset along the head's own right
    return new Float32Array([cy, 0, -sy, 0,  sy * sp, cp, cy * sp, 0,  sy * cp, -sp, cy * cp, 0,  x + cy * dx, y, z - sy * dx, 1]); };
  const quat = () => { const a = S.head.yaw / 2, p = S.head.pitch / 2; return { x: Math.cos(a) * Math.sin(p), y: Math.sin(a) * Math.cos(p), z: -Math.sin(a) * Math.sin(p), w: Math.cos(a) * Math.cos(p) }; };
  const proj = (() => { const f = 1 / Math.tan(50 * Math.PI / 180), a = (W / 2) / H, n = 0.05, far = 3000;
    return new Float32Array([f / a, 0, 0, 0,  0, f, 0, 0,  0, 0, (far + n) / (n - far), -1,  0, 0, 2 * far * n / (n - far), 0]); })();
  const hand = (handedness, stick) => ({ handedness, targetRayMode: 'tracked-pointer', profiles: [], targetRaySpace: { hand: handedness }, gripSpace: {},
    get gamepad() { const t = S.hands[handedness].trigger; return { mapping: 'xr-standard', axes: [0, 0, stick.x, stick.y], buttons: Array.from({ length: 6 }, (_, i) => { const on = (i === 0 && t) || (i === 3 && S.hands[handedness].stick); return { pressed: on, touched: false, value: on ? 1 : 0 }; }) }; } });
  class Layer { constructor() { this.framebuffer = null; this.framebufferWidth = W; this.framebufferHeight = H; }
    getViewport(v) { return { x: v.eye === 'left' ? 0 : W / 2, y: 0, width: W / 2, height: H }; } }
  class Session extends EventTarget {
    constructor() { super(); this.renderState = { baseLayer: null }; this.inputSources = [hand('left', S.left), hand('right', S.right)];
      this.enabledFeatures = []; this.environmentBlendMode = 'opaque'; this.visibilityState = 'visible'; this.live = true; }
    updateRenderState(s) { Object.assign(this.renderState, s); }
    async requestReferenceSpace(type) { return { type }; }
    requestAnimationFrame(cb) { return requestAnimationFrame(t => { if (!this.live) return; S.frames++;
      if (!this.said) { this.said = true; const ev = new Event('inputsourceschange'); ev.added = this.inputSources; ev.removed = []; this.dispatchEvent(ev); }
      cb(t, { session: this, getViewerPose: () => S.lost ? null : ({ transform: { matrix: pose(0), orientation: quat(), position: S.head }, views: [-EYE, EYE].map((dx, i) => ({ eye: i ? 'right' : 'left', projectionMatrix: proj, transform: { matrix: pose(dx) } })) }), getPose: space => space.hand ? { transform: { matrix: mat(S.hands[space.hand]) } } : null }); }); }
    cancelAnimationFrame(id) { cancelAnimationFrame(id); }
    async end() { this.live = false; S.session = null; this.dispatchEvent(new Event('end')); }
  }
  window.XRWebGLLayer = Layer; window.XRWebGLBinding = undefined;
  WebGL2RenderingContext.prototype.makeXRCompatible = async function () {};
  Object.defineProperty(navigator, 'xr', { configurable: true, value: {
    isSessionSupported: async mode => mode === 'immersive-vr',
    requestSession: async () => (S.session = new Session()),
    addEventListener() {}, removeEventListener() {} } });
})();`;

const QUEST_UA = 'Mozilla/5.0 (X11; Linux x86_64; Quest 3) AppleWebKit/537.36 (KHTML, like Gecko) OculusBrowser/36.0.0 Chrome/130.0.0.0 VR Safari/537.36';
const LEFTY = args.includes('--lefty'), MAIN = LEFTY ? 'left' : 'right', OFFH = LEFTY ? 'right' : 'left';
const SAVE_LEFTY = `try { localStorage.setItem('rangerat.settings.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('rangerat.settings.v1') || '{}'), vrHand: 'left' })); } catch {}`;
const fails = [];
const check = (ok, what, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got === undefined ? '' : `  (${typeof got === 'string' ? got : JSON.stringify(got)})`}`); if (!ok) fails.push(what); };
const deg = r => +(r * 180 / Math.PI).toFixed(1);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

const server = await startServer(), browser = await startBrowser({ headful: args.includes('--headful') });
let b = null;
try {
  b = await openPage(browser.port, server.base, { preset: opt('--preset', 'muni3'), xbox: false, ua: args.includes('--quest') ? QUEST_UA : null, query: '&vr', inject: LEFTY ? [FAKE_XR, SAVE_LEFTY] : [FAKE_XR] });
  const shots = opt('--shots');
  const shot = async name => { if (!shots) return; mkdirSync(shots, { recursive: true });
    const { data } = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); writeFileSync(join(shots, name + '.jpg'), Buffer.from(data, 'base64')); };
  // Where the head is and which way it looks, in the world, as the last frame drew it.
  const VIEW = `(() => { const c = rr.renderer.xr.getCamera(), m = c.matrixWorld.elements, me = rr.me; return { x: m[12], y: m[13], z: m[14], yaw: Math.atan2(m[8], m[10]), meX: me.x, meZ: me.z, meYaw: me.yaw, mePitch: me.pitch, frames: __xr.frames, presenting: rr.renderer.xr.isPresenting }; })()`;

  await clearCards(b);
  check(await b.waitFor(`document.getElementById('vr-enter')?.textContent === 'Enter VR'`, 10), 'the Enter VR button is offered');
  const flat = await b.ev(`({ yaw: rr.me.yaw, fov: rr.camera.fov, w: rr.renderer.domElement.width, h: rr.renderer.domElement.height })`);
  await b.ev(`document.getElementById('vr-enter').click()`);
  check(await b.waitFor(`rr.renderer.xr.isPresenting && __xr.frames > 10`, 10), 'the session starts and frames arrive');
  await sleep(500);
  let v = await b.ev(VIEW);
  check(Math.abs(wrap(v.yaw - flat.yaw)) < 0.05, 'entering keeps the way I faced', { before: deg(flat.yaw), after: deg(v.yaw) });
  check(Math.hypot(v.x - v.meX, v.z - v.meZ) < 0.05 && v.y > 1 && v.y < 2.2, 'the head is at my spot, at eye height', { y: +v.y.toFixed(2) });
  await shot('1-enter');

  // The lobby card floats ahead of me as a picture of the real card.
  check(await b.waitFor(`rr.vr.card.mesh.visible && rr.vr.card.paints > 0`, 10), 'the lobby card floats in front of me');
  const ink = await b.ev(`(() => { const c = rr.vr.card.canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let solid = 0; const seen = new Set();
    for (let i = 0; i < d.length; i += 4 * 97) { if (d[i + 3] > 200) solid++; seen.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); } return { w: c.width, h: c.height, solid, colours: seen.size }; })()`);
  check(ink.solid > 200 && ink.colours > 8, 'the picture has the card on it, not a blank', ink);
  if (shots) writeFileSync(join(shots, 'card.png'), Buffer.from((await b.ev(`rr.vr.card.canvas.toDataURL('image/png')`)).split(',')[1], 'base64'));
  // Point my right hand at the card's main button: it takes the focus. Pull the trigger: the shift starts.
  const POINT = sel => `(() => { const el = document.querySelector(${JSON.stringify(sel)}), q = el.getBoundingClientRect(), r = rr.vr.card.rect, m = rr.vr.card.mesh, h = __xr.hands.${MAIN};
    const p = m.localToWorld(m.position.clone().set((q.left + q.width / 2 - r.left) / r.width - 0.5, 0.5 - (q.top + q.height / 2 - r.top) / r.height, 0));
    rr.vr.hands.worldToLocal(p); const dx = p.x - h.x, dy = p.y - h.y, dz = p.z - h.z; h.yaw = Math.atan2(-dx, -dz); h.pitch = Math.atan2(dy, Math.hypot(dx, dz)); return el.textContent.trim(); })()`;
  const label = await b.ev(POINT('#lobby [data-primary]')); await sleep(400);
  check(await b.ev(`document.activeElement === document.querySelector('#lobby [data-primary]')`), 'the laser focuses the button it points at', label);
  await shot('1b-lobby-laser');
  await b.ev(`(__xr.hands.${MAIN}.trigger = true)`); await sleep(200); await b.ev(`(__xr.hands.${MAIN}.trigger = false)`);
  check(await b.waitFor("rr.crew.phase === 'shift'", 15), 'the trigger presses it: the shift starts');
  await b.ev(`(__xr.hands.${MAIN}.yaw = 0, __xr.hands.${MAIN}.pitch = 0)`);
  await clearCards(b); await sleep(600);
  v = await b.ev(VIEW);

  // In play the card is gone, the gear is in my right hand and the HUD is on its panels.
  const play = await b.ev(`(() => { const a = rr.vr.aim(), g = rr.vr.holder; let top = g; while (top.parent) top = top.parent;
    return { card: rr.vr.card.mesh.visible, gear: g.children.length, inScene: top.isScene, parent: g.parent?.userData.hand, board: rr.vr.board.mesh.visible, watch: rr.vr.watch.mesh.parent?.userData.hand, aim: a && { y: +a.pos.y.toFixed(2), dz: +a.dir.z.toFixed(2), dx: +a.dir.x.toFixed(2) } }; })()`);
  check(!play.card && play.gear === 1 && play.inScene && play.parent === MAIN, `the tool is in my ${MAIN} hand`, play);
  check(play.board && play.watch === OFFH, `the prompts are on the board and the watch is on my ${OFFH} hand`);
  check(play.aim && play.aim.y > 1 && play.aim.y < 1.6, 'the tool aims along my hand', play.aim);
  await b.ev(`(__xr.hands.${MAIN}.yaw = -Math.PI / 2)`); await sleep(300);
  const aim2 = await b.ev(`(() => { const a = rr.vr.aim(), f = { x: -Math.sin(rr.me.yaw), z: -Math.cos(rr.me.yaw) }; return a.dir.x * -f.z + a.dir.z * f.x; })()`);
  check(Math.abs(Math.abs(aim2) - 1) < 0.05, 'turning my wrist turns the aim, not my view', +aim2.toFixed(2));
  await b.ev(`(__xr.hands.${MAIN}.yaw = 0)`);

  // Turn the head 90 degrees left and look down a little: the view and the game's own yaw and pitch follow.
  await b.ev(`(__xr.head.yaw = Math.PI / 2, __xr.head.pitch = -0.3)`); await sleep(400);
  const t = await b.ev(VIEW);
  check(Math.abs(wrap(t.yaw - v.yaw - Math.PI / 2)) < 0.05, 'turning the head turns the view', deg(wrap(t.yaw - v.yaw)));
  check(Math.abs(wrap(t.meYaw - t.yaw)) < 0.05 && Math.abs(t.mePitch + 0.3) < 0.05, 'the game aims where the head looks', { yaw: deg(t.meYaw), pitch: deg(t.mePitch) });
  await shot('2-head-left');

  // Push the left stick forward: I walk the way the head looks.
  await b.ev(`(__xr.${OFFH}.y = -1)`); await sleep(1500); await b.ev(`(__xr.${OFFH}.y = 0)`); await sleep(300);
  const w = await b.ev(VIEW), dx = w.meX - t.meX, dz = w.meZ - t.meZ, d = Math.hypot(dx, dz);
  const along = d ? (dx * -Math.sin(t.meYaw) + dz * -Math.cos(t.meYaw)) / d : 0;
  check(d > 1 && along > 0.9, 'the off-hand stick walks where I look', { metres: +d.toFixed(2), along: +along.toFixed(2) });
  check(Math.hypot(w.x - w.meX, w.z - w.meZ) < 0.05, 'the head moved with me');
  // Sprinting closes the edges of the view in, and standing still opens them again.
  await b.ev(`(__xr.head.yaw = -Math.PI / 2)`); await sleep(200);   // back the way I came: open ground
  await b.ev(`(__xr.${OFFH}.y = -1)`); await sleep(300); await b.ev(`(__xr.hands.${OFFH}.stick = true)`); await sleep(900);
  const run = await b.ev(`rr.vr.shade.material.uniforms.k.value`);
  await b.ev(`(__xr.${OFFH}.y = 0, __xr.hands.${OFFH}.stick = false)`); await sleep(1800);
  const still = await b.ev(`rr.vr.shade.material.uniforms.k.value`);
  await b.ev(`(__xr.head.yaw = Math.PI / 2)`); await sleep(300);
  check(run > 0.15 && still < 0.03, 'the vignette closes in at a sprint and opens when I stop', { run: +run.toFixed(2), still: +still.toFixed(2) });
  await shot('3-walked');

  // Hold the right stick: the view turns right in 30 degree snaps, never in between.
  const seen = new Set();
  await b.ev(`(__xr.${MAIN}.x = 1)`);
  for (let i = 0; i < 12; i++) { await sleep(80); seen.add(Math.round(deg(wrap((await b.ev(VIEW)).yaw - w.yaw)))); }
  await b.ev(`(__xr.${MAIN}.x = 0)`); await sleep(300);
  const steps = [...seen].map(a => ((-a % 360) + 360) % 360);
  check(seen.size > 1 && steps.every(a => a % 30 === 0), 'the tool-hand stick turns in 30 degree snaps', steps);

  // Tracking drops out for a moment (the headset comes off): my heading holds.
  const h0 = await b.ev(VIEW); await b.ev(`(__xr.lost = true)`); await sleep(400);
  const h1 = await b.ev(VIEW); await b.ev(`(__xr.lost = false)`); await sleep(200);
  check(Math.abs(wrap(h1.meYaw - h0.meYaw)) < 0.01, 'lost tracking keeps my heading', deg(wrap(h1.meYaw - h0.meYaw)));

  // Out again: the flat game is back at its own size, with no rig left behind.
  await b.ev(`document.getElementById('vr-enter').click()`);
  check(await b.waitFor(`!rr.renderer.xr.isPresenting`, 5), 'Exit VR ends the session');
  await sleep(500);
  const out = await b.ev(`({ fov: rr.camera.fov, w: rr.renderer.domElement.width, h: rr.renderer.domElement.height, rig: rr.vr.rig.position.length() + Math.abs(rr.vr.rig.rotation.y), camX: rr.camera.position.x - rr.me.x })`);
  check(out.w === flat.w && out.h === flat.h && Math.abs(out.fov - flat.fov) < 0.01 && out.rig === 0 && Math.abs(out.camX) < 0.01, 'the flat view is restored', out);
  await shot('4-flat-again');

  const errs = [...b.ev0, ...(await b.ev(`__sw.errors`))];
  check(errs.length === 0, 'no page errors', errs.slice(0, 5));
} finally { await b?.close().catch(() => {}); await browser.kill(); server.kill(); }
console.log(fails.length ? `\n${fails.length} failed` : '\nall passed');
process.exit(fails.length ? 1 : 0);
