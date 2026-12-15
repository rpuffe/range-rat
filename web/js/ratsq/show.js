// Range Rat²: the show.
//   createShow({ mice, props, world, sfx, rng }) -> { reset(look), tick(dt, t, cam), force(bitId), pause(), state() }
//     reset(look)   a new visit: dress the staff (layout.js shirtFor), put everyone at work, deal a fresh deck of bits
//     tick          cam = { fx, fz, dist, zoom, x, y, z }: where the viewer is looking (the stare bit uses it)
//     force(id)     start a bit now (tools/ratsq-demo.html ?bit=, and the screenshots)
//     state()       { bit: id | null, t, played: [ids] } for tests and the demo's readout
//
// Everybody always has a day job (JOBS below: a small state machine per role), so the range is busy. Every so often
// the deck deals a bit (bits.js): it borrows mice by role, plays a setup, a gag and a payoff, and hands them back,
// which restarts their job from "walk back to your post". All of it runs on tick: no timers, nothing allocated per
// frame, nothing happens while the stage is not drawn.
import { MINI, ROLES, GARY, BITS, BIT_IDS, BIT_FIRST, createDeck, shirtFor, PAL } from './layout.js';
import { SWING, ONESHOT } from './clips.js';
import { HAT, OUTFIT, ITEM } from './mice.js';
import { BIT_SCRIPTS, EXTRA_BITS } from './bits.js';

