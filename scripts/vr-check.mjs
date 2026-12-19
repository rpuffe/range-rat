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
  const mat = ({ yaw, pitch, roll = 0, x, y, z }) => { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const a = [cy, 0, -sy], u = [sy * sp, cp, cy * sp];   // Ry(yaw) Rx(pitch) Rz(roll): a roll turns the wrist about the way it points
    return new Float32Array([cr * a[0] + sr * u[0], cr * a[1] + sr * u[1], cr * a[2] + sr * u[2], 0,  cr * u[0] - sr * a[0], cr * u[1] - sr * a[1], cr * u[2] - sr * a[2], 0,  sy * cp, -sp, cy * cp, 0,  x, y, z, 1]); };
  const pose = dx => { const { yaw, pitch, x, y, z } = S.head, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // R = Ry(yaw) * Rx(pitch), column-major, then the eye's sideways offset along the head's own right
    return new Float32Array([cy, 0, -sy, 0,  sy * sp, cp, cy * sp, 0,  sy * cp, -sp, cy * cp, 0,  x + cy * dx, y, z - sy * dx, 1]); };
  const quat = () => { const a = S.head.yaw / 2, p = S.head.pitch / 2; return { x: Math.cos(a) * Math.sin(p), y: Math.sin(a) * Math.cos(p), z: -Math.sin(a) * Math.sin(p), w: Math.cos(a) * Math.cos(p) }; };
  const proj = (() => { const f = 1 / Math.tan(50 * Math.PI / 180), a = (W / 2) / H, n = 0.05, far = 3000;
    return new Float32Array([f / a, 0, 0, 0,  0, f, 0, 0,  0, 0, (far + n) / (n - far), -1,  0, 0, 2 * far * n / (n - far), 0]); })();
  const hand = (handedness, stick) => ({ handedness, targetRayMode: 'tracked-pointer', profiles: [], targetRaySpace: { hand: handedness }, gripSpace: {},
    get gamepad() { const t = S.hands[handedness].trigger; return { mapping: 'xr-standard', axes: [0, 0, stick.x, stick.y], buttons: Array.from({ length: 6 }, (_, i) => { const on = (i === 0 && t) || (i === 3 && S.hands[handedness].stick) || S.hands[handedness].btn === i; return { pressed: on, touched: false, value: on ? 1 : 0 }; }) }; } });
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
  b = await openPage(browser.port, server.base, { preset: opt('--preset', 'muni3'), xbox: false, ua: args.includes('--quest') ? QUEST_UA : null, query: args.includes('--quest') ? '' : '&vr',   /* a headset's own browser needs no switch */ inject: LEFTY ? [FAKE_XR, SAVE_LEFTY] : [FAKE_XR] });
  const shots = opt('--shots');
  const shot = async name => { if (!shots) return; mkdirSync(shots, { recursive: true });
    const { data } = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); writeFileSync(join(shots, name + '.jpg'), Buffer.from(data, 'base64')); };
  // Where the head is and which way it looks, in the world, as the last frame drew it.
  const __side = h => h === 'left' ? -1 : 1;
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
    return { card: rr.vr.card.mesh.visible, gear: g.children.length, inScene: top.isScene, parent: g.parent?.userData.hand, board: rr.vr.board.mesh.visible, watch: rr.vr.watch.mesh.parent?.parent?.userData.hand, aim: a && { y: +a.pos.y.toFixed(2), dz: +a.dir.z.toFixed(2), dx: +a.dir.x.toFixed(2) } }; })()`);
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
  if (shots) { const was = await b.ev(`JSON.stringify([__xr.hands.${OFFH}, __xr.head.pitch])`); await b.ev(`(Object.assign(__xr.hands.${OFFH}, { x: 0, y: 0, z: -0.5 }), __xr.head.pitch = -0.5, true)`); await sleep(500); await shot('3b-watch'); await b.ev(`(Object.assign(__xr.hands.${OFFH}, ${was}[0]), __xr.head.pitch = ${was}[1], true)`); await sleep(200); }

  // Hold the right stick: the view turns right in 30 degree snaps, never in between.
  const seen = new Set();
  await b.ev(`(__xr.${MAIN}.x = 1)`);
  for (let i = 0; i < 12; i++) { await sleep(80); seen.add(Math.round(deg(wrap((await b.ev(VIEW)).yaw - w.yaw)))); }
  await b.ev(`(__xr.${MAIN}.x = 0)`); await sleep(300);
  const steps = [...seen].map(a => ((-a % 360) + 360) % 360);
  check(seen.size > 1 && steps.every(a => a % 30 === 0), 'the tool-hand stick turns in 30 degree snaps', steps);

  // A mini-game's own canvas becomes a screen ahead of me, and goes when the game closes.
  await b.ev(`(() => { const o = document.createElement('div'); o.className = 'kitchen-overlay'; o.id = 'vr-test-game'; o.style.cssText = 'position:fixed;inset:0;display:flex';
    const c = document.createElement('canvas'); c.width = 640; c.height = 400; c.getContext('2d').fillRect(0, 0, 640, 400); o.appendChild(c); document.body.appendChild(o); })()`); await sleep(300);
  const game = await b.ev(`({ screen: rr.vr.screen.visible, ratio: rr.vr.screen.scale.y / rr.vr.screen.scale.x, board: rr.vr.board.mesh.visible, aim: !!rr.vr.aim() })`);
  await b.ev(`(document.getElementById('vr-test-game').style.display = 'none')`); await sleep(300);
  const gone = await b.ev(`({ screen: rr.vr.screen.visible, board: rr.vr.board.mesh.visible })`);
  await b.ev(`document.getElementById('vr-test-game').remove()`);
  check(game.screen && Math.abs(game.ratio - 0.625) < 0.01 && !game.board && !game.aim && !gone.screen && gone.board, "a mini-game's canvas is a screen ahead of me, and goes when it closes", { game, gone });

  // At a bay the club is in my hand. Hold the trigger and swing the arm the way I look: a strike goes to the server.
  await b.ev(`(async () => { const { BAYS } = await import('/js/sim.js'); window.__acts = []; const act = rr.link.act; rr.link.act = m => { __acts.push(m); return act.call(rr.link, m); };
    rr.me.x = BAYS[0].x; rr.me.z = BAYS[0].z; __xr.head.yaw = 0; __xr.head.pitch = -0.6; })()`); await sleep(500);
  const atBay = await b.ev(`({ club: rr.vr.club.visible, parent: rr.vr.club.parent?.userData.hand })`);
  check(atBay.club && atBay.parent === MAIN, 'at a bay the club is in my tool hand', atBay);
  // the hand goes forward 0.7 m in 0.2 s (3.5 m/s), along the way I face
  const SWEEP = (secs, dist) => `new Promise(res => { const h = __xr.hands.${MAIN}, f = { x: -Math.sin(rr.me.yaw), z: -Math.cos(rr.me.yaw) }, c = Math.cos(rr.vr.hands.rotation.y), s = Math.sin(rr.vr.hands.rotation.y);
    const lx = f.x * c - f.z * s, lz = f.x * s + f.z * c, x0 = h.x, z0 = h.z, t0 = performance.now();
    const step = () => { const k = Math.min(1, (performance.now() - t0) / ${secs * 1000}); h.x = x0 + lx * ${dist} * k; h.z = z0 + lz * ${dist} * k; if (k < 1) requestAnimationFrame(step); else setTimeout(() => { h.x = x0; h.z = z0; res(); }, 250); }; step(); })`;
  await b.ev(`(__xr.hands.${MAIN}.trigger = true)`); await sleep(150);
  await b.ev(SWEEP(0.2, 0.7)); await b.ev(`(__xr.hands.${MAIN}.trigger = false)`); await sleep(300);
  const swung = await b.ev(`__acts.filter(m => m.t === 'swing')`);
  check(swung.length === 1 && swung[0].power > 0.4 && swung[0].power < 1.16 && swung[0].pitch === 0.3 && Math.abs(swung[0].curve) < 0.3, 'a swing of the arm strikes once, with the power of the hand', swung);
  await b.ev(SWEEP(0.2, 0.7)); await sleep(200);
  check((await b.ev(`__acts.filter(m => m.t === 'swing').length`)) === 1, 'no strike without the trigger held');

  // Away from the bay with the knife out, a slash of the arm is the knife's button.
  await b.ev(`(rr.me.x -= 8, rr.me.z += 6, __xr.head.pitch = 0, rr.vr.slashes = 0, true)`); await sleep(300);
  await b.ev(SWEEP(0.15, 0.6)); await sleep(200);
  const slashes = await b.ev(`rr.vr.slashes`);
  check(slashes === 1, 'a fast move of the hand asks for one slash', slashes);

  // In a cart I sit in the seat: the view rides with the cart and faces the way it drives, not the chase camera.
  const cart = await b.ev(`(() => { const P = rr.cartViews[0]?.pose; if (!P) return null; rr.me.x = P.x + 1; rr.me.z = P.z; return { x: P.x, z: P.z }; })()`);
  if (!cart) console.log('     (this preset has no cart: the seat view is not checked)');
  else {
    let aboard = false;
    for (let i = 0; i < 6 && !aboard; i++) { await b.ev(`(() => { const P = rr.cartViews[0].pose; rr.me.x = P.x - 1.5; rr.me.z = P.z; })()`); await sleep(700); await b.ev(`rr.link.act({ t: 'board' }), true`); aboard = !!await b.waitFor(`rr.crew.carts?.some(k => k.driver === rr.me.id)`, 3); }
    if (!aboard) check(false, 'I could not board the cart to check the seat');
    else {
      await sleep(600);
      const sit = await b.ev(`(() => { const P = rr.cartViews[rr.crew.carts.findIndex(k => k.driver === rr.me.id)].pose, r = rr.vr.rig; return { off: Math.hypot(r.position.x - P.x, r.position.z - P.z), y: r.position.y, dyaw: Math.atan2(Math.sin(r.rotation.y - P.yaw), Math.cos(r.rotation.y - P.yaw)), cartYaw: P.yaw, gaze: rr.me.yaw, headYaw: __xr.head.yaw }; })()`);
      check(Math.abs(wrap(sit.gaze - sit.cartYaw - sit.headYaw)) < 0.05, 'my gaze is the cart heading plus my head', { gaze: deg(sit.gaze), cart: deg(sit.cartYaw), head: deg(sit.headYaw) });
      check(await b.ev(`rr.cartViews[rr.crew.carts.findIndex(k => k.driver === rr.me.id)].driver.visible`) === false, 'my own driver is not drawn in my face');
      check(sit.off < 0.2 && sit.y > 1.4 && sit.y < 2.2 && Math.abs(sit.dyaw) < 0.01, 'driving, I sit in the cart and face the way it drives', sit);
      await shot('5-cart-seat');
      await b.ev(`rr.link.act({ t: 'leave' }), true`);
      const left = await b.waitFor(`!rr.crew.carts?.some(k => k.driver === rr.me.id)`, 6); await sleep(500);
      const out2 = await b.ev(VIEW);
      check(left && Math.hypot(out2.x - out2.meX, out2.z - out2.meZ) < 0.3 && Math.abs(wrap(out2.yaw - out2.meYaw)) < 0.05, 'stepping out puts the view back on my feet, still looking where I look', { x: +(out2.x - out2.meX).toFixed(2), z: +(out2.z - out2.meZ).toFixed(2) });
    }
  }

  // The arrival flyover: the view goes with the game's camera, and comes back to my feet when it lets go.
  const story = (phase) => `(dispatchEvent(new CustomEvent('rr-story', { detail: { id: 'arrive:1', phase: '${phase}', i: 0, n: 1 } })), true)`;
  await b.ev(`(rr.me.x += 6, true)`); await sleep(300);
  const near0 = await b.ev(`rr.camera.near`);
  await b.ev(`(window.__trk = [], window.__trkN = setInterval(() => __trk.push([rr.vr.rig.position.x, rr.vr.rig.position.y, rr.vr.rig.position.z, rr.vr.dark]), 16), true)`);
  await b.ev(story('card')); await sleep(4500);
  const cardGap = await b.ev(`(() => { const m = rr.vr.card.mesh; return m.visible ? Math.hypot(m.position.x - rr.vr.rig.position.x, m.position.z - rr.vr.rig.position.z) : -1; })()`);
  const up1 = await b.ev(`({ near: rr.camera.near, y: rr.vr.rig.position.y, x: rr.vr.rig.position.x, z: rr.vr.rig.position.z, meX: rr.me.x, meZ: rr.me.z })`);
  const stillUp = await b.ev(`rr.vr.still`);
  await b.ev(story('end')); await sleep(4000);
  const lit = await b.ev(`(clearInterval(__trkN), (() => { let n = 0, cuts = 0; for (let i = 1; i < __trk.length; i++) { const a = __trk[i - 1], c = __trk[i], d = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]); if (d > 0.3) { cuts++; if (Math.max(a[3], c[3]) < 0.8) n++; } } return { moves: n, cuts, still: rr.vr.still, dark: rr.vr.dark }; })())`);
  const down = await b.ev(`({ near: rr.camera.near, off: Math.hypot(rr.vr.rig.position.x - rr.me.x, rr.vr.rig.position.z - rr.me.z) })`);
  if (up1.near === near0 && Math.hypot(up1.x - up1.meX, up1.z - up1.meZ) < 0.5) console.log('     (the flyover did not start here: not checked)', JSON.stringify(up1));
  else check((cardGap < 0 || cardGap < 3) && Math.hypot(up1.x - up1.meX, up1.z - up1.meZ) > 1 && down.off < 0.3 && stillUp && lit.moves === 0 && lit.cuts >= 2 && !lit.still && lit.dark < 0.05, 'a flyover is shown as still views with a cut to black between, and comes back to me', { up1, down, cardGap, lit });
  // Sit down (the head drops half a metre and stays): the eyes come back up to the game's eye height.
  const eye0 = (await b.ev(VIEW)).y;
  await b.ev(`(__xr.head.y = -0.5, true)`); await sleep(600); const eyeDip = (await b.ev(VIEW)).y; await sleep(5200);
  const eye1 = (await b.ev(VIEW)).y; await b.ev(`(__xr.head.y = 0, true)`); await sleep(5200); const eye2 = (await b.ev(VIEW)).y;
  check(eye0 - eyeDip > 0.4 && Math.abs(eye1 - eye0) < 0.08 && Math.abs(eye2 - eye0) < 0.08, 'a head that settles lower or higher is brought back to eye height, a quick duck is not', { eye0, eyeDip, eye1, eye2 });

  // The off hand's X opens the shop and its Y the pause card; B closes them. The right hand's A is Interact.
  const tap = async (side, i) => { await b.ev(`(__xr.hands.${side}.btn = ${i}, true)`); await sleep(160); await b.ev(`(__xr.hands.${side}.btn = -1, true)`); await sleep(350); };
  const open = id => b.ev(`!document.getElementById('${id}').classList.contains('hidden')`);
  await tap(OFFH, 4); const shopUp = await open('store');
  if (!shopUp) console.log('     dbg', JSON.stringify(await b.ev(`({ phase: rr.crew.phase, cards: [...document.querySelectorAll('.card:not(.hidden)')].map(e => e.id), story: !!document.querySelector('#story-card.on'), btn: __xr.hands.${OFFH}.btn })`)));
  await tap(MAIN, 5); const shopGone = !await open('store');
  check(shopUp && shopGone, 'the off hand X opens the shop and B closes it', { shopUp, shopGone });
  await tap(OFFH, 5); const pauseUp = await open('pause');
  await tap(MAIN, 5); const pauseGone = !await open('pause');
  check(pauseUp && pauseGone, 'the off hand Y opens the pause card and B closes it', { pauseUp, pauseGone });
  // Both hands show, the walkthrough has moved on by doing things, and the Controls card is the headset's own.
  const gloves = await b.ev(`rr.vr.hands.children.filter(c => c.userData.glove && c.visible && c.userData.glove.visible).length`);
  check(gloves === 2, 'a glove shows on each hand', gloves);
  const stepWas = await b.ev(`rr.vr.coach.step`);
  check(stepWas >= 2, 'the walkthrough ticked off walking and turning', stepWas);
  await tap(OFFH, 5); await b.ev(`(document.getElementById('controls-open').click(), true)`); await sleep(300);
  const ctl = await b.ev(`({ up: !document.getElementById('controls').classList.contains('hidden'), text: document.getElementById('controls').textContent })`);
  check(ctl.up && /Headset controls/.test(ctl.text) && /Trigger/.test(ctl.text) && ctl.text.includes(`${MAIN === 'left' ? 'Left' : 'Right'} hand: doing things`), 'the Controls card shows the two hands', ctl.text.slice(0, 80));
  await shot('7-controls');
  await b.ev(`(document.getElementById('controls-coach').click(), true)`); await sleep(400);
  const again = await b.ev(`({ step: rr.vr.coach.step, cards: [...document.querySelectorAll('.card:not(.hidden)')].map(e => e.id), sign: !!rr.vr.sign.mesh.visible })`);
  check(again.step === 0 && !again.cards.length && again.sign, 'Walk me through it again starts the walkthrough over and goes back to the shift', again);
  await shot('8-coach');
  const eye = await b.ev(`(() => { const c = new rr.camera.constructor(); c.position.set(3, 0.4, -2); c.lookAt(3, 0.2, -9); const e = rr.vr.stageCam(c); e.updateMatrixWorld(true); const m = e.matrixWorld.elements; return { x: m[12], y: m[13], z: m[14] }; })()`);
  check(Math.abs(eye.x - 3) < 0.6 && Math.abs(eye.z + 2) < 0.6 && eye.y > 0.3, "a view with its own camera (the mouse hole) puts my head at that camera", eye);

  // Body touches: the tool hand on the watch opens the shop, and a reach over the shoulder swaps what I hold.
  const put = (side, at) => b.ev(`(window.__was = { ...__xr.hands.${side} }, Object.assign(__xr.hands.${side}, ${JSON.stringify(at)}), true)`);
  const back = side => b.ev(`(Object.assign(__xr.hands.${side}, __was), true)`);
  const wAt = await b.ev(`(() => { const o = __xr.hands.${OFFH}; return { x: o.x, y: o.y + 0.038, z: o.z + 0.12 }; })()`);
  await b.ev(`(rr.vr.taps = 0, rr.vr.holsters = 0, true)`);
  await put(MAIN, wAt); await sleep(400); await back(MAIN); await sleep(300);
  const tapped = await b.ev(`({ taps: rr.vr.taps, shop: !document.getElementById('store').classList.contains('hidden') })`);
  const REACH = { x: __side(MAIN) * 0.15, y: -0.05, z: 0.18 };
  await put(MAIN, REACH); await sleep(400); await back(MAIN); await sleep(300);
  const shut = await b.ev(`rr.vr.holsters`);
  await tap(MAIN, 5);
  check(shut === 0, 'a reach over the shoulder does nothing while a card is up', shut);
  check(tapped.taps === 1 && tapped.shop, 'a tap on the watch opens the shop', tapped);
  const hand0 = await b.ev(`rr.me.hand`);
  await sleep(400); await put(MAIN, REACH); await sleep(400); await back(MAIN); await sleep(400);
  const holst = await b.ev(`({ n: rr.vr.holsters, hand: rr.me.hand })`);
  check(holst.n === 1, 'a reach over the shoulder asks for one swap (the crew here may own one tool)', { ...holst, was: hand0 });

  // Look at a hand and its buttons are named over it. Look away and the tag goes.
  const tagOn = `rr.vr.hands.children.filter(c => c.userData.tag?.mesh.visible).length`;
  const tag0 = await b.ev(tagOn);
  await put(MAIN, { x: 0, y: -0.05, z: -0.4 }); await sleep(300); const tag1 = await b.ev(tagOn); await shot('9-hand-tag'); await back(MAIN); await sleep(300);
  check(tag0 === 0 && tag1 === 1 && await b.ev(tagOn) === 0, 'a hand names its buttons while I look at it', { tag0, tag1 });

  // Tip the hand over, as if emptying a bucket: one pour is asked for, and none while the hand stays tipped or points down.
  await b.ev(`(rr.vr.tips = 0, __xr.hands.${MAIN}.pitch = -1.4, true)`); await sleep(400);
  const aimedDown = await b.ev(`rr.vr.tips`);
  await b.ev(`(__xr.hands.${MAIN}.pitch = 0, __xr.hands.${MAIN}.roll = 1.9, true)`); await sleep(600);
  const tipped = await b.ev(`rr.vr.tips`);
  await b.ev(`(__xr.hands.${MAIN}.roll = 0, true)`); await sleep(300);
  check(aimedDown === 0 && tipped === 1, 'tipping the hand over asks for one pour, and pointing down asks for none', { aimedDown, tipped });

  // No hop in the headset: Space (the pad's A) must not lift the view.
  const y0 = (await b.ev(VIEW)).y;
  await b.ev(`(window.__top = -1e9, window.__topN = setInterval(() => { __top = Math.max(__top, rr.renderer.xr.getCamera().matrixWorld.elements[13]); }, 16), dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true })), true)`);
  await sleep(700); await b.ev(`(clearInterval(__topN), dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true })), true)`);
  const rose = (await b.ev(`__top`)) - y0;
  check(rose < 0.03, 'jump does nothing in the headset', +rose.toFixed(3));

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
