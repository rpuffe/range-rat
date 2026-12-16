// The Living World: moments. Every minute or two something funny happens somewhere across the range (the library is in
// momentrules.js, the choreography in momentscripts*.js, the props and people in momentcast.js). This module only
// decides what is playing, how far along it is, and whether anyone is near enough to see it.
//
// Cost: nothing between moments (no mesh is visible, so no draw calls, and place() returns at once). While one plays: at
// most 7 meshes, about 5k triangles on High and 2.5k on Low, and a script that allocates nothing. Further than 60 m from
// the camera (40 m on Low) it updates 12 times a second; further than 170 m (110 on Low) it is not drawn at all.
import * as THREE from 'three';
import { hash } from './clock.js';
import { MOMENTS, momentAt, momentIndex } from './momentrules.js';
import { createCast } from './momentcast.js';
import { SCRIPTS } from './momentscripts.js';
import { ease } from './momentscripts-kit.js';

export function buildMoments({ scene, low, ctx }) {
  const group = new THREE.Group(); group.name = 'living-moments';
  const cast = createCast({ group, low });
  const M = { id: '', i: 0, k: 0, u: 0, seed: 0 };
  const SLOW = low ? 40 : 60, CULL = low ? 110 : 170;
  let shown = false, lastId = '', lastU = 0;
  const hide = () => { if (shown) { cast.hideAll(); shown = false; lastId = ''; } };
  // Between moments, rehearse the library off stage: one beat of one moment a frame, at size zero, so every prop and
  // pose a moment at this venue will need is already built when it plays (no hitch on the Xbox as it starts).
  const W = { id: '', i: 0, k: 0, u: 0, seed: 0 }, BEATS = 8;
  let wi = 0, wb = 0, wVenue = -1;
  function warm(F) {
    if (wVenue !== F.venue) { wVenue = F.venue; wi = 0; wb = 0; }
    while (wi < MOMENTS.length && (F.venue < MOMENTS[wi].venues[0] || F.venue > MOMENTS[wi].venues[1])) wi++;
    if (wi >= MOMENTS.length) return;
    const def = MOMENTS[wi];
    W.id = def.id; W.i = wi; W.u = def.secs * (wb + 0.5) / BEATS; W.seed = wb * 7919;
    cast.begin(0);
    try { SCRIPTS[def.id](W.u, W, cast, F); } finally { cast.end(); }
    if (++wb >= BEATS) { wb = 0; wi++; }
  }
  return {
    group, cast,
    place(F) {
      let m = null;
      if (F.force) {
        const i = momentIndex(F.force.id);
        if (i >= 0) { M.id = F.force.id; M.i = i; M.k = 0; M.u = F.force.u; M.seed = Math.floor(hash(F.day, i) * 1e9); m = M; }
      } else m = momentAt(F.t, F.day, F.venue, M, !!F.crew?.gary);
      if (!m) { hide(); if (wi < MOMENTS.length) warm(F); return; }
      const def = MOMENTS[m.i], d = Math.hypot(F.cam.x - def.at[0], F.cam.z - def.at[1]);
      if (d > CULL) return hide();
      if (d > SLOW && shown && m.id === lastId && m.u >= lastU && m.u - lastU < 1 / 12) return;    // far away: keep last frame
      cast.begin(ease(m.u, 0, 0.7) * (1 - ease(m.u, def.secs - 0.7, def.secs)));
      SCRIPTS[m.id](m.u, m, cast, F);
      cast.end();
      shown = true; lastId = m.id; lastU = m.u;
    },
    get warmed() { return wi >= MOMENTS.length; },   // every moment at this venue has been rehearsed
    stats() { const s = cast.stats(); s.id = shown ? lastId : ''; return s; }
  };
}
