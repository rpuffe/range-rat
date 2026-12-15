// Range Rat²: the bits. Each is a small state machine with a setup, a gag and a payoff:
//   { id, start(c), tick(c, t, dt) -> true when done, end(c) }
// c is show.js's context (walk, play, emote, claim, launch, spray, drive...). A bit claims the mice it needs; show.js
// releases every claimed mouse when the bit ends (or is cut short by force()), which sends them back to their jobs.
// end() puts the props back. Bit state lives in one reused object per bit: nothing is allocated while a bit runs.
import { MINI } from './layout.js';
import { SWING, ONESHOT, EXPR, springy } from './clips.js';
import { ITEM } from './mice.js';

const FELT_Y = 0.4, R = MINI.GOLF_R, F = MINI.FELT;
const hyp = (a, b) => Math.sqrt(a * a + b * b);   // Math.hypot boxes its arguments: not in a frame loop
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
// Phase helpers: st.k is the phase, st.t its time. once(st, at, dt): true on the frame st.t passes `at`.
const next = st => { st.k++; st.t = 0; st.f = 0; };
const once = (st, at, dt) => st.t >= at && st.t - dt < at;
const ph = () => ({ k: 0, t: 0, f: 0 });

// ---------------------------------------------------------------- bigball: the rookie and a real golf ball
const bb = { ...ph(), x: 0, z: 0, y: 0, vy: 0, v: 0, hit: 0 };
const bigball = {
  id: 'bigball',
  start(c) {
    const i = c.i.rookie, s = c.M[i]; c.claim(i);
    Object.assign(bb, ph(), { x: clamp(s.x + 6, F.x0 + 8, F.x1 - 12), z: clamp(s.z, F.z0 + 8, F.z1 - 8), y: 48, vy: 0, v: 0, hit: 0 });
    if (c.inPond(bb.x, bb.z, 9)) { bb.x = 8; bb.z = 12; }
    const o = c.props.bigBall; o.visible = true; o.position.set(bb.x, bb.y, bb.z); o.rotation.set(0, 0, 0);
    c.stage(bb.x + 2, bb.z, 11);
  },
  tick(c, t, dt) {
    const st = bb, i = c.i.rookie, s = c.M[i], o = c.props.bigBall, g = FELT_Y + R;
    st.t += dt;
    switch (st.k) {
      case 0:   // it falls out of the sky
        st.vy -= 130 * dt; st.y += st.vy * dt;
        if (st.y <= g) { st.y = g; if (st.vy < -12) { if (!st.hit++) { c.replay(i, 'startle'); c.emote(i, '!', 1.4); c.sfx?.clonk?.(); } st.vy = -st.vy * 0.34; } else { st.vy = 0; next(st); } }
        c.face(i, st.x, st.z, 8); if (!st.hit) c.play(i, 'idle');
        break;
      case 1:   // sizes it up
        if (st.t > 0.7 && c.walk(i, st.x - R - 1.7, st.z + 0.4, 7, 'walk', dt, 0.4)) { c.face(i, st.x, st.z, 10); c.play(i, 'idle'); if (!st.f++) c.emote(i, '?', 1.4); if (st.f > 24) next(st); }
        else if (st.t > 5) next(st);
        break;
      case 2:   // up it goes, and it is far too heavy
        if (st.t < dt * 1.5) { c.play(i, 'heave'); c.emote(i, 'sweat', 2.6); }
        c.turn(i, 0, 3);
        s.x += Math.sin(st.t * 2.2) * 1.6 * dt; s.z += Math.cos(st.t * 1.5) * 0.8 * dt;
        st.x = lerp(st.x, s.x, st.t * 3); st.z = lerp(st.z, s.z - 0.6, st.t * 3); st.y = lerp(st.y, s.headY + R - 0.7, st.t * 2.5);
        if (st.t > 2.4) { c.replay(i, 'flop'); next(st); }
        break;
      case 3:   // it comes down on top of it
        st.y = lerp(s.headY + R - 0.7, g + 1.1, st.t / 0.35); st.z = lerp(s.z - 0.6, s.z - 2.4, st.t / 0.35);
        if (st.t > 0.35 && !st.f++) { s.squish = c.calm ? 1 : 0.35; c.sfx?.boing?.(); s.expr = EXPR.ko; }
        if (st.t > 0.55) next(st);
        break;
      case 4:   // and rolls right over it
        st.x += 6 * dt; st.y = g + 1.1 * Math.max(0, 1 - st.t * 1.4); o.rotation.z -= 6 * dt / R;
        if (st.t > 1.0) next(st);
        break;
      case 5:   // pop back into shape
        s.squish = c.calm ? 1 : lerp(0.35, 1, springy(st.t / 0.7));
        if (once(st, 0.3, dt)) c.stars(i, 1.6);
        if (st.t > 1.1) { c.play(i, 'sit'); s.expr = -1; s.squish = 1; next(st); }
        break;
      case 6:   // an idea
        if (st.t > 0.7) c.play(i, 'idle');
        if (once(st, 0.8, dt)) c.emote(i, '!', 1.2);
        if (st.t > 1.0) next(st);
        break;
      case 7:   // round the far side to push it
        if (c.walk(i, st.x + R + 1.5, st.z, 11, 'jog', dt, 0.4) || st.t > 2.5) { s.x = st.x + R + 1.5; s.z = st.z; next(st); }
        break;
      case 8:   // push, very slowly
        c.turn(i, -Math.PI / 2, 8); c.play(i, 'push');
        st.x -= 0.75 * dt; o.rotation.z += 0.75 * dt / R; s.x = st.x + R + 1.4;
        if (once(st, 0.4, dt)) c.emote(i, 'sweat', 3);
        if (st.t > 2.6) next(st);
        break;
      case 9:   // a breather
        c.play(i, 'idle'); c.lookCam(i, 0.7);
        if (once(st, 0.2, dt)) c.emote(i, 'heart', 1);
        if (st.t > 0.7) { s.look = 0; next(st); }
        break;
      case 10:  // it rolls back
        st.v = Math.min(9, st.v + 6 * dt); st.x += st.v * dt; o.rotation.z -= st.v * dt / R; st.z += st.v * 0.3 * dt;
        if (once(st, 0.3, dt)) { c.replay(i, 'startle'); c.emote(i, '!', 1.2); }
        if (st.t > 0.3 && st.t < 1.0) s.z = lerp(s.z, st.z + 4.5, st.t);
        if (st.t > 1.2) { c.play(i, 'idle'); c.lookAt(i, st.x, g, st.z, 1); }
        if (once(st, 1.6, dt)) c.emote(i, 'dots', 1.5);
        if (st.t > 2.2) return true;
        break;
    }
    o.position.set(st.x, st.y, st.z);
    if (st.x > MINI.BOUNDS.x1 + 6) o.visible = false;
    return false;
  },
  end(c) { c.props.bigBall.visible = false; },
};