export const FELT_Y = 0.4;     // the felt's top (world.js): balls rest on it
export const GRAV = 55;        // cm/s^2: slow, floaty mini-gravity so you can follow a pea
const STRIDE = { walk: 3.0, jog: 4.4, run: 4.8, carry: 2.0, tiptoe: 2.3, stagger: 2.6, push: 1.4 };
const ROLE = Object.fromEntries(ROLES.map((r, i) => [r.id, i]));
export const CAST = { ...ROLE, gary: GARY };
const TEE_BACK = 3.1;          // a golfer stands this far behind its tee, side-on
const GOLF_YAW = -Math.PI / 2 + 0.5;   // side-on but turned a little toward you, so you see the face
const hyp = (a, b) => Math.sqrt(a * a + b * b);   // Math.hypot boxes its arguments: not in a frame loop
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function createShow({ mice, props, world, sfx = null, rng = Math.random }) {
  const M = mice.m, N = M.length;
  const S = M.map(() => ({ busy: false, h: 1, k: 0, t: 0, n: 0, tx: 0, tz: 0, a: 0, solo: 0, soloT: 0, soloLook: 0 }));
  const BN = Math.min(24, props.balls?.n ?? 0);
  // Balls: 0 off, 1 flying, 2 rolling, 3 resting, 4 on a tee. res: claimed by someone walking to it.
  const B = { x: new Float32Array(BN), y: new Float32Array(BN), z: new Float32Array(BN), vx: new Float32Array(BN), vy: new Float32Array(BN), vz: new Float32Array(BN), st: new Uint8Array(BN), res: new Uint8Array(BN), next: 0 };
  const DN = props.drops?.n ?? 0;
  const D = { x: new Float32Array(DN), y: new Float32Array(DN), z: new Float32Array(DN), vx: new Float32Array(DN), vy: new Float32Array(DN), vz: new Float32Array(DN), life: new Float32Array(DN), next: 0 };
  const EN = props.emotes?.n ?? 0;
  const EM = { who: new Int8Array(EN).fill(-1), kind: new Array(EN).fill(''), until: new Float32Array(EN) };
  const SN = props.stars?.n ?? 0;
  const ST = { who: new Int8Array(2).fill(-1), until: new Float32Array(2) };
  const deckIds = BIT_IDS.concat(EXTRA_BITS.map(b => b.id));
  const GAP = Object.fromEntries(BITS.concat(EXTRA_BITS).map(b => [b.id, b.gap]));
  let T = 0, deck = createDeck(deckIds, rng), nextAt = BIT_FIRST, bit = null, bitT = 0, look = null, cheese = 0, incident = 12, moweEver = false;
  let holdT = 0, lastFx = 0, lastFz = 0, lastStare = -99;
  const played = [];
  for (let k = 0; k < BN; k++) props.balls.tint?.(k, k % 3 === 0 ? PAL.pea : PAL.white);

  // ------------------------------------------------------------------ the context bits and jobs act through
  const c = {
    M, S, B, props, world, sfx, rng, mice, cam: { fx: 0, fz: 0, dist: 150, zoom: 0, x: 0, y: 60, z: 150 }, calm: false, T: 0,
    i: CAST, hurry: 1, inspecting: false, stageX: 0, stageZ: 0, stageR: 0,
    // A bit's stage: day-job mice walk round it and leave its balls alone.
    stage(x, z, r) { c.stageX = x; c.stageZ = z; c.stageR = r; },
    rnd: (a, b) => a + (b - a) * rng(),
    // Walk mouse i toward (x, z). Steers round the pond and the others; returns true on arrival.
    walk(i, x, z, speed = 9, clip = 'walk', dt = c.dt, near = 0.4) {
      const s = M[i], dx = x - s.x, dz = z - s.z, d = hyp(dx, dz);
      if (d <= near) return true;
      let ux = dx / d, uz = dz / d;
      if (d > 2.2) {
        for (let j = 0; j < N; j++) {
          const o = M[j]; if (j === i || !o.on || o.y > 1) continue;
          const ox = s.x - o.x, oz = s.z - o.z, od = hyp(ox, oz);
          if (od < 2.6 && od > 0.01) { const p = (2.6 - od) / 2.6 * 1.4; ux += ox / od * p; uz += oz / od * p; }
        }
        if (c.stageR > 0 && !S[i].busy) {   // keep out of a bit's way
          const qx = s.x - c.stageX, qz = s.z - c.stageZ, qd = hyp(qx, qz);
          if (qd < c.stageR + 3 && qd > 0.01) { const p = clamp((c.stageR + 3 - qd) / 3, 0, 1.5); ux += qx / qd * p * 1.2; uz += qz / qd * p * 1.2; }
        }
        const P = MINI.POND, px = s.x - P.x, pz = s.z - P.z, pd = hyp(px, pz), R = P.r + 2.5;
        if (pd < R + 3 && pd > 0.01) {
          const p = clamp((R + 3 - pd) / 3, 0, 1.5), side = (px * uz - pz * ux) > 0 ? 1 : -1;
          ux += (px / pd) * p + (-pz / pd) * side * p * 0.8; uz += (pz / pd) * p + (px / pd) * side * p * 0.8;
        }
        const ul = hyp(ux, uz) || 1; ux /= ul; uz /= ul;
      }
      const step = Math.min(d, speed * dt);
      s.x = clamp(s.x + ux * step, MINI.BOUNDS.x0, MINI.BOUNDS.x1); s.z = clamp(s.z + uz * step, MINI.BOUNDS.z0, MINI.BOUNDS.z1);
      c.turn(i, Math.atan2(ux, uz), 9);
      s.clip = clip; s.rate = speed / (STRIDE[clip] ?? 3) * s_h(i);
      return false;
    },
    turn(i, yaw, rate = 6, dt = c.dt) { const s = M[i]; s.yaw += wrap(yaw - s.yaw) * Math.min(1, rate * dt); },
    face(i, x, z, rate = 6) { const s = M[i]; c.turn(i, Math.atan2(x - s.x, z - s.z), rate); },
    play(i, clip, rate = 1) { const s = M[i]; s.clip = clip; s.rate = rate * s_h(i); },
    // Restart a clip even if it is already playing (one-shots: startle, pick, swing...).
    replay(i, clip, rate = 1) { const s = M[i]; s.clip = clip; s._clip = ''; s.rate = rate * s_h(i); },
    lookAt(i, x, y, z, w = 1) { const s = M[i]; s.lx = x; s.ly = y; s.lz = z; s.look = w; },
    lookCam(i, w = 1) { c.lookAt(i, c.cam.x, c.cam.y, c.cam.z, w); },
    dist(i, x, z) { return hyp(M[i].x - x, M[i].z - z); },
    emote(i, kind, secs = 2) {
      if (!EN) return;
      let k = -1, soon = 1e9;
      for (let j = 0; j < EN; j++) { if (EM.who[j] === i) { k = j; break; } }
      if (k < 0) for (let j = 0; j < EN; j++) { const u = EM.who[j] < 0 ? -1 : EM.until[j]; if (u < soon) { soon = u; k = j; } }
      EM.who[k] = i; EM.kind[k] = kind; EM.until[k] = T + secs;
    },
    unemote(i) { for (let j = 0; j < EN; j++) if (EM.who[j] === i) EM.until[j] = 0; },
    stars(i, secs) {
      if (!SN) return;
      const k = ST.who[0] === i || ST.who[0] < 0 || ST.until[0] < T ? 0 : 1;
      ST.who[k] = i; ST.until[k] = T + secs;
    },
    unstars(i) { for (let k = 0; k < 2; k++) if (ST.who[k] === i) ST.until[k] = 0; },
    // A pea from (x, y, z) with this velocity. Reuses the oldest ball. Returns its slot.
    launch(x, y, z, vx, vy, vz) {
      if (!BN) return -1;
      const k = B.next; B.next = (B.next + 1) % BN;
      B.x[k] = x; B.y[k] = y; B.z[k] = z; B.vx[k] = vx; B.vy[k] = vy; B.vz[k] = vz; B.st[k] = 1; B.res[k] = 0;
      return k;
    },
    tee(i) {   // a ball on golfer i's tee
      if (!BN) return -1;
      const g = TEES[i === CAST.golferA ? 0 : 1], k = B.next; B.next = (B.next + 1) % BN;
      B.x[k] = g.x; B.y[k] = FELT_Y + MINI.BALL_R; B.z[k] = g.z; B.vx[k] = B.vy[k] = B.vz[k] = 0; B.st[k] = 4; B.res[k] = 1;
      return k;
    },
    // A spray of water from mouse i's wand toward (x, y, z). n drops this frame.
    spray(i, x, y, z, n = 1) {
      if (!DN) return;
      const s = M[i], fy = s.yaw, ox = s.hx + Math.sin(fy) * 2.7, oy = s.hy - 0.6, oz = s.hz + Math.cos(fy) * 2.7;
      for (let q = 0; q < n; q++) {
        const k = D.next; D.next = (D.next + 1) % DN;
        const tt = 0.38 + rng() * 0.12, dx = x - ox, dz = z - oz;
        D.x[k] = ox; D.y[k] = oy; D.z[k] = oz;
        D.vx[k] = dx / tt + (rng() - 0.5) * 6; D.vz[k] = dz / tt + (rng() - 0.5) * 6;
        D.vy[k] = (y - oy) / tt + 0.5 * GRAV * tt + (rng() - 0.5) * 4; D.life[k] = tt + 0.12;
      }
    },
    splash(x, y, z, n, up = 18) {
      if (!DN) return;
      for (let q = 0; q < n; q++) {
        const k = D.next, a = rng() * Math.PI * 2, v = 4 + rng() * 6;
        D.next = (D.next + 1) % DN;
        D.x[k] = x; D.y[k] = y; D.z[k] = z; D.vx[k] = Math.cos(a) * v; D.vz[k] = Math.sin(a) * v; D.vy[k] = up * (0.6 + rng() * 0.6); D.life[k] = 1.2;
      }
    },
    claim(i) { S[i].busy = true; S[i].solo = 0; const s = M[i]; s.look = 0; s.expr = -1; s.brow = -1; s.noblink = false; s.squish = 1; c.unemote(i); },
    release(i) {
      const s = M[i], j = S[i];
      j.busy = false; j.solo = 0; s.look = 0; s.expr = -1; s.brow = -1; s.noblink = false; s.squish = 1; s.straight = false; s.y = 0;
      s.item = JOB_ITEM[i] ?? 0; s.on = i !== GARY; c.unstars(i);
      JOBS[i]?.reset(c, i);
    },
    setCheese(d) { cheese += d; world?.setCheese?.(cheese); },
    seatOn(i, o) {   // mouse i sits on mover o's seat (its pelvis on the seat)
      const s = M[i], st = o.userData?.seat ?? [0, 3, 0], yaw = o.rotation.y, cs = Math.cos(yaw), sn = Math.sin(yaw);
      s.x = o.position.x + st[0] * cs + st[2] * sn; s.z = o.position.z - st[0] * sn + st[2] * cs; s.y = o.position.y + st[1] - 1.3 * s.scale; s.yaw = yaw;
    },
    // Drive mover o toward (x, z) at speed: turns like a car, spins its wheels. Returns true on arrival.
    drive(o, x, z, speed, dt = c.dt, near = 0.8) {
      const dx = x - o.position.x, dz = z - o.position.z, d = hyp(dx, dz);
      if (d <= near) return true;
      const want = Math.atan2(dx, dz), err = wrap(want - o.rotation.y);
      o.rotation.y += err * Math.min(1, 3.5 * dt);
      const step = Math.min(d, speed * dt * (Math.abs(err) > 1.2 ? 0.4 : 1));
      o.position.x += Math.sin(o.rotation.y) * step; o.position.z += Math.cos(o.rotation.y) * step;
      c.spin(o, step);
      return false;
    },
    spin(o, d) { const w = o.userData?.wheels; if (w) for (let k = 0; k < w.length; k++) w[k].rotation.x += d / 0.9; },
    stareStart(i) { const j = S[i]; j.solo = 1; j.soloT = 0; },
    moweDone() { incident = 0; moweEver = true; world?.setIncident?.(0); },
  };
  const s_h = i => S[i].h;
  const TEES = [MINI.BAYS[0], MINI.BAYS[2]].map(b => ({ x: b.x, z: b.z + MINI.TEE_DZ }));
  const GOLF_AT = TEES.map(t => ({ x: t.x - Math.sin(GOLF_YAW) * TEE_BACK, z: t.z - Math.cos(GOLF_YAW) * TEE_BACK }));
  const JOB_ITEM = { [CAST.picker]: ITEM.thimble, [CAST.washer]: ITEM.washer, [CAST.banker]: ITEM.clipboard, [CAST.golferA]: ITEM.club, [CAST.golferB]: ITEM.club, [GARY]: ITEM.clipboard };
  const FELT = MINI.FELT;
  const inFelt = (x, z, m = 0) => x > FELT.x0 + m && x < FELT.x1 - m && z > FELT.z0 + m && z < FELT.z1 - m;
  const inPond = (x, z, m = 0) => hyp(x - MINI.POND.x, z - MINI.POND.z) < MINI.POND.r + m;
  c.inFelt = inFelt; c.inPond = inPond; c.TEES = TEES; c.GOLF_AT = GOLF_AT; c.GOLF_YAW = GOLF_YAW;
  // A random spot on the felt, clear of the pond.
  c.feltSpot = (o) => { for (let k = 0; k < 8; k++) { o.x = c.rnd(FELT.x0 + 4, FELT.x1 - 4); o.z = c.rnd(FELT.z0 + 6, FELT.z1 - 6); if (!inPond(o.x, o.z, 5)) break; } return o; };
  const spot = { x: 0, z: 0 };
  // The nearest resting ball on the felt that nobody has claimed, or -1.
  c.nearestBall = (x, z, max = 1e9) => {
    let best = -1, bd = max;
    for (let k = 0; k < BN; k++) { if (B.st[k] !== 3 || B.res[k] || !inFelt(B.x[k], B.z[k], 1) || (c.stageR > 0 && hyp(B.x[k] - c.stageX, B.z[k] - c.stageZ) < c.stageR + 1)) continue; const d = hyp(B.x[k] - x, B.z[k] - z); if (d < bd) { bd = d; best = k; } }
    return best;
  };
  c.hideBall = k => { B.st[k] = 0; B.res[k] = 0; props.balls.hide(k); };

  // ------------------------------------------------------------------ day jobs
  // Each job: reset(c, i) puts it at "walk back to work"; tick(c, i, dt). Job state lives in S[i] (k: step, t: step
  // time, n: count, tx/tz: a target, a: spare).
  const go = (j, k) => { j.k = k; j.t = 0; };
  const JOBS = [];
  JOBS[CAST.picker] = {
    reset(c, i) { go(S[i], 0); S[i].n = 0; M[i].item = ITEM.thimble; },
    tick(c, i, dt) {
      const j = S[i], s = M[i];
      switch (j.k) {
        case 0: {   // find a ball
          const k = c.nearestBall(s.x, s.z);
          if (k >= 0) { B.res[k] = 1; j.a = k; go(j, 1); }
          else if (j.n > 0 && j.t > 2) go(j, 3);
          else { c.play(i, 'idle'); if (j.t > 3) { c.feltSpot(spot); j.tx = spot.x; j.tz = spot.z; go(j, 5); } }
          break;
        }
        case 1: {   // walk to it
          const k = j.a;
          if (B.st[k] !== 3) { B.res[k] = 0; go(j, 0); break; }
          if (c.walk(i, B.x[k] - Math.sin(s.yaw) * 1.6, B.z[k] - Math.cos(s.yaw) * 1.6, 9, j.n ? 'carry' : 'walk', dt, 0.6) || j.t > 12) { c.replay(i, 'pick'); go(j, 2); }
          break;
        }
        case 2:     // scoop
          if (j.t > 0.45 && B.st[j.a] === 3) { c.hideBall(j.a); j.n++; }
          if (j.t > ONESHOT.pick) go(j, j.n >= 5 ? 3 : 0);
          break;
        case 3:     // to the ball return
          if (c.walk(i, MINI.RETURN.x + 0.5, MINI.RETURN.z + 4.2, 8, 'carry', dt, 0.6) || j.t > 20) { c.replay(i, 'tip'); go(j, 4); }
          break;
        case 4:     // tip it in: a crumb of cheese for the bank
          c.face(i, MINI.RETURN.x, MINI.RETURN.z);
          if (j.t > ONESHOT.tip) { if (j.n) { c.setCheese(1); c.emote(i, 'cheese', 1.6); BANK_EVENT.at = T; } j.n = 0; go(j, 0); }
          break;
        case 5:     // nothing to pick: amble
          if (c.walk(i, j.tx, j.tz, 6, 'walk', dt) || j.t > 8) go(j, 0);
          break;
      }
    },
  };
  // The cart: round CART_LOOP, sweeping balls up, then park and tip the hopper.
  const CART = { wp: 0, load: 0 };
  c.CART = CART;
  JOBS[CAST.driver] = {
    reset(c, i) {
      const cart = props.cart; let best = 0, bd = 1e9;
      for (let k = 0; k < MINI.CART_LOOP.length; k++) { const p = MINI.CART_LOOP[k], d = hyp(p[0] - cart.position.x, p[1] - cart.position.z); if (d < bd) { bd = d; best = k; } }
      CART.wp = best; go(S[i], 1); M[i].item = ITEM.none;
    },
    tick(c, i, dt) {
      const j = S[i], cart = props.cart;
      switch (j.k) {
        case 0: {   // parked: tip the hopper, wait
          const u = clamp(j.t / 0.8, 0, 1) * clamp((3.2 - j.t) / 0.8, 0, 1);
          if (cart.userData.hopper) cart.userData.hopper.rotation.x = 0.85 * u;
          c.play(i, 'drive', 0.4);
          if (j.t > 1.2 && CART.load) { c.setCheese(1); c.emote(i, 'cheese', 1.5); CART.load = 0; }
          if (j.t > 4.5) { CART.wp = 0; go(j, 1); }
          break;
        }
        case 1: {   // the loop
          const p = MINI.CART_LOOP[CART.wp];
          if (c.drive(cart, p[0], p[1], 9, dt, 1.5)) { CART.wp++; if (CART.wp >= MINI.CART_LOOP.length) go(j, 2); }
          c.play(i, 'drive');
          break;
        }
        case 2:     // back to park, nose out
          if (c.drive(cart, MINI.CART_PARK.x, MINI.CART_PARK.z, 7, dt, 0.8)) go(j, 0);
          c.play(i, 'drive');
          break;
      }
      // Balls near the cart vanish into it.
      for (let k = 0; k < BN; k++) if ((B.st[k] === 3 || B.st[k] === 2) && !B.res[k] && hyp(B.x[k] - cart.position.x, B.z[k] - cart.position.z) < 3.6) { c.hideBall(k); CART.load++; }
      c.seatOn(i, cart);
    },
  };
  const SIGN = { x: MINI.WASH.x, y: 3.2, z: MINI.WASH.z };
  JOBS[CAST.washer] = {
    reset(c, i) { go(S[i], 0); M[i].item = ITEM.washer; },
    tick(c, i, dt) {
      const j = S[i], hx = SIGN.x, hz = SIGN.z + 4.6;
      switch (j.k) {
        case 0: if (c.walk(i, hx, hz, 8, 'walk', dt) || j.t > 15) go(j, 1); break;
        case 1:   // spray, sweeping across the sign
          c.face(i, SIGN.x, SIGN.z); c.play(i, 'spray');
          if (rng() < dt * (c.calm ? 14 : 26)) c.spray(i, SIGN.x + Math.sin(T * 1.3) * 2.2, SIGN.y + Math.sin(T * 2.1) * 0.8, SIGN.z + 0.3, 1);
          if (j.t > 7 + S[i].a) { go(j, 2); S[i].a = rng() * 4; }
          break;
        case 2:   // step back and admire it
          if (j.t < 0.8) c.walk(i, hx + 0.6, hz + 1.8, 4, 'walk', dt);
          else { c.play(i, 'idle'); c.face(i, SIGN.x, SIGN.z, 3); }
          if (j.t > 0.9 && j.t < 0.9 + dt * 1.01 && rng() < 0.5) c.emote(i, 'heart', 1.4);
          if (j.t > 2.6) go(j, 0);
          break;
      }
    },
  };
  const BANK_EVENT = { at: -99 };
  c.BANK_EVENT = BANK_EVENT;
  const BANKER_AT = { x: ROLES[CAST.banker].home[0], z: ROLES[CAST.banker].home[1] };
  JOBS[CAST.banker] = {
    reset(c, i) { go(S[i], 0); M[i].item = ITEM.clipboard; },
    tick(c, i, dt) {
      const j = S[i];
      switch (j.k) {
        case 0: if (c.walk(i, BANKER_AT.x, BANKER_AT.z, 7, 'walk', dt) || j.t > 15) go(j, 1); break;
        case 1:
          c.turn(i, 0.45, 3); c.play(i, 'write');
          if (T - BANK_EVENT.at < 0.1) { c.replay(i, 'cheer'); go(j, 2); }
          else if (j.t > 9) go(j, 3);
          break;
        case 2: if (j.t > 1.3) go(j, 1); break;   // a little jump for every crumb banked
        case 3: c.play(i, 'idle'); if (j.t > 2.4) go(j, 1); break;
      }
    },
  };
  const NAP_AT = { x: MINI.NAP.x, z: MINI.NAP.z + 2.9 };
  c.NAP_AT = NAP_AT;
  JOBS[CAST.slacker] = {
    reset(c, i) { go(S[i], 0); M[i].item = ITEM.none; },
    tick(c, i, dt) {
      const j = S[i];
      switch (j.k) {
        case 0: if (c.walk(i, NAP_AT.x, NAP_AT.z, 6, 'walk', dt) || j.t > 15) go(j, 1); break;
        case 1: c.turn(i, 0.15, 3); if (j.t > 0.4) { c.play(i, 'sleep'); go(j, 2); } break;
        case 2: c.play(i, 'sleep'); if (j.t > 4) { c.emote(i, 'zzz', 5); j.t = 0; } else if (j.t < dt * 1.01) c.emote(i, 'zzz', 5); break;
      }
    },
  };
  // The rookie: wanders, chases whatever moves, and keeps trying somebody else's job.
  JOBS[CAST.rookie] = {
    reset(c, i) { go(S[i], 0); M[i].item = ITEM.none; },
    tick(c, i, dt) {
      const j = S[i], s = M[i];
      switch (j.k) {
        case 0: { c.feltSpot(spot); j.tx = spot.x; j.tz = spot.z; s.item = ITEM.none; go(j, 1); break; }
        case 1: if (c.walk(i, j.tx, j.tz, 7, 'walk', dt) || j.t > 10) go(j, 2); break;
        case 2: {   // look around, then decide
          c.play(i, 'idle');
          if (j.t > 2) {
            const r = rng();
            let moving = -1;
            for (let k = 0; k < BN; k++) if (B.st[k] === 2 || B.st[k] === 1) { moving = k; break; }
            if (moving >= 0 && r < 0.4) { j.a = moving; c.emote(i, '!', 1); go(j, 3); }
            else if (r < 0.62) { s.item = ITEM.broom; go(j, 5); }
            else if (r < 0.8) { const k = c.nearestBall(s.x, s.z, 30); if (k >= 0) { B.res[k] = 1; j.a = k; s.item = ITEM.club; go(j, 6); } else go(j, 0); }
            else if (r < 0.9) { s.item = ITEM.clipboard; go(j, 8); }
            else go(j, 0);
          }
          break;
        }
        case 3: {   // chase a moving ball, then puzzle over it
          const k = j.a;
          if (B.st[k] === 0 || j.t > 6) { go(j, 0); break; }
          if (c.walk(i, B.x[k], B.z[k] + 1.6, 13, 'jog', dt, 1.2)) { c.emote(i, '?', 1.5); go(j, 4); }
          break;
        }
        case 4: c.play(i, 'idle'); if (B.st[j.a]) c.lookAt(i, B.x[j.a], 0, B.z[j.a], 1); if (j.t > 1.8) { s.look = 0; go(j, 0); } break;
        case 5: c.play(i, 'pretend', 0.7); if (j.t > 4.5) go(j, 0); break;   // sweeping the felt, which nobody asked for
        case 6: {   // takes a swing at a loose ball with a borrowed club
          const k = j.a;
          if (B.st[k] !== 3) { B.res[k] = 0; go(j, 0); break; }
          const ax = B.x[k] - Math.sin(GOLF_YAW) * TEE_BACK, az = B.z[k] - Math.cos(GOLF_YAW) * TEE_BACK;
          if (c.walk(i, ax, az, 7, 'walk', dt, 0.5) || j.t > 8) { s.x = ax; s.z = az; c.replay(i, 'swing'); go(j, 7); }
          break;
        }
        case 7:
          c.turn(i, GOLF_YAW, 8);
          if (j.n !== 1 && j.t > SWING.impact) {   // a feeble dribble
            j.n = 1; const k = j.a; B.res[k] = 0; B.st[k] = 2; B.vx[k] = c.rnd(-3, 3); B.vz[k] = 4; B.vy[k] = 0;
          }
          if (j.t > SWING.dur) { j.n = 0; c.emote(i, '?', 1.5); go(j, 0); }
          break;
        case 8: {   // "helps" the banker
          const b = M[CAST.banker];
          if (c.walk(i, b.x + 2.6, b.z + 0.6, 8, 'walk', dt, 0.5) || j.t > 12) go(j, 9);
          break;
        }
        case 9:
          c.turn(i, 0.45, 4); c.play(i, 'write', 1.6);
          if (j.t > 0.6 && j.t < 0.6 + dt * 1.01 && !S[CAST.banker].busy) c.emote(CAST.banker, 'anger', 1.5);
          if (j.t > 2.6) { c.emote(i, 'sweat', 1.2); go(j, 0); }
          break;
      }
    },
  };
  // Golfers: tee up, swing on their own rhythm, launch a pea at impact, react to the shot.
  const golfer = g => ({
    reset(c, i) { go(S[i], 0); M[i].item = ITEM.club; S[i].n = -1; },
    tick(c, i, dt) {
      const j = S[i], s = M[i], at = GOLF_AT[g];
      switch (j.k) {
        case 0: if (c.walk(i, at.x, at.z, 7, 'walk', dt, 0.3) || j.t > 15) { s.x = at.x; s.z = at.z; go(j, 1); } break;
        case 1:   // address the ball
          c.turn(i, GOLF_YAW, 6); c.play(i, 'idle');
          if (j.n < 0 || B.st[j.n] !== 4) j.n = c.tee(i);
          if (j.t > 0.6 + g * 0.7 + rng() * 0.04) { c.replay(i, 'swing'); go(j, 2); }
          break;
        case 2:
          c.turn(i, GOLF_YAW, 8);
          if (j.n >= 0 && B.st[j.n] === 4 && j.t >= SWING.impact) {
            const k = j.n, shank = rng() < 0.12;
            B.st[k] = 1; B.res[k] = 0;
            if (shank) { B.vx[k] = c.rnd(-14, -8); B.vy[k] = 6; B.vz[k] = 6; j.a = 2; }
            else { B.vx[k] = c.rnd(-9, 5) - g * 3; B.vy[k] = c.rnd(30, 40); B.vz[k] = c.rnd(24, 34); j.a = rng() < 0.25 ? 1 : 0; }
            j.n = -1; sfx?.swing?.(0.15);
          }
          if (j.t > SWING.dur) { go(j, 3); if (j.a === 1) c.replay(i, 'cheer'); if (j.a === 2) c.emote(i, 'anger', 1.6); }
          break;
        case 3:
          if (j.a !== 1) c.play(i, 'idle');
          if (j.t > 1.4 + rng() * 0.05 + g * 0.9) go(j, 1);
          break;
      }
    },
  });
  JOBS[CAST.golferA] = golfer(0);
  JOBS[CAST.golferB] = golfer(1);
  JOBS[GARY] = { reset(c, i) { M[i].on = false; }, tick() {} };
  c.JOBS = JOBS;

  // ------------------------------------------------------------------ solos: the stare (any free mouse, any time)
  function soloTick(i, dt) {
    const j = S[i], s = M[i];
    j.soloT += dt;
    const t = j.soloT;
    c.play(i, 'stare'); s.noblink = true;
    const turnIn = t < 0.7 ? 0 : t < 3 ? smooth01((t - 0.7) / 2.3) : t < 6.3 ? 1 : 1 - smooth01((t - 6.3) / 2.4);
    c.lookCam(i, turnIn);
    if (t > 3.2 && t < 3.2 + dt * 1.01) c.emote(i, rng() < 0.5 ? 'eye' : '!', 2.8);
    if (t > 8.8) { j.solo = 0; s.look = 0; s.noblink = false; return true; }
    return false;
  }
  c.soloTick = soloTick;
  const smooth01 = v => v * v * (3 - 2 * v);

  // ------------------------------------------------------------------ the props' own motion
  function tickBalls(dt) {
    const r = MINI.BALL_R, floor = FELT_Y + r;
    for (let k = 0; k < BN; k++) {
      const st = B.st[k];
      if (!st) continue;
      if (st === 1) {
        B.vy[k] -= GRAV * dt; B.x[k] += B.vx[k] * dt; B.y[k] += B.vy[k] * dt; B.z[k] += B.vz[k] * dt;
        if (B.y[k] <= floor) {
          B.y[k] = floor;
          if (inPond(B.x[k], B.z[k])) { c.splash(B.x[k], 0.5, B.z[k], 6, 14); c.hideBall(k); continue; }
          if (B.vy[k] < -7) { B.vy[k] = -B.vy[k] * 0.36; B.vx[k] *= 0.6; B.vz[k] *= 0.6; } else { B.vy[k] = 0; B.st[k] = 2; }
        }
      } else if (st === 2) {
        const f = Math.exp(-2.4 * dt);
        B.vx[k] *= f; B.vz[k] *= f; B.x[k] += B.vx[k] * dt; B.z[k] += B.vz[k] * dt;
        if (inPond(B.x[k], B.z[k])) { c.splash(B.x[k], 0.5, B.z[k], 4, 10); c.hideBall(k); continue; }
        if (B.x[k] < FELT.x0 || B.x[k] > FELT.x1) B.vx[k] *= -0.4;
        if (B.z[k] > FELT.z1) B.vz[k] *= -0.4;
        B.x[k] = clamp(B.x[k], FELT.x0, FELT.x1); B.z[k] = clamp(B.z[k], MINI.BOUNDS.z0, FELT.z1);
        if (hyp(B.vx[k], B.vz[k]) < 0.35) B.st[k] = 3;
      }
      props.balls.put(k, B.x[k], B.y[k], B.z[k]);
    }
  }
  function tickDrops(dt) {
    for (let k = 0; k < DN; k++) {
      if (D.life[k] <= 0) continue;
      D.life[k] -= dt; D.vy[k] -= GRAV * dt;
      D.x[k] += D.vx[k] * dt; D.y[k] += D.vy[k] * dt; D.z[k] += D.vz[k] * dt;
      if (D.life[k] <= 0 || D.y[k] < 0.1) { D.life[k] = 0; props.drops.hide(k); } else props.drops.put(k, D.x[k], D.y[k], D.z[k]);
    }
  }
  function tickEmotes() {
    for (let k = 0; k < EN; k++) {
      const i = EM.who[k];
      if (i < 0) continue;
      if (EM.until[k] <= T || !M[i].on) { EM.who[k] = -1; props.emotes.hide(k); continue; }
      const s = M[i];
      props.emotes.show(k, EM.kind[k], s.x, s.headY + 1.3 * s.scale, s.z, s.scale);
    }
  }
  function tickStars() {
    let used = 0;
    for (let w = 0; w < 2; w++) {
      const i = ST.who[w];
      if (i < 0 || ST.until[w] <= T) { ST.who[w] = -1; continue; }
      const s = M[i], n = Math.min(5, SN - used), sp = c.calm ? 1.6 : 4.2;
      for (let q = 0; q < n; q++) {
        const a = T * sp + q * Math.PI * 2 / n;
        props.stars.put(used + q, s.x + Math.cos(a) * 1.9 * s.scale, s.headY + 0.3 + Math.sin(a * 2) * 0.25, s.z + Math.sin(a) * 1.9 * s.scale, 1, T * 3 + q);
      }
      used += n;
    }
    for (let q = used; q < SN; q++) props.stars.hide(q);
  }

  // ------------------------------------------------------------------ bits
  const scripts = Object.create(null);
  for (const b of BIT_SCRIPTS) scripts[b.id] = b;
  function startBit(id) {
    const b = scripts[id];
    if (!b) return false;
    bit = b; bitT = 0;
    b.start(c);
    played.push(id);
    return true;
  }
  function endBit() {
    if (!bit) return;
    const b = bit; bit = null;
    b.end(c);
    for (let i = 0; i < N; i++) if (S[i].busy) c.release(i);
    c.hurry = 1; c.inspecting = false; c.stageR = 0;
    for (let i = 0; i < N; i++) { S[i].h = 1; M[i].straight = false; }
    nextAt = T + (GAP[b.id] ?? 8);
  }
  c.endBit = endBit;

  // Nobody stands inside anybody else: a gentle push apart for mice on foot.
  function separate() {
    for (let i = 0; i < N; i++) {
      const a = M[i]; if (!a.on || a.y > 0.6) continue;
      if (c.stageR > 0 && !S[i].busy) {   // bystanders step out of a bit's way
        const qx = a.x - c.stageX, qz = a.z - c.stageZ, qd = hyp(qx, qz);
        if (qd < c.stageR && qd > 0.01) { const k = Math.min(0.25, c.stageR - qd) / qd; a.x += qx * k; a.z += qz * k; }
      }
      for (let j = i + 1; j < N; j++) {
        const o = M[j]; if (!o.on || o.y > 0.6) continue;
        const dx = o.x - a.x, dz = o.z - a.z, d = hyp(dx, dz), min = 2.1 * Math.max(a.scale, o.scale);
        if (d >= min) continue;
        const k = d > 0.01 ? (min - d) / d * 0.5 : 0, ux = d > 0.01 ? dx : 1;
        a.x -= ux * k; a.z -= dz * k; o.x += ux * k; o.z += dz * k;
      }
    }
  }
  function stareWatch(cam, dt) {
    if (cam.zoom === 2 && Math.abs(cam.fx - lastFx) + Math.abs(cam.fz - lastFz) < 0.6) holdT += dt; else holdT = 0;
    lastFx = cam.fx; lastFz = cam.fz;
    if (holdT < 4 || T - lastStare < 25) return;
    let best = -1, bd = 18;
    for (let i = 0; i < N; i++) {
      if (!M[i].on || S[i].busy || S[i].solo || i === CAST.driver || i === CAST.slacker) continue;
      const d = hyp(M[i].x - cam.fx, M[i].z - cam.fz); if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) { c.stareStart(best); lastStare = T; holdT = 0; }
  }

  function dress(L) {
    for (let i = 0; i < N; i++) {
      const s = M[i], r = ROLES[i];
      s.fur = PAL.fur[i % PAL.fur.length]; s.scale = 1; s.girth = 1; s.shoes = 0;
      if (i === GARY) { s.fur = 0x8b8178; s.cloth = 0x6b4a2e; s.hat = HAT.bowler; s.outfit = OUTFIT.suit; s.shoes = 2; s.scale = 1.35; s.girth = 1.22; continue; }
      if (r.staff) { s.cloth = shirtFor(L, i); s.hat = L.hat ? HAT.hard : HAT.cap; s.outfit = L.armour === 2 ? OUTFIT.potlid : L.armour === 1 ? OUTFIT.mattress : OUTFIT.vest; }
      else { s.cloth = r.id === 'golferA' ? 0xe2557a : 0x3fb6e0; s.hat = HAT.visor; s.outfit = OUTFIT.polo; s.shoes = 1; }
    }
  }

  return {
    reset(L) {
      look = L ?? look ?? { staff: [{ shirt: PAL.orange }], hat: false, armour: 0, cheese: 0, calm: false };
      if (bit) { const b = bit; bit = null; b.end(c); }
      T = 0; c.T = 0; bitT = 0; nextAt = BIT_FIRST; deck = createDeck(deckIds, rng); played.length = 0; holdT = 0; lastStare = -99;
      c.calm = mice.calm = !!look.calm;
      c.hurry = 1; c.inspecting = false;
      dress(look);
      cheese = look.cheese ?? 0; world?.setCheese?.(cheese);
      if (!moweEver) incident = 12 + Math.floor(rng() * 40);
      world?.setIncident?.(incident); world?.setPower?.(1); world?.peekEyes?.(0);
      for (let k = 0; k < BN; k++) { B.st[k] = 0; B.res[k] = 0; props.balls.hide(k); }
      // A few balls already lie on the felt, so the picker has work from the first second.
      for (let q = 0; q < Math.min(6, BN); q++) { c.feltSpot(spot); const k = c.launch(spot.x, FELT_Y + MINI.BALL_R, spot.z, 0, 0, 0); B.st[k] = 3; }
      for (let k = 0; k < DN; k++) { D.life[k] = 0; props.drops.hide(k); }
      for (let k = 0; k < EN; k++) { EM.who[k] = -1; props.emotes.hide(k); }
      ST.who[0] = ST.who[1] = -1;
      for (let k = 0; k < (props.cheese?.n ?? 0); k++) props.cheese.hide(k);
      const cart = props.cart; cart.position.set(MINI.CART_PARK.x, 0, MINI.CART_PARK.z); cart.rotation.set(0, 0, 0); cart.visible = true;
      if (cart.userData.hopper) cart.userData.hopper.rotation.x = 0;
      const mw = props.mowe; mw.position.set(MINI.DOCK.x, 0, MINI.DOCK.z); mw.rotation.set(0, -Math.PI / 2, 0); mw.visible = true; mw.userData.eye?.material?.color?.setHex?.(0x55ff77);
      props.kart.visible = false; props.bigBall.visible = false;
      if (props.scope?.userData?.tube) props.scope.userData.tube.rotation.x = 0;
      for (let i = 0; i < N; i++) {
        const s = M[i], h = ROLES[i]?.home ?? [MINI.GATE.x, MINI.GATE.z];
        s.x = h[0]; s.z = h[1]; s.y = 0; s.yaw = 0; s.clip = 'idle'; s.rate = 1;
        S[i].busy = false; S[i].solo = 0; S[i].h = 1;
        c.release(i);
      }
      // Start everyone already at work (no long walk-ons): golfers at the tee, the slacker asleep, the washer spraying.
      for (const i of [CAST.golferA, CAST.golferB]) { const a = GOLF_AT[i === CAST.golferA ? 0 : 1]; M[i].x = a.x; M[i].z = a.z; M[i].yaw = GOLF_YAW; }
      M[CAST.slacker].x = NAP_AT.x; M[CAST.slacker].z = NAP_AT.z;
      M[CAST.washer].x = SIGN.x; M[CAST.washer].z = SIGN.z + 4.6; M[CAST.washer].yaw = Math.PI;
      M[CAST.banker].x = BANKER_AT.x; M[CAST.banker].z = BANKER_AT.z;
      c.seatOn(CAST.driver, cart); go(S[CAST.driver], 0); S[CAST.driver].t = 3;
    },
    tick(dt, t, cam) {
      dt = Math.min(dt, 0.1);
      T += dt; c.T = T; c.dt = dt;
      if (cam) { const k = c.cam; k.fx = cam.fx; k.fz = cam.fz; k.dist = cam.dist; k.zoom = cam.zoom; k.x = cam.x; k.y = cam.y; k.z = cam.z; }
      if (!bit && T >= nextAt) startBit(deck.next());
      if (bit) { bitT += dt; c.bt = bitT; if (bit.tick(c, bitT, dt) || bitT > 20) endBit(); }
      for (let i = 0; i < N; i++) {
        const j = S[i];
        if (!M[i].on && i !== GARY) continue;
        if (j.busy) continue;
        if (j.solo) { soloTick(i, dt); continue; }
        j.h = c.inspecting ? 2 : 1; M[i].straight = c.inspecting;
        const dj = dt * j.h;
        j.t += dj;
        JOBS[i]?.tick(c, i, dj);
      }
      separate();
      if (cam) stareWatch(cam, dt);
      tickBalls(dt); tickDrops(dt); tickEmotes(); tickStars();
    },
    force(id) { if (!scripts[id]) return false; endBit(); return startBit(id); },
    pause() { for (let k = 0; k < EN; k++) { EM.who[k] = -1; props.emotes.hide(k); } },
    state() { return { bit: bit ? bit.id : null, t: bit ? bitT : T, played: played.slice() }; },
  };
}
