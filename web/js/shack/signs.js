// The Rat Shack's painted faces: one canvas (shack/atlas.js says where each lives), repainted only when what it shows
// changes (stage.js compares keys). Browser only (a 2D canvas). Every word comes from shack/words.js or the crew's book.
import { ATLAS, ATLAS_SIZE } from './atlas.js';
import { ITEMS, CHOICE, CHOICE_NAME, optionsOf, optionId, buyBlock, priceOf } from './rules.js';
import { MEMOS, NOTICE_TITLE, INCIDENT_SIGN, BATH_SIGN, POSTER, SITE_SIGN, FRIDGE_NOTES, TV_CHANNELS, ARCADE } from './words.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const P = { cream: '#fbf1dc', red: '#e04e37', teal: '#1d7f6b', gold: '#f3b63a', stone: '#dccfb6', ink: '#2a2420', paper: '#fffaf0', cork: '#b98d5c', dim: '#7a6a58' };
const money = v => `$${Math.round(v).toLocaleString('en-US')}`;

// Text that shrinks to fit maxW. Returns the size used.
function fit(g, text, x, y, maxW, px, weight = 600, min = 8) {
  let s = px;
  do { g.font = `${weight} ${s}px ${FONT}`; } while (g.measureText(text).width > maxW && --s > min);
  g.fillText(text, x, y, maxW);
  return s;
}
function cell(g, key, fn) {
  const [x, y, w, h] = ATLAS[key];
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.shadowBlur = 0; g.globalAlpha = 1;
  fn(w, h);
  g.restore();
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };

function board(g, look, up) {
  cell(g, 'board', (w, h) => {
    g.fillStyle = P.cork; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? 'rgba(90,60,30,.18)' : 'rgba(255,230,190,.14)'; g.fillRect((i * 97) % w, (i * 53) % h, 3, 2); }
    g.fillStyle = P.teal; g.fillRect(0, 0, w, 44);
    g.fillStyle = P.cream; g.textAlign = 'center'; fit(g, NOTICE_TITLE, w / 2, 30, w - 30, 22, 800);
    const list = MEMOS.slice(0, 6);
    if (look.own.has('toilet1')) list[5] = MEMOS[7];
    if (up?.hardhat) list[1] = MEMOS[6];
    list.forEach((m, i) => {
      const cx = 132 + (i % 3) * 252, cy = 160 + Math.floor(i / 3) * 228, pw = 228, ph = 200;
      g.save(); g.translate(cx, cy); g.rotate(((i * 37) % 9 - 4) * 0.012);
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(-pw / 2 + 4, -ph / 2 + 5, pw, ph);
      g.fillStyle = i % 3 === 1 ? '#fff6c9' : P.paper; g.fillRect(-pw / 2, -ph / 2, pw, ph);
      g.fillStyle = P.red; g.beginPath(); g.arc(0, -ph / 2 + 12, 7, 0, 7); g.fill();
      g.fillStyle = P.dim; g.textAlign = 'left'; g.font = `700 11px ${FONT}`; g.fillText('MEMO · FROM REGIONAL', -pw / 2 + 14, -ph / 2 + 40);
      g.fillStyle = P.ink; fit(g, m.head, -pw / 2 + 14, -ph / 2 + 66, pw - 28, 20, 800);
      g.fillStyle = P.ink; m.body.forEach((l, k) => fit(g, l, -pw / 2 + 14, -ph / 2 + 100 + k * 26, pw - 28, 17, 500));
      g.fillStyle = P.dim; g.font = `italic 600 13px ${FONT}`; g.fillText('G.', pw / 2 - 34, ph / 2 - 14);
      g.restore();
    });
  });
}

