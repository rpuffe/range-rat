// Wave 4 (trophy lane, design/fb4-trophy.md): the Rat Cabin's trophy shelf. The won set, the shelf, and the server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';
import { BADGES, LEADER_SECS } from '../web/js/badgerules.js';
import { TROPHIES, MAX_TROPHIES, wonAtBell, addTrophies, cleanTrophies, shelfOf, newOnShelf, trophyLine, shelfLayout, shelfKey, SLOT_DZ, ROW_SLOTS, trophyNews, NEWS_SECS, TROPHY_AT } from '../web/js/trophyrules.js';
import { SHACK } from '../web/js/cabin.js';

test('every leader badge has a trophy, and only those', () => {
  assert.deepEqual(Object.keys(TROPHIES).sort(), BADGES.map(b => b.id).sort());
  assert.equal(MAX_TROPHIES, 10);
  for (const t of Object.values(TROPHIES)) { assert.ok(['cup', 'plaque', 'statue'].includes(t.shape)); assert.ok(Number.isInteger(t.c)); }
});

test('won at the bell: every badge held, and Big Spender from the callouts even when the badge was tied', () => {
  assert.deepEqual(wonAtBell({ picked: 'a', cooked: 'b' }, []), ['cooked', 'picked'], 'badge order');
  assert.deepEqual(wonAtBell({}, [{ title: 'BIG SPENDER' }, { title: 'SHOWED UP' }]), ['spent']);
  assert.deepEqual(wonAtBell({}, [{ title: 'YOU BOUGHT 2 UPGRADES' }]), ['spent']);
  assert.deepEqual(wonAtBell({}, [{ title: 'SHOWED UP' }, { title: 'EMPLOYEE OF THE SHIFT' }]), [], 'a ledger award is not a category');
  assert.deepEqual(wonAtBell(undefined, undefined), []);
});

test('a category keeps the day it was first won; it is on the shelf from the next morning, oldest first', () => {
  const won = {};
  assert.deepEqual(addTrophies(won, ['picked', 'cooked'], 3), ['picked', 'cooked']);
  assert.deepEqual(shelfOf(won, 3), [], 'not during the night it was won');
  assert.deepEqual(shelfOf(won, 4), ['cooked', 'picked']);
  assert.deepEqual(newOnShelf(won, 4), ['cooked', 'picked']);
  assert.deepEqual(addTrophies(won, ['picked', 'spent', 'nonsense'], 5), ['spent'], 'a repeat win and junk add nothing');
  assert.equal(won.picked, 3);
  assert.deepEqual(shelfOf(won, 6), ['cooked', 'picked', 'spent'], 'the new one goes on the end, the old ones never move');
  assert.deepEqual(newOnShelf(won, 6), ['spent']);
  assert.deepEqual(newOnShelf(won, 7), [], 'news only on the morning after');
});

test('the saved set is cleaned, and an old save reads empty', () => {
  assert.deepEqual(cleanTrophies(undefined), {});
  assert.deepEqual(cleanTrophies([1, 2]), {});
  assert.deepEqual(cleanTrophies({ picked: 3, cooked: 'x', spent: -1, gold: 2, dived: 2.5 }), { picked: 3 });
});

test('the feed line', () => {
  assert.equal(trophyLine(1), 'A new trophy for the Rat Cabin.');
  assert.equal(trophyLine(3), '3 new trophies for the Rat Cabin.');
});

test('the shelf: one slot per trophy, no empty slots, two rows inside the window, clear of its centre post', () => {
  assert.deepEqual(shelfLayout(0), []);
  assert.equal(shelfLayout(1).length, 1);
  assert.equal(shelfLayout(99).length, MAX_TROPHIES);
  const all = shelfLayout(MAX_TROPHIES);
  assert.deepEqual(all.map(s => s.row), [0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
  assert.equal(new Set(all.map(s => `${s.row}${s.dz}`)).size, all.length, 'no two in one slot');
  const half = (SHACK.WINDOW.z1 - SHACK.WINDOW.z0) / 2;
  for (const dz of SLOT_DZ) {
    assert.ok(Math.abs(dz) >= 0.1, 'clear of the centre post');
    assert.ok(Math.abs(dz) + 0.06 <= half - 0.04, 'inside the frame');
  }
  assert.ok(ROW_SLOTS * 2 >= MAX_TROPHIES);
  // fills from the middle out: the first two sit either side of the post
  assert.deepEqual(shelfLayout(2).map(s => Math.abs(s.dz)), [0.11, 0.11]);
  assert.notEqual(shelfKey(['a'], false), shelfKey(['a'], true));
  assert.notEqual(shelfKey(['a'], false), shelfKey(['a', 'b'], false));
});

// ---- the server ------------------------------------------------------------------------------------------------------
function makeCrew(save = null) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('TRPH', save, { shiftSecs: 30, seed: 9, now: () => clock.t });
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; crew.tick(0.05); } };
  return { crew, clock, run };
}
const seat = (crew, name) => { const p = crew.join(name); crew.connect(p); return p; };

test('crew: the bell records the badges won, the save keeps them, an old save has none', () => {
  const { crew, run } = makeCrew({ cash: 1e6, day: 2 });
  assert.deepEqual(crew.trophies, {});
  assert.equal(crew.snapshot().trophies, undefined);
  const rob = seat(crew, 'Rob'), sam = seat(crew, 'Sam');
  crew.startShift();
  for (const m of crew.mats) m.next = 1e9;
  crew.buy(rob, 'washer');
  sam.shift.picked = 50;
  run(LEADER_SECS + 0.1);
  assert.deepEqual(crew.trophies, {}, 'nothing until the bell');
  run(40);
  assert.equal(crew.phase, 'report');
  assert.deepEqual(crew.trophies, { spent: 2, picked: 2 });
  assert.deepEqual(shelfOf(crew.snapshot().trophies, crew.snapshot().day), [], 'not on the shelf during the report');
  const saved = JSON.parse(JSON.stringify(crew.toSave()));
  assert.deepEqual(saved.trophies, { spent: 2, picked: 2 });
  const { crew: back } = makeCrew(saved);
  assert.deepEqual(shelfOf(back.snapshot().trophies, back.snapshot().day), ['spent', 'picked'], 'the next morning');
  assert.deepEqual(newOnShelf(back.trophies, back.day), ['spent', 'picked']);
  assert.equal(makeCrew({ cash: 5, day: 3 }).crew.toSave().trophies, undefined);
});

test('the morning news: once the window is in, early in the shift, the morning after', () => {
  const won = { picked: 3, cooked: 3, spent: 1 };
  const s = { phase: 'shift', day: 4, shiftT: 2, trophies: won };
  assert.equal(trophyNews(s, 2), 2, 'two new last night');
  assert.equal(trophyNews(s, 1), 0, 'no window yet: no news about a shelf you cannot see');
  assert.equal(trophyNews({ ...s, shiftT: NEWS_SECS + 1 }, 4), 0, 'a late joiner is not told old news');
  assert.equal(trophyNews({ ...s, phase: 'report' }, 4), 0);
  assert.equal(trophyNews({ ...s, day: 5 }, 4), 0);
  assert.equal(trophyNews({ phase: 'shift', day: 4, shiftT: 0 }, 4), 0, 'an old save has none');
  assert.ok(TROPHY_AT.x < SHACK.x0 && TROPHY_AT.z > SHACK.WINDOW.z0 && TROPHY_AT.z < SHACK.WINDOW.z1, 'the beacon is at the window');
});
