// MOW-E, client view: a ride-on mower (white body, a small FHI flag, a spinning blade deck) and the striped lane decal
// shown during the legacy pass's warning. Low-poly primitives, no assets. Rules live in mowe.js; this only draws the
// snapshot the server sends (mowe.js moweSnap: the legacy pass, the boss or the tame pet).
//
// The boss ("MOW-E is gunked up", fb2-washer) adds, all built once and hidden: the catcher bag at its back (0.4 -> 1.2 with what it
// swallowed), the emissive grille (red while it rages, dull while it coughs), the beacon, headlights, the three near lanes' hazard
// stripes (one InstancedMesh), the laser's red strips, the red scan line to its target (one Line), a shed door that rattles, and
// THE GUNK: one InstancedMesh of brown blobs whose count follows the meter (one draw call) and a small billboard bar above it
// (the same meter, readable from across the field). Smoke puffs use the shared confetti pool, tinted. It plays the boss's sound
// (sfx.js moweEngine, bossLoop, the beeps, the cough, the zap, the splat of a chunk coming off, the clean jingle), the red
// screen-edge pulse when it hunts you, and the MOW-E CLEAN stamp (a say.js STAMP item's show / hide).
import * as THREE from 'three';
import { MOWER, BOSS, BOSS_LINES, WHISTLE, gunkPct } from './mowe.js';
import * as SFX from './sfx.js';
import { MODEL_FILES, loadModel, fitBox, flatten, robotTint, swapIn } from './models.js';

const SMOKE = 0x8a8a8a, BLACK = 0x3a3a3a;   // smoke: the confetti pool's paper, tinted (a few, rising)

