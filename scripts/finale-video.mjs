// fb4-finale (design/fb4-finale.md): record the Last Bucket's finale into a video for the owner. The owner: "we should
// generate a video of the finale thing, the ownership changing, the rats, the teenagers, all the things we bought, then
// go into the gold ball at the end."
//
//   node scripts/finale-video.mjs [--out design/shots/fb4-finale.webm] [--shots design/shots/fb4-finale] [--size 1280x720]
//                                 [--kbps 950] [--browser <exe>] [--headful]
//
// A 4-Rat crew at the Orbital (the lastbucket-4p preset, with most of the shop bought) on a shift: this headless seat
// and three bot seats (over the real HTTP/SSE API). After a stretch of play the Last Bucket starts mid-shift (the dev
// API), so there are balls to lift away. Every Rat fetches one giant and walks it home, everyone holds Use, and the
// bank, the note, the cinematic, the $∞ flash and the end card play. The page records itself: canvas.captureStream
// plus MediaRecorder (VP9/VP8 webm), with the music from the SFX bus. The letterbox, the captions and the cards are
// DOM, so a copy canvas draws the game frame and then those overlays each frame; the copy is what is recorded. The
// blob comes back over CDP in base64 chunks. Also saves small JPEG stills at the moments (≤ 150 KB each).
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, devCrew, joinSeat, http, sleep, ROOT } from './cdpkit.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const OUT = join(ROOT, arg('--out', 'design/shots/fb4-finale.webm'));
const SHOTS = join(ROOT, arg('--shots', 'design/shots/fb4-finale'));
const [W, H] = arg('--size', '1280x720').split('x').map(Number);
const KBPS = +arg('--kbps', 950);
const log = (...a) => console.log(`[video ${new Date().toISOString().slice(11, 19)}]`, ...a);

// ---- the crew: the 4P Last Bucket save, most of the shop bought, one debris piece from the end
const save = presetSave('lastbucket-4p');
save.outstanding = 500;   // never by itself (the drones and the winch bring debris down): the dev API starts it mid-shift, with balls out there to clear
Object.assign(save.up, { gear: 3, build: 3, cart: 4, shed: 3, returns: 2, helpers: 4, washer: 3, wand: 3, filler: 2, amen: 1, pond: 2, gutters: 1, ads: 3, shoes: 3, hardhat: 1, drones: 2, tether: 1, amph: 2, electric: 1, service: 1 });
save.cash = Math.max(save.cash ?? 0, 5e6);

const srv = await startServer();
const br = await startBrowser({ headful: process.argv.includes('--headful'), exe: arg('--browser', null) });
const kill = async () => { await br.kill(); srv.kill(); };
process.on('SIGINT', async () => { await kill(); process.exit(1); });

