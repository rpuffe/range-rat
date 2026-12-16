// A non-scoring detour during the warning. Pick once, using a stream separate
// from the day's ball spawns. All clients receive the same cart pose.
import { GARY, mulberry32 } from '../web/js/sim.js';
import { cartBlocked } from '../web/js/map.js';

const ENTRY = { x: 54, z: -10 };
const SPEED = 11;
const eligible = (crew,p) => p?.online > 0 && !p.diving && !(p.down > 0) && !crew.driving(p)
  && p.x > -32 && p.x < 55 && p.z < -9 && p.z > -59 && Number.isFinite(p.yaw);

export function planSpotCheck(crew, g) {
  const roll = mulberry32(crew.treasureSeed ^ Math.imul(crew.day, 0x3672a1));
  if (roll() < 0.5) return;
  const pool = crew.online().filter(p => eligible(crew,p));
  if (!pool.length) return;
  const p = pool[Math.floor(roll()*pool.length)];
  g.spot = { by:p.id, stage:'enter', side:roll() < 0.5 ? 1 : -1, time:0,
    world:{...crew.world(),amph:0}, path:[GARY.START] };
}

function drive(g, x, z, dt) {
  const dx = x-g.x, dz = z-g.z, distance = Math.hypot(dx,dz);
  if (distance < 0.001) return true;
  const k = Math.min(1, SPEED*dt/distance);
  g.x += dx*k; g.z += dz*k;
  g.yaw = Math.atan2(-dx,-dz);
  return k === 1;
}

export function stepSpotCheck(crew,g,dt) {
  const s = g.spot;
  if (!s) return;
  const p = crew.players.get(s.by);
  s.time += dt;
  // Limit outbound travel to 14 s. Even retracing the entire path leaves
  // several seconds at the gate before the normal 45 s countdown ends.
  if (!eligible(crew,p) || s.time > 17 || g.t < 19) s.stage = 'return';
  if (s.stage === 'return') {
    while (dt > 0 && s.path.length) {
      const last = s.path.at(-1);
      const distance = Math.hypot(last.x-g.x,last.z-g.z);
      if (!drive(g,last.x,last.z,dt)) break;
      dt -= distance/SPEED;
      s.path.pop();
    }
    if (!s.path.length) {
      Object.assign(g,GARY.START,{yaw:Math.PI/2});
      delete g.spot;
    }
    return;
  }
  if (s.stage === 'turn') {
    g.yaw = Math.atan2(g.x-p.x,g.z-p.z);
    if ((s.turn -= dt) <= 0) { s.stage = 'notes'; s.noteTime = 2.6; }
    return;
  }
  if (s.stage === 'notes') {
    g.yaw = Math.atan2(g.x-p.x,g.z-p.z);
    if ((s.noteTime -= dt) <= 0) s.stage = 'return';
    return;
  }
  if (s.time > 14) { s.stage = 'return'; return; }
  let x = ENTRY.x, z = ENTRY.z;
  if (s.stage !== 'enter') {
    // Trail off the shoulder, then overtake on that side. Never aim at the player.
    const ahead = s.stage === 'follow' ? -2 : 4;
    const side = 2.6*s.side, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
    x = p.x - ahead*sn + side*cs;
    z = p.z - ahead*cs - side*sn;
  }
  const ox = g.x, oz = g.z;
  const arrived = drive(g,x,z,dt);
  if (cartBlocked(g.x,g.z,s.world)) {
    g.x = ox; g.z = oz;
    s.stage = 'return';
    return;
  }
  // Save bends, not every simulation tick. Retrace the clear approach if
  // the player leaves, dives or boards a cart partway through.
  const last = s.path.at(-1);
  if (Math.hypot(g.x-last.x,g.z-last.z) >= 2) s.path.push({x:g.x,z:g.z});
  if (!arrived) return;
  if (s.stage === 'enter') s.stage = 'follow';
  else if (s.stage === 'follow') { s.caught ??= s.time; if (s.time-s.caught >= 0.9) s.stage = 'pass'; }
  else { s.stage = 'turn'; s.turn = 0.44; }
}
