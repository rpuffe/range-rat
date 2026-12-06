// Wave 4 (report lane, design/fb4-report.md): spending per Rat, the live leader badges, the end of day's callouts and
// its beats.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { addSpend, spentOn, spentRun, cleanTallies, freshTally } from '../web/js/spendrules.js';
import { leadersOf, badgeGains, badgesOf, iconsOf, gainNote, BADGES, LEADER_SECS } from '../web/js/badgerules.js';
import { callouts, beatPlan, planSecs, beatAt, skipTo, BEATS, awardLine } from '../web/js/beatrules.js';

function makeCrew(save = null) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('RPRT', save, { shiftSecs: 30, seed: 9, now: () => clock.t });
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; crew.tick(0.05); } };
  return { crew, clock, run };
}
const seat = (crew, name) => { const p = crew.join(name); crew.connect(p); return p; };

// ---- spendrules ------------------------------------------------------------------------------------------------------
test('a buy credits its Rat for the shop day and the run; a new day starts today at zero', () => {
  const t = {};
  addSpend(t, 'Rob', 3, 1000); addSpend(t, 'Rob', 3, 250.5); addSpend(t, 'Sam', 3, 10);
  assert.deepEqual(spentOn(t, 'Rob', 3), { cash: 1250.5, n: 2 });
  addSpend(t, 'Rob', 4, 100);
  assert.deepEqual(spentOn(t, 'Rob', 4), { cash: 100, n: 1 });
  assert.deepEqual(spentOn(t, 'Rob', 3), { cash: 0, n: 0 }, 'yesterday is gone from "today"');
  assert.deepEqual(spentRun(t, 'Rob'), { cash: 1350.5, n: 3 });
  assert.deepEqual(spentOn(t, 'Nobody', 4), { cash: 0, n: 0 });
});

test('saved tallies are cleaned: junk reads as zeros, long names and odd values go', () => {
  assert.deepEqual(cleanTallies(null), {});
  assert.deepEqual(cleanTallies('x'), {});
  const c = cleanTallies({ Rob: { day: 2, d: { cash: 5, n: 1 }, run: { cash: -3, n: 'x' } }, ['x'.repeat(30)]: freshTally(), Sam: 7 });
  assert.deepEqual(Object.keys(c), ['Rob']);
  assert.deepEqual(c.Rob, { day: 2, d: { cash: 5, n: 1 }, run: { cash: 0, n: 0 } });
});

// ---- badgerules ------------------------------------------------------------------------------------------------------
test('a badge needs its minimum; the holder keeps it on a tie; a challenger must pass', () => {
  const r = (id, stats) => ({ id, stats });
  assert.deepEqual(leadersOf([r('a', { picked: 1 }), r('b', { picked: 2 })]), {}, 'nobody leads with 1 ball');
  let L = leadersOf([r('a', { picked: 30 }), r('b', { picked: 25 })]);
  assert.equal(L.picked, 'a');
  L = leadersOf([r('a', { picked: 30 }), r('b', { picked: 30 })], L);
  assert.equal(L.picked, 'a', 'a tie keeps the holder');
  L = leadersOf([r('a', { picked: 30 }), r('b', { picked: 31 })], L);
  assert.equal(L.picked, 'b');
  assert.equal(leadersOf([r('a', { picked: 30 }), r('b', { picked: 30 })]).picked, undefined, 'a tie with no holder: nobody yet');
});

test('solo: every badge is yours, but only for the jobs you do', () => {
  const L = leadersOf([{ id: 'me', stats: { picked: 40, cooked: 5, hosed: 1, spent: 0 } }]);
  assert.deepEqual(badgesOf(L, 'me'), ['cooked', 'picked']);
  assert.equal(iconsOf(L, 'me'), BADGES.find(b => b.id === 'cooked').icon + BADGES.find(b => b.id === 'picked').icon);
});

