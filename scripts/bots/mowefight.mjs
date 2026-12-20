// A scripted MOW-E fight on the pure rules (web/js/mowe.js): no server, no browser, no RNG.
//   node scripts/bots/mowefight.mjs [--fights 40]      the table: who wins, how long it takes, how often they go down
// simFight({ n, skill, seed, encore, washRate }) plays one fight at the server's 20 Hz with n bot Rats and returns
// { won, secs, knocks, by, stageAt }. test/mowefight.test.mjs uses it for the fairness and the stakes.
//
// A bot sees what a player sees (the striped lane, the laser lines, the blades' disc, the clumps' circles), `react`
// seconds late, and walks at the plain 4.2 m/s (no shoes, no sprint; 15 % slower while dizzy). It keeps to the washer's
// reach and sprays whenever it is standing in it, landing `aim` of the time.
//   sharp   a player who has the fight down: 0.15 s late, 90 % on target
//   decent  a competent crew on a first go: 0.35 s late, 75 % on target
//   sloppy  half-watching: 0.7 s late, looks every 0.4 s, 50 % on target
//   idle    stands where it started and never sprays
import { BOSS, FIGHT, newBoss, stepBoss, washGunk, regunk, bossSnap, inBeam, h01 } from '../../web/js/mowe.js';
import { SIM, WASH } from '../../web/js/sim.js';
import { ARMOUR } from '../../web/js/armourrules.js';
import { DIZZY } from '../../web/js/dizzyrules.js';

export const SKILLS = {
  sharp: { react: 0.15, every: 0.05, aim: 0.9, margin: 0.8 },
  decent: { react: 0.35, every: 0.1, aim: 0.75, margin: 0.6 },
  sloppy: { react: 0.7, every: 0.4, aim: 0.5, margin: 0.3 },
  idle: { idle: true },
};
const DT = 0.05, DIRS = Array.from({ length: 16 }, (_, i) => [Math.cos(i / 16 * Math.PI * 2), Math.sin(i / 16 * Math.PI * 2)]);

// How bad is it to be at p when the picture is `v` (a snapshot)? 0: clear. m: the bot's safety margin (m).
function danger(v, p, m) {
  let d = 0;
  if (v.lane) {   // the charge's lane: from MOW-E, forward, lane.length long
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), al = (p.x - v.x) * fx + (p.z - v.z) * fz, pe = Math.abs((p.x - v.x) * fz - (p.z - v.z) * fx);
    if (al > -2 && al < v.lane.length + v.lane.radius + 1 && pe < v.lane.radius + m) d += 10 + (v.lane.radius + m - pe);
  }
  if (v.laser) for (const psi of v.laser.yaws) if (inBeam(v, psi, p, BOSS.LASER_HALF + m * 0.6)) d += 10;
  if (v.spin) { const r = Math.hypot(p.x - v.x, p.z - v.z); if (r < v.spin.r + m) d += 12 + (v.spin.r + m - r); }
  for (const sh of v.shots ?? []) { const r = Math.hypot(p.x - sh[1], p.z - sh[2]); if (r < FIGHT.LOB_R + m) d += (sh[3] < 1.1 ? 10 : 3) + (FIGHT.LOB_R + m - r); }
  return d;
}

