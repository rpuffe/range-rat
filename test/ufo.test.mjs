// The Visitors: the rules (web/js/uforules.js) and the server module (server/venues/ufo.mjs). When it comes, who it
// takes, that it keeps clear of the other big events, that the bell ends it cleanly, and that older saves load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Crew } from '../server/crew.mjs';
import { MODULES, checkModule } from '../server/venues/index.mjs';
import ufoMod from '../server/venues/ufo.mjs';
import { MAP } from '../web/js/map.js';
import { garyNext } from '../web/js/garyvisit.js';
import { TOURNEY } from '../web/js/tourney.js';
import { clampToField } from '../web/js/sim.js';
import { UFO, HOLDS, LINES, unit, dayBlock, visitDue, planAt, momentBlock, planStep, takeable, pickOne, newVisit, stepVisit, newClaim, stepClaim, canFile, canWitness, flightBusy,
  nearTable, mileagePay, ratePerM, witnessFee, claimNo, saucerPose, riderY, beamOn, reportRow } from '../web/js/uforules.js';

const words = s => s.trim().split(/\s+/).length;
const FREE = { gary: false, boss: false, promo: false, reveal: false, event: false, finale: false, shiftSecs: 420 };
const rat = (id, o = {}) => ({ id, x: 0, z: -20, online: true, helper: false, down: 0, driving: false, diving: false, aloft: false, inside: false, one: false, ...o });

// ---------------------------------------------------------------- when

test('never on the first two days, and never on another big event\'s day', () => {
  assert.equal(dayBlock({ ...FREE, day: 1 }), 'new');
  assert.equal(dayBlock({ ...FREE, day: 2 }), 'new');
  assert.equal(dayBlock({ ...FREE, day: 3 }), null);
  for (const k of ['gary', 'boss', 'promo', 'reveal', 'event', 'finale']) {
    assert.equal(dayBlock({ ...FREE, day: 9, [k]: true }), k);
    for (let key = 0; key < 200; key++) assert.equal(visitDue(key, 9, 0, { ...FREE, [k]: true }), false, k);
  }
  assert.equal(dayBlock({ ...FREE, day: 9, shiftSecs: 90 }), 'short', 'a short dev shift has no room for one');
  for (let key = 0; key < 200; key++) for (const d of [1, 2]) assert.equal(visitDue(key, d, 0, FREE), false);
});

test('it comes every few days: about one shift in four, never two close together, never a long drought', () => {
  let visits = 0, days = 0;
  for (let key = 1; key <= 60; key++) {
    let last = 0;
    for (let day = 1; day <= 60; day++) {
      days++;
      if (!visitDue(key * 7919, day, last, FREE)) continue;
      if (last) { assert.ok(day - last >= UFO.GAP, 'the gap holds'); assert.ok(day - last <= UFO.FORCE_GAP, 'no drought'); }
      last = day; visits++;
    }
    assert.ok(last > 0, 'every crew meets it');
  }
  const every = days / visits;
  assert.ok(every > 3 && every < 5, `one shift in ${every.toFixed(2)}`);
});

test('a blocked day does not use the visit up: it is still due the next free day', () => {
  // Past the drought line every free day has it, however many blocked days came first.
  assert.equal(visitDue(5, 20, 10, { ...FREE, gary: true }), false);
  assert.equal(visitDue(5, 21, 10, FREE), true);
});

