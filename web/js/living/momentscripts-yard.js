// The Living World: moments, the choreography, part 2: the far car park, the back road, the snack shack and the bench.
// Same rules as part 1: SCRIPTS[id](u, M, cast, F), pure in u and the seed, no allocation.
import { route, along } from './clock.js';
import { S, PI, ph, ease, lerp, pw, go, stride, swap, hop, wob, arc, inw, pivot } from './momentscripts-kit.js';

const CARTS = [0xe04e37, 0x1d7f6b, 0xf3b63a, 0x6fb0e0, 0xf2b6c0, 0xfbf1dc];

// The couple pose for the photographer; a goose photobombs, chases the groom out of the shot, and everyone goes home.
function weddingPhoto(u, M, cast, F) {
  const br = cast.who('bride'), gr = cast.who('groom'), cam = cast.who('photog'), goose = cast.prop('goose');
  const cd = Math.min(11, 2 * u), bz = 46 - cd;
  // the couple walk in side by side, the photographer from the left
  if (u < 5.5) { stride(br, -26.7, bz, PI, cd, false, F); stride(gr, -25.3, bz, PI, cd, false, F); }
  else {
    let gx = -25.3, gz = 35, gyaw = PI;
    if (u > 11) { const a = 3.14 + (u - 11) * 2.2, e = ease(u, 11, 11.6), r = 2.6; gx = lerp(-25.3, -26 + r * Math.sin(a), e); gz = lerp(35, 36 + r * Math.cos(a), e); gyaw = a + PI / 2; }
    let fx = -26.7, fz = 35;
    if (u > 9.6 && u < 16) fz = 35 + 1.0 * ease(u, 9.6, 10.2) * (1 - ease(u, 14, 16));
    if (u < 9.6) { br.pose('stand').put(fx, 0, fz, PI); gr.pose('hips').put(gx, 0, gz, PI); }
    else if (u < 11) { swap(br, u, 5, 'flail', 'cheer', F).put(fx, hop(u, 5, 0.15, F), fz, PI); swap(gr, u, 4, 'flail', 'shrug', F).put(gx, hop(u + 0.3, 5, 0.15, F), gz + 1.0 * ease(u, 9.6, 10.2), PI); }
    else if (u < 16.5) { br.pose(u < 13.5 ? 'hips' : 'shrug').put(fx, 0, fz, Math.atan2(gx - fx, gz - fz) * 0.6 + PI * 0.4); stride(gr, gx, gz, gyaw, (u - 11) * 5.6, true, F); }
    else {
      const e = u - 16.5, gd = 4 * e, z = lerp(36 + 2.6 * Math.cos(3.14 + 5.5 * 2.2), 47, Math.min(1, gd / 10));
      if (gd < 10) stride(gr, -26 + 2.6 * Math.sin(3.14 + 5.5 * 2.2), z, 0, gd, true, F);
      const bd = 2.4 * e; if (bd < 10) stride(br, fx, fz + bd, 0, bd, false, F);
    }
  }
  const k = Math.min(1, u / 6.3);
  if (u < 6.3) stride(cam, lerp(-32, -26, k), lerp(46, 30.5, k), 2.76, 2.6 * u, false, F);
  else if (u < 16.8) cam.pose(u < 7 ? 'point' : u < 13.4 ? 'phone' : 'shrug').put(-26, 0, 30.5, u < 6.6 ? 2.76 * (1 - ease(u, 6.3, 6.6)) : 0);
  else { const d = 2.6 * (u - 16.8), q = d / 16.3; if (q < 1) stride(cam, lerp(-26, -32, q), lerp(30.5, 46, q), -0.37, d, false, F); }
  // the goose: in from the east, honks in front of them, chases the groom, strolls off
  if (u > 6) {
    const d = 3.1 * (u - 6);
    if (u < 9.6) goose.put(0, lerp(-18, -26, d / 11), 0, lerp(41, 33.5, d / 11), -2.33, 1.9, 0, wob(u, 3, 0.12, F));
    else if (u < 11) goose.put(0, -26, 0, 33.5, PI, 1.9 + (F.calm ? 0 : 0.3 * Math.abs(Math.sin(u * 11))), 0.0);
    else if (u < 16.5) { const a = 3.14 + (u - 11) * 2.2 - 0.9, e = ease(u, 11, 11.8); goose.put(0, lerp(-26, -26 + 2.6 * Math.sin(a), e), 0, lerp(33.5, 36 + 2.6 * Math.cos(a), e), a + PI / 2, 1.9, 0.15, wob(u, 3.5, 0.15, F)); }
    else { const q = Math.min(1, (u - 16.5) / 5); if (q < 1) goose.put(0, lerp(-26 + 2.6 * Math.sin(3.14 + 4.5 * 2.2 - 0.9), -14, q), 0, lerp(36 + 2.6 * Math.cos(3.14 + 4.5 * 2.2 - 0.9), 45, q), 1.0, 1.9, 0, wob(u, 3, 0.1, F)); }
  }
}

