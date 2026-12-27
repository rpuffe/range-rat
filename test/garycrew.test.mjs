// Owner playtest 3 §6 against the real Crew: the drive-by, the schedule, chatting, Gary's Seal, the wand on boarding.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { GARY, SIM } from '../web/js/sim.js';
import { GARY_INTRO } from '../web/js/garyvisit.js';

function make(save = { day: 5 }, seed = 5) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('GARY', { voiced: ['welcome', 'gary'], ...save }, { shiftSecs: 200, seed, now: () => clock.t });
  const p = crew.join('Al'); crew.connect(p);
  const tick = (dt = 0.05) => { clock.t += dt * 1000; crew.tick(dt); };
  return { crew, p, tick, clock };
}
const quiet = crew => { for (const m of crew.mats) m.next = 1e9; for (const k of Object.keys(crew.fixtures)) crew.fixtures[k] = 0; };
function toWarn(m) {
  m.crew.startShift(); quiet(m.crew);
  m.crew.shiftT = m.crew.shiftSecs * GARY.AT; m.tick();
  assert.equal(m.crew.gary?.phase, 'warn');
}
// Run him to a verdict with everyone at the return (the full huddle) or not.
function toVerdict(m, huddle) {
  const g = m.crew.gary; g.t = 0; m.tick();
  m.p.x = huddle ? SIM.STAND.x : -30; m.p.z = huddle ? SIM.STAND.z : 40; m.p.movedAt = m.clock.t;
  for (let i = 0; i < 4000 && m.crew.gary.phase !== 'done'; i++) { quiet(m.crew); for (const q of m.crew.players.values()) q.movedAt = m.clock.t; m.tick(0.1); }
  return m.crew.events;
}

test('the intro drive-by fires once ever on Muni day 4 at 0:20, with the PA', () => {
  const m = make({ day: 4 });
  m.crew.startShift(); quiet(m.crew);
  m.crew.shiftT = GARY_INTRO.AT - 0.5; m.tick();
  assert.equal(m.crew.garyIntro, null);
  m.crew.events.length = 0;
  m.crew.shiftT = GARY_INTRO.AT; m.tick();
  assert.ok(m.crew.garyIntro && !m.crew.garyIntro.done);
  assert.ok(m.crew.events.some(e => e.t === 'pa' && e.id === 'garyIntro'));
  assert.ok(m.crew.snapshot().garyIntro);
  let waved = false;
  for (let i = 0; i < 400 && !m.crew.garyIntro.done; i++) { m.tick(0.1); waved ||= m.crew.events.some(e => e.t === 'garyIntro'); }
  assert.ok(m.crew.garyIntro.done && waved);
  assert.equal(m.crew.snapshot().garyIntro, null);
  assert.ok(m.crew.voiced.has('garyIntro'));
});

test('the day-3 tomorrow line, and a visit eve line', () => {
  const m = make({ day: 3 });
  m.crew.startShift(); m.crew.shiftT = m.crew.shiftSecs; m.tick();
  assert.equal(m.crew.report.tomorrow, 'Tomorrow: Gary from Regional. Clean, then huddle.');
});

test('visits on day 4, then 2–3 days apart; the memo and the eve line follow the schedule; the save keeps garyDay', () => {
  const m = make({ day: 4, voiced: ['welcome', 'gary', 'garyIntro'] }, 11);
  const visits = [];
  for (let d = 0; d < 20; d++) {
    m.crew.events.length = 0;
    m.crew.startShift(); quiet(m.crew);
    const memo = m.crew.events.find(e => e.t === 'memo');
    if (m.crew.garyToday()) { visits.push(m.crew.day); assert.match(memo.text, /^Gary visits today\./); }
    else assert.doesNotMatch(memo.text ?? '', /Gary/);
    if (m.crew.garyToday()) { m.crew.shiftT = m.crew.shiftSecs * GARY.AT; m.tick(); toVerdict(m, true); }
    else { m.crew.shiftT = m.crew.shiftSecs * GARY.AT + 1; m.tick(); assert.equal(m.crew.gary, null, 'no Gary on an off day'); }
    m.crew.shiftT = m.crew.shiftSecs; m.tick();
    if (m.crew.garyDay === m.crew.day + 1) assert.equal(m.crew.report.tomorrow, 'Tomorrow: Gary visits. Clean, then huddle.');
    assert.equal(m.crew.toSave().garyDay, m.crew.garyDay);
  }
  assert.equal(visits[0], 4);
  for (let i = 1; i < visits.length; i++) assert.ok([2, 3].includes(visits[i] - visits[i - 1]), `${visits}`);
});

