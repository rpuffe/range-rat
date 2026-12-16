// The Living World: customer personality and the regulars.
//
// 1. Bits. The real customers at the tee line shank, cheat, celebrate, throw tantrums, laugh at each other, photograph the
//    flowers and wave at players who stand behind them (living/custbits.js says who does what when). This module installs
//    that on the crowd (crowd.setBits) and draws the little props the bits need: a phone, a camera flash, a ball of the
//    customer's own that dribbles off the mat after a shank. A real swing always cancels a bit at once.
// 2. Regulars. A few recognizable characters (living/regroster.js: which days, where) who are NOT customers: toy flipbook
//    actors strolling, sitting or digging behind the yard fence and outside the east net.
//
// Cost: the crowd hook allocates nothing per frame and is skipped past 40 m on Low (90 m otherwise). The props are two
// draw calls (one shared pool of phones and balls, one additive flash) and only while a bit is showing; a regular is an
// actor and at most one prop (at most two regulars a day, so 4 more draws). Worst moment: 6 draws; nothing in, 0.
import * as THREE from 'three';
import { PAL, sculpt, makePool, trisOf, toyMat } from './toykit.js';
import { makeActor, LOOKS } from './toyfolk.js';
import { hash, route, along } from './clock.js';
import { custBit, posture, LAST_SECS } from './custbits.js';
import { REGULARS, regularsOn, regularAt, larryFold, FOLD_DUR, SELFIE, selfieFor } from './regroster.js';

export { REGULARS };
const PI = Math.PI;

// ---- the regulars' looks and props (yaw 0 faces +z, like everything in living/) -------------------------------------
const LOOK = {
  larry: { shirt: 0xf3b63a, pants: 0x6fa8a0, skin: 0xd9a577, hair: 0xb9b4a6, hat: 'straw', hatCol: 0xe6cf8f, belly: 1.15 },
  pearl: { shirt: 0xd5c3ec, pants: 0x7a6a8a, skin: 0xf2c9a4, hair: 0xe8e8ec, hat: 'none' },
  deb: { shirt: 0xe0457b, pants: 0x39414f, skin: 0xa9744f, hair: 0x1c1412, hat: 'visor', hatCol: 0xf7f5ee },
  hank: { shirt: 0xc9b27c, pants: 0x5a6a48, skin: 0xf2c9a4, hair: 0x8a8f99, hat: 'cap', hatCol: 0x4b5a48 },
  twin: { shirt: 0xf5dfa0, pants: 0x1d7f6b, skin: 0xd9a577, hair: 0x3b2a1c, hat: 'cap', hatCol: 0xe04e37 },
  influencer: { shirt: 0xb8d8f0, pants: PAL.white, skin: 0x7a4f35, hair: 0xe04e37, hat: 'none' },
};
const chairGeo = (open, low) => {
  const s = sculpt(low);
  if (open) {
    s.box(0.6, 0.05, 0.55, PAL.teal, 0, 0.4, 0).box(0.6, 0.5, 0.04, PAL.teal, 0, 0.68, -0.28, -0.25);
    for (const [x, z] of [[-0.27, -0.24], [0.27, -0.24], [-0.27, 0.24], [0.27, 0.24]]) s.cyl(0.02, 0.02, 0.4, PAL.stone, x, 0.2, z);
  } else s.box(0.08, 0.95, 0.5, PAL.teal, 0.1, 0.48, -0.3, 0, 0, 0.15);   // folded flat, leaning
  return s.box(0.5, 0.32, 0.34, PAL.red, 0.75, 0.16, 0.05).box(0.52, 0.05, 0.36, PAL.white, 0.75, 0.34, 0.05).geo();
};
const detectorGeo = low => sculpt(low).cyl(0.015, 0.015, 1.0, PAL.ink, 0.25, 0.67, 0.62, -1.2).cyl(0.22, 0.22, 0.03, PAL.gold, 0.25, 0.49, 1.08, -0.2).geo();
const dogGeo = low => sculpt(low).ell(0.14, 1, 0.8, 1.5, 0xc98a3a, 0, 0.18, 0).ell(0.1, 1, 1, 1, 0xc98a3a, 0, 0.3, 0.2).ell(0.04, 0.6, 1.3, 0.5, PAL.ink, -0.07, 0.4, 0.2).ell(0.04, 0.6, 1.3, 0.5, PAL.ink, 0.07, 0.4, 0.2).ell(0.04, 1, 1, 1.4, PAL.cream, 0, 0.24, -0.2).geo();
const stickGeo = low => sculpt(low).cyl(0.012, 0.012, 0.85, PAL.ink, 0.27, 1.21, 0.48, 0.9).box(0.08, 0.15, 0.015, PAL.ink, 0.27, 1.48, 0.81).geo();

