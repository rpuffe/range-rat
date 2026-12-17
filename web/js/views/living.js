// The Living World: the range gets on with its day whether or not anyone is working. Ducks on the pond, geese with
// opinions, a squirrel with somebody's ball, leaves on the breeze, customers with personalities, and every couple of
// minutes one small funny thing happening somewhere across the range.
//
// This view only keeps the clock. Each system is its own module under web/js/living/ and gets the same frame record:
//
//   build({ scene, low, ctx }) -> { group, place(F), stats?() }
//   F = { t, day, venue, dt, sceneT, calm, low, cam, me, crew, wind: { x, z, k }, force }
//     t      the living clock (living/clock.js): seconds into the shift, the same on every seat
//     calm   Reduce Motion: no hops, flutters or camera-catching flourishes; things glide or hold still
//     low    Graphics Low and Xbox Auto: fewer, simpler, and animated only near the camera
//     force  { id, u } | null: a debug override for scripts (rr.living.force)
//
// Nothing here talks to the server, touches a real ball, or changes what anything pays. Cosmetic balls are the
// systems' own. Budgets are pinned in test/living.test.mjs.
import * as SET from '../settings.js';
import { livingClock, venueOf, windAt } from '../living/clock.js';
import { buildWildlife } from '../living/wildlife.js';
import { buildBreeze } from '../living/breeze.js';
import { buildMoments } from '../living/moments.js';
import { buildRegulars } from '../living/regulars.js';

const BUILDERS = { wildlife: buildWildlife, breeze: buildBreeze, moments: buildMoments, regulars: buildRegulars };

export default {
  id: 'living',
  venue: 0,
  create(ctx) {
    const low = !!ctx.perf?.low, off = /[?&]noliving/.test(globalThis.location?.search ?? '');   // ?noliving: the A/B switch for perf runs
    const systems = {};
    if (!off) for (const [id, build] of Object.entries(BUILDERS)) {
      try { const s = build({ scene: ctx.scene, low, ctx }); if (s?.group) ctx.scene.add(s.group); systems[id] = s; }
      catch (e) { console.warn('[living] ' + id, e); }
    }
    const F = { t: -1, day: 1, venue: 0, dt: 0, sceneT: 0, calm: false, low, cam: ctx.camera.position, me: ctx.me, crew: null, wind: { x: 0, z: 1, k: 0.3 }, force: null };
    let shown = true, hooked = false, muted = false, compiled = 0;
    // Compile every shader the systems use now, in the background, so nothing links the first time it comes on screen
    // (three's compile walks hidden meshes too). Once at the start, and once more when the moments' cast is all built.
    const compile = () => { const r = ctx.renderer; if (!r) return; for (const id in systems) { const g = systems[id]?.group; if (!g) continue; try { (r.compileAsync ? r.compileAsync(g, ctx.camera, ctx.scene) : Promise.resolve(r.compile(g, ctx.camera, ctx.scene))).catch(() => {}); } catch { /* cosmetic */ } } };
    compile();
    const setVisible = on => { for (const id in systems) { const s = systems[id]; if (s?.group) s.group.visible = on; } };
    const api = {
      mute(on = true) { muted = !!on; },   // scripts: the same page with and without the living world (perf A/B)
      force(id = null, u = 0) { F.force = id ? { id, u } : null; },   // scripts: hold moment `id` at u seconds in
      stats() { const out = {}; for (const [id, s] of Object.entries(systems)) out[id] = s?.stats?.() ?? null; return out; },
      systems, frame: F,
    };
    return {
      show(on) { shown = on; if (!on) setVisible(false); },
      tick(dt, sceneT) {
        if (!hooked && globalThis.rr) { globalThis.rr.living = api; hooked = true; }   // ?debug: scripts/living-check.mjs
        const crew = ctx.crew?.();
        F.t = livingClock(crew, sceneT);
        const on = shown && !muted && F.t >= 0;
        setVisible(on);
        if (!on) return;
        F.day = crew?.day ?? 1; F.venue = venueOf(crew); F.dt = dt; F.sceneT = sceneT; F.crew = crew;
        F.calm = !!SET.get().reduceMotion;
        windAt(F.t, F.day, F.wind);
        if (compiled < 1 && systems.moments?.warmed) { compiled = 1; compile(); }
        // A system that throws is switched off for good (and says so once): the rest of the world carries on.
        for (const id in systems) {
          const s = systems[id];
          if (!s?.place) continue;
          try { s.place(F); } catch (e) { console.warn('[living] ' + id + ' stopped', e); if (s.group) { s.group.visible = false; ctx.scene.remove(s.group); } systems[id] = null; }
        }
      },
    };
  },
};