export function simFight({ n = 1, skill = 'decent', seed = 1, encore = false, washRate = 1, reach = WASH.RANGE, secs = 200, onHit = null } = {}) {
  const sk = SKILLS[skill], s = newBoss({ n, encore });
  const rats = Array.from({ length: n }, (_, i) => ({ id: 'r' + i, x: -4 + 44 * h01(seed * 7 + i * 3 + 1), z: -12 - 30 * h01(seed * 11 + i * 5 + 2), down: 0, dizzy: 0, vx: 0, vz: 0, think: h01(seed + i) * 0.3 }));
  const seen = [];   // the pictures, newest last: a bot acts on the one `react` s old
  const by = { charge: 0, laser: 0, spin: 0, lob: 0 }, stageAt = [0, null, null];
  let t = 0, knocks = 0;
  for (; t < secs && s.phase !== 'tamed'; t += DT) {
    const v = bossSnap(s); v.shots = (v.shots ?? []).map(a => [...a]); seen.push(v); if (seen.length > 40) seen.shift();
    if (s.phase === 'hunt' && !sk.idle) {
      const old = seen[Math.max(0, seen.length - 1 - Math.round(sk.react / DT))];
      for (const r of rats) {
        if (r.down > 0) { r.down -= DT; continue; }
        if (r.dizzy > 0) r.dizzy -= DT;
        const sp = SIM.WALK * (r.dizzy > 0 ? 1 - DIZZY.SPEED_CUT : 1);
        if ((r.think -= DT) <= 0) {   // look, and choose where to walk for the next moment
          r.think = sk.every;
          const want = reach + BOSS.BODY_R - 1.6;   // where it would like to stand: inside the spray's reach, outside the blades
          let best = null, bc = Infinity;
          for (const [dx, dz] of [[0, 0], ...DIRS]) {
            let c = 0;
            for (const h of [0.2, 0.4, 0.65]) c += danger(old, { x: r.x + dx * sp * h, z: r.z + dz * sp * h }, sk.margin) * (h < 0.3 ? 2 : 1);
            if (dx * r.vx + dz * r.vz > 0.9 * sp) c -= 0.4;   // it does not dither: the way it is already going wins a tie
            const p = { x: r.x + dx * sp * 0.6, z: r.z + dz * sp * 0.6 };
            c += Math.abs(Math.hypot(p.x - old.x, p.z - old.z) - want) * 0.35 + (dx || dz ? 0.05 : 0);
            for (const o of rats) if (o !== r) { const d = Math.hypot(p.x - o.x, p.z - o.z); if (d < 3) c += (3 - d) * 0.3; }   // a little apart
            if (c < bc) { bc = c; best = [dx, dz]; }
          }
          r.vx = best[0] * sp; r.vz = best[1] * sp;
        }
        r.x += r.vx * DT; r.z += r.vz * DT;
        if (Math.hypot(r.x - s.x, r.z - s.z) <= reach + BOSS.BODY_R) washGunk(s, DT * washRate * sk.aim, r.id, { capped: true });
        if (s.phase === 'tamed') break;
      }
    } else for (const r of rats) if (r.down > 0) r.down -= DT;
    if (s.phase === 'tamed') break;
    const st0 = s.stage;
    const o = stepBoss(s, DT, { rats });
    if (s.stage > st0) stageAt[s.stage - 1] = +s.ft.toFixed(1);
    for (const h of o.hits) {   // the server's part: down, launched 5 m, a little gunk back on
      const r = rats.find(q => q.id === h.id); knocks++; by[h.by]++;
      onHit?.(h, r, s, seen);
      r.down = ARMOUR.KNOCK_SECS; r.dizzy = DIZZY.MOWER; r.vx = r.vz = 0;
      let dx = r.x - h.x, dz = r.z - h.z; const d = Math.hypot(dx, dz) || 1; r.x += dx / d * 5; r.z += dz / d * 5;
      regunk(s);
    }
  }
  return { won: s.phase === 'tamed' && !s.shook, shook: !!s.shook, secs: +s.ft.toFixed(1), knocks, by, stageAt };
}

export function table({ fights = 40, ns = [1, 2, 3, 4], skills = ['sharp', 'decent', 'sloppy', 'idle'], washRate = 1, encore = false } = {}) {
  const rows = [];
  for (const skill of skills) for (const n of ns) {
    const rs = Array.from({ length: fights }, (_, i) => simFight({ n, skill, seed: i + 1, washRate, encore }));
    const wins = rs.filter(r => r.won), med = a => a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : null;
    rows.push({ skill, n, wins: `${wins.length}/${fights}`, secs: med(wins.map(r => r.secs)), knocksPerRat: +(rs.reduce((a, r) => a + r.knocks, 0) / fights / n).toFixed(1),
      by: Object.fromEntries(Object.keys(rs[0].by).map(k => [k, rs.reduce((a, r) => a + r.by[k], 0)])) });
  }
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('mowefight.mjs')) {
  const i = process.argv.indexOf('--fights'), fights = i > 0 ? Number(process.argv[i + 1]) : 40;
  for (const washRate of [1, 1.5]) { console.log(`washer x${washRate}`); console.table(table({ fights, washRate }).map(r => ({ ...r, by: JSON.stringify(r.by) }))); }
  console.log('MOW-E 2.0 (the Stadium encore), washer x2'); console.table(table({ fights, washRate: 2, encore: true }).map(r => ({ ...r, by: JSON.stringify(r.by) })));
}
