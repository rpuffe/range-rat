// Golf Ball Slots: the rules (web/js/slots/rules.js) and the server module (server/venues/slots.mjs). The pay
// table's exact return, the stakes and limits, that a spin is charged once and paid once (at the stop or at the
// bell), that cash never goes below zero, that saves load both ways, and that the game's own rng is never touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Crew } from '../server/crew.mjs';
import { MODULES, checkModule } from '../server/venues/index.mjs';
import slotsMod, { blockOf, draw, stakesOf } from '../server/venues/slots.mjs';
import { SLOTS, SYMBOLS, STRIP, STOPS, PAYS, PAY_BY_ID, LIMITS, TIMING, LINES, BIG_X, payOf, resultOf, returnOf, oddsOf, drawStops, stopsFor,
  nice, stakesFor, topChipMax, capFor, houseCap, spinBlock, near, pushOut, teased, stopAt, spinSecs, reelAt } from '../web/js/slots/rules.js';
import { MAP } from '../web/js/map.js';
import { VENUE_RULES, clampToField } from '../web/js/sim.js';
import { createViews } from '../web/js/views/registry.js';
import { CORNER, SHACK, TOYS, TOY_R } from '../web/js/cabin.js';

const S = Object.fromEntries(SYMBOLS.map((s, i) => [s, i]));

// ---------------------------------------------------------------- the pay table

test('the house stays ahead: the exact return is between 90% and 94%', () => {
  const { rtp, hit, n } = returnOf();
  assert.equal(n, 8000, '20 stops on three reels');
  assert.ok(rtp >= 0.90 && rtp <= 0.94, `the return is ${(rtp * 100).toFixed(3)}%`);
  assert.ok(rtp < 1, 'never a money printer');
  assert.ok(hit > 0.25 && hit < 0.45, `a pull pays something ${(hit * 100).toFixed(1)}% of the time`);
  // The number the notes and the PR quote. Change the pay table and this line together.
  assert.equal(rtp, 0.92075);
});

test('the return check really catches a generous edit', () => {
  const generous = PAYS.map(p => (p.id === 'gold1' ? { ...p, x: 3 } : p));
  assert.ok(returnOf(STRIP, generous).rtp >= 1, 'one gold ball paying 3 would hand out more than it takes');
  const loose = [...STRIP]; loose[1] = S.gold;
  assert.ok(returnOf(loose).rtp > 0.94, 'and so would a second gold ball on the strip');
});

test('the strip is what the notes say, and every symbol can line up', () => {
  const count = s => STRIP.filter(x => x === S[s]).length;
  assert.deepEqual(SYMBOLS.map(count), [6, 4, 3, 3, 2, 1, 1]);
  assert.equal(STOPS, 20);
  for (let i = 0; i < STOPS; i++) assert.notEqual(STRIP[i], STRIP[(i + 1) % STOPS], 'no symbol sits next to itself');
  const odds = oddsOf();
  assert.equal(odds.jackpot, 1, 'the jackpot is one result in 8,000');
  assert.deepEqual(odds, { jackpot: 1, mowe: 1, clip: 8, dog: 27, gold2: 57, fries: 27, bucket: 64, ball: 216, gold1: 1083, ball2: 1404 });
  for (const p of PAYS) assert.ok(stopsFor(p.id), p.id);
  assert.equal(resultOf(stopsFor('none')), null);
});

test('the line pays the best row that fits, once', () => {
  assert.equal(payOf(S.gold, S.gold, S.gold).id, 'jackpot');
  assert.equal(payOf(S.gold, S.ball, S.gold).id, 'gold2');
  assert.equal(payOf(S.ball, S.gold, S.ball).id, 'gold1', 'a gold ball beats the pair of range balls beside it');
  assert.equal(payOf(S.ball, S.ball, S.fries).id, 'ball2');
  assert.equal(payOf(S.fries, S.ball, S.ball).id, 'ball2', 'anywhere on the line');
  assert.equal(payOf(S.ball, S.ball, S.ball).id, 'ball');
  assert.equal(payOf(S.bucket, S.bucket, S.dog), null, 'two of anything else pays nothing');
  assert.equal(payOf(S.mowe, S.mowe, S.mowe).x, 100);
  for (const p of PAYS) { assert.ok(p.x >= 1 && Number.isInteger(p.x)); assert.equal(PAY_BY_ID[p.id], p); assert.ok(p.text && p.note); }
  assert.ok(PAY_BY_ID.jackpot.x >= BIG_X && PAY_BY_ID.gold1.x < BIG_X);
});

