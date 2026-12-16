// The Living World: moments, the choreography, part 3: the fairway and the pond. Cosmetic actors may go anywhere beyond
// z = -8 (they collide with nothing); the only rule is to stay out of the tee line. Same contract as part 1: pure in u and
// the seed, no allocation. Whatever is still on stage when the moment ends shrinks away (cast.k), so nothing pops.
import { route } from './clock.js';
import { S, PI, ph, ease, lerp, pw, go, stride, swap, hop, wob, held, arc, toward, inw, beam } from './momentscripts-kit.js';

const SPLASH = [0xbfe6f5, 0x8a5e3b];

// The groundskeeper chases a goose east; the goose turns round and chases him back west.
function gooseChase(u, M, cast, F) {
  const k = cast.who('keeper'), g = cast.prop('goose');
  const zz = ph => -16 + 2.2 * Math.sin(u * 1.1 - ph);
  let gx, kx, gyaw, kyaw, size = 1.4, lean = 0;
  if (u < 9.5) { gx = -50 + 4.7 * u; kx = gx - 3 + 0.03 * u; gyaw = kyaw = PI / 2; }
  else if (u < 11.5) {
    const e = ease(u, 9.5, 10.2); gx = -5.3; kx = -8.3 - 0.4 * (u - 9.5); gyaw = PI / 2 - PI * e; kyaw = PI / 2 - PI * ease(u, 10.4, 11.2);
    size = 1.4 + (F.calm ? 0.1 : 0.2 * Math.abs(Math.sin(u * 10))); lean = 0.3;                       // the hiss
  } else { const t = u - 11.5; gx = -5.3 - 5.9 * t; kx = -9.1 - 5.5 * t; gyaw = kyaw = -PI / 2; }
  g.put(0, gx, hop(u, 5, 0.06, F), zz(0.6) + (u > 11.5 ? 0.4 : 0), gyaw, size, lean, wob(u, u > 9.5 ? 5 : 3, 0.2, F));
  if (u > 9.5 && u < 11.5) swap(k, u, 4, 'flail', 'shrug', F).put(kx, 0, zz(0), kyaw, 1, F.calm ? 0 : -0.1);
  else stride(k, kx, zz(0), kyaw, Math.abs(kx), true, F);
}

// A golfer's club slips out of his hands, helicopters downrange, and he does the walk of shame to fetch it.
const R_SHAME = route([[-56, -2], [-53.9, -15.6]]);
function clubThrow(u, M, cast, F) {
  const a = cast.who('golfer2'), club = cast.prop('club'), T0 = 5.35;
  const fly = u - T0, tl = 1.94;
  if (u < 2.8) stride(a, lerp(-58, -56, u / 2.8), lerp(4.5, -2, u / 2.8), 2.84, 2.6 * u, false, F);
  else if (u < 5.35) {
    const p = ph(u, 3.2, 5.35), swingP = p < 0.4 ? 0.3 * (p / 0.4) : p < 0.7 ? 0.3 + 0.3 * ease(p, 0.4, 0.7) : 0.6 + 0.15 * ph(p, 0.7, 1);
    a.pose(p < 0.4 ? 'hips' : p < 0.75 ? 'reach' : 'cheer').put(-56, 0, -2, PI + 0.8 * ease(p, 0.4, 0.7) - 1.9 * 0.5 * ph(p, 0.7, 1));
    held(club, 0, -56, 0.95, -2.3, PI, F.calm ? -0.5 : swingP < 0.6 ? lerp(-0.5, 2.4, ease(swingP, 0.3, 0.6)) : lerp(2.4, -2.4, ease(swingP, 0.6, 0.75)));
  } else {
    if (fly < tl) club.put(0, -56 + 1.1 * fly, Math.max(0.04, arc(1.2, 9, fly)), -2 - 7 * fly, F.calm ? 0.4 : fly * 14, 1, 1.5);   // the helicopter
    else if (u < 15.9) club.put(0, -53.9, 0.04, -15.6, 0.7, 1, 1.5);
    const watch = ease(u, 5.4, 6);
    if (u < 7.6) a.pose(u < 6.8 ? 'stand' : 'shrug').put(-56, 0, -2, lerp(PI, 2.84 * 0 + PI + 0.4, watch));
    else if (u < 15.2) { go(R_SHAME, 1.8 * (u - 7.6)); stride(a, S.x, S.z, S.yaw, 1.8 * (u - 7.6), false, F); }
    else if (u < 16.2) { a.pose('reach').put(-53.9, 0, -15.6, -1.2, 1, 0.9 * Math.sin(PI * ph(u, 15.2, 16.2))); }
    else { const d = 2.6 * (u - 16.2); stride(a, -53.9 - d, -15.6, -PI / 2, d, false, F); held(club, 0, -53.9 - d - 0.3, 0.95, -15.6, -PI / 2, -0.5); }
  }
}