test('only a badge changing hands to someone is news', () => {
  assert.deepEqual(badgeGains({ picked: 'a' }, { picked: 'b', cooked: 'a' }), [{ id: 'cooked', by: 'a' }, { id: 'picked', by: 'b' }]);
  assert.deepEqual(badgeGains({ picked: 'a' }, {}), [], 'the morning reset is silent');
  assert.match(gainNote('cooked', 'Sam'), /^Sam took .+ Kitchen Boss$/);
});

// ---- beatrules -------------------------------------------------------------------------------------------------------
test('every Rat gets one callout: the spender, the most upgrades, then badges and awards', () => {
  const c = callouts([
    { id: 'r', name: 'Rob', spent: 4_200_000, bought: 1, runBought: 4, banked: 10 },
    { id: 's', name: 'Sam', spent: 300_000, bought: 3, banked: 50 },
    { id: 'k', name: 'Kim', banked: 90, badges: [{ id: 'cooked', n: 42 }] },
    { id: 'j', name: 'Jo', banked: 5, award: 'Most Horizontal Associate', awardLine: '4 times flat' },
  ]);
  assert.deepEqual(c.map(x => [x.name, x.title]), [['Rob', 'BIG SPENDER'], ['Sam', 'MOST UPGRADES'], ['Kim', 'KITCHEN BOSS'], ['Jo', 'MOST HORIZONTAL ASSOCIATE']]);
  assert.equal(c[0].value, '$4.2M');
  assert.equal(c[1].value, '3 upgrades');
  assert.equal(c[2].value, '42 portions cooked');
});

test('nobody spent: no spender callout, and a Rat with nothing gets "showed up"', () => {
  const c = callouts([{ id: 'a', name: 'A', award: 'Present' }, { id: 'b', name: 'B', banked: 3, badges: [{ id: 'picked', n: 30 }] }]);
  assert.deepEqual(c.map(x => x.title), ['BALL PICKER', 'SHOWED UP']);
});

test('solo gets a personal line, never "beat yourself"', () => {
  const [a] = callouts([{ id: 'me', name: 'Rob', spent: 5000, bought: 2, runBought: 7 }]);
  assert.equal(a.title, 'YOU BOUGHT 2 UPGRADES');
  assert.equal(a.line, '7 upgrades this run');
  const [b] = callouts([{ id: 'me', name: 'Rob', badges: [{ id: 'picked', n: 80 }] }]);
  assert.equal(b.title, 'BALL PICKER');
  assert.deepEqual(callouts([]), []);
});

test('the beats fit inside the report\'s Ready countdown at every crew size', () => {
  for (let n = 1; n <= 6; n++) for (const goals of [true, false]) {
    const p = beatPlan({ goals, rats: n });
    assert.equal(p.filter(b => b.kind === 'rat').length, n);
    assert.ok(planSecs(p) <= BEATS.BUDGET + 1e-9, `${n} rats: ${planSecs(p)} s`);
    assert.ok(BEATS.BUDGET < 20, 'crew.mjs READY_SECS is 20');
  }
});

test('beatAt walks the plan; skipTo puts the next beat up now', () => {
  const p = beatPlan({ goals: true, rats: 2 });
  assert.equal(beatAt(p, 0), 0);
  assert.equal(beatAt(p, BEATS.RESULT + 0.1), 1);
  assert.equal(beatAt(p, 99), -1);
  const t0 = skipTo(p, 100, 101);
  assert.equal(beatAt(p, 101 - t0), 1);
  assert.equal(beatAt(p, 101 - skipTo(p, t0, 101)), 2);
  assert.equal(awardLine('banked', 12), '12 balls banked');
  assert.equal(awardLine('unknown', 3), '');
});