// ---------------------------------------------------------------- cheese: a tug of war, and a third party
const ch = { ...ph(), x: 0, z: 0, wx: 0 };
const cheese = {
  id: 'cheese',
  start(c) {
    const A = c.i.picker, B = c.i.rookie, T = c.i.slacker;
    c.claim(A); c.claim(B); c.claim(T);
    Object.assign(ch, ph(), { x: -12, z: -13, wx: -12 });
    c.props.cheese?.put(0, ch.x, FELT_Y + 0.45, ch.z, 1, 0.4);
    c.stage(ch.x, ch.z, 8);
  },
  tick(c, t, dt) {
    const st = ch, A = c.i.picker, B = c.i.rookie, T = c.i.slacker, M = c.M, cz = c.props.cheese;
    st.t += dt;
    switch (st.k) {
      case 0:
        if (once(st, 0.05, dt)) { c.emote(A, 'cheese', 1.2); c.emote(B, 'cheese', 1.2); }
        c.face(A, st.x, st.z); c.face(B, st.x, st.z); c.play(A, 'idle'); c.play(B, 'idle');
        if (st.t > 0.7) next(st);
        break;
      case 1: {  // the race
        const a = c.walk(A, st.x - 2.4, st.z, 18, 'jog', dt, 0.3), b = c.walk(B, st.x + 2.4, st.z, 18, 'jog', dt, 0.3);
        if ((a && b) || st.t > 3.5) { M[A].x = st.x - 2.4; M[A].z = st.z; M[B].x = st.x + 2.4; M[B].z = st.z; next(st); }
        break;
      }
      case 2: {  // tug of war, with words
        const pull = Math.sin(st.t * 3.2) * 0.8;
        st.wx = st.x + pull;
        cz?.put(0, st.wx, 2.5, st.z, 1, 0.4 + pull * 0.2);
        M[A].x = st.wx - 2.4; M[B].x = st.wx + 2.4;
        c.face(A, st.wx, st.z, 10); c.face(B, st.wx, st.z, 10);
        const arguing = st.t % 3 > 2;
        c.play(A, arguing ? 'argue' : 'tug'); c.play(B, arguing ? 'argue' : 'tug');
        if (once(st, 0.6, dt) || once(st, 2.4, dt)) c.emote(A, 'anger', 1.2);
        if (once(st, 1.5, dt) || once(st, 3.3, dt)) c.emote(B, 'anger', 1.2);
        // Meanwhile, the slacker wakes and tiptoes up behind them.
        if (st.t > 0.8) {
          if (st.t < 1.8) { if (once(st, 0.85, dt)) { c.replay(T, 'startle'); c.emote(T, 'cheese', 1.2); } }
          else if (c.walk(T, st.wx, st.z - 2.3, 5, 'tiptoe', dt, 0.3)) { c.face(T, st.wx, st.z + 3, 6); c.play(T, 'idle'); st.f = 1; }
        }
        if ((st.f && st.t > 4.4) || st.t > 6.5) next(st);
        break;
      }
      case 3:   // swipe: and both of them go over backwards
        if (st.t < dt * 1.5) { cz?.hide(0); M[T].item = ITEM.cheese; c.replay(A, 'flop'); c.replay(B, 'flop'); }
        if (st.t > 0.5) next(st);
        break;
      case 4:   // the slacker strolls off, humming
        c.walk(T, st.x - 12, st.z - 7, 5, 'walk', dt);
        if (once(st, 0.1, dt)) c.emote(T, 'note', 2.4);
        if (st.t > 1.1) { c.play(A, 'sit'); c.play(B, 'sit'); }
        if (st.t > 1.5) { c.lookAt(A, M[T].x, 4, M[T].z, 1); c.lookAt(B, M[T].x, 4, M[T].z, 1); }
        if (once(st, 1.6, dt)) { c.emote(A, '!', 1.4); c.emote(B, '!', 1.4); }
        if (st.t > 2.4) next(st);
        break;
      case 5:   // a long look
        c.walk(T, st.x - 12, st.z - 7, 5, 'walk', dt);
        c.play(A, 'stare'); c.play(B, 'stare'); M[A].noblink = M[B].noblink = true;
        c.lookAt(A, M[T].x, 4, M[T].z, 1); c.lookAt(B, M[T].x, 4, M[T].z, 1);
        if (st.t > 1.1) { M[A].look = M[B].look = 0; M[A].noblink = M[B].noblink = false; next(st); }
        break;
      case 6:   // after it!
        if (once(st, 0.3, dt)) { c.emote(T, '!', 1); c.lookAt(T, M[A].x, 4, M[A].z, 1); }
        if (st.t > 0.6) { M[T].look = 0; c.walk(T, -38, 16, 14, 'run', dt, 1); }
        c.walk(A, M[T].x + 1, M[T].z + 3, 13, 'run', dt, 2.5); c.walk(B, M[T].x - 2, M[T].z + 5, 12.5, 'run', dt, 2.5);
        if (st.t > 3.0) return true;
        break;
    }
    return false;
  },
  end(c) { c.props.cheese?.hide(0); },
};

