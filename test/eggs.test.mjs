// fb4 eggs: the dragon's warning growl and its eggs (web/js/eggrules.js, dragonrules.js DRAGON.WARN, server/crew.mjs
// stepDragon / stepEggs, POST /api/dev/dragon).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { DRAGON, dragonStep, dragonPose, DRAGON_LINE } from '../web/js/dragonrules.js';
import { EGG, eggCount, eggDrops, eggSpotOk, eggLook, EGG_LINES } from '../web/js/eggrules.js';
import { SIM, KIND_W, advanceBall, inPond } from '../web/js/sim.js';
import { MAP, surfaceAt } from '../web/js/map.js';
import { eatable } from '../web/js/mowe.js';
import { canScoop } from '../web/js/autopilot.js';
import { droneTarget, vanPick } from '../web/js/county.js';
import { Crew } from '../server/crew.mjs';
import { wordCount } from '../web/js/say.js';

const clear = { phase: 'shift', paused: false, ending: false, boss: false, storyAgo: Infinity, online: 2, shiftSecs: 300 };

// A crew on a fake clock (as dragon.test.mjs), with n Rats online. Collects every event with the shift second it came.
function crewOnShift(secs = 300, n = 2, save = null) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('EGGS', save, { shiftSecs: secs, seed: 7, now: () => clock.t });
  const ps = Array.from({ length: n }, (_, i) => crew.join(['Ann', 'Bo', 'Cy', 'Di'][i]));
  ps.forEach(p => crew.connect(p));
  crew.startShift();
  crew.storyAt = null;
  const seen = [];
  const run = s => { for (let i = 0; i < s * 20; i++) { clock.t += 50; crew.tick(0.05); for (const e of crew.flush().ev) seen.push({ e, at: crew.shiftT, ms: clock.t }); } };
  return { crew, clock, run, seen, ps };
}
const of = (seen, t) => seen.filter(s => s.e.t === t);

test('the warning: a growl WARN s before the pass, from the same block rules, and the pass always follows it', () => {
  assert.ok(DRAGON.WARN >= 4 && DRAGON.WARN <= 6);
  const { crew, run, seen } = crewOnShift(300);
  crew.dragon = { at: 40, dir: -1, done: false };
  crew.mower = { kind: 'boss', phase: 'hunt' };
  const stepMowe = crew.stepMowe; crew.stepMowe = () => {};
  run(50);
  assert.equal(of(seen, 'dragonwarn').length, 0, 'a boss fight holds the warning too');
  crew.mower = null; crew.stepMowe = stepMowe;
  crew.storyAt = crew.now();
  run(DRAGON.STORY_GAP - 2);
  assert.equal(of(seen, 'dragonwarn').length, 0, 'and a fresh story card');
  run(4 + DRAGON.WARN + 1);
  const [w] = of(seen, 'dragonwarn'), [d] = of(seen, 'dragon');
  assert.ok(w && d, 'warned, then flew');
  assert.equal(w.e.dir, -1); assert.equal(w.e.secs, DRAGON.WARN);
  assert.ok(Math.abs((d.ms - w.ms) / 1000 - DRAGON.WARN) < 0.11, `${(d.ms - w.ms) / 1000} s between them`);
  assert.equal(d.e.dir, -1);
  // Once warned it flies even if a card turns up in the meantime (each Rat's screen holds its own pass, dragon.js).
  const { crew: c2, run: run2, seen: s2 } = crewOnShift(300);
  c2.dragon = { at: 30, dir: 1, done: false };
  run2(31);
  assert.equal(of(s2, 'dragonwarn').length, 1);
  c2.storyAt = c2.now();
  run2(DRAGON.WARN + 1);
  assert.equal(of(s2, 'dragon').length, 1, 'a warned pass is never called off');
  run2(200);
  assert.equal(of(s2, 'dragonwarn').length + of(s2, 'dragon').length, 2, 'once a day');
});

test('the warning leaves room: the plan and the bell allow for it', () => {
  const late = { at: 200, dir: 1, done: false };
  assert.equal(dragonStep(late, { ...clear, shiftT: 300 - DRAGON.WARN - DRAGON.PASS - DRAGON.ROOM + 0.1 }), 'skip');
  const ok = { at: 200, dir: 1, done: false };
  assert.equal(dragonStep(ok, { ...clear, shiftT: 300 - DRAGON.WARN - DRAGON.PASS - DRAGON.ROOM - 0.1 }), 'fly');
  const { crew, run, seen } = crewOnShift(120);
  run(125);
  const [d] = of(seen, 'dragon');
  assert.ok(d && d.at <= 120 - DRAGON.PASS - DRAGON.ROOM + 0.1, 'the pass still clears the bell');
  assert.equal(crew.phase, 'report');
});

