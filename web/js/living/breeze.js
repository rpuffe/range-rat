// The Living World: breeze. The range moves with the wind and carries on with its day.
//
// Shader-driven (a frame writes no matrices): the Spruce up bunting and flowers, the scenery flowers, 40 drifting leaves
// (16 on Low), ripples and lily pads on the pond, dust swirls on the mud flat, the Club's sprinklers. Small toy pools moved
// a few times a second: the traffic on a road behind the lot, a fish jumping, one prop a venue (a blown bag, a lost
// balloon, a beach ball) and one thing in the sky (a banner plane, a hot-air balloon, a satellite and a shooting star).
// Rules: breezerules.js. Shapes and shaders: breezekit.js. All of it a function of F.t and F.day: every seat sees the
// same bus. Cost: at most 8 draw calls at any venue (usually 5 to 7), none when nothing is on screen, ~2k triangles.
// Reduce Motion: the bunting and flowers hold still, leaves drift slowly without tumbling, no fish jump, cars still pass.
import * as THREE from 'three';
import { makePool } from './toykit.js';
import { clamp01 } from './clock.js';
import { VEHICLES, vehicleAt, propAt, skyAt, fishAt, FISH, POND } from './breezerules.js';
import { makeUniforms, patchSway, tagTips, BUNTING, FLOWER_BOX, SCENERY_FLOWER, buildLeaves, buildRings, buildSpray, buildLilies, fishPool, vehicleGeos, propGeo, skyGeo } from './breezekit.js';

const FAR = 60, FAR_LOW = 40, SLOW = 1 / 15;   // beyond FAR metres from the camera, toy pools update at 15 Hz
const isSceneryFlower = o => o.isInstancedMesh && o.geometry?.type === 'IcosahedronGeometry' && o.geometry.parameters.radius === 0.11 && o.material?.emissive?.getHex() === 0x2a1a0c;

