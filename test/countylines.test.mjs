// fb4-bugfix (the story lane's finds, design/fb4-story.md): two County lines said what the game doesn't do.
//   1. A hazard bagged in the Site 13 retainer's patch pays ×4 (INSPECT2.PAY), but the feed said "Inspected: triple!".
//   2. The inspector's ALERT said "... Yard!", but his patch is on the hose's ground, short of the kerb.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIM, WASH } from '../web/js/sim.js';
import { MAP } from '../web/js/map.js';
import { INSPECT, HAZ, hazbagLine, inspectAlertAt, inspectPatch, secondPatch, inHazZone } from '../web/js/county.js';
import { INSPECT2 } from '../web/js/landmarks.js';
import { wordCount } from '../web/js/say.js';
import { Crew } from '../server/crew.mjs';
import county from '../server/venues/county.mjs';

function countyCrew() {
  const clock = { t: 1_000_000 };
  const crew = new Crew('CL4B', { venue: 4, day: 20, venueDay: 1, up: { shed: 1, cart: 1 } }, { shiftSecs: 420, seed: 4, now: () => clock.t, modules: [county] });
  const p = crew.join('R0'); crew.connect(p); p.x = 20; p.z = 9;
  crew.startShift();
  for (const m of crew.mats) m.next = 1e9;
  return { crew, p };
}
const hazAt = (crew, x, z) => { const b = crew.addBall({ x, y: SIM.BALL_R, z, vx: 0, vy: 0, vz: 0, kind: 'hazard' }); b.rest = true; b.hands = true; b.hazAt = crew.custT ?? 0; return b; };

test('the hazard bag line names the multiplier the server paid: ×3 is triple, the retainer\'s ×4 is quadruple', () => {
  assert.equal(hazbagLine('You', { insp: true, pay: INSPECT.PAY }), 'You bagged a hazard. Inspected: triple!');
  assert.equal(hazbagLine('Ana', { insp: true, pay: INSPECT2.PAY, team: true }), 'Ana bagged a hazard (team job). Inspected: quadruple!');
  assert.equal(hazbagLine('You', {}), 'You bagged a hazard. Zoning approves.');
  assert.equal(hazbagLine('You', { insp: true, pay: 7 }), 'You bagged a hazard. Inspected: ×7!');
});

for (const [label, pay, extra] of [['the regular inspector', INSPECT.PAY, {}], ['the Site 13 retainer', INSPECT2.PAY, { site13: true }]]) {
  test(`a bag in ${label}'s patch: the event carries ×${pay}, the line says it, and the bank paid it`, () => {
    const { crew, p } = countyCrew();
    const st = crew.mods.state('county'), S = WASH.STATION;
    const inside = hazAt(crew, S.x, S.z - 30), outside = hazAt(crew, S.x - 40, S.z - 30);
    st.ins = { x: inside.x, z: inside.z, r: INSPECT.R, left: 30, secs: 45, bagged: 0, n: 1, pay, ...extra };
    inside.wetUntil = outside.wetUntil = crew.custT + 99;
    crew.events = [];
    const c0 = crew.stats.hazCash ?? 0;
    p.x = inside.x; p.z = inside.z; assert.ok(crew.pickup(p, inside.id));
    const inPay = crew.stats.hazCash - c0, c1 = crew.stats.hazCash;
    p.x = outside.x; p.z = outside.z; assert.ok(crew.pickup(p, outside.id));
    const outPay = crew.stats.hazCash - c1;
    const ev = crew.events.find(e => e.t === 'hazbag' && e.id === inside.id);
    assert.equal(ev.pay, pay);
    assert.ok(Math.abs(inPay / outPay - pay) < 0.15, `paid ×${pay}: ${inPay} vs ${outPay}`);
    assert.match(hazbagLine('You', ev), pay === INSPECT2.PAY ? /quadruple/ : /triple/);
    assert.equal(crew.events.find(e => e.t === 'hazbag' && e.id === outside.id).pay, undefined, 'outside his patch: no multiplier');
  });
}

test('the ALERT puts him on the ground, never a Yard, in 8 words or fewer, and his patch really is short of the kerb', () => {
  assert.equal(inspectAlertAt(11.3, -42.2), 'Inspector on the near middle ground!');
  for (const [x, z] of [[-50, -10], [0, -100], [50, -150]]) {
    const line = inspectAlertAt(x, z);
    assert.doesNotMatch(line, /yard/i); assert.ok(wordCount(line) <= 8, line);
  }
  // his patch centres on a hazard (or the anchors on the hose's ground), and hazards only land short of the kerb
  const st = { x: WASH.STATION.x, z: WASH.STATION.z };
  const hz = [];
  for (let x = -60; x <= 120; x += 7) for (let z = -120; z <= 0; z += 7) if (inHazZone(x, z, st)) hz.push({ x, z });
  assert.ok(hz.length > 20 && hz.every(h => h.x < MAP.KERB_X - HAZ.KERB_PAD + 1e-9));
  const first = inspectPatch(hz);
  assert.ok(first.x < MAP.KERB_X, 'the first patch is short of the kerb');
  for (let h = 0; h < 8; h++) assert.ok(secondPatch([], first, h).x < MAP.KERB_X, 'the second visit\'s anchor is short of the kerb');
  assert.ok(INSPECT.CENTRE.x < MAP.KERB_X);
});
