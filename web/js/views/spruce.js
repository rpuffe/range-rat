// Pacing lane: "Spruce up" (spruce.js), the visible cash sink. Each tier builds ONCE, the first time it is bought (or on
// load with it bought), and then only shows or hides: a crew that never spruces pays nothing. Everything is one
// InstancedMesh or one merged BufferGeometry per tier; short celebrations reuse the existing buffers.
//   1 white post sleeves + rails along the yard fence   2 bunting on a wire over the fence   3 planters and flowers
//   4 lamps along the lot path (bulbs are MeshBasic: no real light)   5 the fountain in the yard
import * as THREE from 'three';
import * as SET from '../settings.js';
import { mergeParts } from '../boxmerge.js';
import { mergeKit } from '../returnkit.js';   // layout lane: the fountain's stone and water are one mesh
import { flowerBoxGeometry } from '../landscape.js';
import { SPRUCE, spruceTier, spruceLine, FENCE, FENCE_RUNS, fenceXs, LAMPS, FOUNTAIN, BEDS } from '../spruce.js';

// A travelling pulse, at rest at both ends, including the last tick after a slow frame.
function wave(u, offset) {
  const phase = u * 3 - offset * 2;
  return phase <= 0 || phase >= 1 ? 0 : Math.sin(Math.PI * phase);
}