test('the drops: 3-5 eggs by crew size, from the dragon, onto open fairway near the crew, where they stay', () => {
  assert.deepEqual([1, 2, 3, 4].map(eggCount), [3, 3, 4, 5], '3 solo or two, 4 for three, 5 for four');
  let n = 0;
  for (const venue of [0, 1, 2, 3, 4]) for (const dir of [-1, 1]) for (const [cx, cz] of [[27, 2], [0, -20], [-12, -40], [30, -90], [-50, 0], [55, -150]]) for (const crewN of [1, 4]) {
    const world = { venue, vday: 9, ret: 0, amph: 0 }, ev = { x: cx, z: cz, dir };
    const drops = eggDrops(ev, crewN, world, venue * 31 + cx);
    assert.equal(drops.length, eggCount(crewN));
    assert.deepEqual(eggDrops(ev, crewN, world, venue * 31 + cx), drops, 'seeded: the same drops');
    for (const d of drops) {
      assert.ok(d.t > 0 && d.t < DRAGON.PASS);
      const p = dragonPose(ev, d.t);
      const overField = Math.abs(p.x) < MAP.NETS.side - 2 && p.z > MAP.NETS.back + 2;
      if (overField) assert.ok(Math.abs(p.x - d.x) < 0.01 && Math.abs(p.z - d.z) < 0.01 && Math.abs(p.y - EGG.BELLY - d.y) < 0.01, 'it leaves the dragon itself');
      else assert.ok(cz < -120, 'it only lets go outside the nets when the whole pass is (a crew deep by the back net)');
      // Fly it with the game's own ball physics to where it stops.
      const b = { id: 1, x: d.x, y: d.y, z: d.z, vx: d.vx, vy: d.vy, vz: d.vz, kind: 'egg', rest: false, acc: 0 };
      for (let i = 0; i < 400 && !b.rest; i++) advanceBall(b, 0.05, world);
      assert.ok(b.rest, 'it comes to rest');
      assert.ok(Math.hypot(b.x - d.tx, b.z - d.tz) < 3, `lands near its spot (${Math.hypot(b.x - d.tx, b.z - d.tz).toFixed(2)} m)`);
      const F = MAP.FIELD;
      assert.ok(b.x > F.xMin && b.x < F.xMax && b.z > F.zMin && b.z < F.zMax, 'inside the nets');
      assert.ok(!inPond(b), 'not in the pond');
      assert.equal(surfaceAt(b.x, b.z, world), 'fairway');
      assert.ok(Math.hypot(d.tx - cx, d.tz - cz) < 75, 'near the crew');
      n++;
    }
  }
  assert.ok(n > 400);
  assert.equal(eggSpotOk(-12, -78, { venue: 1, vday: 9 }), false, 'never the pond');
  assert.equal(eggSpotOk(0, MAP.FIELD.zMin + 1, { venue: 0 }), false, 'never the back net');
});

test('a real crew: the pass drops its eggs from where the dragon is, inside the field, and they expire', () => {
  for (const n of [1, 2, 4]) {
    const { crew, run, seen } = crewOnShift(300, n);
    crew.dragon = { at: 30, dir: 1, done: false };
    run(30 + DRAGON.WARN + DRAGON.PASS + 3);
    const [d] = of(seen, 'dragon');
    const spawns = of(seen, 'spawn').filter(s => s.e.kind === 'egg');
    assert.equal(spawns.length, eggCount(n), `${n} Rats: ${spawns.length} eggs`);
    for (const s of spawns) {
      const t = (s.ms - d.ms) / 1000, p = dragonPose(d.e, t);
      assert.ok(Math.hypot(p.x - s.e.x, p.z - s.e.z) < 2.5, `dropped from under the dragon (${t.toFixed(2)} s in)`);
      assert.ok(s.e.life > EGG.LIFE && s.e.life < EGG.LIFE + 3, `life ${s.e.life}`);
    }
    const eggs = [...crew.balls.values()].filter(b => b.kind === 'egg');
    assert.equal(eggs.length, eggCount(n));
    for (const b of eggs) { assert.ok(b.rest, 'landed'); assert.ok(eggSpotOk(b.x, b.z, crew.world()) || surfaceAt(b.x, b.z, crew.world()) === 'fairway'); }
    run(EGG.LIFE + 2);
    assert.equal([...crew.balls.values()].filter(b => b.kind === 'egg').length, 0, 'all gone after their time');
    const pops = of(seen, 'gone').filter(s => s.e.pop);
    assert.equal(pops.length, eggCount(n), 'each in a puff');
    for (const s of spawns) {
      const pop = pops.find(o => o.e.id === s.e.id);
      assert.ok(pop, 'its own puff');
      assert.ok(Math.abs((pop.ms - s.ms) / 1000 - s.e.life) < 0.11, `gone at its time (${(pop.ms - s.ms) / 1000} s, life ${s.e.life})`);
    }
  }
});

