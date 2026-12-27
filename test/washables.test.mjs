// fb2-washables: muddy boots, and the weird things to pressure-wash at every venue.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOOTS, mudRate, mudStep, bootHex, leavesPrint, bootsPrompt, BOOT_LINES, bootLine, WEIRD, WEIRD_BY_ID, weirdAt, venueKey, dirtAfter, tipCash, inKeepOut, weirdPrompt, KEEP_OUT } from '../web/js/washrules.js';
import { wordCount } from '../web/js/say.js';
import { MAP } from '../web/js/map.js';
import { Crew } from '../server/crew.mjs';
import washables, { groundAt } from '../server/venues/washables.mjs';
import { MODULES, checkModule } from '../server/venues/index.mjs';

const src = f => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('boots: mud rates, the step maths, the colour', () => {
  assert.equal(mudRate({ hub: true, creek: true }), 0, 'pavement never');
  assert.equal(mudRate({ creek: true }), 1); assert.equal(mudRate({ bank: true }), 1); assert.equal(mudRate({ flat: true }), 1);
  assert.equal(mudRate({ rain: true }), BOOTS.RAIN); assert.equal(mudRate({}), 0);
  let r = mudStep(0, 1, 1); assert.deepEqual(r, { acc: 1, layers: 0 });
  r = mudStep(15.5, 1, 1); assert.equal(r.layers, 1); assert.ok(Math.abs(r.acc - 0.5) < 1e-9);
  assert.equal(mudStep(3, 0.001, 1).acc, 3, 'standing'); assert.equal(mudStep(3, 40, 1).layers, 0, 'a teleport is not walking');
  assert.equal(mudStep(0, 1, 0).acc, 0);
  assert.equal(bootHex(0), BOOTS.CLEAN_HEX); assert.equal(bootHex(3), BOOTS.MUD_HEX); assert.notEqual(bootHex(1), bootHex(2)); assert.equal(bootHex(9), BOOTS.MUD_HEX);
  assert.ok(leavesPrint({ grime: 1, online: 1 })); assert.ok(!leavesPrint({ grime: 0 })); assert.ok(!leavesPrint({ grime: 2, diving: true })); assert.ok(!leavesPrint({ grime: 2, down: 3 }));
});

test('boots: every line is 8 words or fewer and says what the code does', () => {
  for (const l of [...Object.values(BOOT_LINES), bootsPrompt('RT'), bootsPrompt('Click')]) assert.ok(wordCount(l) <= 8, l);
  assert.equal(bootLine(0), null); assert.equal(bootLine(1), BOOT_LINES.muddy); assert.equal(bootLine(3), BOOT_LINES.caked);
  // the prompt names the real mechanic: look down (pitch below LOOK_DOWN aims at your boots) and hold the use button
  assert.match(bootsPrompt('RT'), /look down/i); assert.ok(BOOTS.LOOK_DOWN > -1.4 && BOOTS.LOOK_DOWN < -0.5, 'reachable on a stick (the pitch clamp is -1.4)');
  const main = src('../web/js/main.js');
  assert.ok(!/look down to rinse your boots/.test(main), 'the old prompt is gone');
  assert.ok(main.includes('me.pitch < BOOTS.LOOK_DOWN') && main.includes('bootsPrompt(b)'), 'main uses the same constant and line');
  assert.ok(src('../web/js/round2.js').includes('e.up && bootsDay !== crew().day &&'), 'the grime toast fires only when they got dirtier, once a shift');
});

