// The Living World: moments, the choreography, part 4: the sky, and the moments that belong to one venue (the Club's
// members, the Stadium's band, the County's farm, the Orbital's visitor). Same contract as part 1.
import { PI, ph, ease, lerp, pw, stride, swap, hop, wob, held, arc, toward, inw, beam, swing } from './momentscripts-kit.js';

// A kid's kite snags on the windsock pole (60, -10; the top is at 6 m), tugs, and pops free.
function kiteStuck(u, M, cast, F) {
  const kid = cast.who('kid'), kite = cast.prop('kite'), str = cast.prop('string');
  const kx = 62.6, kz = -3.8;
  let x, y, z, roll;
  if (u < 6) { x = 58 + 4 * Math.sin(u * 0.5); y = 13 + 3 * Math.sin(u * 0.7); z = -13 + 2 * Math.cos(u * 0.4); roll = 0.3 * Math.sin(u * 1.5); }
  else if (u < 7.6) { const e = ease(u, 6, 7.6); x = lerp(58 + 4 * Math.sin(3), 60.3, e); y = lerp(13 + 3 * Math.sin(4.2), 5.5, e); z = lerp(-13 + 2 * Math.cos(2.4), -10.3, e); roll = 0.3 * Math.sin(u * 3); }
  else if (u < 13.2) { x = 60.3; y = 5.5; z = -10.3; roll = F.calm ? 0.1 : 0.25 * Math.sin(u * 8); }
  else { const t = u - 13.2; x = 60.3 + 9 * t; y = 5.5 + 6 * t; z = -10.3 - 14 * t; roll = F.calm ? 0 : 0.5 * Math.sin(u * 5); }
  if (y < 70) { kite.put(0, x, y, z, Math.atan2(kx - x, kz - z) * 0.3 + (F.calm ? 0 : 0.2 * Math.sin(u * 4)), 1.8, -0.5, roll); beam(str, 0, kx - 0.2, 1.4, kz, x, y - 0.5, z); }
  // the kid tugs, hauls, falls back, cheers
  const tug = u > 7.6 && u < 13.2 ? 0.25 * Math.sin(u * 5 * (F.calm ? 0.3 : 1)) : 0;
  kid.pose(u < 7.6 ? 'reach' : u < 13.4 ? 'reach' : u < 16 ? 'cheer' : 'wave').put(kx, 0, kz, Math.atan2(60.3 - kx, -10 - kz), 1, -0.3 + tug * (F.calm ? 0.3 : 1) + (u > 13.2 && u < 13.8 ? -0.4 : 0));
  if (u > 17.5) kid.pose('stand').put(kx + 1.5 * (u - 17.5), 0, kz, PI / 2);
}

// The lost drummer (the Stadium): a perfect line, a halt, a check of the sheet, an about-face, a long march the other way,
// and a sharp left downrange.
const BX = [0, 6, 8.5, 15.2], BXV = [-10, 4, 4, -12];
function bandLost(u, M, cast, F) {
  const a = cast.who('band'), drum = cast.prop('drum');
  let x, z = -30, yaw, d;
  if (u < 17.2) { x = pw(u, BX, BXV); yaw = u < 8.5 ? PI / 2 : -PI / 2; d = Math.abs(x) * 1.0 + (u < 8.5 ? 0 : 50); }
  else { x = -12; z = -30 - 2.4 * (u - 17.2); yaw = PI; d = 2.4 * (u - 17.2) + 90; }
  const still = u >= 6 && u < 8.5 || u >= 15.2 && u < 17.2;
  if (still) a.pose(u < 8.5 ? 'phone' : 'shrug').put(x, 0, z, yaw + (u >= 15.2 ? wob(u, 0.5, 0.7, F) : 0), 1, 0);
  else stride(a, x, z, yaw, d * 1.3, false, F);
  drum.put(0, x + 0.35 * Math.sin(yaw), 0.8 + (still ? 0 : hop(u, 3.8, 0.05, F)), z + 0.35 * Math.cos(yaw), yaw, 1.1, 0.3);
}

