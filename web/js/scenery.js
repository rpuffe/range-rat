// Decorative scenery for Range Rat: nets, fence, trees, hills, the customer
// parking lot and entrance arch, a clubhouse backdrop, and small props.
// Everything happens inside createScenery(); this module has no side effects.
import * as THREE from 'three';
import { venueMotion, gateGeometry, houseGeometry, liveries, replaceShape } from './venueart.js';
import { dispenserShell } from './utilitykit.js';
import { DISPENSER } from './layout.js';
import { clubhouseFront, clubhouseWindows, treeCrown, waterTower } from './pocketmuni.js';
import { SIGN_BY_ID, yawOf, tagSign } from './signs.js';
import { MAP, creekProject } from './map.js';
import * as TEX from './textures.js';   // the shared textures (preloaded behind the title card)
import { WALK_Z } from './bays.js';
import { mergeParts } from './boxmerge.js';
import { YARD_BOARD, boardFrameParts, paintBoard } from './targetkit.js';
import { FENCE, FENCE_RUNS, fenceXs } from './spruce.js';
import { evergreen, leafyCrown, parkHills } from './park.js';
import { treeSpots } from './treespots.js';   // fb4-polish: where the trees stand   // map review R9: the fence's gaps and stretches, one copy

// Key coordinates for the customer-arrival feature (metres, world space).
// path runs from a parked car, across the lot, through the gate, to the stand.
export const ENTRANCE = {
  lot: { x: -10, z: 31 },
  gate: { x: -3, z: 9.5 },
  path: [[-12, 35.5], [-12, 31], [-3, 31], [-3, 20], [-3, 9.5], [-3, 5.5], [8, 5.5], [18, 5.5], [23.5, 6.8]],   // ends at the basket (layout.js BASKET_POINT)
};

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createScenery(scene, { lowDetail = false } = {}) {
  const rnd = mulberry32(20240611);
  const R = (a, b) => a + (b - a) * rnd();
  const root = new THREE.Group();
  root.name = 'scenery';
  scene.add(root);

  const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  // Build an InstancedMesh from item descriptors:
  // { p:[x,y,z], ry, rx, rz, s:[sx,sy,sz] | number, c: colour }
  function inst(geo, mat, items, { shadow = false } = {}) {
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach((it, i) => {
      dummy.position.set(it.p[0], it.p[1], it.p[2]);
      dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      const s = it.s === undefined ? 1 : it.s;
      if (typeof s === 'number') dummy.scale.set(s, s, s); else dummy.scale.set(s[0], s[1], s[2]);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (it.c !== undefined) mesh.setColorAt(i, tmpColor.set(it.c));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    root.add(mesh);
    return mesh;
  }
  const mesh = (geo, mat, x, y, z, shadow = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = shadow;
    root.add(m);
    return m;
  };
  const flatPlane = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const flatCircle = (seg = 20) => new THREE.CircleGeometry(1, seg).rotateX(-Math.PI / 2);
  const decalOpts = (f) => ({ polygonOffset: true, polygonOffsetFactor: -f, polygonOffsetUnits: -f });

  // Shared materials
  const woodDark = TEX.mat('wood', 0x6b5a45, { world: 1 });
  const white = lambert(0xffffff);

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // Shared bags filled by several sections, built into InstancedMeshes in "Flora".
  const bushes = [];
  const flowers = [];
  const flags = { mesh: null, items: [] };
  const FLOWER_COLS = [0xf06a8a, 0xffd23f, 0xf4f0e6, 0xff8a3d, 0xb58cf0, 0xff5a4a];
  const addBush = (x, y, z, s) => bushes.push({ p: [x, y, z], s: [s * R(1.0, 1.5), s * R(0.55, 0.8), s * R(0.9, 1.3)], ry: R(0, 3), c: tmpColor.setHSL(R(0.22, 0.31), R(0.4, 0.55), R(0.22, 0.32)).clone() });
  const addFlowers = (x, y, z, spread, n) => {
    for (let i = 0; i < n; i++) flowers.push({ p: [x + R(-spread, spread), y + R(0, 0.12), z + R(-spread * 0.4, spread * 0.4)], s: R(0.8, 1.3), c: FLOWER_COLS[(rnd() * FLOWER_COLS.length) | 0] });
  };

  // ---------- 7. Ground variation ----------
  {
    const rough = TEX.mat('grass', 0x6d9440, { world: 2.4, mode: 'top', macro: 0.35, ...decalOpts(2) });
    inst(flatPlane(), rough, [
      { p: [-207.5, 0.01, 0], s: [285, 1, 700] },
      { p: [207.5, 0.01, 0], s: [285, 1, 700] },
    ]);
    // gravel strip under the fence (broken at the entrance gap and cart gap)
    inst(flatPlane(), TEX.mat('gravel', 0xb7a98a, { world: 0.6, mode: 'top', ...decalOpts(3) }),
      FENCE_RUNS.map(([x, len]) => ({ p: [x, 0.012, FENCE.z], s: [len, 1, 1.5] })));
    // subtle decals on the field: target greens and dark tufts (flat, y <= 0.02)
    const greens = [];
    const flagSpots = [];
    for (const { x, z, r } of MAP.FLAGS.map((f, i) => ({ ...f, r: [6, 7, 7][i] ?? 6 }))) {
      greens.push({ p: [x, 0.016, z], s: [r * 1.22, 1, r * 1.22], c: 0x5a9044 });   // fringe
      greens.push({ p: [x, 0.018, z], s: [r, 1, r], c: 0x6aa352 });
      greens.push({ p: [x, 0.02, z], s: [r * 0.45, 1, r * 0.45], c: 0x7db85c });
      flagSpots.push({ x, z, ph: R(0, 6) });
    }
    inst(flatCircle(28), TEX.mat('mow', 0xffffff, { world: 2, mode: 'top', macro: 0.3, ...decalOpts(4) }), greens);
    flags.items = []; flags.mesh = null;   // the flags themselves are terrain.js's (Dimple Creek)
    const tufts = [];
    for (let i = 0; i < (lowDetail ? 14 : 28); i++) {
      const x = R(-56, 56), z = R(-180, -12);
      if (Math.hypot(x + 12, z + 78) < 12 || creekProject(x, z).d < MAP.CREEK.HW + 1.5) continue;   // not in the pond or the creek
      tufts.push({ p: [x, 0.017, z], s: [R(0.5, 1.2), 1, R(0.4, 0.9)], ry: R(0, 3) });
    }
    inst(flatCircle(10), TEX.mat('grass', 0x4e7c2e, { world: 2, mode: 'top', macro: 0.3, ...decalOpts(4) }), tufts);
  }

  // ---------- 1. Range boundaries ----------
  let rightPoles = null;   // the right net's poles, their own mesh so the County can move them out with the net
  {
    const gridTex = canvasTex(64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(235,240,235,1)';
      g.lineWidth = 3;
      g.strokeRect(0, 0, w, h);
    });
    gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping;
    gridTex.anisotropy = 4;
    const netMat = new THREE.MeshBasicMaterial({
      map: gridTex, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false,
    });
    const netGeo = (len, h) => {
      const g = new THREE.PlaneGeometry(len, h);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 2.5, uv.getY(i) * h / 2.5);
      return g;
    };
    const sideGeo = netGeo(185, 12).rotateY(Math.PI / 2);
    for (const sx of [-MAP.NETS.side, MAP.NETS.side]) mesh(sideGeo, netMat, sx, 8, -97.5);
    mesh(netGeo(130, 12), netMat, 0, 8, MAP.NETS.back);

    const poles = [], right = [], poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 16, 6), poleMat = TEX.mat('metal', 0x6e747a, { repeat: [1, 10] });
    for (const sx of [-MAP.NETS.side, MAP.NETS.side]) for (let z = -5; z >= MAP.NETS.back - 0.1; z -= 14.7) (sx > 0 ? right : poles).push({ p: [sx, 8, z] });
    for (let x = -MAP.NETS.side; x <= MAP.NETS.side + 0.1; x += 12.9) poles.push({ p: [x, 8, MAP.NETS.back] });
    inst(poleGeo, poleMat, poles);
    rightPoles = inst(poleGeo, poleMat, right);

    // fence posts along z 9.5 with gaps for the entrance (-8..2) and the cart park (28..37.5: spruce.js FENCE; map
    // review R9: the second cart's spot is x 35, so the gap used to end in the middle of it)
    const posts = fenceXs().map(x => ({ p: [x, 0.6, FENCE.z] }));
    const fenceMat = lambert(0x3f7a45), railMat = TEX.mat('wood', 0x3f7a45, { world: 1 });   // painted rails: the grain runs along them
    inst(new THREE.BoxGeometry(0.15, 1.2, 0.15), fenceMat, posts);
    inst(new THREE.BoxGeometry(1, 0.08, 0.06), railMat, FENCE_RUNS.map(([x, len]) => ({ p: [x, 0.95, FENCE.z], s: [len, 1, 1] })));
  }

  const shadeTrees = [];
  // ---------- 2. Trees ----------
  const sway = { mesh: null, items: [], acc: 0 };
  {
    // fb4-polish: placement lives in treespots.js (pure, tested), same seeded draws; none near a County house.
    const trees = treeSpots(rnd, lowDetail).map(t => ({ ...t, col: new THREE.Color(t.base).offsetHSL(...t.hsl), trunkH: 1.6 * t.s }));
    // Layered tree lines outside the playable perimeter, using an independent
    // random stream to keep the original park, yard and flower placements.
    const grove = mulberry32(8102);
    for (let i = 0; i < (lowDetail ? 44 : 78); i++) {
      const back = i % 3 === 0;
      const x = (grove() - 0.5) * 244, z = back ? -238 - grove() * 28 : 50 + grove() * 25;
      const s = 0.92 + grove() * 1.32;
      trees.push({ x, z, s, cone: i % 5 === 0, trunkH: 1.55 * s, ph: i,
        col: new THREE.Color([0x6ca92c, 0x409542, 0x93bf31, 0x548d32, 0xf79c22][i % 5]) });
    }
    // Stagger small groves just outside both nets and behind the clubhouse.
    // Stack crowns at different heights without adding a separate tree batch.
    for (const [cx, cz] of [[-76, -18], [76, -36], [-76, -95], [76, -131], [39, 35], [62, 36], [-44, 23]]) {
      for (let i = 0; i < (lowDetail ? 4 : 6); i++) {
        const s = [1.28, 1.86, 1.52, 1.04, 1.1, 1.37][i];
        trees.push({ x: cx + (i % 3 - 1) * 4.3 + (i >= 3 ? 1 : 0), z: cz + (i >= 3 ? -4 : i % 2),
          s, cone: i === 2, trunkH: 1.55 * s, ph: i,
          col: new THREE.Color([0x59962e, 0x82b932, 0x338650, 0x9cc339, 0x418835, 0x6db633][i]) });
      }
    }
    // Frame the clubhouse and the return from the fairway. Behind the
    // buildings and the parking lot, outside both service entrances.
    for (const [x, z, s, color] of [
      [12, 28, 1.45, 0x9ac531], [19, 25, 1.92, 0x78b825], [24, 31, 1.65, 0x35965b],
      [35, 24, 1.9, 0x8ac333], [40, 20, 1.42, 0x66ac31], [44, 30, 2.36, 0x499944],
      [63, 23, 1.82, 0x7eb632], [-33, 22, 2.3, 0x87be34], [-37, 29, 1.58, 0xe69421],
    ]) trees.push({ x, z, s, cone: false, trunkH: 1.75 * s, ph: x, col: new THREE.Color(color) });
    for (const t of trees) if (Math.abs(t.x) < 100 && t.z > -40) shadeTrees.push(t);
    const trunks = trees.map(t => ({ p: [t.x, 0, t.z], s: [t.s, t.trunkH, t.s] }));
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 1, 6).translate(0, 0.5, 0);
    inst(trunkGeo, TEX.mat('bark', 0x6b4a2e, { world: 0.8, bump: 1.5 }), trunks);

    // faint warm emissive = golden-hour rim lift without any lights
    const canopyMat = lambert(0xffffff, { emissive: 0x071603, vertexColors: true });
    // Reserve the roundest silhouette for the grove beside the yard.
    const close = t => t.z > 12 && t.z < 43 && Math.abs(t.x) < 68;
    for (const [shape, geo] of [['pine', evergreen()], ['yard', leafyCrown(true)], ['distant', leafyCrown()]]) {
      const isCone = shape === 'pine';
      const list = trees.filter(t => isCone ? t.cone : !t.cone && close(t) === (shape === 'yard'));
      const items = list.map(t => isCone
        ? { p: [t.x, t.trunkH * 0.8, t.z], s: [2.2 * t.s, 5.6 * t.s, 2.2 * t.s], c: t.col }
        : { p: [t.x, t.trunkH + 1.6 * t.s, t.z], s: [2.5 * t.s, 2.2 * t.s, 2.5 * t.s], ry: t.ph, c: t.col });
      const m = inst(geo, canopyMat, items);
      list.forEach((t, i) => sway.items.push({ m, i, it: items[i], ph: t.ph }));
    }
    sway.meshes = sway.items.reduce((a, o) => (a.includes(o.m) ? a : a.concat(o.m)), []);
  }

  // ---------- 3. Distant hills ----------
  {
    // Preserve the six placement draws per former hill for the lot and clubhouse.
    for (let i = 0; i < 6 * (lowDetail ? 16 : 26); i++) rnd();
    const hills = mesh(parkHills(lowDetail), lambert(0xffffff, { vertexColors:true, emissive:0x0d2a17 }), 0,0,0);
    hills.name = 'park-hills';
  }

  let motion;
  let setArch = () => {}, paintHouse = () => {};   // playthrough 4 B9: section 4 fills it in (the arch sign)
  // ---------- 4. Parking lot and entrance ----------
  {
    mesh(new THREE.PlaneGeometry(36, 22).rotateX(-Math.PI / 2), TEX.mat('asphalt', 0x3a3d42, { world: 3, mode: 'top', ...decalOpts(2) }), -10, 0.01, 31);
    // bay lines (skip the two beside the walkway stall at x -3)
    const lines = [];
    for (let x = -25.5; x <= 7.6; x += 3) {
      if (Math.abs(x + 4.5) < 0.1 || Math.abs(x + 1.5) < 0.1) { lines.push({ p: [x, 0.02, 38.75], s: [0.12, 1, 5.5] }); continue; }
      lines.push({ p: [x, 0.02, 23.75], s: [0.12, 1, 5.5] });
      lines.push({ p: [x, 0.02, 38.75], s: [0.12, 1, 5.5] });
    }
    inst(new THREE.BoxGeometry(1, 0.02, 1), lambert(0xe9e6dc), lines);

    // cars
    const cars = [
      [-24, 23.8, Math.PI, 0xc0392b], [-18, 23.8, Math.PI, 0x2f6fb5], [3, 23.8, Math.PI, 0xe0b43a],
      [-15, 38.7, 0, 0xdadada], [-12, 38.7, 0, 0x3b7a4a], [-6, 38.7, 0, 0x6a4a8a],
    ];
    const bodies = [], cabins = [], wheels = [];
    const M = new THREE.Matrix4(), L = new THREE.Matrix4(), P = new THREE.Matrix4();
    const bodyM = [], cabinM = [], wheelM = [], bodyC = [];
    const place = (arr, car, lx, ly, lz, sx = 1, sy = 1, sz = 1, rz = 0) => {
      const [cx, cz, yaw] = car;
      M.makeRotationY(yaw + R(-0.03, 0.03));
      M.setPosition(cx + R(-0.12, 0.12), 0, cz);
      dummy.position.set(lx, ly, lz); dummy.rotation.set(0, 0, rz); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
      L.copy(dummy.matrix);
      P.multiplyMatrices(M, L);
      arr.push(P.clone());
    };
    for (const car of cars) {
      place(bodyM, car, 0, 0.55, 0); bodyC.push(car[3]);
      place(cabinM, car, 0, 1.17, -0.2);
      for (const [wx, wz] of [[-0.9, -1.4], [0.9, -1.4], [-0.9, 1.4], [0.9, 1.4]]) place(wheelM, car, wx, 0.33, wz, 1, 1, 1, Math.PI / 2);
    }
    const instM = (geo, mat, mats, colors, shadow) => {
      const m = new THREE.InstancedMesh(geo, mat, mats.length);
      mats.forEach((mm, i) => { m.setMatrixAt(i, mm); if (colors) m.setColorAt(i, tmpColor.set(colors[i])); });
      m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.castShadow = shadow;
      root.add(m);
    };
    instM(new THREE.BoxGeometry(1.8, 0.7, 4.2), white, bodyM, bodyC, false);
    instM(new THREE.BoxGeometry(1.6, 0.55, 2.2), lambert(0x34424e), cabinM, null, false);
    instM(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 10), lambert(0x1c1c1e), wheelM, null, false);
    void bodies; void cabins; void wheels;

    // paved path
    const segs = [];
    const W = 2.2, pts = ENTRANCE.path;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
      segs.push({ p: [(ax + bx) / 2, 0.016, (az + bz) / 2], ry: Math.atan2(-dz, dx), s: [len + W, 1, W] });
    }
    // Follow the actual customer route behind the tee line.
    segs.push({ p: [-15, 0.014, WALK_Z], s: [70, 1, 1.65] });
    inst(flatPlane(), TEX.mat('concrete', 0xe2c695, { world: 1.1, mode: 'top', bump: 0.8, ...decalOpts(4) }), segs);   // 1.1 m slabs: two across the walk behind the mats

    // entrance arch (gap x -8..2, centre -3, fence line z 9.5)
    const gx = ENTRANCE.gate.x, gz = ENTRANCE.gate.z;
    const gate = mesh(gateGeometry(0),lambert(0xffffff,{vertexColors:true}),gx,0,gz,true);
    gate.name = 'entrance';
    motion = venueMotion(gate);
    const archPaint = (g,w,h,name,id) => {
      const colors = liveries[id];
      g.fillStyle = '#' + colors.trim.toString(16).padStart(6,'0');
      g.fillRect(0,0,w,h);
      g.strokeStyle = '#ffe6b0'; g.lineWidth = 7; g.strokeRect(10,10,w-20,h-20);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 44px system-ui, sans-serif';
      g.fillStyle = '#' + colors.accent.toString(16).padStart(6,'0');
      g.fillText(id===6 ? 'UNDER NEW MANAGEMENT' : 'FAIRWAY HOLDINGS',w/2,51);
      g.font = '900 144px system-ui, sans-serif';
      g.fillStyle = '#fff6dc';
      g.fillText(name.toUpperCase(),w/2,147,w-168);
      for (const x of [53,w-53]) {
        g.beginPath(); g.arc(x,h/2,19,0,Math.PI*2); g.fill();
      }
      TEX.signFinish(g,w,h,{screws:false});
    };
    let archName = 'Muni Range', current = 0;
    const signTex = canvasTex(2048,256,(g,w,h)=>archPaint(g,w,h,archName,current));
    // Share the entrance canvas so the field-facing sign changes on the
    // same reveal frame, including the handover to the crew.
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    const pos = SIGN_BY_ID['deck.marquee'].pos;
    const marquee = tagSign(mesh(new THREE.PlaneGeometry(12.7,1.42),signMat,pos.x,pos.y,pos.z),'deck.marquee');
    marquee.name = 'deck-marquee';
    marquee.rotation.y = Math.PI;
    marquee.visible = false;
    setArch = (name,id=0) => {
      marquee.visible = id>=2;
      if (!name || (name===archName && current===id)) return;
      if (id!==current) {
        replaceShape(gate,gateGeometry(id));
        paintHouse(id);
        motion.select(id);
        current = id;
      }
      archName = name;
      const c = signTex.image;
      archPaint(c.getContext('2d'),c.width,c.height,name,id);
      signTex.needsUpdate = true;
    };
    const signGeo = new THREE.PlaneGeometry(9.4, 1.18);
    tagSign(mesh(signGeo, signMat, gx, 5.45, gz + 0.16), 'arch.out');
    const back = tagSign(mesh(signGeo, signMat, gx, 5.45, gz - 0.16), 'arch.in');
    back.rotation.y = Math.PI;
  }

  root.add(waterTower());
  // ---------- 5. Clubhouse backdrop ----------
  const clubFlag = {};
  const windows = clubhouseWindows(), litGlass = new THREE.Color(0xffee99), sunGlass = new THREE.Color(0xe9a74a);
  {
    const cx = 52, cz = 22;
    const body = mesh(new THREE.BoxGeometry(14, 4.5, 8), TEX.mat('siding', liveries[0].wall, { world: 2, bump: 0.8 }), cx, 2.25, cz, true);
    body.receiveShadow = true;
    // gable roof (ridge along x)
    const roofGeo = new THREE.CylinderGeometry(1, 1, 1, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
    const roof = mesh(roofGeo, TEX.mat('shingles', liveries[0].roof, { world: 2.5, bump: 1 }), cx, 4.5 + 0.5 * (2.4 / 1.5), cz, true);
    roof.scale.set(14.8, 2.4 / 1.5, 9.4 / 1.732);
    // porch
    mesh(new THREE.BoxGeometry(14, 0.3, 2.4), TEX.mat('wood', 0x9a7b52, { world: 1.5 }), cx, 0.15, cz - 5.2);
    const tower = mesh(houseGeometry(0),lambert(0xffffff,{vertexColors:true}),cx,0,cz,true);
    tower.name = 'clubhouse-tower';
    motion.attachHouse(tower);
    const front = clubhouseFront(liveries[0]);
    front.position.set(cx, 0, cz); root.add(front);
    windows.position.copy(front.position); root.add(windows);
    // flagpole and flag
    mesh(new THREE.CylinderGeometry(0.07, 0.1, 9.5, 6), lambert(0xe8e8e8), cx + 8.8, 4.75, cz - 3);
    mesh(new THREE.SphereGeometry(0.16, 8, 6), lambert(0xe0b43a), cx + 8.8, 9.6, cz - 3);
    const paintFlag = (g, w, h, colors = liveries[0]) => {
      g.fillStyle = '#' + colors.trim.toString(16).padStart(6,'0'); g.fillRect(0, 0, w, h);
      g.fillStyle = '#fafafa'; g.beginPath(); g.arc(w / 2, h / 2, 24, 0, 6.3); g.fill();
      g.fillStyle = '#' + colors.accent.toString(16).padStart(6,'0');
      g.fillRect(w / 2 - 4, h / 2 + 14, 8, 16);
    };
    const ftex = canvasTex(128, 80, paintFlag);
    const fg = new THREE.PlaneGeometry(2.2, 1.35, 8, 4).translate(1.1, 0, 0);
    const flag = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: ftex, side: THREE.DoubleSide }));
    flag.position.set(cx + 8.8, 8.7, cz - 3);
    flag.userData.notSign = 'a waving flag with a symmetric emblem: either side reads';   // ?signs skips it
    root.add(flag);
    paintHouse = id => {
      const colors = liveries[id];
      replaceShape(tower,houseGeometry(id));
      replaceShape(front,clubhouseFront(colors).geometry);
      roof.material.color.setHex(colors.roof).multiplyScalar(roof.material.userData.rrLift ?? 1);
      body.material.color.setHex(colors.wall).multiplyScalar(body.material.userData.rrLift ?? 1);
      paintFlag(ftex.image.getContext('2d'), ftex.image.width, ftex.image.height, colors);
      ftex.needsUpdate = true;
    };
    clubFlag.geo = fg;
    clubFlag.base = Float32Array.from(fg.attributes.position.array);
  }

  // ---------- 6. Small props ----------
  const sock = {};
  {
    // benches facing the field (-z)
    // Layout lane: spread out along the fence, off the crowded gate and the ball dispenser (props.js keeps its blobs in step).
    const benches = [[-40, 8.7], [-24, 8.7], [47, 8.4]];
    const bm = TEX.mat('wood', 0x8b6b45, { world: 1 });
    inst(new THREE.BoxGeometry(1.8, 0.08, 0.5), bm, benches.map(([x, z]) => ({ p: [x, 0.5, z] })));
    inst(new THREE.BoxGeometry(1.8, 0.45, 0.06), bm, benches.map(([x, z]) => ({ p: [x, 0.78, z + 0.22], rx: -0.12 })));
    const legs = [];
    for (const [x, z] of benches) for (const dx of [-0.8, 0.8]) legs.push({ p: [x + dx, 0.25, z] });
    inst(new THREE.BoxGeometry(0.08, 0.5, 0.45), TEX.mat('metal', 0x3d3d40, { world: 0.8 }), legs);

    // trash cans
    const cans = [[-37.6, 8.8], [-22.5, 8.7], [50.5, 8.7], [14, 8.8]];
    inst(new THREE.CylinderGeometry(0.3, 0.25, 0.8, 8), TEX.mat('paint', 0x3b5a3a, { world: 0.6 }), cans.map(([x, z]) => ({ p: [x, 0.4, z] })));
    inst(new THREE.CylinderGeometry(0.33, 0.33, 0.06, 8), TEX.mat('metal', 0x6e747a, { world: 0.8 }), cans.map(([x, z]) => ({ p: [x, 0.83, z] })));

    // The dispensing cabinet and both player spouts share one mesh.
    mesh(dispenserShell(), lambert(0xffffff,{vertexColors:true}), DISPENSER.x,0,DISPENSER.z,true).name = 'bucket-dispenser';
    mesh(new THREE.SphereGeometry(0.42,16,8,0,Math.PI*2,0,Math.PI/2),
      lambert(0xacf2ed,{transparent:true,opacity:0.42,depthWrite:false}),DISPENSER.x,1.5,DISPENSER.z);

    // windsock
    mesh(new THREE.CylinderGeometry(0.05, 0.08, 6, 6), lambert(0xe8e8e8), 60, 3, -10);
    const pivot = new THREE.Group();
    pivot.position.set(60, 6, -10);
    const sg = new THREE.ConeGeometry(0.42, 1.9, 8, 4, true).rotateZ(-Math.PI / 2).translate(0.95, 0, 0);
    const cols = new Float32Array(sg.attributes.position.count * 3);
    for (let i = 0; i < sg.attributes.position.count; i++) {
      const band = Math.floor(sg.attributes.position.getX(i) / 0.48 + 0.01) % 2;
      tmpColor.set(band ? 0xfafafa : 0xe8742a).toArray(cols, i * 3);
    }
    sg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const sockMesh = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    pivot.add(sockMesh);
    root.add(pivot);
    sock.pivot = pivot; sock.mesh = sockMesh;

    // Yardage boards on the left net (targetkit.js): 100, 150, 200. One merged mesh of posts and frames, a face each.
    const ys = [[100, -91.4], [150, -137.2], [200, -182.9]];
    const sgeo = new THREE.PlaneGeometry(YARD_BOARD.W, YARD_BOARD.H), frames = [];
    for (const [yd, z] of ys) {
      const tex = canvasTex(256, 128, (g, w, h) => paintBoard(g, w, h, yd));
      const m = mesh(sgeo, new THREE.MeshBasicMaterial({ map: tex }), -63.5, 2.3, z);
      m.rotation.y = yawOf(SIGN_BY_ID['yardage.' + yd].normal);   // turned to the mat line (straight across, +x, was edge-on)
      tagSign(m, 'yardage.' + yd);
      const c = Math.cos(m.rotation.y), sn = Math.sin(m.rotation.y);
      for (const p of boardFrameParts()) frames.push({ ...p, x: -63.5 + p.x * c + p.z * sn, y: 2.3 + p.y, z: z - p.x * sn + p.z * c, ry: m.rotation.y });
    }
    const fm = new THREE.Mesh(mergeParts(frames), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a2319 }));
    fm.name = 'yardage-frames'; root.add(fm);
  }

  // ---------- 8. Path edging and lamp posts ----------
  const lamps = { halo: null };
  {
    const pts = ENTRANCE.path;
    const segD = (px, pz, ax, az, bx, bz) => {
      const dx = bx - ax, dz = bz - az;
      const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(px - (ax + u * dx), pz - (az + u * dz));
    };
    const bricks = [];
    const step = lowDetail ? 1.2 : 0.62;
    const brickCols = [0xb65d34, 0xc56741, 0xde8550, 0xbf653a];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 70; i++) {
        bricks.push({ p: [-49.5 + i, 0.023, WALK_Z + side * 0.84], s: [1.95, 0.55, 1], c: brickCols[i % 4] });
      }
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
      const ux = dx / len, uz = dz / len;
      for (let d = 0.3; d < len; d += step) {
        for (const side of [-1, 1]) {
          const x = ax + ux * d - uz * 1.13 * side, z = az + uz * d + ux * 1.13 * side;
          if (x > 17 && z < 8) continue;                       // keep clear of the stand end
          let clear = true;
          for (let j = 0; j < pts.length - 1 && clear; j++) {
            if (segD(x, z, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1]) < 1.0) clear = false;
          }
          if (clear) bricks.push({ p: [x, 0.03, z], s: [step * 1.9, 1, 1], ry: Math.atan2(-dz, dx), c: brickCols[(rnd() * 4) | 0] });
        }
      }
    }
    inst(new THREE.BoxGeometry(0.5, 0.05, 0.15), lambert(0xffffff), bricks);

    const spots = [[-10.2, 33.5], [-8, 29.2], [-5.2, 17], [-0.8, 17], [-0.8, 25], [-12, 7], [15, 7]];   // layout lane: the two yard lamps moved off the gate
    inst(new THREE.CylinderGeometry(0.05, 0.07, 3.2, 6).translate(0, 1.6, 0), TEX.mat('metal', 0x2e3034, { repeat: [1, 4] }), spots.map(([x, z]) => ({ p: [x, 0, z] })));
    inst(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffdc8f }), spots.map(([x, z]) => ({ p: [x, 3.3, z] })));
    lamps.halo = new THREE.MeshBasicMaterial({ color: 0xffb860, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
    inst(new THREE.SphereGeometry(0.55, 8, 6), lamps.halo, spots.map(([x, z]) => ({ p: [x, 3.3, z] })));
  }

  // ---------- 9. Flora: bushes, planters, flower beds ----------
  {
    const dens = lowDetail ? 2 : 1;
    // behind the fence (z > 9.5); skip the stand/cart stretch (x 12..42) and the entrance gap
    for (const [x0, x1] of [[-64, -9.5], [3, 10.5], [43, 64]]) {
      for (let x = x0; x < x1; x += R(2.4, 3.6) * dens) {
        const z = 10.7 + R(-0.15, 0.5), s = R(0.5, 0.85);
        addBush(x, s * 0.35, z, s);
        addFlowers(x, s * 0.75, z, s, lowDetail ? 2 : 4);
      }
    }
    // Scalloped hedge behind the rails, clear of the gate and service yard.
    for (const [a, b] of [[-64, -10], [3, 10], [44, 64]]) {
      for (let x = a; x <= b; x += 1.45) {
        const h = 0.65 + 0.13 * Math.sin(x * 1.7);
        bushes.push({ p: [x, 0.26, 11.45], s: [1.12, h, 0.85], c: Math.abs(x) % 3 > 1 ? 0x73ac3b : 0x43873e });
      }
    }
    // lot edges
    for (let z = 21; z < 42; z += 3.6 * dens) {
      for (const x of [-29.4, 8.9]) { const s = R(0.5, 0.8); addBush(x, s * 0.35, z, s); addFlowers(x, s * 0.75, z, s, 3); }
    }
    for (let x = -27; x < 8; x += 3.6 * dens) { const s = R(0.5, 0.8); addBush(x, s * 0.35, 43, s); addFlowers(x, s * 0.75, 43, s, 3); }
    // clubhouse porch beds
    for (const [x0, x1] of [[43, 49], [55.5, 61.5]]) {
      for (let x = x0; x < x1; x += 1.5 * dens) { const s = R(0.74, 0.98); addBush(x, s * 0.35, 14.7, s); addFlowers(x, s * 0.94, 14.7, s, 4); }
    }
    // arch planters (both sides of both posts)
    const gx = ENTRANCE.gate.x, gz = ENTRANCE.gate.z;
    const planters = [];
    for (const px of [gx - 4.4, gx + 4.4]) {
      for (const dz of [1.0]) {   // layout lane: the road side only (the yard side was crowding the gate)
        planters.push({ p: [px, 0.25, gz + dz] });
        addFlowers(px, 0.6, gz + dz, 0.6, 7);
        addBush(px, 0.55, gz + dz, 0.38);
      }
    }
    inst(new THREE.BoxGeometry(1.5, 0.5, 0.7), lambert(0x8a5a3a), planters);

    inst(treeCrown(), TEX.textured(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x112603 }), 'leaves', { world: 0.8 }), bushes);
    inst(new THREE.IcosahedronGeometry(0.11, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x2a1a0c }), flowers);
  }

  // ---------- 10. Sky dressing: birds and haze ----------
  const birds = { mesh: null, items: [] };
  const haze = { mat: null };
  {
    // birds: flapping chevrons circling far off
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, -0.3, -0.75, 0.0, 0.45, 0, 0, 0.1,
      0, 0, -0.3, 0, 0, 0.1, 0.75, 0.0, 0.45,
    ], 3));
    const bmat = new THREE.MeshBasicMaterial({ color: 0x3e2f38, side: THREE.DoubleSide });
    const nb = lowDetail ? 5 : 10;
    for (let i = 0; i < nb; i++) {
      birds.items.push({
        cx: R(-40, 40), cz: R(-210, -120), r: R(120, 260), y: R(55, 120),
        w: R(0.04, 0.08) * (i % 2 ? 1 : -1), a: R(0, 6.28), ph: R(0, 6), s: R(2.0, 3.0),
      });
    }
    birds.mesh = inst(bg, bmat, birds.items.map(b => ({ p: [b.cx, b.y, b.cz] })));

    // horizon haze: open cylinder, vertex alpha fading upward
    const hg = new THREE.CylinderGeometry(700, 700, 80, 48, 1, true).translate(0, 40, 0);
    const hpos = hg.attributes.position, hcol = new Float32Array(hpos.count * 4);
    for (let i = 0; i < hpos.count; i++) {
      const k = hpos.getY(i) / 80;
      hcol[i * 4] = 1; hcol[i * 4 + 1] = 0.84; hcol[i * 4 + 2] = 0.66; hcol[i * 4 + 3] = 0.55 * (1 - k) * (1 - k);
    }
    hg.setAttribute('color', new THREE.BufferAttribute(hcol, 4));
    haze.mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.BackSide, depthWrite: false, fog: false });
    const hm = mesh(hg, haze.mat, 0, 0, -100);
    hm.frustumCulled = false;
    hm.renderOrder = -1;
  }

  // ---------- 11. Fireflies (dusk only) ----------
  const flies = { mesh: null, items: [], mat: null };
  {
    const n = lowDetail ? 16 : 34;
    for (let i = 0; i < n; i++) {
      const lot = i % 4 === 0;
      flies.items.push({
        x: lot ? R(-34, 12) : (i % 2 ? 1 : -1) * R(70, 115), y: lot ? R(1.5, 3) : R(0.7, 3.5),
        z: lot ? R(12, 45) : R(-210, 30), ph: R(0, 6.28), sp: R(0.5, 1.1),
      });
    }
    flies.mat = new THREE.MeshBasicMaterial({ color: 0xf3ff8a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    flies.mesh = inst(new THREE.IcosahedronGeometry(0.09, 0), flies.mat, flies.items.map(f => ({ p: [f.x, f.y, f.z] })));
    flies.mesh.visible = false;
  }

  // ---------- animation ----------
  const flagPos = clubFlag.geo.attributes.position;
  const hazeCol = new THREE.Color(), hazeA = new THREE.Color(0xf3dcb8), hazeB = new THREE.Color(0xff9e6a);
  return {
    setArch: (name,id) => setArch(name,id),   // playthrough 4 B9: the entrance arch names the current venue
    shadeTrees,
    rightPoles,   // the right side net's poles (the County moves them with the net)
    // dt seconds, t running seconds, timeOfDay01 optional (0 morning .. 1 sunset)
    tick(dt, t, timeOfDay01 = 0, calm = false) {
      motion.tick(dt, calm);
      // birds circle and flap
      for (let i = 0; i < birds.items.length; i++) {
        const b = birds.items[i];
        b.a += b.w * dt;
        const vx = -Math.sin(b.a) * Math.sign(b.w), vz = Math.cos(b.a) * Math.sign(b.w);
        dummy.position.set(b.cx + Math.cos(b.a) * b.r, b.y + Math.sin(t * 0.3 + b.ph) * 3, b.cz + Math.sin(b.a) * b.r);
        dummy.rotation.set(0, Math.atan2(-vx, -vz), 0);
        dummy.scale.set(b.s, b.s * Math.sin(t * 5 + b.ph) * 0.9, b.s);
        dummy.updateMatrix(); birds.mesh.setMatrixAt(i, dummy.matrix);
      }
      birds.mesh.instanceMatrix.needsUpdate = true;
      // target flags flutter
      for (let i = 0; i < flags.items.length; i++) {
        const f = flags.items[i];
        dummy.position.set(f.p[0], 0, f.p[2]); dummy.rotation.set(0, 0.5 + Math.sin(t * 0.4 + f.ph) * 0.35, 0);
        dummy.scale.set(1, 1, 1 + Math.sin(t * 3 + f.ph) * 0.12);
        dummy.updateMatrix(); flags.mesh.setMatrixAt(i, dummy.matrix);
      }
      if (flags.mesh) flags.mesh.instanceMatrix.needsUpdate = true;
      // evening mood: haze warms, lamp glow swells, fireflies appear after 0.75
      hazeCol.copy(hazeA).lerp(hazeB, timeOfDay01);
      haze.mat.opacity = 0.55 + 0.45 * timeOfDay01;
      haze.mat.color.copy(hazeCol);
      windows.material.color.lerpColors(sunGlass, litGlass, THREE.MathUtils.smoothstep(timeOfDay01, 0.66, 0.93));
      lamps.halo.opacity = 0.12 + 0.3 * timeOfDay01;
      const fa = Math.max(0, Math.min(1, (timeOfDay01 - 0.75) / 0.12));
      flies.mesh.visible = fa > 0;
      if (fa > 0) {
        flies.mat.opacity = fa * 0.9;
        for (let i = 0; i < flies.items.length; i++) {
          const f = flies.items[i], a = t * f.sp + f.ph;
          dummy.position.set(f.x + Math.sin(a) * 1.4, f.y + Math.sin(a * 1.7) * 0.5, f.z + Math.cos(a * 0.8) * 1.4);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0.35 + 0.65 * Math.max(0, Math.sin(t * 2.2 + f.ph * 3)));
          dummy.updateMatrix(); flies.mesh.setMatrixAt(i, dummy.matrix);
        }
        flies.mesh.instanceMatrix.needsUpdate = true;
      }
      // trees: gentle sway, throttled to ~15 Hz
      sway.acc += dt;
      if (sway.acc >= 1 / 15) {
        sway.acc = 0;
        for (const o of sway.items) {
          const it = o.it;
          dummy.position.set(it.p[0], it.p[1], it.p[2]);
          dummy.rotation.set(Math.sin(t * 0.9 + o.ph) * 0.03, it.ry || 0, Math.cos(t * 0.7 + o.ph * 1.3) * 0.03);
          dummy.scale.set(it.s[0], it.s[1], it.s[2]);
          dummy.updateMatrix();
          o.m.setMatrixAt(o.i, dummy.matrix);
        }
        for (const m of sway.meshes) m.instanceMatrix.needsUpdate = true;
      }
      // clubhouse flag ripple
      for (let i = 0; i < flagPos.count; i++) {
        const x = clubFlag.base[i * 3], y = clubFlag.base[i * 3 + 1];
        flagPos.setZ(i, Math.sin(x * 2.6 - t * 4.5 + y * 1.4) * 0.16 * (x / 2.2));
      }
      flagPos.needsUpdate = true;
      // windsock: slow drifting breeze
      sock.pivot.rotation.y = 0.9 + Math.sin(t * 0.13) * 0.5 + Math.sin(t * 0.41) * 0.1;
      sock.mesh.rotation.z = -(0.12 + 0.14 * (1 + Math.sin(t * 0.7)) * 0.5 + 0.05 * Math.sin(t * 2.3));
    },
  };
}
