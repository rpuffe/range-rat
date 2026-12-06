// Range Rat: the art for Gary's chest skill check (fb4 chest lane, design/fb4-chest.md), drawn in code on 2D canvases.
//   portrait(id)       a costumed rat for each party card, drawn once and cached (our own rats in generic trope costume)
//   drawCard(c, ...)   a parchment card: the portrait, the name, the buff, one short line
//   createD20()        a low-poly icosahedron rendered to a 2D canvas: spins, slams, lands with the server's roll up
// No DOM at import time. Nothing here allocates per frame once built (the die's buffers are made once).

const PORTRAIT = { w: 120, h: 120 };
const cache = new Map();

function canvas(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  return [cv, cv.getContext('2d')];
}
const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); };
function ellipse(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
function poly(c, pts) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); }
const OUT = '#2a1a10';

// The rat everyone shares: big round ears, a long snout to the right, whiskers. fur / inner ear / eye colours vary.
function rat(c, { fur = '#9b8b7a', ear = '#e9a2a6', eye = '#1b1010', snout = fur, eyeGlow = null, ears = true } = {}) {
  c.lineWidth = 3; c.strokeStyle = OUT;
  if (ears) {
    for (const [x, y] of [[38, 40], [82, 36]]) { circle(c, x, y, 17); c.fillStyle = fur; c.fill(); c.stroke(); circle(c, x, y, 10); c.fillStyle = ear; c.fill(); }
  }
  ellipse(c, 60, 66, 30, 27); c.fillStyle = fur; c.fill(); c.stroke();              // head
  poly(c, [74, 58, 108, 76, 76, 86]); c.fillStyle = snout; c.fill(); c.stroke();     // snout
  circle(c, 107, 76, 5); c.fillStyle = '#e57c86'; c.fill(); c.stroke();             // nose
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(40,26,16,0.7)';
  for (const dy of [-5, 0, 5]) { c.beginPath(); c.moveTo(96, 78); c.lineTo(117, 72 + dy * 1.6); c.stroke(); }
  if (eyeGlow) { circle(c, 70, 62, 8); c.fillStyle = eyeGlow; c.fill(); }
  circle(c, 70, 62, 5); c.fillStyle = eye; c.fill();
  circle(c, 71.5, 60.5, 1.6); c.fillStyle = '#fff'; c.fill();
}
function cloud(c, x, y, s, col) {
  c.fillStyle = col;
  for (const [dx, dy, r] of [[0, 0, 9], [9, -4, 8], [17, 1, 7], [7, 6, 7]]) { circle(c, x + dx * s, y + dy * s, r * s); c.fill(); }
}
function rangeBall(c, x, y, r, glow) {
  if (glow) { const g = c.createRadialGradient(x, y, r * 0.3, x, y, r * 2.2); g.addColorStop(0, glow); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; circle(c, x, y, r * 2.2); c.fill(); }
  circle(c, x, y, r); c.fillStyle = '#fbfbf2'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = 'rgba(60,60,80,0.35)';
  for (const [dx, dy] of [[-0.35, -0.3], [0.2, -0.4], [0.4, 0.1], [-0.1, 0.35], [-0.45, 0.15], [0.05, -0.02]]) { circle(c, x + dx * r, y + dy * r, r * 0.12); c.fill(); }
}