try {
  const seat = await devCrew(srv.base, save, { name: 'Rat A' });
  log('crew', seat.code);
  // ---- three bot seats: idle until the giants are down, then each fetches the k-th giant and walks it home
  const SIM = (await import('../web/js/sim.js')).SIM;
  const post = (path, body) => http('POST', srv.base + path, body);
  class Bot {
    constructor(i, s) { Object.assign(this, { i, p: s.p, k: s.k, pos: null, s: null, acts: [], held: false }); }
    async stream() {
      for (;;) {
        try {
          const res = await fetch(`${srv.base}/api/crew/${seat.code}/stream?p=${this.p}&k=${this.k}`);
          const rd = res.body.getReader(); let buf = '';
          for (;;) {
            const { value, done } = await rd.read(); if (done) break;
            buf += Buffer.from(value).toString();
            let j; while ((j = buf.indexOf('\n\n')) >= 0) { const ch = buf.slice(0, j); buf = buf.slice(j + 2); for (const l of ch.split('\n')) if (l.startsWith('data: ')) this.msg(JSON.parse(l.slice(6))); }
          }
        } catch {}
        await sleep(500);
      }
    }
    msg(m) {
      if (m.k === 'welcome') { this.s = m.s; this.balls = new Map(m.balls.map(b => [b.id, b])); }
      if (m.k !== 'tick') return;
      this.s = m.s;
      for (const e of m.ev ?? []) {
        if (e.t === 'spawn' && e.kind === 'one') this.balls.set(e.id, { id: e.id, no: e.no, x: e.x, z: e.z, rest: false });
        else if (e.t === 'rest' && e.one) this.balls.set(e.id, { id: e.id, no: e.no, x: e.x, z: e.z, rest: true });
        else if (e.t === 'gone') this.balls?.delete(e.id);
      }
      const me = this.s.players.find(p => p.id === this.p);
      if (me && !this.pos) this.pos = { x: me.x, z: me.z };
    }
    step(dt) {
      const s = this.s, me = s?.players.find(p => p.id === this.p); if (!me || !this.pos) return null;
      const lb = s.phase === 'shift' ? s.lastBucket : null;
      let tgt = { x: SIM.STAND.x - 3 - this.i * 2.2, z: SIM.STAND.z + 4 }, speed = 4.2;   // before: hang about by the mats
      if (lb?.phase === 'huddle') {
        tgt = { x: SIM.STAND.x + Math.cos(this.i * 2.1 + 1) * 3, z: SIM.STAND.z + Math.sin(this.i * 2.1 + 1) * 3 };
        if (!this.held && Math.hypot(tgt.x - this.pos.x, tgt.z - this.pos.z) < 0.8) { this.held = true; this.acts.push({ t: 'hold', on: true }); }
      } else if (me.one) { tgt = { x: SIM.STAND.x, z: SIM.STAND.z }; speed = 4.2 * 0.7; }
      else if (lb && ['down', 'carried'].includes(lb.phase)) {
        const mine = [...(this.balls?.values() ?? [])].find(b => b.no === this.i + 2 && b.rest) ?? [...(this.balls?.values() ?? [])].find(b => b.rest && b.no !== 1);
        if (mine) { tgt = mine; if (Math.hypot(mine.x - this.pos.x, mine.z - this.pos.z) < 1.2) this.acts.push({ t: 'pickup', ball: mine.id }); }
      }
      const dx = tgt.x - this.pos.x, dz = tgt.z - this.pos.z, d = Math.hypot(dx, dz), sp = speed * dt;
      if (d > 0.05) { const k = Math.min(1, sp / d); this.pos.x += dx * k; this.pos.z += dz * k; this.yaw = Math.atan2(-dx, -dz); }
      return { x: this.pos.x, z: this.pos.z, yaw: this.yaw ?? 0 };
    }
    async send(dt) {
      const pos = this.step(dt); if (!pos || this.busy) return;
      this.busy = true; const a = this.acts.splice(0, 8);
      try { await post(`/api/crew/${seat.code}/input`, { p: this.p, k: this.k, a, ...pos }); } catch {}
      this.busy = false;
    }
  }
  const bots = [];
  for (const [i, n] of ['Rat B', 'Rat C', 'Rat D'].entries()) { const b = new Bot(i, await joinSeat(srv.base, seat.code, n)); b.stream(); bots.push(b); }
  let last = Date.now();
  const botTimer = setInterval(() => { const n = Date.now(), dt = Math.min(0.2, (n - last) / 1000); last = n; for (const b of bots) b.send(dt); }, 66);

  // ---- the recording seat
  const b = await openPage(br.port, srv.base, { seat, tier: 'high', xbox: false });
  await b.page.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  for (let i = 0; i < 20; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) break; }
  log('shift on; customers hitting for 25 s');
  await b.ev(`(() => { const me = rr.me; me.x = 22; me.z = 4.5; me.yaw = 0.25; me.pitch = 0.08; return true; })()`);
  await sleep(25000);
  await b.ev(`(async () => { for (let i = 0; i < 8; i++) { const c = document.querySelector('#story-card'); if (!c || c.classList.contains('hidden')) break; dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await new Promise(r => setTimeout(r, 400)); } return true; })()`);

  // ---- the recorder (in the page): the game canvas, then the DOM overlays, onto a copy canvas
  await b.ev(`(() => {
    const src = rr.renderer.domElement, cv = document.createElement('canvas'); cv.width = ${W}; cv.height = ${H};
    const g = cv.getContext('2d');
    const vis = el => { if (!el) return 0; let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return 0; o *= parseFloat(cs.opacity || '1'); } return o; };
    // The overlays worth seeing in the film: the cinematic's bars and caption, the note, the flash, the banners, the end card.
    const boxes = ['#finale .bar.top', '#finale .bar.bot', '#finale .dip', '#ending-glow', '#story-card', '#ending-flash', '#ending-huddle', '#pa-card', '#endcard .sheet', '#endcard .row', '#memo'];
    const draw = () => {
      g.drawImage(src, 0, 0, cv.width, cv.height);
      const sx = cv.width / innerWidth, sy = cv.height / innerHeight;
      for (const q of boxes) for (const el of document.querySelectorAll(q)) {
        const o = vis(el); if (o < 0.05) continue;
        const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
        const cs = getComputedStyle(el); g.globalAlpha = o;
        if (cs.backgroundColor && !/rgba\\(.*, 0\\)$/.test(cs.backgroundColor) && cs.backgroundColor !== 'transparent') { g.fillStyle = cs.backgroundColor; g.fillRect(r.left * sx, r.top * sy, r.width * sx, r.height * sy); }
        else if (cs.backgroundImage.includes('gradient')) { g.fillStyle = q === '#ending-glow' ? 'rgba(255,220,140,0.5)' : 'rgba(14,12,28,0.88)'; g.fillRect(r.left * sx, r.top * sy, r.width * sx, r.height * sy); }
        const text = (el.innerText ?? '').trim(); if (!text) { g.globalAlpha = 1; continue; }
        const fs = parseFloat(cs.fontSize) || 16, lines = text.split(/\\n+/).filter(Boolean);
        g.fillStyle = cs.color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#000'; g.shadowBlur = 6;
        const lh = fs * 1.25 * sy, top = (r.top + r.height / 2) * sy - (lines.length - 1) * lh / 2;
        lines.forEach((l, i) => { g.font = (cs.fontWeight || '700') + ' ' + Math.round(fs * sy) + 'px ' + cs.fontFamily; g.fillText(l, (r.left + r.width / 2) * sx, top + i * lh, r.width * sx); });
        g.shadowBlur = 0; g.globalAlpha = 1;
      }
    };
    const loop = () => { if (!window.__rec) return; draw(); requestAnimationFrame(loop); };
    const stream = cv.captureStream(30);
    try { const a = rr.SFX?.audioHandle?.(); if (a?.ctx) { const d = a.ctx.createMediaStreamDestination(); a.master.connect(d); d.stream.getAudioTracks().forEach(t => stream.addTrack(t)); } } catch {}
    const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: ${KBPS * 1000}, audioBitsPerSecond: 64000 });
    const parts = []; rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    window.__rec = { rec, parts, cv, type, stop: () => new Promise(res => { rec.onstop = () => { window.__rec.blob = new Blob(parts, { type }); res(window.__rec.blob.size); }; rec.stop(); window.__rec.live = false; }) };
    window.__rec.live = true; rec.start(1000); requestAnimationFrame(loop);
    return type;
  })()`).then(t => log('recording', t));
  const still = async (name, q = 70) => {
    const r = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: q, clip: { x: 0, y: 0, width: W, height: H, scale: 0.75 } });
    const f = `${SHOTS}-${name}.jpg`; mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, Buffer.from(r.data, 'base64'));
    log('still', f, Math.round(r.data.length * 0.75 / 1024) + ' KB');
  };

  // ---- the Last Bucket, now
  await sleep(1500);
  const lbr = await post('/api/dev/lastbucket', { code: seat.code });
  log('last bucket', lbr.status, JSON.stringify(lbr.json));
  if (lbr.json?.phase !== 'falling') throw new Error('the Last Bucket did not start falling');
  await sleep(1000); await still('1-lift');
  // out in front of the mats (clear of the bay roofs), looking up at the sky over the drop spots while they fall
  await b.ev(`(() => { rr.me.x = 12; rr.me.z = -9; rr.me.yaw = 0.1; rr.me.pitch = 0.32; return true; })()`);
  const firstLand = await b.waitFor(`[...rr.balls.values()].some(x => x.kind === 'one' && x.rest)`, 40, 100);
  await b.ev(`(() => { rr.me.pitch = -0.04; return true; })()`);
  await sleep(350); await still('2-land');
  await b.waitFor(`[...rr.balls.values()].filter(x => x.kind === 'one' && x.rest).length >= (rr.crew.lastBucket?.need ?? 1)`, 30, 200);
  log('all down', !!firstLand);
  // this seat fetches Ball No. 1 and walks it home (in the page: its speed, the carry's 0.7)
  const walk = (x, z, v) => b.ev(`new Promise(res => { const me = rr.me, t0 = performance.now(); let lt = t0; const iv = setInterval(() => { const n = performance.now(), dt = (n - lt) / 1000; lt = n; const dx = ${x} - me.x, dz = ${z} - me.z, d = Math.hypot(dx, dz);
    if (d < 0.7 || n - t0 > 60000) { clearInterval(iv); res(d); return; } const s = Math.min(d, ${v} * dt); me.x += dx / d * s; me.z += dz / d * s; me.yaw = Math.atan2(-dx, -dz); me.pitch = -0.12; }, 30); })`, 70000);
  const one = await b.ev(`(() => { const o = [...rr.balls.values()].find(x => x.kind === 'one' && (x.no ?? 1) === 1); return o && { id: o.id, x: o.x, z: o.z }; })()`);
  await walk(one.x, one.z + 1.6, 4.2);
  await b.waitFor(`(rr.link.act({ t: 'pickup', ball: ${one.id} }), !!rr.me.one)`, 10, 300);
  await walk(one.x + 4, one.z + 8, 4.2 * 0.7);
  await still('3-carry');
  await walk(SIM.STAND.x, SIM.STAND.z, 4.2 * 0.7);
  log('home; waiting on the bots');
  await b.waitFor(`rr.crew.lastBucket?.phase === 'huddle'`, 90, 300);
  await b.ev(`(() => { rr.me.x = ${SIM.STAND.x}; rr.me.z = ${SIM.STAND.z + 3}; rr.me.yaw = 0; rr.me.pitch = -0.25; return true; })()`);
  await b.waitFor(`(() => { const lb = rr.crew.lastBucket; if (lb && lb.phase !== 'huddle') return true; rr.releaseAct?.(); rr.pressAct(); return false; })()`, 30, 800);
  log('banked');
  await b.waitFor(`document.body.classList.contains('finale-on')`, 40, 100);
  log('cinematic; teenagers at ' + await b.ev(`JSON.stringify((rr.crew.helpers ?? []).map(h => [h.x, h.z]))`));
  await sleep(2500); await still('4-deed');
  await b.waitFor(`!document.body.classList.contains('finale-on')`, 70, 200);
  await b.waitFor(`!!document.getElementById('endcard') && getComputedStyle(document.getElementById('endcard')).visibility !== 'hidden'`, 40, 200);
  await sleep(3000);
  const size = await b.ev('window.__rec.stop()', 30000);
  log('recorded', (size / 1048576).toFixed(1) + ' MB');
  const CH = 2 * 1048576, chunks = [];
  for (let off = 0; off < size; off += CH) {
    chunks.push(Buffer.from(await b.ev(`(async () => { const s = window.__rec.blob.slice(${off}, ${off + CH}); const u = new Uint8Array(await s.arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(t); })()`, 60000), 'base64'));
  }
  mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, Buffer.concat(chunks));
  log('saved', OUT);
  const errs = b.ev0.filter(e => e.kind !== 'console' || !/favicon|net::/.test(e.msg));
  if (errs.length) log('page errors', JSON.stringify(errs.slice(0, 5)));
  if (srv.errs.length) log('server stderr', srv.errs.slice(0, 5).join(' | '));
  clearInterval(botTimer);
  await b.close();
} finally { await kill(); }
process.exit(0);
