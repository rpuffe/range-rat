// Range Rat²'s printed matter: every sign, label, card face and sticker on ONE canvas atlas (system-ui bold, no network),
// so every printed quad in the set merges into one mesh. paint(look) repaints the whole sheet (only when lookKey changes).
// The two numbers that change at runtime (the scoreboard's cheese, the MOW-E incident counter) live on a small second
// canvas (createDyn) and never touch the big one.
import * as THREE from 'three';

const W = 1024, H = 1024, PAD = 6;
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// [id, w, h] in pixels. Shelf-packed once, in this order (tallest first keeps the shelves tidy).
const REGIONS = [
  ['rules', 256, 288], ['roster', 256, 256], ['eotm', 136, 184], ['cardBack', 128, 176], ['cardA', 128, 176], ['cardK', 128, 176],
  ['teaLabel', 256, 192], ['bankLid', 256, 160], ['memo', 256, 160], ['clubSign', 512, 144], ['wash', 192, 128],
  ['domino', 64, 128], ['domino2', 64, 128], ['ballSign', 256, 96], ['match', 160, 96], ['incident', 256, 96], ['stamp', 64, 80],
  ['calcTop', 256, 64], ['calcStrip', 256, 64], ['noDiving', 128, 64], ['ratCabin', 192, 64], ['flags', 192, 64], ['gary', 192, 64],
  ['dimple', 128, 64], ['die', 64, 64], ['die2', 64, 64], ['ruler', 512, 40], ['plain', 8, 8],
];
const AT = {};
{
  let x = PAD, y = PAD, shelf = 0;
  for (const [id, w, h] of REGIONS) {
    if (x + w + PAD > W) { x = PAD; y += shelf + PAD; shelf = 0; }
    AT[id] = { x, y, w, h }; x += w + PAD; shelf = Math.max(shelf, h);
  }
  if (y + shelf > H) throw new Error('ratsq atlas overflow');
}
// The uv rect [u0, v0, u1, v1] of a region (canvas textures flip y: v = 1 is the canvas top), inset half a texel.
export function atlasUv(id) {
  const r = AT[id];
  return [(r.x + 0.5) / W, 1 - (r.y + r.h - 0.5) / H, (r.x + r.w - 0.5) / W, 1 - (r.y + 0.5) / H];
}
// A sub-rect of a region in its own 0..1 frame (u to the right, v up), as an atlas uv rect.
export function atlasSub(id, u0, v0, u1, v1) {
  const [a, b, c, d] = atlasUv(id);
  return [a + (c - a) * u0, b + (d - b) * v0, a + (c - a) * u1, b + (d - b) * v1];
}
export const PLAIN_UV = (() => { const r = AT.plain; return [(r.x + 4) / W, 1 - (r.y + 4) / H]; })();

// ---------------------------------------------------------------- painting helpers
const font = (px, weight = 'bold') => `${weight} ${px}px ${FONT}`;
function text(g, s, x, y, px, color, { max = 0, weight = 'bold', align = 'center', shadow = null } = {}) {
  g.font = font(px, weight);
  if (max) { let p = px; while (p > 8 && g.measureText(s).width > max) { p -= 1; g.font = font(p, weight); } }
  g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color;
  const mw = max || 4096;
  if (shadow) { g.save(); g.fillStyle = shadow; g.fillText(s, x, y + Math.max(2, px * 0.06), mw); g.restore(); }
  g.fillText(s, x, y, mw);
}
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function wrap(g, s, max) {
  const out = []; let line = '';
  for (const w of s.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}
function enamel(g, w, h, top, mid, bot, border = '#f6ecd2', r = 18) {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(0.3, mid); gr.addColorStop(1, bot);
  g.fillStyle = border; rrect(g, 0, 0, w, h, r); g.fill();
  g.fillStyle = gr; rrect(g, 5, 5, w - 10, h - 10, r - 4); g.fill();
}
function pips(g, cx, cy, s, n, color) {
  const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[n];
  g.fillStyle = color;
  for (const [a, b] of P) { g.beginPath(); g.arc(cx + a * s, cy + b * s, s * 0.42, 0, Math.PI * 2); g.fill(); }
}
function speckle(g, w, h, n, color, r = 1.5, seed = 1) {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) { const a = Math.sin(i * 12.9898 + seed) * 43758.5453, b = Math.sin(i * 78.233 + seed) * 12345.678; g.fillRect((a - Math.floor(a)) * w, (b - Math.floor(b)) * h, r, r); }
}

