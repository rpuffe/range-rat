// The drinking game: the pure rules (web/js/drinks/rules.js) and the server module (server/venues/drinks.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Crew } from '../server/crew.mjs';
import { MODULES, checkModule } from '../server/venues/index.mjs';
import drinksMod from '../server/venues/drinks.mjs';
import { LIMITS, RULES, RULE_BY_ID, WHY, SAFETY_LINE, cleanSaved, createState, toSaved, canDrink, take, takeAll, targets, offer, choose, hold, resolve,
  tally, cleanTally, setSitOut, sittingOut, stepPick, takeLine, dragonStart, dragonEgg, dragonGone, dragonDone, dragonTouch } from '../web/js/drinks/rules.js';

const P = (id, name = id, online = true) => ({ id, name, online });
const CREW3 = [P('a', 'Ann'), P('b', 'Bo'), P('c', 'Cy')];
const on = saved => createState({ on: true, ...saved });

// ---------------------------------------------------------------- the rule table

test('the rule set is short, mixed, and every rule has its words', () => {
  assert.ok(RULES.length >= 6 && RULES.length <= 8, 'six to eight rules: a couch remembers them without the card');
  assert.equal(new Set(RULES.map(r => r.id)).size, RULES.length);
  assert.ok(RULES.filter(r => r.kind === 'take').length >= 3 && RULES.filter(r => r.kind === 'give').length >= 2);
  assert.ok(RULE_BY_ID.dragon, 'the dragon is a rule');
  for (const gone of ['burnt', 'perfect', 'wash', 'shack', 'ping', 'mowe']) assert.equal(RULE_BY_ID[gone], undefined, `${gone}: nothing done in a corner is a rule`);
  for (const r of RULES) { assert.ok(['take', 'give'].includes(r.kind)); assert.ok(r.text.length <= 60, r.id); assert.ok(WHY[r.id], `${r.id} has a banner reason`); }
});
test('the words say sip or drink, never an amount, and the safety line is there', () => {
  const all = [...RULES.map(r => r.text), ...Object.values(WHY), SAFETY_LINE, takeLine('flat', 'You'), takeLine('flat', 'Ann'), takeLine('jackpot', 'You', 'Bo'), takeLine('garyfail', 'You')].join(' | ');
  assert.doesNotMatch(all, /\bshots?\b|\bchug|\bfinish your|\bdown your|\bdouble\b|\boz\b|\bml\b|\bpint|\d/i);
  assert.match(SAFETY_LINE, /responsibly/i); assert.match(SAFETY_LINE, /water/i);
  assert.equal(takeLine('flat', 'You'), 'You take a sip'); assert.equal(takeLine('flat', 'Ann'), 'Ann takes a sip');
  assert.equal(takeLine('jackpot', 'You', 'Bo'), 'Bo gives you a sip'); assert.equal(takeLine('jackpot', 'Alex', 'You'), 'You give Alex a sip'); assert.equal(takeLine('jackpot', 'Cy', 'Bo'), 'Bo gives Cy a sip');
});
test('the hidden place is never named', () => {
  for (const f of ['web/js/drinks/rules.js', 'web/js/views/drinks.js', 'server/venues/drinks.mjs'])
    assert.doesNotMatch(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), /mouse|ratsq/i, f);
});

test('the view is HTML only: no three, so no meshes and no draw calls', () => {
  const src = readFileSync(new URL('../web/js/views/drinks.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /from ['"]three['"]|THREE\.|ctx\.scene/);
});