// The window: the plaza, the tee line and the range beyond, as the cabin's window sees them (it faces west).
function view(g, s) {
  cell(g, 'view', (w, h) => {
    const k = s?.shiftSecs > 0 ? Math.max(0, Math.min(1, (s.shiftT ?? 0) / s.shiftSecs)) : 0.3, late = Math.max(0, (k - 0.6) / 0.4);
    const sky = g.createLinearGradient(0, 0, 0, h * 0.55);
    sky.addColorStop(0, late > 0.3 ? '#f2a65a' : '#8fd0ee'); sky.addColorStop(1, late > 0.3 ? '#ffe0a8' : '#e6f6fb');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y, r] of [[120, 50, 26], [150, 44, 34], [190, 54, 24], [560, 70, 22], [590, 62, 30], [630, 72, 20]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.fillStyle = '#9cc7b0'; g.beginPath(); g.moveTo(0, 150); g.bezierCurveTo(180, 96, 330, 150, 480, 118); g.bezierCurveTo(620, 92, 740, 140, w, 120); g.lineTo(w, 190); g.lineTo(0, 190); g.fill();
    g.fillStyle = '#6fb86a'; g.beginPath(); g.moveTo(0, 168); g.bezierCurveTo(240, 138, 520, 176, w, 150); g.lineTo(w, 210); g.lineTo(0, 210); g.fill();
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#58ab54' : '#4f9a4a'; g.beginPath(); g.moveTo(-200 + i * 150, h); g.lineTo(-40 + i * 150, h); g.lineTo(260 + i * 34, 176); g.lineTo(226 + i * 34, 176); g.fill(); }
    g.fillStyle = '#b9b2a0'; g.fillRect(0, h - 56, w, 56);                                              // the plaza
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, h - 56); g.lineTo(x - 30, h); g.stroke(); }
    for (const [x, c] of [[300, P.red], [420, '#3a8fd9'], [520, P.gold]]) { g.fillStyle = '#f4f1e6'; g.fillRect(x, 150, 3, 34); g.fillStyle = c; g.beginPath(); g.moveTo(x + 3, 150); g.lineTo(x + 22, 157); g.lineTo(x + 3, 164); g.fill(); }
    g.strokeStyle = '#5a6a5e'; g.lineWidth = 5; for (const x of [40, 96]) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, h - 50); g.stroke(); }   // the net's poles
    g.strokeStyle = 'rgba(60,80,70,.35)'; g.lineWidth = 1; for (let y = 24; y < h - 60; y += 14) { g.beginPath(); g.moveTo(40, y); g.lineTo(96, y); g.stroke(); }
    g.fillStyle = '#2f5d3a'; g.fillRect(640, 130, 12, 140); g.fillRect(770, 130, 12, 140); g.fillStyle = '#23472c'; g.fillRect(630, 112, 162, 40);   // RAT CORNER's arch, from behind
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(190, 0); g.lineTo(40, h); g.lineTo(0, h); g.fill();                 // a pane's glare
  });
}

