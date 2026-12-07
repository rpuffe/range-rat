// fb4 dragon: the daily dragon fly-by (web/js/dragonrules.js, server/crew.mjs stepDragon, POST /api/dev/dragon).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { DRAGON, dragonPlan, dragonBlock, dragonStep, dragonPose, hiccupsIn, DRAGON_LINE } from '../web/js/dragonrules.js';
import { Crew } from '../server/crew.mjs';
import { wordCount } from '../web/js/say.js';

const clear = { phase: 'shift', paused: false, ending: false, boss: false, storyAgo: Infinity, online: 2, shiftSecs: 300 };

test('the plan: a moment in [FROM, TILL x shift] that leaves the pass and its room before the bell, seeded per crew and day', () => {
  const ats = new Set();
  for (const secs of [30, 90, 150, 300, 600]) for (let day = 1; day <= 40; day++) for (const key of [1, 7, 123456, -99]) {
    const p = dragonPlan(key, day, secs);
    assert.ok(p.at >= DRAGON.FROM, `${secs}/${day}: ${p.at}`);
    if (secs > 100) assert.ok(p.at <= secs * DRAGON.TILL && p.at <= secs - DRAGON.PASS - DRAGON.ROOM, `${secs}/${day}: ${p.at}`);
    assert.ok(p.dir === 1 || p.dir === -1);
    assert.deepEqual(dragonPlan(key, day, secs), p, 'the same crew and day plan the same moment');
    if (secs === 300) ats.add(Math.round(p.at));
  }
  assert.ok(ats.size > 40, 'the moment moves around from day to day');
});

test('blocked: off shift, under a reveal or the Last Bucket, the end, a boss fight, a fresh story card, nobody online, the first seconds', () => {
  assert.equal(dragonBlock({ ...clear, shiftT: 60 }), null);
  assert.equal(dragonBlock({ ...clear, shiftT: 60, phase: 'report' }), 'phase');
  assert.equal(dragonBlock({ ...clear, shiftT: 60, phase: 'lobby' }), 'phase');
  assert.equal(dragonBlock({ ...clear, shiftT: 60, paused: true }), 'paused');
  assert.equal(dragonBlock({ ...clear, shiftT: 60, ending: true }), 'ending');
  assert.equal(dragonBlock({ ...clear, shiftT: 60, boss: true }), 'boss');
  assert.equal(dragonBlock({ ...clear, shiftT: 60, storyAgo: 3 }), 'story');
  assert.equal(dragonBlock({ ...clear, shiftT: 60, online: 0 }), 'nobody');
  assert.equal(dragonBlock({ ...clear, shiftT: DRAGON.FROM - 1 }), 'early');
});

test('the step: waits out a block, flies once, then never again that day; gives up near the bell', () => {
  const plan = { at: 40, dir: 1, done: false };
  assert.equal(dragonStep(plan, { ...clear, shiftT: 39 }), null);
  assert.equal(dragonStep(plan, { ...clear, shiftT: 41, boss: true }), null, 'a boss fight: wait');
  assert.equal(dragonStep(plan, { ...clear, shiftT: 50, storyAgo: 2 }), null, 'a story card: wait');
  assert.equal(dragonStep(plan, { ...clear, shiftT: 70 }), 'fly');
  for (let t = 70; t < 280; t += 5) assert.equal(dragonStep(plan, { ...clear, shiftT: t }), null);
  const late = { at: 200, dir: 1, done: false };
  assert.equal(dragonStep(late, { ...clear, shiftT: 250, boss: true }), null);
  assert.equal(dragonStep(late, { ...clear, shiftT: 300 - DRAGON.PASS - DRAGON.ROOM + 0.1, boss: true }), 'skip');
  assert.equal(dragonStep(late, { ...clear, shiftT: 290 }), null, 'skipped: not later either');
  assert.equal(dragonStep(null, { ...clear, shiftT: 99 }), null);
});

// A crew on a fake clock (as crew.test.mjs), with two Rats online.
function crewOnShift(secs = 120) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('DRGN', null, { shiftSecs: secs, seed: 7, now: () => clock.t });
  const ps = [crew.join('Ann'), crew.join('Bo')];
  ps.forEach(p => crew.connect(p));
  crew.startShift();
  const dragons = [];
  const run = s => { for (let i = 0; i < s * 20; i++) { clock.t += 50; crew.tick(0.05); for (const e of crew.flush().ev) if (e.t === 'dragon') dragons.push({ e, at: crew.shiftT }); } };
  return { crew, clock, run, dragons, ps };
}

test('a real crew: exactly one fly-by a shift, never in its first seconds, over the Rats; a new one tomorrow', () => {
  const { crew, run, dragons, ps } = crewOnShift(120);
  crew.storyAt = null;   // day 1's morning cards: let the plan's own moment show (the gap is tested above)
  run(125);
  assert.equal(crew.phase, 'report');
  assert.equal(dragons.length, 1, JSON.stringify(dragons));
  const { e, at } = dragons[0];
  assert.ok(at >= DRAGON.FROM && at <= 120 - DRAGON.PASS - DRAGON.ROOM + 0.1, `at ${at}`);
  const mx = (ps[0].x + ps[1].x) / 2;
  assert.ok(Math.abs(e.x - mx) < 3, 'over the middle of the crew');
  assert.ok(e.dir === 1 || e.dir === -1);
  assert.equal(e.secs, DRAGON.PASS);
  crew.startShift();
  crew.storyAt = null;
  run(125);
  assert.equal(dragons.length, 2, 'day 2 has its own');
});