export function createMower({ scene, confetti = null, camera = null }) {
  const root = new THREE.Group(); root.name = 'mower'; root.visible = false; scene.add(root);
  const mat = (c, extra) => new THREE.MeshLambertMaterial({ color: c, ...extra });
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

  // The mower faces -z locally; yaw turns it (mower snapshot yaw: -PI/2 faces +x).
  const body = new THREE.Group(); root.add(body);
  const white = mat(0xf4f1ea), dark = mat(0x2b2b33), blue = mat(0x2d6cc0), flagWhite = mat(0xffffff);
  add(body, new THREE.BoxGeometry(1.3, 0.55, 1.9), white, 0, 0.62, 0.15);           // chassis
  add(body, new THREE.BoxGeometry(1.0, 0.35, 0.8), white, 0, 0.98, 0.45);           // engine hood behind seat
  add(body, new THREE.BoxGeometry(0.7, 0.14, 0.6), dark, 0, 1.0, -0.05);            // seat
  add(body, new THREE.BoxGeometry(0.7, 0.4, 0.12), dark, 0, 1.2, 0.2);              // seat back
  add(body, new THREE.BoxGeometry(0.1, 0.1, 0.5), dark, 0, 1.2, -0.5);              // steering post
  add(body, new THREE.BoxGeometry(0.6, 0.08, 0.08), dark, 0, 1.32, -0.7);           // wheel
  add(body, new THREE.BoxGeometry(1.34, 0.12, 0.4), blue, 0, 0.5, -0.8);            // FHI stripe at the nose
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xd24a3a });
  const beacon = add(body, new THREE.BoxGeometry(0.2, 0.2, 0.2), beaconMat, 0, 1.55, 0.5);   // beacon (blinks)
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 10).rotateZ(Math.PI / 2);
  for (const [x, z, s] of [[-0.75, 0.75, 1.2], [0.75, 0.75, 1.2], [-0.75, -0.6, 0.8], [0.75, -0.6, 0.8]]) {
    const w = add(body, wheelGeo, dark, x, 0.34 * s, z); w.scale.setScalar(s);
  }
  // FHI flag on a mast (the tame pet wears a small white flag instead)
  const mast = add(body, new THREE.CylinderGeometry(0.02, 0.02, 1.5, 5), dark, 0.55, 1.6, 0.7);
  const flag = add(body, new THREE.BoxGeometry(0.5, 0.3, 0.02), blue, 0.8, 2.15, 0.7);
  const flagMark = add(body, new THREE.BoxGeometry(0.2, 0.08, 0.025), white, 0.8, 2.15, 0.7);
  // Blade deck out front, with a spinning blade
  const deck = new THREE.Group(); deck.position.set(0, 0.28, -1.5); body.add(deck);
  add(deck, new THREE.BoxGeometry(2.2, 0.18, 0.9), mat(0xe2ded3), 0, 0, 0);
  const blades = [];
  for (const x of [-0.55, 0.55]) {
    const g = new THREE.Group(); g.position.set(x, -0.1, 0); deck.add(g);
    add(g, new THREE.BoxGeometry(0.95, 0.03, 0.12), mat(0xb8bcc4), 0, 0, 0);
    add(g, new THREE.BoxGeometry(0.12, 0.03, 0.95), mat(0xb8bcc4), 0, 0.005, 0);
    blades.push(g);
  }
  // ---- the boss's parts (hidden unless a boss) ----
  // The catcher bag at the rear (+z locally): it swells with every ball eaten.
  const bagGeo = new THREE.BoxGeometry(1.1, 0.9, 0.9); bagGeo.translate(0, 0, 0.45);
  const bag = add(body, bagGeo, mat(0x3d5a2a), 0, 0.85, 1.12); bag.visible = false;
  // The intake grille: an emissive red panel on the rear face, above the bag. Its glow is the "hit me now" cue.
  const grilleMat = new THREE.MeshLambertMaterial({ color: 0x3a1010, emissive: 0xff2a1a, emissiveIntensity: 0 });
  const grille = add(body, new THREE.BoxGeometry(0.9, 0.36, 0.05), grilleMat, 0, 1.12, 0.87); grille.visible = false;
  // Headlights (two small bright quads at the nose).
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const lamps = [-0.45, 0.45].map(x => { const l = add(body, new THREE.BoxGeometry(0.22, 0.14, 0.04), lampMat, x, 0.75, -0.83); l.visible = false; return l; });

  // The models pilot (design/models-pilot.md): MOW-E is a robot (Quaternius' Round Rover, CC0) once the .glb has loaded.
  // It replaces the static shell (chassis, seat, wheels); the blade deck stays out front as the mower part, and the
  // parts the game animates or lights (beacon, flag, bag, grille, lamps) move onto it. The robot adds a red camera eye
  // behind its visor (it follows whoever it hunts, sweeps the field otherwise) and rolling wheels. No model (missing,
  // failed): this build, exactly as before.
  // The shell is listed when the model swaps in, so props.js's dressing of the old body (exhaust, nose lamps, bolts)
  // hides with it; its deck dressing (pulley, chute) stays with the deck.
  const keep = new Set([beacon, mast, flag, flagMark, bag, grille, ...lamps]);
  let model = null, eye = null, eyeMat = null, eyeX = 0, roll = 0;
  const robotWheels = [];
  const ON_MODEL = { width: 2.8, deck: [0, 0.26, -1.45], beacon: [0, 1.95, 0.42], mast: [0.5, 2.3, 0.2], grille: [0, 1.4, 0.82],
    lamps: [-0.75, 0.42, -1.92], bag: [0, 0.62, 0.62], eye: { y: 1.1, z: -0.9, reach: 0.26 } };
  loadModel(MODEL_FILES.mowe.url).then(m => {
    if (!m) return;
    const f = fitBox(new THREE.Box3().setFromObject(m), { width: ON_MODEL.width, cz: 0, turn: true });   // the visor faces +z
    m.scale.setScalar(f.scale); m.rotation.y = f.rotY; m.position.set(f.x, f.y, f.z);
    flatten(THREE, m, robotTint);
    if (!swapIn({ parent: body, shell: body.children.filter(o => o.isMesh && !keep.has(o)), model: m })) return;
    model = m;
    for (let i = 1; i <= 4; i++) { const w = m.getObjectByName('Wheel_' + i); if (w) robotWheels.push({ w, x0: w.rotation.x }); }
    deck.position.set(...ON_MODEL.deck);
    beacon.position.set(...ON_MODEL.beacon);
    const [mx, my, mz] = ON_MODEL.mast, dx = mx - mast.position.x, dy = my - mast.position.y, dz = mz - mast.position.z;
    for (const o of [mast, flag, flagMark]) o.position.set(o.position.x + dx, o.position.y + dy, o.position.z + dz);
    grille.position.set(...ON_MODEL.grille);
    lamps.forEach((l, i) => l.position.set(i ? -ON_MODEL.lamps[0] : ON_MODEL.lamps[0], ON_MODEL.lamps[1], ON_MODEL.lamps[2]));
    bag.position.set(...ON_MODEL.bag);
    // the eye: a red lens and a hot core in the visor; it slides across the visor (never past its rim)
    eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
    eye = new THREE.Group(); eye.position.set(0, ON_MODEL.eye.y, ON_MODEL.eye.z); body.add(eye);
    eye.add(new THREE.Mesh(new THREE.CircleGeometry(0.15, 16).rotateY(Math.PI), eyeMat));
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.055, 10).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffe2c8 }));
    core.position.z = -0.01; eye.add(core);
  });

  // The legacy lane decal: a striped band 4 m wide across the field at the lane, with arrows.
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 32;
  const c = cv.getContext('2d');
  for (let i = 0; i < 32; i++) { c.fillStyle = i % 2 ? '#f2c21b' : '#2b2b33'; c.fillRect(i * 16, 0, 16, 32); }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(8, 1);
  const decalMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.55, depthWrite: false });
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(MOWER.X1 - MOWER.X0, 4).rotateX(-Math.PI / 2), decalMat);
  decal.position.y = 0.04; decal.visible = false; decal.renderOrder = 2; scene.add(decal);

  // The boss's three near lanes: red-and-white hazard stripes, one InstancedMesh (one draw call), the build-up only.
  const hcv = document.createElement('canvas'); hcv.width = 512; hcv.height = 32;
  const hc = hcv.getContext('2d');
  hc.fillStyle = '#f4f1ea'; hc.fillRect(0, 0, 512, 32); hc.fillStyle = '#d8242a';
  for (let i = -1; i < 17; i++) { hc.beginPath(); hc.moveTo(i * 32, 32); hc.lineTo(i * 32 + 16, 0); hc.lineTo(i * 32 + 32, 0); hc.lineTo(i * 32 + 16, 32); hc.fill(); }
  const htex = new THREE.CanvasTexture(hcv); htex.wrapS = THREE.RepeatWrapping; htex.repeat.set(10, 1);
  const hazMat = new THREE.MeshBasicMaterial({ map: htex, transparent: true, opacity: 0.5, depthWrite: false });
  const hazLanes = new THREE.InstancedMesh(new THREE.PlaneGeometry(BOSS.X1 - BOSS.X0, 3).rotateX(-Math.PI / 2), hazMat, BOSS.LANES.length);
  { const m4 = new THREE.Matrix4(); BOSS.LANES.forEach((z, i) => { m4.makeTranslation((BOSS.X0 + BOSS.X1) / 2, 0.045, z); hazLanes.setMatrixAt(i, m4); }); }
  hazLanes.visible = false; hazLanes.renderOrder = 2; hazLanes.frustumCulled = false; scene.add(hazLanes);

  // The laser: up to three flat red strips along the ground (the real danger zone: BOSS.LASER_HALF each side), thin and pulsing