test('eggs left at the bell vanish with the shift', () => {
  const { crew, run, seen } = crewOnShift(80, 2);
  crew.dragon = { at: 25, dir: 1, done: false };
  run(25 + DRAGON.WARN + DRAGON.PASS + 2);
  assert.ok([...crew.balls.values()].some(b => b.kind === 'egg'));
  run(80);
  assert.notEqual(crew.phase, 'shift');
  assert.equal([...crew.balls.values()].filter(b => b.kind === 'egg').length, 0);
  assert.ok(of(seen, 'gone').some(s => s.e.pop));
});

test('an egg pays its weight: KIND_W.egg through the pocket, the cart and the bank', () => {
  assert.ok(KIND_W.egg > KIND_W.gold, 'worth more than gold');
  assert.equal(KIND_W.egg, 25);
  const { crew, ps } = crewOnShift(300, 2, { up: { cart: 1 } });
  const p = crew.players.get(ps[0].id ?? ps[0]) ?? [...crew.players.values()][0];
  const egg = crew.addBall({ x: p.x + 0.5, y: SIM.BALL_R, z: p.z, vx: 0, vy: 0, vz: 0, kind: 'egg', until: crew.now() + 50_000 });
  egg.rest = true;
  const range = crew.addBall({ x: p.x - 0.5, y: SIM.BALL_R, z: p.z, vx: 0, vy: 0, vz: 0, kind: 'range' });
  range.rest = true;
  p.hand = 'gear';
  assert.ok(crew.pickup(p, egg.id), 'a Rat picks it up');
  assert.equal(p.pocketW, KIND_W.egg);
  assert.ok(crew.pickup(p, range.id));
  assert.equal(p.pocketW, KIND_W.egg + 1);
  p.x = SIM.STAND.x; p.z = SIM.STAND.z;
  crew.flush();
  crew.deposit(p);
  const cash = crew.flush().ev.find(e => e.t === 'cash');
  assert.equal(cash.n, 2);
  const per = crew.ballPrice();
  assert.ok(Math.abs(cash.cash + (cash.credit ?? 0) - per * (KIND_W.egg + 1)) < 0.05 + per * 0.02, `${cash.cash} for 26 balls' worth at ${per}`);
  // The cart weighs it the same.
  const c = crew.carts[0];
  assert.ok(c, 'the crew has a cart');
  {
    c.load = 0; c.loadW = 0; c.driver = p.id; c.x = 0; c.z = -20; c.yaw = 0;
    const e2 = crew.addBall({ x: c.x - Math.sin(c.yaw) * 1.6, y: SIM.BALL_R, z: c.z - Math.cos(c.yaw) * 1.6, vx: 0, vy: 0, vz: 0, kind: 'egg' });
    e2.rest = true;
    assert.ok(crew.cartPickup(p, e2.id), 'a Rat in the cart scoops it');
    assert.equal(c.loadW, KIND_W.egg);
    c.driver = null;
  }
});

test('machines leave eggs to the Rats: MOW-E, WayMow carts, drones, the Zoning van and the teenagers', () => {
  const egg = { id: 9, x: 0, z: -20, y: SIM.BALL_R, rest: true, kind: 'egg' }, ball = { ...egg, id: 10, kind: 'range' };
  assert.equal(eatable(egg), false); assert.equal(eatable(ball), true);
  assert.equal(canScoop(egg), false); assert.equal(canScoop(ball), true);
  assert.equal(droneTarget({ x: 0, z: -20 }, [egg]), null);
  assert.equal(droneTarget({ x: 0, z: -20 }, [egg, ball]), ball);
  assert.deepEqual(vanPick([egg, ball], 5), [ball]);
  // Teenagers on a real crew walk past an egg to a range ball.
  const { crew } = crewOnShift(300, 1);
  crew.balls.clear();
  const h = { id: 'h0', name: 'Teen', helper: true, x: 10, z: -20, yaw: 0, pocket: 0, down: 0, target: null };
  crew.helpers = [h];
  const e = crew.addBall({ x: 10.3, y: SIM.BALL_R, z: -20, vx: 0, vy: 0, vz: 0, kind: 'egg', until: crew.now() + 500_000 }); e.rest = true;
  const r = crew.addBall({ x: 16, y: SIM.BALL_R, z: -20, vx: 0, vy: 0, vz: 0, kind: 'range' }); r.rest = true;
  for (let i = 0; i < 60; i++) crew.stepHelpers(0.05);
  assert.ok(crew.balls.has(e.id), 'the teenager walked past the egg');
  assert.ok(!crew.balls.has(r.id) || h.target === r.id, 'to the range ball');
});