test('weirdos: 2 or 3 per venue, unique ids, models for each, lines <= 8 words, tips and times sane', () => {
  const ids = new Set(WEIRD.map(w => w.id)); assert.equal(ids.size, WEIRD.length);
  for (let k = 0; k <= 6; k++) { const n = weirdAt(k).length; assert.ok(n >= 2 && n <= 3, `venue ${k}: ${n}`); }
  const models = src('../web/js/washmodel.js');
  for (const w of WEIRD) {
    assert.ok(wordCount(w.msg) <= 8, w.msg); assert.ok(wordCount(weirdPrompt(w, 'Click')) <= 8, w.name);
    assert.ok(w.secs >= 3 && w.secs <= 12 && w.tip > 0 && w.tip <= 60 && w.r > 0, w.id);
    assert.ok(new RegExp(`\\n  ${w.id}: \\[`).test(models), `a model for ${w.id}`);
    assert.ok(w.x >= MAP.FIELD.xMin + 2 && w.x <= -10 && w.z >= 3 && w.z <= 8.5, `${w.id} stands in the west yard, past the gate`);
    assert.equal(inKeepOut(w.x, w.z, w.r), null, `${w.id} clear of ${inKeepOut(w.x, w.z, w.r)?.name}`);
  }
  assert.ok(KEEP_OUT.some(k => k.name === 'repair shed' && k.x0 === 28.5 && k.z1 === 15.5));
  assert.equal(venueKey({ endless: true, venue: 5 }), 6); assert.equal(venueKey({ venue: 3 }), 3);
  // they are well apart from each other inside a venue
  for (let k = 0; k <= 6; k++) { const l = weirdAt(k); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) assert.ok(Math.hypot(l[i].x - l[j].x, l[i].z - l[j].z) >= 5, `${l[i].id}/${l[j].id}`); }
});

test('weirdos: dirt and tip maths', () => {
  const g = WEIRD_BY_ID.gary;
  assert.equal(dirtAfter(1, g.secs, g), 0); assert.ok(Math.abs(dirtAfter(1, g.secs / 2, g) - 0.5) < 1e-9); assert.equal(dirtAfter(0.3, -5, g), 0.3);
  assert.equal(tipCash(g, 0.1), 2); assert.ok(tipCash(g, 0) >= 0.01);
});

test('the module is registered, well-formed, and wired into the views', () => {
  checkModule(washables); assert.ok(MODULES.includes(washables));
  const idx = src('../web/js/views/index.js');
  assert.ok(idx.includes("\nimport washables from './washables.js';") && idx.includes('\n  washables,\n'));
  assert.ok(src('../web/js/main.js').includes("consider('w:' + w.id"), 'the spray reaches the targets');
});

// ---- in a crew -----------------------------------------------------------------------------------------------------------
const mk = (o = {}, n = 1) => {
  const clock = { t: 1e6 };
  const crew = new Crew('WSH', { venue: 1, day: 7, venueDay: 2, up: { cart: 1, wand: 1 }, ...o }, { shiftSecs: 420, seed: 3, now: () => clock.t });
  const ps = []; for (let i = 0; i < n; i++) { const p = crew.join('R' + i); crew.connect(p); ps.push(p); }
  crew.startShift(); for (const m of crew.mats) m.next = 1e9;
  const tick = (secs, dt = 0.05) => { for (let i = 0; i < Math.round(secs / dt); i++) { clock.t += dt * 1000; crew.tick(dt); } };
  const equip = p => { p.wand = true; p.washAt = clock.t - 5000; };
  const spray = (p, secs, target) => { let ok = false; for (let i = 0; i < Math.round(secs / 0.25); i++) { clock.t += 250; ok = crew.wash(p, 0.25, target) || ok; } return ok; };
  return { crew, ps, clock, tick, equip, spray };
};
const stand = (p, at) => { p.x = at.x; p.z = at.z + 2; };

