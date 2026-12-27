// Pocket Muni MOW-E. The server owns attack lanes, hits, wash progress and victory.
import { mowerKit } from './mowekit.js';
import * as SET from './settings.js';
import * as THREE from 'three';
import { BOSS, FIGHT, BEAMS_MAX, BOSS_LINES, WHISTLE } from './mowe.js';
import { bossBarTick } from './bossbar.js';
import * as SFX from './sfx.js';


const SMOKE = 0x8a8a8a, BLACK = 0x3a3a3a;   // smoke: the confetti pool's paper, tinted (a few, rising)

export function createMower({ scene, confetti = null, camera = null }) {
  const root = new THREE.Group(); root.name = 'mower'; root.visible = false; scene.add(root);
  const mat = (c, extra) => new THREE.MeshLambertMaterial({ color: c, ...extra });
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

  const white = mat(0xffedbd), blue = mat(0x00776f);
  const kit = mowerKit();
  root.add(kit.body);

  // The boss's three near lanes: red-and-white hazard stripes, one InstancedMesh (one draw call), the build-up only.
  const hcv = document.createElement('canvas'); hcv.width = 512; hcv.height = 32;
  const hc = hcv.getContext('2d');
  hc.fillStyle = '#f4f1ea'; hc.fillRect(0, 0, 512, 32); hc.fillStyle = '#d8242a';
  for (let i = -1; i < 17; i++) { hc.beginPath(); hc.moveTo(i * 32, 32); hc.lineTo(i * 32 + 16, 0); hc.lineTo(i * 32 + 32, 0); hc.lineTo(i * 32 + 16, 32); hc.fill(); }
  const htex = new THREE.CanvasTexture(hcv); htex.wrapS = THREE.RepeatWrapping; htex.repeat.set(10, 1);
  const hazMat = new THREE.MeshBasicMaterial({ map: htex, transparent: true, opacity: 0.5, depthWrite: false });
  const hazLanes = new THREE.InstancedMesh(new THREE.PlaneGeometry(BOSS.X1 - BOSS.X0, 3).rotateX(-Math.PI / 2), hazMat, BOSS.LANES.length);
  { const m4 = new THREE.Matrix4(); BOSS.LANES.forEach((z, i) => { m4.makeTranslation((BOSS.X0 + BOSS.X1) / 2, 0.045, z); hazLanes.setMatrixAt(i, m4); }); }
  hazLanes.visible = false; hazLanes.renderOrder = 2; hazLanes.frustumCulled = false; hazLanes.name = 'mowe-hazard'; scene.add(hazLanes);

  // The laser: up to BEAMS_MAX flat red strips along the ground (the real danger zone: BOSS.LASER_HALF each side), gold
// while it aims, solid when the aim locks, white-hot when it fires. One mesh a beam, hidden unless used (test/mowefight.test.mjs pins the count to the rules).
const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.35, depthWrite: false });
const beams = Array.from({ length: BEAMS_MAX }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 1), beamMat); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; m.name = 'mowe-beam'; scene.add(m); return m; });
// The charge uses the same yaw and half-width as the collision check. Show a
// striped lane even to players who aren't the target. It stops tracking on lock.
const stripe = document.createElement('canvas'); stripe.width = stripe.height = 64;
const pen = stripe.getContext('2d');
pen.fillStyle = '#ffffff66'; pen.fillRect(0,0,64,64);
pen.strokeStyle = '#fff'; pen.lineWidth = 6;
pen.beginPath(); pen.moveTo(1,0); pen.lineTo(1,64); pen.moveTo(63,0); pen.lineTo(63,64);
pen.moveTo(9,48); pen.lineTo(32,20); pen.lineTo(55,48); pen.stroke();
const laneTex = new THREE.CanvasTexture(stripe);
laneTex.wrapT = THREE.RepeatWrapping;
const lane = new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),
  new THREE.MeshBasicMaterial({map:laneTex, transparent:true, depthWrite:false}));