test('the draw is the machine\'s own: repeatable, even across the strip, and it pays what the table says', () => {
  assert.deepEqual(drawStops(99, 5), drawStops(99, 5));
  assert.notDeepEqual([drawStops(99, 5), drawStops(99, 6), drawStops(99, 7)], [drawStops(100, 5), drawStops(100, 6), drawStops(100, 7)]);
  const seen = [0, 1, 2].map(() => new Array(STOPS).fill(0));
  let paid = 0;
  const N = 400_000;
  for (let n = 1; n <= N; n++) {
    const st = drawStops(0xfeed, n);
    st.forEach((s, r) => { assert.ok(Number.isInteger(s) && s >= 0 && s < STOPS); seen[r][s]++; });
    paid += resultOf(st)?.x ?? 0;
  }
  for (const reel of seen) for (const c of reel) assert.ok(Math.abs(c / N - 1 / STOPS) < 0.003, 'every stop is as likely as the next');
  assert.ok(Math.abs(paid / N - returnOf().rtp) < 0.03, `400,000 pulls returned ${(paid / N * 100).toFixed(2)}%`);
});

// ---------------------------------------------------------------- stakes, limits, timing

test('stakes are three rising chips that grow with the venue', () => {
  assert.deepEqual([0.4, 1, 1.9, 2, 4.9, 5, 99, 100, 2500].map(nice), [1, 1, 1, 2, 2, 5, 50, 100, 2000]);
  let prev = 0;
  for (const unit of [0, 3, 60, 300, 3000, 18000, 75000, 325000, 5e6]) {
    const k = stakesFor(unit);
    assert.equal(k.length, 3);
    assert.ok(k[0] >= 1 && k[0] < k[1] && k[1] < k[2], `${unit}: ${k}`);
    for (const v of k) assert.ok(Number.isInteger(v));
    assert.ok(k[2] >= prev, 'a bigger venue never has a smaller top chip'); prev = k[2];
    assert.equal(capFor(k), k[2] * LIMITS.CAP_X);
  }
  assert.deepEqual(stakesFor(NaN), [1, 2, 5]);
});

test('one rule says why a Rat cannot pull', () => {
  const ok = { phase: 'shift', fit: true, near: true, busy: false, cool: false, stake: 20, cash: 20, staked: 0, spins: 0, cap: 120 };
  assert.equal(spinBlock(ok), null);
  assert.equal(spinBlock({ ...ok, phase: 'report' }), 'closed');
  assert.equal(spinBlock({ ...ok, fit: false }), 'unfit');
  assert.equal(spinBlock({ ...ok, near: false }), 'far');
  assert.equal(spinBlock({ ...ok, busy: true }), 'busy');
  assert.equal(spinBlock({ ...ok, cool: true }), 'cool');
  assert.equal(spinBlock({ ...ok, cash: 19.99 }), 'cash');
  assert.equal(spinBlock({ ...ok, staked: 100 }), null, 'the last chip that fits');
  assert.equal(spinBlock({ ...ok, staked: 101 }), 'cap');
  assert.equal(spinBlock({ ...ok, spins: LIMITS.SPINS }), 'cap');
  assert.equal(spinBlock({ ...ok, stake: undefined }), 'stake');
  assert.equal(spinBlock({ ...ok, cash: NaN }), 'cash');
  assert.equal(spinBlock({ ...ok, house: 100, houseCap: 120 }), null);
  assert.equal(spinBlock({ ...ok, house: 101, houseCap: 120 }), 'cap', 'the crew\'s own limit');
  assert.equal(houseCap([1, 2, 5], 1), 30); assert.equal(houseCap([1, 2, 5], 4), 120); assert.equal(houseCap([1, 2, 5], 40), 180); assert.equal(houseCap([1, 2, 5], NaN), 30);
});

