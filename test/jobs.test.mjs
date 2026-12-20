// Shift jobs (web/js/jobs.js): the deal, the counts, the pay, the save and the words. Pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JOBS, JOB_IDS, REQ_IDS, OPT_IDS, dealJobs, needOf, payFor, settle, cleanSave, rowsOf, headings, rowLine, toastText, reportLines } from '../web/js/jobs.js';
import { rewardFor, crewScale, scaled } from '../web/js/goals.js';

const MUNI = { shed: false, menu: ['fries'], washer: false, carts: 0, pond: false, cabin: false };
const CLUB = { shed: true, menu: ['fries', 'hotdog'], washer: true, carts: 1, pond: true, cabin: false };
const TIERED = { ...CLUB, menu: ['fries', 'hotdog', 'beer'] };
const deal = (o = {}) => dealJobs({ key: 4242, day: 1, venue: 0, crew: 1, facts: MUNI, ...o });
const ids = d => [d.req.map(r => r.id), d.opt.map(r => r.id)];

test('the deal is the same for the same key and day, and moves with the day and the key', () => {
  const a = deal({ day: 5, facts: CLUB, venue: 1 }), b = deal({ day: 5, facts: CLUB, venue: 1 });
  assert.deepEqual(a, b);
  const week = [2, 3, 4, 5, 6, 7, 8, 9].map(day => JSON.stringify(ids(deal({ day, facts: CLUB, venue: 1 }))));
  assert.ok(new Set(week).size > 3, 'the days differ');
  const keys = [1, 2, 3, 4, 5, 6, 7, 8].map(key => JSON.stringify(ids(deal({ key, day: 6, facts: CLUB, venue: 1 }))));
  assert.ok(new Set(keys).size > 1, 'the crews differ');
});

test('day 1 is exactly the bank and the hose, with one optional job', () => {
  for (const crew of [1, 2, 4, 6]) {
    const d = deal({ crew });
    assert.deepEqual(d.req.map(r => r.id), ['bank', 'hose']);
    assert.equal(d.opt.length, 1);
  }
});

test('optional jobs: one on day 1, two on day 2, three from day 3', () => {
  assert.deepEqual([1, 2, 3, 4, 9].map(day => deal({ day, facts: CLUB, venue: 1 }).opt.length), [1, 2, 3, 3, 3]);
});

test('only unlocked kinds are dealt', () => {
  for (let day = 1; day <= 40; day++) {
    for (let key = 1; key <= 6; key++) {
      const muni = ids(deal({ key, day })).flat();
      for (const bad of ['fries', 'hotdog', 'beer', 'wash', 'shack', 'ping', 'cart', 'dive', 'perfect', 'target']) assert.ok(!muni.includes(bad), `${bad} at the bare Muni`);
      const club = ids(deal({ key, day, venue: 1, crew: 4, facts: CLUB })).flat();
      assert.ok(!club.includes('beer') && !club.includes('shack') && !club.includes('target'), 'no beer, cabin or TARGET at the Club');
      const tiered = ids(deal({ key, day, venue: 2, crew: 4, facts: TIERED })).flat();
      assert.ok(!tiered.includes('green'), 'a green is for the first two ranges');
      assert.ok(!ids(deal({ key, day, venue: 1, crew: 1, facts: CLUB })).flat().includes('ping'), 'nobody to share a ping with, solo');
    }
  }
  const hot = new Set(), beer = new Set();
  for (let key = 1; key <= 30; key++) for (let day = 2; day <= 12; day++) {
    for (const id of ids(deal({ key, day, venue: 1, facts: CLUB }))[0]) hot.add(id);
    for (const id of ids(deal({ key, day, venue: 2, facts: TIERED }))[0]) beer.add(id);
  }
  assert.ok(hot.has('hotdog') && !hot.has('beer'), 'hot dogs from the Club');
  assert.ok(beer.has('beer'), 'beer from Tiered');
});