// ---------------------------------------------------------------- gary: the inspection
const ga = { ...ph(), verdict: 0 };
const gary = {
  id: 'gary',
  start(c) {
    const G = c.i.gary, L = c.i.slacker, k = c.props.kart;
    c.claim(G); c.claim(L);
    Object.assign(ga, ph(), { verdict: c.rng() < 0.5 ? 1 : 0 });
    c.M[G].on = true; c.M[G].item = ITEM.clipboard;
    k.visible = true; k.position.set(MINI.GATE.x, 0, MINI.GATE.z); k.rotation.set(0, Math.atan2(MINI.INSPECT.x - MINI.GATE.x, MINI.INSPECT.z - MINI.GATE.z), 0);
    c.seatOn(G, k);
    c.stage(MINI.INSPECT.x, MINI.INSPECT.z, 6);
  },
  tick(c, t, dt) {
    const st = ga, G = c.i.gary, L = c.i.slacker, M = c.M, k = c.props.kart, g = M[G];
    st.t += dt;
    // The slacker: woken by the kart, then the busiest mouse on the range.
    if (st.k < 5) {
      if (t < 0.6) c.play(L, 'sleep');
      else if (t < 1.6) { if (t - dt < 0.6) { c.replay(L, 'startle'); c.emote(L, '!', 1.2); c.unstars(L); } }
      else { M[L].item = ITEM.broom; c.play(L, 'pretend', st.k === 3 && ga.verdict === 0 ? 1.7 : 1.1); if (t - dt < 1.6) c.emote(L, 'sweat', 6); c.face(L, g.x, g.z, 3); }
    }
    if (t > 0.6) c.inspecting = true;
    switch (st.k) {
      case 0:   // the kart rolls in from the gate
        c.play(G, 'drive');
        if (c.drive(k, MINI.INSPECT.x, MINI.INSPECT.z, 13, dt, 0.8) || st.t > 6) next(st);
        c.seatOn(G, k);
        break;
      case 1: {  // out he gets
        const sx = Math.cos(k.rotation.y), sz = -Math.sin(k.rotation.y);
        g.y = 0; g.x = k.position.x + sx * 4.2; g.z = k.position.z + sz * 4.2 + 1.5; g.yaw = 0.3; c.play(G, 'idle');
        if (st.t > 0.5) next(st);
        break;
      }
      case 2:   // looks everyone over, writes things down
        c.play(G, 'write');
        if (st.t < 1.6) c.lookAt(G, M[c.i.golferA].x, 4, M[c.i.golferA].z, 0.6); else c.lookAt(G, M[c.i.picker].x, 4, M[c.i.picker].z, 0.6);
        if (st.t > 3.2) next(st);
        break;
      case 3:   // and then at the slacker
        c.lookAt(G, M[L].x, 4, M[L].z, 1); c.face(G, M[L].x, M[L].z, 2);
        c.play(G, st.t < 0.8 ? 'idle' : ga.verdict ? 'nod' : 'shake');
        if (once(st, 0.3, dt)) c.emote(G, 'dots', 1.2);
        if (once(st, 1.2, dt)) c.emote(L, ga.verdict ? 'heart' : 'sweat', 1.4);
        if (st.t > 2.4) { g.look = 0; next(st); }
        break;
      case 4:   // back in
        c.seatOn(G, k); c.play(G, 'drive');
        if (st.t > 0.4) next(st);
        break;
      case 5:   // and away; the slacker is asleep before he is out of the gate
        c.play(G, 'drive');
        if (st.t > 1) c.inspecting = false;
        if (st.t < 0.9) c.face(L, g.x, g.z, 3);
        if (once(st, 0.9, dt)) { M[L].item = ITEM.none; c.replay(L, 'yawn'); }
        if (st.t > 0.9 + ONESHOT.yawn) { c.walk(L, c.NAP_AT.x, c.NAP_AT.z, 5, 'walk', dt, 0.6) || (c.play(L, 'sleep'), c.turn(L, 0.15, 4)); }
        if (once(st, 1.0 + ONESHOT.yawn + 0.8, dt)) c.emote(L, 'zzz', 4);
        if (c.drive(k, MINI.GATE.x, MINI.GATE.z, 14, dt, 1.5) || st.t > 7) return true;
        c.seatOn(G, k);
        break;
    }
    return false;
  },
  end(c) { c.props.kart.visible = false; c.inspecting = false; },
};