// Each party member: a rat in a generic costume that fits the pun, strong trope colours, nothing copied from any one design.
const DRAW = {
  // Vampire rogue: pale fur, white swept hair, red eyes, fangs, a smug grin, a dark high collar.
  aster(c) {
    c.fillStyle = '#2b1420'; c.fillRect(0, 0, 120, 120);
    poly(c, [8, 120, 18, 70, 44, 92, 60, 104, 76, 92, 104, 66, 114, 120]); c.fillStyle = '#1a0d14'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();   // the collar, rising behind
    rat(c, { fur: '#ece6ee', ear: '#f2b9c6', eye: '#c8102e', eyeGlow: 'rgba(255,40,60,0.45)' });
    c.fillStyle = '#ffffff'; poly(c, [32, 44, 46, 22, 52, 40, 62, 18, 70, 38, 84, 24, 86, 46, 60, 46]); c.fill(); c.lineWidth = 2; c.strokeStyle = '#9a96a6'; c.stroke();   // white swept hair
    c.lineWidth = 2.5; c.strokeStyle = OUT; c.beginPath(); c.moveTo(80, 86); c.quadraticCurveTo(92, 90, 100, 82); c.stroke();   // the smug grin
    c.fillStyle = '#fff'; poly(c, [84, 87, 87, 95, 89, 88]); c.fill(); poly(c, [92, 88, 95, 95, 97, 87]); c.fill();             // fangs
    poly(c, [22, 120, 34, 88, 60, 104, 86, 88, 98, 120]); c.fillStyle = '#3a1022'; c.fill(); c.stroke();   // the collar's front
    c.fillStyle = '#a3122c'; circle(c, 60, 108, 4); c.fill();
  },
  // Cleric: a dark hood with silver trim, a moonlike silver golf-ball pendant, and a faint green cloud.
  shadow(c) {
    c.fillStyle = '#1e1a2e'; c.fillRect(0, 0, 120, 120);
    cloud(c, 4, 100, 1.3, 'rgba(120,200,90,0.35)'); cloud(c, 80, 30, 1, 'rgba(120,200,90,0.28)');
    poly(c, [14, 120, 18, 52, 40, 18, 72, 14, 98, 36, 106, 120]); c.fillStyle = '#2c2440'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();   // the hood
    rat(c, { fur: '#8d7b6a', ears: false });
    c.lineWidth = 4; c.strokeStyle = '#c9ccd8'; c.beginPath(); c.moveTo(24, 118); c.quadraticCurveTo(22, 40, 54, 30); c.quadraticCurveTo(86, 28, 94, 52); c.stroke();   // silver trim
    c.lineWidth = 1.5; c.strokeStyle = '#c9ccd8'; c.beginPath(); c.moveTo(46, 94); c.lineTo(60, 104); c.lineTo(74, 94); c.stroke();
    rangeBall(c, 60, 106, 9, 'rgba(220,230,255,0.6)');                                                    // the silver golf-ball pendant
    c.fillStyle = 'rgba(30,24,44,0.55)'; c.beginPath(); c.arc(66, 108, 7.5, -1.2, 1.9); c.fill();         // moon shadow
    cloud(c, 92, 100, 0.9, 'rgba(140,220,100,0.45)');
  },
  // Wizard: a purple robe and pointed hat, a scruffy brown beard, a glowing range-ball orb.
  galale(c) {
    c.fillStyle = '#1c1636'; c.fillRect(0, 0, 120, 120);
    c.fillStyle = 'rgba(255,240,170,0.7)'; for (const [x, y] of [[12, 18], [100, 12], [108, 40], [20, 60]]) { circle(c, x, y, 1.8); c.fill(); }
    poly(c, [12, 120, 26, 86, 60, 80, 94, 86, 108, 120]); c.fillStyle = '#5b2a86'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();   // the robe
    rat(c, { fur: '#a08d78' });
    poly(c, [62, 84, 74, 82, 92, 86, 86, 100, 80, 96, 76, 110, 70, 98, 62, 104]); c.fillStyle = '#6b4626'; c.fill(); c.lineWidth = 2; c.stroke();   // scruffy beard
    poly(c, [26, 44, 60, 2, 94, 42]); c.fillStyle = '#6a32a0'; c.fill(); c.lineWidth = 3; c.stroke();               // the hat
    ellipse(c, 60, 44, 40, 8); c.fillStyle = '#5b2a86'; c.fill(); c.stroke();
    c.fillStyle = '#ffd86b'; circle(c, 52, 28, 3); c.fill(); circle(c, 66, 18, 2.4); c.fill();
    rangeBall(c, 24, 100, 11, 'rgba(120,190,255,0.85)');                                                  // the orb
  },
  // Fighter: a steel helm with a red plume, steel pauldrons, a red tabard and a sword hilt.
  layzeal(c) {
    c.fillStyle = '#3a1f1a'; c.fillRect(0, 0, 120, 120);
    poly(c, [100, 120, 108, 40, 114, 40, 112, 120]); c.fillStyle = '#c9ccd8'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();   // a sword at the shoulder
    c.fillStyle = '#7a4a1c'; c.fillRect(102, 30, 16, 6); c.strokeRect(102, 30, 16, 6);
    poly(c, [10, 120, 22, 88, 98, 88, 110, 120]); c.fillStyle = '#b3202a'; c.fill(); c.lineWidth = 3; c.stroke();   // the tabard
    for (const x of [26, 94]) { ellipse(c, x, 94, 18, 11); c.fillStyle = '#9aa0ae'; c.fill(); c.stroke(); }          // pauldrons
    rat(c, { fur: '#8a6e56', ears: false });
    c.beginPath(); c.arc(56, 60, 32, Math.PI * 1.02, Math.PI * 1.98); c.lineTo(88, 62); c.lineTo(24, 62); c.closePath(); c.fillStyle = '#aeb4c2'; c.fill(); c.lineWidth = 3; c.stroke();   // helm
    c.fillStyle = '#7f8796'; c.fillRect(52, 28, 8, 34);
    c.beginPath(); c.moveTo(56, 28); c.quadraticCurveTo(40, 0, 14, 16); c.quadraticCurveTo(36, 12, 50, 32); c.closePath(); c.fillStyle = '#d42a30'; c.fill(); c.stroke();   // the red plume
  },
  // Druid: a leafy crown with little antlers, a green and brown hooded cloak, a sprouting staff.
  halsin(c) {
    c.fillStyle = '#14301e'; c.fillRect(0, 0, 120, 120);
    poly(c, [8, 120, 20, 70, 60, 84, 100, 70, 112, 120]); c.fillStyle = '#3f6b2e'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();   // cloak
    c.fillStyle = '#6b4a2a'; c.fillRect(6, 30, 7, 90); c.strokeRect(6, 30, 7, 90);                                // staff
    c.fillStyle = '#7ccf5a'; ellipse(c, 16, 28, 8, 4, -0.5); c.fill(); ellipse(c, 4, 32, 7, 3.5, 0.6); c.fill();
    rat(c, { fur: '#7f6a52', ear: '#d99a8e' });
    c.lineWidth = 4; c.strokeStyle = '#8a6a44';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(60 + s * 12, 40); c.lineTo(60 + s * 24, 14); c.moveTo(60 + s * 19, 24); c.lineTo(60 + s * 30, 22); c.stroke(); }   // little antlers
    c.fillStyle = '#5fae46'; for (let i = 0; i < 7; i++) { ellipse(c, 34 + i * 9, 42 - Math.sin(i / 6 * Math.PI) * 6, 6, 3.5, i * 0.7); c.fill(); }   // leaf crown
    c.fillStyle = '#c0d850'; circle(c, 92, 104, 3); c.fill(); circle(c, 30, 108, 2.5); c.fill();
  },
};
// A cheering crew Rat (the cheer chips): a plain rat in a range cap.
function cheerRat(c) {
  c.fillStyle = '#1b3550'; c.fillRect(0, 0, 120, 120);
  rat(c, { fur: '#a39383' });
  c.beginPath(); c.arc(58, 50, 28, Math.PI, Math.PI * 2); c.fillStyle = '#2f8f5a'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.fillRect(70, 46, 30, 6);
}