test('the reels stop one at a time, a matching pair holds the third, and a drum never runs backwards', () => {
  const plain = stopsFor('none'), tease = stopsFor('ball2');
  assert.ok(TIMING.STOP[0] < TIMING.STOP[1] && TIMING.STOP[1] < TIMING.STOP[2]);
  let sawTease = 0;
  for (let a = 0; a < STOPS; a++) for (let b = 0; b < STOPS; b++) {
    const st = [a, b, 0];
    assert.equal(teased(st), STRIP[a] === STRIP[b]);
    assert.equal(spinSecs(st), TIMING.STOP[2] + (teased(st) ? TIMING.TEASE : 0) + TIMING.SETTLE);
    if (teased(st)) sawTease++;
  }
  assert.ok(sawTease > 0);
  assert.ok(spinSecs(tease) <= 5, 'a pull is never long');
  for (const st of [plain, tease, stopsFor('jackpot')]) for (let k = 0; k < 3; k++) {
    let prev = -Infinity;
    for (let t = 0; t <= spinSecs(st) + 0.2; t += 0.01) {
      const v = reelAt(st, k, t);
      assert.ok(v >= prev - 1e-9, 'forwards only'); prev = v;
      if (t >= stopAt(st, k)) assert.equal(v, st[k], 'it rests on its stop');
    }
  }
});

test('the machine stands on Rat Corner\'s paving, inside the field, clear of the cabin and its toys', () => {
  assert.ok(SLOTS.x > CORNER.PLAZA.x0 + 1 && SLOTS.x < CORNER.PLAZA.x1 - 1 && SLOTS.z <= CORNER.PLAZA.z1 && SLOTS.z > CORNER.PLAZA.z0);
  assert.ok(SLOTS.z < MAP.FIELD.zMax && SLOTS.z - SLOTS.REACH + 0.6 > 0, 'a Rat can stand in front of it');
  assert.ok(SLOTS.x + 1.2 < SHACK.PORCH.x0, 'west of the cabin\'s porch');
  for (const t of Object.values(TOYS)) assert.ok(Math.hypot(t.x - SLOTS.x, t.z - SLOTS.z) > TOY_R + SLOTS.REACH, 'no toy shares its prompt');
  assert.ok(Math.hypot(CORNER.x - SLOTS.x, CORNER.z - SLOTS.z) > 3, 'clear of the fountain');
  assert.equal(SLOTS.FROM, 1); assert.equal(slotsMod.venue, 1);
  assert.ok(near({ x: SLOTS.x, z: SLOTS.z - 1.5 }) && !near({ x: SLOTS.x, z: SLOTS.z - 4 }));
});

test('the words say what the machine is and never name a button', () => {
  assert.match(LINES.small, /Fairway Holdings is not responsible for outcomes/);
  const all = JSON.stringify(LINES) + LINES.pull('', '$5') + LINES.busy('Pat') + LINES.win('x', '$1') + LINES.feedBig('Pat', 'X', '$1') + LINES.feedJackpot('Pat', '$1') + LINES.row('$1', '$2');
  assert.ok(!/[ⒶⒷⓍⓎ]|\bRT\b|\bLT\b|D-pad|Space\b/.test(all));
  assert.match(LINES.row('$1,200', '$950'), /\$1,200 in, \$950 out/);
});

test('the jackpot can never buy a promotion: at every venue and on the endless range it is at most half the next fee', () => {
  assert.equal(topChipMax(50000), 125); assert.equal(topChipMax(undefined), Infinity);
  for (const unit of [1, 300, 1500, 1e5, 1e7, 1e9]) for (const fee of [50000, 600000, 3e6, 12.5e6]) {
    const k = stakesFor(unit, topChipMax(fee));
    assert.ok(k[2] * PAY_BY_ID.jackpot.x <= fee * LIMITS.FEE_X, `unit ${unit}, fee ${fee}: ${k}`);
    assert.ok(k[0] < k[1] && k[1] < k[2]);
  }
  assert.deepEqual(stakesFor(1e9, 2), [1, 2, 5], 'never fewer than three chips');
  // The real crews: every venue, a bare one and one with every price upgrade the save can carry, and the endless range.
  const seen = [];
  for (let venue = 1; venue <= 5; venue++) for (const extra of [{}, { commendations: 10, up: { price: 9, premium: 9, wash: 9 } }, ...(venue === 5 ? [{ endless: true }] : [])]) {
    const crew = new Crew('FEE' + venue, { day: 30, venue, venueDay: 3, cash: 1e9, garyDay: 99, ...extra }, { seed: 7, modules: [slotsMod] });
    const k = stakesOf(crew), fee = VENUE_RULES[Math.min(5, venue + 1)].fee;
    assert.ok(k[2] * PAY_BY_ID.jackpot.x <= fee * LIMITS.FEE_X, `venue ${venue}: a $${k[2] * 200} jackpot against a $${fee} fee`);
    assert.ok(k[0] >= 1 && k[0] < k[1] && k[1] < k[2]);
    seen.push(k[2]);
  }
  assert.ok(seen.at(-1) > seen[0] * 50, 'and the chips still grow with the venue');
});