// ---------------------------------------------------------------- bonk: a pea to the head
const bo = { ...ph(), ball: -1, hitAt: 99, sorry: 0, cx: 0, cz: 0 };
const bonk = {
  id: 'bonk',
  start(c) {
    const P = c.i.picker, G = c.i.golferA, at = c.GOLF_AT[0];
    c.claim(P); c.claim(G);
    Object.assign(bo, ph(), { ball: -1, hitAt: 99, sorry: c.rng() < 0.5 ? 1 : 0 });
    c.M[G].x = at.x; c.M[G].z = at.z; c.M[G].yaw = c.GOLF_YAW; c.M[G].item = ITEM.club;
    bo.ball = c.tee(G); c.replay(G, 'swing');
    c.stage(c.M[P].x, c.M[P].z, 6);
  },
  tick(c, t, dt) {
    const st = bo, P = c.i.picker, G = c.i.golferA, M = c.M, p = M[P], B = c.B;
    st.t += dt;
    if (st.k === 0) {
      c.turn(G, c.GOLF_YAW, 8); c.play(P, 'idle');
      if (t >= SWING.impact && st.ball >= 0 && B.st[st.ball] === 4) {   // straight at the picker's head
        const k = st.ball, T = 1.25, dx = p.x - B.x[k], dz = p.z - B.z[k], dy = p.headY - 0.6 - B.y[k];
        B.st[k] = 1; B.res[k] = 0; B.vx[k] = dx / T; B.vz[k] = dz / T; B.vy[k] = (dy + 0.5 * 55 * T * T) / T;
        st.hitAt = t + T;
      }
      if (t >= st.hitAt) {
        const k = st.ball;
        B.vy[k] = 16; B.vx[k] = c.rnd(-8, 8); B.vz[k] = c.rnd(3, 8);
        c.sfx?.bonk?.();
        p.yaw = Math.atan2(M[G].x - p.x, M[G].z - p.z);
        c.replay(P, 'flop'); c.stars(P, 6.2); c.emote(G, '!', 0.9);
        next(st);
      }
      return false;
    }
    const h = st.t;   // since the hit
    if (h > 0.6 && h < 3.8) {
      if (st.sorry) { c.play(G, 'wave'); if (h - dt < 0.6) c.emote(G, 'sweat', 2.4); }
      else { c.play(G, 'whistle'); if (h - dt < 0.6) c.emote(G, 'note', 2.4); }
    } else if (h >= 3.8) { c.play(G, 'idle'); c.turn(G, c.GOLF_YAW, 4); }
    if (h > 2.6 && h < 3.4) c.play(P, 'sit');
    else if (h >= 3.4 && h < 6.4) {
      if (h - dt < 3.4) { st.cx = p.x; st.cz = p.z + 2.5; }
      const a = (h - 3.4) * 1.6;
      c.walk(P, st.cx + Math.sin(a) * 2.5, st.cz - Math.cos(a) * 2.5, 3.2, 'stagger', dt, 0.1);
    } else if (h >= 6.4) {
      c.play(P, 'idle'); c.lookAt(P, M[G].x, 4, M[G].z, 1);
      if (h - dt < 6.4) { c.unstars(P); c.emote(P, 'anger', 1.4); }
      if (h > 7.8) return true;
    }
    return false;
  },
  end(c) { c.unstars(c.i.picker); },
};