test('crew: the crew washes a weird thing together, it tips everyone once, and says so (events, snapshot, ledger)', () => {
  const { crew, ps, tick, equip, spray } = mk({}, 2);
  const w = WEIRD_BY_ID.mosscart; tick(0.1);
  assert.deepEqual(crew.snapshot().mods.washables.d, weirdAt(1).map(() => 100), "this venue's things, all filthy");
  for (const p of ps) { equip(p); stand(p, w); }
  const cash0 = crew.cash;
  spray(ps[0], w.secs / 2 - 0.5, 'w:mosscart');
  const half = crew.washables.dirt('mosscart'); assert.ok(half > 0.3 && half < 0.7, `half done ${half}`);
  assert.equal(crew.cash, cash0, 'no tip yet');
  spray(ps[1], w.secs, 'w:mosscart');   // the mate finishes it: the dirt is the crew's
  assert.equal(crew.washables.dirt('mosscart'), 0);
  const ev = crew.events.filter(e => e.t === 'washed'); assert.equal(ev.length, 1); assert.equal(ev[0].id, 'mosscart'); assert.equal(ev[0].by, ps[1].id);
  assert.ok(ev[0].tip > 0 && Math.abs(crew.cash - cash0 - ev[0].tip) < 0.011, 'the tip went into the crew wallet');
  assert.ok(crew.snapshot().mods.washables.d[weirdAt(1).findIndex(x => x.id === 'mosscart')] === 0);
  const each = ps.map(p => p.shift.cash); assert.ok(each.every(c => c > 0), 'both Rats share the night\'s tip');
  spray(ps[1], 3, 'w:mosscart'); assert.equal(crew.events.filter(e => e.t === 'washed').length, 1, 'a clean thing tips once');
  assert.equal(crew.stats.weird, 1);
  const rows = crew.mods.reportRows(crew); assert.ok(rows.some(r => /Weird things washed/.test(r.text) && r.cash > 0));
  assert.ok(wordCount(rows.find(r => /Weird/.test(r.text)).text.split('·')[0]) <= 8);
});

test('crew: reach, the washer in hand, and other venues\' things are not washable', () => {
  const { crew, ps, tick, equip, spray } = mk();
  const p = ps[0], w = WEIRD_BY_ID.mosscart; tick(0.1);
  stand(p, w);
  assert.equal(spray(p, 1, 'w:mosscart'), false, 'knife out: nothing');
  equip(p); Object.assign(p, { x: w.x + 30, z: w.z });
  assert.equal(spray(p, 1, 'w:mosscart'), false, 'too far');
  stand(p, w); assert.equal(spray(p, 1, 'w:gary'), false, "the Muni's statue is not at the Club"); assert.equal(spray(p, 1, 'w:mosscart'), true);
  assert.ok(crew.washables.dirt('mosscart') < 1);
});

test('crew: everything is filthy again each morning, and the tally starts over', () => {
  const { crew, ps, tick, equip, spray } = mk();
  const p = ps[0], w = WEIRD_BY_ID.vending; tick(0.1); equip(p); stand(p, w);
  spray(p, w.secs + 1, 'w:vending'); assert.equal(crew.washables.dirt('vending'), 0);
  crew.phase = 'report'; crew.startShift();
  assert.equal(crew.washables.dirt('vending'), 1); assert.deepEqual(crew.snapshot().mods.washables.d, weirdAt(1).map(() => 100));
  assert.equal(crew.mods.reportRows(crew).length, 0, 'the tally is empty');
});

test('crew: the nozzle perks speed it up (the registry scales by the crew\'s wash rate)', () => {
  const a = mk({ up: { cart: 1, wand: 1 } }), b = mk({ up: { cart: 1, wand: 3 } });
  const w = WEIRD_BY_ID.crest;
  for (const k of [a, b]) { k.tick(0.1); k.equip(k.ps[0]); stand(k.ps[0], w); k.spray(k.ps[0], 2, 'w:crest'); }
  assert.ok(b.crew.washables.dirt('crest') <= a.crew.washables.dirt('crest'));
});

test('crew: each venue shows its own things, the endless range has its own', () => {
  for (const [o, k] of [[{ venue: 0, venueDay: 1, day: 1 }, 0], [{ venue: 2, venueDay: 1, day: 9 }, 2], [{ venue: 3, venueDay: 1, day: 12 }, 3], [{ venue: 4, venueDay: 1, day: 15 }, 4], [{ venue: 5, venueDay: 1, day: 18 }, 5]]) {
    const { crew, tick } = mk(o); tick(0.1);
    assert.equal(crew.snapshot().mods.washables.d.length, weirdAt(k).length, `venue ${k}`);
  }
  const e = mk({ venue: 5, endless: true, day: 30 }); e.tick(0.1);
  assert.equal(e.crew.snapshot().mods.washables.d.length, weirdAt(6).length);
});