// while it aims, solid when the aim locks, white-hot when it fires. 3 meshes, hidden unless used.
const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
const beams = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 1), beamMat); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; scene.add(m); return m; });
// THE GUNK: blobs stuck to its body (one InstancedMesh; the count follows the meter, so they pop off as it gets clean) and a bar
// above it (a dark backing plane and a sludge-coloured fill that shrinks from the right), turned to face the camera.
const GUNK_N = 16;
const gunkMat = new THREE.MeshLambertMaterial({ color: 0x5d5324 });
const gunkBlobs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), gunkMat, GUNK_N);
{ const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  for (let i = 0; i < GUNK_N; i++) {   // a fixed, deterministic scatter over the hood, the sides and the nose
    const a = i * 2.39996, rr = 0.55 + 0.45 * ((i * 0.618) % 1), sz = 0.2 + 0.16 * ((i * 0.37) % 1);
    v.set(Math.cos(a) * rr * 1.05, 0.7 + 0.8 * ((i * 0.43) % 1), Math.sin(a) * rr * 1.1);
    sc.set(sz * 1.3, sz * 0.8, sz * 1.3); m4.compose(v, q, sc); gunkBlobs.setMatrixAt(i, m4);
  } }
gunkBlobs.instanceMatrix.needsUpdate = true; gunkBlobs.count = 0; gunkBlobs.visible = false; gunkBlobs.frustumCulled = false; body.add(gunkBlobs);
const barBack = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.34), new THREE.MeshBasicMaterial({ color: 0x1b1b24, transparent: true, opacity: 0.85, depthWrite: false }));
const barFillGeo = new THREE.PlaneGeometry(2.2, 0.2); barFillGeo.translate(1.1, 0, 0);   // anchored at its left end: the fill scales from there
const barFillMat = new THREE.MeshBasicMaterial({ color: 0x8a7a2a, depthWrite: false });
const barFill = new THREE.Mesh(barFillGeo, barFillMat); barFill.position.set(-1.1, 0, 0.01);
const bar = new THREE.Group(); bar.add(barBack, barFill); bar.visible = false; bar.renderOrder = 4; scene.add(bar);
barBack.renderOrder = 4; barFill.renderOrder = 5;
let barK = -1;
const gunkBarTick = (on, gunk, cough) => {
  if (bar.visible !== on) bar.visible = on;
  if (gunkBlobs.visible !== on) gunkBlobs.visible = on;
  if (!on) { barK = -1; return; }
  const k = Math.round(gunk * 100);
  if (k !== barK) {
    barK = k; barFill.scale.x = Math.max(0.001, k / 100);
    gunkBlobs.count = gunk <= 0 ? 0 : Math.max(1, Math.ceil(gunk * GUNK_N));
    barFillMat.color.setHex(k > 66 ? 0x8a7a2a : k > 33 ? 0x9aa63a : 0x5fd08a);   // sludge -> lime -> clean green
  }
  barBack.material.color.setHex(cough ? 0x16603c : 0x1b1b24);
};
// The countdown's replacement, top centre (DOM, rewritten only when the text changes, at most 20 times a fight): 'MOW-E · GUNK 65 %'.
let clockEl = null, clockTxt = '', clockCough = false;
const clockDom = () => {
  if (clockEl || typeof document === 'undefined') return clockEl;
  clockEl = document.createElement('div'); clockEl.id = 'mowe-clock';
  clockEl.style.cssText = 'position:fixed;left:50%;top:74px;transform:translateX(-50%);z-index:28;pointer-events:none;padding:4px 18px;border-radius:14px;white-space:nowrap;'
    + 'font:900 clamp(22px,3.2vw,38px)/1.15 system-ui,sans-serif;letter-spacing:.05em;color:#fff;background:rgba(30,30,44,.74);text-shadow:0 2px 0 rgba(0,0,0,.45);opacity:0;transition:opacity .2s,background .2s';
  document.body.appendChild(clockEl);
  return clockEl;
};
function clockTick() {
  const on = snap?.kind === 'boss' && snap.phase === 'hunt';
  if (!on) { if (clockEl && clockEl.style.opacity !== '0') clockEl.style.opacity = '0'; return; }
  if (!clockDom()) return;
  const txt = `${snap.encore ? 'MOW-E 2.0' : 'MOW-E'} · GUNK ${gunkPct(snap.gunk)} %${snap.cough ? ' · COUGHING' : ''}`;
  if (txt !== clockTxt) { clockTxt = txt; clockEl.textContent = txt; }
  if (!!snap.cough !== clockCough) { clockCough = !!snap.cough; clockEl.style.background = clockCough ? 'rgba(30,140,90,.92)' : 'rgba(30,30,44,.74)'; }
  if (clockEl.style.opacity !== '1') clockEl.style.opacity = '1';
}
function beamsTick(t) {
  const L = snap?.kind === 'boss' && snap.phase === 'hunt' ? snap.laser : null;
  for (let i = 0; i < beams.length; i++) {
    const m = beams[i], psi = L?.yaws?.[i];
    if (psi == null) { m.visible = false; continue; }
    const fire = L.st === 1, w = fire ? BOSS.LASER_HALF * 2 : L.lock ? BOSS.LASER_HALF * 2 : 0.5 + 0.2 * Math.sin(t * 14), len = BOSS.LASER_LEN;
    m.visible = true; m.rotation.y = psi; m.scale.set(w, 1, len);
    m.position.set(tgt.x - Math.sin(psi) * (0.8 + len / 2), 0.12, tgt.z - Math.cos(psi) * (0.8 + len / 2));
  }
  if (L) { beamMat.color.setHex(L.st === 1 ? 0xffe0d0 : 0xff2a1a); beamMat.opacity = L.st === 1 ? 0.95 : L.lock ? 0.5 + 0.3 * Math.abs(Math.sin(t * 22)) : 0.28; }
}