// ---------------------------------------------------------------- mowe: the rogue mower
const FLEE = ['picker', 'rookie', 'golferA', 'golferB'];
const mw = { ...ph(), hp: 1, green: -1, docked: -1, at: 0, victim: -1 };
const mowe = {
  id: 'mowe',
  start(c) {
    for (const r of FLEE) c.claim(c.i[r]);
    c.claim(c.i.washer); c.claim(c.i.driver);
    Object.assign(mw, ph(), { hp: 1, green: -1, docked: -1, at: 0, victim: -1 });
    const o = c.props.mowe; o.visible = true; o.position.set(MINI.DOCK.x, 0, MINI.DOCK.z); o.rotation.set(0, -Math.PI / 2, 0);
  },
  tick(c, t, dt) {
    const st = mw, o = c.props.mowe, ud = o.userData, M = c.M, eye = ud.eye?.material?.color;
    st.t += dt;
    // Lights brown out while it is loose.
    const pw = st.green < 0 ? (t < 1.2 ? 1 - 0.62 * t / 1.2 : 0.38 + (c.calm ? 0 : 0.1 * Math.sin(t * 23) * (Math.sin(t * 3.1) > 0.5 ? 1 : 0))) : lerp(0.38, 1, (t - st.green) / 2);
    c.world?.setPower?.(pw);
    if (ud.key) ud.key.rotation.z += dt * (t < 1.2 ? 22 : st.green < 0 ? 9 : 2);
    if (t < 1.2) {
      if (eye && t > 0.4) eye.setHex(0xff2a1a);
      if (t > 0.5 && t - dt <= 0.5) for (let q = 0; q < FLEE.length; q++) { c.emote(c.i[FLEE[q]], '!', 1.2); c.replay(c.i[FLEE[q]], 'startle'); }
    }
    // MOW-E: picks a victim, chases it, and every few seconds switches to whoever is furthest away (so it crosses the
    // felt and scatters everybody) until the washers win; then it trundles home.
    if (t >= 1.2 && st.green < 0) {
      if (st.at <= t) {
        let best = -1, bd = -1;
        const v = st.victim >= 0 ? M[st.victim] : o.position;
        for (let q = 0; q < FLEE.length; q++) { const i = c.i[FLEE[q]], d = hyp(M[i].x - v.x, M[i].z - v.z); if (i !== st.victim && d > bd) { bd = d; best = i; } }
        st.victim = best; st.at = t + 2.8;
      }
      const slow = 1 - 0.7 * (1 - Math.max(0, st.hp)), vm = M[st.victim];
      if (hyp(vm.x - o.position.x, vm.z - o.position.z) > 2) c.drive(o, vm.x, vm.z, 12.5 * slow, dt, 1.5);
      if (ud.reel) ud.reel.rotation.x += dt * 14 * slow;
      if (t > 9.4) st.hp = 0;
      if (st.hp <= 0) { st.green = t; c.emote(c.i.washer, 'heart', 1.5); }
    } else if (st.green >= 0) {
      const g = t - st.green;
      if (eye) eye.setHex(!c.calm && g < 0.6 && Math.floor(g * 10) % 2 ? 0xff2a1a : 0x55ff77);
      if (g > 0.9 && st.docked < 0) {
        if (c.drive(o, MINI.DOCK.x, MINI.DOCK.z, 12, dt, 0.8)) { st.docked = t; c.moweDone(); }
        if (ud.reel) ud.reel.rotation.x += dt * 4;
      }
      if (st.docked >= 0) { o.rotation.y += (-Math.PI / 2 - o.rotation.y) * Math.min(1, dt * 4); if (t - st.docked > 0.8) return true; }
    }
    // The fleeing crowd: arms up, away from it, round the felt.
    for (let q = 0; q < FLEE.length; q++) {
      const i = c.i[FLEE[q]], s = M[i];
      if (st.green >= 0) {
        const g = t - st.green;
        if (g > 0.4 && g < 3.2) { if (g - dt <= 0.4) c.replay(i, 'cheer'); c.play(i, 'cheer'); }
        else { c.play(i, 'idle'); c.lookAt(i, o.position.x, 2, o.position.z, 0.8); }
        continue;
      }
      if (t < 1.2) { c.face(i, o.position.x, o.position.z); if (t < 0.5) c.play(i, 'idle'); continue; }
      const dx = s.x - o.position.x, dz = s.z - o.position.z, d = hyp(dx, dz) || 1;
      if (d > 34 && i !== st.victim) { c.play(i, 'stare'); c.lookAt(i, o.position.x, 2, o.position.z, 1); continue; }
      s.look = 0;
      // Away from it, veering toward the open felt (and so toward you).
      const a = Math.atan2(dx, dz) + (q % 2 ? 0.6 : -0.6);
      let tx = s.x + Math.sin(a) * 9 + (0 - s.x) * 0.15, tz = s.z + Math.cos(a) * 9 + (18 - s.z) * 0.15;
      tx = clamp(tx, F.x0 + 3, F.x1 - 3); tz = clamp(tz, F.z0 + 2, 28);   // (28: still in the shot at the mid zoom)
      c.walk(i, tx, tz, i === st.victim ? 16 : 14, 'run', dt, 0.5);
      if (once(st, 2 + q * 0.7, dt) || once(st, 5 + q * 0.6, dt)) c.emote(i, q % 2 ? 'sweat' : '!', 1.4);
    }
    // Two pressure washers.
    const W = MOWE_SQUAD; W[0] = c.i.washer; W[1] = c.i.driver;
    for (let q = 0; q < 2; q++) {
      const i = W[q], s = M[i];
      if (t < 1.5) {
        if (q === 1 && t - dt < 0.2) { const cart = c.props.cart; s.y = 0; s.x = cart.position.x + 4; s.z = cart.position.z + 2; }
        c.face(i, o.position.x, o.position.z); c.play(i, 'idle');
        if (once(st, 0.6 + q * 0.3, dt)) c.emote(i, q ? '!' : 'anger', 1.2);
        continue;
      }
      if (q === 1) s.item = ITEM.washer;
      if (st.green >= 0) { const g = t - st.green; if (g > 0.4 && g < 3.2) c.play(i, 'cheer'); else c.play(i, 'idle'); continue; }
      const side = q ? -1 : 1, ang = o.rotation.y + side * Math.PI / 2;
      const tx = o.position.x + Math.sin(ang) * 6.5, tz = o.position.z + Math.cos(ang) * 6.5;
      const d = hyp(s.x - o.position.x, s.z - o.position.z);
      if (d < 9 || t > 7) {
        c.face(i, o.position.x, o.position.z, 10); c.play(i, 'spray');
        if (d < 14) { if (c.rng() < dt * (c.calm ? 16 : 30)) c.spray(i, o.position.x, 2.2, o.position.z, 1); if (t > 4) st.hp -= dt / 4.8 / 2; }
        if (d > 7) c.walk(i, tx, tz, 4, 'walk', dt, 0.5);
      } else c.walk(i, tx, tz, 15, 'jog', dt, 0.5);
    }
    return false;
  },
  end(c) {
    const o = c.props.mowe; o.position.set(MINI.DOCK.x, 0, MINI.DOCK.z); o.rotation.set(0, -Math.PI / 2, 0);
    o.userData.eye?.material?.color?.setHex?.(0x55ff77);
    c.world?.setPower?.(1);
    if (mw.docked < 0 && mw.green >= 0) c.moweDone();
  },
};

