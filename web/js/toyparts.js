// Flat parts for merged toy meshes (boxmerge.js mergeParts): a panel, a window or a painted letter costs its front face
// only, where a thin box costs six. Used by lotkit.js, shedkit.js and deckkit.js. Pure geometry, no per-frame cost.
import * as THREE from 'three';

// The Pocket Muni palette these kits share.
export const TOY = Object.freeze({ CREAM: 0xfbf1dc, RED: 0xe04e37, RED_D: 0xb93d2a, TEAL: 0x1d7f6b, TEAL_D: 0x16604f, GOLD: 0xf3b63a, STONE: 0xdccfb6, DARK: 0x2a2d33, GLASS: 0x35586b, SHINE: 0x8fc3d4, BULB: 0xfff3c4 });

// A flat convex polygon through [[x, y, z], ...], counter-clockwise from the side it shows to.
export function poly(color, ...pts) {
  const [a, b, c] = pts.map(p => new THREE.Vector3(...p));
  const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), pos = [], nor = [];
  for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { pos.push(...p); nor.push(n.x, n.y, n.z); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return { g, color };
}

// Part of a four-cornered face [bottom left, bottom right, top right, top left], from u0..u1 across and v0..v1 up, lifted
// `out` metres off it: a window in a leaning windscreen.
export function pane(color, face, u0, u1, v0, v1, out = 0.02) {
  const [bl, br, tr, tl] = face.map(p => new THREE.Vector3(...p));
  const n = br.clone().sub(bl).cross(tl.clone().sub(bl)).normalize().multiplyScalar(out);
  const at = (u, v) => bl.clone().lerp(br, u).lerp(tl.clone().lerp(tr, u), v).add(n).toArray();
  return poly(color, at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1));
}

// A w x h rectangle about (0, 0), facing +z. Place it with x, y, z, rx, ry, rz like any other part.
export const flat = (w, h, color, o = {}) => ({ ...poly(color, [-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]), ...o });

// Block capitals on a 5 x 5 grid, for a sign with no texture and no extra draw call. Only the letters the kits use.
const FONT = {
  A: ['#####', '#...#', '#####', '#...#', '#...#'], D: ['####.', '#...#', '#...#', '#...#', '####.'], E: ['#####', '#....', '####.', '#....', '#####'],
  G: ['#####', '#....', '#.###', '#...#', '#####'], H: ['#...#', '#...#', '#####', '#...#', '#...#'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  O: ['#####', '#...#', '#...#', '#...#', '#####'], P: ['#####', '#...#', '#####', '#....', '#....'], R: ['#####', '#...#', '#####', '#..#.', '#...#'],
  S: ['#####', '#....', '#####', '....#', '#####'], W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'], Y: ['#...#', '.#.#.', '..#..', '..#..', '..#..'], ' ': ['', '', '', '', ''],
};
// The strokes of `text`, h metres tall, centred on (0, 0) and facing +z, as one part.
export function lettering(text, h, color, o = {}) {
  const u = h / 5, x0 = -(text.length * 6 - 1) * u / 2, pos = [], nor = [];
  const rect = (c, r, w, k) => {   // cells: c, r the top left one, w across, k down
    const a = x0 + c * u, b = a + w * u, t = h / 2 - r * u, d = t - k * u;
    pos.push(a, d, 0, b, d, 0, b, t, 0, a, d, 0, b, t, 0, a, t, 0); for (let i = 0; i < 6; i++) nor.push(0, 0, 1);
  };
  [...text].forEach((ch, i) => {
    const rows = FONT[ch]; if (!rows) throw new Error('no block letter ' + ch);
    const on = (c, r) => rows[r]?.[c] === '#', used = new Set();
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      if (!on(c, r) || used.has(c + r * 5)) continue;
      let w = 1, k = 1;
      while (on(c + w, r) && !used.has(c + w + r * 5)) w++;
      if (w === 1) while (on(c, r + k) && !used.has(c + (r + k) * 5)) k++;
      for (let a = 0; a < w; a++) for (let b = 0; b < k; b++) used.add(c + a + (r + b) * 5);
      rect(i * 6 + c, r, w, k);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return { g, color, ...o };
}