// A golfer reads his phone at the edge of the pond, windmills, falls in (mud at the Muni), and squelches out.
const R_PF = route([[8, -73], [-3.3, -76.2]]);
function pondFall(u, M, cast, F) {
  const a = cast.who('golfer'), sp = cast.prop('splash'), wet = F.venue >= 1, sink = wet ? -0.7 : -0.35;
  if (u < 4.9) { go(R_PF, 2.4 * u); stride(a, S.x, S.z, S.yaw, 2.4 * u, false, F); return; }
  if (u < 7) a.pose('phone').put(-3.3, 0, -76.2, -PI / 2);
  else if (u < 7.6) a.pose('phone').put(lerp(-3.3, -4.2, ease(u, 7, 7.6)), 0, -76.2, -PI / 2, 1, 0.15 * ease(u, 7, 7.6));
  else if (u < 9.4) swap(a, u, 6, 'flail', 'cheer', F).put(-4.2, 0, -76.2, -PI / 2, 1, wob(u, 1.6, 0.4, F) - 0.2);   // arms windmilling
  else if (u < 10) { const e = ease(u, 9.4, 10); a.pose('flail').put(lerp(-4.2, -5.4, e), lerp(0, sink, e), -76.2, -PI / 2, 1, lerp(-0.2, 1.3, e)); }
  else if (u < 13) { a.pose(F.calm ? 'cheer' : (Math.floor(u * 4) & 1 ? 'cheer' : 'flail')).put(-5.5, sink, -76.2, -PI / 2, 1, 0, wob(u, 1.5, 0.15, F)); }
  else if (u < 16) { const e = ease(u, 13, 16); a.pose('reach').put(lerp(-5.5, -3.2, e), lerp(sink, 0, e), -76.2, -PI / 2, 1, 0.3 * e); }
  else if (u < 17.5) swap(a, u, 3, 'shrug', 'stand', F).put(-3.2, hop(u, 3, 0.1, F), -76.2, PI * 0.5 * ease(u, 16, 17));
  else { const d = 3.2 * (u - 17.5); if (d < 11.7) { go(R_PF, 11.7 - d); stride(a, S.x, S.z, S.yaw + PI, d, false, F); } }
  if (u >= 10 && u < 12.8) {
    const t = ph(u, 10, 12.8), big = Math.sin(PI * Math.min(1, t * 1.15)), y = 0.1 * (1 - t);
    sp.put(0, -5.6, wet ? 0 : 0.05, -76.2, 0, 1.5 * big + 0.1, 0, 0, 1.5 * big * (1 - 0.4 * t) + 0.1); sp.paint(0, SPLASH[wet ? 0 : 1]);
  }
}