test('a real crew: a story card or a boss fight holds it; it comes after', () => {
  const { crew, run, dragons } = crewOnShift(300);
  crew.dragon = { at: 30, dir: 1, done: false };
  crew.mower = { kind: 'boss', phase: 'hunt' };
  const stepMowe = crew.stepMowe; crew.stepMowe = () => {};   // hold the fight up by hand
  run(40);
  assert.equal(dragons.length, 0, 'not in a boss fight');
  crew.mower = null; crew.stepMowe = stepMowe;
  crew.storyAt = crew.now();
  run(DRAGON.STORY_GAP - 2);
  assert.equal(dragons.length, 0, 'not under a fresh story card');
  run(4 + DRAGON.WARN);   // fb4 eggs: the pass now comes DRAGON.WARN s after its warning growl
  assert.equal(dragons.length, 1);
});

test('the path: high over the field, in front of the crew, about 8 s, a loop, two hiccups', () => {
  const ev = { x: 0, z: 0, dir: 1 };
  let minDown = Infinity, maxUp = -Infinity;
  for (let t = 0; t <= DRAGON.PASS; t += 0.05) {
    const p = dragonPose(ev, t);
    assert.ok(p.live);
    assert.ok(p.y >= DRAGON.ALT - 1, `y ${p.y}`);
    assert.ok(-p.z >= DRAGON.NEAR - 0.01, 'always downrange of the crew, never straight overhead');
    minDown = Math.min(minDown, -p.z); maxUp = Math.max(maxUp, p.y);
    for (const k of ['x', 'y', 'z', 'heading', 'pitch', 'roll']) assert.ok(Number.isFinite(p[k]), k);
  }
  assert.ok(minDown < DRAGON.NEAR + 1, 'it swings in close');
  assert.ok(maxUp > DRAGON.ALT + DRAGON.LOOP_R, 'the loop climbs');
  assert.ok(DRAGON.PASS >= 6 && DRAGON.PASS <= 10);
  assert.equal(dragonPose(ev, -1).live, false);
  assert.equal(dragonPose(ev, DRAGON.PASS + 1).live, false);
  assert.ok(dragonPose(ev, 0).x < 0 && dragonPose(ev, DRAGON.PASS).x > 0, 'dir 1 crosses left to right');
  assert.ok(dragonPose({ ...ev, dir: -1 }, 0).x > 0, 'dir -1 the other way');
  const h = dragonPose(ev, DRAGON.PASS / 2).heading;
  assert.ok(Math.abs(Math.abs(h) - Math.PI / 2) < 0.2, 'mid-pass its nose points along the crossing');
  let n = 0;
  for (let t = 0; t < DRAGON.PASS; t += 0.1) n += hiccupsIn(t, t + 0.1);
  assert.equal(n, DRAGON.HIC.length);
});

test('the side line is 8 words or fewer', () => {
  assert.ok(wordCount(DRAGON_LINE) <= 8, DRAGON_LINE);
});

// End to end: the real server (RR_DEV) streams the one forced fly-by to every Rat on the crew.
const PORT = 19000 + Math.floor(Math.random() * 900);
const base = `http://127.0.0.1:${PORT}`;
let proc;
before(async () => {
  const env = { ...process.env, PORT: String(PORT), RR_DEV: '1', SHIFT_SECS: '120' };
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
function waitFor(path, until, ms = 8000) {
  return new Promise((resolve, reject) => {
    const req = http.get(base + path, res => {
      let buf = '';
      res.on('data', d => {
        buf += d;
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const data = buf.slice(0, i).split('\n').filter(l => l.startsWith('data: ')).map(l => l.slice(6)).join('\n'); buf = buf.slice(i + 2);
          if (!data) continue;
          const hit = until(JSON.parse(data));
          if (hit) { req.destroy(); resolve(hit); return; }
        }
      });
    });
    req.on('error', e => { if (e.code !== 'ECONNRESET') reject(e); });
    setTimeout(() => { req.destroy(); reject(new Error('stream timed out')); }, ms);
  });
}

test('the server: a forced fly-by reaches every Rat on the crew, the same one', async () => {
  const a = await post('/api/crew', { name: 'Ann' });
  const code = a.body.code;
  const b = await post(`/api/crew/${code}/join`, { name: 'Bo' });
  assert.equal((await post('/api/dev/dragon', { code })).status, 409, 'not before the shift');
  const dragonOf = m => m.k === 'tick' && m.ev.find(e => e.t === 'dragon');
  const seenA = waitFor(`/api/crew/${code}/stream?p=${a.body.p}&k=${a.body.k}`, dragonOf);
  const seenB = waitFor(`/api/crew/${code}/stream?p=${b.body.p}&k=${b.body.k}`, dragonOf);
  await new Promise(r => setTimeout(r, 300));
  await post(`/api/crew/${code}/input`, { p: a.body.p, k: a.body.k, a: [{ t: 'start' }] });
  await new Promise(r => setTimeout(r, 300));
  const r = await post('/api/dev/dragon', { code, dir: -1 });
  assert.equal(r.status, 200);
  const [ea, eb] = await Promise.all([seenA, seenB]);
  assert.deepEqual(ea, eb);
  assert.equal(ea.dir, -1);
});