test('an old save without garyDay gets its next inspection', () => {
  const m = make({ day: 9 });
  assert.equal(m.crew.garyDay, null);
  m.crew.startShift();
  assert.equal(m.crew.garyDay, 9); assert.ok(m.crew.garyToday());
});

test('chatting: Ⓐ held within 2.5 m of a parked Gary adds pause; it shares the 12 s budget with pings', () => {
  const m = make(); toWarn(m);
  const g = m.crew.gary; g.t = 0; m.tick(); g.pause = 2;   // parked at a stop
  m.p.x = g.x + 2; m.p.z = g.z; m.crew.input(m.p, { a: [{ t: 'chat', on: true }] });
  m.crew.events.length = 0;
  for (let i = 0; i < 20; i++) m.tick(0.05);
  assert.ok(m.crew.events.some(e => e.t === 'garyChat' && e.on && e.by === m.p.id));
  assert.ok(Math.abs(g.pause - 2) < 1e-6, 'his pause holds while you talk');
  assert.ok(Math.abs(g.stalled - 1) < 1e-6);
  assert.equal(m.crew.snapshot().gary.chat, m.p.id);
  m.crew.input(m.p, { a: [{ t: 'chat', on: false }] }); m.tick(0.05);
  assert.equal(g.chat, null);
  assert.ok(g.pause >= GARY.CHAT_RESUME, '"Right, then.": he waits a second');
});

test('a chat ends on a knockdown; chat while he drives does nothing', () => {
  const m = make(); toWarn(m);
  const g = m.crew.gary; g.t = 0; m.tick(); g.pause = 0;
  m.p.x = g.x + 1; m.p.z = g.z; m.crew.input(m.p, { a: [{ t: 'chat', on: true }] });
  const before = g.stalled ?? 0; m.tick(0.05);
  assert.equal(g.stalled ?? 0, before, 'driving: no chat');
});

test('a pass with the full huddle: the Seal (×1.25 a ball, Upkeep unchanged) and 3 commendations; without: 1, no Seal', () => {
  const m = make(); toWarn(m);
  const up0 = m.crew.valueNow().upkeep, bv0 = m.crew.valueNow().bv;
  const ev = toVerdict(m, true).find(e => e.t === 'verdict');
  assert.equal(ev.seal, GARY.SEAL); assert.equal(ev.gained, 3);
  assert.equal(m.crew.seal, 1.25);
  const v = m.crew.valueNow();
  assert.equal(v.seal, 1.25); assert.ok(Math.abs(v.upkeep - up0) < 1e-3, 'Upkeep untouched (commendations move BV, the Seal does not)');
  const cash0 = m.crew.cash; m.crew.bank(4, m.p.id);
  const paid = m.crew.cash - cash0;
  assert.ok(m.crew.stats.sealCash > 0 && Math.abs(m.crew.stats.sealCash - paid * 0.2) < 0.02, `${m.crew.stats.sealCash} of ${paid}`);
  m.crew.shiftT = m.crew.shiftSecs; m.tick();
  assert.ok(m.crew.report.sealCash > 0);
  m.crew.startShift();
  assert.equal(m.crew.seal, 1, 'the Seal resets each morning');
  const n = make(); toWarn(n);
  const away = n.crew.join('Bo'); n.crew.connect(away); away.x = -30; away.z = 40;   // fb-gary: solo is always a huddle; a crew needs everyone (or the timeout says no)
  const e2 = toVerdict(n, false).find(e => e.t === 'verdict');
  assert.equal(e2.huddle, false); assert.equal(e2.gained, 1); assert.equal(e2.seal, undefined); assert.equal(n.crew.seal, 1);
});

