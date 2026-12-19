// The Living World: moments, the choreography, part 1: the car park and the path behind the fence.
// Each script is SCRIPTS[id](u, M, cast, F): u seconds into the moment, M.seed the showing's variety, cast the pooled
// props and people, F the frame. A pure function of u (and the seed): nothing is remembered between frames and nothing
// is allocated. Actors walk in from the back road or the clubhouse (z > 44) and leave the same way.
import { route, along } from './clock.js';
import { S, PI, ph, ease, lerp, pw, go, stride, swap, hop, wob, arc, toward, inw, swing } from './momentscripts-kit.js';

const LOOK3 = ['golfer', 'golfer2', 'golfer3'];
const BALLOON = [0xe04e37, 0xf3b63a, 0x1d7f6b, 0xf2b6c0, 0x6fb0e0, 0xfbf1dc];
const DANCE = ['cheer', 'hips', 'wave', 'shrug'];
const GA = [16, 38], GB = [10, 31.5];     // Gary slips out from behind the hedge at the east end of the car park, by his car

// The cart: pushed at a walk, let go at 2.2 s, then it runs away along the car park and off behind the clubhouse.
const R_CART = route([[-34, 28], [-8, 27], [2, 23.5], [15, 23.5]]);
const CT = [0, 2.2, 5.1, 16.6], CV = [0, 5.3, 18.5, 100];
function cartRunaway(u, M, cast, F) {
  const cd = pw(u, CT, CV), cart = cast.prop('cart'), a = cast.who(LOOK3[M.seed % 3]);
  if (cd < R_CART.len - 0.2) { go(R_CART, cd); cart.put(0, S.x, 0, S.z, S.yaw + wob(u, 1.1, 0.07, F), 1.8 * (1 - ph(cd, R_CART.len - 4, R_CART.len)), 0, wob(u, 1.7, 0.05, F)); }   // it dwindles off down the road
  // He pushes, lets go, runs after it, dives and misses, lies there, gets up, shrugs, and walks home.
  const sd = u < 2.2 ? 2.4 * u - 0.9 : u < 5.6 ? 4.38 + 4.9 * (u - 2.2) : u < 8.6 ? 21.04 + 1.5 * ph(u, 5.6, 6.3) : 22.5 - 2.3 * (u - 8.6);
  if (sd <= 0) return;
  go(R_CART, sd);
  if (u < 5.6) stride(a, S.x, S.z, S.yaw, sd, u > 2.2, F);
  else if (u < 8.6) {
    const down = u < 7 ? ease(u, 5.6, 6) : 1 - ease(u, 7, 7.5);
    a.pose(u < 7 ? 'reach' : u < 7.5 ? 'stand' : 'shrug').put(S.x, 0.15 * down, S.z, S.yaw, 1, 1.45 * down);
  } else stride(a, S.x, S.z, S.yaw + PI, sd, false, F);
}

// Gary, behind the clubhouse, thinks nobody is looking. Faces away (+z) until he notices you.
function garyDance(u, M, cast, F) {
  const a = cast.who('gary'), club = cast.prop('club'), x = GB[0], z = GB[1];
  if (u < 4.4) { const k = u / 4.4; stride(a, lerp(GA[0], x, k), lerp(GA[1], z, k), -2.55 * (1 - ph(u, 3.9, 4.4)), u * 1.6, false, F); return; }
  if (u >= 20) { const d = (u - 20) * 2, k = d / 8.9; if (k < 1) stride(a, lerp(x, GA[0], k), lerp(z, GA[1], k), 0.6, d, false, F); return; }   // off behind the clubhouse
  let yaw = 0, y = 0, roll = 0;
  if (u < 5.8) { a.pose('stand'); yaw = Math.sin((u - 4.4) * 3.5) * 1.3; }          // a good look round
  else if (u < 11.8) { swing(a, club, 0, x, z, 0, ((u - 5.8) / 3) % 1, F); return; }   // two practice swings
  else if (u < 17.2) {
    // the victory dance
    const q = u - 11.8;
    a.pose(F.calm ? 'cheer' : DANCE[(q * 4 | 0) & 3]);
    yaw = F.calm ? 0 : q * 1.4; y = hop(q, 4, 0.18, F); roll = wob(q, 2, 0.16, F);
  } else if (u < 18.4) { a.pose('stand'); yaw = toward(F, x, z) * ease(u, 17.2, 17.6); y = u < 17.7 ? hop(u, 6, 0.12, F) : 0; }   // oh no
  else { yaw = toward(F, x, z); swap(a, u, 3, 'carry', 'stand', F); }                                                          // straightens his tie
  a.put(x, y, z, yaw, 1, 0, roll);
}