// Dimples, the golf-ball mascot, waves, trips over a cone and rolls away.
function mascotTrip(u, M, cast, F) {
  const m = cast.prop('dimples'), cone = cast.prop('cone'), cx = 10;
  if (u < 7.6) cone.put(0, cx, 0, 39.4, 0, 1.7);
  else { const t = u - 7.6, y = arc(0.3, 10, t); if (y > 0 || t < 0.5) cone.put(0, cx + 1.2 * t, Math.max(0, y), 39.4 + 4.6 * t, F.calm ? 0 : t * 6, 1.7, F.calm ? 0 : t * 5); }   // punted into the trees
  if (u < 7.5) {
    let z = 38, yaw = 0, y = 0, roll = 0;
    if (u < 4.4) { z = 46 - 8 * u / 4.4; yaw = PI; roll = wob(u, 1.6, 0.1, F); y = hop(u, 3.4, 0.06, F); }          // waddles in
    else if (u < 6.4) { yaw = PI + wob(u, 1, 0.5, F); roll = wob(u, 2, 0.08, F); }                                   // waves to the lot
    else if (u < 6.9) yaw = PI * (1 - ease(u, 6.4, 6.9));                                                          // turns to go
    else z = 38 + 1.1 * ph(u, 6.9, 7.5);
    m.put(0, cx, y, z, yaw, 1, 0, roll);
    return;
  }
  const fall = ease(u, 7.5, 8);
  if (u < 11) {
    // down, then (Reduce Motion: slides instead) rolls 5.6 m: two whole turns, so he lands upright
    const k = F.calm ? 0 : ease(u, 8, 10.2), pitch = F.calm ? 1.4 * fall * (1 - ease(u, 10.2, 11)) : lerp(1.4 * fall, 12.566, k);
    const zc = lerp(39.1, 44.7, ease(u, 8, 10.2)), cy = lerp(0.85, 0.5, fall) + 0.35 * (F.calm ? ease(u, 10.2, 11) : ph(u, 9.8, 10.2));
    pivot(cx, cy, zc, 0.85, 0, pitch);
    m.put(0, S.x, S.y, S.z, 0, 1, pitch);
  } else if (u < 12.5) m.put(0, cx, 0, 44.7, wob(u, 1, 0.8, F), 1, 0, wob(u, 1.5, 0.3, F));                     // dizzy
  else m.put(0, cx, 0, 44.7 + 2 * (u - 12.5), 0, 1, 0, wob(u, 2, 0.08, F));                                       // trudges off
}

// A very slow turtle crosses the back road and three golf carts queue up behind it.
const TJ_T = [0, 7, 14, 17, 25], TJ_V = [-52, -4, -4, 14, 80];
function turtleJam(u, M, cast, F) {
  const tu = cast.prop('turtle'), carts = cast.prop('golfcart'), a = cast.who('golfer'), n = F.low ? 2 : 3;
  const tz = 42.4 + 0.4 * (u - 1.5);
  if (u > 1.5 && tz < 50.8) tu.put(0, 0, 0, tz, 0, 2.8, 0, wob(u, 0.8, 0.04, F));
  for (let j = 0; j < n; j++) {
    const x = pw(u - 0.6 * j, TJ_T, TJ_V) - 3.6 * j;
    if (x > 72) { carts.off(j); continue; }
    carts.put(j, x, inw(u, 8, 14) ? hop(u + j * 0.37, 3, 0.07, F) : 0, 45.6, PI / 2);
    carts.paint(j, CARTS[(M.seed + j * 2) % 6]);
    if (j === 0) swap(a, u, 2, 'sit', 'sit', F).put(x - 0.2, 0.15, 45.6, PI / 2, 1, 0, inw(u, 8, 14) ? wob(u, 3, 0.1, F) : 0);
  }
}

// The raccoon peeks from behind the trash can, steals the hot dog off the counter and goes over the fence; the cook gives chase.
const R_RAC = route([[51.6, 8.4], [49.5, 6.2], [47, 4.1], [42.8, 3.6]]);
const R_FLEE = route([[42.8, 3.6], [46, 3.4], [48.5, 5], [47.5, 8.2], [47.5, 9.6], [47.5, 19]]);
const R_CHEF = route([[45.5, 8.6], [44.8, 5.2], [46.6, 3.3], [47.2, 8.2]]);
const FT = [8.4, 8.9, 11.9], FD = [0, 0, 20.3], RT = [3.5, 4.3, 5.1, 5.9, 6.7, 7.5], RD = [0, 3, 3, 6.3, 6.3, 10.5];
const CHT = [8.3, 9.1, 10, 11.4, 13.4, 17.2], CHD = [0, 3.5, 6.1, 11, 11, 0];
function raccoonHotdog(u, M, cast, F) {
  const r = cast.prop('raccoon'), dog = cast.prop('hotdog'), chef = cast.who('chef');
  if (u < 3.5) { const k = ease(u, 0.3, 2.2); along(R_RAC, 0, S); r.put(0, 51.6, -0.85 + 0.6 * k, 8.4, S.yaw + Math.sin(u * 1.9) * 0.6 * ph(u, 1.8, 3), 2.3); }   // rises behind the can
  else if (u < 8.4) {
    const d = pw(u, RT, RD); go(R_RAC, d);
    const reach = ease(u, 7.2, 7.8);
    r.put(0, S.x, 0.3 * reach, S.z, S.yaw, 2.3, -0.7 * reach, 0);
    if (u < 8) dog.put(0, 42.4, 1.03, 4.4, 1.57, 2.2); else dog.put(0, S.x, 0.8, S.z + 0.5, S.yaw, 2.2);
  } else if (u < 11.9) {
    const d = pw(u, FT, FD);
    go(R_FLEE, d);
    const v = Math.sin(PI * ph(d, 8, 11));                       // up and over the fence
    r.put(0, S.x, 1.4 * v, S.z, S.yaw, 2.3, -0.5 * v, wob(u, 4, 0.1, F));
    dog.put(0, S.x, 0.8 + 1.4 * v, S.z + 0.5 * Math.cos(S.yaw), S.yaw, 2.2);
  }
  if (u > 8.3 && u < 17.4) {
    const d = pw(u, CHT, CHD), back = u > 13.4;
    go(R_CHEF, d);
    if (u > 11.4 && u < 13.4) swap(chef, u, 4, 'cheer', 'shrug', F).put(S.x, 0, S.z, 0.2); else stride(chef, S.x, S.z, back ? S.yaw + PI : S.yaw, d, !back && u < 11.4, F);
  }
}