test('the cabinet is solid to a Rat on foot, and nobody can be stuck in it', () => {
  const { hx, front } = SLOTS.SOLID;
  for (let x = SLOTS.x - 2; x <= SLOTS.x + 2; x += 0.07) for (let z = SLOTS.z - 2; z <= MAP.FIELD.zMax; z += 0.07) {
    const p = { x, z }, was = { x, z }, inside = Math.abs(x - SLOTS.x) < hx && z > SLOTS.z - front;
    assert.equal(pushOut(p), inside);
    if (!inside) { assert.deepEqual(p, was); continue; }
    clampToField(p, { venue: 1 });
    assert.equal(pushOut(p), false, 'one push, and the field\'s own clamp does not put them back');
    assert.ok(Math.hypot(p.x - x, p.z - z) <= Math.max(hx, front) + 1e-9, 'moved to the nearest edge');
    assert.ok(near(p) || Math.abs(p.x - SLOTS.x) === hx, 'still at the machine');
  }
  const centre = { x: SLOTS.x, z: SLOTS.z }; pushOut(centre);
  assert.ok(Math.abs(Math.abs(centre.x - SLOTS.x) - hx) < 1e-9 || centre.z === SLOTS.z - front, 'a Rat who lands dead centre is stood beside it');
  assert.ok(near({ x: SLOTS.x, z: SLOTS.z - front }), 'the lever is in reach from the front edge');
  assert.equal(pushOut(null), false);
});

// ---------------------------------------------------------------- the server module

const AT = { x: SLOTS.x, z: SLOTS.z - 1.4 };
function crewWith(save = {}, { names = ['Pat'], modules = [slotsMod], seed = 7, salt = 0xfeed } = {}) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('SLOT', { day: 6, venue: 1, venueDay: 3, cash: 1000, garyDay: 99, mowe: { tame: true, encore: true, pack: true }, ...save }, { shiftSecs: 420, seed, now: () => clock.t, modules });
  const rats = names.map(n => { const p = crew.join(n); crew.connect(p); return p; });
  crew.startShift();
  for (const p of rats) { p.x = AT.x; p.z = AT.z; }
  const st = () => crew.mods.state('slots');
  st().salt = salt;   // the seeded draw; a live crew (salt null) draws from node:crypto
  const heard = [];
  const drain = () => { heard.push(...crew.events.filter(e => e.t === 'slots' && !heard.includes(e))); };
  const run = secs => { for (let i = 0; i < Math.round(secs * 20); i++) { clock.t += 50; crew.tick(0.05); drain(); } };
  const send = (p, a) => { clock.t += 300; crew.input(p, { a: [{ t: 'slots', ...a }] }); drain(); };
  const spins = p => st().by.get(p.name)?.spins ?? 0;
  const pull = (p, i = 0, n = spins(p)) => send(p, { k: 'spin', i, n });
  const rig = id => { st().rig = stopsFor(id); };
  const events = k => heard.filter(e => !k || e.k === k);
  return { crew, rats, clock, st, run, send, pull, rig, events, spins };
}

test('the module is a well-formed venue module from the Range Club on, and the saucer is still last', () => {
  checkModule(slotsMod);
  assert.ok(MODULES.includes(slotsMod));
  assert.notEqual(MODULES.at(-1), slotsMod);
  assert.equal(MODULES.filter(m => m.id === 'slots').length, 1);
});