// The courier's tower of pizza boxes: wobbles, the top three fly off, he doubles back and scoops them up.
const R_PIZ = route([[-34, 44], [-30, 34], [10, 30]]);
const PT = [0, 7, 9, 10.5, 12, 13.5, 22], PV = [0, 20, 26, 29, 27, 27, 51];
const FALL = { x: 0, z: 0, yaw: 0 }; along(R_PIZ, 26, FALL);
const FALL_V = [[1.7, 3.2, 2.6], [-1.5, 3.8, 2.2], [0.4, 4.4, 3.0]];    // sideways, up, forward: the three that go
function pizzaTower(u, M, cast, F) {
  const a = cast.who('courier'), box = cast.prop('pizza'), d = pw(u, PT, PV), back = u > 10.5 && u < 12;
  go(R_PIZ, d);
  const x = S.x, z = S.z, yaw = S.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw);   // rx, rz: his right
  const lean = F.calm ? 0 : (0.08 + 0.5 * ph(u, 2, 9) * (1 - ph(u, 9, 13.5)) + 0.1) * Math.sin(u * 2.6);
  if (u > 12 && u < 13.5) a.pose('reach').put(x, 0, z, yaw, 1, 0.5 * ease(u, 12, 12.6)); else if (u >= 10.5 && u <= 12) stride(a, x, z, yaw + PI, d, true, F); else stride(a, x, z, yaw, d, u > 13.5, F);
  for (let i = 0; i < 8; i++) {
    const h = i * 0.13, side = lean * (i / 7) * 1.3;
    if (i >= 5 && u > 9 && u < 13.5) {
      const t = u - 9, v = FALL_V[i - 5], y0 = 1 + h, tl = (v[1] + Math.sqrt(v[1] * v[1] + 19.6 * (y0 - 0.07))) / 9.8, tt = Math.min(t, tl);
      box.put(i, FALL.x + Math.sin(FALL.yaw) * v[2] * tt + Math.cos(FALL.yaw) * v[0] * tt, Math.max(0.07, arc(y0, v[1], tt)), FALL.z + Math.cos(FALL.yaw) * v[2] * tt - Math.sin(FALL.yaw) * v[0] * tt, F.calm ? 0 : tt * (i - 4) * 2.2, 1.7);
    } else box.put(i, x + rx * side, 1 + h, z + rz * side, yaw + i * 0.04 * lean, 1.7);
  }
}

// A seagull steals a carton of fries from a stroller's hand.
const R_GF = route([[12, 46], [8, 40], [4, 35]]);
const GT = [4.5, 7, 8.6, 10.5, 14], GX = [50, 24, 3.8, -14, -50], GY = [14, 6, 1.15, 6, 16], GZ = [30, 34, 34.8, 42, 52];
function gullFries(u, M, cast, F) {
  const a = cast.who('golfer2'), gull = cast.prop('gull'), fr = cast.prop('fries');
  const d = u < 6.8 ? 2 * u : u < 12.5 ? R_GF.len : R_GF.len - 2.2 * (u - 12.5);
  if (d > 0) {
    go(R_GF, d);
    const x = S.x, z = S.z, yaw = u > 12.5 ? S.yaw + PI : S.yaw;
    if (u < 6.8) stride(a, x, z, yaw, d, false, F);
    else if (u < 8.6) a.pose('carry').put(x, 0, z, yaw);
    if (u < 8.6) { if (u > 0) fr.put(0, x + 0.3 * Math.sin(yaw), 1.0, z + 0.3 * Math.cos(yaw), yaw, 2); }
    else if (u < 9.4) { a.pose(F.calm ? 'stand' : 'flail').put(x, 0, z, yaw, 1, F.calm ? 0 : -0.25 * Math.sin((u - 8.6) * 5)); }
    else if (u < 12.5) { swap(a, u, 3, 'cheer', 'shrug', F).put(x, 0, z, Math.atan2(GX[3] - x, GZ[3] - z) * ease(u, 9.4, 9.9) + yaw * (1 - ease(u, 9.4, 9.9))); }
    else stride(a, x, z, yaw, d, false, F);
  }
  if (u > 4.5 && u < 14) {
    const gx = pw(u, GT, GX), gy = pw(u, GT, GY), gz = pw(u, GT, GZ), hx = pw(u + 0.1, GT, GX) - gx, hy = pw(u + 0.1, GT, GY) - gy, hz = pw(u + 0.1, GT, GZ) - gz;
    gull.put(0, gx, gy, gz, Math.atan2(hx, hz), 2.6, -Math.atan2(hy, Math.hypot(hx, hz)), wob(u, 3.2, 0.5, F));
    if (u >= 8.6) fr.put(0, gx, gy - 0.35, gz, 0.6, 2);
  }
}