// ---------------------------------------------------------------- stuck: the cart bogs down by the pond
const HELPERS = ['picker', 'rookie', 'washer', 'banker', 'golferA', 'golferB'];
const PUSH = new Int8Array(3);
const sk = { ...ph() };
const stuck = {
  id: 'stuck',
  start(c) { c.claim(c.i.driver); Object.assign(sk, ph()); c.stage(MINI.STUCK.x, MINI.STUCK.z, 7); },
  tick(c, t, dt) {
    const st = sk, D = c.i.driver, cart = c.props.cart, M = c.M;
    st.t += dt;
    const fx = Math.sin(cart.rotation.y), fz = Math.cos(cart.rotation.y);
    switch (st.k) {
      case 0:   // heads for the pond's edge
        c.play(D, 'drive');
        if (c.drive(cart, MINI.STUCK.x, MINI.STUCK.z, 18, dt, 0.8) || st.t > 4.5) next(st);
        break;
      case 1:   // bogged: wheels spinning, mud flying, a driver losing patience
        cart.position.y = -0.5 * Math.min(1, st.t / 0.3);
        c.spin(cart, 30 * dt);
        if (c.rng() < dt * 18) c.splash(cart.position.x - fx * 3.5, 0.6, cart.position.z - fz * 3.5, 1, 14);
        c.play(D, 'drive', 3);
        if (once(st, 0.3, dt)) c.emote(D, 'anger', 1.6);
        if (once(st, 0.9, dt)) {   // the three nearest come running
          PUSH.fill(-1);
          for (let q = 0; q < 3; q++) {
            let best = -1, bd = 1e9;
            for (let h = 0; h < HELPERS.length; h++) { const i = c.i[HELPERS[h]], d = c.dist(i, cart.position.x, cart.position.z); if (d < bd && PUSH.indexOf(i) < 0) { bd = d; best = i; } }
            PUSH[q] = best; c.claim(best); c.emote(best, '!', 1);
          }
        }
        if (st.t > 1.5) next(st);
        break;
      case 2: {  // three helpers line up behind it
        let all = true;
        for (let q = 0; q < 3; q++) {
          const i = PUSH[q], off = (q - 1) * 2.5, tx = cart.position.x - fx * 6.2 + fz * off, tz = cart.position.z - fz * 6.2 - fx * off;
          if (!c.walk(i, tx, tz, 18, 'jog', dt, 0.4)) all = false; else { c.turn(i, cart.rotation.y, 8); c.play(i, 'idle'); }
          if (st.t > 3.8) { M[i].x = tx; M[i].z = tz; M[i].yaw = cart.rotation.y; }
        }
        c.spin(cart, 12 * dt); c.play(D, 'drive', 2);
        if (all || st.t > 3.8) next(st);
        break;
      }
      case 3:   // one, two, THREE
        for (let q = 0; q < 3; q++) { const i = PUSH[q]; c.turn(i, cart.rotation.y, 8); c.play(i, 'push'); if (once(st, 0.3 + q * 0.6, dt)) c.emote(i, '!', 0.7); }
        if (once(st, 0.5, dt)) c.emote(D, 'sweat', 2);
        c.spin(cart, 25 * dt);
        if (c.rng() < dt * 14) c.splash(cart.position.x - fx * 3.5, 0.6, cart.position.z - fz * 3.5, 1, 14);
        if (st.t > 2.6) { for (let q = 0; q < 3; q++) c.replay(PUSH[q], 'faceplant'); c.sfx?.boing?.(); next(st); }
        break;
      case 4:   // it pops free, and they all go flat on their faces
        cart.position.y = Math.min(0, cart.position.y + dt * 3);
        { const v = Math.max(0, 16 - st.t * 10); cart.position.x += fx * v * dt; cart.position.z += fz * v * dt; c.spin(cart, v * dt); }
        if (st.t < 0.3) for (let q = 0; q < 3; q++) { const i = PUSH[q]; M[i].x += fx * 5 * dt; M[i].z += fz * 5 * dt; }
        if (once(st, 0.4, dt)) c.emote(D, 'heart', 1.4);
        if (once(st, 1.7, dt)) for (let q = 0; q < 3; q++) c.play(PUSH[q], 'sit');
        if (once(st, 2.3, dt)) c.emote(PUSH[2], 'anger', 1.3);
        if (st.t > 2.9) return true;
        break;
    }
    c.seatOn(D, cart);
    return false;
  },
  end(c) { c.props.cart.position.y = 0; },
};

// ---------------------------------------------------------------- stare: one mouse notices you
const STARERS = ['picker', 'rookie', 'banker', 'washer', 'golferA', 'golferB'];
const sr = { who: -1 };
const stare = {
  id: 'stare',
  start(c) {
    let best = -1, bd = 1e9;
    for (const r of STARERS) { const i = c.i[r], d = c.dist(i, c.cam.fx, c.cam.fz); if (d < bd) { bd = d; best = i; } }
    sr.who = best; c.claim(best); c.stareStart(best);
  },
  tick(c, t, dt) { return c.soloTick(sr.who, dt); },
  end(c) { if (sr.who >= 0) { c.S[sr.who].solo = 0; c.M[sr.who].look = 0; } },
};

