// The Living World: wildlife. Ducks on the pond (and a family crossing the fairway), geese that mind their patch, a
// squirrel with its own toy ball, small birds on the yard fence, butterflies and bees, frogs, and now and then one
// rare visitor. All cosmetic; none of it touches a real ball or is sent anywhere.
//
// Where everything is lives in wildrules.js (pure, a function of the shared living clock). This file only draws it:
//   - every species is ONE InstancedMesh on the shared toy material, hidden when none of it is on screen (0 draws);
//   - the rare visitor is one pool whose geometry is swapped by id (only one is ever on), butterflies and bees are
//     one mesh animated in the vertex shader from a time uniform (no matrices written per frame);
//   - at most 9 draw calls in all (ducks, goose x2, squirrel, ball, birds, frogs, rare, bugs); budgets are pinned in
//     test/living-wildlife.test.mjs. Far from the camera (60 m, 40 m on Low) things update 4 times a second;
//   - Low: about half the animals, a handful of bugs, perched birds at 10 Hz. Reduce Motion: no hops, flutters, lunges.
// Only the geese and frogs read the local player (F.me, F.crew.players): they react, they never block anyone.
import * as THREE from 'three';
import { makePool, toyMat, trisOf } from './toykit.js';
import * as K from './wildkit.js';
import * as R from './wildrules.js';