test('the draw is its own: the same crew and day always agree, and the crew\'s rng is never touched', () => {
  assert.equal(unit(1234, 7), unit(1234, 7));
  assert.notEqual(unit(1234, 7), unit(1234, 8));
  assert.notEqual(unit(1234, 7, 0), unit(1234, 7, 1));
  for (const f of ['../server/venues/ufo.mjs', '../web/js/uforules.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
    assert.ok(!/\brng\b/.test(src) && !/Math\.random/.test(src), `${f} draws from nothing shared`);
  }
});

test('the moment is in the middle of the shift, leaves room before the bell, and waits out other events', () => {
  for (let key = 0; key < 300; key++) { const at = planAt(key, 5, 420); assert.ok(at >= 420 * UFO.AT[0] - 1e-9 && at <= 420 * UFO.AT[1] + 1e-9 && at <= 420 - UFO.ROOM); }
  const s = { phase: 'shift', paused: false, ending: false, boss: false, gary: false, dragon: false, storyAgo: Infinity, shiftT: 200, shiftSecs: 420, online: 2 };
  assert.equal(momentBlock(s), null);
  for (const [k, v] of [['phase', 'report'], ['paused', true], ['ending', true], ['boss', true], ['gary', true], ['dragon', true], ['storyAgo', 3], ['online', 0]]) assert.ok(momentBlock({ ...s, [k]: v }), k);
  const plan = { at: 150, done: false };
  assert.equal(planStep(plan, { ...s, shiftT: 100 }), null, 'not yet');
  assert.equal(planStep(plan, { ...s, gary: true }), null, 'Gary is on site: it waits');
  assert.equal(plan.done, false);
  assert.equal(planStep(plan, s), 'go');
  assert.equal(planStep(plan, s), null, 'once a day');
  const late = { at: 150, done: false };
  assert.equal(planStep(late, { ...s, shiftT: 420 - UFO.ROOM + 1 }), 'skip', 'too close to the bell: not today');
});

// ---------------------------------------------------------------- who

test('it only takes a Rat who is online, on foot, up, dry, outdoors and not holding Ball No. 1', () => {
  assert.ok(takeable(rat('a')));
  for (const o of [{ online: false }, { helper: true }, { down: 2 }, { driving: true }, { diving: true }, { aloft: true }, { inside: true }, { one: true }]) assert.ok(!takeable(rat('a', o)), JSON.stringify(o));
  assert.equal(pickOne([rat('a', { driving: true }), rat('b', { diving: true })], 1, 5), null, 'nobody suitable');
  assert.equal(pickOne([rat('a', { driving: true }), rat('b')], 1, 5), 'b');
  assert.equal(pickOne([rat('solo')], 99, 4), 'solo', 'a solo Rat can be taken');
  const crowd = [rat('d'), rat('a'), rat('c'), rat('b')], seen = new Set();
  for (let day = 3; day < 80; day++) { const id = pickOne(crowd, 42, day); assert.equal(id, pickOne([...crowd].reverse(), 42, day), 'the order they joined in does not matter'); seen.add(id); }
  assert.equal(seen.size, 4, 'everyone gets a turn over time');
});

// ---------------------------------------------------------------- the visit

function runVisit(v, w, secs, dt = 0.05) { const all = []; for (let i = 0; i < secs / dt; i++) all.push(...stepVisit(v, dt, w)); return all; }

test('a visit runs warning, pick, beam, carry, set-down, claim', () => {
  const v = newVisit(12), w = { cands: [rat('a', { x: 5, z: -30 })], key: 1, day: 5 };
  assert.equal(v.ph, 'arrive');
  let ev = runVisit(v, w, UFO.ARRIVE + 0.2);
  assert.equal(v.ph, 'seek'); assert.deepEqual(ev, ['pick']); assert.equal(v.id, 'a');
  w.cands[0].x = 9;   // they run; it follows and lifts them from where they are
  ev = runVisit(v, w, UFO.SEEK + 0.2);
  assert.equal(v.ph, 'beam'); assert.equal(v.ox, 9); assert.equal(v.oz, -30);
  ev = runVisit(v, w, UFO.BEAM + 0.1);
  assert.deepEqual(ev, ['lift']); assert.equal(v.ph, 'carry');
  runVisit(v, w, UFO.CARRY + 0.1);
  assert.equal(v.ph, 'lower');
  ev = runVisit(v, w, UFO.LOWER + 0.1);
  assert.deepEqual(ev, ['land']); assert.equal(v.ph, 'claim');
  assert.equal(v.claim.by, 'a'); assert.equal(v.claim.filed, false);
  assert.deepEqual(runVisit(v, w, 60), [], 'the claim waits for as long as the shift does');
});

test('a pick who boards a cart or is knocked down is let go, and with nobody suitable it leaves', () => {
  const v = newVisit(0), a = rat('a'), w = { cands: [a], key: 1, day: 5 };
  runVisit(v, w, UFO.ARRIVE + UFO.SEEK + 0.4);
  assert.equal(v.ph, 'beam');
  a.down = 3;
  assert.deepEqual(stepVisit(v, 0.05, w), ['lost']);
  assert.equal(v.ph, 'seek'); assert.equal(v.id, null);
  const ev = runVisit(v, w, UFO.SEARCH + 1);
  assert.ok(ev.includes('gone')); assert.equal(v.ph, 'gone');
  assert.deepEqual(runVisit(v, w, UFO.LEAVE + 0.2), ['over']);
});

test('the pose: it comes down to the hover, rides over the pick, and sets them on the ground', () => {
  const o = {};
  saucerPose({ ph: 'arrive', t: 0, ox: 3, oz: UFO.HOVER_Z }, null, null, o);
  assert.ok(o.y > 60 && o.z < -150, 'it starts high and far');
  saucerPose({ ph: 'arrive', t: UFO.ARRIVE, ox: 3, oz: UFO.HOVER_Z }, null, null, o);
  assert.deepEqual([o.x, o.y, o.z], [3, UFO.ALT, UFO.HOVER_Z]);
  saucerPose({ ph: 'seek', t: 1, ox: 3, oz: -26 }, 7, -40, o);
  assert.deepEqual([o.x, o.z], [7, -40]);
  saucerPose({ ph: 'carry', t: UFO.CARRY, ox: 3, oz: -26 }, null, null, o);
  assert.ok(Math.abs(o.x - UFO.DROP.x) < 1e-9 && Math.abs(o.z - UFO.DROP.z) < 1e-9);
  saucerPose({ ph: 'claim', t: UFO.LEAVE + 1 }, null, null, o);
  assert.equal(o.on, false, 'gone once it has left');
  assert.equal(riderY({ ph: 'beam', t: 0 }), 0);
  assert.ok(Math.abs(riderY({ ph: 'beam', t: UFO.BEAM }) - riderY({ ph: 'carry', t: 0 })) < 1e-9, 'no jump from the beam to the carry');
  assert.ok(Math.abs(riderY({ ph: 'carry', t: UFO.CARRY }) - riderY({ ph: 'lower', t: 0 })) < 1e-9);
  assert.equal(riderY({ ph: 'lower', t: UFO.LOWER }), 0, 'feet on the ground');
  assert.equal(riderY({ ph: 'claim', t: 1 }), 0);
  assert.ok(beamOn({ ph: 'carry' }) && !beamOn({ ph: 'seek' }) && !beamOn({ ph: 'claim' }));
});

test('the drop and the table are on the field, clear of every obstacle, and a walk from the bays', () => {
  for (const s of [UFO.DROP, UFO.TABLE]) {
    const p = { x: s.x, z: s.z };
    clampToField(p, { venue: 0, vday: 1 });
    assert.deepEqual(p, { x: s.x, z: s.z }, 'the field does not push it');
    for (const r of MAP.ROCKS) assert.ok(Math.hypot(s.x - r.x, s.z - r.z) > r.r + 3);
    for (const b of MAP.BOXES) assert.ok(Math.hypot(s.x - b.x, s.z - b.z) > 6);
  }
  assert.ok(UFO.DROP.z < -160, 'the back of the range');
  assert.ok(nearTable({ x: UFO.DROP.x, z: UFO.DROP.z - 4 }) && !nearTable(UFO.DROP), 'the table is a few steps from the drop');
  assert.ok(UFO.HOME_Z - UFO.DROP.z < UFO.CAP, 'the straight walk home is inside the cap');
});

// ---------------------------------------------------------------- the claim

test('mileage counts walking only, stops at the cap, and pays by the metre', () => {
  const c = newClaim('a', 417);
  assert.equal(stepClaim(c, { x: 0, z: -170, onFoot: true }, 0.1), null, 'nothing before it is filed');
  c.filed = true; c.x = 0; c.z = -170;
  stepClaim(c, { x: 0, z: -169.5, onFoot: true }, 0.1);
  assert.ok(Math.abs(c.m - 0.5) < 1e-9);
  assert.equal(stepClaim(c, { x: 0, z: -150, onFoot: false, driving: true }, 0.1), 'drove');
  assert.ok(Math.abs(c.m - 0.5) < 1e-9, 'a cart ride is not mileage');
  assert.equal(stepClaim(c, { x: 0, z: -140, onFoot: false, driving: true }, 0.1), null, 'said once');
  stepClaim(c, { x: 0, z: -20, onFoot: true }, 0.1);
  assert.ok(c.m <= 0.5 + UFO.STEP + 1e-9, 'a jump is not a walk');
  let capped = 0;
  for (let i = 0; i < 4000; i++) if (stepClaim(c, { x: (i % 2) * 0.4, z: -100, onFoot: true }, 0.05) === 'cap') capped++;
  { const k = newClaim('k', 1); k.filed = true; k.x = 0; k.z = -100; for (let i = 1; i <= 40; i++) { stepClaim(k, { x: 0, z: -100 + i * 1.2, onFoot: true }, 0.05); for (let j = 0; j < 4; j++) stepClaim(k, { x: 0, z: -100 + i * 1.2, onFoot: true }, 0.05); } assert.ok(Math.abs(k.m - 48) < 1e-6, 'a sprint reported in steps counts in full'); }
  assert.equal(c.m, UFO.CAP); assert.equal(capped, 1);
  assert.equal(stepClaim(c, { x: 0, z: UFO.HOME_Z + 1, onFoot: true }, 0.05), 'home');
  assert.equal(mileagePay(100, 1), 10); assert.equal(mileagePay(9999, 1), UFO.CAP * ratePerM(1)); assert.equal(mileagePay(-5, 1), 0);
  assert.ok(witnessFee(0.01) >= 1 && ratePerM(0.001) >= 0.01, 'never nothing');
  assert.equal(claimNo(417), '00417');
});

test('only the claimant files, at the table; only others witness, once each, after it is filed', () => {
  const c = newClaim('a', 417), at = { x: UFO.TABLE.x + 1, z: UFO.TABLE.z + 1 };
  assert.ok(canFile(c, { id: 'a', ...at }));
  assert.ok(!canFile(c, { id: 'b', ...at }) && !canFile(c, { id: 'a', x: 0, z: 0 }));
  assert.ok(!canWitness(c, { id: 'b', ...at }), 'not before it is filed');
  c.filed = true;
  assert.ok(!canFile(c, { id: 'a', ...at }));
  assert.ok(canWitness(c, { id: 'b', ...at }) && !canWitness(c, { id: 'a', ...at }));
  c.wit.push('b');
  assert.ok(!canWitness(c, { id: 'b', ...at }));
  assert.ok(canWitness(c, { id: 'c', ...at }));
  c.wit.push('c', 'd');
  assert.ok(!canWitness(c, { id: 'e', ...at }), 'three statements is a full crew: a rejoin earns nothing more');
  c.wit.length = 1; c.paid = 4;
  assert.ok(!canWitness(c, { id: 'c', ...at }), 'closed');
});

test('the centre lines are eight words or fewer, and the report row is short', () => {
  for (const s of [LINES.warn, LINES.pickMe, LINES.landMe, LINES.filed(417), LINES.hudPaused]) assert.ok(words(s) <= 8, s);
  assert.equal(reportRow(null), null);
  assert.deepEqual(reportRow({ ...newClaim('a', 417) }, 0), { text: 'Claim 00417: not filed' });
  const row = reportRow({ ...newClaim('a', 417), filed: true, m: 171.6 }, 6.86);
  assert.equal(row.cash, 6.86); assert.ok(words(row.text.split(/\d/)[0]) <= 8);
});

// ---------------------------------------------------------------- the server module

function crewWith(save = {}, { names = ['Pat'], shiftSecs = 420 } = {}) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('UFOS', { day: 6, cash: 100, ...save }, { shiftSecs, seed: 7, now: () => clock.t, modules: [ufoMod] });
  const rats = names.map(n => { const p = crew.join(n); crew.connect(p); return p; });
  crew.startShift();
  const st = () => crew.mods.state('ufo');
  const run = secs => { for (let i = 0; i < Math.round(secs * 20); i++) { clock.t += 50; crew.tick(0.05); } };
  const act = (p, a) => { clock.t += 450; crew.input(p, { a: [{ t: 'ufo', ...a }] }); };
  // Walk p to (x, z) the way a client does: small reported steps the server believes.
  const walk = (p, x, z) => { for (let i = 0; i < 2000 && Math.hypot(x - p.x, z - p.z) > 0.05; i++) { const d = Math.hypot(x - p.x, z - p.z), s = Math.min(1.2, d); clock.t += 250; crew.input(p, { x: p.x + (x - p.x) / d * s, z: p.z + (z - p.z) / d * s }); for (let k = 0; k < 5; k++) crew.tick(0.05); } };
  const due = () => { st().plan = { at: 0, done: false }; };
  const toClaim = () => { due(); run(UFO.ARRIVE + UFO.SEEK + UFO.BEAM + UFO.CARRY + UFO.LOWER + 1); };
  const events = k => crew.events.filter(e => e.t === 'ufo' && (!k || e.k === k));
  return { crew, rats, clock, st, run, act, walk, due, toClaim, events };
}