// ---------------------------------------------------------------- scope: the telescope, and what it sees upstairs
const SC = ['rookie', 'picker', 'washer', 'golferB'];
const so = { ...ph(), a: -1, b: -1, ex: 0, ez: 0 };
const scope = {
  id: 'scope',
  start(c) {
    let a = -1, b = -1, da = 1e9, db = 1e9;
    for (const r of SC) { const i = c.i[r], d = c.dist(i, MINI.SCOPE.x, MINI.SCOPE.z); if (d < da) { b = a; db = da; a = i; da = d; } else if (d < db) { b = i; db = d; } }
    Object.assign(so, ph(), { a, b, ex: MINI.SCOPE.x - 2.4, ez: MINI.SCOPE.z + 0.5 });
    c.claim(a); c.claim(b); c.stage(MINI.SCOPE.x - 2, MINI.SCOPE.z + 1, 7);
  },
  tick(c, t, dt) {
    const st = so, A = st.a, B = st.b, M = c.M, tube = c.props.scope?.userData?.tube;
    st.t += dt;
    if (st.k < 5 && !c.walk(B, MINI.SCOPE.x - 5.5, MINI.SCOPE.z + 4, 16, 'jog', dt, 0.4)) { /* on the way over */ } else if (st.k < 5) { c.play(B, 'idle'); c.face(B, M[A].x, M[A].z); }
    switch (st.k) {
      case 0:
        if (c.walk(A, st.ex, st.ez, 18, 'jog', dt, 0.3) || st.t > 4.5) { M[A].x = st.ex; M[A].z = st.ez; next(st); }
        break;
      case 1:   // one eye to the glass
        c.turn(A, Math.PI / 2, 8); c.play(A, 'scope');
        if (tube) tube.rotation.x = lerp(0, -0.35, st.t);
        if (st.t > 2.0) { c.replay(A, 'startle'); c.emote(A, '!', 1.3); next(st); }
        break;
      case 2: if (st.t > ONESHOT.startle) { M[A].item = ITEM.clipboard; next(st); } break;
      case 3:   // scribbled notes
        c.play(A, 'write', 2.2); c.face(A, M[B].x, M[B].z, 3);
        if (once(st, 0.2, dt)) c.emote(A, 'dots', 1.4);
        if (st.t > 1.4) next(st);
        break;
      case 4:   // shows the neighbour
        c.face(A, M[B].x, M[B].z, 6); c.play(A, 'write', 0.3);
        c.lookAt(B, M[A].hx, M[A].hy, M[A].hz, 1);
        if (once(st, 0.5, dt)) c.emote(B, '?', 1.2);
        if (st.t > 1.5) { M[B].look = 0; next(st); }
        break;
      case 5:   // who has to see for itself
        c.walk(A, st.ex - 1.5, st.ez + 3, 5, 'walk', dt, 0.3) || (c.play(A, 'idle'), c.face(A, st.ex, st.ez));
        if (c.walk(B, st.ex, st.ez, 7, 'walk', dt, 0.3)) { c.turn(B, Math.PI / 2, 8); c.play(B, 'scope'); }
        if (st.t > 2.6) { c.replay(B, 'startle'); c.emote(B, '!', 1.2); next(st); }
        break;
      case 6:   // and then, slowly, both of them look up. At you.
        if (st.t > 0.9) { c.play(A, 'stare'); c.play(B, 'stare'); M[A].noblink = M[B].noblink = true; }
        c.lookCam(A, st.t / 1.6); c.lookCam(B, (st.t - 0.25) / 1.6);
        if (once(st, 1.7, dt)) { c.emote(A, 'eye', 1.6); c.emote(B, 'eye', 1.6); }
        if (st.t > 3.4) return true;
        break;
    }
    return false;
  },
  end(c) { const tube = c.props.scope?.userData?.tube; if (tube) tube.rotation.x = 0; },
};

// ---------------------------------------------------------------- hole3: the even smaller mouse hole
const h3 = { ...ph(), who: -1 };
const hole3 = {
  id: 'hole3',
  start(c) {
    const a = c.i.rookie, b = c.i.picker;
    Object.assign(h3, ph(), { who: c.dist(a, MINI.HOLE3.x, MINI.HOLE3.z) <= c.dist(b, MINI.HOLE3.x, MINI.HOLE3.z) + 10 ? a : b });
    c.claim(h3.who); c.stage(MINI.HOLE3.x + 3, MINI.HOLE3.z, 7);
  },
  tick(c, t, dt) {
    const st = h3, i = st.who, s = c.M[i], P = MINI.HOLE3, W = c.world;
    st.t += dt;
    switch (st.k) {
      case 0: {  // the approach: hurry, then tiptoe
        const d = c.dist(i, P.x, P.z);
        if (d > 6) c.walk(i, P.x, P.z, 18, 'jog', dt); else if (c.walk(i, P.x, P.z, 5.5, 'tiptoe', dt, 0.3)) next(st);
        if (st.t > 4.5) { s.x = P.x; s.z = P.z; next(st); }
        break;
      }
      case 1:   // nose to the hole
        c.turn(i, -Math.PI / 2, 8); c.play(i, 'peek');
        W?.peekEyes?.(clamp((st.t - 1.5) / 0.3, 0, 1));
        if (st.t > 1.9) next(st);
        break;
      case 2:   // something looks back
        c.play(i, 'stare'); s.noblink = true;
        if (once(st, 0.15, dt)) c.emote(i, '!', 1.2);
        if (st.t > 0.8) { s.noblink = false; c.replay(i, 'startle'); next(st); }
        break;
      case 3:   // leaps clear
        if (st.t < 0.9) { s.x += 10 * dt; }
        if (st.t > 1.1) next(st);
        break;
      case 4:   // looks back
        c.face(i, P.x - 2, P.z, 6); c.play(i, 'idle');
        if (once(st, 0.2, dt)) { c.emote(i, '?', 1.3); W?.peekEyes?.(0); }
        if (st.t > 1.1) next(st);
        break;
      case 5:   // and tiptoes back for another look
        if (c.walk(i, P.x, P.z, 6, 'tiptoe', dt, 0.3) || st.t > 2.2) { s.x = P.x; s.z = P.z; next(st); }
        break;
      case 6: c.turn(i, -Math.PI / 2, 8); c.play(i, 'peek'); if (st.t > 1.5) next(st); break;   // nothing there
      case 7:   // a shrug for you
        c.play(i, 'idle'); c.lookCam(i, st.t / 0.6);
        if (once(st, 0.3, dt)) c.emote(i, '?', 1.2);
        if (st.t > 1.4) { s.look = 0; next(st); }
        break;
      case 8:   // off it goes, and the eyes come back to watch it go
        c.walk(i, P.x + 10, P.z + 2, 6, 'walk', dt);
        W?.peekEyes?.(st.t > 0.5 && st.t < 2.1 ? 1 : 0);
        if (st.t > 2.3) return true;
        break;
    }
    return false;
  },
  end(c) { c.world?.peekEyes?.(0); },
};