// A golf cart sways under a tower of crates and a parasol; the parasol sails off and a crate bounces along behind on a rope.
const TOWER = [0xe9c27a, 0xc99a5b, 0xdccfb6, 0xf3b63a];
function cartTower(u, M, cast, F) {
  const cart = cast.prop('golfcart'), cr = cast.prop('crate'), um = cast.prop('umbrella'), rope = cast.prop('string'), a = cast.who('golfer3');
  const dir = M.seed & 1 ? -1 : 1, x = dir * (-62 + 5.7 * u), z = -26, yaw = dir * PI / 2;
  const lean = F.calm ? 0 : (0.05 + 0.09 * ph(u, 0, 7)) * Math.sin(u * 2.3) + 0.02 * Math.sin(u * 7);
  cart.put(0, x, hop(u, 6, 0.03, F), z, yaw, 1, 0, 0); cart.paint(0, 0x1d7f6b);
  const rx = x - dir * 1.2, ry = 0.85;
  a.pose('sit').put(x + dir * 0.1, 0.15, z + 0.25 * dir, yaw);
  const n = F.low ? 3 : 4;
  for (let i = 0; i < n; i++) {
    const off = lean * (ry + i * 0.4) * 1.6;
    if (i === 3 && u > 7) {
      // the top crate slides off and trails on a rope, bouncing
      const e = ease(u, 7, 7.6), tx = rx - dir * (0.2 + 3.2 * e), ty = u < 7.6 ? lerp(ry + 1.2, 0.2, e) : 0.2 + (F.calm ? 0 : Math.abs(Math.sin(u * 5)) * 0.45);
      cr.put(3, tx, ty, z, F.calm ? 0 : (u - 7) * 4, 1, F.calm ? 0 : (u - 7) * 3);
      beam(rope, 0, rx, 0.9, z, tx, ty + 0.2, z); cr.paint(3, TOWER[3]);
    } else { cr.put(i, rx + off * 0.0, ry + 0.2 + i * 0.4, z + off, 0.1 * i * lean, 1); cr.paint(i, TOWER[i]); }
  }
  if (u < 7) um.put(0, rx, ry + 0.2 + n * 0.4 + 0.1, z + lean * (ry + n * 0.4) * 1.6, 0, 1.2, 0, lean * 3);
  else { const t = u - 7; um.put(0, rx - dir * 2 * t + F.wind.x * 3 * t, ry + 1.8 + 3 * t - 0.2 * t * t, z + F.wind.z * 3 * t, F.calm ? 0 : t * 4, 1.2 * (1 - ph(t, 4, 5)), F.calm ? 0 : t * 2, F.calm ? 0 : t * 3); }
}

// A gust takes a golfer's hat; he chases it clear off the fairway.
function hatChase(u, M, cast, F) {
  const a = cast.who('golfer3'), hat = cast.prop('hat'), dir = M.seed & 1 ? -1 : 1;
  const gx = u < 8.5 ? -62 + 4.4 * u : u < 15 ? -24.6 + 7 * (u - 8.5) : -24.6 + 7 * 6.5;
  const x = dir * (-62 + 4.4 * Math.min(u, 8.5) + (u > 8.5 ? 7 * (u - 8.5) - 4.4 * (u - 8.5) : 0)), z = -14;
  if (u < 8.5) stride(a, x, z, dir * PI / 2, u * 4.4, false, F);
  else {
    const dive = inw(u, 13.6, 14.4) ? Math.sin(PI * ph(u, 13.6, 14.4)) : 0;
    if (dive > 0) a.pose('reach').put(x, 0.1, z, dir * PI / 2, 1, 1.3 * dive); else stride(a, x, z, dir * PI / 2, x, true, F);
  }
  const t = u - 8.5, hx = dir * (-24.6 + 9 * t) - 0;
  if (u < 8.5) hat.put(0, x, 1.55, z, 0, 1.2); else if (Math.abs(hx) < 70) hat.put(0, dir * (-24.6 + 9 * t), 1.55 + 1.6 * Math.sin(PI * ph(t, 0, 0.8)) * (F.calm ? 0.5 : 1) + (t > 0.8 ? 0.4 * Math.abs(Math.sin(t * 5)) * (F.calm ? 0 : 1) - 1.1 * ph(t, 0.8, 1.2) : 0), z + 1.5 * Math.sin(t * 1.4), F.calm ? 0 : t * 6, 1.3, 1.5 + (F.calm ? 0 : t * 2));
}