test('the module is a well-formed venue module, live at every venue, and last in the list', () => {
  checkModule(ufoMod);
  assert.equal(ufoMod.venue, 0);
  assert.equal(MODULES.at(-1), ufoMod, 'last: its morning reads the other modules\' event days');
});

test('nothing is sent, held or paid on a shift without a visit', () => {
  const { crew, rats: [p], st, run } = crewWith();
  st().plan = null;
  run(30);
  assert.equal(crew.snapshot().mods?.ufo, undefined);
  assert.equal(ufoMod.clamp(crew, st(), p), false);
  assert.deepEqual(crew.events.filter(e => e.t === 'ufo'), []);
});

test('a visit takes the Rat to the back fence with everything they carried, and holds them on the way', () => {
  const { crew, rats: [p], st, run, due, events } = crewWith();
  p.x = 10; p.z = -20; p.pocket = 7; p.pocketW = 7; const cash = crew.cash, quota = JSON.stringify(crew.quota);
  due(); run(0.1);
  assert.equal(events('warn').length, 1);
  assert.equal(crew.snapshot().mods.ufo.ph, 'arrive');
  run(UFO.ARRIVE + UFO.SEEK + 0.5);
  assert.equal(st().visit.ph, 'beam');
  crew.input(p, { x: 14, z: -20 });
  assert.deepEqual([p.x, p.z], [10, -20], 'held in the beam');
  run(UFO.BEAM);
  assert.equal(st().visit.ph, 'carry');
  assert.deepEqual([p.x, p.z], [UFO.DROP.x, UFO.DROP.z], 'the server has them at the drop from the lift on');
  crew.input(p, { x: 0, z: 0 });
  assert.deepEqual([p.x, p.z], [UFO.DROP.x, UFO.DROP.z], 'held in the air');
  run(UFO.CARRY + UFO.LOWER + 0.5);
  assert.equal(st().visit.ph, 'claim');
  assert.equal(p.pocket, 7); assert.equal(p.down, 0); assert.equal(crew.cash, cash); assert.equal(JSON.stringify(crew.quota), quota);
  crew.input(p, { x: p.x + 0.5, z: p.z });
  assert.ok(Math.abs(p.x - UFO.DROP.x - 0.5) < 1e-9, 'free to walk again');
  assert.equal(st().last, crew.day); assert.equal(st().n, 1);
});