// A freshly shorn sheep sprints east; the farmer chases it carrying the empty fleece, dives, and misses.
function sheepStreak(u, M, cast, F) {
  const sh = cast.prop('sheep'), wool = cast.prop('puff'), fm = cast.who('farmer');
  const sx = u < 6.5 ? -50 + 8.5 * u : u < 8.5 ? -5 : -5 + 8.5 * (u - 8.5), sz = -24 + (u < 6.5 || u > 8.5 ? 1.5 * Math.sin(u * 1.8) : 0);
  const look = u >= 6.5 && u < 8.5, syaw = look ? toward(F, sx, sz) : PI / 2;
  sh.put(0, sx, look ? 0 : hop(u, 6, 0.12, F), sz, syaw, 1.3, look ? 0 : 0.1, wob(u, 4, 0.08, F));
  // the farmer is six metres behind, until the dive
  const fx = u < 6.5 ? sx - 6 : u < 8.4 ? sx - 6 + 0.5 * (u - 6.5) : -5.2, fz = u < 8.4 ? sz : -24;
  if (u < 8.4) stride(fm, fx, fz, PI / 2, fx + 60, true, F);
  else if (u < 10.6) { const dn = ease(u, 8.4, 8.8) * (1 - ease(u, 10.2, 10.6)); fm.pose('reach').put(fx + 1.5 * ease(u, 8.4, 8.9), 0.1 * dn, fz, PI / 2, 1, 1.4 * dn); }
  else if (u < 12.5) fm.pose('shrug').put(-3.7, 0, -24, PI / 2);
  else stride(fm, -3.7 + 2.5 * (u - 12.5), -24, PI / 2, 2.5 * (u - 12.5), false, F);
  // the fleece: in his hands, then flung up as he dives, then back in his arms
  const wx = u < 8.4 ? fx + 0.4 : u < 9.4 ? fx + 1.5 + 1.2 * (u - 8.4) : u < 10.6 ? -2.8 : -3.7 + 2.5 * Math.max(0, u - 12.5) + 0.4;
  wool.put(0, wx, u < 8.4 ? 1.0 : u < 9.4 ? Math.max(0.3, arc(1.0, 4, u - 8.4)) : u < 10.6 ? 0.3 : 1.0, fz, 0, 0.9); wool.paint(0, 0xffffff);
}

// Two farmers race tractors across the far fairway, swapping the lead in clouds of dust.
const RT = [0, 5, 9, 13, 17, 20], RX1 = [-60, -28, 0, 26, 50, 66], RX2 = [-60, -31, 3, 24, 52, 66];
function tractorRace(u, M, cast, F) {
  const tr = cast.prop('tractor'), dust = cast.prop('puff'), f1 = cast.who('farmer'), f2 = cast.who('farmer2'), per = F.low ? 2 : 3;
  for (let i = 0; i < 2; i++) {
    const x = pw(u, RT, i ? RX2 : RX1), z = i ? -46 : -40, y = hop(u + i, 7, 0.06, F);
    tr.put(i, x, y, z, PI / 2, 1.2); tr.paint(i, i ? 0x4f9a3b : 0xe04e37);
    (i ? f2 : f1).pose('sit').put(x - 0.45, y + 1.0, z, PI / 2);
    for (let j = 0; j < per; j++) {
      const p = ((u * 1.2 + j / per + i * 0.3) % 1);
      dust.put(i * per + j, x - 2.4 - 3.2 * p, 0.5 + 0.9 * p, z + (j - 1) * 0.5, j, (0.4 + 1.1 * p) * (1 - p * 0.7));
      dust.paint(i * per + j, 0xd8c9a0);
    }
  }
}

