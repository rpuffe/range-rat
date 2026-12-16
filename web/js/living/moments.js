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
  return {
    group, cast,
    place(F) {
      let m = null;
      if (F.force) {
        const i = momentIndex(F.force.id);
        if (i >= 0) { M.id = F.force.id; M.i = i; M.k = 0; M.u = F.force.u; M.seed = Math.floor(hash(F.day, i) * 1e9); m = M; }
      } else m = momentAt(F.t, F.day, F.venue, M, !!F.crew?.gary);
      if (!m) return hide();
      const def = MOMENTS[m.i], d = Math.hypot(F.cam.x - def.at[0], F.cam.z - def.at[1]);
      if (d > CULL) return hide();
      if (d > SLOW && shown && m.id === lastId && m.u >= lastU && m.u - lastU < 1 / 12) return;    // far away: keep last frame
      cast.begin(ease(m.u, 0, 0.7) * (1 - ease(m.u, def.secs - 0.7, def.secs)));
      SCRIPTS[m.id](m.u, m, cast, F);
      cast.end();
      shown = true; lastId = m.id; lastU = m.u;
    },
    stats() { const s = cast.stats(); s.id = shown ? lastId : ''; return s; }
  };
}