export function portrait(id) {
  let cv = cache.get(id);
  if (cv) return cv;
  let c; [cv, c] = canvas(PORTRAIT.w, PORTRAIT.h);
  (DRAW[id] ?? cheerRat)(c);
  cache.set(id, cv);
  return cv;
}

// ---- the parchment card ------------------------------------------------------------------------------------
const INK = '#3b2412', RED = '#8e1b1b';
const FONT = 'Georgia, "Times New Roman", serif';
function parchment(c, x, y, w, h) {
  c.save();
  c.beginPath();   // a slightly ragged edge
  c.moveTo(x + 6, y); c.lineTo(x + w * 0.4, y + 3); c.lineTo(x + w - 5, y + 1); c.lineTo(x + w, y + h * 0.3); c.lineTo(x + w - 3, y + h - 6);
  c.lineTo(x + w * 0.6, y + h); c.lineTo(x + 4, y + h - 2); c.lineTo(x, y + h * 0.6); c.lineTo(x + 2, y + 5); c.closePath();
  const g = c.createRadialGradient(x + w / 2, y + h / 2, h * 0.1, x + w / 2, y + h / 2, h * 0.75);
  g.addColorStop(0, '#f6e7c1'); g.addColorStop(1, '#d6b77a');
  c.fillStyle = g; c.fill();
  c.lineWidth = 3; c.strokeStyle = '#8a6430'; c.stroke();
  c.restore();
}
function words(c, s, x, y, size, col, maxW, weight = 700) {
  c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(s, x, y, maxW);
}
// One wrapped line of up to two rows (the card's flavour line).
function wrap2(c, s, x, y, size, col, maxW) {
  c.font = `italic 600 ${size}px ${FONT}`;
  if (c.measureText(s).width <= maxW) { words(c, s, x, y, size, col, maxW, 'italic 600'); return; }
  const w = s.split(' '); let i = w.length - 1;
  while (i > 1 && c.measureText(w.slice(0, i).join(' ')).width > maxW) i--;
  words(c, w.slice(0, i).join(' '), x, y - size * 0.55, size, col, maxW, 'italic 600');
  words(c, w.slice(i).join(' '), x, y + size * 0.55, size, col, maxW, 'italic 600');
}
// A party card at (x, y), w x h. c: { id, name, buff, die | flat, v, line }. Cached per card (it never changes once shown).
const cardCache = new Map();
export function cardImage(card, w, h) {
  const key = `${card.id ?? 'cheer'}|${card.name}|${card.v}|${w}x${h}`;
  let cv = cardCache.get(key);
  if (cv) return cv;
  let c; [cv, c] = canvas(w * 2, h * 2); c.scale(2, 2);
  parchment(c, 2, 2, w - 4, h - 4);
  const pw = w - 24, px = 12, py = 10;
  c.save(); c.beginPath(); c.rect(px, py, pw, pw); c.clip(); c.drawImage(portrait(card.id ?? 'cheer'), px, py, pw, pw); c.restore();
  c.lineWidth = 3; c.strokeStyle = '#8a6430'; c.strokeRect(px, py, pw, pw);
  words(c, card.name, w / 2, py + pw + 16, 15, INK, w - 12, 800);
  words(c, `${card.buff} ${card.die ? `+1d${card.die}` : `+${card.flat}`}`, w / 2, py + pw + 36, 13, RED, w - 10, 800);
  if (card.die) words(c, `rolled ${card.v}`, w / 2, py + pw + 52, 11, '#6b4a2a', w - 10, 600);
  wrap2(c, card.line, w / 2, h - 24, 11, INK, w - 14);
  if (cardCache.size > 40) cardCache.clear();
  cardCache.set(key, cv);
  return cv;
}
export { parchment };

