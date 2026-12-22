// Signs and boards, front and back, on the real game (scripts/cdpkit.mjs): pictures and what each one costs to draw.
//   node scripts/boards-check.mjs --shots <dir> --presets muni3,county1   every sign of signs.js at those venues
//   --only gutters,board,pond   pictures whose name starts with one of these   --graphics auto|high|low   --ua desktop|xbox
// It always prints the draws and triangles of the boards signkit.js dresses, and of the whole frame from three fixed eyes.
// Run it through a path with no dot-folder in it: see APP.md, "Range Rat²".
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, sleep, clearCards } from './cdpkit.mjs';
import { signsAt, SIGN_BY_ID } from '../web/js/signs.js';
import { MAP } from '../web/js/map.js';
import { SPOTS } from '../web/js/upgradevis.js';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const SHOTS = opt('--shots'), ONLY = opt('--only')?.split(','), EYE = 1.6;
const out = { errors: [] };
const srv = await startServer({ env: { SHIFT_SECS: '900' } }), br = await startBrowser();
try {
  for (const preset of opt('--presets', 'muni3').split(',')) {
    const save = presetSave(preset), venue = save.endless ? 6 : save.venue ?? 0;
    save.up = { ...save.up, ...JSON.parse(opt('--up', '{}')) };
    const b = await openPage(br.port, srv.base, { save, tier: opt('--graphics', 'auto'), xbox: opt('--ua', 'desktop') === 'xbox' });
    for (let i = 0; i < 30; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) break; }
    await clearCards(b);
    await b.page.send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
    // Only the world in the picture: no HUD, no tool in hand. The eye is set just before each draw.
    await b.ev(`(() => { const s = document.createElement('style'); s.textContent = 'body > *:not(canvas) { visibility: hidden !important; }'; document.head.append(s);
      for (const c of rr.camera.children) Object.defineProperty(c, 'visible', { get: () => false, set() {} });
      rr.living?.mute(true);
      const R = rr.renderer, draw = R.render.bind(R);
      R.render = (sc, cam) => { const e = window.__eye; if (e && sc === rr.scene && cam === rr.camera) { cam.position.set(e[0], e[1], e[2]); cam.lookAt(e[3], e[4], e[5]); cam.fov = 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); } draw(sc, cam); if (sc === rr.scene) window.__info = { calls: R.info.render.calls, tris: R.info.render.triangles }; }; })(), true`);
    const look = async eye => { await b.ev(`(window.__eye = ${JSON.stringify(eye)}, rr.me.x = ${eye[0]}, rr.me.z = ${eye[2]}, true)`); await sleep(500); };
    const shot = async (name, eye) => {
      if (!SHOTS || (ONLY && !ONLY.some(o => name.startsWith(o)))) return;
      await look(eye); mkdirSync(SHOTS, { recursive: true });
      const s = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 84 });
      writeFileSync(join(SHOTS, `${preset}-${name}.jpg`), Buffer.from(s.data, 'base64'));
    };
    const seen = new Set();
    for (const s of signsAt(venue)) {
      if (Math.abs(s.normal.y) > 0.5 || (s.id.startsWith('yardage') && s.id !== 'yardage.100')) continue;
      const d = s.pos.y > 8 ? 16 : s.pos.y > 4 ? 9 : 5.5, p = s.pos;
      for (const [side, k] of [['front', 1], ['back', -1]]) {
        const x = p.x + s.normal.x * d * k + s.normal.z * 1.2, z = p.z + s.normal.z * d * k - s.normal.x * 1.2, key = [x, z].map(Math.round).join();
        if (seen.has(key)) continue; seen.add(key);
        await shot(`${s.id}-${side}`, [x, EYE, z, p.x, p.y, p.z]);
      }
    }
    // Where players really meet the three boards: walking up to each, from both sides.
    const v = Math.min(5, venue), B = SIGN_BY_ID['board.back'].pos, P = SIGN_BY_ID.pond.pos, G = SPOTS.GUTTER_SIGN, K = SIGN_BY_ID.county.pos, F = SIGN_BY_ID.forsale.pos;
    const views = { 'board@bank': [B.x - 5, EYE, B.z - 9, B.x, 4, B.z], 'board@field': [B.x - 9, EYE, B.z - 19, B.x, 3.6, B.z], 'board@yard': [B.x + 6.5, EYE, B.z + 5, B.x, 3.9, B.z], 'board@posts': [B.x - 1, EYE, B.z - 5, B.x, 2.4, B.z] };
    if (v === 0) Object.assign(views, { 'pond@front': [P.x + 2.5, EYE, P.z + 7, P.x, 1.6, P.z], 'pond@side': [P.x + 5, EYE, P.z + 3.5, P.x, 1.6, P.z], 'pond@back': [P.x - 2, EYE, P.z - 6, P.x, 1.6, P.z] });
    if (v >= MAP.BOWLS_FROM) Object.assign(views, { 'gutters@front': [G.x - 1.5, EYE, G.z + 6, G.x, 1.4, G.z], 'gutters@back': [G.x - 1.5, EYE, G.z - 4.5, G.x, 1.4, G.z], 'gutters@far': [G.x + 1, EYE, G.z + 18, G.x, 1.4, G.z] });
    if (v >= 4) Object.assign(views, { 'county@front': [K.x + 5, EYE, K.z + 1.5, K.x, 1.8, K.z], 'county@back': [K.x - 5, EYE, K.z + 1.5, K.x, 1.8, K.z] });
    if (venue === 6) Object.assign(views, { 'forsale@front': [F.x - 1.2, EYE, F.z - 3, F.x, 1.2, F.z], 'forsale@back': [F.x - 1.2, EYE, F.z + 3, F.x, 1.2, F.z] });
    for (const [name, eye] of Object.entries(views)) await shot(name, eye);
    // The dressed boards' own cost, and the whole frame from three eyes (the living world muted; the crowd still moves).
    const cost = await b.ev(`(() => { const o = {}; const n = (name, root, pick = () => true) => { if (!root) return; let calls = 0, tris = 0; root.traverse(m => { if (!m.isMesh || m.isInstancedMesh || !pick(m)) return; for (let p = m; p; p = p.parent) if (!p.visible) return; calls++; const g = m.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; }); o[name] = { calls, tris }; };
      const sc = rr.scene; const f = {}; sc.traverse(m => { if (m.userData.sign) f[m.userData.sign] = m; });
      const own = id => f[id] && n(id, f[id].parent, m => m.parent === f[id].parent);
      own('board.front'); own('county'); own('forsale'); n('gutters', sc.getObjectByName('upgrades.gutters:1')); n('pond', sc.getObjectByName('pond-sign')); return o; })()`);
    const frame = {};
    for (const [name, eye] of [['field', [0, EYE, -52, 6, 2, 4]], ['tee', [0, EYE, 3, 0, 2, -60]], ['return', [20, EYE, -8, 27, 3, 6]]]) {
      await look(eye); const runs = [];
      for (let i = 0; i < 9; i++) { runs.push(await b.ev('window.__info')); await sleep(120); }
      runs.sort((p, q) => p.calls - q.calls); frame[name] = { calls: runs[4].calls, lowest: runs[0].calls, tris: Math.round(runs[4].tris) };
    }
    out[preset] = { cost, frame };
    out.errors.push(...b.ev0, ...(await b.ev('window.__sw.errors')));
    await b.close();
  }
} catch (e) { out.failed = String(e?.stack ?? e); } finally { await br.kill(); srv.kill(); }
console.log(JSON.stringify(out));
process.exit(out.errors.length || out.failed ? 1 : 0);
