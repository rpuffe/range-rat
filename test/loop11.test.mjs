// Loop 11 (after the round 10 review): polish quick wins, the Muni/Club gaps, the first-boss lockout, solo tuning.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Crew } from '../server/crew.mjs';

test('A M5: the end card rows are each Rat\'s whole game, kept by name across saves', () => {
  const clock = { t: 1e6 };
  const crew = new Crew('L11A', { venue: 5, day: 17, venueDay: 1, careerByName: { Ann: { banked: 500, cash: 9000, knockdowns: 4, days: 16 } } }, { seed: 3, now: () => clock.t });
  const a = crew.join('Ann'), b = crew.join('Bo'); crew.connect(a); crew.connect(b);
  crew.startShift(); a.shift.banked = 7; a.shift.cash = 100; crew.endShift(false);
  assert.deepEqual(crew.careerByName.Ann, { banked: 507, cash: 9100, knockdowns: 4, days: 17 });
  assert.equal(crew.careerByName.Bo.days, 1, 'an online Rat who banked nothing still worked the day');
  const again = new Crew('L11B', crew.toSave(), { seed: 3, now: () => clock.t });
  assert.equal(again.careerByName.Ann.banked, 507, 'saved and restored');
  const c = again.join('Ann'); again.connect(c); again.startShift(); again.endShift(true);
  assert.equal(again.report.ending.careers[c.id].banked, 507, 'the ending report carries the whole game');
});

test('A M6: a clean-enough day that failed the gauge says so in the stamp', async () => {
  const { targetStamp } = await import('../web/js/bvtext.js');
  assert.equal(targetStamp({ hit: false, clean: 0.58, need: 0.35, gauge: 0.43, gaugeOk: false }), 'DAILY TARGET MISSED: the gauge fell');
  assert.equal(targetStamp({ hit: false, clean: 0.2, need: 0.35, gauge: 0.43, gaugeOk: false }), 'DAILY TARGET MISSED');
  assert.equal(targetStamp({ hit: true }), 'DAILY TARGET HIT');
});

test('A M4: an event beam shrinks away as the camera comes close, gone inside 1.4 m', async () => {
  const { beamFade, BEAM_FADE } = await import('../web/js/beamfade.js');
  assert.equal(beamFade({ x: 0, z: 0 }, 0.5, 0), 0, 'the camera inside the beam: gone');
  assert.equal(beamFade({ x: 0, z: 0 }, 10, 0), 1, 'far: full');
  const mid = beamFade({ x: 0, z: 0 }, (BEAM_FADE.NEAR + BEAM_FADE.FAR) / 2, 0); assert.ok(mid > 0.4 && mid < 0.6);
  assert.equal(beamFade(null, 0, 0), 1);
  const fs = await import('node:fs');
  for (const v of ['happyhour', 'goldrush', 'tourney'])
    assert.match(fs.readFileSync(new URL(`../web/js/views/${v}.js`, import.meta.url), 'utf8'), /beamFade\(ctx\.camera\?\.position/, v);
});

test('C #5: a rejoin mid-event names the event, in at most 8 words', async () => {
  const { joinLine, liveEventLine } = await import('../web/js/joinline.js');
  const { wordCount } = await import('../web/js/say.js');
  assert.equal(liveEventLine({ mower: { kind: 'boss', phase: 'hunt' } }), "MOW-E's loose!");
  assert.equal(liveEventLine({ mods: { happyhour: { on: true } } }), "Happy Hour's on!");
  assert.equal(liveEventLine({ mods: { goldrush: { pips: '110' } } }), 'Gold Rush on!');
  assert.equal(liveEventLine({ mods: { tourney: { flight: { pips: '1' } } } }), "Tournament's on!");
  assert.equal(liveEventLine({}), 'Pick up balls.');
  for (const c of [{ day: 16, mower: { kind: 'boss', phase: 'hunt' } }, { day: 9, mods: { tourney: { flight: { pips: '1' } } } }, { day: 4, gary: { phase: 'warn' } }])
    assert.ok(wordCount(joinLine(c, 240)) <= 8, joinLine(c, 240));
});

test('A M3: the Stretch waits for Gary\'s visit to end', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../server/venues/stadium.mjs', import.meta.url), 'utf8');
  assert.match(src, /const busy = [^\n]*crew\.gary\?\.phase === 'warn' \|\| crew\.gary\?\.phase === 'drive'/);
  const { stretchDue, STRETCH } = await import('../web/js/stadium.js');
  assert.equal(stretchDue({ left: STRETCH.AT - 1, busy: true }), false);
  assert.equal(stretchDue({ left: STRETCH.AT - 1, busy: false }), true);
});

test('A M2: on a Club Gary day the Gold Rush is done a minute before his warn', async () => {
  const { RUSH, rushTime } = await import('../web/js/goldrush.js');
  assert.equal(RUSH.GARY_PAD, 60);
  const at = rushTime('club', 420, [], 180); assert.ok(at + RUSH.SECS <= 180 - 60 + 1e-9, String(at));
});

test('Muni day 2 gets a one-ball mini rush at T-2:30 (two at 3P+), with its own ALERT; never on a Gary day', async () => {
  const { RUSH, RUSH_MINI_ALERT, rushDay, miniN } = await import('../web/js/goldrush.js');
  const { wordCount } = await import('../web/js/say.js');
  assert.equal(rushDay({ venue: 0, day: 2, venueDay: 2 }), 'mini');
  assert.equal(rushDay({ venue: 0, day: 2, venueDay: 2, gary: true }), null);
  assert.equal(rushDay({ venue: 0, day: 1, venueDay: 1 }), null, 'day 1 stays quiet');
  assert.ok(wordCount(RUSH_MINI_ALERT) <= 8);
  for (const [n, want] of [[1, 1], [2, 1], [4, 2]]) {
    assert.equal(miniN(n), want);
    const clock = { t: 1e6 };
    const crew = new Crew('MINI', { day: 2, venue: 0, venueDay: 1 }, { seed: 7, now: () => clock.t });
    for (let i = 0; i < n; i++) { const p = crew.join('R' + i); crew.connect(p); }
    crew.startShift();
    let drop = null;
    for (let i = 0; i < 430 * 20 && crew.phase === 'shift' && !drop; i++) {
      clock.t += 50; for (const p of crew.players.values()) p.seenAt = clock.t; crew.tick(0.05);
      drop = crew.events.find(e => e.t === 'rush' && e.phase === 'drop') ?? null; crew.events = [];
    }
    assert.ok(drop, `${n}P: the mini rush drops`);
    assert.equal(drop.mini, true); assert.equal(drop.n, want, `${n}P balls`);
    assert.ok(Math.abs(crew.shiftT - (crew.shiftSecs - (RUSH.FULL - RUSH.MINI.AT))) < 1, `${n}P at T-2:30: ${crew.shiftT}`);
  }
});

test('B #2: solo Tiered needs 2 good days, not 3; 2P+ and the other venues unchanged', async () => {
  const { printCard } = await import('../web/js/goals.js');
  assert.equal(printCard(2, 1).need.reviews, 2);
  assert.equal(printCard(2, 2).need.reviews, 3);
  assert.equal(printCard(2, 4).need.reviews, 3);
  assert.equal(printCard(1, 1).need.reviews, 3, 'the Club solo unchanged');
});