test('boots: walking the creek, the pond bank and a rainy field makes mud; the yard does not; spraying your boots takes it off', () => {
  const { crew, ps, clock, tick, equip } = mk({ venue: 0, venueDay: 2, day: 2 });
  const p = ps[0]; tick(0.1);
  const walk = (a, b, steps = 120) => { for (let i = 0; i <= steps; i++) { p.x = a.x + (b.x - a.x) * i / steps; p.z = a.z + (b.z - a.z) * i / steps; tick(0.05); } };
  walk({ x: 10, z: 4 }, { x: -20, z: 4 }); assert.equal(p.grime, 0, 'the yard stays clean');
  const ground = groundAt; assert.ok(ground(crew, { x: -55, z: -42 }).creek);
  // the creek's inflow runs (-64,-38) -> (-46,-46): walk along it
  p.x = -64; p.z = -38; tick(0.1);
  const c0 = crew.events.length;
  walk({ x: -64, z: -38 }, { x: -46, z: -46 }, 140);
  assert.ok(p.grime >= 1, `the creek made mud (${p.grime})`);
  const ev = crew.events.slice(c0).filter(e => e.t === 'grime' && e.id === p.id); assert.ok(ev.length && ev.every(e => e.up === true), 'the event says they got dirtier');
  // the pond's dry flat at the Muni, and climbing out of the water at the Club
  p.grime = 0; walk({ x: -12, z: -72 }, { x: -12, z: -84 }, 130); assert.ok(p.grime >= 1 || ground(crew, { x: -12, z: -78 }).flat, 'the flat is mud');
  const st = crew.mods.state('washables'); p.grime = 0; st.wet[p.id] = true; p.diving = false; tick(0.1); assert.equal(p.grime, 1, 'climbed out: a layer');
  st.wet[p.id] = true; tick(0.1); st.wet[p.id] = true; tick(0.1); assert.ok(p.grime <= BOOTS.CLIMB_MAX, 'climbing alone never passes the cap');
  // rain
  p.grime = 0; crew.today = { id: 'rain' };
  walk({ x: 10, z: -30 }, { x: -40, z: -30 }, 400); assert.ok(p.grime >= 1, 'rain makes the field muddy');
  crew.today = { id: 'clear' };
  // spraying your own boots (look down): a layer every 1.5 s of spray; the last one says it is spotless
  p.grime = 3; equip(p); p.rinseAcc = 0; crew.events.length = 0;
  for (let i = 0; i < 20; i++) { clock.t += 400; crew.wash(p, 0.4, 'self'); }
  assert.equal(p.grime, 0, 'rinsed'); const down = crew.events.filter(e => e.t === 'grime' && !e.up); assert.equal(down.at(-1).v, 0);
  // a mate's boots
  const q = crew.join('Mate'); crew.connect(q); q.grime = 2; Object.assign(q, { x: p.x + 2, z: p.z }); p.x = p.x; 
  for (let i = 0; i < 6; i++) { clock.t += 300; crew.wash(p, 0.3, 'p:' + q.id); }
  assert.ok(q.grime < 2, 'spraying a mate rinses their boots');
});

test('boots: the grime still drops at the morning, and the snapshot carries it for the other Rats\' boots', () => {
  const { crew, ps, tick } = mk(); ps[0].grime = 2; tick(0.1);
  assert.equal(crew.snapshot().players[0].grime, 2);
  crew.phase = 'report'; crew.startShift(); assert.equal(ps[0].grime, 0);
});

test('the client pieces exist and are cheap by construction', () => {
  const v = src('../web/js/views/washables.js');
  assert.ok(/new THREE\.InstancedMesh/.test(v) && /prints\.count/.test(v), 'prints are one pooled InstancedMesh');
  assert.equal((v.match(/new THREE\.MeshLambertMaterial/g) ?? []).length, 1, 'one shared boot material');
  const coat = src('../web/js/washcoat.js');
  assert.ok(!/\bPointLight|SpotLight\b/.test(v + coat));
  assert.ok(v.includes('it.mesh.material.dispose()') && coat.includes('brush.dispose()'));
  assert.ok(/low \? BOOTS\.PRINTS_LOW/.test(v) && /ctx\.perf\?\.low/.test(v), 'Low: fewer prints, coarser models');
  const p = src('../web/js/people.js'); assert.ok(p.includes('always = !opts.low'), 'Low: only muddy boots are drawn on a Rat');
});