test('there is no machine at the Muni: nothing is sent and a pull does nothing', () => {
  const { crew, rats: [p], pull, run, events } = crewWith({ venue: 0, venueDay: 2 });
  pull(p); run(4);
  assert.equal(crew.snapshot().mods?.slots, undefined);
  assert.equal(crew.cash, 1000);
  assert.deepEqual(events(), []);
});

test('a pull is charged at once, turns for its time, and a loss pays nothing', () => {
  const { crew, rats: [p], st, pull, run, rig, events } = crewWith();
  const [small] = st().stakes;
  rig('none'); pull(p);
  assert.equal(crew.cash, 1000 - small, 'charged before the reels turn');
  const snap = crew.snapshot().mods.slots;
  assert.deepEqual(snap.k, st().stakes); assert.equal(snap.s.by, p.id); assert.deepEqual(snap.s.r, stopsFor('none'));
  assert.deepEqual(snap.p, { [p.id]: [small, 1] });
  run(spinSecs(stopsFor('none')) - 0.2);
  assert.ok(st().spin, 'still turning');
  run(0.4);
  assert.equal(st().spin, null);
  assert.equal(crew.cash, 1000 - small);
  assert.equal(events('end').length, 1); assert.equal(events('end')[0].pay, undefined);
  assert.equal(crew.snapshot().mods.slots.s, undefined);
  assert.deepEqual(crew.snapshot().mods.slots.l.r, stopsFor('none'));
});

test('a win is paid when the reels stop, exactly once, and only into the bank', () => {
  const { crew, rats: [p], st, pull, run, rig, events } = crewWith();
  const [, mid] = st().stakes, before = { stats: crew.stats.cash, shift: p.shift.cash, banked: crew.stats.banked };
  rig('bucket'); pull(p, 1);
  run(spinSecs(stopsFor('bucket')) - 0.2);
  assert.equal(crew.cash, 1000 - mid, 'not before the reels stop');
  run(6);
  assert.equal(crew.cash, 1000 - mid + mid * 8);
  const end = events('end');
  assert.equal(end.length, 1);
  assert.deepEqual({ id: end[0].id, x: end[0].x, pay: end[0].pay, stake: end[0].stake, big: end[0].big }, { id: 'bucket', x: 8, pay: mid * 8, stake: mid, big: undefined });
  assert.equal(crew.stats.cash, before.stats, 'not the shift\'s earnings');
  assert.equal(p.shift.cash, before.shift, 'not the Rat\'s career');
  assert.equal(crew.stats.banked, before.banked, 'not a ball');
  assert.equal(st().in, mid); assert.equal(st().out, mid * 8);
});

test('the jackpot pays 200 chips, is told to the whole crew, and is counted', () => {
  const { crew, rats: [p], st, pull, run, rig, events } = crewWith();
  const top = st().stakes[2];
  rig('jackpot'); pull(p, 2); run(6);
  assert.equal(crew.cash, 1000 - top + top * 200);
  assert.equal(events('end')[0].id, 'jackpot'); assert.equal(events('end')[0].big, 1); assert.equal(events('end')[0].name, 'Pat');
  assert.equal(st().jp, 1);
  assert.deepEqual(slotsMod.toSave(crew, st()), { n: 1, jp: 1 });
});

test('cash never goes below zero: a chip the crew cannot afford is refused', () => {
  const { crew, rats: [p], st, pull, run, events } = crewWith({ cash: 0 });
  crew.cash = st().stakes[0] - 0.01;
  pull(p); run(1);
  assert.equal(crew.cash, st().stakes[0] - 0.01);
  assert.equal(st().spin, null); assert.equal(events('spin').length, 0);
  assert.deepEqual(events('no').map(e => e.why), ['cash']);
  crew.cash = st().stakes[0];
  pull(p);
  assert.equal(crew.cash, 0, 'the last dollar can go');
  assert.ok(crew.cash >= 0);
});

