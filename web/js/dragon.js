// fb4 dragon: the daily dragon cameo, drawn (the rules, the path and the timing: dragonrules.js; the server picks the
// moment and sends { t: 'dragon' }). A chubby green dragon with wings far too small for it, googly eyes and its tongue
// out wobbles across the sky in front of the crew, does one lazy loop and hiccups two puffs of smoke.
// Xbox: built from one shared low-poly sphere and cone (about 2,000 triangles, 7 materials, no lights, no shadows)
// only when a fly-by starts, and every geometry and material is disposed of when it ends. Nothing runs between passes.
import * as THREE from 'three';
import { DRAGON, dragonPose, hiccupsIn } from './dragonrules.js';

const COL = { body: 0x7cc242, belly: 0xf6e27a, wing: 0xff9a3c, tongue: 0xff6f91, eye: 0xffffff, pupil: 0x111111, smoke: 0xbfbfbf };
const SIZE = 1.9;       // the whole model's scale: about 6 m nose to tail
const WAIT_MAX = 10;    // s a fly-by waits for this Rat's full-screen moment (a story card, a camera) to end, then drops

// held(): something has this Rat's whole screen (main.js). honk(pan) / hic(pan): the sounds. say(line): the side feed.
// now(): wall-clock ms. The pass runs on it, not on the frame dt (main.js caps dt at 50 ms, so a slow Xbox frame
// would stretch the pass and put it out of step with the rest of the crew).
export function createDragon({ scene, camera, held = () => false, honk = () => {}, hic = () => {}, now = () => performance.now() }) {
  let run = null;   // { ev, t, wait, build, honked }
  let freed = 0;    // geometries + materials the last pass gave back (scripts/flows.mjs checks it)

  function build() {
    const sphere = new THREE.SphereGeometry(1, 10, 7), cone = new THREE.ConeGeometry(1, 1, 7);
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0.15, 0.25, 0.75, 0, -0.55, 0, 0, 0, 0.75, 0, -0.55, 0.35, -0.1, -0.6], 3));
    wingGeo.computeVertexNormals();
    const lam = c => new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.35) });   // lifted: a cartoon, not a lit shape
    const mats = { body: lam(COL.body), belly: lam(COL.belly), wing: lam(COL.wing), tongue: lam(COL.tongue),
      eye: new THREE.MeshBasicMaterial({ color: COL.eye }), pupil: new THREE.MeshBasicMaterial({ color: COL.pupil }),
      smoke: new THREE.MeshBasicMaterial({ color: COL.smoke, transparent: true, opacity: 0, depthWrite: false }) };
    mats.wing.side = THREE.DoubleSide;
    const root = new THREE.Group(), body = new THREE.Group();
    root.name = 'dragon';
    root.add(body); body.scale.setScalar(SIZE);
    const part = (geo, mat, [x, y, z], [sx, sy, sz], parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.frustumCulled = false; parent.add(m); return m; };
    // Nose to -z. The tum, the belly patch, the big round head, the snout.
    part(sphere, mats.body, [0, 0, 0], [1.15, 1.05, 1.45]);
    part(sphere, mats.belly, [0, -0.32, -0.3], [0.92, 0.8, 1.12]);
    const head = new THREE.Group(); head.position.set(0, 0.85, -1.35); body.add(head);
    part(sphere, mats.body, [0, 0, 0], [0.82, 0.76, 0.8], head);
    part(sphere, mats.body, [0, -0.22, -0.62], [0.55, 0.38, 0.5], head);
    // The googly eyes, far too big, on top; the pupils roll about (tick).
    const pupils = [];
    for (const s of [-1, 1]) {
      part(sphere, mats.eye, [s * 0.42, 0.45, -0.38], [0.4, 0.42, 0.36], head);
      pupils.push(part(sphere, mats.pupil, [s * 0.59, 0.49, -0.71], [0.16, 0.17, 0.16], head));
      part(cone, mats.wing, [s * 0.42, 0.62, 0.2], [0.11, 0.42, 0.11], head).rotation.set(-0.4, 0, s * -0.35);   // stubby horns
    }
    // The tongue hangs out of the side of its grin.
    const tongue = part(sphere, mats.tongue, [0.16, -0.5, -0.95], [0.14, 0.06, 0.34], head);
    // Tiny wings (the joke: they are a quarter of the size they'd need), flapping like mad.
    const wings = [-1, 1].map(s => { const w = new THREE.Mesh(wingGeo, mats.wing); w.frustumCulled = false; w.position.set(s * 0.8, 0.75, -0.2); w.scale.set(s * 1.1, 1.1, 1.1); body.add(w); return w; });
    // Stubby legs dangling, the tail, three back spikes.
    const legs = [[-0.55, -0.85, -0.65], [0.55, -0.85, -0.65], [-0.6, -0.8, 0.6], [0.6, -0.8, 0.6]].map(p => part(sphere, mats.body, p, [0.26, 0.34, 0.26]));
    const tail = new THREE.Group(); tail.position.set(0, -0.1, 1.3); body.add(tail);
    part(cone, mats.body, [0, 0, 0.75], [0.42, 1.7, 0.42], tail).rotation.x = Math.PI / 2 + 0.25;
    part(cone, mats.wing, [0, -0.2, 1.65], [0.28, 0.4, 0.12], tail).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) part(cone, mats.wing, [0, 1.02 - i * 0.12, -0.45 + i * 0.5], [0.14, 0.32, 0.14]);
    // Two hiccup puffs, three balls each, out of the snout.
    const puffs = [0, 1, 2].map(i => part(sphere, mats.smoke, [0, 0, 0], [0.01, 0.01, 0.01], root));
    scene.add(root);
    let n = 0; root.traverse(o => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    return { root, body, head, pupils, tongue, wings, legs, tail, puffs, mats, geos: [sphere, cone, wingGeo], tris: n, puffT: -1 };
  }

  function dispose() {
    const b = run?.build;
    if (b) { scene.remove(b.root); for (const g of b.geos) g.dispose(); for (const m of Object.values(b.mats)) m.dispose(); freed = b.geos.length + Object.keys(b.mats).length; }
    run = null;
  }

  const tmp = new THREE.Vector3();
  const panOf = b => { tmp.copy(b.root.position).applyMatrix4(camera.matrixWorldInverse); return Math.max(-1, Math.min(1, tmp.x / 40)); };

  function fly(ev) {
    dispose();
    run = { ev: { x: +ev.x || 0, z: +ev.z || 0, y: 0, dir: ev.dir < 0 ? -1 : 1 }, t: 0, at: now(), build: null, honked: 0, onStart: ev.onStart };
  }

  function tick(dt) {
    if (!run) return;
    if (!run.build) {
      if (held()) { if (now() - run.at > WAIT_MAX * 1000) run = null; return; }
      run.build = build(); run.at = now() - Math.min(1.5, (now() - run.at) / 1000) * 1000;   // a short wait (under 1.5 s) is caught up
      run.onStart?.();
    }
    const b = run.build, t0 = run.t, t = (run.t = (now() - run.at) / 1000);
    const p = dragonPose(run.ev, t);
    if (!p.live) { dispose(); return; }
    b.root.position.set(p.x, p.y, p.z);
    b.root.rotation.set(0, p.heading, 0);
    b.body.rotation.set(p.pitch, 0, p.roll, 'YXZ');
    const flap = Math.sin(t * Math.PI * 2 * 6.5);
    b.wings[0].rotation.z = -0.75 - 0.6 * flap; b.wings[1].rotation.z = 0.75 + 0.6 * flap;   // held up, so they show side-on too
    b.body.position.y = flap * 0.08;                         // each flap heaves the tum up a little
    // It gawps at the crew as it goes (its head turns to them, so the face shows), with a dopey waggle.
    const cx = run.ev.x - p.x, cz = run.ev.z + 6 - p.z, ch = Math.cos(p.heading), sh = Math.sin(p.heading);
    const lx = cx * ch - cz * sh, lz = cx * sh + cz * ch, look = Math.max(-1.3, Math.min(1.3, Math.atan2(-lx, -lz)));
    b.head.rotation.set(-0.2 + Math.sin(t * 2.3) * 0.12, look + Math.sin(t * 1.7) * 0.2, Math.sin(t * 3.1) * 0.18);
    b.tongue.rotation.y = Math.sin(t * 9) * 0.5;
    for (let i = 0; i < 2; i++) b.pupils[i].position.set((i ? 0.59 : -0.59) + Math.sin(t * (7 + i * 3)) * 0.07, 0.49 + Math.cos(t * (5 + i * 4)) * 0.09, -0.71);   // googly: each rolls its own way
    for (let i = 0; i < 4; i++) b.legs[i].rotation.x = Math.sin(t * 8 + i) * 0.5;
    b.tail.rotation.y = Math.sin(t * 4) * 0.35;
    // The honk-roar as it swings in (and a smaller one on the way out), the hiccups.
    if (run.honked === 0 && t > 1.0) { run.honked = 1; honk(panOf(b), 1); }
    if (run.honked === 1 && t > DRAGON.PASS * 0.86) { run.honked = 2; honk(panOf(b), 0.55); }
    if (hiccupsIn(t0, t)) {
      b.puffT = 0; hic(panOf(b)); b.body.position.y += 0.4;
      b.root.updateMatrixWorld(true); b.puffAt = new THREE.Vector3(0, -0.2, -1.2).applyMatrix4(b.head.matrixWorld);
    }
    if (b.puffT >= 0) {
      const k = (b.puffT += dt) / 1.4;
      if (k >= 1) { b.puffT = -1; b.mats.smoke.opacity = 0; for (const m of b.puffs) m.scale.setScalar(0.01); }
      else {
        b.mats.smoke.opacity = 0.85 * (1 - k);
        b.puffs.forEach((m, i) => { m.position.set(b.puffAt.x + (i - 1) * 0.9 * k, b.puffAt.y + k * 1.6 + i * 0.3, b.puffAt.z); m.scale.setScalar((0.6 + i * 0.25) * (0.5 + 1.8 * k)); });
      }
    }
  }

  return { fly, tick, dispose, get on() { return !!run; }, get live() { return !!run?.build; }, get tris() { return run?.build?.tris ?? 0; }, get t() { return run?.t ?? 0; }, get freed() { return freed; } };
}
