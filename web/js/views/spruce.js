// Pacing lane: "Spruce up" (spruce.js), the visible cash sink. Each tier builds ONCE, the first time it is bought (or on
// load with it bought), and then only shows or hides: a crew that never spruces pays nothing. Everything is one
// InstancedMesh or one merged BufferGeometry per tier; only the fountain's spray moves (24 points).
//   1 white post sleeves + rails along the yard fence   2 bunting on a wire over the fence   3 planters and flowers
//   4 lamps along the lot path (bulbs are MeshBasic: no real light)   5 the fountain in the yard
import * as THREE from 'three';
import { mergeKit } from '../returnkit.js';   // layout lane: the fountain's stone and water are one mesh
import { SPRUCE, spruceTier, spruceLine, FENCE, fenceXs, LAMPS, FOUNTAIN, BEDS } from '../spruce.js';

const FLAGS = [0xe0463a, 0xf2c230, 0x3a8fd9, 0x57b560, 0xffffff, 0xd96bb0];

export default {
  id: 'spruce',
  venue: 0,
  create(ctx) {
    const root = new THREE.Group(); root.name = 'spruce'; ctx.scene.add(root);
    const lam = (c, extra) => new THREE.MeshLambertMaterial({ color: c, ...extra });
    const built = new Map();   // tier -> Group
    const xs = fenceXs();

    const make = {
      [SPRUCE.PAINT]() {
        const g = new THREE.Group();
        const sleeves = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 1.28, 0.22), lam(0xf4f1e8), xs.length);
        const m = new THREE.Matrix4(); xs.forEach((x, i) => { m.makeTranslation(x, 0.64, FENCE.z); sleeves.setMatrixAt(i, m); });
        sleeves.frustumCulled = false; g.add(sleeves);
        const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), lam(0xc9a13a), xs.length);
        xs.forEach((x, i) => { m.makeTranslation(x, 1.3, FENCE.z); caps.setMatrixAt(i, m); });
        caps.frustumCulled = false; g.add(caps);
        // the rail runs in the same three stretches as the fence's own, a little proud of it
        const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.1, 0.1), lam(0xf4f1e8), 3);
        [[-36.5, 57], [15, 26], [49.75, 30.5]].forEach(([x, len], i) => { m.makeScale(len, 1, 1); m.setPosition(x, 0.95, FENCE.z + 0.02); rails.setMatrixAt(i, m); });
        rails.frustumCulled = false; g.add(rails);
        return g;
      },
      [SPRUCE.BUNTING]() {
        const g = new THREE.Group();
        const pos = [], col = [], c = new THREE.Color();
        const SPAN = 20, Y0 = 2.7, SAG = 0.45;
        const poleXs = []; for (let x = -60; x <= 60; x += SPAN) poleXs.push(x);
        const wire = []; let k = 0;
        for (let i = 0; i < poleXs.length - 1; i++) {
          const a = poleXs[i], b = poleXs[i + 1];
          if ((a < 2 && b > -8) || (a < 34.5 && b > 28)) continue;   // never across the entrance or the cart gap
          const N = 14;
          for (let j = 0; j < N; j++) {
            const t = (j + 0.5) / N, x = a + (b - a) * t, y = Y0 - SAG * 4 * t * (1 - t);
            c.set(FLAGS[k++ % FLAGS.length]);
            pos.push(x - 0.3, y, FENCE.z - 0.1, x + 0.3, y, FENCE.z - 0.1, x, y - 0.55, FENCE.z - 0.1);
            for (let v = 0; v < 3; v++) col.push(c.r, c.g, c.b);
          }
          wire.push([a, b]);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        const flags = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); flags.frustumCulled = false; g.add(flags);
        const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.09, Y0 + 0.4, 6), lam(0x5a4636), poleXs.length);
        const m = new THREE.Matrix4(); poleXs.forEach((x, i) => { m.makeTranslation(x, (Y0 + 0.4) / 2, FENCE.z - 0.1); poles.setMatrixAt(i, m); });
        poles.frustumCulled = false; g.add(poles);
        return g;
      },
      [SPRUCE.FLOWERS]() {
        const g = new THREE.Group();
        const beds = BEDS.map(x => ({ x, z: FENCE.z - 1.1 }));
        const box = new THREE.InstancedMesh(new THREE.BoxGeometry(3.6, 0.35, 0.9), lam(0x6b4a2e), beds.length);
        const m = new THREE.Matrix4(); beds.forEach((b, i) => { m.makeTranslation(b.x, 0.18, b.z); box.setMatrixAt(i, m); });
        box.frustumCulled = false; g.add(box);
        const PER = 7, blooms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 5), lam(0xffffff), beds.length * PER);
        const c = new THREE.Color();
        beds.forEach((b, i) => { for (let j = 0; j < PER; j++) {
          m.makeTranslation(b.x - 1.5 + j * 0.5, 0.5 + ((i + j) % 3) * 0.05, b.z + (j % 2 ? 0.12 : -0.12)); blooms.setMatrixAt(i * PER + j, m);
          blooms.setColorAt(i * PER + j, c.set(FLAGS[(i + j) % FLAGS.length]));
        } });
        blooms.frustumCulled = false; g.add(blooms);
        return g;
      },
      [SPRUCE.LAMPS]() {
        const g = new THREE.Group();
        const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 2.8, 6), lam(0x23262c), LAMPS.length);
        const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }), LAMPS.length);
        const m = new THREE.Matrix4();
        LAMPS.forEach((l, i) => { m.makeTranslation(l.x, 1.4, l.z); poles.setMatrixAt(i, m); m.makeTranslation(l.x, 2.95, l.z); bulbs.setMatrixAt(i, m); });
        poles.frustumCulled = false; bulbs.frustumCulled = false; g.add(poles, bulbs);
        return g;
      },
      [SPRUCE.FOUNTAIN]() {
        const g = new THREE.Group(); g.position.set(FOUNTAIN.x, 0, FOUNTAIN.z);
        const at = y => new THREE.Matrix4().makeTranslation(0, y, 0);
        g.add(new THREE.Mesh(mergeKit([   // basin, water, column and bowl: one vertex-coloured mesh (was four draw calls)
          [new THREE.CylinderGeometry(FOUNTAIN.r, FOUNTAIN.r + 0.15, 0.6, 20), 0xb9b4a8, at(0.3)],
          [new THREE.CylinderGeometry(FOUNTAIN.r - 0.2, FOUNTAIN.r - 0.2, 0.05, 20), 0x4fb3e8, at(0.6)],
          [new THREE.CylinderGeometry(0.18, 0.3, 1.5, 10), 0xb9b4a8, at(1.2)],
          [new THREE.CylinderGeometry(0.9, 0.3, 0.3, 14), 0xb9b4a8, at(1.9)],
        ]), new THREE.MeshLambertMaterial({ vertexColors: true })));
        const N = 24, sp = new Float32Array(N * 3);
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
        const spray = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xcfeeff, size: 0.14, transparent: true, opacity: 0.9, depthWrite: false })); spray.frustumCulled = false; g.add(spray);
        g.userData.spray = (t) => {
          for (let i = 0; i < N; i++) {
            const ph = (t * 0.9 + i / N) % 1, a = i * 2.399, r = 0.15 + 0.85 * ph, y = 2.0 + 1.1 * Math.sin(Math.PI * ph) * (0.6 + 0.4 * ((i % 3) / 2)) - 0.6 * ph * ph;
            sp[i * 3] = Math.cos(a) * r; sp[i * 3 + 1] = y; sp[i * 3 + 2] = Math.sin(a) * r;
          }
          geo.attributes.position.needsUpdate = true;
        };
        return g;
      },
    };

    let tier = 0, on = true, fountain = null;
    const apply = () => {
      for (let k = 1; k <= SPRUCE.FOUNTAIN; k++) {
        if (tier >= k && !built.has(k)) { const g = make[k](); root.add(g); built.set(k, g); }
        const g = built.get(k); if (g) g.visible = on && tier >= k;
      }
      fountain = built.get(SPRUCE.FOUNTAIN)?.visible ? built.get(SPRUCE.FOUNTAIN) : null;
    };
    return {
      show(v) { on = v; apply(); },
      onSnapshot(s) { const t = spruceTier(s?.up ?? ctx.crew?.()?.up); if (t !== tier) { tier = t; apply(); } },
      onEvent(e) { if (e.t === 'buy' && e.id === 'spruce') { ctx.SFX?.jackpot?.(); ctx.feed?.(spruceLine(e.level), '#8be28b'); } },
      tick(dt, t) { fountain?.userData.spray(t); },
    };
  },
};