test('file at the table, walk home, get paid by the metre; a witness is paid a statement fee', () => {
  const { crew, rats: [p, q], st, act, walk, toClaim, events } = crewWith({}, { names: ['Pat', 'Sam'] });
  p.x = 0; p.z = -20; q.x = 40; q.z = 2; q.down = 99;   // Sam is flat on the grass: Pat is the only pick
  toClaim();
  q.down = 0;
  const c = st().visit.claim, cash0 = crew.cash;
  assert.equal(c.by, p.id);
  act(p, { k: 'file' });
  assert.equal(c.filed, false, 'not from the drop: the table is a few steps away');
  walk(p, UFO.TABLE.x, UFO.TABLE.z + 1.5);
  act(q, { k: 'sign' });
  assert.deepEqual(c.wit, [], 'no witnesses before a claim exists');
  act(p, { k: 'file' });
  assert.equal(c.filed, true); assert.equal(events('file')[0].no, c.no);
  act(p, { k: 'sign' });
  assert.deepEqual(c.wit, [], 'you cannot witness your own claim');
  q.x = UFO.TABLE.x - 1; q.z = UFO.TABLE.z + 1;
  act(q, { k: 'sign' }); act(q, { k: 'sign' });
  assert.deepEqual(c.wit, [q.id], 'once each');
  const fee = witnessFee(crew.valueNow().bv);
  assert.equal(crew.cash, Math.round((cash0 + fee) * 100) / 100);
  walk(p, UFO.DROP.x, UFO.HOME_Z + 1);
  assert.ok(c.paid > 0, 'paid at the bays');
  const walked = Math.abs(UFO.HOME_Z + 1 - (UFO.TABLE.z + 1.5));
  assert.ok(Math.abs(c.m - walked) < 3, `about ${walked} m, counted ${c.m}`);
  assert.equal(c.paid, mileagePay(c.m, crew.valueNow().bv));
  assert.equal(crew.cash, Math.round((cash0 + fee + c.paid) * 100) / 100);
  assert.equal(events('paid')[0].why, 'home');
  assert.equal(st().visit.ph, 'done');
  for (let i = 0; i < (UFO.DONE + 1) * 20; i++) crew.tick(0.05);
  assert.equal(st().visit, null, 'and then it is over');
  assert.equal(crew.snapshot().mods?.ufo, undefined);
});