const PAINT = {
  plain(g, w, h) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); },
  clubSign(g, w, h) {
    enamel(g, w, h, '#ff7a4a', '#ef3d22', '#b8281a', '#f6ecd2', 26);
    g.strokeStyle = 'rgba(255,240,200,0.75)'; g.lineWidth = 3; rrect(g, 16, 16, w - 32, h - 32, 16); g.stroke();
    text(g, 'RANGE RAT²', w / 2, 62, 74, '#ffffff', { max: w - 60, weight: '900', shadow: '#7a1c10' });
    text(g, 'est. under the floor', w / 2, 116, 28, '#ffe08a', { max: w - 80 });
  },
  teaLabel(g, w, h) {
    g.fillStyle = '#1f6b52'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8c062'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    text(g, 'BREAKFAST', w / 2, 48, 34, '#f6ecd2', { max: w - 40, weight: '900' });
    text(g, 'TEA', w / 2, 92, 52, '#f2c94c', { weight: '900' });
    g.fillStyle = '#f6ecd2'; g.beginPath(); g.ellipse(w / 2, 136, 26, 10, 0, 0, Math.PI); g.fill();   // a cup
    g.fillRect(w / 2 - 26, 126, 52, 10);
    text(g, '80 bags · strong', w / 2, 168, 18, '#f6ecd2');
  },
  cardBack(g, w, h) {
    g.fillStyle = '#fbf8f0'; rrect(g, 0, 0, w, h, 10); g.fill();
    g.fillStyle = '#c62f24'; rrect(g, 8, 8, w - 16, h - 16, 6); g.fill();
    g.strokeStyle = 'rgba(255,230,220,0.55)'; g.lineWidth = 2;
    for (let i = -h; i < w + h; i += 14) { g.beginPath(); g.moveTo(i, 8); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h - 8); g.lineTo(i + h, 0); g.stroke(); }
    g.strokeStyle = '#fbf8f0'; g.lineWidth = 3; rrect(g, 14, 14, w - 28, h - 28, 4); g.stroke();
  },
  cardA(g, w, h) {
    g.fillStyle = '#fbf8f0'; rrect(g, 0, 0, w, h, 10); g.fill();
    text(g, 'A', 20, 24, 26, '#1d1b1a', { weight: '900' }); text(g, '♠', 20, 50, 20, '#1d1b1a');
    text(g, '♠', w / 2, h / 2 + 4, 76, '#1d1b1a');
  },
  cardK(g, w, h) {
    g.fillStyle = '#fbf8f0'; rrect(g, 0, 0, w, h, 10); g.fill();
    text(g, 'K', 20, 24, 26, '#c62f24', { weight: '900' }); text(g, '♥', 20, 50, 20, '#c62f24');
    text(g, '♥', w / 2, h / 2 + 4, 76, '#c62f24');
  },
  ballSign(g, w, h) {
    enamel(g, w, h, '#ff7141', '#f33419', '#b82015', '#f7f4ec', 20);
    text(g, 'BALL RETURN', w / 2, h / 2 + 2, 40, '#ffffff', { max: w - 34, weight: '900', shadow: '#8a2416' });
  },
  dimple(g, w, h) {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let j = 0; j < 8; j++) {
      const n = Math.max(3, Math.round(18 * Math.sin(Math.PI * (j + 0.5) / 8)));
      for (let i = 0; i < n; i++) {
        const x = (i + (j % 2 ? 0.75 : 0.25)) * w / n, y = 4 + j * 8;
        g.save(); g.translate(x, y); g.scale(18 / n, 1);
        const d = g.createLinearGradient(0, -3, 0, 3); d.addColorStop(0, '#a9b4c2'); d.addColorStop(1, '#ffffff');
        g.fillStyle = d; g.beginPath(); g.arc(0, 0, 2.7, 0, Math.PI * 2); g.fill(); g.restore();
      }
    }
  },
  bankLid(g, w, h) {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#eef2f4'); gr.addColorStop(0.5, '#c3ccd2'); gr.addColorStop(1, '#e6ebee');
    g.fillStyle = gr; rrect(g, 0, 0, w, h, 22); g.fill();
    g.fillStyle = '#f7f1df'; rrect(g, 22, 18, w - 44, h - 36, 8); g.fill();
    text(g, 'CHEESE BANK', w / 2, 52, 34, '#b3301f', { max: w - 64, weight: '900' });
    text(g, 'deposits only', w / 2, 90, 22, '#3a3330');
    text(g, '(it is not a snack)', w / 2, 118, 18, '#6a5f58', { weight: '600' });
  },
  calcTop(g, w, h, L) {
    g.fillStyle = '#2b2e33'; g.fillRect(0, 0, w, h);
    text(g, L.crew.toUpperCase(), w / 2, h / 2 - 4, 28, '#f6ecd2', { max: w - 24, weight: '900' });
    text(g, 'SOLAR · CHEESE-POWERED', w / 2, h - 10, 10, '#9aa1a7');
  },
  calcStrip(g, w, h, L) {
    g.fillStyle = '#fbf3d9'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.06)'; for (let x = 0; x < w; x += 9) g.fillRect(x, 0, 1, h);
    text(g, 'DAY ' + L.day, w / 2, 20, 24, '#23201e', { weight: '900' });
    text(g, L.venue + ' (lower level)', w / 2, 46, 18, '#4a4440', { max: w - 16 });
  },
  rules(g, w, h) {
    g.fillStyle = '#ffe873'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, 28); gr.addColorStop(0, '#f3d550'); gr.addColorStop(1, '#ffe873'); g.fillStyle = gr; g.fillRect(0, 0, w, 28);
    text(g, 'STAFF RULES', w / 2, 34, 30, '#b3301f', { weight: '900' });
    g.fillStyle = '#b3301f'; g.fillRect(40, 54, w - 80, 3);
    const lines = ['1. Do not eat the currency.', '2. Peas are balls. Balls are not peas.', '3. The big ones must never know.', '4. Gary is always watching.', '5. Do not feed MOW-E.'];
    g.font = font(20); let y = 80;
    for (const l of lines) for (const [i, s] of wrap(g, l, w - 30).entries()) { text(g, s, 16 + (i ? 18 : 0), y, 20, '#2b2622', { align: 'left' }); y += 25; }
  },
  eotm(g, w, h, L) {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#c9944e'); gr.addColorStop(1, '#7a5030');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f7f1df'; g.fillRect(12, 12, w - 24, h - 24);
    text(g, 'EMPLOYEE', w / 2, 28, 15, '#b3301f', { weight: '900' }); text(g, 'OF THE MONTH', w / 2, 44, 13, '#b3301f', { weight: '900' });
    g.fillStyle = '#d8e8f0'; g.fillRect(30, 56, w - 60, 62);
    g.fillStyle = '#9a9088'; g.beginPath(); g.arc(w / 2, 96, 18, 0, Math.PI * 2); g.fill();   // a portrait: a mouse, smiling
    g.beginPath(); g.arc(w / 2 - 16, 78, 10, 0, Math.PI * 2); g.arc(w / 2 + 16, 78, 10, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f29bb5'; g.beginPath(); g.arc(w / 2 - 16, 78, 5, 0, Math.PI * 2); g.arc(w / 2 + 16, 78, 5, 0, Math.PI * 2); g.arc(w / 2, 102, 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#23201e'; g.beginPath(); g.arc(w / 2 - 7, 92, 2.5, 0, Math.PI * 2); g.arc(w / 2 + 7, 92, 2.5, 0, Math.PI * 2); g.fill();
    text(g, L.star + "'s mouse", w / 2, 136, 15, '#23201e', { max: w - 30 });
    text(g, '(again)', w / 2, 156, 13, '#6a5f58', { weight: '600' });
  },
  noDiving(g, w, h) {
    g.fillStyle = '#ffffff'; rrect(g, 0, 0, w, h, 8); g.fill();
    g.strokeStyle = '#d33a26'; g.lineWidth = 6; rrect(g, 6, 6, w - 12, h - 12, 6); g.stroke();
    text(g, 'NO DIVING', w / 2, h / 2 + 1, 24, '#d33a26', { max: w - 24, weight: '900' });
  },
  ratCabin(g, w, h) {
    g.fillStyle = '#9a6a3e'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(60,30,10,0.25)'; for (let y = 6; y < h; y += 11) g.fillRect(0, y, w, 2);
    text(g, 'RAT CABIN³', w / 2, h / 2 + 1, 34, '#fff3d6', { max: w - 16, weight: '900', shadow: '#4a2a14' });
  },
  memo(g, w, h) {
    g.fillStyle = '#fdfbf4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e0604f'; g.fillRect(0, 30, w, 2); g.fillStyle = '#9cc3e6'; for (let y = 56; y < h; y += 26) g.fillRect(0, y, w, 1.5);
    text(g, 'MEMO', 18, 16, 20, '#b3301f', { align: 'left', weight: '900' });
    text(g, 'Cheese is not a snack.', w / 2, 48, 22, '#1e3a8a', { max: w - 20 });
    text(g, 'It is money.', w / 2, 74, 22, '#1e3a8a');
    text(g, 'Stop.', w / 2, 104, 30, '#1e3a8a', { weight: '900' });
    text(g, '(management)', w - 16, 136, 15, '#5a6578', { align: 'right', weight: '600' });
  },
  roster(g, w, h, L) {
    g.fillStyle = '#fdfbf4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f8f4e'; g.fillRect(0, 0, w, 44);
    text(g, 'STAFF ROSTER', w / 2, 23, 26, '#ffffff', { weight: '900' });
    const names = L.staff.map(s => s.name).slice(0, 6), jobs = ['picking', 'cart', 'washing', 'bank', 'nap', 'learning'];
    names.forEach((n, i) => {
      const y = 70 + i * 30;
      g.fillStyle = '#' + (L.staff[i].shirt >>> 0).toString(16).padStart(6, '0'); g.beginPath(); g.arc(20, y, 8, 0, Math.PI * 2); g.fill();
      text(g, n, 36, y, 21, '#23201e', { align: 'left', max: 130 });
      text(g, jobs[i % jobs.length], w - 14, y, 16, '#6a5f58', { align: 'right', weight: '600' });
      g.fillStyle = '#d9d2c2'; g.fillRect(12, y + 15, w - 24, 1);
    });
    text(g, 'night shift only', w / 2, h - 16, 15, '#8a8078', { weight: '600' });
  },
  flags(g, w, h) {
    const cols = ['#e2422e', '#f6c231', '#3b8fe0'];
    for (let i = 0; i < 3; i++) {
      const x = i * w / 3;
      g.fillStyle = cols[i]; g.fillRect(x + 2, 2, w / 3 - 4, h - 4);
      text(g, String(i + 1), x + w / 6, h / 2 + 2, 44, i === 1 ? '#23201e' : '#ffffff', { weight: '900' });
    }
  },
  incident(g, w, h) {
    g.fillStyle = '#23201e'; g.fillRect(0, 0, w, h);
    for (let x = -h; x < w; x += 28) { g.fillStyle = '#f6c231'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 14, 0); g.lineTo(x + 14 + 12, 12); g.lineTo(x + 12, 12); g.fill(); g.beginPath(); g.moveTo(x, h - 12); g.lineTo(x + 14, h - 12); g.lineTo(x + 26, h); g.lineTo(x + 12, h); g.fill(); }
    g.fillStyle = '#fbf3d9'; g.fillRect(6, 14, w - 12, h - 28);
    text(g, 'DAYS SINCE LAST', w / 2, 34, 24, '#23201e', { weight: '900', max: w - 24 });
    text(g, 'MOW-E INCIDENT', w / 2, 62, 24, '#c62f24', { weight: '900', max: w - 24 });
  },
  wash(g, w, h) {
    g.fillStyle = '#fbf8f0'; rrect(g, 0, 0, w, h, 10); g.fill();
    g.strokeStyle = '#2f8f4e'; g.lineWidth = 6; rrect(g, 6, 6, w - 12, h - 12, 8); g.stroke();
    text(g, 'BAY 4', w / 2, 46, 44, '#2f8f4e', { weight: '900' });
    text(g, 'opening soon', w / 2, 92, 20, '#3a3330');
    const blobs = [[30, 30, 18], [150, 40, 14], [120, 96, 22], [60, 100, 12], [168, 104, 10], [96, 20, 9]];
    for (const [x, y, r] of blobs) { g.fillStyle = 'rgba(92,62,38,0.88)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.arc(x + r * 0.7, y + r * 0.4, r * 0.5, 0, Math.PI * 2); g.arc(x - r * 0.5, y + r * 0.6, r * 0.35, 0, Math.PI * 2); g.fill(); }
  },
  match(g, w, h) {
    g.fillStyle = '#7a4a2a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d63a26'; g.fillRect(8, 8, w - 16, h - 16);
    g.strokeStyle = '#f6c231'; g.lineWidth = 3; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#f6c231'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 20; g.lineTo(36 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.fill();
    text(g, 'SAFETY', 104, h / 2 - 12, 18, '#fff3d6', { weight: '900' }); text(g, 'MATCHES', 104, h / 2 + 12, 18, '#fff3d6', { weight: '900' });
  },
  stamp(g, w, h) {
    g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; for (let x = 4; x < w; x += 8) { g.beginPath(); g.arc(x, 0, 3, 0, Math.PI * 2); g.arc(x, h, 3, 0, Math.PI * 2); g.fill(); }
    for (let y = 4; y < h; y += 8) { g.beginPath(); g.arc(0, y, 3, 0, Math.PI * 2); g.arc(w, y, 3, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#7cc8f0'; g.fillRect(8, 8, w - 16, h - 26);
    g.fillStyle = '#f7c331'; g.beginPath(); g.moveTo(w - 24, 16); g.lineTo(w - 12, 34); g.lineTo(w - 32, 30); g.fill();   // a cheese sun
    g.fillStyle = '#4fb43a'; g.beginPath(); g.ellipse(w / 2 - 6, h - 18, 34, 22, 0, Math.PI, 0); g.fill();
    text(g, '2¢', w / 2, h - 9, 12, '#b3301f', { weight: '900' });
  },
  domino(g, w, h) { g.fillStyle = '#f7f1e2'; rrect(g, 0, 0, w, h, 10); g.fill(); g.fillStyle = '#23201e'; g.fillRect(8, h / 2 - 1.5, w - 16, 3); pips(g, w / 2, h * 0.25, 13, 3, '#23201e'); pips(g, w / 2, h * 0.75, 13, 5, '#23201e'); },
  domino2(g, w, h) { g.fillStyle = '#f7f1e2'; rrect(g, 0, 0, w, h, 10); g.fill(); g.fillStyle = '#23201e'; g.fillRect(8, h / 2 - 1.5, w - 16, 3); pips(g, w / 2, h * 0.25, 13, 6, '#23201e'); pips(g, w / 2, h * 0.75, 13, 2, '#23201e'); },
  die(g, w, h) { g.fillStyle = '#d8322a'; g.fillRect(0, 0, w, h); pips(g, w / 2, h / 2, 16, 5, '#fff7ea'); },
  die2(g, w, h) { g.fillStyle = '#d8322a'; g.fillRect(0, 0, w, h); pips(g, w / 2, h / 2, 16, 3, '#fff7ea'); },
  ruler(g, w, h) {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e9c48a'); gr.addColorStop(1, '#d6a865'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,70,30,0.12)'; for (let y = 3; y < h; y += 5) g.fillRect(0, y, w, 1);
    g.fillStyle = '#3a2a1a';
    for (let i = 0; i <= 300; i++) { const x = 6 + i * (w - 12) / 300, L = i % 10 === 0 ? 16 : i % 5 === 0 ? 11 : 6; g.fillRect(x - 0.5, 0, 1, L); }
    for (let i = 0; i <= 30; i += 5) text(g, String(i), 6 + i * (w - 12) / 30, 28, 13, '#3a2a1a');
  },
  gary(g, w, h) {
    g.fillStyle = '#f3e6bf'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.05)'; for (let x = 0; x < w; x += 5) g.fillRect(x, 0, 1, h);
    text(g, 'RESERVED', w / 2, 18, 18, '#6a5f58', { weight: '900' });
    text(g, 'GARY', w / 2, 44, 32, '#23201e', { weight: '900' });
  },
};

export function createAtlas() {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return {
    texture,
    paint(look) {
      g.clearRect(0, 0, W, H); g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
      for (const [id] of REGIONS) { const r = AT[id]; g.save(); g.translate(r.x, r.y); g.beginPath(); g.rect(0, 0, r.w, r.h); g.clip(); PAINT[id](g, r.w, r.h, look); g.restore(); }
      texture.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- the live numbers (a 256 × 128 canvas)
export const DYN = { lcd: [0.002, 0.502, 0.998, 0.998], days: [0.002, 0.002, 0.498, 0.498] };
export function createDyn() {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  let cheese = -1, days = -1;
  const lcd = n => {
    const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#b9c79a'); gr.addColorStop(1, '#9fb07f');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
    g.fillStyle = 'rgba(40,50,30,0.06)'; g.font = font(44, '900'); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('88888888', 246, 36, 200);   // the ghost segments
    text(g, String(Math.min(n, 99999999)), 246, 36, 44, '#1f2a1a', { align: 'right', weight: '900' });
    text(g, 'CHEESE', 10, 14, 12, '#2f3a26', { align: 'left', weight: '900' });
  };
  const tile = n => {
    g.fillStyle = '#23201e'; g.fillRect(0, 64, 128, 64);
    g.fillStyle = '#fbf8f0'; rrect(g, 6, 68, 116, 56, 8); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(6, 95, 116, 2);
    text(g, String(Math.min(n, 999)), 64, 97, 44, n === 0 ? '#c62f24' : '#23201e', { weight: '900' });
  };
  lcd(0); tile(0); g.fillStyle = '#000'; g.fillRect(128, 64, 128, 64);
  return {
    texture,
    setCheese(n) { n = Math.max(0, Math.floor(n) || 0); if (n === cheese) return; cheese = n; lcd(n); texture.needsUpdate = true; },
    setIncident(n) { n = Math.max(0, Math.floor(n) || 0); if (n === days) return; days = n; tile(n); texture.needsUpdate = true; },
  };
}