// A dog runs off with a ball, a kid in pursuit; the dog circles her and takes the ball home.
function dogBall(u, M, cast, F) {
  const kid = cast.who('kid'), dog = cast.prop('dog'), ball = cast.prop('ball'), z0 = -18;
  const dx = u < 11 ? -50 + 6 * u : u < 12.6 ? 16 : 16 + 8 * (u - 12.6), dz = z0 + (u < 11 ? 2 * Math.sin(u * 1.3) : 0);
  let yaw = PI / 2, dpitch = 0, bow = 0;
  if (u >= 11 && u < 12.6) { dpitch = 0.5 * Math.sin(PI * ph(u, 11, 12)); bow = 1; yaw = PI / 2 + 0.8 * Math.sin((u - 11) * 5); }
  dog.put(0, dx, hop(u, 6, 0.1, F) * (1 - bow), dz + (u > 12.6 ? 2.5 * Math.sin(PI * ph(u, 12.6, 13.6)) : 0), yaw, 1.3, dpitch, wob(u, 3, 0.1, F));
  if (u < 12.6 || u > 14.6) ball.put(0, dx + 0.4 * Math.sin(yaw), 0.35, dz + 0.4 * Math.cos(yaw) + (u > 12.6 ? 2.5 * Math.sin(PI * ph(u, 12.6, 13.6)) : 0), 0, 1.2);
  else ball.put(0, 16.3, 0.12, -17, 0, 1.2);
  if (u < 1.5) return;
  const kx = u < 15.4 ? -50 + 5.7 * (u - 1.5) : 29, kd = Math.abs(kx);
  if (u < 12.8) stride(kid, kx, z0 + 1.5 * Math.sin((u - 1.5) * 1.3), PI / 2, kd, true, F);
  else if (u < 14.8) { const down = ease(u, 12.8, 13.1) * (1 - ease(u, 14.2, 14.8)); kid.pose(u < 14.2 ? 'reach' : 'stand').put(kx, 0.1 * down, z0, PI / 2, 1, 1.35 * down); }
  else if (u < 16.5) kid.pose('shrug').put(kx, 0, z0, PI / 2);
  else stride(kid, kx + 2.6 * (u - 16.5), z0, PI / 2, kd + (u - 16.5) * 2.6, false, F);
}

// A sprinkler pops off its pipe and cavorts; the groundskeeper chases it and gets soaked.
function sprinklerRogue(u, M, cast, F) {
  const sp = cast.prop('sprinkler'), dr = cast.prop('drop'), keeper = cast.who('keeper'), nd = F.low ? 6 : 10;
  const rogue = ph(u, 5.5, 6.5), a = (u - 6) * 1.1, cx = 24, cz = -20;
  let sx = cx, sz = cz, sy = 0, yaw = u * (F.calm ? 1.5 : 6), tip = 0;
  if (u > 6) { const r = 7 * ph(u, 6, 8) * (1 - ph(u, 15, 17)); sx = cx + r * Math.cos(a); sz = cz + 0.8 * r * Math.sin(a); sy = hop(u, 2.4, 1.1, F) * ph(u, 6, 7) * (1 - ph(u, 15, 15.6)); tip = F.calm ? 0 : 0.4 * Math.sin(u * 4); yaw = u * (F.calm ? 1.5 : 9); }
  else if (u > 4.5 && !F.calm) sy = 0.05 * Math.abs(Math.sin(u * 30)) * ph(u, 4.5, 5.5);
  if (u < 18.5) sp.put(0, sx, sy, sz, yaw, 1.3, tip, 0);
  const live = u < 17.5 ? 1 : 1 - ph(u, 17.5, 18.5);
  if (live > 0) for (let i = 0; i < nd; i++) {
    const s = (u * 1.4 + i / nd) % 1, th = (u - s / 1.4) * (F.calm ? 1.5 : 7), r = 4.5 * s;
    dr.put(i, sx + Math.sin(th) * r, sy + 0.6 + 2.2 * 4 * s * (1 - s), sz + Math.cos(th) * r, th, 1.2 * live);
  } else dr.offAll();
  // the groundskeeper: runs in, chases, tackles, sits dripping, walks off
  const kk = u - 6.2;
  if (kk > 0 && kk < 8.8) { const p = 1 - ph(kk, 0, 3.5); stride(keeper, sx - 3 * p - 1.6, sz - 0.4, PI / 2 + 0.6 * Math.sin(a), kk * 5, true, F); }
  else if (u < 17.5) { const down = u < 15.4 ? ease(u, 15, 15.4) : 1; keeper.pose(u < 16.4 ? 'reach' : 'sit').put(sx - 1.2, 0.05, sz - 0.4, PI / 2, 1, u < 16.4 ? 1.3 * down : 0); }
  else keeper.pose('shrug').put(sx - 1.2, 0, sz - 0.4, PI / 2, 1, 0);
}