lane.visible = false; lane.renderOrder = 3; lane.name = 'mowe-lane'; scene.add(lane);
// Every round warning on the grass is one instance of one flat disc (one draw call): the blades' disc and each clump's
// landing circle, each as a faint whole and a brighter fill that grows until it hits. The server's own radii.
const MARKS = 2 + FIGHT.LOB_MAX * 2;
const marks = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false }), MARKS);
marks.count = 0; marks.visible = false; marks.frustumCulled = false; marks.renderOrder = 3; marks.name = 'mowe-marks'; scene.add(marks);
// The clumps of wet clippings in the air: one more instanced mesh, 20 triangles each.
const clumps = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.55, 0), new THREE.MeshLambertMaterial({ color: 0x66752a, flatShading: true }), FIGHT.LOB_MAX);
clumps.count = 0; clumps.visible = false; clumps.frustumCulled = false; clumps.name = 'mowe-clumps'; scene.add(clumps);
const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), sc3 = new THREE.Vector3(), tint = new THREE.Color();
const AMBER_C = 0xffb21a, RED_C = 0xff2a1a, HOT_C = 0xfff0d8, MUD_C = 0x7a5a16;
// A clump I have seen: where it left from and my own count of its seconds (the snapshot's come ten times a second).
const flying = Array.from({ length: FIGHT.LOB_MAX }, () => ({ id: 0, ox: 0, oz: 0, x: 0, z: 0, t: 0, T: 1, seen: false }));
let shake = 0, inZone = false, stackT = 0, size = 1;
const mark = (i, x, z, r, y, hex) => { m4.makeScale(r, 1, r).setPosition(x, y, z); marks.setMatrixAt(i, m4); marks.setColorAt(i, tint.setHex(hex)); };
const barBack = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.34), new THREE.MeshBasicMaterial({ color: 0x1b1b24, transparent: true, opacity: 0.85, depthWrite: false }));
const barFillGeo = new THREE.PlaneGeometry(2.2, 0.2); barFillGeo.translate(1.1, 0, 0);   // anchored at its left end: the fill scales from there
const barFillMat = new THREE.MeshBasicMaterial({ color: 0x8a7a2a, transparent: true, depthWrite: false });
const barFill = new THREE.Mesh(barFillGeo, barFillMat); barFill.position.set(-1.1, 0, 0.01);
const bar = new THREE.Group(); bar.add(barBack, barFill); bar.visible = false; bar.renderOrder = 4; bar.name = 'mowe-gunkbar'; scene.add(bar);
barBack.renderOrder = 4; barFill.renderOrder = 5;
let barK = -1;
const gunkBarTick = (on, gunk, cough) => {
  if (bar.visible !== on) bar.visible = on;

  if (!on) { barK = -1; return; }
  const k = Math.round(gunk * 100);
  if (k !== barK) {
    barK = k; barFill.scale.x = Math.max(0.001, k / 100);

    barFillMat.color.setHex(k > 66 ? 0x8a7a2a : k > 33 ? 0x9aa63a : 0x5fd08a);   // sludge -> lime -> clean green
  }
  barBack.material.color.setHex(cough ? 0x16603c : 0x1b1b24);
};
// The boss bar, top centre: bossbar.js (owner: a giant Fallout-style health meter).
function clockTick() { bossBarTick(snap); }
function beamsTick(t) {
  const track = snap?.lane;
  lane.visible = !!track;
  if (track) {
    const len = track.length + track.radius;
    lane.scale.set(track.radius*2,1,len);
    lane.rotation.y = snap.yaw;
    lane.position.set(snap.x-Math.sin(snap.yaw)*len/2,.09,snap.z-Math.cos(snap.yaw)*len/2);
    lane.material.color.setHex(track.locked ? 0xff3420 : 0xffba18);
    laneTex.repeat.y = len / 2;
  }
  const L = snap?.kind === 'boss' && snap.phase === 'hunt' ? snap.laser : null;
  for (let i = 0; i < beams.length; i++) {
    const m = beams[i], psi = L?.yaws?.[i];
    if (psi == null) { m.visible = false; continue; }
    const fire = L.st === 1, w = BOSS.LASER_HALF * 2, len = BOSS.LASER_LEN;
    m.visible = true; m.rotation.y = psi; m.scale.set(w, 1, len);
    m.position.set(tgt.x - Math.sin(psi) * (0.8 + len / 2), 0.12, tgt.z - Math.cos(psi) * (0.8 + len / 2));
  }
  if (L) { beamMat.color.setHex(L.st === 1 ? 0xffe0d0 : L.lock ? 0xff2a1a : 0xffbb13); beamMat.opacity = L.st === 1 ? 0.95 : L.lock ? 0.74 : 0.48; }
}