function fountainDuck() {
  const duck = (color,y,z,w,h,d,x=0) => ({color,x,y,z,g:new THREE.SphereGeometry(1,12,8).scale(w,h,d)});
  return new THREE.Mesh(mergeParts([
    duck(0xffb117,0,0,.37,.263,.43),duck(0xffcd28,.292,.201,.28,.277,.271),
    duck(0xff5618,.252,.475,.167,.062,.136),duck(0xffcc1a,.133,-.337,.152,.13,.172),
    ...[-1,1].flatMap(d=>[duck(0xffda39,.014,0,.12,.15,.264,d*.303),
      duck(0x25212e,.37,.421,.041,.049,.047,d*.12)]),
    duck(0x117566,.52,.205,.21,.117,.213), duck(0x087369,.499,.38,.226,.027,.186),
  ]), new THREE.MeshLambertMaterial({vertexColors:true}));
}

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
        g.userData.cheer = u => {
          xs.forEach((x,i) => {
            const lift = wave(u, i / xs.length);
            caps.setMatrixAt(i, m.makeTranslation(x,1.3 + lift*.31,FENCE.z));
          });
          caps.instanceMatrix.needsUpdate = true;
        };
        caps.frustumCulled = false; g.add(caps);
        // the rail runs in the same three stretches as the fence's own, a little proud of it
        const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.1, 0.1), lam(0xf4f1e8), 3);
        FENCE_RUNS.forEach(([x, len], i) => { m.makeScale(len, 1, 1); m.setPosition(x, 0.95, FENCE.z + 0.02); rails.setMatrixAt(i, m); });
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
          if (FENCE.gaps.some(([g0, g1]) => a < g1 && b > g0)) continue;   // never across the entrance or the cart gap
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
        g.userData.cheer = u => {
          const live = geo.attributes.position;
          for (let i=2;i<live.count;i+=3) {
            const lift = wave(u,i/live.count);
            live.setXYZ(i,pos[3*i],pos[3*i+1]+.45*lift,pos[3*i+2]-.52*lift);
          }
          live.needsUpdate = true;
        };
        const flags = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); flags.frustumCulled = false; flags.name = 'spruce-bunting'; g.add(flags);
        const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.09, Y0 + 0.4, 6), lam(0x5a4636), poleXs.length);
        const m = new THREE.Matrix4(); poleXs.forEach((x, i) => { m.makeTranslation(x, (Y0 + 0.4) / 2, FENCE.z - 0.1); poles.setMatrixAt(i, m); });
        poles.frustumCulled = false; g.add(poles);
        return g;
      },
      [SPRUCE.FLOWERS]() {
        const g = new THREE.Group();
        const beds = BEDS.map(x => ({ x, z: FENCE.z - 1.1 }));
        const box = new THREE.InstancedMesh(flowerBoxGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), beds.length);
        const m = new THREE.Matrix4();
        beds.forEach((b, i) => box.setMatrixAt(i, m.makeTranslation(b.x, 0, b.z)));
        g.userData.cheer = u => {
          beds.forEach(({x,z},i) => {
            const hop = wave(u,i/beds.length);
            if (hop) m.makeRotationZ(.092*hop*(i%2 ? 1 : -1)).setPosition(x,.39*hop,z);
            else m.makeTranslation(x,0,z);
            box.setMatrixAt(i,m);
          });
          box.instanceMatrix.needsUpdate = true;
        };
        box.name = 'spruce-flowers';
        g.add(box);
        return g;
      },
      [SPRUCE.LAMPS]() {
        const g = new THREE.Group();
        const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 2.8, 6), lam(0x23262c), LAMPS.length);
        const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }), LAMPS.length);
        const m = new THREE.Matrix4();
        LAMPS.forEach((l, i) => { m.makeTranslation(l.x, 1.4, l.z); poles.setMatrixAt(i, m); m.makeTranslation(l.x, 2.95, l.z); bulbs.setMatrixAt(i, m); });
        const glow = new THREE.Color();
        bulbs.material.color.setHex(0xffffff);
        g.userData.cheer = u => {
          LAMPS.forEach((l,i) => {
            const pulse = wave(u,Math.floor(i/2)/3);
            bulbs.setColorAt(i,glow.setHex(0xffe9a8).lerp(palette[i],pulse));
            bulbs.setMatrixAt(i,m.makeScale(1+pulse,1+pulse,1+pulse).setPosition(l.x,2.95,l.z));
          });
          bulbs.instanceColor.needsUpdate = bulbs.instanceMatrix.needsUpdate = true;
        };
        const palette = FLAGS.map(color=>new THREE.Color(color));
        g.userData.cheer(0);
        poles.frustumCulled = false; bulbs.frustumCulled = false; g.add(poles, bulbs);
        return g;
      },
      [SPRUCE.FOUNTAIN]() {
        const g = new THREE.Group(); g.position.set(FOUNTAIN.x, 0, FOUNTAIN.z);
        const at = y => new THREE.Matrix4().makeTranslation(0, y, 0);
        g.add(new THREE.Mesh(mergeKit([   // basin, water, column and bowl: one vertex-coloured mesh (was four draw calls)
          [new THREE.CylinderGeometry(FOUNTAIN.r, FOUNTAIN.r + 0.15, 0.6, 20), 0x1d716f, at(0.3)],
          [new THREE.CylinderGeometry(2.29,2.29,.085,24), 0xffc046, at(.51)],
          [new THREE.CylinderGeometry(2.39,2.39,.14,24), 0xfce6b1, at(.09)],
          [new THREE.TorusGeometry(2.119,.108,6,32).rotateX(Math.PI/2), 0xffedc5, at(.61)],
          [new THREE.CylinderGeometry(.92,.92,.082,16), 0xffc046, at(2.045)],
          [new THREE.CylinderGeometry(.84,.84,.032,16), 0x4fb3e8, at(2.102)],
          [new THREE.CylinderGeometry(.39,.49,.21,12), 0xffc046, at(.721)],
          [new THREE.CylinderGeometry(FOUNTAIN.r - 0.2, FOUNTAIN.r - 0.2, 0.05, 20), 0x4fb3e8, at(0.6)],
          [new THREE.CylinderGeometry(0.18, 0.3, 1.5, 10), 0xffebbf, at(1.2)],
          [new THREE.CylinderGeometry(0.9, 0.3, 0.3, 14), 0x1d716f, at(1.9)],
        ]), new THREE.MeshLambertMaterial({ vertexColors: true })));
        const duck = fountainDuck(); g.add(duck);
        let launch = 0;
        g.userData.cheer = u => {
          launch = 4*u*(1-u);
          duck.rotation.x = u >= 1 ? 0 : -Math.PI*2*u;
        };
        const N = 24, sp = new Float32Array(N * 3);
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
        const spray = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xcfeeff, size: 0.14, transparent: true, opacity: 0.9, depthWrite: false })); spray.frustumCulled = false; g.add(spray);
        g.userData.spray = (t) => {
          duck.position.set(0,2.28 + .055*Math.sin(t*4) + launch*2.5,0);
          duck.rotation.y = -1.57 + .52*Math.sin(t*1.7);
          duck.rotation.z = .095*Math.sin(t*3);

          for (let i = 0; i < N; i++) {
            const ph = (t * 0.9 + i / N) % 1, a = i * 2.399, r = 0.15 + 0.85 * ph, y = 2.0 + (1.1 + 2.28*launch) * Math.sin(Math.PI * ph) * (0.6 + 0.4 * ((i % 3) / 2)) - 0.6 * ph * ph;
            sp[i * 3] = Math.cos(a) * r; sp[i * 3 + 1] = y; sp[i * 3 + 2] = Math.sin(a) * r;
          }
          geo.attributes.position.needsUpdate = true;
        };
        return g;
      },
    };

    let tier = 0, on = true, fountain = null;
    let elapsed = -1, occupied = false;
    const celebrate = () => { if (elapsed < 0 && !SET.get().reduceMotion) elapsed = 0; };
    const apply = () => {
      for (let k = 1; k <= SPRUCE.FOUNTAIN; k++) {
        if (tier >= k && !built.has(k)) { const g = make[k](); root.add(g); built.set(k, g); }
        const g = built.get(k); if (g) g.visible = on && tier >= k;
      }
      fountain = built.get(SPRUCE.FOUNTAIN)?.visible ? built.get(SPRUCE.FOUNTAIN) : null;
    };
    return {
      show(v) { on = v; apply(); },
      onSnapshot(s) {
        const t = spruceTier(s?.up ?? ctx.crew?.()?.up);
        if (t !== tier) { tier = t; apply(); }
        const near = !!fountain && !!s?.players?.some(p =>
          !p.helper && (p.x-FOUNTAIN.x)**2 + (p.z-FOUNTAIN.z)**2 < (occupied ? 25 : 16));
        if (near && !occupied) celebrate();
        occupied = near;
      },
      onEvent(e) {
        if (e.t === 'buy' && e.id === 'spruce') {
          ctx.SFX?.jackpot?.(); ctx.feed?.(spruceLine(e.level), '#8be28b');
          celebrate();
        } else if (tier && ((e.t === 'washed' && e.id) || (e.t === 'cash' && e.kind !== 'helper' && e.n > 0))) celebrate();
      },
      tick(dt, t) {
        if (elapsed >= 0) {
          elapsed += dt;
          const u = SET.get().reduceMotion ? 1 : Math.min(1,elapsed/1.8);
          for (const g of built.values()) g.userData.cheer(u);
          if (u === 1) elapsed = -1;
        }
        fountain?.userData.spray(t);
      },
    };
  },
};