const ORIGIN = { x: 0, z: 0 };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function buildWildlife({ scene, low, ctx }) {
  const group = new THREE.Group(); group.name = 'living-wildlife';
  const n = (hi, lo) => (low ? lo : hi);
  const geo = { duck: K.duck(low), graze: K.gooseGraze(low), alert: K.gooseAlert(low), squirrel: K.squirrel(low), ball: K.ball(low), bird: K.bird(low), frog: K.frog(low), bug: K.bugGeometry() };
  const rareGeo = {};
  const nDuck = n(R.FLOCK, 3), nFam = n(R.FAMILY.N, 3), nGoose = n(R.GEESE, 2), nSq = n(R.SQUIRRELS, 2), nBird = n(R.BIRDS, 3), nFrog = n(R.FROGS, 2);
  const P = {
    duck: makePool(geo.duck, nDuck + nFam, { tint: true, name: 'duck' }), graze: makePool(geo.graze, nGoose, { name: 'goose-graze' }), alert: makePool(geo.alert, nGoose, { name: 'goose-alert' }),
    squirrel: makePool(geo.squirrel, nSq, { name: 'squirrel' }), ball: makePool(geo.ball, nSq, { name: 'squirrel-ball' }), bird: makePool(geo.bird, nBird, { tint: true, name: 'bird' }),
    frog: makePool(geo.frog, nFrog, { name: 'frog' }), rare: makePool(geo.duck, 1, { name: 'rare' }),
  };
  const PERBUG = { arch: low ? 2 : 3, bed: low ? 1 : 2 }, nBug = R.ARCH_PLANTERS.length * PERBUG.arch + (low ? 2 : R.BED_XS.length) * PERBUG.bed;
  const bugMat = K.bugMaterial(), bugs = new THREE.InstancedMesh(geo.bug, bugMat, nBug);
  bugs.name = 'bugs'; bugs.frustumCulled = false; bugs.visible = false; bugs.count = 0;
  for (const p of Object.values(P)) group.add(p.mesh);
  group.add(bugs);
  const tris = { duck: trisOf(geo.duck), graze: trisOf(geo.graze), alert: trisOf(geo.alert), squirrel: trisOf(geo.squirrel), ball: trisOf(geo.ball), bird: trisOf(geo.bird), frog: trisOf(geo.frog), rare: 0 };
  const bugTris = trisOf(geo.bug);
  for (let i = 0; i < nDuck + nFam; i++) P.duck.tint(i, i < nDuck ? [0xffffff, 0xe8d9b8, 0xffffff, 0xd9c8a8, 0xf5f0e0][i % 5] : i === nDuck ? 0xc9a070 : 0xffe27a);
  for (let i = 0; i < nBird; i++) P.bird.tint(i, [0xffffff, 0xcfe0ff, 0xffd9c4, 0xd9e8c8, 0xffffff, 0xe4d4ff][i % 6]);

  // ---- scratch (a frame allocates nothing) ----
  const o = {}, hop = {}, idle = {}, spots = [], fam = {}, sqTrees = [], rareO = {}, fs = [0, 0], frogPos = [];
  for (let i = 0; i < nFrog; i++) frogPos.push([0, 0]);
  const goose = Array.from({ length: nGoose }, () => ({ lvl: 0, yaw: 0, d: 99, tx: 0, tz: 0, init: false }));
  const frogGone = new Float32Array(nFrog);
  let acc = 0, tick = false, accBird = 0, geeseKey = -1, frogKey = -1, sqKey = -1, bugKey = -1, rareId = '', bugAt = 0;
  const bugPatchXZ = [];

  const far = (F, x, z) => { const c = F.cam ?? ORIGIN; return Math.hypot(c.x - x, c.z - z) > (F.low ? 40 : 60); };

  // Everyone a goose or frog might mind: the local player and the crew's players that report a spot.
  const people = { n: 0, x: [], z: [] };
  const add = (x, z) => { if (Number.isFinite(x) && Number.isFinite(z)) { people.x[people.n] = x; people.z[people.n] = z; people.n++; } };
  function gather(F) {
    people.n = 0;
    if (F.me) add(F.me.x, F.me.z);
    const pl = F.crew?.players;
    if (pl) for (const k in pl) { const p = pl[k]; if (p && p !== F.me) add(p.x, p.z); }
  }

  function ducks(F) {
    const { t, day, venue } = F;
    for (let i = 0; i < nDuck; i++) {
      R.duckAt(i, t, day, venue, o);
      if (!o.vis) { P.duck.off(i); continue; }
      P.duck.put(i, o.x, o.y, o.z, o.yaw, 1, o.pitch, F.calm ? 0 : o.roll);
    }
    for (let j = 0; j < nFam; j++) {
      if (!R.familyAt(j, t, day, venue, fam)) { P.duck.off(nDuck + j); continue; }
      P.duck.put(nDuck + j, fam.x, fam.y, fam.z, fam.yaw, j === 0 ? 1 : 0.5, 0, F.calm ? 0 : fam.roll);
    }
  }

  function geese(F) {
    if (geeseKey !== F.day) { geeseKey = F.day; R.gooseSpots(F.day, nGoose, spots); for (let i = 0; i < nGoose; i++) { goose[i].yaw = spots[i].yaw; goose[i].lvl = 0; } }
    gather(F);
    for (let i = 0; i < nGoose; i++) goose[i].d = 99;
    for (let k = 0; k < people.n; k++) {
      const gi = R.nearestGoose(spots, nGoose, people.x[k], people.z[k]);
      if (gi < 0) continue;
      const g = goose[gi], d = Math.hypot(spots[gi].x - people.x[k], spots[gi].z - people.z[k]);
      if (d < g.d) { g.d = d; g.tx = people.x[k]; g.tz = people.z[k]; }
    }
    const dt = Math.min(F.dt || 0.016, 0.1);
    for (let i = 0; i < nGoose; i++) {
      const g = goose[i], s = spots[i];
      R.gooseIdle(s, i, F.t, F.day, idle);
      g.lvl = R.alertLevel(g.lvl, g.d, dt);
      const up = g.lvl > 0.05 || idle.up;
      const want = g.lvl > 0.05 ? Math.atan2(g.tx - idle.x, g.tz - idle.z) : s.yaw + 0.5 * Math.sin(F.t * 0.05 + i);
      g.yaw += wrap(want - g.yaw) * Math.min(1, dt * (g.lvl > 0.05 ? 6 : 1.5));
      let x = idle.x, z = idle.z, pitch = 0;
      if (g.lvl > 0.8 && g.d < R.HISS && !F.calm) {                                  // the hiss: a short lunge, never at a person
        const lunge = Math.max(0, Math.sin(F.t * 7 + i)) * Math.min(0.4, Math.max(0, g.d - 1.6));   // stops 1.6 m short
        x += Math.sin(g.yaw) * lunge; z += Math.cos(g.yaw) * lunge; pitch = 0.4 * lunge;
      }
      if (up) { P.graze.off(i); P.alert.put(i, x, 0, z, g.yaw, 1, pitch); }
      else { P.alert.off(i); P.graze.put(i, x, 0, z, g.yaw, 1, F.calm ? 0 : 0.04 * Math.sin(F.t * 1.7 + i * 2)); }
    }
  }

  function squirrels(F) {
    if (sqKey !== F.day) { sqKey = F.day; R.squirrelTrees(ctx?.scenery?.shadeTrees, nSq, sqTrees); }
    for (let i = 0; i < nSq; i++) {
      const tr = sqTrees[i];
      if (!tr) { P.squirrel.off(i); P.ball.off(i); continue; }
      if (far(F, tr.x, tr.z) && !tick) continue;
      R.squirrelAt(i, tr, F.t, F.day, o);
      if (F.calm && Math.abs(o.pitch) < 1) { o.y = 0; o.pitch = 0; }   // Reduce Motion: it runs along the ground, no hops (the climb stays)
      if (!o.on) { P.squirrel.off(i); P.ball.off(i); continue; }
      P.squirrel.put(i, o.x, o.y, o.z, o.yaw, 1, o.pitch);
      if (o.ball === 1) P.ball.put(i, o.bx, o.by, o.bz);
      else if (o.ball === 2) {
        const climb = o.pitch < -0.5;
        P.ball.put(i, o.x + (climb ? 0 : Math.sin(o.yaw) * 0.22), o.y + (climb ? 0.3 : 0.2), o.z + (climb ? 0 : Math.cos(o.yaw) * 0.22));
      } else P.ball.off(i);
    }
  }

  function birds(F) {
    for (let i = 0; i < nBird; i++) {
      R.birdAt(i, F.t, F.day, F.calm, o);
      if (!o.vis) { P.bird.off(i); continue; }
      P.bird.put(i, o.x, o.y + o.hop, o.z, o.yaw, 1.6, o.pitch, 0, o.fly ? 1.6 * (1 + 0.3 * Math.sin(F.t * 45 + i)) : 1.6);
    }
  }

  function frogs(F) {
    const key = F.day * 8 + F.venue;
    if (frogKey !== key) { frogKey = key; for (let i = 0; i < nFrog; i++) { R.frogSpot(i, F.day, F.venue, frogPos[i]); frogGone[i] = 0; } }
    gather(F);
    const dt = Math.min(F.dt || 0.016, 0.1);
    for (let i = 0; i < nFrog; i++) {
      let near = 99;
      for (let k = 0; k < people.n; k++) near = Math.min(near, Math.hypot(people.x[k] - frogPos[i][0], people.z[k] - frogPos[i][1]));
      if (near < R.FROG_SCARE) frogGone[i] = 6;                                      // plop; back once they have stayed away
      else if (frogGone[i] > 0 && near > R.FROG_SCARE + 2) frogGone[i] -= dt;
      const sunk = 6 - frogGone[i];
      if (frogGone[i] > 0 && sunk > 0.25) { P.frog.off(i); continue; }
      R.frogHop(i, F.t, F.day, F.calm, hop);
      P.frog.put(i, frogPos[i][0] + hop.dx, hop.y - (frogGone[i] > 0 ? sunk : 0), frogPos[i][1] + hop.dz, hop.yaw, 1);
    }
  }

  function bugsFrame(F) {
    const tier = F.crew?.up?.spruce ?? 0, key = (tier >= 3 ? 1 : 0) + (F.low ? 2 : 0);
    if (bugKey !== key) {                                                            // rewritten when the tier changes, never per frame
      bugKey = key; bugPatchXZ.length = 0;
      const M = new THREE.Matrix4(), C = new THREE.Color(), cols = [0xf29a3b, 0x6fa8ff, 0xf3b63a, 0xef7fa7];
      let c = 0;
      R.bugPatches(tier, low).forEach((p, pi) => {
        bugPatchXZ.push(p);
        const per = pi < R.ARCH_PLANTERS.length ? PERBUG.arch : PERBUG.bed;
        for (let b = 0; b < per && c < nBug; b++, c++) {
          const bee = b === per - 1;                                                 // the last of each patch is a bee
          bugs.setMatrixAt(c, M.makeScale(bee ? 0.55 : 1, bee ? 0.55 : 1, bee ? 0.55 : 1).setPosition(p[0] + (b - 1) * 0.4, 0, p[1] + (b - 1) * 0.3));
          bugs.setColorAt(c, C.set(bee ? 0xf3b63a : cols[(pi + b) % 4]));
        }
      });
      bugs.count = c; bugs.instanceMatrix.needsUpdate = true; if (bugs.instanceColor) bugs.instanceColor.needsUpdate = true;
    }
    let near = false;
    for (let i = 0; i < bugPatchXZ.length && !near; i++) near = !far(F, bugPatchXZ[i][0], bugPatchXZ[i][1]);
    bugs.visible = near && bugs.count > 0;
    bugMat.userData.uT.value = F.t; bugMat.userData.uCalm.value = F.calm ? 1 : 0;
  }

  function rareFrame(F) {
    const secs = F.crew?.shiftSecs ?? R.SHIFT_SECS;
    if (!R.rareAt(F.day, F.venue, F.t, rareO, secs)) { P.rare.offAll(); rareId = ''; return; }
    if (rareId !== rareO.id) {
      rareId = rareO.id;
      const g = rareGeo[rareId] ??= K.rare[rareId](low);
      P.rare.mesh.geometry = g; tris.rare = trisOf(g);
    }
    P.rare.put(0, rareO.x, F.calm && rareId === 'deer' ? 0 : rareO.y, rareO.z, rareO.yaw, 1, F.calm ? 0 : rareO.pitch, F.calm ? 0 : rareO.roll);
  }

  return {
    group,
    place(F) {
      if (!F || !(F.t >= 0)) return;
      acc += F.dt || 0; tick = acc >= 0.25; if (tick) acc = 0;
      accBird += F.dt || 0; const birdsDue = !F.low || accBird >= 0.1; if (birdsDue) accBird = 0;
      if (tick || !far(F, R.POND.x, R.POND.z)) ducks(F);
      geese(F);                                                                        // a few boxes at the edges: always cheap
      squirrels(F);
      if (birdsDue && (tick || !far(F, 0, 9))) birds(F);
      if (tick || !far(F, R.POND.x, R.POND.z)) frogs(F);
      bugsFrame(F);
      rareFrame(F);
      for (const k in P) P[k].done();
    },
    // What is on screen right now: draw calls and triangles (the budget tests and rr.living.stats()).
    stats() {
      let draws = 0, tri = 0;
      for (const k in P) if (P[k].mesh.visible) { draws++; tri += P[k].live * tris[k]; }
      if (bugs.visible) { draws++; tri += bugs.count * bugTris; }
      return { draws, tris: tri, pools: { duck: nDuck + nFam, goose: nGoose, squirrel: nSq, bird: nBird, frog: nFrog, bugs: nBug, rare: 1 } };
    },
  };
}