test('the Orbital deals nothing and the endless range deals like the County', () => {
  assert.deepEqual(deal({ venue: 5, day: 3 }), { req: [], opt: [] });
  const owner = deal({ venue: 5, endless: true, day: 3, crew: 4 }), county = deal({ venue: 4, day: 3, crew: 4 });
  assert.deepEqual(owner.req, county.req);
  assert.ok(owner.req.length > 0);
});

test('day 1 solo is small: a bank need of 28, and every count is at least 1', () => {
  assert.equal(deal().req[0].need, 28);
  for (const crew of [1, 2, 3, 4, 5, 6]) for (const day of [1, 2, 3, 7]) for (const [facts, venue] of [[MUNI, 0], [CLUB, 1], [TIERED, 2]]) {
    const d = deal({ crew, day, venue, facts: { ...facts, cabin: true } });
    for (const r of [...d.req, ...d.opt]) assert.ok(Number.isInteger(r.need) && r.need >= 1, `${r.id} needs ${r.need}`);
  }
});

test('the bank need follows the day at the Muni and the venue after, and scales with the crew', () => {
  const bank = o => deal(o).req[0].need;
  assert.deepEqual([1, 2, 3, 4].map(day => bank({ day, crew: 4 })), [70, 140, 150, 150]);
  assert.equal(bank({ day: 9, crew: 4, venue: 1, facts: CLUB }), 120, 'the Club: about half of what four bot Rats bank there');
  assert.equal(bank({ day: 9, crew: 4, venue: 2, facts: CLUB }), 90);
  assert.equal(bank({ day: 9, crew: 4, venue: 4, facts: CLUB }), 90);
  assert.equal(bank({ day: 9, crew: 1, venue: 1, facts: CLUB }), 30, 'one Rat at the Club: two pocketfuls');
  assert.deepEqual([1, 2, 3, 6].map(day => bank({ day, crew: 1 })), [28, 30, 30, 30], 'and at the Muni');
  assert.equal(bank({ day: 9, crew: 1, venue: 2, facts: CLUB }), 36);
  assert.equal(bank({ day: 9, crew: 2, venue: 1, facts: CLUB }), scaled(120, crewScale(2)));
  for (const c of [2, 3, 5, 6]) assert.equal(bank({ day: 3, crew: c }), scaled(150, crewScale(c)));
  assert.ok(bank({ day: 3, crew: 1 }) < bank({ day: 3, crew: 4 }) && bank({ day: 3, crew: 4 }) < bank({ day: 3, crew: 6 }));
});

test('fixed counts do not scale with the crew', () => {
  for (const id of JOB_IDS.filter(i => JOBS[i].fixed && i !== 'bigbank')) assert.equal(needOf(id, { crew: 1, day: 3, venue: 0 }), needOf(id, { crew: 6, day: 3, venue: 0 }), id);
  assert.equal(needOf('hose', { crew: 4, day: 1, venue: 0 }), 5);
  assert.equal(needOf('hose', { crew: 1, day: 1, venue: 0 }), 2);
});

test('the big bank job asks twice the required bank', () => {
  for (let key = 1; key < 60; key++) {
    const x = deal({ key, day: 3, crew: 4, seen: ['oddity'] }), big = x.opt.find(r => r.id === 'bigbank');
    if (big) { assert.equal(big.need, 2 * x.req[0].need); return; }
  }
  assert.fail('no key dealt it');
});

test('a venue\'s first day pays half', () => {
  for (const id of OPT_IDS) assert.equal(payFor(id, 1.7, 1, 4, true), Math.round(rewardFor(1.7, 1, 4) * JOBS[id].share * 0.5 * 100) / 100, id);
});

test('the required deal never repeats yesterday first extra pick when another is there', () => {
  const firsts = [];
  for (let key = 1; key <= 20; key++) {
    let prev = null;
    for (let day = 2; day <= 14; day++) {
      const pick = deal({ key, day, venue: 1, facts: CLUB }).req[1].id;
      if (prev) assert.notEqual(pick, prev, `key ${key} day ${day}`);
      prev = pick; firsts.push(pick);
    }
  }
  assert.ok(new Set(firsts).size > 2, 'the picks do vary');
});