// A mole pops up along a line of molehills, always one hill ahead of the groundskeeper, then behind him.
function moleLine(u, M, cast, F) {
  const mound = cast.prop('mound'), mole = cast.prop('mole'), k = cast.who('keeper'), dir = M.seed & 1 ? -1 : 1, X0 = -14 * dir;
  const hx = j => X0 + dir * 7 * j;
  for (let j = 0; j < 6; j++) if (u > 1.4 + 1.7 * j) mound.put(j, hx(j), 0, -16, j, Math.min(1.3, 0.2 + 3 * (u - 1.4 - 1.7 * j)));
  // pops at hill j at 2 + 1.7 j; the keeper whacks the hill 0.9 s later
  const j = Math.min(5, Math.max(0, Math.floor((u - 2) / 1.7))), pu = u - 2 - 1.7 * j;
  if (u > 2 && u < 10.9 && pu < 1.1) mole.put(0, hx(j), -0.35 + 0.5 * Math.sin(PI * ph(pu, 0, 1.1)), -16, PI, 1.3);
  else if (u > 12.5 && u < 17) {
    const jj = u < 14.5 ? 0 : u < 15.8 ? 3 : 1, q = u < 14.5 ? u - 12.5 : u < 15.8 ? u - 14.5 : u - 15.8;
    mole.put(0, hx(jj), -0.35 + 0.5 * Math.sin(PI * ph(q, 0, 1.5)) , -16, PI + (F.calm ? 0 : Math.sin(u * 20) * 0.2), 1.3);
  }
  const w = u - 2.9;
  if (w < 0) stride(k, hx(0) - 7 + 7 * ph(u, 0, 2.9), -16.8, PI / 2 * dir, u * 4, true, F);
  else if (w < 8.5) {
    const jk = Math.min(5, Math.floor(w / 1.7)), r = w - 1.7 * jk, bonk = r > 0.15 && r < 0.5;
    const from = hx(jk) - dir * 1.3;
    if (bonk) k.pose('reach').put(from, 0, -16.8, PI / 2 * dir, 1, 0.8); else stride(k, lerp(from, hx(Math.min(5, jk + 1)) - dir * 1.3, ph(r, 0.5, 1.7)) * (jk < 5 ? 1 : 1) + 0 * from, -16.8, PI / 2 * dir, u * 4, true, F);
  } else if (u < 15.8) { swap(k, u, 3, 'flail', 'shrug', F).put(hx(5) - dir * 1.3 + dir * 0.0, hop(u, 3, 0.15, F), -16.8, PI / 2 * dir + wob(u, 0.7, 1.2, F)); }
  else stride(k, hx(5) - dir * 1.3 - dir * 2.2 * (u - 15.8), -16.8, -PI / 2 * dir, u * 2.2, false, F);
}