function tvs(g) {
  TV_CHANNELS.forEach((c, i) => cell(g, `tv${i}`, (w, h) => {
    if (i === 0) {
      g.fillStyle = '#8fd0ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#4f9a4a'; g.fillRect(0, h * 0.45, w, h);
      g.fillStyle = '#6fbf63'; g.beginPath(); g.ellipse(170, 96, 70, 20, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.fillRect(196, 44, 3, 52); g.fillStyle = P.red; g.beginPath(); g.moveTo(199, 44); g.lineTo(222, 52); g.lineTo(199, 60); g.fill();
      g.fillStyle = P.ink; g.fillRect(70, 70, 8, 30); g.beginPath(); g.arc(74, 62, 8, 0, 7); g.fill(); g.fillRect(76, 80, 26, 3);
    } else if (i === 1) {
      g.fillStyle = '#2b5fa8'; g.fillRect(0, 0, w, h); g.fillStyle = '#3f8a45'; g.beginPath(); g.ellipse(128, 70, 96, 46, 0.2, 0, 7); g.fill();
      for (const [x, y] of [[80, 50], [130, 80], [170, 46], [110, 96], [190, 86]]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = '#ccd'; g.beginPath(); g.arc(x - 2, y - 2, 2, 0, 7); g.fill(); }
    } else {
      g.fillStyle = '#f6d7e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(96, 34); g.lineTo(160, 34); g.lineTo(150, 100); g.lineTo(106, 100); g.fill();
      g.strokeStyle = P.ink; g.lineWidth = 3; g.beginPath(); g.arc(128, 36, 34, Math.PI, 0); g.stroke();
      g.fillStyle = P.red; g.beginPath(); g.arc(208, 44, 26, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 15px ${FONT}`; g.fillText('$19.99', 208, 49);
    }
    g.fillStyle = 'rgba(20,20,30,.82)'; g.fillRect(0, h - 34, w, 34);
    g.textAlign = 'left'; g.font = `800 13px ${FONT}`; const nw = g.measureText(c.name).width;
    g.fillStyle = P.gold; g.fillRect(0, h - 34, nw + 16, 34); g.fillStyle = P.ink; g.fillText(c.name, 8, h - 13);
    g.fillStyle = '#fff'; fit(g, c.line, nw + 24, h - 13, w - nw - 30, 13, 600);
  }));
}

function smallSigns(g, book) {
  cell(g, 'bath', (w, h) => {
    g.fillStyle = P.gold; g.fillRect(0, 0, w, h); g.strokeStyle = P.ink; g.lineWidth = 10; g.strokeRect(9, 9, w - 18, h - 18);
    g.fillStyle = P.ink; g.textAlign = 'center'; fit(g, BATH_SIGN.head, w / 2, 62, w - 44, 40, 900);
    BATH_SIGN.lines.forEach((l, i) => fit(g, l, w / 2, 104 + i * 36, w - 44, 28, 800));
    g.font = `italic 600 14px ${FONT}`; g.fillText(BATH_SIGN.foot, w / 2, h - 26, w - 40);
  });
  cell(g, 'poster', (w, h) => {
    g.fillStyle = '#9fd3e6'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6b4a2c'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 62); g.lineTo(w, 50); g.stroke();
    g.fillStyle = '#8a8078'; g.beginPath(); g.ellipse(96, 128, 26, 44, 0, 0, 7); g.fill(); g.beginPath(); g.arc(96, 78, 20, 0, 7); g.fill();
    for (const k of [-1, 1]) { g.beginPath(); g.arc(96 + k * 16, 62, 9, 0, 7); g.fill(); g.fillRect(96 + k * 16 - 4, 52, 8, 30); }
    g.strokeStyle = '#d89aa0'; g.lineWidth = 4; g.beginPath(); g.moveTo(104, 168); g.quadraticCurveTo(140, 196, 122, 214); g.stroke();
    g.fillStyle = P.ink; g.beginPath(); g.arc(89, 76, 3, 0, 7); g.arc(103, 76, 3, 0, 7); g.fill();
    g.fillStyle = P.ink; g.textAlign = 'center'; fit(g, POSTER.head, w / 2, h - 30, w - 16, 22, 900); g.font = `600 11px ${FONT}`; g.fillText(POSTER.foot, w / 2, h - 12, w - 12);
  });
  cell(g, 'incident', (w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = P.teal; g.fillRect(0, 0, w, 46);
    g.fillStyle = '#fff'; g.textAlign = 'center'; fit(g, 'SAFETY FIRST', w / 2, 31, w - 20, 22, 900);
    g.fillStyle = P.ink; fit(g, INCIDENT_SIGN, w / 2, 76, w - 16, 15, 800);
    g.fillStyle = '#1a1a1a'; rr(g, 46, 92, 100, 104, 8); g.fill(); g.fillStyle = P.red; g.font = `900 92px ${FONT}`; g.fillText('0', w / 2, 178);
    g.fillStyle = P.dim; g.font = `600 12px ${FONT}`; g.fillText(`Record: 0 · Reports: ${(book?.facts?.knockdowns ?? 0).toLocaleString('en-US')}`, w / 2, h - 20, w - 12);
  });
  cell(g, 'darts', (w, h) => {
    g.fillStyle = '#1d1a18'; g.fillRect(0, 0, w, h);
    const rings = [[1.0, '#1d1a18'], [0.94, P.cream], [0.76, P.teal], [0.58, P.cream], [0.4, P.red], [0.22, P.gold], [0.09, P.red]];
    for (const [r, c] of rings) { g.fillStyle = c; g.beginPath(); g.arc(w / 2, h / 2, r * w / 2, 0, 7); g.fill(); }
    g.fillStyle = P.ink; g.textAlign = 'center'; g.font = `800 15px ${FONT}`;
    [[0.85, '1'], [0.67, '5'], [0.49, '10'], [0.31, '25']].forEach(([r, t]) => g.fillText(t, w / 2, h / 2 - r * w / 2 + 6));
  });
  cell(g, 'site', (w, h) => {
    g.fillStyle = '#c9a877'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,60,30,.35)'; g.lineWidth = 2; for (let y = 10; y < h; y += 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = P.ink; g.textAlign = 'center'; g.save(); g.translate(w / 2, h / 2); g.rotate(-0.03);
    fit(g, SITE_SIGN.head, 0, -14, w - 30, 30, 900); fit(g, SITE_SIGN.foot, 0, 28, w - 30, 34, 900); g.restore();
  });
  cell(g, 'door', (w, h) => {
    g.fillStyle = P.teal; g.fillRect(0, 0, w, h); g.strokeStyle = P.cream; g.lineWidth = 5; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = P.cream; g.textAlign = 'center'; fit(g, 'WAY OUT', w / 2, 44, w - 30, 34, 900); fit(g, 'Mind the balls.', w / 2, 76, w - 30, 20, 600);
  });
  cell(g, 'arcade', (w, h) => {
    g.fillStyle = '#0b0d22'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#35d07f'; g.fillRect(0, h - 44, w, 44);
    for (let i = 0; i < 9; i++) { g.fillStyle = '#fff'; g.fillRect(14 + (i * 37) % (w - 30), 70 + (i * 53) % 90, 8, 8); }
    g.fillStyle = P.gold; g.fillRect(70, h - 70, 22, 26); g.fillStyle = P.red; g.fillRect(64, h - 80, 34, 10);
    g.fillStyle = '#ff5ad0'; g.textAlign = 'center'; fit(g, ARCADE.title, w / 2, 30, w - 12, 22, 900);
    g.fillStyle = '#7cf'; fit(g, ARCADE.hi, w / 2, 52, w - 12, 13, 700);
  });
  cell(g, 'neon1', (w, h) => {
    g.fillStyle = '#0f0a0c'; g.fillRect(0, 0, w, h); g.textAlign = 'center';
    g.shadowColor = '#ff4a3a'; g.shadowBlur = 26; g.fillStyle = '#ff8a78'; g.font = `900 92px ${FONT}`; g.fillText('RAT SHACK', w / 2, 96, w - 30);
    g.shadowBlur = 8; g.fillStyle = '#fff1ec'; g.fillText('RAT SHACK', w / 2, 96, w - 30);
  });
  cell(g, 'neon2', (w, h) => {
    g.fillStyle = '#0f0a0c'; g.fillRect(0, 0, w, h);
    g.shadowColor = '#ff5ad0'; g.shadowBlur = 20; g.strokeStyle = '#ff9be4'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.ellipse(120, 62, 44, 26, -0.2, 0, 7); g.stroke();                                            // the flamingo
    g.beginPath(); g.moveTo(152, 46); g.bezierCurveTo(190, 20, 150, 4, 186, 6); g.stroke(); g.beginPath(); g.moveTo(186, 6); g.lineTo(204, 14); g.stroke();
    g.beginPath(); g.moveTo(112, 86); g.lineTo(108, 122); g.moveTo(128, 86); g.lineTo(138, 104); g.lineTo(126, 122); g.stroke();
    g.shadowColor = '#fff'; g.strokeStyle = '#fff'; g.beginPath(); g.arc(240, 96, 20, 0, 7); g.stroke();              // the ball
    g.shadowColor = '#35d07f'; g.fillStyle = '#9dffca'; g.textAlign = 'left'; g.font = `900 46px ${FONT}`; g.fillText('19TH HOLE', 282, 82, 220);
  });
  cell(g, 'neon3', (w, h) => {
    g.fillStyle = '#0f0a0c'; g.fillRect(0, 0, w, h); g.textAlign = 'center';
    g.shadowColor = '#3ad0ff'; g.shadowBlur = 18; g.fillStyle = '#b8f0ff'; g.font = `900 58px ${FONT}`; g.fillText('OPEN-ISH', w / 2, 68, w - 20);
  });
}

function vend(g) {
  cell(g, 'vend', (w, h) => {
    g.fillStyle = '#e8f3f6'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9dde2'; g.fillRect(0, 0, w - 52, h);
    const cols = [P.red, P.gold, P.teal, '#3a8fd9', '#d96bb0', '#f4f1e6'];
    for (let r = 0; r < 5; r++) {
      g.fillStyle = '#8fa3a8'; g.fillRect(6, 74 + r * 76, w - 64, 5);
      for (let c = 0; c < 4; c++) {
        const stuck = r === 1 && c === 3;
        g.save(); g.translate(26 + c * 40, 46 + r * 76); if (stuck) g.rotate(0.5);
        g.fillStyle = cols[(r * 3 + c) % cols.length]; rr(g, -13, -24, 26, 48, 5); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(-9, -8, 18, 9); g.restore();
      }
    }
    g.fillStyle = '#2a2a30'; g.fillRect(w - 52, 0, 52, h);
    for (let i = 0; i < 9; i++) { g.fillStyle = '#d8d8de'; g.fillRect(w - 44 + (i % 3) * 13, 120 + Math.floor(i / 3) * 14, 10, 10); }
    g.fillStyle = '#35d07f'; g.fillRect(w - 44, 80, 36, 22); g.fillStyle = '#0a2a18'; g.font = `800 12px ${FONT}`; g.textAlign = 'center'; g.fillText('B4', w - 26, 96);
    g.fillStyle = '#111'; g.fillRect(w - 40, 190, 28, 6);
    g.fillStyle = P.ink; g.font = `700 10px ${FONT}`; g.fillText('EXACT', w - 26, 214); g.fillText('CHANGE', w - 26, 226);
  });
}

function fridge(g, look) {
  cell(g, 'fridge', (w, h) => {
    const fancy = look.own.has('fridge1');
    g.fillStyle = fancy ? '#aeb7bb' : '#e4ddca'; g.fillRect(0, 0, w, h);
    if (fancy) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, w * 0.28, h); g.fillStyle = '#1c2a33'; rr(g, 28, 120, 66, 92, 6); g.fill(); g.fillStyle = '#35d0ff'; g.font = `800 12px ${FONT}`; g.fillText('ICE: NO', 36, 148); g.fillStyle = '#6a7378'; g.fillRect(w / 2 - 3, 0, 6, h); }
    else { g.fillStyle = 'rgba(120,90,50,.25)'; g.beginPath(); g.ellipse(170, 380, 30, 16, 0.4, 0, 7); g.fill(); }
    const notes = FRIDGE_NOTES, cols = ['#fff6a8', '#ffd0d8', '#cfeaff', '#d8ffcf', '#fff', '#ffe2b8'];
    notes.forEach((t, i) => {
      const x = 30 + (i % 2) * 104 + (i * 13) % 14, y = (fancy ? 236 : 40) + Math.floor(i / 2) * (fancy ? 66 : 124);
      g.save(); g.translate(x + 44, y + 30); g.rotate(((i * 29) % 9 - 4) * 0.03);
      g.fillStyle = cols[i % cols.length]; g.fillRect(-44, -30, 88, 60);
      g.fillStyle = [P.red, P.teal, P.gold, '#3a8fd9'][i % 4]; g.beginPath(); g.arc(0, -24, 7, 0, 7); g.fill();
      g.fillStyle = P.ink; g.textAlign = 'center'; fit(g, t, 0, 8, 80, 15, 700); g.restore();
    });
    g.fillStyle = '#fff'; g.beginPath(); g.arc(w - 40, fancy ? 60 : h - 60, 13, 0, 7); g.fill(); g.fillStyle = P.red; g.fillRect(w - 46, (fancy ? 60 : h - 60) - 2, 12, 4);   // a golf ball magnet
  });
}

function lockers(g, cards) {
  for (let i = 0; i < 6; i++) cell(g, `locker${i}`, (w, h) => {
    const c = cards?.[i];
    if (!c) { g.fillStyle = '#7f8a8e'; g.fillRect(0, 0, w, h); return; }
    g.fillStyle = P.paper; g.fillRect(0, 0, w, h);
    g.fillStyle = c.color ?? '#7f8a8e'; g.fillRect(0, 0, w, 62);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 4; fit(g, c.name, w / 2, 38, w - 14, 26, 900); g.shadowBlur = 0;
    g.font = `700 11px ${FONT}`; g.fillText(c.here ? 'ON SHIFT' : 'OFF TODAY', w / 2, 55);
    let y = 86; g.textAlign = 'left';
    const head = t => { g.fillStyle = P.teal; g.font = `800 12px ${FONT}`; g.fillText(t, 10, y); g.fillRect(10, y + 4, w - 20, 2); y += 22; };
    const line = t => { g.fillStyle = P.ink; fit(g, t, 10, y, w - 20, 14, 600, 9); y += 19; };
    if (c.kit.length) { head('KIT'); c.kit.forEach(line); y += 6; }
    head('CAREER'); (c.feats.length ? c.feats : ['First day. Welcome.']).forEach(line); y += 6;
    if (c.best.length) { head('RECORDS'); c.best.forEach(line); }
    if (c.decor.length) { g.fillStyle = P.dim; g.font = `italic 600 11px ${FONT}`; g.fillText(`${c.decor.length} keepsake${c.decor.length === 1 ? '' : 's'} on top`, 10, h - 12, w - 20); }
  });
}

function shelves(g, cabinet) {
  for (let r = 0; r < 4; r++) cell(g, `shelf${r}`, (w, h) => {
    g.fillStyle = '#4a3626'; g.fillRect(0, 0, w, h);
    const per = 7, sw = w / per;
    for (let c = 0; c < per; c++) {
      const it = cabinet?.[r * per + c];
      if (!it) continue;
      g.fillStyle = it.shame ? '#b9b0a4' : '#e8c56a'; rr(g, c * sw + 5, 5, sw - 10, h - 10, 5); g.fill();
      g.fillStyle = P.ink; g.textAlign = 'center';
      fit(g, it.title, c * sw + sw / 2, 24, sw - 18, 15, 900, 8); fit(g, it.line, c * sw + sw / 2, 42, sw - 18, 12, 600, 7);
      g.fillStyle = '#5a4630'; fit(g, it.date, c * sw + sw / 2, 59, sw - 18, 11, 700, 7);
    }
  });
}

function photos(g, list, players) {
  const cols = (players ?? []).filter(p => !p.helper).map(p => p.color).slice(0, 4);
  list.forEach((ph, i) => cell(g, `photo${i}`, (w, h) => {
    g.fillStyle = '#f7f2e6'; g.fillRect(0, 0, w, h);
    if (!ph.got) { g.fillStyle = '#d9d2c2'; g.fillRect(12, 12, w - 24, h - 56); g.fillStyle = P.dim; g.textAlign = 'center'; g.font = `800 18px ${FONT}`; g.fillText('PHOTO PENDING', w / 2, h / 2 - 12); return; }
    const sky = ['#bfe3f2', '#bfe3f2', '#ffe2a8', '#c9d6e8', '#e8c9c0', '#f2e3a0'][i];
    g.fillStyle = sky; g.fillRect(12, 12, w - 24, h - 56); g.fillStyle = '#6fb86a'; g.fillRect(12, h - 92, w - 24, 48);
    const n = Math.max(1, cols.length);
    for (let k = 0; k < n; k++) {
      const x = w / 2 + (k - (n - 1) / 2) * 44, y = h - 88, c = cols[k] ?? '#e04e37';
      g.fillStyle = c; rr(g, x - 13, y - 30, 26, 44, 9); g.fill();
      g.fillStyle = '#f0c9a8'; g.beginPath(); g.arc(x, y - 42, 12, 0, 7); g.fill();
      g.fillStyle = i === 4 ? '#fff' : P.gold; g.beginPath(); g.arc(x, y - 50, 12, Math.PI, 0); g.fill();           // a hard hat (a bandage, in the incident photo)
      g.fillStyle = P.ink; g.beginPath(); g.arc(x - 4, y - 42, 1.6, 0, 7); g.arc(x + 4, y - 42, 1.6, 0, 7); g.fill();
    }
    if (i === 3) { g.fillStyle = P.red; rr(g, w - 84, h - 86, 54, 28, 6); g.fill(); g.fillStyle = '#111'; g.fillRect(w - 74, h - 96, 22, 12); g.fillStyle = '#fff'; g.beginPath(); g.arc(w - 68, h - 90, 3, 0, 7); g.fill(); }   // MOW-E
    if (i === 5) { g.fillStyle = '#8a8f96'; g.fillRect(24, h - 78, 50, 26); g.fillStyle = P.gold; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(32 + k * 7, h - 82 - (k % 2) * 5, 6, 0, 7); g.fill(); } }
    g.fillStyle = P.ink; g.textAlign = 'center'; fit(g, ph.caption, w / 2, h - 18, w - 20, 13, 700, 8);
  }));
}

function swatches(g, look, facts) {
  for (const [key, slot, title] of [['floors', 'floor', 'FLOORS'], ['walls', 'wall', 'WALLS']]) cell(g, key, (w, h) => {
    g.fillStyle = '#f3ead6'; g.fillRect(0, 0, w, h); g.fillStyle = P.red; g.fillRect(0, 0, w, 34);
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `900 20px ${FONT}`; g.fillText(`${title} · SAMPLES`, 10, 24);
    const chip = { concrete: '#8f8c86', check: P.teal, turf: '#4f9a4a', wood: '#9a6a3c', marble: '#efeae2', plywood: '#b99a6a', cream: P.cream, red: '#b8402e', panel: '#5c2f20', gold: '#d8a838' };
    optionsOf(slot).forEach((k, i) => {
      const y = 46 + i * 35, it = ITEMS.find(x => x.id === optionId(slot, k)), owned = k === CHOICE[slot] || look.own.has(optionId(slot, k));
      g.fillStyle = chip[k]; g.fillRect(10, y, 30, 26); g.strokeStyle = P.ink; g.lineWidth = 2; g.strokeRect(10, y, 30, 26);
      g.fillStyle = P.ink; g.textAlign = 'left'; fit(g, it?.name ?? CHOICE_NAME[k], 48, y + 19, 128, 15, 700, 9);
      const block = it && !owned ? buyBlock(look.own, it.id, { ...facts, cash: Infinity }) : null;
      const tag = look.pick[slot] === k ? 'DOWN' : owned ? 'OWNED' : block === 'cabin' ? `CABIN ${it.cabin}` : block === 'venue' ? 'LATER' : money(priceOf(it, facts?.crewSize));
      g.textAlign = 'right'; g.fillStyle = look.pick[slot] === k ? P.teal : owned ? P.dim : P.red; g.font = `800 14px ${FONT}`; g.fillText(slot === 'wall' && tag === 'DOWN' ? 'UP' : tag, w - 10, y + 19);
    });
  });
}

function score(g, book) {
  cell(g, 'score', (w, h) => {
    g.fillStyle = '#23302a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6a48'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#f3f0e4'; g.textAlign = 'center'; g.font = `800 22px ${FONT}`; g.fillText('HOUSE RECORDS', w / 2, 40);
    const rats = Object.entries(book?.rats ?? {});
    [['DARTS', 'darts'], ['PUTTING', 'putt']].forEach(([title, key], c) => {
      const x = 24 + c * (w / 2 - 6); g.textAlign = 'left'; g.fillStyle = '#ffd98a'; g.font = `800 16px ${FONT}`; g.fillText(title, x, 72);
      const top = rats.filter(([, r]) => r[key] > 0).sort((a, b) => b[1][key] - a[1][key]).slice(0, 5);
      g.fillStyle = '#f3f0e4';
      if (!top.length) { g.font = `italic 500 14px ${FONT}`; g.fillText('nobody yet', x, 100); }
      top.forEach(([name, r], i) => { fit(g, `${r[key]}  ${name}`, x, 100 + i * 28, w / 2 - 36, 17, 600, 9); });
    });
  });
}

// Paint the whole atlas. d: { look, up, s (the snapshot), book, cards, cabinet, photos, players, facts }.
export function paintAtlas(canvas, d) {
  const g = canvas.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  board(g, d.look, d.up); view(g, d.s); tvs(g); smallSigns(g, d.book); vend(g); fridge(g, d.look);
  lockers(g, d.cards); shelves(g, d.cabinet); photos(g, d.photos ?? [], d.players); swatches(g, d.look, d.facts); score(g, d.book);
  return canvas;
}