test('each Rat has a limit for the shift, in chips staked and in pulls, and the machine says so', () => {
  const { crew, rats: [p, q], st, pull, run, rig, events } = crewWith({ cash: 1e9 }, { names: ['Pat', 'Quinn'] });
  const top = st().stakes[2], cap = capFor(st().stakes);
  for (let i = 0; i < LIMITS.CAP_X + 2; i++) { rig('none'); pull(p, 2); run(4); }
  assert.equal(st().by.get('Pat').staked, cap, 'six top chips and no more');
  assert.equal(events('spin').length, LIMITS.CAP_X);
  assert.ok(events('no').some(e => e.id === p.id && e.why === 'cap'));
  assert.equal(blockOf(crew, st(), p, 0), 'cap', 'not even the small chip');
  assert.equal(blockOf(crew, st(), q, 2), null, 'the limit is each Rat\'s own');
  for (let i = 0; i < LIMITS.SPINS + 3; i++) { rig('none'); pull(q, 0); run(4); }
  assert.equal(st().by.get('Quinn').spins, LIMITS.SPINS);
  assert.equal(blockOf(crew, st(), q, 0), 'cap');
  assert.ok(st().by.get('Quinn').staked < cap, 'the pull limit bit first');
  assert.equal(st().in, cap + LIMITS.SPINS * st().stakes[0]);
  void top;
});

test('the limit is by name: leaving and coming back does not reset it', () => {
  const { crew, rats: [p], st, pull, run, rig } = crewWith({ cash: 1e9 });
  for (let i = 0; i < LIMITS.CAP_X; i++) { rig('none'); pull(p, 2); run(4); }
  crew.disconnect?.(p);
  const again = crew.join('Pat'); crew.connect(again);
  again.x = AT.x; again.z = AT.z;
  assert.equal(blockOf(crew, st(), again, 2), 'cap');
});

test('a new name is not a new limit: the crew as a whole stakes one limit for each Rat clocked in', () => {
  const { crew, rats: [p], st, pull, run, rig, events } = crewWith({ cash: 1e9 });
  const cap = capFor(st().stakes);
  for (let i = 0; i < LIMITS.CAP_X; i++) { rig('none'); pull(p, 2); run(4); }
  crew.disconnect?.(p); p.online = 0;
  const alias = crew.join('Pat2'); crew.connect(alias); alias.x = AT.x; alias.z = AT.z;
  assert.equal(st().by.get('Pat2'), undefined, 'a fresh record by name');
  rig('none'); pull(alias, 0); run(4);
  assert.equal(st().in, cap, 'but the crew\'s limit for one seat is spent');
  assert.ok(events('no').some(e => e.id === alias.id && e.why === 'cap'));
  // A second Rat really clocking in raises it by one Rat's worth, and it never falls back.
  p.online = 1;
  rig('none'); pull(alias, 2); run(4);
  assert.equal(st().in, cap + st().stakes[2]);
  assert.equal(st().seats, 2);
  p.online = 0;
  assert.equal(blockOf(crew, st(), alias, 2), null);
});

test('a live crew draws from the secure source: no salt, and every stop as likely as the next', () => {
  const live = crewWith({}, { salt: null });
  assert.equal(slotsMod.init(live.crew, undefined).salt, null, 'nothing a Rat could work out from the reels');
  live.pull(live.rats[0]);
  assert.ok(live.st().spin.stops.every(s => Number.isInteger(s) && s >= 0 && s < STOPS));
  const seen = [0, 1, 2].map(() => new Array(STOPS).fill(0)), N = 60_000, st = { salt: null, n: 0 };
  let paid = 0;
  for (let i = 0; i < N; i++) { const r = draw(st); r.forEach((s, k) => seen[k][s]++); paid += resultOf(r)?.x ?? 0; }
  for (const reel of seen) for (const c of reel) assert.ok(Math.abs(c / N - 1 / STOPS) < 0.006);
  assert.ok(Math.abs(paid / N - returnOf().rtp) < 0.12, `60,000 live pulls returned ${(paid / N * 100).toFixed(1)}%`);
  assert.deepEqual(draw({ salt: 5, n: 3 }), drawStops(5, 3), 'a salted machine (the tests) draws the seeded stream');
  const snap = JSON.stringify(live.crew.snapshot().mods.slots);
  assert.ok(!/salt/.test(snap));
});

