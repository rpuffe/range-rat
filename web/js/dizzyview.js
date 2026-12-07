// fb4-dizzy: the cartoon stars that circle a dizzy mate's head (dizzyrules.js has the timer and the strength k).
// Xbox first: ONE shared geometry (five little stars, each two crossed flat stars so it reads from any side: 100 triangles)
// and ONE shared unlit material for every ring. A mate's ring is made the first time they are dizzy and then only shown,
// hidden and turned; nothing is allocated per frame. A ring that isn't dizzy is invisible (no draw call).
import * as THREE from 'three';
import { dizzyK } from './dizzyrules.js';

const N = 5, R = 0.34, OUT = 0.085, IN = 0.036;
let geo = null, mat = null;

function starGeo() {
  const pos = [];
  const pt = (cx, cy, cz, ax, ang, r) => (ax ? [cx, cy + Math.cos(ang) * r, cz + Math.sin(ang) * r] : [cx + Math.sin(ang) * r, cy + Math.cos(ang) * r, cz]);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, cx = Math.cos(a) * R, cz = Math.sin(a) * R, cy = (i % 2 ? 0.035 : -0.02);
    for (const ax of [0, 1]) for (let j = 0; j < 10; j++) {   // a fan of ten triangles round the star's centre
      const a0 = (j / 10) * Math.PI * 2, a1 = ((j + 1) / 10) * Math.PI * 2;
      pos.push(cx, cy, cz, ...pt(cx, cy, cz, ax, a0, j % 2 ? IN : OUT), ...pt(cx, cy, cz, ax, a1, j % 2 ? OUT : IN));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

const starMesh = () => new THREE.Mesh(geo ??= starGeo(), mat ??= new THREE.MeshBasicMaterial({ color: 0xffe14a, side: THREE.DoubleSide }));

// A mate's ring (o: the main.js mate record, o.g its group). Lazily built, kept for the mate's life.
function ringOf(o) {
  if (o.stars) return o.stars;
  const m = starMesh();
  m.name = 'dizzy-stars'; m.visible = false; m.frustumCulled = false; m.rotation.z = 0.12;
  m.position.y = (o.body.userData.height ?? 1.8) + 0.16;
  o.g.add(m);
  return (o.stars = m);
}

// Every frame, for each mate. left: their seconds of dizziness left (already standing up); t: the scene clock.
// The stars turn, bob and shrink as it fades; the body sways a little side to side (the wobbly walk).
export function tickDizzy(o, left, t) {
  const k = o.down > 0 ? 0 : dizzyK(left);
  if (!(k > 0)) {
    if (o.stars?.visible) { o.stars.visible = false; o.body.rotation.z = 0; }
    return;
  }
  const s = ringOf(o);
  s.visible = true;
  s.rotation.y = t * 2.6;
  s.scale.setScalar(0.55 + 0.45 * k);
  s.position.x = Math.sin(t * 1.7) * 0.04 * k;
  o.body.rotation.z = Math.sin(t * 2.3) * 0.09 * k;
}

// My own stars: the same geometry and material, one mesh on the camera, circling just above the middle of the view
// (seen a little from below, so it reads as a ring round your head). k: my strength now (0 hides it).
let mine = null;
export function tickMyStars(camera, k, t) {
  if (!(k > 0)) { if (mine) mine.visible = false; return; }
  if (!mine) {
    mine = starMesh();
    mine.name = 'dizzy-my-stars'; mine.frustumCulled = false; mine.renderOrder = 2;
    mine.position.set(0, 0.44, -0.95);
    camera.add(mine);
  }
  mine.visible = true;
  mine.rotation.set(0.32, t * 2.2, 0);
  mine.scale.setScalar(0.38 + 0.22 * k);
}