// A kid's balloons get away.
function balloonEscape(u, M, cast, F) {
  const a = cast.who('kid'), bal = cast.prop('balloon'), n = F.low ? 4 : 6, x = -20;
  const d = u < 4.5 ? 2.2 * u : u < 10.5 ? 9.9 : 9.9 - 2.2 * (u - 10.5), z = 46 - d;
  if (d > 0.05) {
    if (u < 4.5) stride(a, x, z, PI, d, false, F);
    else if (u < 10.5) a.pose(u < 6.2 ? 'wave' : u < 8.4 ? 'reach' : 'shrug').put(x, inw(u, 6.2, 8.4) ? hop(u - 6.2, 3, 0.25, F) : 0, z, PI);
    else stride(a, x, z, 0, d, false, F);
  }
  const t = Math.max(0, u - 6), gust = 0.6 + F.wind.k * 2.5, zb = u < 6 ? z : 36.1;
  for (let i = 0; i < n; i++) {
    const ox = Math.cos(i * 1.05) * 0.3, oz = Math.sin(i * 1.05) * 0.3, grow = 1 + 0.9 * t;
    const by = 2.0 + 0.3 * (i % 3) + (1 + 0.12 * i) * t + 0.1 * t * t + (u < 6 ? wob(u + i, 0.6, 0.1, F) : 0), s = 1.3 * (1 - ph(by, 40, 70));
    if (s <= 0.02) { bal.off(i); continue; }
    bal.put(i, x + 0.25 + ox * grow + F.wind.x * gust * t, by, zb + oz * grow + F.wind.z * gust * t, i, s * 1.4, wob(u + i, 0.4, 0.15, F));
    bal.paint(i, BALLOON[(i + M.seed) % 6]);
  }
}

// A parasol is blown inside out and carries its owner off the ground.
function umbrellaFlip(u, M, cast, F) {
  const a = cast.who(LOOK3[(M.seed >> 3) % 3]), up = cast.prop('umbrella'), inside = cast.prop('umbrellaIn');
  if (u < 5) { const px = lerp(-26, -18, u / 5), pz = lerp(46, 38, u / 5); stride(a, px, pz, 2.356, 2.26 * u, false, F); up.put(0, px, 0.85, pz, 0, 1.5); return; }
  const wx = F.wind.x, wz = F.wind.z, k = ease(u, 5.2, 6.2) * (1 - ease(u, 8.6, 9)), drift = ease(u, 5.2, 9);
  const bx = -18 + wx * 3 * drift, bz = 38 + wz * 2.5 * drift, y = F.calm ? 0 : 1.3 * k, r = wob(u, 2.2, 0.15, F) * k;
  if (u < 9) {
    a.pose('cheer').put(bx, y, bz, 2.356, 1, 0, r);
    inside.put(0, bx, y + 0.85, bz, 0, 1.5, 0, r);
    return;
  }
  const t = u - 9, dx = -26 - bx, dz = 46 - bz, L = Math.hypot(dx, dz), d = 2.4 * (u - 11.6);
  if (u < 11.6) a.pose(u < 9.6 ? 'stand' : 'shrug').put(bx, 0, bz, 2.356, 1, 0);
  else if (d < L) stride(a, bx + dx * d / L, bz + dz * d / L, Math.atan2(dx, dz), d, false, F);
  const s = 1.5 * (1 - ph(t, 3.5, 4.5));                                        // off on the wind
  if (s > 0.02) inside.put(0, bx + wx * 5 * t, 0.85 + 3.4 * t - 0.1 * t * t, bz + wz * 5 * t, F.calm ? 0 : t * 5, s, F.calm ? 0 : t * 3, F.calm ? 0 : t * 2);
}

// A folding chair folds up with its owner in it.
function lawnChair(u, M, cast, F) {
  const a = cast.who(LOOK3[(M.seed >> 5) % 3]), ch = cast.prop('chair');
  const cx = 10, cz = 38.4;
  if (u < 3.4) { const z = 46 - 7 * u / 3.4; stride(a, cx, z, PI, 2.1 * u, false, F); ch.put(0, cx, 0.9, z - 0.6, PI, 1.3, 0.5); return; }
  const fold = ease(u, 9, 9.4), up = u > 12.5 ? ease(u, 12.5, 13.5) : 0, sy = u < 13.5 ? lerp(1.3, 0.4, fold) : 0.5;
  if (u < 15) {
    if (u < 9) a.pose(u < 4.2 ? 'stand' : u < 6.6 ? 'sit' : 'wave').put(cx, u < 4.2 ? 0 : -0.1, cz, PI);
    else if (u < 12.5) { a.pose(u < 9.5 && !F.calm ? 'flail' : 'sit').put(cx, 0.1 + 0.25 * fold, cz + 0.2, PI, 1, -1.3 * fold); }
    else a.pose(u < 13.5 ? 'stand' : 'carry').put(cx, 0, cz + 0.3, PI, 1, -1.3 * (1 - up));
    if (u < 13.5) ch.put(0, cx, 0, cz, PI, 1.3, 0, 0, sy); else ch.put(0, cx, 0.9, cz - 0.4, PI, 1.3, 0.7, 0, 0.6);
    return;
  }
  const d = 2.4 * (u - 15), z = cz + 0.3 + d;
  if (z < 47) { stride(a, cx, z, 0, d, false, F); ch.put(0, cx, 0.9, z + 0.5, 0, 1.3, 0.6, 0, 0.6); }
}

export const SCRIPTS_LOT = { 'cart-runaway': cartRunaway, 'gary-dance': garyDance, 'pizza-tower': pizzaTower, 'gull-fries': gullFries, 'balloon-escape': balloonEscape, 'umbrella-flip': umbrellaFlip, 'lawn-chair': lawnChair };