test('a message sent twice, a held button and a second Rat cannot start a second spin', () => {
  const { crew, rats: [p, q], st, send, pull, run, rig, events, clock } = crewWith({}, { names: ['Pat', 'Quinn'] });
  const small = st().stakes[0];
  rig('none');
  send(p, { k: 'spin', i: 0, n: 0 });
  send(p, { k: 'spin', i: 0, n: 0 });
  assert.equal(events('spin').length, 1); assert.equal(crew.cash, 1000 - small);
  pull(q, 0);
  assert.equal(events('spin').length, 1, 'one spin at a time');
  run(4);
  send(p, { k: 'spin', i: 0, n: 0 });
  assert.equal(events('spin').length, 1, 'the old number is stale for good');
  assert.equal(crew.cash, 1000 - small);
  // A flood inside the rate limit: only the first is even read.
  rig('none'); clock.t += 300;
  crew.input(p, { a: [{ t: 'slots', k: 'spin', i: 0, n: 1 }] });
  for (let i = 0; i < 20; i++) { clock.t += 5; crew.input(p, { a: [{ t: 'slots', k: 'spin', i: 0, n: 1 }, { t: 'slots', k: 'spin', i: 0, n: 2 }] }); }
  run(4);
  assert.equal(st().by.get('Pat').spins, 2);
  assert.equal(crew.cash, 1000 - 2 * small);
  for (const bad of [{ k: 'spin', i: 3, n: 2 }, { k: 'spin', i: -1, n: 2 }, { k: 'spin', i: 0.5, n: 2 }, { k: 'spin', i: '0', n: 2 }, { k: 'spin', i: 0 }, { k: 'pay' }, { k: 'rig', id: 'jackpot' }, {}]) send(p, bad);
  run(4);
  assert.equal(st().by.get('Pat').spins, 2, 'nonsense is ignored');
  assert.equal(st().rig, null, 'and the rig is the dev server\'s only');
});

test('only a Rat on their feet at the machine may pull', () => {
  const { crew, rats: [p], st, pull, events } = crewWith();
  p.x = SLOTS.x; p.z = SLOTS.z - SLOTS.REACH - 0.5;
  pull(p); assert.equal(st().spin, null, 'too far');
  p.z = AT.z; p.down = 2;
  pull(p); assert.equal(st().spin, null, 'flat on their back');
  p.down = 0;
  pull(p); assert.ok(st().spin);
  assert.equal(events('spin').length, 1);
  assert.equal(crew.cash, 1000 - st().stakes[0]);
});

test('the bell settles a spin that is still turning: paid once, never again, and it is on the report', () => {
  const { crew, rats: [p], st, pull, run, rig, events } = crewWith();
  const mid = st().stakes[1];
  rig('clip'); pull(p, 1);
  run(0.5);
  assert.ok(st().spin);
  crew.endShift();
  assert.equal(st().spin, null);
  assert.equal(crew.cash, 1000 - mid + mid * 40);
  assert.equal(events('end').length, 0);   // the bell's own events are read below
  const end = crew.events.filter(e => e.t === 'slots' && e.k === 'end');
  assert.equal(end.length, 1); assert.equal(end[0].why, 'bell'); assert.equal(end[0].pay, mid * 40);
  const day = crew.events.filter(e => e.t === 'slots' && e.k === 'day');
  assert.deepEqual(day.map(e => [e.in, e.out]), [[mid, mid * 40]], 'the report card is told what went in and what came out');
  assert.ok(!(crew.report.rows ?? []).some(r => /Slots/.test(r.text)), 'but not as a module row: those are for the events');
  assert.equal(slotsMod.reportRows, undefined);
  const bank = crew.cash;
  run(10);
  assert.equal(crew.cash, bank, 'no second payment after the bell');
  pull(p, 0);
  assert.equal(crew.cash, bank, 'and the machine is shut until morning');
  assert.equal(blockOf(crew, st(), p, 0), 'closed');
});

test('a bell with nothing turning pays nothing, and a shift nobody played leaves no row', () => {
  const { crew, st } = crewWith();
  crew.endShift();
  assert.equal(crew.cash >= 1000, true);
  assert.deepEqual(crew.events.filter(e => e.t === 'slots'), []);
});

