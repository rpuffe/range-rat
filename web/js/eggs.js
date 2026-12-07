// fb4 eggs: the dragon's eggs, drawn (the rules: eggrules.js; the server drops them as balls of kind 'egg').
// A black obsidian egg with a scaled shell and glowing magma cracks, a slow pulse, a soft orange glow round it, a thin
// heat shimmer of a beam so it reads from across the range, a few embers drifting up, and a scorch mark where it hit.
// In its last seconds it blinks and shakes (eggLook), then goes in a puff of sparks.
// Xbox: built once, on the dragon's warning (so the shader compiles before anything falls): one shared egg geometry and
// material; the egg, its halo, beam and scorch are instanced, plus one Points for the embers and sparks (5 draw calls for
// every egg at once). The glow is emissive and additive: no new lights, no shadows. Hidden (visible = false) while no egg is out.
import * as THREE from 'three';
import { eggLook } from './eggrules.js';

const MAX = 8;            // eggs drawn at once (a pass drops at most 5)
const H = 0.24;           // m: half the egg's height (a golf ball is 0.021 m across: this is a dragon's egg)
const EMBERS = 6;         // per egg
const SPARKS = 48;        // land and pop bursts share these

// A canvas texture: the shell's scales (map) or only its cracks (emissiveMap). Seeded, so it is the same every time.
function shellTex(glow) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = glow ? '#000' : '#141017'; g.fillRect(0, 0, 256, 128);
  if (!glow) {   // overlapping scales, row by row (u wraps round the egg)
    for (let row = 0; row < 11; row++) for (let i = 0; i < 17; i++) {
      const x = i * 16 + (row % 2) * 8, y = row * 12;
      const gr = g.createRadialGradient(x, y + 2, 1, x, y + 4, 11);
      gr.addColorStop(0, '#34283a'); gr.addColorStop(0.7, '#17111b'); gr.addColorStop(1, '#070508');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, 9.5, 0.1, Math.PI - 0.1); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(120,70,60,0.35)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 9.5, 0.15, Math.PI - 0.15); g.stroke();
    }
  }
  // The cracks: jagged lines that wander down the shell and fork.
  const crack = (x, y, len, w) => {
    g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < len; i++) {
      x += (r() - 0.5) * 22; y += 5 + r() * 9; g.lineTo(x, y);
      if (r() < 0.2 && w > 1.2) { const sx = x, sy = y; g.stroke(); crack(sx, sy, 3 + (r() * 3 | 0), w * 0.6); g.beginPath(); g.moveTo(sx, sy); }
    }
    g.stroke();
  };
  g.lineCap = 'round'; g.lineJoin = 'round';
  const starts = []; for (let i = 0; i < 9; i++) starts.push([i * 29 + r() * 14, r() * 40, 7 + (r() * 6 | 0)]);
  const pass = (style, w) => { g.strokeStyle = style; for (const [x, y, n] of starts) { s = 11 + x * 13 | 0; g.lineWidth = w; crack(x, y, n, w); } };
  if (glow) { pass('#5a1000', 5); pass('#ff5000', 2.4); pass('#ffe08a', 0.9); }
  else { pass('#2a0600', 3.5); pass('#9a2800', 1.4); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A soft round dot for the embers and sparks (a bare point is a square).
function dotTex() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

// The egg: a sphere pulled into an egg (a fatter bottom, a pointed top), H tall each side of its middle.
function eggGeo() {
  const geo = new THREE.SphereGeometry(1, 16, 12), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), w = 0.74 * (1 - 0.16 * y);   // narrower towards the top
    p.setXYZ(i, p.getX(i) * w * H, y * H, p.getZ(i) * w * H);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createEggs({ scene, camera }) {
  let b = null;   // the built meshes
  const sparks = [];   // { x, y, z, vx, vy, vz, life, max }

  function build() {
    if (b) return b;
    const root = new THREE.Group(); root.name = 'eggs'; root.visible = false;
    const map = shellTex(false), emissiveMap = shellTex(true), dot = dotTex();
    const mat = new THREE.MeshPhongMaterial({ map, emissiveMap, emissive: 0xff6a1a, emissiveIntensity: 1.2, specular: 0x8a6070, shininess: 90 });
    const add = (m, order = 0) => { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.count = 0; m.renderOrder = order; root.add(m); return m; };
    const egg = add(new THREE.InstancedMesh(eggGeo(), mat, MAX));
    const additive = (color, opacity, side = THREE.FrontSide) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side });
    const glowMat = additive(0xff4a10, 0.85); glowMat.map = dot;   // a soft round halo, turned to face the camera
    const glow = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glowMat, MAX), 2);
    const beam = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.16, 6, 8, 1, true).translate(0, 3, 0), additive(0xff4a10, 0.16, THREE.DoubleSide), MAX), 2);
    const mark = add(new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, map: dot, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MAX), 1);   // a soft scorch
    const n = MAX * EMBERS + SPARKS, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    pg.setDrawRange(0, 0);
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.06, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false; pts.renderOrder = 3; root.add(pts);
    scene.add(root);
    b = { root, mat, egg, glow, beam, mark, pts, pos, col, pg, inst: [egg, glow, beam, mark] };
    return b;
  }

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
  const C = new THREE.Color();
  let live = 0;   // eggs drawn last frame
  let lastMs = 0;  // the last draw's clock (the sparks' dt)

  // Each frame from main.js drawBalls, with the egg balls on the field (reused array) and where I am.
  // list[i]: a client ball { id, x, y, z, rest, until (performance.now() ms it goes), sunk }.
  function draw(list, me, nowMs) {
    if (!b) { if (!list.length) return; build(); }
    if (!list.length && !sparks.length && !live) return;
    const t = nowMs / 1000;
    let i = 0, e = 0;
    for (const o of list) {
      if (i >= MAX) break;
      const left = o.until ? (o.until - nowMs) / 1000 : 99, look = eggLook(left);
      // A real egg is small past ~30 m: grow far ones so they read from the stand (as the balls do).
      const far = Math.max(1, Math.hypot(o.x - me.x, o.z - me.z) / 22) * (o.rest ? 1 : 1.6);   // falling: bigger, so the drop reads
      const y = o.y - 0.021 + H * far;
      if (o.rest && !o.sunk) {   // the scorch, the glow and the beam stay put while it blinks
        const pulse = 1 + 0.12 * Math.sin(t * 3 + o.id) + (look.shake ? 0.25 * look.shake * Math.sin(t * 40) : 0);
        M.compose(P.set(o.x, 0.012, o.z), Q.identity(), S.set(0.55 * far, 1, 0.55 * far)); b.mark.setMatrixAt(i, M);
        M.compose(P.set(o.x, y + 0.2 * far, o.z), camera.quaternion, S.setScalar(0.95 * far * pulse * (look.on ? 1 : 0.5))); b.glow.setMatrixAt(i, M);   // lifted so its foot clears the grass
        M.compose(P.set(o.x, 0, o.z), Q, S.set(far * pulse, look.on ? 1 : 0.4, far * pulse)); b.beam.setMatrixAt(i, M);
      } else {
        M.compose(P.set(0, -50, 0), Q.identity(), S.setScalar(0.0001)); b.mark.setMatrixAt(i, M); b.beam.setMatrixAt(i, M);
        M.compose(P.set(o.x, y, o.z), camera.quaternion, S.setScalar(1.8 * far)); b.glow.setMatrixAt(i, M);
      }
      // The egg: tumbling as it falls, upright on the grass, shaking as it goes.
      const sh = look.shake * 0.35;
      if (o.rest) E.set(Math.sin(t * 31 + o.id) * sh, o.id * 1.7, Math.cos(t * 27 + o.id) * sh);
      else E.set(t * 7 + o.id, t * 3, t * 5);
      Q.setFromEuler(E);
      M.compose(P.set(o.x, y, o.z), Q, S.setScalar(look.on ? far : 0.0001)); b.egg.setMatrixAt(i, M);
      Q.identity();
      // Falling, it leaves a short trail of embers; on the grass, they drift up off it.
      for (let k = 0; k < EMBERS && !o.rest; k++, e++) {
        b.pos[e * 3] = o.x - (o.vx ?? 0) * k * 0.03; b.pos[e * 3 + 1] = y + (k + 1) * 0.35 * far; b.pos[e * 3 + 2] = o.z - (o.vz ?? 0) * k * 0.03;
        const f = 1 - k / EMBERS; b.col[e * 3] = f; b.col[e * 3 + 1] = 0.5 * f; b.col[e * 3 + 2] = 0.1 * f;
      }
      for (let k = 0; k < EMBERS && o.rest; k++, e++) {
        const ph = (t * 0.55 + k / EMBERS + o.id * 0.13) % 1, a = k * 2.4 + o.id;
        b.pos[e * 3] = o.x + Math.cos(a + ph * 2) * 0.12 * far; b.pos[e * 3 + 1] = y + ph * 1.1 * far; b.pos[e * 3 + 2] = o.z + Math.sin(a + ph * 2) * 0.12 * far;
        C.setRGB(1, 0.45 + 0.4 * (1 - ph), 0.1).multiplyScalar(1 - ph); b.col[e * 3] = C.r; b.col[e * 3 + 1] = C.g; b.col[e * 3 + 2] = C.b;
      }
      i++;
    }
    // Sparks (a landing, a pop): ballistic, fading.
    const dt = Math.min(0.05, Math.max(0, nowMs - lastMs) / 1000); lastMs = nowMs;
    for (let k = sparks.length - 1; k >= 0; k--) {
      const s = sparks[k];
      if ((s.life -= dt) <= 0) { sparks.splice(k, 1); continue; }
      s.vy -= 6 * dt; s.x += s.vx * dt; s.y = Math.max(0.02, s.y + s.vy * dt); s.z += s.vz * dt;
    }
    for (const s of sparks) {
      if (e >= MAX * EMBERS + SPARKS) break;
      const f = s.life / s.max;
      b.pos[e * 3] = s.x; b.pos[e * 3 + 1] = s.y; b.pos[e * 3 + 2] = s.z;
      b.col[e * 3] = s.r * f; b.col[e * 3 + 1] = s.g * f; b.col[e * 3 + 2] = s.b * f; e++;
    }
    for (const m of b.inst) { m.count = i; m.instanceMatrix.needsUpdate = true; }
    b.pg.setDrawRange(0, e); b.pg.attributes.position.needsUpdate = true; b.pg.attributes.color.needsUpdate = true;
    b.mat.emissiveIntensity = 1.05 + 0.45 * Math.sin(t * 2.6);   // the slow magma pulse (one uniform for every egg)
    live = i;
    b.root.visible = i > 0 || e > 0;
  }

  // A burst of n sparks at (x, y, z): orange (a landing) or grey-orange (a pop).
  function burst(x, y, z, n, pop) {
    for (let k = 0; k < n && sparks.length < SPARKS; k++) {
      const a = Math.random() * Math.PI * 2, sp = 1.2 + Math.random() * (pop ? 1.6 : 2.4);
      sparks.push({ x, y: y + 0.1, z, vx: Math.cos(a) * sp, vy: 1.5 + Math.random() * (pop ? 2 : 3), vz: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.5, max: 1,
        r: 1, g: pop ? 0.6 : 0.4 + Math.random() * 0.4, b: pop ? 0.35 : 0.05 });
    }
    if (b) b.root.visible = true;
  }

  // Compile the egg's shaders now (on the warning), against the scene's lights: only the egg meshes are walked.
  function warm(renderer, camera) {
    const k = build(), was = k.root.visible;
    k.root.visible = true;
    try { renderer.compile?.(k.root, camera, scene); } catch { /* an older three: it compiles on first draw */ }
    k.root.visible = was;
  }

  return {
    build, draw, warm,
    land: (x, z) => burst(x, 0.05, z, 18, false),
    pop: (x, z) => burst(x, 0.15, z, 22, true),
    get built() { return !!b; },
    get live() { return live; },
  };
}