// The scan line: its sensor to its target, while it hunts (one Line, two points, updated in place).
  const scanGeo = new THREE.BufferGeometry(); scanGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const scanMat = new THREE.LineBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.85, depthTest: false });
  const scan = new THREE.Line(scanGeo, scanMat); scan.visible = false; scan.frustumCulled = false; scan.renderOrder = 3; scene.add(scan);

  // The shed door: a quad on the shed's front that rattles through the build-up.
  const door = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), mat(0x8a8f98, { side: THREE.DoubleSide }));
  door.position.set(BOSS.SHED.x + 2.2, 1.1, BOSS.SHED.z); door.rotation.y = Math.PI / 2; door.visible = false; scene.add(door);

  // Two 4 m orange-and-white cones at x +-64 on the lane, so the lane reads from the yard (the decal alone is a few pixels).
  const coneCv = document.createElement('canvas'); coneCv.width = 8; coneCv.height = 64;
  const cc = coneCv.getContext('2d');
  for (let i = 0; i < 8; i++) { cc.fillStyle = i % 2 ? '#f4f1ea' : '#f26a1b'; cc.fillRect(0, i * 8, 8, 8); }
  const coneTex = new THREE.CanvasTexture(coneCv); coneTex.wrapS = THREE.RepeatWrapping;
  const coneGeo = new THREE.ConeGeometry(0.9, 4, 12, 1, true), coneMat = new THREE.MeshLambertMaterial({ map: coneTex, side: THREE.DoubleSide });
  const cones = [MOWER.X0, MOWER.X1].map(x => {
    const c = new THREE.Mesh(coneGeo, coneMat); c.position.set(x, 2, 0); c.visible = false; scene.add(c); return c;
  });

  // The screen edge: a red inset glow when it hunts you (DOM, no draw call).
  let edge = null;
  const EDGE_ALL = 'inset 0 0 0 6px rgba(230,30,30,.9),inset 0 0 90px 30px rgba(230,30,30,.55)';
  const edgeEl = () => {
    if (edge || typeof document === 'undefined') return edge;
    edge = document.createElement('div'); edge.id = 'mowe-edge';
    edge.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:30;opacity:0;transition:opacity .15s;box-shadow:' + EDGE_ALL;
    document.body.appendChild(edge);
    return edge;
  };
  let lastRev = false, slamT = -1;

  // Round 12 #5a: the warn's amber edge, on the side of the screen facing the shed (DOM, no draw call).
  let amber = null, amberSide = '';
  const amberEl = () => {
    if (amber || typeof document === 'undefined') return amber;
    amber = document.createElement('div'); amber.id = 'mowe-amber';
    amber.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:30;opacity:0';
    document.body.appendChild(amber);
    return amber;
  };
  const AMBER = { left: 'linear-gradient(to right,rgba(255,170,30,.85),rgba(255,170,30,0) 22%)', right: 'linear-gradient(to left,rgba(255,170,30,.85),rgba(255,170,30,0) 22%)',
    top: 'linear-gradient(to bottom,rgba(255,170,30,.85),rgba(255,170,30,0) 22%)', bottom: 'linear-gradient(to top,rgba(255,170,30,.85),rgba(255,170,30,0) 22%)' };
  // Which screen edge faces (x, z) from a Rat at p (p.yaw: forward is (-sin, -cos)); a: the bearing off its nose (+: left).
  const sideOf = (p, x, z) => { let a = Math.atan2(-(x - p.x), -(z - p.z)) - (p.yaw ?? 0); a = Math.atan2(Math.sin(a), Math.cos(a)); return { a, side: Math.abs(a) < Math.PI / 4 ? 'top' : Math.abs(a) > Math.PI * 3 / 4 ? 'bottom' : a > 0 ? 'left' : 'right' }; };
  // The MOW-E post by the return (round 12 #5d): a white post, an FHI-blue plate and a little whistle. Shown on pet days.
  const post = new THREE.Group(); post.position.set(WHISTLE.POST.x, 0, WHISTLE.POST.z); post.visible = false; scene.add(post);
  add(post, new THREE.BoxGeometry(0.14, 1.3, 0.14), white, 0, 0.65, 0);
  const plate = add(post, new THREE.BoxGeometry(0.62, 0.34, 0.05), blue, 0, 1.38, 0);
  add(plate, new THREE.BoxGeometry(0.4, 0.07, 0.06), white, 0, 0.03, 0);
  const whistleGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8).rotateZ(Math.PI / 2), whistleMat = mat(0xc9ccd2);
  const postWhistle = add(post, whistleGeo, whistleMat, 0.12, 1.0, 0.08);
  // Council round 13 #5a: the carried whistle, on a mate's lanyard (one small mesh, shared geometry and material).
  const carried = new THREE.Mesh(whistleGeo, whistleMat); carried.scale.setScalar(1.6); carried.visible = false; scene.add(carried);
  let whistleBy = null;

  // Sound.
  let engine = null, loop = null, beepT = 0;
  const stopSound = (fade = false) => { engine?.stop(); engine = null; if (loop) { loop.stop(fade); loop = null; } };

  let snap = null, tgt = { x: 0, z: 0, yaw: 0 }, spin = 0, meId = null, hunted = false, smokeT = 0, postOn = false, lastGunk = 1, splatT = 0, happyT = 0, joyT = 0;
  let scanTarget = () => null;
  const cur = { x: 0, z: 0, yaw: 0 };
  const isBoss = () => snap?.kind === 'boss';

  function smoke(n = 18, tint = SMOKE, upV = 3) {
    if (!confetti) return;
    const bx = Math.sin(cur.yaw), bz = Math.cos(cur.yaw);   // the rear (+z local)
    confetti.burst(cur.x + bx * 1.3, 1.2, cur.z + bz * 1.3, { n, secs: 1.6, speed: 1.4, up: upV, tint });
  }

  return {
    root, decal,
    get model() { return model; },   // the loaded .glb scene, or null while (or if) the procedural shell shows
    // The server's mower snapshot (mowe.js moweSnap) or null/undefined; me: your player id (the hunt's edge pulse).
    update(s, me = null) {
      const was = snap; snap = s || null; meId = me;
      const upd = snap?.kind === 'update';   // round 12 #5a: the boss morning before the warn: only the near lanes' stripes
      if (!snap || upd) {
        root.visible = false; decal.visible = false; hazLanes.visible = upd; scan.visible = false; door.visible = false;
        for (const b of beams) b.visible = false;
        gunkBarTick(false, 0, false);
        for (const c of cones) c.visible = false;
        if (edge) edge.style.opacity = '0';
        if (amber) amber.style.opacity = '0';
        hunted = false;
        if (was && was.kind !== 'update') stopSound(true);
        return;
      }
      const boss = isBoss(), tame = snap.kind === 'tame';
      root.visible = !(boss && snap.out === 'gone') && !(tame && snap.phase === 'done') && !(!boss && !tame && snap.phase === 'done');
      // legacy decal + cones
      decal.visible = !boss && !tame && (snap.phase === 'warn' || snap.phase === 'drive');
      for (const c of cones) { c.visible = decal.visible; c.position.z = snap.lane ?? 0; }
      if (decal.visible) decal.position.set((MOWER.X0 + MOWER.X1) / 2, 0.04, snap.lane);
      // the boss's parts
      bag.visible = grille.visible = boss;
      for (const l of lamps) l.visible = boss;
      hazLanes.visible = boss && snap.phase === 'warn';
      if (amber && !(boss && snap.phase === 'warn')) amber.style.opacity = '0';
      door.visible = boss && (snap.phase === 'warn' || (snap.phase === 'fled' && !snap.crash));   // round 13 #3a: up while it drives home, then it slams
      scan.visible = boss && snap.phase === 'hunt' && snap.target != null && (snap.mode === 'rev' || snap.mode === 'charge');   // the charge's lock-on (the laser draws its own strips)
      gunkBarTick(boss && snap.phase === 'hunt', snap.gunk ?? 0, !!snap.cough);
      if (boss && snap.phase === 'hunt') { if (snap.gunk < lastGunk - 0.019 && (splatT = performance.now()) && was?.kind === 'boss') SFX.gunkSplat?.(); lastGunk = snap.gunk; } else lastGunk = 1;   // a chunk came off: a wet slap
      flag.material = tame ? flagWhite : blue; flagMark.visible = !tame;
      const wasHunted = hunted;
      hunted = boss && snap.phase === 'hunt' && snap.target != null && snap.target === meId;
      if (edgeEl() && !hunted) edge.style.opacity = '0';
      tgt.x = snap.x; tgt.z = snap.z; tgt.yaw = snap.yaw ?? -Math.PI / 2;   // in place: no per-frame allocation
      if (!was || was.kind !== snap.kind) { cur.x = tgt.x; cur.z = tgt.z; cur.yaw = tgt.yaw; }
      // sound: the boss loop through the fight (it stops dead on a win and fades on a loss), the engine while it runs
      const fighting = boss && snap.phase === 'hunt';
      const droning = boss && snap.phase === 'warn';   // round 12 #5a: the loop's low drone under the warn's beeps
      if (fighting || droning) { loop ??= SFX.bossLoop(); loop.set(snap.phase); }
      else if (loop) { loop.stop(!(boss && snap.phase === 'tamed')); loop = null; }
      const engineOn = root.visible;
      if (engineOn) engine ??= SFX.moweEngine();
      else if (engine) { engine.stop(); engine = null; }
    },
    // Server events the view reacts to (main.js passes them on): the laser, the cough, the whistle, the clean.
    event(e) {
      if (e.t === 'mower' && e.phase === 'tamed') { engine?.unplug(); SFX.cleanJingle?.(); happyT = 0; joyT = 0; }   // clean: the engine settles, a jingle
      else if (e.t === 'moweTarget' && e.id != null && e.id === meId) SFX.horn('mower');   // a beep: it's after you
      else if (e.t === 'moweLaser' && e.st === 'fire') SFX.zap?.();
      else if (e.t === 'moweCough') { smoke(14, SMOKE, 4); engine?.cough?.(); }   // the breather: a splutter of smoke
      else if (e.t === 'moweWhistle') SFX.whistle?.();
    },
    // The MOW-E CLEAN stamp (say.js STAMP): the bell's stamp's look, its own element (board.js is another builder's).
    // Council round 13 #3a: lost: its twin, solid red ("MOW-E WINS"), tilted the other way.
    stamp(on, text = BOSS_LINES.stamp, lost = false) {
      if (typeof document === 'undefined') return;
      let el = document.getElementById('mowe-stamp');
      if (!el) {
        el = document.createElement('div'); el.id = 'mowe-stamp';
        el.style.cssText = 'position:fixed;left:50%;top:42%;z-index:40;pointer-events:none;text-align:center;opacity:0;transform:translate(-50%,-50%) rotate(-8deg);'
          + 'transition:opacity .2s;font:900 clamp(40px,8vw,100px)/1 system-ui,sans-serif;letter-spacing:.04em;color:#d0202a;border:.09em solid #d0202a;'
          + 'border-radius:.08em;padding:.06em .3em;background:rgba(255,250,235,.85);box-shadow:0 .05em .3em rgba(0,0,0,.35);white-space:nowrap';
        document.body.appendChild(el);
      }
      if (on) {
        el.textContent = text;
        el.style.color = lost ? '#fff6e6' : '#d0202a'; el.style.background = lost ? 'rgba(196,22,32,.94)' : 'rgba(255,250,235,.85)'; el.style.borderColor = lost ? '#fff6e6' : '#d0202a';
      }
      // Council round 14 #4b: off in one step (no 0.2 s fade), so the line queued after it ("It took the bunting.")
      // never draws over a fading stamp (pt9-C: toast 0.32 + mowe-stamp 1.00).
      if (!on) { el.style.transition = 'none'; el.style.opacity = '0'; if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = 'opacity .2s'; })); }
      else el.style.opacity = '1';
      const r = lost ? 8 : -8;
      if (on) el.animate?.([{ transform: `translate(-50%,-50%) rotate(${r * 1.5}deg) scale(2.4)`, opacity: 0 }, { transform: `translate(-50%,-50%) rotate(${r}deg) scale(0.94)`, opacity: 1, offset: 0.55 },
        { transform: `translate(-50%,-50%) rotate(${r}deg) scale(1)`, opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' });
      if (on) el.style.transform = `translate(-50%,-50%) rotate(${r}deg)`;
    },
    get hunted() { return hunted; },
    // Round 12 #5d: the MOW-E post shows on a pet day (crew snapshot moweWhistle > 0). Round 13 #5a: the whistle hangs on
    // it while it's there (onPost), or on a mate's lanyard (carrier: their id; you carry yours out of view).
    setPost(on, onPost = on, carrier = null) { postOn = !!on; postWhistle.visible = !!onPost; whistleBy = carrier; },
    // Where the scan line points: fn(id) → { x, z } of that Rat (main.js knows where everyone is).
    setTargets(fn) { scanTarget = fn; },
    tick(dt, t = 0, ear = null) {
      clockTick(); beamsTick(t);
      if (post.visible !== postOn) post.visible = postOn;
      { const cp = whistleBy != null ? scanTarget(whistleBy) : null;   // round 13 #5a: a mate's lanyard
        carried.visible = !!cp;
        if (cp) { carried.position.set(cp.x, 1.15 + Math.sin(t * 5) * 0.03, cp.z); carried.rotation.y = t; } }
      if (!snap) return;
      if (snap.kind === 'update') { hazMat.opacity = 0.18 + 0.14 * (0.5 + 0.5 * Math.sin(t * 2)); return; }   // round 12 #5a: a slow pulse all morning
      const boss = isBoss();
      const k = Math.min(1, dt * 8);
      cur.x += (tgt.x - cur.x) * k; cur.z += (tgt.z - cur.z) * k;
      let dy = tgt.yaw - cur.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); cur.yaw += dy * k;
      const happy = boss && snap.phase === 'tamed' && snap.out === 'happy';   // clean: it spins on the spot and hops
      if (happy) happyT += dt; else if (!boss || snap.phase !== 'tamed') happyT = 0;
      root.position.set(cur.x, happy ? Math.abs(Math.sin(happyT * 7)) * 0.35 : 0, cur.z); root.rotation.set(0, cur.yaw + (happy ? happyT * 6 : 0), 0, 'YXZ');
      if (bar.visible) { bar.position.set(cur.x, 3.3, cur.z); if (camera) bar.quaternion.copy(camera.quaternion); }
      if (happy && confetti && (joyT -= dt) <= 0) { joyT = 0.35; confetti.burst(cur.x, 1.8, cur.z, { n: 6, secs: 1.2, speed: 2.2, up: 4, tint: 0xffd23f }); }   // sparkles
      const moving = boss || snap.kind === 'tame' ? !!snap.moving : snap.phase === 'drive' && !snap.blocked;
      spin += dt * (moving ? 40 : snap.phase === 'warn' || (boss && snap.rage) || (boss && snap.out === 'happy') ? 8 : 0);
      for (const b of blades) b.rotation.y = spin;
      flag.rotation.y = Math.sin(t * 6) * 0.35;
      const choked = boss && snap.phase === 'tamed';   // clean (amber beacon: it is calm)
      beaconMat.color.setHex(snap.kind === 'tame' || choked ? 0xffa21a : 0xff2a1a);
      beacon.visible = Math.sin(t * (boss && !choked ? 16 : 10)) > -0.2;
      if (eye) {   // the robot's eye and wheels (models pilot): the eye holds on its target, or sweeps; amber when choked or tame
        const tp = boss && snap.phase === 'hunt' && snap.target != null ? scanTarget(snap.target) : null;
        let goal = Math.sin(t * 1.3) * 0.55;
        if (tp) { let a = Math.atan2(cur.x - tp.x, cur.z - tp.z) - cur.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); goal = Math.max(-0.8, Math.min(0.8, a)); }
        else if (choked || snap.kind === 'tame') goal = 0;
        eyeX += (goal - eyeX) * Math.min(1, dt * 6); eye.position.x = -eyeX / 0.8 * ON_MODEL.eye.reach;   // +a turns left: the view's -x
        eyeMat.color.setHex(snap.kind === 'tame' || choked ? 0xffa21a : 0xff2a1a);
        if (moving) roll += dt * 7;
        for (const r of robotWheels) r.w.rotation.x = r.x0 + roll;
      }
      body.position.y = moving ? Math.sin(t * 40) * 0.01 : boss && snap.rage ? Math.sin(t * 60) * 0.02 : 0;
      if (decal.visible) decalMat.opacity = snap.phase === 'warn' ? 0.35 + 0.25 * (0.5 + 0.5 * Math.sin(t * 8)) : 0.3;
      if (boss) {
        const s = 0.4 + 0.8 * Math.min(1, (snap.eaten ?? 0) / BOSS.CATCHER);
        bag.scale.set(0.8 + 0.2 * s, s, s);
        // The grille glows red while it rages (rev, aim), dull while it coughs or is clean.
        grilleMat.emissiveIntensity = choked || snap.cough ? 0.05 : 0.35 + (snap.rage ? 0.5 * Math.abs(Math.sin(t * 14)) : 0);
        if (snap.cough && (smokeT -= dt) <= 0) { smokeT = 0.35; smoke(3, SMOKE, 3); }   // it splutters while it coughs
        else if (snap.wet && !snap.cough && (smokeT -= dt) <= 0) { smokeT = 0.3; smoke(2, 0x5d5324, 2); }   // flecks of gunk fly off where it is sprayed
        // Round 12 #5a: three amber pulses, 2 s apart, on the screen edge facing the shed (the warn's first 6 s).
        if (snap.phase === 'warn' && ear && amberEl()) {
          const age = BOSS.WARN - (snap.t ?? 0), ph = age % 2, on = age < 6 && ph < 0.9;
          const sd = sideOf(ear, BOSS.SHED.x, BOSS.SHED.z).side;
          if (sd !== amberSide) { amberSide = sd; amber.style.background = AMBER[sd]; }
          amber.style.opacity = on ? (Math.sin(ph / 0.9 * Math.PI) * 0.95).toFixed(2) : '0';
        }
        if (hazLanes.visible) hazMat.opacity = 0.3 + 0.3 * (0.5 + 0.5 * Math.sin(t * 8));
        if (door.visible) door.rotation.x = snap.phase === 'warn' ? Math.sin(t * 38) * 0.05 * (1 + (1 - (snap.t ?? 0) / BOSS.WARN) * 2) : 0;
        if (scan.visible) {
          const a = scanGeo.attributes.position.array, tp = scanTarget(snap.target);
          if (tp) { a[0] = cur.x; a[1] = 1.4; a[2] = cur.z; a[3] = tp.x; a[4] = 1.0; a[5] = tp.z; scanGeo.attributes.position.needsUpdate = true; scanMat.opacity = 0.55 + 0.4 * Math.abs(Math.sin(t * 7)); }
          else scan.visible = false;
        }
        if (edge && hunted) edge.style.opacity = String(0.55 + 0.45 * Math.abs(Math.sin(t * 6)));
        // The tell: a rev puff (two smoke sprites) just before each charge.
        if (!!snap.rev !== lastRev) { lastRev = !!snap.rev; if (lastRev) { smoke(2, BLACK, 4); engine?.cough?.(); } }
        // Round 13 #3a: lost, it drives home with the catcher rattling; the roller door is up, then slams down behind it.
        if (snap.phase === 'fled') {
          bag.rotation.z = snap.moving ? Math.sin(t * 45) * 0.12 : 0;
          if (door.visible) {
            if (snap.out !== 'gone') { door.scale.y = 0.08; door.position.y = 2.2 - 0.09; slamT = -1; }
            else { if (slamT < 0) slamT = 0; slamT += dt; const k = Math.min(1, slamT / 0.14); door.scale.y = 0.08 + 0.92 * k; door.position.y = 2.2 - 1.1 * door.scale.y; door.rotation.x = k >= 1 ? Math.sin(t * 60) * 0.04 * Math.max(0, 1 - (slamT - 0.14) / 0.5) : 0; }
          }
        } else if (door.scale.y !== 1) { door.scale.y = 1; door.position.y = 1.1; bag.rotation.z = 0; }
        // the build-up's beeps: every 2.0 s at 15 s left, every 0.4 s at the end
        if (snap.phase === 'warn') {
          const u = 1 - Math.max(0, snap.t ?? 0) / BOSS.WARN, gap = 2.0 - 1.6 * u;
          if ((beepT -= dt) <= 0) { beepT = gap; SFX.horn('mower'); }
        } else beepT = 0;
      }
      // the engine: louder near the listener (ear: { x, z }), pitch with how hard it's working
      if (engine) {
        const d = ear ? Math.hypot(ear.x - cur.x, ear.z - cur.z) : 30;
        const speed01 = !moving ? 0 : boss ? (snap.phase === 'hunt' ? 1 : snap.phase === 'tamed' || snap.phase === 'fled' ? 0.45 : 0.7) : 0.55;
        engine.set(speed01, d, boss && (!!snap.stall || !!snap.rage), !boss);
      }
    },
  };
}