test('a claim nobody files pays nothing and costs nothing', () => {
  const { crew, rats: [p], st, walk, toClaim } = crewWith();
  toClaim();
  const cash = crew.cash;
  walk(p, UFO.DROP.x, UFO.HOME_Z + 2);
  assert.equal(st().visit.claim.paid, null);
  assert.equal(crew.cash, cash);
  crew.endShift();
  assert.equal(crew.cash >= cash, true);
  assert.equal(st().visit, null);
});

test('the bell mid-beam is clean: nobody is held, nothing is owed, the next shift starts fresh', () => {
  const { crew, rats: [p], st, run, due } = crewWith();
  p.x = 3; p.z = -30;
  due(); run(UFO.ARRIVE + UFO.SEEK + 1);
  assert.equal(st().visit.ph, 'beam');
  const cash = crew.cash;
  crew.endShift();
  assert.equal(st().visit, null);
  assert.equal(crew.snapshot().mods?.ufo, undefined);
  assert.equal(ufoMod.clamp(crew, st(), p), false);
  assert.equal(crew.phase, 'report');
  assert.ok(crew.cash >= cash);
  crew.startShift();
  assert.equal(st().visit, null);
  assert.equal(crew.phase, 'shift');
});

test('the bell mid-carry leaves the Rat on the ground at the back, and mid-claim pays what was walked', () => {
  const a = crewWith();
  a.due(); a.run(UFO.ARRIVE + UFO.SEEK + UFO.BEAM + 2);
  assert.equal(a.st().visit.ph, 'carry');
  a.crew.endShift();
  assert.equal(a.st().visit, null);

  const b = crewWith(), p = b.rats[0];
  b.toClaim();
  b.walk(p, UFO.TABLE.x, UFO.TABLE.z + 1.5); b.act(p, { k: 'file' });
  b.walk(p, UFO.DROP.x, -120);
  const cash = b.crew.cash, m = b.st().visit.claim.m;
  assert.ok(m > 50);
  b.crew.endShift();
  const paid = b.events('paid')[0];
  assert.equal(paid.why, 'bell'); assert.equal(paid.cash, mileagePay(m, b.crew.valueNow().bv));
  assert.ok(b.crew.cash >= Math.round((cash + paid.cash) * 100) / 100 - 1e-9);
  assert.ok(b.crew.report, 'the report is dealt as on any day');
});

