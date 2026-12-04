// fb2-washables (venue 0, so it runs everywhere): muddy boots, and the weird things to pressure-wash at every venue.
// The rules are web/js/washrules.js; the look is web/js/views/washables.js. design/fb2-washables.md.
//
// BOOTS. The Rats' boots are the Rat's existing grime (crew.mjs p.grime, 0..3). New here: walking through mud adds a
// layer for every BOOTS.STEP metres (the creek's gravel, the pond's bank, the Muni's dry pond flat, a rainy field), and
// climbing out of the pond or the creek adds one (up to BOOTS.CLIMB_MAX). Spraying your
// own boots (crew.wash 'self') or a mate (crew.wash 'p:<id>') takes the layers off, as before.
//
// THE WEIRD THINGS. Each is a washable in crew.washables (the fb2-washer registry): spray `w:<id>` reaches it. The
// dirt is the crew's (one number per thing: every Rat's spray counts). Everything is filthy again each morning. A thing
// that reaches clean tips the whole crew a few balls' worth of cash and says its secret. No RNG is drawn.
import { WEIRD, venueKey, weirdAt, dirtAfter, tipCash, DIRT_DONE, BOOTS, mudRate, mudStep } from '../../web/js/washrules.js';
import { surfaceAt, inPondArea } from '../../web/js/map.js';
import { mudMul } from '../../web/js/today.js';

const cents = v => Math.round(v * 100) / 100;

// What ground a Rat stands on, as washrules.mudRate wants it.
export function groundAt(crew, p) {
  const world = crew.world(), surf = surfaceAt(p.x, p.z, world);
  return {
    hub: p.z > -1,
    creek: surf === 'water' || surf === 'gravel',
    flat: surf === 'mud',
    bank: surf !== 'pond' && inPondArea(p.x, p.z, BOOTS.POND_BANK),
    rain: mudMul(crew.today) > 1,
  };
}

export default {
  id: 'washables',
  venue: 0,
  init(crew) {
    const st = { dirt: Object.fromEntries(WEIRD.map(w => [w.id, 1])), last: {}, acc: {}, wet: {}, n: 0, cash: 0, by: {} };
    for (const w of WEIRD) {
      crew.washables.register(w.id, {
        at: () => ({ x: w.x, z: w.z }),
        r: w.r,
        get: () => st.dirt[w.id],
        ok: () => crew.phase === 'shift' && venueKey(crew) === w.venue,
        clean: amount => {
          st.dirt[w.id] = dirtAfter(st.dirt[w.id], amount, w);
          if (st.dirt[w.id] <= DIRT_DONE) st.dirt[w.id] = 0;
          return st.dirt[w.id];
        },
        on: ev => {
          crew.dirty = true;
          if (!ev.done) return;
          const tip = tipCash(w, crew.valueNow().value);
          const d = crew.payCash(tip);
          const who = crew.online();
          for (const q of who) q.shift.cash = cents(q.shift.cash + d / Math.max(1, who.length));   // the night's rows show everyone's share
          st.n++; st.cash = cents(st.cash + d);
          crew.stats.weird = (crew.stats.weird ?? 0) + 1;
          const p = crew.players.get(ev.by);
          if (p) p.shift.weird = (p.shift.weird ?? 0) + 1;
          crew.events.push({ t: 'washed', id: w.id, by: ev.by, tip: d });
        },
      });
    }
    return st;
  },
  // Every morning: everything is filthy again, and the count starts over.
  startShift(crew, st) {
    for (const w of WEIRD) st.dirt[w.id] = 1;
    st.n = 0; st.cash = 0; st.last = {}; st.acc = {}; st.wet = {};
  },
  tick(crew, st) {
    if (!crew.working()) return;
    for (const p of crew.players.values()) {
      if (!(p.online > 0) || p.helper) { delete st.last[p.id]; delete st.wet[p.id]; continue; }
      // Climbing out of the pond or the creek: one layer of mud (never past two; the walking mud does the rest).
      if (st.wet[p.id] && !p.diving && !(p.down > 0) && p.grime < BOOTS.CLIMB_MAX) crew.addGrime(p, 1);
      st.wet[p.id] = !!p.diving;
      const last = st.last[p.id];
      st.last[p.id] = { x: p.x, z: p.z };
      if (!last || p.down > 0 || p.diving || crew.driving(p) || crew.aloft(p) || p.one) continue;
      const moved = Math.hypot(p.x - last.x, p.z - last.z);
      if (moved < BOOTS.MIN_STEP) continue;
      const rate = mudRate(groundAt(crew, p));
      if (!(rate > 0)) continue;
      const r = mudStep(st.acc[p.id] ?? 0, moved, rate);
      st.acc[p.id] = r.acc;
      if (r.layers) crew.addGrime(p, r.layers);
    }
  },
  // s.mods.washables.d: the dirt of this venue's things, 0..100, in washrules.weirdAt order.
  snapshot(crew, st) {
    return { d: weirdAt(venueKey(crew)).map(w => Math.round(st.dirt[w.id] * 100)) };
  },
  // The report: one row, "Weird things washed", with the crew's tips.
  reportRows(crew, st) {
    return st.n > 0 ? [{ text: `Weird things washed · ${st.n}`, cash: st.cash }] : [];
  },
};