// Two golfers on a bench; a skunk wanders up; the bench clears.
const R_SK = route([[-37, 7.4], [-27.2, 7.6]]), R_RUN = route([[-24.8, 7.6], [-6, 7.4], [-5, 14]]);   // the run is for the gate in the fence
function skunkBench(u, M, cast, F) {
  const A = cast.who('golfer'), B = cast.who('golfer2'), sk = cast.prop('skunk'), pf = cast.prop('puff'), n = F.low ? 3 : 6;
  // the golfers walk in, sit, chat
  const da = 2.4 * u, db = 2.4 * (u - 0.6), seat = u > 6.2;
  if (u < 14.3) {
    if (!seat) { stride(A, lerp(-35, -24.8, Math.min(1, da / 10.2)), lerp(6.8, 8.2, Math.min(1, da / 10.2)), PI / 2, Math.min(da, 10.2), false, F); stride(B, lerp(-36.5, -23.2, Math.min(1, Math.max(0, db) / 13.3)), lerp(7, 8.2, Math.min(1, Math.max(0, db) / 13.3)), PI / 2, db, false, F); }
    else { A.pose('sit').put(-24.8, -0.1, 8.2, PI + wob(u, 0.5, 0.35, F)); B.pose('sit').put(-23.2, -0.1, 8.2, PI - wob(u + 1, 0.5, 0.35, F)); }
  }
  // the skunk
  const sd = u < 6 ? -1 : 1.6 * (u - 6);
  if (sd >= 0 && u < 12.1) { go(R_SK, sd); sk.put(0, S.x, 0, S.z, S.yaw, 2.3, 0, wob(u, 3, 0.05, F)); }
  else if (u >= 12.1 && u < 17.5) {
    const turn = ease(u, 12.1, 13), up = ease(u, 13, 14);
    sk.put(0, -27.2, 0, 7.6, PI / 2 - PI * turn, 2.3, 0.9 * up, wob(u, 6, 0.08, F) * up);
  } else if (u >= 17.5) {
    const d = 2.4 * (u - 19.5);
    if (u < 19.5) sk.put(0, lerp(-27.2, -24.2, ease(u, 17.5, 18.3)), 0.45 * ease(u, 18.3, 18.8), lerp(7.6, 8.3, ease(u, 17.5, 18.3)), PI, 2.3);
    else if (d < 12) sk.put(0, -24.2 - d, 0, 8.3 - 0.7 * Math.min(1, d / 2), -PI / 2, 2.3, 0, wob(u, 3, 0.05, F));
  }
  // the cloud, and the golfers run for the gate
  if (u >= 13.5 && u < 21.5) {
    const p = ph(u, 13.5, 16.5), fade = 1 - ph(u, 18.5, 21.5);
    for (let i = 0; i < n; i++) pf.put(i, -27.2 + (i - 2.5) * 0.55 * (1 + p) + 2.4 * p, 0.5 + (i % 3) * 0.35 * p, 7.6 + (i % 2 - 0.5) * 1.2, i, (0.3 + 1.5 * p) * fade), pf.paint(i, 0x9fd36b);
  }
  if (u >= 14.3) {
    const d = 5.5 * (u - 14.3);
    if (d < R_RUN.len) { go(R_RUN, d); stride(A, S.x, S.z, S.yaw, d, true, F); go(R_RUN, d + 1.6); if (d + 1.6 < R_RUN.len) stride(B, S.x, S.z, S.yaw, d, true, F); }
  }
}

export const SCRIPTS_YARD = { 'wedding-photo': weddingPhoto, 'mascot-trip': mascotTrip, 'turtle-jam': turtleJam, 'raccoon-hotdog': raccoonHotdog, 'skunk-bench': skunkBench };
