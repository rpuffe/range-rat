// The Rat Shack's stage: the room as its own THREE.Scene and camera, drawn by the game's renderer INSTEAD of the range
// while you are inside (views/shack.js), so the range costs nothing then and this costs nothing the rest of the time.
// Fetched (a dynamic import) the first time a Rat walks up to the cabin, and built once, in an idle moment.
//
//   set.js     the room: one merged, light-baked mesh and one mesh of painted faces (the atlas), rebuilt on a change
//   signs.js   paints the atlas canvas
//   here       the few things that move: the fridge door, the TV picture, the bell, the dart and putt balls, the
//              aiming ring and power needle, the cabinet's pointer, the fish. Each is one small mesh, shown when needed.
//
// The room is unlit: its light is baked into vertex colours. The two lights below exist only for visiting crewmates
// (their avatars are lit materials); they cost the room's own shaders nothing. No shadow maps, no post-processing.
// tick allocates nothing.
import * as THREE from 'three';
import { WALL, AT, isOn, lookKey, lockerZ } from './rules.js';
import { buildSet, cabinetSlot } from './set.js';
import { paintAtlas } from './signs.js';
import { ATLAS, ATLAS_SIZE, TV_STEP, uvOf } from './atlas.js';
import { TV_CHANNELS } from './words.js';
import { DARTS, rollEase } from './games.js';

const BG = 0x1a130e;