test('a new morning starts every Rat\'s limit afresh and keeps the count of pulls', () => {
  const { crew, rats: [p], st, pull, run, rig } = crewWith();
  rig('none'); pull(p); run(4);
  crew.endShift();
  crew.startShift();
  p.x = AT.x; p.z = AT.z;
  assert.equal(st().by.size, 0); assert.equal(st().in, 0);
  assert.equal(st().n, 1);
  assert.equal(blockOf(crew, st(), p, 0), null);
});

test('saves load both ways: an old save has never pulled, and the save holds one small key', () => {
  const old = crewWith({ mods: undefined });
  assert.equal(old.st().n, 0); assert.equal(old.st().jp, 0);
  assert.equal(old.crew.toSave().mods?.slots, undefined, 'nothing is written until someone pulls');
  old.rig('none'); old.pull(old.rats[0]); old.run(4);
  const save = JSON.parse(JSON.stringify(old.crew.toSave()));
  assert.deepEqual(save.mods.slots, { n: 1, jp: 0 });
  const back = crewWith({ ...save, venue: 1 });
  assert.equal(back.st().n, 1);
  for (const junk of [null, 7, 'x', [], { n: -4, jp: 'lots' }, { n: 1.5 }, { __proto__: { n: 9 } }]) {
    const c = crewWith({ mods: { slots: junk } });
    assert.ok(Number.isInteger(c.st().n) && c.st().n >= 0 && Number.isInteger(c.st().jp) && c.st().jp >= 0, JSON.stringify(junk));
  }
  // A build without the module carries the key through untouched.
  const without = new Crew('SLOT', { day: 6, venue: 1, cash: 5, mods: { slots: { n: 12, jp: 1 } } }, { seed: 7, modules: [] });
  assert.deepEqual(without.toSave().mods.slots, { n: 12, jp: 1 });
});

test('the same seed draws the same reels, the count carries on from the save, and the game\'s rng is never touched', () => {
  const play = (pulls, save = {}) => {
    const c = crewWith(save, { names: ['Pat', 'Quinn'] });
    const seen = [];
    for (let i = 0; i < pulls; i++) { c.pull(c.rats[0]); seen.push(c.st().spin?.stops.join()); c.run(5); }
    if (!pulls) c.run(5 * 8);
    return { seen, next: c.crew.rng(), n: c.st().n };
  };
  const a = play(8), b = play(8), idle = play(0);
  assert.deepEqual(a.seen, b.seen);
  assert.ok(new Set(a.seen).size > 3, 'and they are not all the same');
  assert.equal(a.next, idle.next, 'eight pulls drew nothing from crew.rng');
  const later = play(3, { mods: { slots: { n: 5, jp: 0 } } });
  assert.deepEqual(later.seen, a.seen.slice(5), 'a restart never replays the morning\'s results');
  for (const f of ['../server/venues/slots.mjs', '../web/js/slots/rules.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
    assert.ok(!/\.rng\b|Math\.random/.test(src), f);
  }
});

test('only Interact pulls: the use button is never the machine\'s, so a click or a trigger cannot spend cash', () => {
  const src = readFileSync(new URL('../web/js/views/slots.js', import.meta.url), 'utf8');
  const api = src.slice(src.indexOf('const api = {'), src.indexOf('// For scripts'));
  assert.ok(/^\s+interact\(\)/m.test(api));
  assert.ok(!/^\s+(use|release)\s*\(/m.test(api), 'no use() and no release() on the view');
  assert.ok(/prompt\(btn, ibtn\) \{[^\n]*LINES\.pull\(ibtn,/.test(api), 'and the prompt names Interact');
  // The registry hands a press no view took to the next thing the button does.
  const views = createViews({}, [{ id: 'slots', venue: 1, create: () => ({ prompt: () => 'x', interact: () => true }) }]);
  views.onSnapshot({ venue: 1 });
  assert.equal(views.use(false), false); assert.equal(views.interact(), true);
});

test('crew.mjs, sim.js and main.js do not know the machine exists, and the Shack\'s shop is untouched', () => {
  for (const f of ['../server/crew.mjs', '../web/js/sim.js', '../web/js/main.js', '../web/js/shack/rules.js', '../server/venues/shack.mjs'])
    assert.ok(!/slots\/|slots\.m?js|['"]slots['"]/.test(readFileSync(new URL(f, import.meta.url), 'utf8')), f);
});