test('a pause that begins mid-carry never holds the Rat: they are still set down, and the claim waits', () => {
  const { crew, rats: [p], st, run, due } = crewWith();
  due(); run(UFO.ARRIVE + UFO.SEEK + UFO.BEAM + 1);
  assert.equal(st().visit.ph, 'carry');
  crew.lastBucket = { phase: 'huddle' };   // the Last Bucket begins: the clock holds from here
  assert.equal(crew.paused(), true);
  const tick = secs => { for (let i = 0; i < secs * 20; i++) ufoMod.tick(crew, st(), 0.05); };
  tick(UFO.CARRY + UFO.LOWER + 1);
  assert.equal(st().visit.ph, 'claim');
  assert.equal(ufoMod.clamp(crew, st(), p), false, 'free to walk to the huddle');
  const t = st().visit.t; tick(5);
  assert.equal(st().visit.t, t, 'the claim itself waits with the clock');
});

test('while the saucer is over the range no customer ball flattens anyone, and the dragon waits', () => {
  const { crew, st, run, due } = crewWith();
  due(); run(UFO.ARRIVE + 1);
  assert.ok(crew.lookUntil > crew.custT, 'everybody looks up');
  assert.ok(crew.now() - crew.storyAt < 1000);
});

test('a claim paid at the bays still has its row on the report', () => {
  const { crew, rats: [p], st, act, walk, toClaim } = crewWith();
  toClaim();
  walk(p, UFO.TABLE.x, UFO.TABLE.z + 1.5); act(p, { k: 'file' });
  walk(p, UFO.DROP.x, UFO.HOME_Z + 1);
  for (let i = 0; i < (UFO.DONE + 1) * 20; i++) crew.tick(0.05);
  assert.equal(st().visit, null);
  assert.equal(ufoMod.reportRows, undefined, 'only two module rows show, and a Tournament day fills both');
  crew.endShift();
  const rows = crew.events.filter(e => e.t === 'ufo' && e.k === 'row');
  assert.equal(rows.length, 1); assert.ok(rows[0].cash > 0); assert.match(rows[0].text, /^Claim 00417: mileage \d+ m$/);
});

test('it keeps off Gary, MOW-E and the finale, and waits out whatever is live', () => {
  const { crew, st, run, due } = crewWith();
  crew.gary = { phase: 'drive', t: 10, x: 0, z: 0, yaw: 0, checks: [], pause: 0 };
  const tick = () => ufoMod.tick(crew, st(), 0.05);   // the module alone: Gary is only a stand-in here
  due(); tick();
  assert.equal(st().visit, null, 'Gary is on site');
  crew.gary = null; crew.dragonWarn = { at: Infinity, dir: 1 }; tick();
  assert.equal(st().visit, null, 'the dragon is due');
  crew.dragonWarn = null; crew.lastBucket = { phase: 'sky' }; tick();
  assert.equal(st().visit, null, 'the Last Bucket');
  crew.lastBucket = null; tick();
  assert.ok(st().visit, 'the coast is clear');
  run(0);
});