export function createStage({ low = false, fov = 70 } = {}) {
  const scene = new THREE.Scene(); scene.name = 'rat-shack'; scene.background = new THREE.Color(BG);
  const camera = new THREE.PerspectiveCamera(fov, 16 / 9, 0.05, 40);
  camera.rotation.order = 'YXZ';
  const room = new THREE.Group(); scene.add(room);
  scene.add(new THREE.HemisphereLight(0xfff0d8, 0x7a5a40, 1.25));
  { const lamp = new THREE.DirectionalLight(0xffe2b4, 1.5); lamp.position.set(-2, 6, 1.5); scene.add(lamp); }
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = ATLAS_SIZE;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = !low; tex.minFilter = low ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; tex.anisotropy = low ? 1 : 4;
  const SOLID = new THREE.MeshBasicMaterial({ vertexColors: true }), SIGN = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true });
  const tvTex = tex.clone(); { const [, , w, h] = ATLAS.tv0; tvTex.repeat.set(w / ATLAS_SIZE, h / ATLAS_SIZE); }
  const TVMAT = new THREE.MeshBasicMaterial({ map: tvTex }), PLAIN = new THREE.MeshBasicMaterial({ color: 0xffffff }), GOLD = new THREE.MeshBasicMaterial({ color: 0xffd24a }), RED = new THREE.MeshBasicMaterial({ color: 0xe04e37 });

  let solid = null, signs = null, at = {}, setKey = '', atlasKey = '', data = null, calm = false;
  // The movers. Built once; placed (or rebuilt, the fridge door) when the set is.
  const door = new THREE.Group(); room.add(door);
  let doorBody = null, doorFace = null, doorOpen = 0, doorWant = 0;
  const tv = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), TVMAT); tv.visible = false; room.add(tv);
  let chan = 0, chanT = 0;
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, low ? 8 : 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), GOLD); room.add(bell);
  let bellT = -1;
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0214 * 1.7, low ? 6 : 10, low ? 4 : 8), PLAIN, DARTS.BALLS + 1); balls.frustumCulled = false; room.add(balls);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.035, 0.05, low ? 10 : 18), RED); ring.visible = false; room.add(ring);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.14), RED); needle.visible = false; room.add(needle);
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 6), GOLD); pointer.rotation.x = Math.PI; pointer.visible = false; room.add(pointer);
  const fishGeo = new THREE.SphereGeometry(0.05, 6, 4); fishGeo.scale(1.6, 0.8, 0.45);
  const fish = new THREE.InstancedMesh(fishGeo, new THREE.MeshBasicMaterial({ color: 0xff9a3a }), low ? 4 : 7); fish.visible = false; fish.frustumCulled = false; room.add(fish);
  const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Qn = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), S0 = new THREE.Vector3(0, 0, 0), EU = new THREE.Euler();
  const putBall = (i, x, y, z, on = true) => { M4.compose(V.set(x, y, z), Qn.identity(), on ? S1 : S0); balls.setMatrixAt(i, M4); balls.instanceMatrix.needsUpdate = true; };
  // Flights: a dart ball in the air (from, to, t), the putt ball rolling.
  const darts = Array.from({ length: DARTS.BALLS }, () => ({ on: false, t: 1, fx: 0, fy: 0, fz: 0, tx: 0, ty: 0, tz: 0, stick: true }));
  const putt = { t: 1, secs: 1, from: 0, to: 0, sunk: false, rest: 0 };
  // The inspect camera: null (follow the Rat) or a pose it glides to.
  const insp = { on: false, k: 0, px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0 }, eye = new THREE.Vector3(), look = new THREE.Vector3();

  function rebuildDoor() {
    for (const m of [doorBody, doorFace]) if (m) { door.remove(m); m.geometry.dispose(); }
    doorBody?.material.dispose();
    const F = at.fridge; if (!F) return;
    doorBody = new THREE.Mesh(new THREE.BoxGeometry(F.w, F.h, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(F.c).multiplyScalar(0.72) }));
    doorBody.position.set(F.w / 2, F.h / 2, -0.025);
    const face = new THREE.PlaneGeometry(F.w - 0.04, F.h - 0.04), uv = uvOf('fridge'), U = face.attributes.uv;
    for (let i = 0; i < U.count; i++) U.setXY(i, uv.u0 + (uv.u1 - uv.u0) * U.getX(i), uv.v0 + (uv.v1 - uv.v0) * U.getY(i));
    face.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(U.count * 3).fill(0.78), 3));
    doorFace = new THREE.Mesh(face, SIGN); doorFace.rotation.y = Math.PI; doorFace.position.set(F.w / 2, F.h / 2, -0.052);
    door.add(doorBody, doorFace); door.position.set(F.x, F.y, F.z);
  }
  function place() {
    rebuildDoor();
    const T = at.tv; tv.scale.set(T.w, T.h, 1); tv.position.set(T.x + 0.004, T.y, T.z); tv.rotation.y = T.ry;
    bell.position.set(at.bell.x, at.bell.y, at.bell.z);
    fish.visible = !!at.tank;
    for (let i = 0; i < DARTS.BALLS; i++) { darts[i].on = false; putBall(i, 0, -1, 0, false); }
    putt.t = 1; putt.rest = at.green.x0; putBall(DARTS.BALLS, at.green.x0, at.green.y, at.green.z);
    ring.position.z = at.darts.z + 0.004;
    needle.position.set(at.green.ruler.x0, 0.06, at.green.ruler.z);
  }

  // d: { look, s, up, book, players, facts, cards, cabinet, photos, badges }. Rebuild what changed; cheap when nothing did.
  function sync(d) {
    data = d;
    const sk = lookKey(d.look) + '|' + (d.cards ?? []).map(c => (c ? `${c.color}:${c.decor.join('')}:${+!!c.hat}` : '-')).join(',') + '|' + (d.cabinet ?? []).map(c => c.id).join(',') + '|' + (d.badges ?? []).join(',');
    let rebuilt = false;
    if (sk !== setKey) {
      setKey = sk;
      for (const m of [solid, signs]) if (m) { room.remove(m); m.geometry.dispose(); }
      const r = buildSet(d.look, d);
      solid = new THREE.Mesh(r.solid, SOLID); signs = new THREE.Mesh(r.signs, SIGN); at = r.at;
      solid.matrixAutoUpdate = signs.matrixAutoUpdate = false; room.add(solid, signs);
      place(); rebuilt = true;
    }
    const late = d.s?.shiftSecs > 0 && (d.s.shiftT ?? 0) / d.s.shiftSecs > 0.72;
    const ak = sk + '|' + d.bookKey + '|' + +late + '|' + (d.facts?.crewSize ?? 1) + '|' + JSON.stringify((d.cards ?? []).map(c => c && [c.name, c.here, c.kit, c.feats, c.best]));
    if (ak !== atlasKey) { atlasKey = ak; paintAtlas(canvas, d); tex.needsUpdate = true; tvTex.needsUpdate = true; }
    return rebuilt;
  }

  // Where the camera stands to look closely at something. kind: a rules.js spot kind; i: which one.
  function poseFor(kind, i = 0) {
    const E = WALL.E, W = WALL.W, S = WALL.S, out = (px, py, pz, tx, ty, tz) => ({ px, py, pz, tx, ty, tz });
    if (kind === 'board') {
      const B = AT.BOARD;
      if (i <= 0) return out(W + 1.25, B.y, B.z, W, B.y, B.z);
      const k = i - 1, u = (132 + (k % 3) * 252) / 768, v = (160 + Math.floor(k / 3) * 228) / 512, z = B.z - (u - 0.5) * B.w, y = B.y + (0.5 - v) * B.h;
      return out(W + 0.62, y, z, W, y, z);
    }
    if (kind === 'locker') return out(E - AT.LOCKERS.d - 1.0, 1.15, lockerZ(i), E, 1.12, lockerZ(i));
    if (kind === 'cabinet') { const p = cabinetSlot(i); return out(p.x - 0.78, p.y + 0.06, p.z, p.x, p.y - 0.02, p.z); }
    if (kind === 'photos') { const P = AT.PHOTOS, pw = (P.x1 - P.x0) / 3, x = P.x0 + (i % 3 + 0.5) * pw, y = P.y + (i < 3 ? 0.36 : -0.36); return out(x, y, S + 0.95, x, y, S); }
    if (kind === 'sign') { const z = (AT.STALL.z0 + WALL.N) / 2 - 0.25; return out(AT.STALL.x1 + 0.85, 1.6, z, AT.STALL.x1, 1.6, z); }
    if (kind === 'swatch') { const z = i ? AT.WORK.z1 - 0.5 : AT.WORK.z0 + 0.5; return out(E - 1.0, 1.55, z, E, 1.55, z); }
    return null;
  }

  return {
    scene, camera,
    get at() { return at; }, get data() { return data; }, get ready() { return !!solid; },
    sync, poseFor,
    enter(aspect, isCalm) { calm = !!isCalm; camera.aspect = aspect; camera.updateProjectionMatrix(); insp.on = false; insp.k = 0; pointer.visible = false; },
    exit() { ring.visible = needle.visible = pointer.visible = false; insp.on = false; },
    // Look closely at a pose (poseFor), or null to give the camera back. mark: the cabinet slot to point at.
    inspect(p, mark = -1) {
      insp.on = !!p;
      if (p) Object.assign(insp, p);
      pointer.visible = mark >= 0;
      if (mark >= 0) { const c = cabinetSlot(mark); pointer.position.set(c.x, c.y + 0.36, c.z); }
    },
    get inspecting() { return insp.on; },
    // A dart ball leaves the hand for (x, y) on the south wall. stick: it hit the board.
    dart(i, from, x, y, stick) { const d = darts[i]; d.on = true; d.t = 0; d.fx = from.x; d.fy = from.y; d.fz = from.z; d.tx = x; d.ty = y; d.tz = at.darts.z; d.stick = stick; },
    clearDarts() { for (let i = 0; i < DARTS.BALLS; i++) { darts[i].on = false; putBall(i, 0, -1, 0, false); } },
    putt(r) { putt.t = 0; putt.secs = r.secs; putt.from = at.green.x0; putt.to = r.stop; putt.sunk = r.sunk; },
    get putting() { return putt.t < 1; },
    ringBell() { bellT = 0; },
    // Every frame while inside. pose: the Rat's eye in room metres { x, y, z, quat }; st: { on (the switch bits), aim
    // ({ x, y } on the darts wall, or null), power (0..1, or null) }.
    tick(dt, t, pose, st) {
      // The camera: the Rat's own eye, or the inspect pose (it eases in and out; Reduce Motion: it cuts).
      const want = insp.on ? 1 : 0, rate = calm ? 1 : Math.min(1, dt * 7);
      insp.k += (want - insp.k) * rate; if (Math.abs(want - insp.k) < 0.002) insp.k = want;
      camera.position.set(pose.x, pose.y, pose.z); camera.quaternion.copy(pose.quat);
      if (insp.k > 0) {
        const e = insp.k * insp.k * (3 - 2 * insp.k);
        eye.set(insp.px, insp.py, insp.pz); look.set(insp.tx, insp.ty, insp.tz);
        Qn.copy(camera.quaternion); V.copy(camera.position);            // the Rat's own eye
        camera.position.copy(eye); camera.lookAt(look); Q2.copy(camera.quaternion);   // the close-up
        camera.quaternion.slerpQuaternions(Qn, Q2, e); camera.position.lerpVectors(V, eye, e);
      }
      // The fridge door swings; the TV shows a channel and changes it now and then.
      doorWant = isOn(st.on, 'fridge') ? 1 : 0;
      if (doorOpen !== doorWant) { doorOpen += Math.sign(doorWant - doorOpen) * dt * (calm ? 99 : 2.6); doorOpen = Math.max(0, Math.min(1, doorOpen)); door.rotation.y = doorOpen * 1.9; }
      const on = isOn(st.on, 'tv');
      if (tv.visible !== on) { tv.visible = on; chanT = 0; }
      if (on && (chanT -= dt) <= 0) { chanT = 7; chan = (chan + 1) % TV_CHANNELS.length; const uv = uvOf('tv0', 0); tvTex.offset.set(uv.u0 + chan * TV_STEP, uv.v0); }
      if (bellT >= 0) { bellT += dt; bell.position.y = at.bell.y + (calm ? 0 : 0.03 * Math.abs(Math.sin(bellT * 30)) * Math.max(0, 1 - bellT / 0.5)); if (bellT > 0.5) { bellT = -1; bell.position.y = at.bell.y; } }
      // Dart balls in flight, then stuck to the board (or dropped in the bucket of shame under it).
      for (let i = 0; i < DARTS.BALLS; i++) {
        const d = darts[i]; if (!d.on || d.t >= 1) continue;
        d.t = Math.min(1, d.t + dt / DARTS.FLIGHT); const u = d.t;
        if (u >= 1 && !d.stick) { putBall(i, d.tx, 0.045, at.darts.z + 0.25 + i * 0.1); continue; }
        putBall(i, d.fx + (d.tx - d.fx) * u, d.fy + (d.ty - d.fy) * u + 0.25 * Math.sin(Math.PI * u), d.fz + (d.tz - d.fz) * u);
      }
      if (putt.t < 1) {
        putt.t = Math.min(1, putt.t + dt / putt.secs);
        const x = putt.from + (putt.to - putt.from) * rollEase(putt.t), done = putt.t >= 1;
        putBall(DARTS.BALLS, done ? at.green.x0 : x, at.green.y - (putt.sunk && putt.t > 0.92 ? 0.04 : 0), at.green.z);   // holed or not, a fresh ball is on the mat
      }
      ring.visible = !!st.aim && !insp.on; if (st.aim) { ring.position.x = st.aim.x; ring.position.y = st.aim.y; }
      needle.visible = st.power != null && !insp.on; if (st.power != null) needle.position.x = at.green.ruler.x0 + st.power * at.green.ruler.len;
      if (pointer.visible) pointer.position.y += calm ? 0 : Math.sin(t * 5) * 0.0006;
      if (fish.visible) {
        const T = at.tank;
        for (let i = 0; i < fish.count; i++) {
          const ph = t * (0.25 + 0.06 * i) + i * 1.7, x = T.x + Math.sin(ph) * T.len / 2 * 0.9, dir = Math.cos(ph) >= 0 ? 0 : Math.PI;
          M4.compose(V.set(x, T.y - 0.22 + 0.11 * (i % 4) + (calm ? 0 : 0.02 * Math.sin(ph * 3)), T.z + (i % 3 - 1) * T.d * 0.3), Qn.setFromEuler(EU.set(0, dir, 0)), S1);
          fish.setMatrixAt(i, M4);
        }
        fish.instanceMatrix.needsUpdate = true;
      }
    },
    setAspect(a) { if (Math.abs(a - camera.aspect) > 0.001) { camera.aspect = a; camera.updateProjectionMatrix(); } },
    // For scripts: what is being drawn.
    get stats() { return { tris: ((solid?.geometry.index.count ?? 0) + (signs?.geometry.index.count ?? 0)) / 3, meshes: room.children.filter(c => c.visible).length + (doorBody ? 1 : 0) }; },
  };
}