test('the egg flickers in its last seconds, faster as it goes', () => {
  assert.deepEqual(eggLook(30), { on: true, shake: 0 });
  assert.equal(eggLook(0).on, false); assert.equal(eggLook(-1).on, false);
  const blinks = (from, to) => { let n = 0, was = true; for (let t = from; t > to; t -= 0.01) { const on = eggLook(t).on; if (on && !was) n++; was = on; } return n; };
  const early = blinks(EGG.FLICKER, EGG.FLICKER - 3), late = blinks(3, 0.01);
  assert.ok(early >= 4, `early ${early}`); assert.ok(late > early, `blinks speed up (${early} -> ${late})`);
  assert.ok(eggLook(1).shake > eggLook(9).shake);
});

test('the lines: side feed only, 8 words or fewer, and the warning says dragon', () => {
  for (const l of [DRAGON_LINE, EGG_LINES.drop, EGG_LINES.mine, EGG_LINES.theirs('Ann')]) assert.ok(wordCount(l) <= 8, l);
  assert.match(DRAGON_LINE, /dragon/i);
  assert.match(EGG_LINES.mine, new RegExp(String(KIND_W.egg)));
});

// End to end: the real server (RR_DEV). The forced pass warns, flies and drops the same eggs on every Rat's stream.
const PORT = 19000 + Math.floor(Math.random() * 900);
const base = `http://127.0.0.1:${PORT}`;
let proc;
before(async () => {
  const env = { ...process.env, PORT: String(PORT), RR_DEV: '1', SHIFT_SECS: '200' };
  delete env.STORAGE_BUCKET;
  proc = spawn(process.execPath, [fileURLToPath(new URL('../server/server.mjs', import.meta.url))], { env, stdio: 'pipe' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${base}/healthz`)).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('server did not start');
});
after(() => proc?.kill());
const post = async (path, body) => {
  const res = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
};
// Collect the stream's events until `done(list)` says stop.
function collect(path, done, ms = 25000) {
  return new Promise((resolve, reject) => {
    const got = [];
    const req = http.get(base + path, res => {
      let buf = '';
      res.on('data', d => {
        buf += d;
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const data = buf.slice(0, i).split('\n').filter(l => l.startsWith('data: ')).map(l => l.slice(6)).join('\n'); buf = buf.slice(i + 2);
          if (!data) continue;
          const m = JSON.parse(data);
          if (m.k === 'tick') for (const e of m.ev) if (e.t === 'dragonwarn' || e.t === 'dragon' || (e.t === 'spawn' && e.kind === 'egg')) got.push(e);
          if (done(got)) { req.destroy(); resolve(got); return; }
        }
      });
    });
    req.on('error', e => { if (e.code !== 'ECONNRESET') reject(e); });
    setTimeout(() => { req.destroy(); reject(new Error(`stream timed out with ${JSON.stringify(got)}`)); }, ms);
  });
}

test('the server: every Rat hears the same warning, then sees the same pass drop the same eggs', async () => {
  const a = await post('/api/crew', { name: 'Ann' });
  const code = a.body.code;
  const b = await post(`/api/crew/${code}/join`, { name: 'Bo' });
  const done = got => got.filter(e => e.t === 'spawn').length >= eggCount(2);
  const seenA = collect(`/api/crew/${code}/stream?p=${a.body.p}&k=${a.body.k}`, done);
  const seenB = collect(`/api/crew/${code}/stream?p=${b.body.p}&k=${b.body.k}`, done);
  await new Promise(r => setTimeout(r, 300));
  await post(`/api/crew/${code}/input`, { p: a.body.p, k: a.body.k, a: [{ t: 'start' }] });
  await new Promise(r => setTimeout(r, 300));
  assert.equal((await post('/api/dev/dragon', { code, dir: 1 })).status, 200);
  const [ea, eb] = await Promise.all([seenA, seenB]);
  assert.deepEqual(ea, eb, 'identical on both streams');
  assert.deepEqual(ea.slice(0, 2).map(e => e.t), ['dragonwarn', 'dragon'], 'the warning first');
  assert.equal(ea.filter(e => e.t === 'spawn').length, eggCount(2));
});