// ---- one regular -----------------------------------------------------------------------------------------------------
const L = (pts) => route(pts);
const R_DEB = L(REGULARS[2].pts), R_TWIN = L(REGULARS[4].pts), R_HANK = L(REGULARS[3].pts);
const _a = {}, _b = {};
// A point d metres along a polyline, walking there and back; yaw flips on the way back.
function pingpong(R, d, o) {
  const m = d % (2 * R.len);
  along(R, m < R.len ? m : 2 * R.len - m, o);
  if (m >= R.len) o.yaw += PI;
  return o;
}
// Distance walked at t when the walk pauses for `rest` seconds of every `every`.
const walked = (t, speed, every, rest) => speed * (Math.floor(t / every) * (every - rest) + Math.min(t % every, every - rest));

export function buildRegulars({ scene, low, ctx }) {
  const group = new THREE.Group(); group.name = 'living-regulars';
  const crowd = ctx?.crowd;

  // ---- bit props: one pool of phones (0-5), customers' balls (6-11), Hank's find (12); one flash pool ----
  const ball = sculpt(low).ell(0.5, 1, 1, 1, 0xffffff).geo();
  const bp = makePool(ball, 14, { tint: true, name: 'living-bitprops' });
  for (let i = 0; i < 6; i++) bp.tint(i, PAL.ink);
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xfff4c2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const fl = makePool(new THREE.PlaneGeometry(1, 1), 8, { mat: flashMat, name: 'living-flash' });
  group.add(bp.mesh, fl.mesh);
  const S = { on: false, calm: false, low, day: 1, up: null, venue: 0, left: Infinity, seen: -9, np: 0, nb: 0, nf: 0 };
  const PH = new Float32Array(6 * 5), BL = new Float32Array(6 * 4), FL = new Float32Array(6 * 4);   // requests from the crowd hook, drained by place()
  let usedPh = 0, usedBl = 0, usedFl = 0;

  // ---- who is near: the local player and the crew (positions off the snapshot) ----
  const PX = new Float32Array(8), PZ = new Float32Array(8);
  let nPl = 0;

  // ---- neighbours: which customer stands on the next mat (refreshed 3 times a second) ----
  const seat = { n: 0, at: -9, cust: new Int32Array(40), x: new Float32Array(40), y: new Float32Array(40) };
  const nbOf = new Map();
  const eachSeat = o => { if (o.st === 'playing' && seat.n < 40) { seat.cust[seat.n] = o.cust; seat.x[seat.n] = o.x; seat.y[seat.n++] = o.y; } };
  function refresh(t) {
    if (t - seat.at < 0.3 && t >= seat.at) return;
    seat.at = t; seat.n = 0;
    if (nbOf.size > 80) nbOf.clear();
    crowd.each(eachSeat);
    for (let i = 0; i < seat.n; i++) {
      let l = 0, r = 0, ld = 9, rd = 9;
      for (let j = 0; j < seat.n; j++) {
        if (j === i || Math.abs(seat.y[j] - seat.y[i]) > 1) continue;
        const dx = seat.x[j] - seat.x[i], ad = Math.abs(dx);
        if (ad < 2.5 || ad > 5.2) continue;
        if (dx < 0 && ad < ld) { ld = ad; l = seat.cust[j]; } else if (dx > 0 && ad < rd) { rd = ad; r = seat.cust[j]; }
      }
      let e = nbOf.get(seat.cust[i]);
      if (!e) nbOf.set(seat.cust[i], e = { l: 0, r: 0 });
      e.l = l; e.r = r;
    }
  }

  // ---- notice: a player stands within 4 m behind a customer for two seconds, the customer glances round ----
  const NZ = new Map();
  function notice(f, t, o) {
    let z = NZ.get(f.cust);
    if (!z) { if (NZ.size > 80) NZ.clear(); NZ.set(f.cust, z = { dwell: 0, last: t, done: -99, start: -1, kind: 0, dir: 0, count: 0 }); }
    if (z.start >= 0) {
      if (f.shot >= z.start) z.start = -1;                              // a real swing wins
      else if (t - z.start < 3) { o.id = 'notice'; o.u = t - z.start; o.dur = 3; o.k = o.u / 3; o.dir = z.dir; o.kind = z.kind; return o; }
      else { z.start = -1; z.done = t; z.count++; }
    }
    let found = -1;
    for (let i = 0; i < nPl; i++) { const dx = PX[i] - f.x, dz = PZ[i] - f.z; if (dz > 0.8 && dz < 4.2 && Math.abs(dx) < 2.8) { found = i; break; } }
    const dt = Math.min(0.5, Math.max(0, t - z.last)); z.last = t;
    if (found < 0) { z.dwell = Math.max(0, z.dwell - dt * 2); return null; }
    z.dwell += dt;
    if (z.dwell < 2 || t - z.done < 30) return null;
    z.dwell = 0; z.start = t; z.dir = Math.atan2(-(PX[found] - f.x), -(PZ[found] - f.z));
    z.kind = z.count >= 1 && hash(f.cust, z.count) < 0.5 ? 2 : hash(f.cust, z.count + 9) < 0.5 ? 0 : 1;   // working on nearby again and again earns a thumbs-up
    return null;                                                         // it starts next frame
  }

  // ---- the hook the crowd calls for a customer who is playing and not mid-swing ----
  const WALK = { calm: false }, PREV = { spruce: 0 };
  let rosterDay = NaN, roster = [];   // walk()'s options, reused
  const REC = { mode: null, k: 0, yaw: 0, lean: 0, roll: 0, hop: 0, speed: 0, phone: 0, flash: 0, ball: -1, bx: 0 };
  const BO = { id: '', u: 0, dur: 0, k: 0, dir: 0, tx: 0, tz: 0, kind: 0 };
  const ENV = { left: Infinity, up: null, venue: 0, x: 0, nbL: 0, nbR: 0 };
  function provide(f, t) {
    if (!S.on || Math.abs(t - S.seen) > 0.6 || f.d > (S.low ? 40 : 90)) return null;
    refresh(t);
    const nb = nbOf.get(f.cust);
    ENV.left = S.left; ENV.up = S.up; ENV.venue = S.venue; ENV.x = f.x; ENV.nbL = nb ? nb.l : 0; ENV.nbR = nb ? nb.r : 0;
    let b = custBit(f.cust, f.mat, t, S.day, ENV, BO);
    if (b && (t - b.u < f.t0 + 2 || f.shot >= t - b.u)) b = null;        // it began before they were set up, or a swing cut it short
    if (!b && S.left >= LAST_SECS) b = notice(f, t, BO);
    if (!b) return null;
    posture(b, S.calm, REC, f.x, f.z);
    const Y = f.yaw + REC.yaw, sx = Math.sin(Y), cz = Math.cos(Y);
    if (REC.phone > 0.01 && S.np < 6) { const i = S.np++ * 5; PH[i] = f.x - sx * 0.3; PH[i + 1] = f.y + 1.28 + REC.hop; PH[i + 2] = f.z - cz * 0.3; PH[i + 3] = Y; PH[i + 4] = REC.phone; }
    if (REC.flash > 0.01 && S.nf < 6) { const i = S.nf++ * 4; FL[i] = f.x - sx * 0.42; FL[i + 1] = f.y + 1.34 + REC.hop; FL[i + 2] = f.z - cz * 0.42; FL[i + 3] = REC.flash; }
    if (REC.ball >= 0 && S.nb < 6) { const i = S.nb++ * 4, e = 1 - (1 - REC.ball) * (1 - REC.ball); BL[i] = f.x + 0.6 + REC.bx; BL[i + 1] = f.y + 0.06; BL[i + 2] = f.z - 0.25 - 1.1 * e; BL[i + 3] = REC.ball; }
    return REC;
  }
  crowd?.setBits?.(provide);

  // ---- the regulars ----
  const regs = {};
  const mk = (look, name) => { const a = makeActor(look, low, { name: 'living-' + name }); group.add(a.mesh); return a; };
  const mkProp = (geo, name) => { const m = new THREE.Mesh(geo, toyMat()); m.name = 'living-' + name; m.visible = false; m.frustumCulled = false; m.rotation.order = 'YXZ'; group.add(m); return m; };
  const flashAt = (slot, x, y, z, cam, k) => fl.put(slot, x, y, z, Math.atan2(cam.x - x, cam.z - z), 0.3 + 0.7 * k);
  function build(id) {
    const R = { id, shown: false, a: [], prop: null, n: 0, g: { open: null, shut: null } };
    if (id === 'larry') { R.a.push(mk(LOOK.larry, 'larry')); R.g.open = chairGeo(true, low); R.g.shut = chairGeo(false, low); R.prop = mkProp(R.g.open, 'larry-chair'); }
    else if (id === 'pearl') { R.a.push(mk(LOOK.pearl, 'pearl')); R.prop = mkProp(dogGeo(low), 'pearl-dog'); }
    else if (id === 'deb') R.a.push(mk(LOOK.deb, 'deb'));
    else if (id === 'hank') { R.a.push(mk(LOOK.hank, 'hank')); R.prop = mkProp(detectorGeo(low), 'hank-detector'); }
    else if (id === 'twins') R.a.push(mk(LOOK.twin, 'twin-a'), mk(LOOK.twin, 'twin-b'));
    else { R.a.push(mk(LOOK.influencer, 'influencer')); R.prop = mkProp(stickGeo(low), 'influencer-stick'); R.x = -18; R.z = 14; R.sp = -1; R.goal = 0; R.until = 0; }
    return R;
  }
  const hideReg = R => { for (const a of R.a) a.hide(); if (R.prop) R.prop.visible = false; R.shown = false; };

  // each regular: pose its actor(s) for time t. F: the frame; d: metres from the camera.
  const run = {
    larry(R, F) {
      const x = -46, z = 12.4, a = R.a[0], fu = F.t - larryFold(F.day, F.crew?.shiftSecs), folded = fu >= 0 && fu < FOLD_DUR;
      const clap = !F.calm ? ((F.t + hash(F.day, 5) * 41) % 41 < 2.4) : false;
      R.prop.geometry = folded ? R.g.shut : R.g.open; R.prop.position.set(x, 0, z); R.prop.rotation.set(0, PI, 0); R.prop.visible = true;
      if (folded && fu < 2.6) a.pose('flail').put(x, 0.12, z, PI, 1, F.calm ? 0 : -0.4 * Math.sin(fu * 2));
      else if (folded) a.pose('shrug').put(x + 0.2, 0, z - 0.5, PI + 0.4);
      else a.pose(clap ? 'cheer' : 'sit').put(x, 0.2, z, PI);
    },
    pearl(R, F) {
      const a = R.a[0], p = R.prop, yap = (F.t + hash(F.day, 6) * 23) % 23 < 2.5;
      a.pose('sit').put(-24.4, 0.22, 8.7, PI, 1, 0, F.calm ? 0 : 0.03 * Math.sin(F.t * 0.9));
      p.position.set(-22.7, yap && !F.calm ? 0.1 * Math.abs(Math.sin(F.t * 14)) : 0, 7.9); p.rotation.set(0, yap ? PI - 0.5 : PI + 0.9, 0); p.visible = true;
    },
    deb(R, F) { const d = walked(F.t, 2.1, 1e9, 0); pingpong(R_DEB, d, _a); R.a[0].walk(_a.x, 0, _a.z, _a.yaw, d * 1.3, WALK); },
    twins(R, F) {
      const stop = F.t % 28 >= 22, d = walked(F.t, 1.5, 28, 6);
      pingpong(R_TWIN, d, _a);
      const sx = Math.cos(_a.yaw) * 0.45, sz = -Math.sin(_a.yaw) * 0.45;       // side by side, one stride
      for (let i = 0; i < 2; i++) {
        const o = i ? 1 : -1;
        if (stop) R.a[i].pose('wave').put(_a.x + sx * o, 0, _a.z + sz * o, PI);
        else R.a[i].walk(_a.x + sx * o, 0, _a.z + sz * o, _a.yaw, d, WALK);
      }
    },
    hank(R, F) {
      const d = walked(F.t, 0.7, 40, 6), u = F.t % 40 - 34, a = R.a[0];   // the last 6 s of 40 he stands and digs
      pingpong(R_HANK, d, _a);
      const dig = u >= 0, sweep = dig ? 0 : (F.calm ? 0 : 0.5 * Math.sin(F.t * 1.6));
      if (!dig) a.walk(_a.x, 0, _a.z, _a.yaw, d * 1.6, WALK); else a.pose(u < 3 ? 'reach' : 'wave').put(_a.x, 0, _a.z, _a.yaw);
      R.prop.visible = !dig || u < 3; R.prop.position.set(_a.x, 0, _a.z); R.prop.rotation.set(0, _a.yaw + sweep, 0);
      if (dig && u >= 3) bp.put(12, _a.x + Math.sin(_a.yaw) * 0.1, 2.0, _a.z + Math.cos(_a.yaw) * 0.1, 0, 0.14);   // the find, held up
    },
    influencer(R, F) {
      const a = R.a[0], up = F.crew?.up;
      if (R.sp < 0) R.sp = up?.spruce ?? 0;   // what the crew already owned when she arrived is not news
      PREV.spruce = R.sp;
      const tier = selfieFor(PREV, up);
      R.sp = up?.spruce ?? 0;
      if (tier) { R.goal = tier; R.until = F.t + 45; } else if (R.goal && F.t > R.until) R.goal = 0;
      const S0 = SELFIE[R.goal], tx = S0 ? S0.x : -18, tz = S0 ? S0.z : 14, dx = tx - R.x, dz = tz - R.z, dist = Math.hypot(dx, dz);
      const step = Math.min(dist, 2.3 * Math.min(F.dt, 0.1)); R.walked = (R.walked || 0) + step;
      if (dist > 1e-3) { R.x += dx / dist * step; R.z += dz / dist * step; }
      const there = dist < 0.05, yaw = there ? (S0 ? Math.atan2(R.x - S0.ax, R.z - S0.az) : 0) : Math.atan2(dx, dz);
      if (there) a.pose('phone').put(R.x, 0, R.z, yaw); else a.walk(R.x, 0, R.z, yaw, R.walked, WALK);
      R.prop.visible = there; R.prop.position.set(R.x, 0, R.z); R.prop.rotation.set(0, yaw, 0);
      if (there && !F.calm && F.t % 7 < 0.2) {
        const c = Math.cos(yaw), s = Math.sin(yaw);
        flashAt(6, R.x + 0.27 * c + 0.81 * s, 1.5, R.z + 0.81 * c - 0.27 * s, F.cam, 1 - Math.abs(F.t % 7 - 0.1) / 0.1);
      }
    },
  };

  return {
    group,
    place(F) {
      const crew = F.crew;
      WALK.calm = F.calm;
      S.on = crew?.phase === 'shift'; S.calm = F.calm; S.low = F.low; S.day = F.day; S.up = crew?.up; S.venue = F.venue;
      S.left = S.on && crew.shiftSecs ? crew.shiftSecs - (crew.shiftT ?? 0) : Infinity;
      S.seen = crowd ? crowd.time : 0;
      nPl = 0;
      if (F.me && Number.isFinite(F.me.x)) { PX[nPl] = F.me.x; PZ[nPl++] = F.me.z; }
      for (const p of crew?.players ?? []) if (nPl < 8 && Number.isFinite(p.x) && Number.isFinite(p.z)) { PX[nPl] = p.x; PZ[nPl++] = p.z; }

      // the regulars: who is in today, at this venue (a forced one for scripts)
      if (rosterDay !== F.day) { rosterDay = F.day; roster = regularsOn(F.day); }
      const today = roster, cam = F.cam, lim = F.low ? 40 : 60, forced = F.force ? F.force.id : null;
      for (const r of REGULARS) {
        let R = regs[r.id];
        const want = (today.includes(r) && regularAt(r, F.venue)) || (forced !== null && forced === 'regular:' + r.id);
        if (!want) { if (R?.shown) hideReg(R); continue; }
        R ??= regs[r.id] = build(r.id);
        const p0 = r.pts[0], d = Math.hypot(p0[0] - cam.x, p0[1] - cam.z);
        if (d > 160) { if (R.shown) hideReg(R); continue; }
        R.shown = true;
        if (d > lim && !r.hops && R.n++ & 3) continue;                              // far: a quarter of the rate
        run[r.id](R, F);
      }

      // the bit props the crowd hook asked for since the last frame
      const cam2 = cam;
      for (let i = 0; i < S.np; i++) { const o = i * 5; bp.put(i, PH[o], PH[o + 1], PH[o + 2], PH[o + 3], 0.09 * PH[o + 4], 0, 0, 0.16 * PH[o + 4]); }
      for (let i = S.np; i < usedPh; i++) bp.off(i);
      for (let i = 0; i < S.nb; i++) { const o = i * 4; bp.put(6 + i, BL[o], BL[o + 1], BL[o + 2], 0, 0.12); }
      for (let i = S.nb; i < usedBl; i++) bp.off(6 + i);
      for (let i = 0; i < S.nf; i++) { const o = i * 4; flashAt(i, FL[o], FL[o + 1], FL[o + 2], cam2, FL[o + 3]); }
      for (let i = S.nf; i < usedFl; i++) fl.off(i);
      if (!regs.hank?.shown) bp.off(12);
      else if (!(F.t % 40 >= 37)) bp.off(12);
      usedPh = S.np; usedBl = S.nb; usedFl = S.nf; S.np = S.nb = S.nf = 0;
      if (!(regs.influencer?.shown && F.t % 7 < 0.2)) fl.off(6);
      bp.done(); fl.done();
    },
    // draws and triangles on screen right now, and who is in
    stats() {
      let draws = 0, tris = 0;
      group.traverse(o => {
        if (!o.isMesh || !o.visible) return;
        draws++;
        tris += trisOf(o.geometry) * (o.isInstancedMesh ? (o === bp.mesh ? bp.live : fl.live) : 1);
      });
      return { draws, tris, in: REGULARS.filter(r => regs[r.id]?.shown).map(r => r.id), bits: usedPh + usedBl + usedFl };
    },
  };
}