test('the picker stands still while Corporate CCTV is open (it steps its cameras with the same buttons)', () => {
  const src = readFileSync(new URL('../web/js/views/drinks.js', import.meta.url), 'utf8');
  assert.match(src, /if \(!doc\.querySelector\('\.cctv\.on'\)\) pick\(/);
  assert.match(readFileSync(new URL('../web/js/cctv.js', import.meta.url), 'utf8'), /el\.className = 'cctv'[\s\S]*classList\.add\('on'\)/, 'cctv.js still marks itself this way');
});

// ---------------------------------------------------------------- off, and old saves

test('off by default: an old save (no key), junk, or anything but on: true loads off', () => {
  for (const raw of [undefined, null, 7, 'yes', [], {}, { on: 1 }, { on: 'true' }, { out: 'x' }]) assert.equal(cleanSaved(raw).on, false);
  assert.deepEqual(cleanSaved({ on: true, out: ['Ann', 'Ann', 5, '', '__proto__', 'x'.repeat(40)] }), { on: true, out: ['Ann'] });
  assert.equal(toSaved(createState()), undefined, 'nothing to keep: the save has no key at all');
  assert.deepEqual(toSaved(on({ out: ['Bo'] })), { on: true, out: ['Bo'] });
});
test('with the mode off no rule fires', () => {
  const st = createState();
  assert.equal(take(st, 'flat', CREW3[0], 100), null);
  assert.equal(takeAll(st, 'garyfail', CREW3, 100), null);
  assert.equal(offer(st, 'jackpot', CREW3[0], CREW3, 100, () => 0), null);
  assert.deepEqual(resolve(st, CREW3, 999), []); assert.deepEqual(tally(st), []);
});

// ---------------------------------------------------------------- take, and the caps

test('a take names the Rat, then holds them off for GAP seconds', () => {
  const st = on();
  assert.deepEqual(take(st, 'flat', CREW3[0], 100), { k: 'sip', rule: 'flat', id: 'a' });
  assert.equal(take(st, 'air', CREW3[0], 100 + LIMITS.GAP - 1), null, 'too soon');
  assert.ok(take(st, 'flat', CREW3[1], 101), 'another Rat is not held off');
  assert.ok(take(st, 'air', CREW3[0], 100 + LIMITS.GAP));
  assert.equal(take(st, 'jackpot', CREW3[2], 500), null, 'a give rule is not a take');
  assert.equal(take(st, 'nope', CREW3[2], 500), null);
});
test('the per-shift cap stops the sips', () => {
  const st = on();
  let n = 0;
  for (let t = 0; t < 100 * LIMITS.GAP; t += LIMITS.GAP) if (take(st, 'flat', CREW3[0], t)) n++;
  assert.equal(n, LIMITS.CAP);
  assert.equal(canDrink(st, CREW3[0], 1e9), false); assert.equal(canDrink(st, CREW3[1], 1e9), true);
});
test('a crew rule lands on everyone who can drink, in one moment', () => {
  const st = on({ out: ['Cy'] });
  take(st, 'flat', CREW3[0], 90);
  assert.deepEqual(takeAll(st, 'garyfail', CREW3, 100), { k: 'sip', rule: 'garyfail', ids: ['b'] }, 'Ann was just told, Cy sits out');
  assert.equal(takeAll(st, 'garyfail', CREW3, 101), null, 'nobody left: no moment');
});

// ---------------------------------------------------------------- give, the picker and its fallback

test('a give opens an offer aimed at a random other Rat; unpicked, that Rat drinks', () => {
  const st = on();
  const o = offer(st, 'jackpot', CREW3[0], CREW3, 100, () => 0.99);
  assert.deepEqual(o, { k: 'give', n: 1, by: 'a', to: 'c', rule: 'jackpot', secs: LIMITS.PICK_SECS });
  assert.deepEqual(resolve(st, CREW3, 100 + LIMITS.PICK_SECS - 0.1), [], 'still picking');
  assert.deepEqual(resolve(st, CREW3, 100 + LIMITS.PICK_SECS), [{ k: 'sip', rule: 'jackpot', id: 'c', by: 'a', n: 1 }]);
  assert.deepEqual(tally(st), [{ name: 'Ann', took: 0, gave: 1 }, { name: 'Cy', took: 1, gave: 0 }]);
});
test('the giver can pick anyone else who can drink, never themselves', () => {
  const st = on();
  offer(st, 'jackpot', CREW3[0], CREW3, 100, () => 0);
  assert.equal(choose(st, 'a', 'a', CREW3, 101), false);
  assert.equal(choose(st, 'a', 'zz', CREW3, 101), false);
  assert.equal(choose(st, 'b', 'c', CREW3, 101), false, 'Bo has nothing in hand');
  assert.equal(choose(st, 'a', 'c', CREW3, 101), true);
  assert.equal(resolve(st, CREW3, 200)[0].id, 'c');
});
test('a pick who can no longer drink is drawn again; with nobody left the give is dropped', () => {
  const st = on();
  offer(st, 'jackpot', CREW3[0], CREW3, 100, () => 0);   // aimed at Bo
  take(st, 'flat', CREW3[1], 101);                     // Bo is told to drink meanwhile
  assert.deepEqual(resolve(st, CREW3, 108, () => 0), [{ k: 'sip', rule: 'jackpot', id: 'c', by: 'a', n: 1 }]);
  const two = [CREW3[0], CREW3[1]], s2 = on();
  offer(s2, 'jackpot', two[0], two, 100, () => 0);
  take(s2, 'flat', two[1], 100);
  assert.deepEqual(resolve(s2, two, 100), [{ k: 'pass', by: 'a', n: 1 }]);
  assert.deepEqual(tally(s2), [{ name: 'Bo', took: 1, gave: 0 }], 'a dropped give is not counted as given');
});
test('solo Rats never get a give-out, and a give to the only other Rat goes at once', () => {
  const st = on();
  assert.equal(offer(st, 'jackpot', CREW3[0], [CREW3[0]], 100), null);
  assert.equal(offer(st, 'jackpot', CREW3[0], [CREW3[0], P('b', 'Bo', false)], 100), null, 'an offline mate is nobody');
  const o = offer(st, 'jackpot', CREW3[0], CREW3.slice(0, 2), 100);
  assert.equal(o.secs, 0); assert.equal(resolve(st, CREW3.slice(0, 2), 100)[0].id, 'b');
});
test('gives are paced: one in hand, a gap and a per-shift cap', () => {
  const st = on();
  assert.ok(offer(st, 'jackpot', CREW3[0], CREW3, 100, () => 0));
  assert.equal(offer(st, 'chest', CREW3[0], CREW3, 100, () => 0), null, 'one in hand');
  resolve(st, CREW3, 200);
  assert.equal(offer(st, 'chest', CREW3[0], CREW3, 100 + LIMITS.GIVE_GAP - 1, () => 0), null, 'the gap');
  let n = 1;
  for (let t = 1000; t < 1000 + 50 * 200; t += 200) { if (offer(st, 'chest', CREW3[0], CREW3, t, () => 0)) n++; resolve(st, CREW3, t + 50); st.shift.takes.clear(); }
  assert.equal(n, LIMITS.GIVE_CAP);
});
test('a giver who cannot pick yet holds the clock, but not for ever', () => {
  const st = on();
  offer(st, 'jackpot', CREW3[0], CREW3, 100, () => 0);
  for (let t = 100; t <= 120; t += 0.5) assert.equal(hold(st, 'a', t), true);
  assert.deepEqual(resolve(st, CREW3, 120 + LIMITS.PICK_SECS - 0.1), [], 'the pick clock started over when they came back');
  assert.equal(resolve(st, CREW3, 120 + LIMITS.PICK_SECS).length, 1);
  const s2 = on();
  offer(s2, 'jackpot', CREW3[0], CREW3, 100, () => 0);
  for (let t = 100; t <= 400; t += 0.5) hold(s2, 'a', t);
  assert.equal(resolve(s2, CREW3, 100 + LIMITS.HOLD_MAX + LIMITS.PICK_SECS).length, 1, 'bounded');
  assert.equal(hold(s2, 'a', 500), false, 'nothing in hand');
  const s3 = on();
  offer(s3, 'jackpot', CREW3[0], CREW3.slice(0, 2), 100);
  assert.equal(hold(s3, 'a', 100), false, 'a give with one taker has nothing to pick');
});
test('the bell hands over what is still in hand', () => {
  const st = on();
  offer(st, 'jackpot', CREW3[0], CREW3, 100, () => 0);
  assert.equal(resolve(st, CREW3, 100.5, () => 0, true)[0].id, 'b');
});

// ---------------------------------------------------------------- sitting out

test('a Rat sitting out is never named and never earns one, and the others play on', () => {
  const st = on();
  assert.equal(setSitOut(st, 'Bo', true), true); assert.equal(sittingOut(st, 'Bo'), true);
  assert.equal(take(st, 'flat', CREW3[1], 100), null);
  assert.equal(offer(st, 'jackpot', CREW3[1], CREW3, 100), null);
  assert.deepEqual(targets(st, CREW3[0], CREW3, 100).map(p => p.id), ['c']);
  for (let i = 0; i < 20; i++) { const s = on({ out: ['Bo'] }); offer(s, 'jackpot', CREW3[0], CREW3, 100, () => i / 20); assert.equal(resolve(s, CREW3, 200)[0].id, 'c'); }
  assert.ok(take(st, 'flat', CREW3[0], 100), 'the mode is still on for the rest');
  assert.equal(setSitOut(st, 'Bo', false), true); assert.ok(take(st, 'flat', CREW3[1], 100));
  assert.equal(setSitOut(st, '__proto__', true), false);
});
test('sitting out with a give in hand drops it', () => {
  const st = on();
  offer(st, 'jackpot', CREW3[0], CREW3, 100, () => 0);
  setSitOut(st, 'Ann', true);
  assert.deepEqual(resolve(st, CREW3, 200), []);
});

// ---------------------------------------------------------------- the picker and the tally

test('the dragon: no round while off, a pass with no eggs is nothing, a Rat sitting out is not asked', () => {
  const off = createState(); dragonStart(off); assert.equal(off.shift.dragon, null);
  const st = on({ out: ['Cy'] });
  dragonStart(st, CREW3);
  assert.equal(dragonDone(st, CREW3, 100, true), null, 'still dropping');
  assert.equal(dragonDone(st, CREW3, 100), null); assert.equal(st.shift.dragon, null, 'no eggs: closed, silent');
  dragonStart(st, CREW3); dragonEgg(st, 'e1'); dragonEgg(st, 'e2');
  assert.equal(dragonGone(st, 'zz', 'a'), false, 'not an egg');
  assert.equal(dragonGone(st, 'e1', 'a'), true);
  assert.equal(dragonDone(st, CREW3, 100), null, 'Bo has none and an egg is still out');
  dragonGone(st, 'e2');
  assert.deepEqual(dragonDone(st, CREW3, 100), { k: 'sip', rule: 'dragon', ids: ['b'] }, 'Ann has one, Cy sits out');
  assert.deepEqual(tally(st), [{ name: 'Bo', took: 1, gave: 0 }]);
});
test('the dragon: a Rat inside the gap is skipped, and one Rat hogging the eggs saves only themself', () => {
  const st = on();
  take(st, 'flat', CREW3[1], 90);
  dragonStart(st, CREW3); for (const e of ['e1', 'e2', 'e3']) { dragonEgg(st, e); dragonGone(st, e, 'a'); }
  assert.deepEqual(dragonDone(st, CREW3, 100), { k: 'sip', rule: 'dragon', ids: ['c'] });
});
test('the dragon: a touch counts as an egg, and a Rat who joined after the pass is not judged', () => {
  const st = on();
  dragonStart(st, CREW3.slice(0, 2)); dragonEgg(st, 'e1');
  dragonTouch(st, 'a');
  dragonGone(st, 'e1');
  assert.deepEqual(dragonDone(st, CREW3, 100), { k: 'sip', rule: 'dragon', ids: ['b'] }, 'Ann touched one; Cy came late');
});
test('the banner names who drinks, you first', () => {
  assert.equal(takeLine('dragon', ['You', 'Bo']), 'You and Bo take a sip');
  assert.equal(takeLine('dragon', ['Ann', 'Bo', 'Cy']), 'Ann, Bo and Cy take a sip');
  assert.equal(takeLine('dragon', ['Bo']), 'Bo takes a sip');
  assert.equal(takeLine('flat', 'You'), 'You take a sip');
  assert.equal(takeLine('garyfail', ['You', 'Bo']), 'Gary is not happy. Everyone takes a sip');
  assert.equal(takeLine('jackpot', 'Bo', 'You'), 'You give Bo a sip');
  assert.equal(takeLine('jackpot', 'You', 'Bo'), 'Bo gives you a sip');
});
test('the picker steps through the names and wraps', () => {
  assert.equal(stepPick(['b', 'c', 'd'], 'b', 1), 'c'); assert.equal(stepPick(['b', 'c', 'd'], 'd', 1), 'b');
  assert.equal(stepPick(['b', 'c', 'd'], 'b', -1), 'd'); assert.equal(stepPick(['b'], 'b', 1), 'b');
  assert.equal(stepPick(['b', 'c'], 'gone', 1), 'b'); assert.equal(stepPick([], 'b', 1), null);
});
test('the tally from the wire is cleaned', () => {
  assert.deepEqual(cleanTally('x'), []);
  assert.deepEqual(cleanTally([{ name: 'Ann', took: 2.7, gave: -1 }, null, { took: 1 }]), [{ name: 'Ann', took: 2, gave: 0 }]);
});

// ---------------------------------------------------------------- the server module

function crewWith(save = {}, names = ['Ann', 'Bo', 'Cy']) {
  const clock = { t: 1_000_000 };
  const crew = new Crew('SIPS', { day: 6, cash: 5000, ...save }, { shiftSecs: 600, seed: 7, now: () => clock.t, modules: [drinksMod] });
  const rats = names.map(n => { const p = crew.join(n); crew.connect(p); return p; });
  const st = () => crew.mods.state('drinks');
  const act = (p, a) => { clock.t += 500; crew.input(p, { a: [{ t: 'drinks', ...a }] }); };
  const run = secs => { for (let i = 0; i < secs * 20; i++) { clock.t += 50; crew.tick(0.05); } };
  const mine = () => crew.events.filter(e => e.t === 'drinks');
  return { crew, rats, clock, st, act, run, mine };
}

test('the module is plugged in with one line and has a valid shape', () => {
  assert.ok(MODULES.includes(drinksMod)); checkModule(drinksMod); assert.equal(drinksMod.venue, 0);
});
test('server: off by default, and off means no events, no snapshot and no save key', () => {
  const { crew, rats, run, mine } = crewWith();
  crew.startShift();
  crew.knockDown(rats[0]); crew.events.push({ t: 'gasp', id: rats[1].id }, { t: 'verdict', fails: 3 });
  drinksMod.ping(crew, crew.mods.state('drinks'), { by: rats[0].id }, { prize: 'jackpot', n: 0, cart: { driver: rats[1].id } });
  run(1);
  assert.deepEqual(mine(), []);
  assert.equal(crew.snapshot().mods?.drinks, undefined);
  assert.equal(crew.toSave().mods?.drinks, undefined);
});
test('server: an old save loads with the mode off; a saved mode and sit-outs come back', () => {
  assert.equal(new Crew('OLDS', { v: 6, day: 9, cash: 10 }, { seed: 1 }).mods.state('drinks').on, false);
  const { crew, rats, act, st } = crewWith();
  act(rats[0], { k: 'on', v: true }); act(rats[1], { k: 'out', v: true });
  assert.equal(st().on, true);
  const save = JSON.parse(JSON.stringify(crew.toSave()));
  assert.deepEqual(save.mods.drinks, { on: true, out: ['Bo'] });
  const back = new Crew('SIPS', save, { seed: 7, modules: [drinksMod] }).mods.state('drinks');
  assert.equal(back.on, true); assert.ok(back.out.has('Bo'));
});
test('server: anyone can turn it on, everyone is told, and the snapshot says so', () => {
  const { crew, rats, act, mine } = crewWith();
  act(rats[1], { k: 'on', v: true });
  assert.deepEqual(mine(), [{ t: 'drinks', k: 'on', v: true, by: rats[1].id }]);
  assert.deepEqual(crew.snapshot().mods.drinks, { on: 1 });
  act(rats[2], { k: 'out', v: true });
  assert.deepEqual(crew.snapshot().mods.drinks, { on: 1, out: [rats[2].id] });
  act(rats[0], { k: 'on', v: 'yes' });
  assert.equal(crew.snapshot().mods?.drinks, undefined, 'anything but true turns it off');
});
test('server: flattened by a ball, MOW-E or Gary is your sip; by a crewmate\'s cart or knife it is theirs', () => {
  const { crew, rats, act, mine, clock } = crewWith();
  act(rats[0], { k: 'on', v: true }); crew.startShift(); crew.events.length = 0;
  crew.knockDown(rats[0]);
  assert.deepEqual(mine().at(-1), { t: 'drinks', k: 'sip', rule: 'flat', id: rats[0].id });
  rats[0].down = 0; crew.knockDown(rats[0]);
  assert.equal(mine().length, 1, 'not twice inside the gap');
  crew.knockDown(rats[1], 'mower');
  assert.deepEqual(mine().at(-1), { t: 'drinks', k: 'sip', rule: 'flat', id: rats[1].id });
  clock.t += LIMITS.GAP * 1000; rats[1].down = 0;
  crew.knockDown(rats[1], 'gary');
  assert.equal(mine().at(-1).rule, 'flat'); assert.equal(mine().length, 3);
  crew.carts.push({ i: 0, driver: rats[2].id, x: rats[0].x, z: rats[0].z });
  rats[0].down = 0;
  crew.knockDown(rats[0], 'cart');
  assert.deepEqual(mine().at(-1), { t: 'drinks', k: 'sip', rule: 'wreck', id: rats[2].id }, 'the driver drinks, not the Rat on the grass');
  // The knife, through the game's own input, on a Rat whose pocket spills (the knock, the spawns and the grime all
  // land between the swing and the hook).
  clock.t += LIMITS.GAP * 1000;
  for (const r of rats) { r.down = 0; r.hand = 'hands'; }
  crew.perks.knife = true;
  rats[0].pocket = 5; rats[0].pocketW = 5;
  rats[0].x = rats[1].x + Math.sin(rats[1].yaw ?? 0) * 0.8; rats[0].z = rats[1].z + Math.cos(rats[1].yaw ?? 0) * 0.8;
  rats[2].x = rats[1].x + 40;
  const before = crew.events.length;
  crew.input(rats[1], { a: [{ t: 'knife' }] });
  const swing = crew.events.slice(before).find(e => e.t === 'knife');
  if (swing?.id !== rats[0].id) { rats[0].x = rats[1].x - Math.sin(rats[1].yaw ?? 0) * 0.8; rats[0].z = rats[1].z - Math.cos(rats[1].yaw ?? 0) * 0.8; clock.t += 60000; crew.input(rats[1], { a: [{ t: 'knife' }] }); }
  assert.ok(crew.events.filter(e => e.t === 'spawn').length >= 2, 'the pocket spilled');
  assert.deepEqual(mine().at(-1), { t: 'drinks', k: 'sip', rule: 'wreck', id: rats[1].id });
  crew.knockDown(rats[2], 'customer');
  assert.notEqual(mine().at(-1).id, rats[2].id, 'a lounger off the Upper Deck is no rule');
  const n = mine().length; rats[2].down = 0;
  crew.knockDown(rats[2], 'knife');
  assert.equal(mine().length, n, 'a knockdown with no swing behind it names nobody');
});
test('server: events from the rest of the game are read once each, across flushes', () => {
  const { crew, rats, act, run, mine } = crewWith();
  act(rats[0], { k: 'on', v: true }); crew.startShift(); run(0.1);
  crew.events.push({ t: 'gasp', id: rats[1].id });   // pushed after the module's tick (the ball loop runs later in a tick)...
  const out = crew.flush().ev;                       // ...and flushed before its next one
  assert.equal(out.filter(e => e.t === 'drinks' && e.k === 'sip').length, 0);
  run(0.1);
  assert.deepEqual(mine().filter(e => e.k === 'sip'), [{ t: 'drinks', k: 'sip', rule: 'air', id: rats[1].id }]);
  run(1);
  assert.equal(mine().filter(e => e.k === 'sip').length, 1, 'once');
  crew.events.push({ t: 'washed', by: rats[0].id, id: 'gnome' }, { t: 'shack', k: 'in', id: rats[0].id });   // rules once, not now
  run(0.1);
  assert.equal(mine().filter(e => e.k === 'give').length, 0);
});
test('server: a give is offered, the pick is taken, and the picked Rat drinks when the time is up', () => {
  const { crew, rats, act, run, mine, st } = crewWith();
  act(rats[0], { k: 'on', v: true }); crew.startShift(); crew.events.length = 0;
  st().rand = () => 0;
  crew.events.push({ t: 'chest', by: rats[0].id, fee: 9 });
  run(0.1);
  const o = mine().find(e => e.k === 'give');
  assert.deepEqual({ by: o.by, to: o.to, rule: o.rule, secs: o.secs }, { by: rats[0].id, to: rats[1].id, rule: 'chest', secs: LIMITS.PICK_SECS });
  assert.equal(crew.snapshot().mods.drinks.g[0].to, rats[1].id);
  act(rats[0], { k: 'to', id: rats[2].id });
  assert.equal(crew.snapshot().mods.drinks.g[0].to, rats[2].id);
  act(rats[1], { k: 'to', id: rats[0].id });           // not Bo's to aim
  run(LIMITS.PICK_SECS);
  assert.deepEqual(mine().find(e => e.k === 'sip'), { t: 'drinks', k: 'sip', rule: 'chest', id: rats[2].id, by: rats[0].id, n: o.n });
  assert.equal(crew.snapshot().mods.drinks.g, undefined);
});
test('server: only a jackpot gives the shooter one; a plain ping, the driver and the kitchen get nothing', () => {
  const { crew, rats, act, mine, st } = crewWith();
  act(rats[0], { k: 'on', v: true }); crew.startShift(); crew.events.length = 0;
  crew.mods.call('ping', { by: rats[0].id }, { prize: 'boost', n: 0, cart: { driver: rats[1].id } });
  assert.equal(mine().length, 0, 'a ping that is no jackpot');
  crew.mods.call('ping', { by: rats[0].id }, { prize: 'jackpot', n: 3, cart: { driver: rats[1].id } });
  assert.deepEqual(mine().map(e => [e.k, e.rule, e.by]), [['give', 'jackpot', rats[0].id]]);
  crew.mods.call('serve', rats[2], { item: 'fries', quality: 'perfect', n: 3 });
  crew.mods.call('serve', rats[2], { item: 'fries', quality: 'burnt', n: 0 });
  assert.equal(mine().length, 1);
  assert.equal(st().shift.pending.length, 1);
});
// The dragon, through the game's own events: the growl, the pass, each egg let go, taken or popped.
test('server: the dragon is announced at the growl, and whoever grabs no egg drinks when the last egg is gone', () => {
  const { crew, rats, act, run, mine } = crewWith();
  act(rats[0], { k: 'on', v: true }); crew.startShift(); crew.events.length = 0;
  const ev = (...e) => { crew.events.push(...e); run(0.1); };
  ev({ t: 'dragonwarn', dir: 1, secs: 5 });
  assert.deepEqual(mine(), [{ t: 'drinks', k: 'dragon' }]);
  crew.eggDrop = { at: 0, drops: [{ t: 1e12 }] };   // the dragon still has an egg to let go
  ev({ t: 'dragon', x: 0, z: 0, dir: 1, secs: 8 });
  assert.equal(mine().length, 1, 'the growl already said it');
  ev({ t: 'spawn', id: 'e1', kind: 'egg' }, { t: 'spawn', id: 'e2', kind: 'egg' }, { t: 'spawn', id: 'b9', kind: 'std' });
  crew.eggDrop = null;
  ev({ t: 'gone', id: 'e1', by: rats[1].id }, { t: 'gone', id: 'b9', by: rats[2].id });
  assert.equal(mine().length, 1, 'an egg is still out, and an ordinary ball is no egg');
  ev({ t: 'gone', id: 'e2', pop: 1 });
  assert.deepEqual(mine().at(-1), { t: 'drinks', k: 'sip', rule: 'dragon', ids: [rats[0].id, rats[2].id] });
  run(2); assert.equal(mine().length, 2, 'once');
});
test('server: standing on an egg the game will not let you pocket still saves you', () => {
  const { crew, rats, act, run, mine } = crewWith();
  act(rats[0], { k: 'on', v: true }); crew.startShift(); crew.events.length = 0;
  for (const r of rats) { r.x = 0; r.z = 0; }
  rats[2].x = 30; rats[0].hand = 'washer';
  crew.events.push({ t: 'dragon' }, { t: 'spawn', id: 'e1', kind: 'egg' });
  crew.balls.set('e1', { id: 'e1', kind: 'egg', x: 0.5, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rest: true, until: crew.now() + 600 });
  crew.eggsOut = 1;
  run(3);
  assert.deepEqual(mine().at(-1), { t: 'drinks', k: 'sip', rule: 'dragon', ids: [rats[2].id] }, 'the two at the egg are safe, washer or not');
});
test('server: everyone with an egg is nobody drinking, said at once; a forced pass with no growl is still announced', () => {
  const { crew, rats, act, run, mine } = crewWith();
  act(rats[0], { k: 'on', v: true }); crew.startShift(); crew.events.length = 0;
  const ev = (...e) => { crew.events.push(...e); run(0.1); };
  ev({ t: 'dragon', x: 0, z: 0, dir: 1, secs: 8 }, ...[1, 2, 3, 4].map(i => ({ t: 'spawn', id: `e${i}`, kind: 'egg' })));
  assert.deepEqual(mine(), [{ t: 'drinks', k: 'dragon' }]);
  ev(...rats.map((r, i) => ({ t: 'gone', id: `e${i + 1}`, by: r.id })));
  assert.deepEqual(mine().at(-1), { t: 'drinks', k: 'safe' }, 'the fourth egg is still out, and it no longer matters');
});
test('server: the bell or turning the mode off drops a dragon round, and with the mode off the dragon is nothing', () => {
  const { crew, rats, act, run, mine, st } = crewWith();
  crew.startShift();
  crew.events.push({ t: 'dragonwarn' }, { t: 'dragon' }, { t: 'spawn', id: 'e1', kind: 'egg' }, { t: 'gone', id: 'e1', pop: 1 }); run(0.2);
  assert.deepEqual(mine(), [], 'off');
  act(rats[0], { k: 'on', v: true });
  crew.events.push({ t: 'dragon' }, { t: 'spawn', id: 'e1', kind: 'egg' }); run(0.1);
  assert.ok(st().shift.dragon);
  crew.endShift(); assert.equal(st().shift.dragon, null);
  assert.equal(crew.events.filter(e => e.t === 'drinks' && e.rule === 'dragon').length, 0, 'nobody drinks for eggs the bell took');
});
test('server: a failed inspection is everyone; a pass is nobody', () => {
  const { crew, rats, act, run, mine } = crewWith();
  act(rats[0], { k: 'on', v: true }); act(rats[2], { k: 'out', v: true }); crew.startShift(); crew.events.length = 0;
  crew.events.push({ t: 'verdict', fails: 1 }); run(0.1);
  assert.equal(mine().length, 0);
  crew.events.push({ t: 'verdict', fails: 2 }); run(0.1);
  assert.deepEqual(mine(), [{ t: 'drinks', k: 'sip', rule: 'garyfail', ids: [rats[0].id, rats[1].id] }]);
});
test('server: a treasure banked is a give, like a chest', () => {
  const { crew, rats, act, run, mine } = crewWith();
  act(rats[0], { k: 'on', v: true }); crew.startShift(); crew.events.length = 0;
  crew.events.push({ t: 'treasure', id: 'ring', phase: 'carried', by: rats[0].id }); run(0.1);
  assert.equal(mine().length, 0);
  crew.events.push({ t: 'treasure', id: 'ring', phase: 'banked', by: rats[0].id, fee: 40 }, { t: 'chest', by: rats[1].id, fee: 9 }); run(0.1);
  assert.deepEqual(mine().map(e => [e.k, e.rule, e.by]), [['give', 'chest', rats[0].id], ['give', 'chest', rats[1].id]]);
});
test('server: solo, nothing is ever given; the hired help never drinks', () => {
  const { crew, rats, act, mine } = crewWith({}, ['Ann']);
  act(rats[0], { k: 'on', v: true }); crew.startShift(); crew.events.length = 0;
  crew.mods.call('ping', { by: rats[0].id }, { prize: 'jackpot', n: 3, cart: {} });
  crew.mods.call('knockDown', { id: 'h0', name: 'Kev', helper: true, online: 1 }, null);
  assert.deepEqual(mine(), []);
  crew.knockDown(rats[0]);
  assert.equal(mine().length, 1, 'a solo Rat still takes their own');
});
test('server: the bell settles gives, the report carries the tally, and the next morning starts clean', () => {
  const { crew, rats, act, st } = crewWith();
  act(rats[0], { k: 'on', v: true }); crew.startShift(); st().rand = () => 0;
  crew.knockDown(rats[2]);
  crew.mods.call('ping', { by: rats[0].id }, { prize: 'jackpot', n: 3, cart: {} });
  crew.endShift();
  assert.deepEqual(crew.snapshot().mods.drinks.t, [{ name: 'Ann', took: 0, gave: 1 }, { name: 'Bo', took: 1, gave: 0 }, { name: 'Cy', took: 1, gave: 0 }]);
  crew.startShift();
  assert.equal(crew.snapshot().mods.drinks.t, undefined); assert.equal(st().shift.takes.size, 0);
});
test('server: turning it off mid-shift drops what was in hand, and nothing fires in the lobby or at the report', () => {
  const { crew, rats, act, run, mine, st } = crewWith();
  act(rats[0], { k: 'on', v: true });
  crew.knockDown(rats[1]);                              // the lobby
  assert.equal(mine().filter(e => e.k === 'sip').length, 0);
  crew.startShift(); crew.events.length = 0;
  crew.mods.call('ping', { by: rats[0].id }, { prize: 'jackpot', n: 3, cart: {} });
  act(rats[1], { k: 'on', v: false });
  run(LIMITS.PICK_SECS + 1);
  assert.equal(mine().filter(e => e.k === 'sip' || e.k === 'pass').length, 0);
  assert.equal(st().shift.pending.length, 0);
});
test('server: off and on again is no way round the caps, and junk kinds do not grow the clock', () => {
  const { crew, rats, act, mine, st, clock } = crewWith();
  act(rats[0], { k: 'on', v: true }); crew.startShift(); crew.events.length = 0;
  crew.knockDown(rats[0]);
  act(rats[1], { k: 'on', v: false }); act(rats[1], { k: 'on', v: true });
  rats[0].down = 0; crew.knockDown(rats[0]);
  assert.equal(mine().filter(e => e.k === 'sip').length, 1, 'still inside the gap');
  const before = st().clock.size;
  for (let i = 0; i < 50; i++) act(rats[0], { k: 'junk' + i });
  assert.equal(st().clock.size, before);
});
test('server: the snapshot lists who a give can go to, so the picker offers nobody the server would refuse', () => {
  const { crew, rats, act, st } = crewWith();
  act(rats[0], { k: 'on', v: true }); crew.startShift(); st().rand = () => 0.99;
  crew.mods.call('ping', { by: rats[0].id }, { prize: 'jackpot', n: 3, cart: {} });
  assert.deepEqual(crew.snapshot().mods.drinks.g[0].ok, [rats[1].id, rats[2].id]);
  crew.knockDown(rats[1]);
  assert.deepEqual(crew.snapshot().mods.drinks.g[0].ok, [rats[2].id]);
});
test('server: two quick picker presses both land, and a wait holds the give', () => {
  const { crew, rats, clock, run, st } = crewWith();
  crew.input(rats[0], { a: [{ t: 'drinks', k: 'on', v: true }] }); crew.startShift(); st().rand = () => 0;
  crew.mods.call('ping', { by: rats[0].id }, { prize: 'jackpot', n: 3, cart: {} });   // aimed at Bo
  crew.input(rats[0], { a: [{ t: 'drinks', k: 'to', id: rats[2].id }] });
  clock.t += 110;
  crew.input(rats[0], { a: [{ t: 'drinks', k: 'to', id: rats[1].id }] });
  assert.equal(crew.snapshot().mods.drinks.g[0].to, rats[1].id, 'the second press 110 ms later is not dropped');
  for (let i = 0; i < 24; i++) { clock.t += 500; crew.input(rats[0], { a: [{ t: 'drinks', k: 'wait' }] }); crew.tick(0.05); }
  assert.equal(st().shift.pending.length, 1, 'twelve seconds in the kitchen: still in hand');
  assert.ok(crew.snapshot().mods.drinks.g[0].left > LIMITS.PICK_SECS - 1);
  run(LIMITS.PICK_SECS + 0.5);
  assert.equal(st().shift.pending.length, 0);
});
test('server: junk actions are swallowed, and the game\'s own dice are never rolled', () => {
  const { crew, rats, act, st } = crewWith();
  for (const a of [{}, { k: 7 }, { k: 'to' }, { k: 'to', id: {} }, { k: 'out' }, { k: 'nope', v: true }]) act(rats[0], a);
  assert.equal(st().on, false);
  const a = crewWith(), b = crewWith();
  a.act(a.rats[0], { k: 'on', v: true }); a.crew.startShift(); b.crew.startShift();
  a.crew.mods.call('ping', { by: a.rats[0].id }, { prize: 'jackpot', n: 3, cart: {} }); a.run(10); b.run(10);
  assert.equal(a.crew.rng(), b.crew.rng(), 'the seeded range is the same range with the mode on');
});