// A golfer runs in zigzags with a cloud of bees on his heels.
function beesChase(u, M, cast, F) {
  const a = cast.who('golfer3'), bee = cast.prop('bee'), n = F.low ? 5 : 8, dir = M.seed & 1 ? -1 : 1;
  const x = dir * (-50 + 5.5 * u), z = -20 + 8 * Math.sin(u * 0.9), yaw = Math.atan2(dir * 5.5, 7.2 * Math.cos(u * 0.9));
  swap(a, u, 6, 'flail', 'cheer', F).put(x, hop(u, 5, 0.12, F), z, yaw);
  for (let i = 0; i < n; i++) {
    const th = u * (F.calm ? 2 : 9) + i * 0.8, r = 0.5 + 0.15 * (i % 3), lag = 0.4 * (i % 4);
    bee.put(i, x + Math.cos(th) * r - dir * lag, 1.6 + 0.25 * Math.sin(th * 1.7), z + Math.sin(th) * r - lag * 0.2, th, 1.4);
  }
}

// A kid's drone zips about, stalls and nosedives; she runs to fetch the bits.
function droneCrash(u, M, cast, F) {
  const kid = cast.who('teen'), dr = cast.prop('drone'), sm = cast.prop('puff');
  let dx = 6 + 10 * Math.cos(u * 0.55), dz = -34 + 6 * Math.sin(u * 0.55), dy = 7 + 2 * Math.sin(u * 1.3), pitch = 0.2, spin = 0, roll = 0;
  if (u > 10) { const w = ph(u, 10, 12.3); dx = lerp(dx, 14, w); dz = lerp(dz, -30, w); dy = lerp(dy, 6, ph(u, 10, 11.5)) * (1 - ph(u, 11.5, 12.6)) + 0.12; pitch = 0.2 + 1.1 * w; spin = F.calm ? 0 : (u - 10) * 6; roll = F.calm ? 0 : 0.4 * Math.sin(u * 14) * (1 - w); }
  if (u > 12.6) { dx = 14; dz = -30; dy = 0.12; pitch = 0.9; spin = 0.5; roll = 0.3; }
  dr.put(0, dx, dy, dz, spin, 1.6, pitch, roll);
  if (u > 12.6 && u < 18) for (let i = 0; i < 3; i++) { const p = ph(u, 12.6 + i * 0.4, 15.5 + i * 0.4); sm.put(i, 14 + 0.3 * i, 0.4 + 2.2 * p, -30, i, (0.3 + 0.5 * p) * (1 - ph(p, 0.6, 1)) , 0); sm.paint(i, 0x777777); }
  const sx = -6, sz = -12;
  if (u < 12.6) swap(kid, u, 1.5, 'phone', 'phone', F).put(sx, 0, sz, Math.atan2(dx - sx, dz - sz));
  else if (u < 13.4) swap(kid, u, 6, 'flail', 'cheer', F).put(sx, hop(u, 5, 0.12, F), sz, Math.atan2(14 - sx, -30 - sz));
  else if (u < 18.6) { const d = 5.2 * (u - 13.4), L = Math.hypot(14 - sx, -30 - sz); if (d < L) stride(kid, lerp(sx, 14, d / L), lerp(sz, -30, d / L), Math.atan2(14 - sx, -30 - sz), d, true, F); else kid.pose('reach').put(14, 0, -30.6, Math.atan2(14 - sx, -30 - sz), 1, 0.8); }
  else kid.pose('shrug').put(14, 0, -30.6, 0.4);
}

export const SCRIPTS_FIELD = { 'goose-chase': gooseChase, 'club-throw': clubThrow, 'pond-fall': pondFall, 'cart-tower': cartTower, 'hat-chase': hatChase, 'dog-ball': dogBall, 'sprinkler-rogue': sprinklerRogue, 'mole-line': moleLine, 'bees-chase': beesChase, 'drone-crash': droneCrash };