// The scan line: its sensor to its target, while it hunts (one Line, two points, updated in place).
  const scanGeo = new THREE.BufferGeometry(); scanGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const scanMat = new THREE.LineBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.85, depthTest: false });
  const scan = new THREE.Line(scanGeo, scanMat); scan.visible = false; scan.frustumCulled = false; scan.renderOrder = 3; scan.name = 'mowe-scan'; scene.add(scan);

  // The shed door: a quad on the shed's front that rattles through the build-up.
  const door = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), mat(0x8a8f98, { side: THREE.DoubleSide }));
  door.position.set(BOSS.SHED.x + 2.2, 1.1, BOSS.SHED.z); door.rotation.y = Math.PI / 2; door.visible = false; door.name = 'mowe-door'; scene.add(door);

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
  let lastRev = false, lastEdge = false;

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

  let snap = null, tgt = { x: 0, z: 0, yaw: 0 }, meId = null, hunted = false, smokeT = 0, postOn = false, lastGunk = 1, splats = 0, happyT = 0, joyT = 0;
  let scanTarget = () => null;
  const cur = { x: 0, z: 0, yaw: 0 };
  const isBoss = () => snap?.kind === 'boss';

  function smoke(n = 18, tint = SMOKE, upV = 3) {
    if (!confetti) return;
    const bx = Math.sin(cur.yaw), bz = Math.cos(cur.yaw);   // the rear (+z local)
    confetti.burst(cur.x + bx * 1.3 * size, 1.2 * size, cur.z + bz * 1.3 * size, { n, secs: 1.6, speed: 1.4, up: upV, tint });
  }
  // The ground shakes for a Rat within `reach` m of (x, z): main.js moves the eye by `shake` (never in a headset, never
  // with Reduce Motion on).
  let earAt = null;
  const kick = (k, x, z, reach) => { if (!earAt) return; const d = Math.hypot(earAt.x - x, earAt.z - z); if (d < reach) shake = Math.max(shake, k * (1 - d / reach)); };
  const slot = id => { for (const f of flying) if (f.id === id) return f; return null; };
  // The round warnings and the clumps, from the snapshot. No allocation: the instances are rewritten in place.
  function zonesTick(dt, calm) {
    const fight = isBoss() && snap.phase === 'hunt', sp = fight ? snap.spin : null, shots = fight ? snap.shots : null;
    let n = 0; inZone = false;
    if (sp) {
      mark(n++, cur.x, cur.z, sp.r, 0.1, sp.on ? RED_C : AMBER_C);
      mark(n++, cur.x, cur.z, sp.on ? sp.r : sp.r * Math.max(0.08, sp.k ?? 0), 0.11, sp.on ? HOT_C : RED_C);
      if (earAt && Math.hypot(earAt.x - cur.x, earAt.z - cur.z) <= sp.r) inZone = true;
    }
    for (const f of flying) f.seen = false;
    if (!fight) for (const f of flying) f.id = 0;   // the fight is over: what was in the air just goes, no bursts over the jingle
    let fired = false;
    if (shots) for (const sh of shots) {
      let f = slot(sh[0]);
      if (!f) { f = slot(0); if (!f) continue; f.id = sh[0]; f.ox = cur.x; f.oz = cur.z; f.x = sh[1]; f.z = sh[2]; f.t = sh[3]; f.T = sh[4] || 1; if (!fired) { fired = true; SFX.lobFire?.(); } }
      else if (Math.abs(f.t - sh[3]) > 0.2) f.t = sh[3];
      f.seen = true;
    }
    let c = 0;
    for (const f of flying) {
      if (!f.id) continue;
      f.t = Math.max(0, f.t - dt);
      if (!f.seen) {   // the server says it came down (a clump still listed in a stalled snapshot waits on the ground)
        f.id = 0;
        confetti?.burst(f.x, 0.4, f.z, { n: 9, secs: 1.1, speed: 3.2, up: 4.5, tint: 0x66752a });
        const d = earAt ? Math.hypot(earAt.x - f.x, earAt.z - f.z) : 99;
        if (d < 30) SFX.thud?.(Math.max(0.25, 1 - d / 30));
        kick(0.3, f.x, f.z, 8);
        continue;
      }
      const u = Math.max(0, Math.min(1, 1 - f.t / f.T));
      mark(n++, f.x, f.z, FIGHT.LOB_R, 0.1, MUD_C);
      mark(n++, f.x, f.z, FIGHT.LOB_R * Math.max(0.08, u), 0.11, u > 0.75 ? RED_C : AMBER_C);
      if (earAt && Math.hypot(earAt.x - f.x, earAt.z - f.z) <= FIGHT.LOB_R) inZone = true;
      v3.set(f.ox + (f.x - f.ox) * u, 1.6 * size * (1 - u) + 0.3 + 11 * u * (1 - u), f.oz + (f.z - f.oz) * u);
      q4.setFromAxisAngle(sc3.set(0.6, 0.3, 0.74), calm ? 0 : u * 9 + f.id); sc3.set(1, 0.8, 1);
      clumps.setMatrixAt(c++, m4.compose(v3, q4, sc3));
    }
    marks.count = n; marks.visible = n > 0;
    if (n) { marks.instanceMatrix.needsUpdate = true; if (marks.instanceColor) marks.instanceColor.needsUpdate = true; }
    clumps.count = c; clumps.visible = c > 0;
    if (c) clumps.instanceMatrix.needsUpdate = true;
  }

  return {
    get splats() { return splats; },   // fb4-tools: how many gunk slaps have played (scripts read it under ?debug as rr.mowe.splats)
    root,
    get model() { return kit.body; },
    // The server's mower snapshot (mowe.js moweSnap) or null/undefined; me: your player id (the hunt's edge pulse).
    update(s, me = null, crewColor = null) {
      const was = snap; snap = s || null; meId = me;
      const upd = snap?.kind === 'update';   // round 12 #5a: the boss morning before the warn: only the near lanes' stripes
      if (!snap || upd) {
        root.visible = false; hazLanes.visible = upd; scan.visible = false; door.visible = false;
        for (const b of beams) b.visible = false;
        for (const f of flying) f.id = 0;
        marks.visible = clumps.visible = false; shake = 0; size = 1; root.scale.setScalar(1);
        gunkBarTick(false, 0, false);
        if (edge) edge.style.opacity = '0';
        if (amber) amber.style.opacity = '0';
        hunted = false;
        if (was && was.kind !== 'update') stopSound(true);
        return;
      }
      const boss = isBoss(), tame = snap.kind === 'tame';
      root.visible = !(boss && snap.out === 'gone') && !(tame && snap.phase === 'done') && !(!boss && !tame && snap.phase === 'done');
      // the boss's parts
      kit.update(snap,crewColor);
      hazLanes.visible = boss && snap.phase === 'warn';
      if (amber && !(boss && snap.phase === 'warn')) amber.style.opacity = '0';
      door.visible = boss && snap.phase === 'warn';   // the shed's roller door is up for the build-up
      scan.visible = boss && snap.phase === 'hunt' && snap.target != null && snap.target !== meId && snap.mode === 'rev' && !snap.lane?.locked;   // the charge's lock-on (the laser draws its own strips)
      gunkBarTick(boss && snap.phase === 'hunt' && (!camera || Math.hypot(camera.position.x-snap.x,camera.position.z-snap.z)>9), snap.gunk ?? 0, !!snap.cough);
      // A chunk came off: a wet slap. fb4-tools (fb3-rev): counted from the last slap, not the last snapshot, so a solo Rat on the
      // base nozzle (about 0.008 a snapshot, under the 0.019 step) hears it too. Joining mid-fight or gunk growing back resets it.
      if (boss && snap.phase === 'hunt') {
        if (was?.kind !== 'boss' || snap.gunk > lastGunk) lastGunk = snap.gunk;
        else if (snap.gunk < lastGunk - 0.019) { splats++; SFX.gunkSplat?.(); lastGunk = snap.gunk; }
      } else lastGunk = 1;

      const wasHunted = hunted;
      hunted = boss && snap.phase === 'hunt' && snap.target != null && snap.target === meId;
      edgeEl();
      // what it has just begun (the snapshot's mode changed): the blades' whine, the wind-up's chug, the roar
      if (boss && snap.phase === 'hunt' && was?.kind === 'boss' && snap.mode !== was.mode) {
        if (snap.mode === 'spinup') SFX.bladeUp?.(snap.enraged ? 1.15 : 1);
        else if (snap.mode === 'spin') { SFX.bladeOut?.(); kick(0.35, snap.x, snap.z, 14); }
        else if (snap.mode === 'lob') { engine?.cough?.(); smoke(4, BLACK, 5); }
        else if (snap.mode === 'roar') { SFX.moweRoar?.(snap.stage >= 3 ? 1 : 0.75); smoke(26, BLACK, 7); kick(0.5, snap.x, snap.z, 70); }
      }
      tgt.x = snap.x; tgt.z = snap.z; tgt.yaw = snap.yaw ?? -Math.PI / 2;   // in place: no per-frame allocation
      if (!was || was.kind !== snap.kind) { cur.x = tgt.x; cur.z = tgt.z; cur.yaw = tgt.yaw; }
      // sound: the boss loop through the fight (it stops dead on a win and fades on a loss), the engine while it runs
      const fighting = boss && snap.phase === 'hunt';
      const droning = boss && snap.phase === 'warn';   // round 12 #5a: the loop's low drone under the warn's beeps
      if (fighting || droning) { loop ??= SFX.bossLoop(); loop.set(fighting && snap.stage >= 3 ? 'hunt3' : fighting && snap.stage === 2 ? 'hunt2' : snap.phase); }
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
    stamp(on, text = BOSS_LINES.stamp) {
      if (typeof document === 'undefined') return;
      let el = document.getElementById('mowe-stamp');
      if (!el) {
        el = document.createElement('div'); el.id = 'mowe-stamp';
        el.style.cssText = 'position:fixed;left:50%;top:42%;z-index:40;pointer-events:none;text-align:center;opacity:0;transform:translate(-50%,-50%) rotate(-8deg);'
          + 'transition:opacity .2s;font:900 clamp(40px,8vw,100px)/1 system-ui,sans-serif;letter-spacing:.04em;color:#d0202a;border:.09em solid #d0202a;'
          + 'border-radius:.08em;padding:.06em .3em;background:rgba(255,250,235,.85);box-shadow:0 .05em .3em rgba(0,0,0,.35);white-space:nowrap';
        document.body.appendChild(el);
      }
      if (on) el.textContent = text;
      // Council round 14 #4b: off in one step (no 0.2 s fade), so the line queued after it (the thanks)
      // never draws over a fading stamp (pt9-C: toast 0.32 + mowe-stamp 1.00).
      if (!on) { el.style.transition = 'none'; el.style.opacity = '0'; if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = 'opacity .2s'; })); }
      else el.style.opacity = '1';
      const r = -8;
      if (on) el.animate?.([{ transform: `translate(-50%,-50%) rotate(${r * 1.5}deg) scale(2.4)`, opacity: 0 }, { transform: `translate(-50%,-50%) rotate(${r}deg) scale(0.94)`, opacity: 1, offset: 0.55 },
        { transform: `translate(-50%,-50%) rotate(${r}deg) scale(1)`, opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' });
      if (on) el.style.transform = `translate(-50%,-50%) rotate(${r}deg)`;
    },
    get hunted() { return hunted; },
    // How hard the ground is shaking where I stand (0..0.5): main.js moves the eye, and skips it for Reduce Motion and a headset.
    get shake() { return shake; },
    get size() { return size; },
    // Round 12 #5d: the MOW-E post shows on a pet day (crew snapshot moweWhistle > 0). Round 13 #5a: the whistle hangs on
    // it while it's there (onPost), or on a mate's lanyard (carrier: their id; you carry yours out of view).
    setPost(on, onPost = on, carrier = null) { postOn = !!on; postWhistle.visible = !!onPost; whistleBy = carrier; },
    // Where the scan line points: fn(id) → { x, z } of that Rat (main.js knows where everyone is).
    setTargets(fn) { scanTarget = fn; },
    tick(dt, t = 0, ear = null) {
      clockTick(); beamsTick(t);
      earAt = ear; shake = shake < 0.004 ? 0 : shake * Math.exp(-dt * 7);
      zonesTick(dt, !!SET.get().reduceMotion);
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
      const calm = SET.get().reduceMotion;
      if (happy && !calm) happyT += dt; else happyT = 0;
      root.position.set(cur.x, happy ? Math.abs(Math.sin(happyT * 7)) * 0.35 : 0, cur.z); root.rotation.set(0, cur.yaw + (happy ? happyT * 6 : 0), 0, 'YXZ');
      // the boss swells as it comes out of the shed and with each stage; clean, it shrinks back to the pet's size
      { const want = boss ? snap.size ?? 1 : 1; if (size !== want) { size += (want - size) * Math.min(1, dt * 2.5); if (Math.abs(want - size) < 0.004) size = want; root.scale.setScalar(size); } }
      if (bar.visible) { bar.position.set(cur.x, 3.3 * size, cur.z); if (camera) bar.quaternion.copy(camera.quaternion); }
      if (happy && confetti && (joyT -= dt) <= 0) { joyT = 0.35; confetti.burst(cur.x, 1.8, cur.z, { n: 6, secs: 1.2, speed: 2.2, up: 4, tint: 0xffd23f }); }   // sparkles
      const moving = !!snap.moving;
      const near = ear && Math.hypot(ear.x-cur.x, ear.z-cur.z) < 6;
      const focus = boss && snap.target != null ? scanTarget(snap.target) : near && !boss ? ear : null;
      kit.animate(snap,dt,t,focus,near,calm);
      if (boss) {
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
        { const on = hunted || inZone; if (edge && (on || lastEdge)) { lastEdge = on; edge.style.opacity = !on ? '0' : calm ? '0.8' : String(0.55 + 0.45 * Math.abs(Math.sin(t * (inZone ? 11 : 6)))); } }
        if (snap.phase === 'hunt') {
          if (snap.mode === 'charge' && snap.moving) kick(0.14, cur.x, cur.z, 10);
          if (snap.spin?.on) kick(0.3, cur.x, cur.z, 12);
          // the stacks smoke harder with each stage
          if ((snap.stage ?? 1) >= 2 && (stackT -= dt) <= 0) { stackT = snap.enraged ? 0.22 : 0.6; confetti?.burst(cur.x + Math.sin(cur.yaw) * 0.6 * size, 3.2 * size, cur.z + Math.cos(cur.yaw) * 0.6 * size, { n: snap.enraged ? 2 : 1, secs: 1.4, speed: 0.9, up: 3.5, tint: snap.enraged ? BLACK : SMOKE }); }
        }
        // The tell: a rev puff (two smoke sprites) just before each charge.
        if (!!snap.rev !== lastRev) { lastRev = !!snap.rev; if (lastRev) { smoke(2, BLACK, 4); engine?.cough?.(); } }
        // the build-up's beeps: every 2.0 s at 15 s left, every 0.4 s at the end
        if (snap.phase === 'warn') {
          const u = 1 - Math.max(0, snap.t ?? 0) / BOSS.WARN, gap = 2.0 - 1.6 * u;
          if ((beepT -= dt) <= 0) { beepT = gap; SFX.horn('mower'); }
        } else beepT = 0;
      }
      // the engine: louder near the listener (ear: { x, z }), pitch with how hard it's working
      if (engine) {
        const d = ear ? Math.hypot(ear.x - cur.x, ear.z - cur.z) : 30;
        const speed01 = !moving ? 0 : boss ? (snap.phase === 'hunt' ? 1 : snap.phase === 'tamed' ? 0.45 : 0.7) : 0.55;
        engine.set(speed01, d, boss && (!!snap.stall || !!snap.rage), !boss);
      }
    },
  };
}