test('a morning that belongs to something else has no plan at all', () => {
  const plans = f => { const { crew, st } = crewWith(); st().last = 1; Object.assign(crew, f); ufoMod.startShift(crew, st()); return st().plan; };
  // Day 6 with the last visit on day 1... the drought line is day 8: force it by going there.
  const forced = f => { const { crew, st } = crewWith({ day: 20 }); st().last = 2; Object.assign(crew, { garyToday: () => false, bossToday: () => null }, f); ufoMod.startShift(crew, st()); return st().plan; };
  assert.ok(forced({}), 'a free day past the drought line has one');
  assert.equal(forced({ garyToday: () => true }), null, 'Gary\'s day');
  assert.equal(forced({ bossToday: () => 'boss' }), null, 'MOW-E\'s day');
  assert.equal(forced({ pendingReveal: 2 }), null, 'a venue\'s first morning');
  assert.equal(forced({ memoEvent: 'The Members\' Tournament tees off today.' }), null, 'another module\'s event');
  assert.equal(forced({ promoDay: 20 }), null, 'Promotion Day');
  assert.equal(plans({ day: 2 }), null);
});

test('older saves load, the record is kept, and junk in the save is ignored', () => {
  const fresh = crewWith();
  assert.deepEqual([fresh.st().last, fresh.st().n], [0, 0], 'a save from before the Visitors: never visited');
  assert.equal(ufoMod.toSave(fresh.crew, fresh.st()), undefined, 'and nothing is written until there is something to keep');
  fresh.toClaim();
  const saved = fresh.crew.toSave();
  assert.deepEqual(saved.mods.ufo, { last: 6, n: 1 });
  const again = crewWith({ ...JSON.parse(JSON.stringify(saved)), day: 7 });
  assert.deepEqual([again.st().last, again.st().n], [6, 1]);
  assert.equal(again.st().visit, null, 'a visit in progress is not saved');
  for (const junk of [null, 7, 'x', [], { last: -3, n: 'many' }, { last: 1e99 }]) {
    const st = ufoMod.init(fresh.crew, junk);
    assert.ok(Number.isInteger(st.last) && st.last >= 0 && Number.isInteger(st.n) && st.n >= 0, JSON.stringify(junk));
  }
  const back = crewWith({ day: 4, mods: { ufo: { last: 90, n: 3 } } });
  assert.equal(back.st().last, 0, 'a last visit in the future never holds them off for ever');
});

test('the claim number climbs with each visit', () => {
  const { st, toClaim } = crewWith({ mods: { ufo: { last: 1, n: 5 } } });
  toClaim();
  assert.equal(st().visit.no, UFO.CLAIM_NO + 5);
});

test('the dev force only works with RR_DEV set', () => {
  const { st, act, rats: [p] } = crewWith();
  const was = process.env.RR_DEV;
  delete process.env.RR_DEV;
  act(p, { k: 'force' });
  assert.equal(st().visit, null);
  process.env.RR_DEV = '1';
  act(p, { k: 'force' });
  assert.ok(st().visit);
  if (was === undefined) delete process.env.RR_DEV; else process.env.RR_DEV = was;
});

test('the held phases are exactly the beam, the carry and the set-down', () => {
  assert.deepEqual([...HOLDS].sort(), ['beam', 'carry', 'lower']);
});

// ---------------------------------------------------------------- review round 2

test('a pick who keeps dodging the beam cannot keep the saucer: a few tries, then it leaves', () => {
  const v = newVisit(0), a = rat('a'), w = { cands: [a], key: 1, day: 5 };
  let beams = 0, t = 0, sky = 0;
  for (; t < 300 && v.ph !== 'over'; t += 0.05) {
    // Board a cart the moment the beam takes hold, step out as soon as it lets go.
    a.driving = v.ph === 'beam';
    const ev = stepVisit(v, 0.05, w);
    if (ev.includes('beam')) beams++;
    if (v.ph === 'seek' || v.ph === 'beam') sky += 0.05;
  }
  assert.equal(v.ph, 'over', 'it left');
  assert.ok(beams <= UFO.PICKS, `${beams} beams`);
  assert.ok(sky <= UFO.SEARCH + UFO.SEEK + UFO.BEAM + 0.2, `${sky.toFixed(1)} s over the range`);
  assert.equal(v.claim, null);
  // The search clock is the visit's, not the phase's: slow dodging (hiding and coming back) ends it too.
  const v2 = newVisit(0), b = rat('b'), w2 = { cands: [b], key: 1, day: 5 };
  let t2 = 0;
  for (; t2 < 300 && v2.ph !== 'gone'; t2 += 0.05) { b.inside = v2.ph === 'seek' && v2.lock > 3; stepVisit(v2, 0.05, w2); }
  assert.ok(t2 <= UFO.ARRIVE + UFO.SEARCH + 0.2, `${t2.toFixed(1)} s`);
  // An honest visit still completes on the first try.
  const v3 = newVisit(0), w3 = { cands: [rat('c')], key: 1, day: 5 };
  runVisit(v3, w3, UFO.ARRIVE + UFO.SEEK + UFO.BEAM + UFO.CARRY + UFO.LOWER + 0.5);
  assert.equal(v3.ph, 'claim'); assert.equal(v3.picks, 1);
});