export function buildBreeze({ scene, low, ctx }) {
  const group = new THREE.Group(); group.name = 'living-breeze';
  const U = makeUniforms();
  const leaves = buildLeaves(U, low), rings = buildRings(U, low), spray = buildSpray(U, low), lilies = buildLilies(U, low), fish = fishPool(low);
  const geos = vehicleGeos(low), cars = geos.map(g => makePool(g, 1, { tint: true, name: 'breeze-' + g.uuid.slice(0, 4) }));
  const prop = makePool(propGeo('bag', low), 1, { name: 'breeze-prop' }), sky = makePool(skyGeo('sat', low), 2, { name: 'breeze-sky' });
  const propGeos = {}, skyGeos = {};   // built the first time a venue wants them
  group.add(leaves.mesh, rings.mesh, spray.mesh, lilies.pool.mesh, fish.mesh, prop.mesh, sky.mesh, ...cars.map(c => c.mesh));
  const meshes = [leaves.mesh, rings.mesh, spray.mesh, lilies.pool.mesh, fish.mesh, prop.mesh, sky.mesh, ...cars.map(c => c.mesh)];
  const tris = new Map(meshes.map(m => [m, (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3]));
  tris.set(leaves.mesh, 2); tris.set(rings.mesh, rings.tris / rings.n); tris.set(spray.mesh, 4);
  const pools = new Map([prop, sky, fish, lilies.pool, ...cars].map(p => [p.mesh, p]));   // a pool draws only the copies that are on

  let day = -1, venue = -1, smoothed = -1, find = 99, bunting = null, flowers = null, scenery = null;
  const acc = { cars: 9, prop: 9, sky: 9, fish: 9 }, veh = {}, pr = {}, skyOut = [{}, {}], fo = {};
  let propKind = '', skyKind = '';
  const due = (key, dt, dist, low) => { acc[key] += dt; if (dist > (low ? FAR_LOW : FAR) && acc[key] < SLOW) return false; acc[key] = 0; return true; };
  const dist = (cam, x, y, z) => Math.hypot(cam.x - x, cam.y - y, cam.z - z);

  // The bunting, the Spruce up flowers and the scenery flowers appear when their view builds them: look every 1.5 s,
  // then stop. A material shared with anything that is not a flower is never patched.
  const lookup = F => {
    const tier = F.crew?.up?.spruce ?? 0;   // nothing to find before the crew owns it: no walk of the scene
    if (!bunting && tier >= 2) { const m = scene.getObjectByName('spruce-bunting'); if (m?.material) { tagTips(m.geometry); patchSway(m.material, U, 'bunting', BUNTING.decl, BUNTING.body); bunting = m; } }
    if (!flowers && tier >= 3) { const m = scene.getObjectByName('spruce-flowers'); if (m?.material) { patchSway(m.material, U, 'flowerbox', FLOWER_BOX.decl, FLOWER_BOX.body); flowers = m; } }
    if (!scenery) scene.traverse(o => { if (!scenery && isSceneryFlower(o)) { patchSway(o.material, U, 'flower', SCENERY_FLOWER.decl, SCENERY_FLOWER.body); scenery = o; } });
  };

  function place(F) {
    const dt = Math.min(F.dt || 0, 0.25), cam = F.cam, w = F.wind, k = w.k;
    smoothed = smoothed < 0 ? k : smoothed + (k - smoothed) * (1 - Math.exp(-dt / 5));
    U.uT.value = F.t; U.uK.value = smoothed; U.uCalm.value = F.calm ? 1 : 0; U.uDir.value.set(w.x, w.z);
    U.uGust.value = F.calm ? 0 : 0.25 + 0.75 * clamp01((k - 0.2) / 0.8);          // calm: the bunting and flowers hold still
    U.uAct.value = clamp01(0.1 + k * 1.1);                                      // more leaves come loose as the breeze rises
    U.uDust.value = F.calm ? 0.4 * clamp01((smoothed - 0.28) / 0.2) : clamp01((smoothed - 0.28) / 0.2);
    if ((find += dt) > 1.5 && !(bunting && flowers && scenery)) { find = 0; lookup(F); }

    if (F.day !== day) { day = F.day; leaves.setDay(day); venue = -1; }
    if (F.venue !== venue) {
      venue = F.venue; rings.setWorld(venue, day); lilies.setDay(day);
      const pk = ['bag', '', 'balloon', 'beachball', '', ''][venue]; propKind = pk || '';
      if (pk) prop.mesh.geometry = propGeos[pk] ??= propGeo(pk, low); else prop.offAll();
      const sk = ['', '', 'plane', 'plane', 'hotair', 'sat'][venue]; skyKind = sk;
      if (sk) sky.mesh.geometry = skyGeos[sk] ??= skyGeo(sk, low); else sky.offAll();
      prop.done(); sky.done();
    }
    leaves.mesh.visible = true;
    const pondOn = venue >= 1 && F.crew?.pond?.unlocked !== false;   // no pads, ripples or fish on the closed pond's mud (Club day 1)
    rings.mesh.visible = pondOn || U.uDust.value > 0.02;
    lilies.pool.mesh.visible = pondOn;
    const nearPond = dist(cam, POND.x, 0, POND.z) < 130;
    rings.mesh.visible = rings.mesh.visible && nearPond; lilies.pool.mesh.visible = lilies.pool.mesh.visible && nearPond;
    spray.mesh.visible = venue === 1 && dist(cam, 0, 0, -105) < 170;

    // fish: a one-second arc and its splash (the ring is in the rings mesh, from the same numbers)
    if (pondOn && !F.calm && nearPond) {
      if (due('fish', dt, dist(cam, POND.x, 0, POND.z), F.low)) {
        for (let f = 0; f < FISH; f++) { fishAt(f, F.t, day, fo); if (fo.on) fish.put(f, fo.x, fo.y - 0.05, fo.z, fo.yaw, 1, fo.pitch); else fish.off(f); }
        fish.done();
      }
    } else if (fish.live) { fish.offAll(); fish.done(); }

    // traffic: nothing on the road costs nothing
    const v = vehicleAt(F.t, day, veh);
    if (!v) { for (let i = 0; i < cars.length; i++) if (cars[i].live) { cars[i].offAll(); cars[i].done(); } }
    else if (due('cars', dt, dist(cam, v.x, 1, v.z), F.low) || !cars[v.kind].live) {
      for (let i = 0; i < cars.length; i++) {
        if (i !== v.kind) { cars[i].offAll(); cars[i].done(); continue; }
        if (i === 0) cars[0].tint(0, v.paint);
        cars[i].put(0, v.x, 0, v.z, v.yaw); cars[i].done();
      }
    }

    // the venue's prop and the sky
    const p = propKind ? propAt(venue, F.t, day, w, pr) : null;
    if (!p || p.s < 0.01) { if (prop.live) { prop.offAll(); prop.done(); } }
    else if (due('prop', dt, dist(cam, p.x, p.y, p.z), F.low)) { prop.put(0, p.x, p.y, p.z, p.yaw, p.s, F.calm ? 0 : p.pitch, F.calm ? 0 : p.roll); prop.done(); }
    const n = skyKind ? skyAt(venue, F.t, day, skyOut) : 0;
    if (!n) { if (sky.live) { sky.offAll(); sky.done(); } }
    else if (due('sky', dt, 999, F.low)) {
      const a = skyOut[0], s = skyOut[1];
      sky.put(0, a.x, a.y, a.z, a.yaw, a.s);
      if (n > 1 && s.s > 0.01) { // a shooting star: the thin box stretched along its own direction of travel
        const hz = Math.hypot(s.dx, s.dz);
        sky.put(1, s.x, s.y, s.z, Math.atan2(s.dx, s.dz), 0.5 * s.s, Math.atan2(hz, s.dy), 0, 14 * s.s);
      } else sky.off(1);
      sky.done();
    }
  }

  function stats() {
    let draws = 0, triangles = 0;
    for (const m of meshes) if (m.visible) { draws++; triangles += tris.get(m) * (pools.get(m)?.live ?? m.count); }
    return { draws, tris: triangles, venue, day, bunting: !!bunting, flowers: !!flowers, scenery: !!scenery, smoothedWind: smoothed };
  }
  return { group, place, stats, meshes, uniforms: U, VEHICLES };
}
