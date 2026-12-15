// Range Rat²: the cast and the show, run headless on the real modules (mice.js, show.js, bits.js) with the stage's
// props and set. What a viewer would notice: the cast's cost, every bit starting, ending and handing the mice back,
// the deck, Reduce Motion, MOW-E's sign, and a mouse that notices you when you zoom in and wait.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const url = new URL('../web/lib/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`));
// The real set and props paint their signs on canvases. Node has none: a canvas whose context swallows every call.
const ctx2d = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 10 }) : /ImageData$/.test(String(k)) ? (...v) => { const n = v.filter(Number.isFinite), w = n.at(-2) || 1, h = n.at(-1) || 1; return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; } : /^create.*Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: ctx2d, style: {} }) };
const { createMice, ITEM } = await import('../web/js/ratsq/mice.js');
const { buildProps } = await import('../web/js/ratsq/props.js');
const { buildWorld } = await import('../web/js/ratsq/world.js');
const { createShow, CAST } = await import('../web/js/ratsq/show.js');
const { lookOf, MINI, BIT_IDS, BIT_FIRST, GARY } = await import('../web/js/ratsq/layout.js');

const DT = 1 / 30;
function stage({ low = false, calm = false, seed = 7 } = {}) {
  let s = seed;
  const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const mice = createMice({ low }), props = buildProps({ low }), world = buildWorld({ low });
  const log = { cheese: [], incident: [], power: [], eyes: [] };
  world.setCheese = n => log.cheese.push(n); world.setIncident = n => log.incident.push(n); world.setPower = k => log.power.push(k); world.peekEyes = k => log.eyes.push(k);
  const show = createShow({ mice, props, world, rng });
  const cam = { fx: 0, fz: -6, dist: 150, zoom: 0, x: 0, y: 75, z: 130 };
  show.reset(lookOf({ players: [{ name: 'Ann', color: '#e2422e' }, { name: 'Bo', color: '#3b8fe0' }], up: { hat: 1 }, cash: 900 }, { calm, low }));
  let t = 0;
  const run = (secs, each) => {
    for (let k = 0; k < Math.round(secs / DT); k++) {
      t += DT; show.tick(DT, t, cam); mice.flush(DT, t); props.flush(DT, t);
      for (const m of mice.m) {
        if (!m.on) continue;   // (a mouse at the wheel may be out past the gate)
        assert.ok(Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.z) && Number.isFinite(m.yaw), 'a mouse left the number line');
        if (m.y < 0.5) assert.ok(m.x >= MINI.BOUNDS.x0 - 0.01 && m.x <= MINI.BOUNDS.x1 + 0.01 && m.z >= MINI.BOUNDS.z0 - 0.01 && m.z <= MINI.BOUNDS.z1 + 0.01, `a mouse is off the set at ${m.x}, ${m.z}`);
      }
      each?.();
    }
  };
  // Run a forced bit to its end; returns how long it ran.
  const play = id => { assert.ok(show.force(id)); let n = 0; while (show.state().bit === id && n < 30 / DT) { run(DT); n++; } return n * DT; };
  return { mice, props, world, show, cam, log, run, play };
}

test('the whole cast, Gary and held items included, is at most 12 draws and 9k / 5k triangles', () => {
  for (const [low, cap] of [[false, 9000], [true, 5000]]) {
    const mice = createMice({ low });
    const held = [ITEM.thimble, ITEM.none, ITEM.washer, ITEM.clipboard, ITEM.broom, ITEM.none, ITEM.club, ITEM.club, ITEM.clipboard];
    mice.m.forEach((m, i) => { m.on = true; m.item = held[i]; m.hat = i === GARY ? 4 : i >= 6 ? 3 : 2; });
    mice.flush(DT, 1);
    const { calls, tris } = mice.stats();
    assert.ok(calls <= 12, `${calls} draw calls`);
    assert.ok(tris <= cap, `${tris} triangles on ${low ? 'Low' : 'High'}`);
  }
});

test('every bit plays for 8 to 16 s and hands its mice back to work', () => {
  const S = stage();
  for (const id of [...BIT_IDS, 'yawn']) {
    const secs = S.play(id);
    assert.equal(S.show.state().bit, null, `${id} never ended`);
    assert.ok(secs >= 8 && secs <= 17, `${id} ran ${secs.toFixed(1)} s`);
    assert.equal(S.mice.m[GARY].on, false, `${id} left Gary on stage`);
    assert.equal(S.props.kart.visible, false); assert.equal(S.props.bigBall.visible, false);
    S.run(3);   // back at work: the picker has its thimble, the golfers their clubs
    assert.equal(S.mice.m[CAST.picker].item, ITEM.thimble); assert.equal(S.mice.m[CAST.golferA].item, ITEM.club);
  }
});

test('force() cuts any bit short cleanly, even mid-inspection', () => {
  const S = stage();
  S.show.force('gary'); S.run(5);
  assert.equal(S.mice.m[GARY].on, true); assert.equal(S.props.kart.visible, true);
  S.show.force('mowe'); S.run(4);
  assert.equal(S.show.state().bit, 'mowe');
  assert.equal(S.mice.m[GARY].on, false); assert.equal(S.props.kart.visible, false);
  const dock = Math.hypot(S.props.mowe.position.x - MINI.DOCK.x, S.props.mowe.position.z - MINI.DOCK.z);
  assert.ok(dock > 5, 'MOW-E is out hunting four seconds in');
  assert.ok(S.log.power.at(-1) < 0.6, 'the lights brown out');
});

test('MOW-E: the sign shows a streak before, zero after, and the lights come back', () => {
  const S = stage();
  assert.ok(S.log.incident.at(-1) > 0);
  S.play('mowe');
  assert.equal(S.log.incident.at(-1), 0);
  assert.equal(S.log.power.at(-1), 1);
  assert.ok(Math.hypot(S.props.mowe.position.x - MINI.DOCK.x, S.props.mowe.position.z - MINI.DOCK.z) < 1, 'back on its dock');
});

test('the deck deals every bit once before any repeats, the first after a calm start', () => {
  const S = stage();
  S.run(BIT_FIRST - 0.5);
  assert.equal(S.show.state().bit, null);
  S.run(400);
  const played = S.show.state().played, n = BIT_IDS.length;
  assert.ok(played.length >= n, `only ${played.length} bits in 400 s`);
  assert.equal(new Set(played.slice(0, n)).size, n);
});

test('a long shift keeps the range busy: balls are hit, picked and banked', () => {
  const S = stage();
  S.run(240);
  const c = S.log.cheese;
  assert.ok(c.at(-1) > c[0], `cheese stayed at ${c[0]}`);
});

test('Reduce Motion: no squash, no flattening', () => {
  const S = stage({ calm: true });
  assert.equal(S.mice.calm, true);
  let squished = 0;
  S.show.force('bigball');
  S.run(16, () => { if (S.mice.m[CAST.rookie].squish !== 1) squished++; });
  assert.equal(squished, 0);
});

test('zoom in and hold on a mouse: it turns to stare at you, once', () => {
  const S = stage();
  S.show.force('bigball');   // the banker is not in it, and the deck waits while it runs
  const b = S.mice.m[CAST.banker];
  Object.assign(S.cam, { zoom: 2, fx: b.x, fz: b.z, x: b.x, y: 20, z: b.z + 40 });
  let stares = 0, was = false;
  const watch = () => { const on = b.look > 0.5; if (on && !was) stares++; was = on; };
  S.run(14, watch);
  S.show.force('bonk'); S.run(9, watch);
  assert.equal(stares, 1);
});