test('from day 2 the bank is always dealt, plus one pick with few kinds unlocked and two with more', () => {
  const few = deal({ day: 3, facts: MUNI }), many = deal({ day: 3, venue: 1, facts: CLUB });
  assert.equal(few.req[0].id, 'bank'); assert.equal(few.req.length, 2);
  assert.equal(many.req[0].id, 'bank'); assert.equal(many.req.length, 3);
  assert.equal(new Set(many.req.map(r => r.id)).size, 3);
  const wash = new Set();
  for (let key = 1; key < 40; key++) for (const r of deal({ key, day: 4, facts: { ...MUNI, washer: true } }).req) wash.add(r.id);
  assert.deepEqual([...wash].sort(), ['bank', 'hose', 'wash']);
});

test('an unseen explore job is put first once there is a second slot, until it has been done', () => {
  const cabin = { ...MUNI, cabin: true };
  for (let key = 1; key <= 12; key++) for (const day of [2, 3, 6]) {
    const first = deal({ key, day, facts: cabin }).opt[0].id;
    assert.equal(first, 'shack', 'the cabin first while unseen');
    const after = deal({ key, day, facts: cabin, seen: ['shack'] }).opt.map(r => r.id);
    assert.equal(after[0], 'oddity', 'then the next unseen explore job');
  }
  const day1 = new Set();
  for (let key = 1; key <= 40; key++) day1.add(deal({ key, day: 1, facts: cabin }).opt[0].id);
  assert.ok(day1.size > 2, 'day 1 has one slot: an explore job does not hold it');
  const done = new Set();
  for (let key = 1; key <= 40; key++) for (const r of deal({ key, day: 5, facts: cabin, seen: ['shack', 'oddity'] }).opt) done.add(r.id);
  assert.ok(done.has('shack') || done.has('oddity') || done.size > 2, 'seen ones join the shuffle');
  assert.ok(!deal({ day: 3 }).opt.some(r => r.id === 'shack'), 'no cabin walls, no cabin job');
});

test('payFor is a share of rewardFor', () => {
  const bv = 1.7;
  for (const id of OPT_IDS) assert.equal(payFor(id, bv, 1, 4), Math.round(rewardFor(bv, 1, 4) * JOBS[id].share * 100) / 100, id);
  assert.equal(payFor('bank', bv, 0, 4), 0, 'a required job pays nothing');
  assert.ok(payFor('swing', bv, 0, 1) < payFor('swing', bv, 0, 6), 'a bigger crew pays more');
});

test('every optional job has a share, every required one has none', () => {
  for (const id of REQ_IDS) assert.equal(JOBS[id].share, undefined, id);
  for (const id of OPT_IDS) assert.ok(JOBS[id].share > 0 && JOBS[id].share <= 0.6, id);
});

test('the bell: the required jobs are counted and a miss is named', () => {
  const rows = done => [{ id: 'bank', req: true, done: true }, { id: 'hose', req: true, done }, { id: 'swing', req: false, done: false }];
  assert.deepEqual(settle({ rows: rows(true) }), { reqDone: 2, reqN: 2, missed: [] });
  assert.deepEqual(settle({ rows: rows(false) }), { reqDone: 1, reqN: 2, missed: ['hose'] });
  assert.deepEqual(settle({ rows: [] }), { reqDone: 0, reqN: 0, missed: [] });
});

