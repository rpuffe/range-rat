// Owner feedback (carts lane): "an atv/duck option". The crew's ATV / duck kit (up.amph) dresses every cart:
//   1  ATV tyres: four fat knobbly tyres and a snorkel, so the cart wades the creek;
//   2  Duck floats: + two yellow pontoons, a rubber duck on the roof, so it crosses the pond too.
// An add-on group on each cart view (v.g), built lazily the first time the kit is owned; with no kit the cart is exactly the
// old model (hero glTF or the ?classic primitives), untouched. Afloat (cartAfloat) the cart bobs and rings the water.
// The look is data and pure code here so test/cartamph.test.mjs can pin it; props.js owns the call.
export const AMPH = {
  TYRE: { r: 0.4, w: 0.34, x: 0.86, z: 0.92, y: 0.4 },
  PONTOON: { r: 0.2, len: 2.9, x: 1.0, y: 0.22 },
  BOB: { amp: 0.045, hz: 1.6 },   // m, Hz while afloat
};
export const amphShows = (level, part) => part === 'tyres' || part === 'snorkel' ? level >= 1 : part === 'floats' || part === 'duck' ? level >= 2 : false;
export const bobAt = (t, afloat) => (afloat ? AMPH.BOB.amp * Math.sin(t * AMPH.BOB.hz * Math.PI * 2) : 0);

// build(THREE) -> { attach(v), update(v, level, afloat, t, d) }; d is the metres rolled this frame (+ forward).
export function createAmphKit(THREE) {
  const tyreGeo = new THREE.CylinderGeometry(AMPH.TYRE.r, AMPH.TYRE.r, AMPH.TYRE.w, 14).rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.17, 0.17, AMPH.TYRE.w + 0.03, 8).rotateZ(Math.PI / 2);
  // The perf lane: a tyre's six knobs are ONE geometry (was six meshes, six draws a tyre, 24 a cart).
  const knobGeo = (() => {
    const parts = []; for (let k = 0; k < 6; k++) parts.push(new THREE.BoxGeometry(AMPH.TYRE.w + 0.04, 0.08, 0.12).rotateX(k * Math.PI / 6).toNonIndexed());
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) {
      const size = parts[0].attributes[name].itemSize, out = new Float32Array(parts.reduce((n, p) => n + p.attributes[name].array.length, 0));
      let o = 0; for (const p of parts) { out.set(p.attributes[name].array, o); o += p.attributes[name].array.length; }
      g.setAttribute(name, new THREE.BufferAttribute(out, size));
    }
    for (const p of parts) p.dispose();
    return g;
  })();
  const rubber = new THREE.MeshLambertMaterial({ color: 0x1d1e20 }), hub = new THREE.MeshLambertMaterial({ color: 0xc9c5b8 });
  const yellow = new THREE.MeshLambertMaterial({ color: 0xffd23a }), orange = new THREE.MeshLambertMaterial({ color: 0xff8a1a });
  const pipe = new THREE.MeshLambertMaterial({ color: 0x3a3d42 });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false });
  const ringGeo = new THREE.RingGeometry(1.45, 1.75, 28).rotateX(-Math.PI / 2);
  const floatGeo = new THREE.CapsuleGeometry(AMPH.PONTOON.r, AMPH.PONTOON.len - AMPH.PONTOON.r * 2, 4, 10).rotateX(Math.PI / 2);
  const duckBody = new THREE.SphereGeometry(0.2, 10, 8), duckHead = new THREE.SphereGeometry(0.12, 10, 8), beak = new THREE.ConeGeometry(0.06, 0.14, 6).rotateX(-Math.PI / 2);

  function attach(v) {
    const g = new THREE.Group(); g.name = 'amph'; g.visible = false;
    const tyres = new THREE.Group(); tyres.name = 'amph-tyres';
    const spin = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(sx * AMPH.TYRE.x, AMPH.TYRE.y, sz * AMPH.TYRE.z);
      const t = new THREE.Mesh(tyreGeo, rubber); t.castShadow = true; w.add(t);
      w.add(new THREE.Mesh(hubGeo, hub));
      w.add(new THREE.Mesh(knobGeo, rubber));
      tyres.add(w); spin.push(w);
    }
    const snorkel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 6), pipe); snorkel.position.set(0.7, 1.05, 1.15);
    const snorkelTop = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), pipe); snorkelTop.position.set(0.7, 1.9, 1.15);
    const floats = new THREE.Group(); floats.name = 'amph-floats';
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(floatGeo, yellow); p.position.set(sx * AMPH.PONTOON.x, AMPH.PONTOON.y, 0); p.castShadow = true; floats.add(p); }
    const duck = new THREE.Group(); duck.name = 'amph-duck'; duck.position.set(0, 2.0, 0.2);
    const body = new THREE.Mesh(duckBody, yellow); body.scale.set(1, 0.8, 1.2); duck.add(body);
    const head = new THREE.Mesh(duckHead, yellow); head.position.set(0, 0.2, -0.17); duck.add(head);
    const bk = new THREE.Mesh(beak, orange); bk.position.set(0, 0.19, -0.3); duck.add(bk);
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.y = 0.04; ring.visible = false; ring.renderOrder = 3;
    g.add(tyres, snorkel, snorkelTop, floats, duck);
    v.g.add(g, ring);
    v.amph = { g, tyres, spin, snorkel, snorkelTop, floats, duck, ring, level: -1 };
    return v.amph;
  }

  function update(v, level, afloat, t, d = 0) {
    let A = v.amph;
    if (level < 1) { if (A) { A.g.visible = false; A.ring.visible = false; } return; }
    if (!A) A = attach(v);
    if (A.level !== level) {
      A.level = level;
      A.g.visible = true;
      A.floats.visible = amphShows(level, 'floats'); A.duck.visible = amphShows(level, 'duck');
      // The old wheels hide under the fat tyres; the model's own shell stays.
      for (const w of v.wheels ?? []) w.visible = false;
    }
    for (const w of A.spin) w.rotation.x -= d / AMPH.TYRE.r;
    A.g.position.y = bobAt(t, afloat);
    A.ring.visible = afloat;
    if (afloat) { const s = 1 + 0.08 * Math.sin(t * 3); A.ring.scale.set(s, 1, s); A.ring.position.y = 0.04; }
  }
  return { attach, update };
}
