// The car park, the Mower Shed and the Upper Deck's stairs: headless pictures and the exact cost of each view.
//   node scripts/scenery-check.mjs --shots <dir>       the pictures, High
//   --presets muni3,club4,stadium1   --graphics high|low|auto   --ua xbox|desktop   --only shed,lot
//   --dusk <file.jpg>   play a short shift and picture the real walk to the cars at the bell
// Each view is one still render of the live scene from a fixed eye, so its draw calls and triangles repeat from run to
// run, give or take the golfers and balls (?noliving; first-person gear is left out). Prints one JSON report, a view a
// row: [draw calls, triangles, and the same two for scenery.js's group alone, which are exact].
// Run it through a path with no dot-folder in it (the dev server refuses those): see APP.md, "Range Rat²".
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, startBrowser, openPage, presetSave, sleep, clearCards } from './cdpkit.mjs';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const SHOTS = opt('--shots'), ONLY = opt('--only')?.split(','), TIER = opt('--graphics', 'high'), XBOX = opt('--ua', 'desktop') === 'xbox', DUSK = opt('--dusk');
const EYE = 1.65;
// name: [eye x, y, z, look-at x, y, z]. The first ones stand where a Rat can; "walk" is on the route to the cars.
const VIEWS = {
  'lot-gate': [-6, EYE, 8.8, -9, 0.9, 30], 'lot-yard': [12, EYE, 8.8, -4, 0.8, 26], 'lot-west': [-17, EYE, 8.8, -20, 0.8, 26],
  'lot-walk': [-3.4, EYE, 30, -20, 0.6, 30], 'lot-walk-east': [-10, EYE, 32, 4, 0.6, 23], 'lot-back': [-10, EYE, 30.5, -11, 0.8, 39],
  'lot-dusk': [0, 105, 62, 0, 0, -55],
  'shed-front': [-47, EYE, 2, -57, 1.7, 4], 'shed-fence': [-50, EYE, 8.8, -57, 1.7, 5], 'shed-field': [-50, EYE, -5, -58, 1.7, 3], 'shed-door': [-53.5, EYE, 4, -62, 1.4, 4],
  'stairs-path': [-26.5, EYE, 8.8, -21.5, 1.5, 4], 'stairs-side': [-22, EYE, 8.9, -22, 1.4, 4], 'stairs-field': [-27, EYE, -2, -21.5, 1.3, 4],
  'yard': [20, EYE, 8, 34, 1.6, 4], 'fairway': [0, EYE, 4, 0, 1.6, -60], 'fromfield': [0, EYE, -45, 0, 1.6, 8],
};
const RENDER = ([ex, ey, ez, tx, ty, tz]) => `(() => {
  const r = rr.renderer, cam = rr.camera.clone(false), hid = [];
  rr.scene.add(cam); cam.position.set(${ex}, ${ey}, ${ez}); cam.up.set(0, 1, 0); cam.lookAt(${tx}, ${ty}, ${tz}); cam.updateMatrixWorld(true);
  rr.camera.traverse(o => { if (o !== rr.camera && o.visible) { o.visible = false; hid.push(o); } });
  const auto = r.info.autoReset; r.info.autoReset = true; r.render(rr.scene, cam); r.info.autoReset = auto;
  const jpg = r.domElement.toDataURL('image/jpeg', 0.86), out = { calls: r.info.render.calls, tris: r.info.render.triangles, jpg };
  // Again with only scenery.js's group and the lights: no golfers, so this one is exact.
  const off = rr.scene.children.filter(o => o.visible && !o.isLight && o.name !== 'scenery'); for (const o of off) o.visible = false;
  r.info.autoReset = true; r.render(rr.scene, cam); r.info.autoReset = auto; out.own = [r.info.render.calls, r.info.render.triangles]; for (const o of off) o.visible = true;
  rr.scene.remove(cam); for (const o of hid) o.visible = true;
  return out; })()`;

const srv = await startServer({ env: DUSK ? { SHIFT_SECS: '40' } : {} }), br = await startBrowser();
const out = {}; let bad = 0;
try {
  for (const preset of opt('--presets', 'muni3,club4,stadium1').split(',')) {
    const save = presetSave(preset); save.garyDay = (save.day ?? 1) + 3;
    const b = await openPage(br.port, srv.base, { save, tier: TIER, xbox: XBOX, query: '&noliving' });
    await b.page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    for (let i = 0; i < 30; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) break; }
    if (DUSK) {
      await b.waitFor("rr.crew.phase !== 'shift'", 200, 100); await sleep(5200);
      const s = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: 86 }); writeFileSync(DUSK, Buffer.from(s.data, 'base64'));
    } else {
      await clearCards(b); await sleep(1500);
      const got = out[preset] = {};
      for (const [name, v] of Object.entries(VIEWS)) {
        if (ONLY && !ONLY.some(o => name.startsWith(o))) continue;
        // The middle of five: the golfers' poses and the balls in flight move between renders.
        const runs = []; for (let i = 0; i < 5; i++) { runs.push(await b.ev(RENDER(v))); await sleep(120); }
        const med = k => runs.map(r => r[k]).sort((x, y) => x - y)[2];
        got[name] = [med('calls'), med('tris'), ...runs[4].own];
        if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); writeFileSync(join(SHOTS, `${preset}-${name}.jpg`), Buffer.from(runs[4].jpg.split(',')[1], 'base64')); }
      }
    }
    const errs = [...b.ev0, ...await b.ev('__sw.errors')]; if (errs.length) { bad = 1; out[preset + '-errors'] = errs; }
    await b.close();
  }
} catch (e) { console.error(e); bad = 1; }
finally { srv.kill(); await br.kill(); }
console.log(JSON.stringify(out, null, 1).replace(/\[[\d,\s]+\]/g, m => m.replace(/\s+/g, ' ')));
process.exit(bad);