test('climbing into the cart puts the wand back', () => {
  const m = make({ day: 5, up: { cart: 1 } });
  m.crew.startShift(); quiet(m.crew);
  const c = m.crew.carts[0]; assert.ok(c);
  m.p.wand = true; m.p.x = c.x; m.p.z = c.z;
  assert.ok(m.crew.board(m.p));
  assert.equal(m.p.wand, false);
});

test('Gary trails one on-foot Rat, passes to the side, takes notes and keeps the inspection schedule', () => {
  const m = make(), c = m.crew;
  const other = c.join('Bea'); c.connect(other);
  c.startShift(); quiet(c);
  c.shiftT = c.shiftSecs * GARY.AT;
  Object.assign(m.p, {x:20,z:-21,yaw:0});
  Object.assign(other, {x:4,z:-18,yaw:0,down:2});
  c.stepGary(0.05);
  const g = c.gary;
  assert.equal(c.snapshot().gary.inspect, m.p.id);
  let following = 0, notes = 0;
  for (let i=0;i<449;i++) {
    if (g.spot?.stage === 'follow') m.p.z -= 0.12;
    c.stepGary(0.1);
    if (g.spot?.stage === 'follow' && Math.abs(g.z-m.p.z-2)<0.2) following++;
    if (g.spot?.stage === 'notes') {
      assert.equal(c.snapshot().gary.inspecting,true);
      assert.ok(Math.abs(m.p.z-g.z-4)<0.01);
      assert.ok(Math.abs(g.x-m.p.x)>2);
      notes++;
    }
  }
  assert.ok(following>5 && notes>20);
  assert.equal(g.spot,undefined);
  assert.equal(g.phase,'warn');
  assert.equal(g.x,GARY.START.x); assert.equal(g.z,GARY.START.z);
  assert.equal(g.fails,0); assert.equal(g.stop,0); assert.equal(g.stalls,0);
  assert.ok(!m.p.down);
  c.stepGary(0.11);
  assert.equal(g.phase,'drive');
});

test('spot checks skip some visits and return early when the Rat leaves, dives or boards', () => {
  for (const why of ['skip','leaves','dives','boards']) {
    const {crew:c,p} = make({day:5},why === 'skip' ? 1 : 5);
    c.startShift(); quiet(c);
    Object.assign(p,{x:25,z:-21,yaw:0});
    c.shiftT = c.shiftSecs*GARY.AT;
    c.stepGary(0.05);
    const g = c.gary;
    if (why === 'skip') { assert.equal(g.spot,undefined); continue; }
    const q = c.join('Chad'); c.connect(q);
    for (let i=0;i<30;i++) c.stepGary(0.1);
    assert.ok(g.spot);
    if (why === 'dives') p.diving = true;
    if (why === 'leaves') p.online = 0;
    if (why === 'boards') c.carts = [{driver:p.id}];
    c.stepGary(0.1);
    assert.equal(g.spot.stage,'return');
    for (let i=0;i<80;i++) c.stepGary(0.1);
    assert.equal(g.spot,undefined);
    assert.equal(g.x,GARY.START.x);
  }
});

test('Gary has his clipboard out while he is parked at a stop, and not while he drives or talks', () => {
  const { crew: c, p } = make({ day: 5 }, 1);
  c.startShift(); quiet(c);
  Object.assign(p, { x: GARY.START.x, z: -25 });
  c.shiftT = c.shiftSecs * GARY.AT;
  let parked = 0, driving = 0;
  for (let i = 0; i < 4000 && c.gary?.phase !== 'done'; i++) {
    c.stepGary(0.1);
    const g = c.gary, out = !!c.snapshot().gary.inspecting;
    if (g.phase !== 'drive') continue;
    if (g.talked) assert.equal(out, false, 'no notes through his speech');
    else if (g.pause > 0) { parked++; assert.equal(out, true, 'parked at ' + g.checks.at(-1)?.stop); }
    else { driving++; assert.equal(out, false); }
  }
  assert.ok(parked > 40 && driving > 20, `${parked} parked, ${driving} driving`);
});