test('cleanSave loads nothing and junk as nothing seen and nothing paid', () => {
  const empty = { seen: [], paid: { day: 0, ids: {} } };
  for (const junk of [undefined, null, 7, 'x', [], { streak: 'a', seen: 4 }, { streak: 2 }, { seen: [1, {}, null] }, { paid: 3 }, { paid: { day: 4 } }, { paid: { day: -1, ids: { swing: 5 } } }])
    assert.deepEqual(cleanSave(junk), empty, JSON.stringify(junk));
  assert.deepEqual(cleanSave({ streak: 2, seen: ['shack', 'oddity', 'shack'] }).seen, ['shack', 'oddity']);
  assert.deepEqual(cleanSave({ seen: ['bank', 'nope', 'shack'] }).seen, ['shack'], 'only the explore jobs are remembered');
  assert.deepEqual(cleanSave({ paid: { day: 6, ids: { swing: 14.2, bank: 9, nope: 1, dive: -3, __proto__: 5 } } }).paid, { day: 6, ids: { swing: 14.2 } }, 'only optional jobs, only real amounts');
});

test('the words are plain, short, and never name what the range keeps hidden', () => {
  const FORBIDDEN = /mouse|mice|hole|rat²|squared|shack/i;
  const need = { crew: 4, day: 3, venue: 1 };
  for (const id of JOB_IDS) {
    for (const n of [1, 2, 5, 28, 250]) {
      const t = JOBS[id].text(n);
      assert.ok(t && !FORBIDDEN.test(t), `${id}: ${t}`);
      assert.ok(t.split(/\s+/).length <= 8, `${id} is short: ${t}`);
    }
    const toast = toastText({ id, need: needOf(id, need), pay: 22, req: !!JOBS[id].req });
    assert.ok(toast && !FORBIDDEN.test(toast), toast);
  }
  assert.equal(JOBS.shack.text(1), 'Go inside the Rat Cabin');
  assert.equal(toastText({ id: 'shack', need: 1, pay: 22 }), 'Job done! Go inside the Rat Cabin. +$22');
  assert.equal(toastText({ id: 'fries', need: 2, pay: 0, req: true }), 'Required job done! Serve 2 fries.');
  assert.equal(toastText({ id: 'nope', need: 1 }), '');
  assert.equal(JOBS.fries.text(1), 'Serve 1 fry');
});

test('the HUD rows read as the brief says', () => {
  const w = { r: [['bank', 12, 28, 0, 0], ['fries', 2, 2, 1, 0], ['shack', 0, 1, 0, 22], ['swing', 3, 3, 1, 14], ['swing', 1, 6, 0, 14]] };
  const g = rowsOf(w);
  assert.deepEqual(g.req.map(rowLine), ['○ Bank 28 balls yourselves  12 / 28', '✓ Serve 2 fries']);
  assert.deepEqual(g.opt.map(rowLine), ['○ Go inside the Rat Cabin  +$22', '✓ Hit 3 balls from a crew bay  +$14 paid', '○ Hit 6 balls from a crew bay  1 / 6  +$14']);
  assert.deepEqual(headings(), { req: 'REQUIRED', opt: 'OPTIONAL · PAYS CASH' });
  assert.deepEqual(rowsOf({ r: [['made-up', 1, 1, 0, 0], 'junk', null] }), { req: [], opt: [] }, 'an unknown row is dropped');
});

test('the report lines say what was done and what was missed', () => {
  const rows = [['bank', 28, 28, 1, 0], ['hose', 1, 2, 0, 0], ['swing', 3, 3, 1, 14], ['dive', 0, 10, 0, 20]];
  const miss = reportLines({ r: rows, end: { rd: 1, rn: 2, paid: 14, miss: ['hose'] } });
  assert.deepEqual(miss, ['Required jobs: 1 of 2 done. Missed: Hose 2 things clean.', 'Optional jobs: 1 of 2 done · +$14']);
  const won = reportLines({ r: [rows[0], rows[2]], end: { rd: 1, rn: 1, paid: 14, miss: [] } });
  assert.deepEqual(won, ['Required jobs: 1 of 1 done.', 'Optional jobs: 1 of 1 done · +$14']);
  assert.deepEqual(reportLines({ r: rows }), [], 'nothing before the bell');
  assert.deepEqual(reportLines(null), []);
  for (const l of [...miss, ...won]) assert.ok(l.length < 70, l);
});