test('the whole time in the sky fits inside the gap it leaves before a Tournament flight', () => {
  assert.ok(UFO.ARRIVE + UFO.SEARCH + UFO.SEEK + UFO.BEAM < UFO.FLIGHT_GAP);
  assert.equal(flightBusy(null), false);
  assert.equal(flightBusy({ on: true, live: false, held: false, next: 120, shiftT: 60 }), false);
  assert.equal(flightBusy({ on: true, live: false, held: false, next: 120, shiftT: 120 - UFO.FLIGHT_GAP + 1 }), true, 'a flight is about to tee off');
  assert.equal(flightBusy({ on: true, live: true, held: false, next: null, shiftT: 130 }), true, 'a member ball is on the clock');
  assert.equal(flightBusy({ on: true, live: false, held: true, next: null, shiftT: 200 }), true, 'somebody is carrying one');
  assert.equal(flightBusy({ on: true, live: false, held: false, next: null, shiftT: 300 }), false, 'the flights are done');
});

// Forty mornings at one venue with every real module, for six crews. Gary's days move on as they do in play.
function mornings(venue, days = 40) {
  let n = 0, total = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const clock = { t: 1_000_000 };
    const crew = new Crew('RUN' + seed, { day: 10 + venue * 8, venue, venueDay: 4, garyDay: 12 + venue * 8, cash: 100, mowe: { tame: true, encore: true, pack: true } },
      { shiftSecs: 420, seed, now: () => clock.t, modules: MODULES });
    crew.connect(crew.join('Pat'));
    for (let i = 0; i < days; i++) {
      crew.startShift(); total++;
      const st = crew.mods.state('ufo');
      if (st.plan) { n++; st.last = crew.day; st.n++; }   // as if the visit happened
      if (crew.garyToday()) crew.garyDay = garyNext(crew.day, crew.treasureSeed);
      crew.phase = 'report';   // the next startShift is the next day
    }
  }
  return n / total;
}
test('it really comes at every venue, at about the same rate (the Club\'s Tournament days included)', () => {
  for (let venue = 0; venue <= 5; venue++) {
    const rate = mornings(venue);
    assert.ok(rate >= 0.15 && rate <= 0.34, `venue ${venue}: a visit on ${(rate * 100).toFixed(0)}% of days`);
  }
});

test('on a Tournament day the visit waits for the flights, then comes', () => {
  const clock = { t: 1_000_000 };
  const crew = new Crew('CLUB', { day: 20, venue: 1, venueDay: 5, garyDay: 99, cash: 100, mowe: { tame: true, encore: true, pack: true }, mods: { tourney: { seen: true } } },
    { shiftSecs: 420, seed: 3, now: () => clock.t, modules: MODULES });
  crew.connect(crew.join('Pat'));
  crew.startShift();
  const st = crew.mods.state('ufo'), t = crew.mods.state('tourney');
  assert.equal(t.on, true, 'a Tournament day');
  st.plan = { at: TOURNEY.AT[0] - 10, done: false };   // planned right on top of the first flight
  const run = secs => { for (let i = 0; i < Math.round(secs * 20); i++) { clock.t += 50; crew.tick(0.05); } };
  run(TOURNEY.AT[0] - 5);
  assert.equal(st.visit, null, 'the flight is about to tee off');
  run(15);
  assert.ok(t.balls.length > 0, 'the members teed off');
  assert.equal(st.visit, null, 'member balls are on the clock');
  run(70);
  assert.ok(st.visit, 'the flight is over: now it comes');
  assert.ok(t.at[t.k] - crew.shiftT > 39, 'and it is gone before the next flight');
});

test('a planned visit really starts mid-shift at every venue, a Tournament day included', () => {
  for (let venue = 0; venue <= 5; venue++) for (let seed = 1; seed <= 3; seed++) {
    const clock = { t: 1_000_000 };
    const crew = new Crew('GO' + seed, { day: 20 + seed, venue, venueDay: 5 + seed, garyDay: 99, cash: 100, mowe: { tame: true, encore: true, pack: true }, mods: { tourney: { seen: true } } },
      { shiftSecs: 420, seed, now: () => clock.t, modules: MODULES });
    crew.connect(crew.join('Pat'));
    crew.startShift();
    const st = crew.mods.state('ufo');
    st.plan = { at: planAt(crew.todayKey, crew.day, 420), done: false };
    for (let i = 0; i < (420 - UFO.ROOM + 2) * 20 && !st.visit; i++) { clock.t += 50; crew.tick(0.05); }
    assert.ok(st.visit, `venue ${venue}, seed ${seed}: planned for ${Math.round(st.plan.at)} s and never came`);
  }
});