// ---- the d20 --------------------------------------------------------------------------------------------------
// A regular icosahedron, rotated once so face 0 looks straight at the viewer. The roll is drawn on face 0; spinning eases
// the rotation back to identity, so the face that lands is always the server's number.
export function createD20() {
  const P = (1 + Math.sqrt(5)) / 2;
  const base = [[-1, P, 0], [1, P, 0], [-1, -P, 0], [1, -P, 0], [0, -1, P], [0, 1, P], [0, -1, -P], [0, 1, -P], [P, 0, -1], [P, 0, 1], [-P, 0, -1], [-P, 0, 1]];
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  // Rotate face FRONT to the front: its centroid direction -> +z. A rotation about the axis n x z.
  const cen = f => { const a = base[f[0]], b = base[f[1]], d = base[f[2]]; const v = [a[0] + b[0] + d[0], a[1] + b[1] + d[1], a[2] + b[2] + d[2]]; const l = Math.hypot(...v); return v.map(x => x / l); };
  const FRONT = 5;
  const n = cen(F[FRONT]);
  const ax = [n[1], -n[0], 0], al = Math.hypot(...ax), ang = Math.acos(n[2]);
  const V = new Float32Array(36);
  for (let i = 0; i < 12; i++) {
    let [x, y, z] = base[i];
    if (al > 1e-6) {   // Rodrigues
      const k = [ax[0] / al, ax[1] / al, 0], cs = Math.cos(ang), sn = Math.sin(ang), dot = k[0] * x + k[1] * y;
      const cx = k[1] * z, cy = -k[0] * z, cz = k[0] * y - k[1] * x;
      [x, y, z] = [x * cs + cx * sn + k[0] * dot * (1 - cs), y * cs + cy * sn + k[1] * dot * (1 - cs), z * cs + cz * sn];
    }
    const l = Math.hypot(x, y, z); V[i * 3] = x / l; V[i * 3 + 1] = y / l; V[i * 3 + 2] = z / l;
  }
  const R = new Float32Array(36), S = new Float32Array(24);   // rotated, screen
  const label = new Int8Array(20);
  const TRI = new Int8Array(60); F.forEach((f, i) => { TRI[i * 3] = f[0]; TRI[i * 3 + 1] = f[1]; TRI[i * 3 + 2] = f[2]; });

  // Labels: 1..20 round the die; the front face gets the roll (its old owner gets the front face's old number).
  function setRoll(d) {
    for (let i = 0; i < 20; i++) label[i] = i + 1;
    const j = label.indexOf(d);
    label[j] = label[FRONT]; label[FRONT] = d;
  }
  setRoll(20);
  // Draw at (cx, cy), radius r. (axx, axy, axz): the spin axis (unit), a: the angle (0 = landed, roll face up).
  // tone: the body colour; dim 0..1 greys it (a failed roll); crack draws a crack over the front face.
  function draw(c, cx, cy, r, axx, axy, axz, a, tone = '#c23a2b', dim = 0, crack = false, edge = '#ffe7a8') {
    const cs = Math.cos(a), sn = Math.sin(a), t = 1 - cs;
    for (let i = 0; i < 12; i++) {
      const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2];
      const dot = axx * x + axy * y + axz * z;
      const rx = x * cs + (axy * z - axz * y) * sn + axx * dot * t;
      const ry = y * cs + (axz * x - axx * z) * sn + axy * dot * t;
      const rz = z * cs + (axx * y - axy * x) * sn + axz * dot * t;
      R[i * 3] = rx; R[i * 3 + 1] = ry; R[i * 3 + 2] = rz;
      const persp = 1 / (1 - rz * 0.12);
      S[i * 2] = cx + rx * r * persp; S[i * 2 + 1] = cy - ry * r * persp;
    }
    c.lineJoin = 'round';
    for (let f = 0; f < 20; f++) {
      const a0 = TRI[f * 3], a1 = TRI[f * 3 + 1], a2 = TRI[f * 3 + 2];
      const fz = (R[a0 * 3 + 2] + R[a1 * 3 + 2] + R[a2 * 3 + 2]) / 3, fy = (R[a0 * 3 + 1] + R[a1 * 3 + 1] + R[a2 * 3 + 1]) / 3;
      if (fz <= 0.04) continue;   // facing away (a convex die centred on the origin: culling is enough, no sort)
      const light = Math.max(0.35, Math.min(1, 0.55 + fz * 0.45 + fy * 0.25)) * (1 - dim * 0.55);
      c.beginPath(); c.moveTo(S[a0 * 2], S[a0 * 2 + 1]); c.lineTo(S[a1 * 2], S[a1 * 2 + 1]); c.lineTo(S[a2 * 2], S[a2 * 2 + 1]); c.closePath();
      c.fillStyle = tone; c.fill();
      c.fillStyle = `rgba(0,0,0,${(1 - light).toFixed(3)})`; c.fill();
      c.lineWidth = Math.max(1.5, r * 0.035); c.strokeStyle = edge; c.stroke();
      if (fz > 0.25) {
        const mx = (S[a0 * 2] + S[a1 * 2] + S[a2 * 2]) / 3, my = (S[a0 * 2 + 1] + S[a1 * 2 + 1] + S[a2 * 2 + 1]) / 3;
        const size = r * (f === FRONT ? 0.5 : 0.26) * Math.min(1, fz * 1.26);
        c.font = `900 ${size.toFixed(1)}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = dim > 0.5 ? '#bbb' : '#fff8ec'; c.fillText(String(label[f]), mx, my + size * 0.06);
        if (f === FRONT && crack && fz > 0.7) {
          c.lineWidth = Math.max(2, r * 0.03); c.strokeStyle = '#1a0d0a';
          c.beginPath(); c.moveTo(mx - r * 0.42, my - r * 0.3); c.lineTo(mx - r * 0.12, my - r * 0.05); c.lineTo(mx - r * 0.2, my + r * 0.1); c.lineTo(mx + r * 0.1, my + r * 0.25); c.lineTo(mx + r * 0.05, my + r * 0.42); c.stroke();
        }
      }
    }
  }
  return { setRoll, draw, FRONT };
}