// ---- the server ------------------------------------------------------------------------------------------------------
test('crew: the Rat who pressed buy is credited, a rejoin and a save keep it, an old save reads zeros', () => {
  const { crew } = makeCrew({ cash: 1e6, day: 2 });
  const rob = seat(crew, 'Rob'), sam = seat(crew, 'Sam');
  crew.startShift();
  assert.ok(crew.buy(rob, 'washer'));
  assert.ok(crew.buy(sam, 'shoes') || crew.buy(sam, 'helpers'));
  const r = spentOn(crew.spendByName, 'Rob', crew.day);
  assert.equal(r.n, 1);
  assert.ok(r.cash > 0);
  const saved = JSON.parse(JSON.stringify(crew.toSave()));
  const { crew: back } = makeCrew(saved);
  assert.deepEqual(back.spendByName.Rob.run, crew.spendByName.Rob.run);
  const { crew: old } = makeCrew({ cash: 5, day: 3 });
  assert.deepEqual(old.spendByName, {});
  assert.deepEqual(spentRun(old.spendByName, 'Rob'), { cash: 0, n: 0 });
});

test('crew: leaders on the timer, one badge event, and the bell\'s callouts name every Rat', () => {
  const { crew, run } = makeCrew({ cash: 1e6, day: 2 });
  const rob = seat(crew, 'Rob'), sam = seat(crew, 'Sam'), kim = seat(crew, 'Kim');
  crew.startShift();
  for (const m of crew.mats) m.next = 1e9;
  crew.buy(rob, 'washer');
  sam.shift.picked = 50; kim.shift.cooked = 9;
  crew.flush();
  run(LEADER_SECS + 0.1);
  assert.equal(crew.badges.picked, sam.id);
  assert.equal(crew.badges.cooked, kim.id);
  assert.equal(crew.badges.spent, rob.id);
  const ev = crew.flush().ev.filter(e => e.t === 'badge');
  assert.equal(ev.length, 3);
  assert.equal(crew.snapshot().badges.picked, sam.id);
  run(LEADER_SECS + 0.1);
  assert.equal(crew.flush().ev.filter(e => e.t === 'badge').length, 0, 'no news without a change');
  run(40);
  assert.equal(crew.phase, 'report');
  const c = crew.report.callouts;
  assert.equal(c.length, 3);
  assert.deepEqual(new Set(c.map(x => x.name)), new Set(['Rob', 'Sam', 'Kim']));
  assert.equal(c[0].title, 'BIG SPENDER');
});


// fb4 answers (owner): keep the crown for the most badges (the report lane had offered it as the next step) and the
// "SHOWED UP" callout. The crown is cosmetic: first in a Rat's row over their head and in the crew list.
test('the crown: the Rat with the most badges (two or more, a clear lead, a crew of two or more)', async () => {
  const { crownOf, rowOf, rowIcons, CROWN } = await import('../web/js/badgerules.js');
  const L = { picked: 'a', carted: 'a', cooked: 'b' };
  assert.equal(crownOf(L, 2), 'a');
  assert.deepEqual(rowOf(L, 'a', 2), ['crown', 'carted', 'picked']);
  assert.ok(rowIcons(L, 'a', 2).startsWith(CROWN)); assert.ok(!rowIcons(L, 'b', 2).includes(CROWN));
  assert.equal(crownOf(L, 1), null, 'solo: no crown');
  assert.equal(crownOf({ picked: 'a', cooked: 'b' }, 3), null, 'one badge each: nobody leads');
  assert.equal(crownOf({ picked: 'a', carted: 'a', cooked: 'b', hosed: 'b' }, 3), null, 'a tie at the top: nobody');
  assert.equal(crownOf({}, 4), null);
  const src = (await import('node:fs')).readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.match(src, /o\.badges\?\.set\(rowOf\(/, 'over a mate\'s head');
  assert.match(src, /rowIcons\(crew\.badges, p\.id/, 'in the crew list');
});

test('the "SHOWED UP" callout stays for a Rat with nothing else', async () => {
  const { callouts } = await import('../web/js/beatrules.js');
  const out = callouts([{ id: 'a', name: 'A', banked: 5 }, { id: 'b', name: 'B', banked: 0 }]);
  assert.ok(out.some(c => c.title === 'SHOWED UP'));
});