// ---------------------------------------------------------------- heist: a cheese payment goes missing
const hs = { ...ph(), thief: -1, px: 0, pz: 0, bx: 0, bz: 0 };
const heist = {
  id: 'heist',
  start(c) {
    const K = c.i.banker, T = c.i.golferA;
    c.claim(K); c.claim(T);
    Object.assign(hs, ph(), { thief: T, px: MINI.BANK.x + 2.2, pz: MINI.BANK.z + 4.2, bx: MINI.BANK.x + 6.5, bz: MINI.BANK.z + 5.5 });
    c.M[T].item = ITEM.none; c.stage(MINI.BANK.x + 3, MINI.BANK.z + 4, 6);
  },
  tick(c, t, dt) {
    const st = hs, K = c.i.banker, T = st.thief, M = c.M, cz = c.props.cheese, b = M[K];
    st.t += dt;
    // The thief's side of it runs on its own clock.
    switch (st.k) {
      case 0:   // payday: a wedge pops out of the vault
        c.walk(K, st.bx, st.bz, 7, 'walk', dt, 0.3);
        cz?.put(1, st.px, FELT_Y + 0.45 + 2.2 * Math.max(0, Math.sin(Math.min(1, st.t / 0.7) * Math.PI)) * (1 - st.t / 1.6), st.pz, 1.1, 0.3);
        if (once(st, 0.3, dt)) c.emote(K, 'cheese', 1.2);
        if (st.t > 1.2) next(st);
        break;
      case 1: {  // the banker turns its back to write it down; somebody tiptoes up
        c.turn(K, 0.95, 5); c.play(K, 'write', 1.4);
        cz?.put(1, st.px, FELT_Y + 0.45, st.pz, 1.1, 0.3);
        const d = c.dist(T, st.px, st.pz);
        const there = d > 7 ? (c.walk(T, st.px - 3, st.pz + 4, 13, 'jog', dt), false) : c.walk(T, st.px - 0.6, st.pz + 1.4, 4.5, 'tiptoe', dt, 0.3);
        if ((there && st.t > 2) || st.t > 6.5) next(st);
        break;
      }
      case 2:   // swipe
        c.play(K, 'write', 1.4); c.face(T, st.px, st.pz, 10); c.play(T, 'pick');
        if (st.t > 0.35 && !st.f++) { cz?.hide(1); M[T].item = ITEM.cheese; }
        if (st.t > 0.6) next(st);
        break;
      case 3: {  // and away to hide behind the scoreboard
        c.play(K, 'write', 1.4);
        const hx = MINI.BOARD.x, hz = MINI.BOARD.z - 3.6;
        if (c.walk(T, hx, hz, 11, 'tiptoe', dt, 0.4) || st.t > 4) { M[T].x = hx; M[T].z = hz; next(st); }
        break;
      }
      case 4:   // the banker turns round
        c.turn(T, Math.PI, 6); c.play(T, 'peek');
        c.face(K, st.px, st.pz, 4); c.play(K, 'idle'); c.lookAt(K, st.px, 0.5, st.pz, 1);
        if (once(st, 0.4, dt)) c.emote(K, '?', 1.4);
        if (st.t > 2.0) next(st);
        break;
      case 5:   // and looks at you
        c.play(T, 'peek'); c.play(K, 'stare'); b.noblink = true;
        c.lookCam(K, st.t / 1.2);
        if (once(st, 1.1, dt)) c.emote(K, 'dots', 1.0);
        if (once(st, 2.2, dt)) c.emote(K, 'eye', 1.6);
        if (st.t > 3.6) return true;
        break;
    }
    return false;
  },
  end(c) { c.props.cheese?.hide(1); },
};

const MOWE_SQUAD = new Int8Array(2);   // the two with washers (no array a frame)
// ---------------------------------------------------------------- yawn (our own): it is catching
const YAWN = ['slacker', 'picker', 'banker', 'washer', 'golferB', 'golferA', 'rookie'];
const yw = { t: 0 };
const yawn = {
  id: 'yawn', gap: 8,
  start(c) { for (const r of YAWN) c.claim(c.i[r]); yw.t = 0; },
  tick(c, t, dt) {
    const M = c.M;
    for (let q = 0; q < YAWN.length; q++) {
      const i = c.i[YAWN[q]], at = q * 1.1, last = q === YAWN.length - 1;
      if (t < at) { if (q === 0) c.play(i, 'sleep'); else c.play(i, 'idle'); if (q && t > at - 1.0) c.lookAt(i, M[c.i[YAWN[q - 1]]].x, 4, M[c.i[YAWN[q - 1]]].z, 0.9); continue; }
      M[i].look = 0;
      if (t - dt < at) { c.replay(i, 'yawn'); if (last) M[i].look = 0; }
      if (last) { c.lookCam(i, (t - at) / 0.8); if (t - dt < at + 0.4) c.emote(i, 'zzz', 2.2); }
      else if (t > at + ONESHOT.yawn) c.play(i, q === 0 ? 'sleep' : 'idle');
    }
    const end = (YAWN.length - 1) * 1.1 + ONESHOT.yawn + 1.4;
    return t > end;
  },
  end() {},
};

export const BIT_SCRIPTS = [bigball, cheese, gary, bonk, mowe, stuck, stare, scope, hole3, heist, yawn];
export const EXTRA_BITS = [];   // bits not yet listed in layout.js BITS (none: yawn moved there)