// A flying saucer drifts in, beams up one golf ball, wobbles with satisfaction, and zips off.
function ufoBall(u, M, cast, F) {
  const ufo = cast.prop('ufo'), beamP = cast.prop('beam'), ball = cast.prop('ball');
  const bx = 10, bz = -60, hy = 14;
  let x, y, z;
  if (u < 6) { const e = ease(u, 0, 6); x = lerp(-60, bx, e); y = lerp(45, hy, e); z = lerp(-150, bz, e); }
  else if (u < 12.5) { x = bx; z = bz; y = hy + (F.calm ? 0 : 0.4 * Math.sin(u * 3)); }
  else { const t = u - 12.5; x = bx + 3 * t * t; y = hy + 1.2 * t * t; z = bz - 4 * t * t; }
  const rock = F.calm ? 0 : (u > 10 && u < 12.5 ? 0.35 * Math.sin(u * 14) : 0.06 * Math.sin(u * 2));
  ufo.put(0, x, y, z, F.calm ? 0 : u * 1.5, 2.2, rock, rock * 0.5);
  const on = ph(u, 6, 7) * (1 - ph(u, 10, 10.8));
  if (on > 0) beamP.put(0, x, 0, z, 0, 2.4 * on, 0, 0, (y - 0.3) * on);
  const up = ease(u, 7, 10);
  if (u < 10.6) ball.put(0, bx, 0.1 + (hy - 1.2) * up, bz, F.calm ? 0 : u * 6, 1.4);
}

// Three club members swing in unison; the third is always a beat late, then swings the wrong way and loses the club.
function membersSwing(u, M, cast, F) {
  const club = cast.prop('club'), ms = cast.who('member'), mb = cast.who('member2'), mc = cast.who('member3'), low = F.low;
  const away = u > 16 ? 2.2 * (u - 16) : 0, xs = -8, z = -16;
  if (u < 3) { const w = 2.2 * (3 - u); stride(ms, xs - w, z, PI / 2, w, false, F); if (!low) stride(mb, -4 - w, z, PI / 2, w, false, F); stride(mc, -w, z, PI / 2, w, false, F); return; }
  if (u > 16) { stride(ms, xs + away, z, PI / 2, away, false, F); if (!low) stride(mb, -4 + away, z, PI / 2, away, false, F); stride(mc, away, z, PI / 2, away, false, F); return; }
  const p = ((u - 3) / 3) % 1, pl = (((u - 3.3) / 3) % 1 + 1) % 1, cyc = Math.floor((u - 3) / 3);
  if (u < 12.3) { swing(ms, club, 0, xs, z, PI, p, F); if (!low) swing(mb, club, 1, -4, z, PI, p, F); swing(mc, club, 2, 0, z, PI, pl, F, cyc === 2 ? -1 : 1); }
  else {
    ms.pose(u < 13.6 ? 'shrug' : 'cheer').put(xs, 0, z, PI + 0.5 * Math.sin(u)); held(club, 0, xs, 0.95, z + 0.3, PI, -0.5);
    if (!low) { mb.pose(u < 13.6 ? 'shrug' : 'cheer').put(-4, 0, z, PI - 0.5 * Math.sin(u)); held(club, 1, -4, 0.95, z + 0.3, PI, -0.5); }
    mc.pose(u < 14.4 ? 'flail' : 'shrug').put(0, 0, z, PI);
    if (u < 13.4) club.put(2, 0.4 - 1.2 * (u - 12.3), Math.max(0.04, arc(1.2, 5, u - 12.3)), z - 1.2 * (u - 12.3), F.calm ? 0 : (u - 12.3) * 12, 1, 1.5); else club.put(2, -0.6, 0.04, z - 1.4, 0.8, 1, 1.5);
  }
}

export const SCRIPTS_VENUE = { 'kite-stuck': kiteStuck, 'band-lost': bandLost, 'sheep-streak': sheepStreak, 'tractor-race': tractorRace, 'ufo-ball': ufoBall, 'members-swing': membersSwing };
