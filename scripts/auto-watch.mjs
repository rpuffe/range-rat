// fb4-auto: watch the self-driving carts in headless Edge (design/fb4-auto.md).
//   node scripts/auto-watch.mjs [--preset stadiumPromo] [--secs 120] [--every 5] [--shots design/shots/fb4-auto]
// Starts its own RR_DEV server and a headless Edge (the Xbox UA, CPU x6), drops a crew from the preset (WayMow owned),
// parks the seat out of the way and logs where each cart goes, then saves: a close shot of a cart's roof sensor, a game
// view, and a top-down map of the carts' trails over the balls (drawn in the page itself). Prints JSON lines.
import { writeFileSync } from 'node:fs';
import { startServer, startBrowser, openPage, clearCards, sleep } from './cdpkit.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const preset = opt('--preset', 'stadiumPromo'), secs = +opt('--secs', 120), every = +opt('--every', 5), shots = opt('--shots', null);
const srv = await startServer(), br = await startBrowser();
const shot = async (b, path, q = 60, clip = null) => { const r = await b.page.send('Page.captureScreenshot', { format: 'jpeg', quality: q, ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }); writeFileSync(path, Buffer.from(r.data, 'base64')); };
try {
  const b = await openPage(br.port, srv.base, { preset });
  await b.page.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  for (let i = 0; i < 30; i++) { await b.ev('rr.startShift(), true'); if (await b.waitFor("rr.crew.phase === 'shift'", 2)) break; }
  await clearCards(b);
  await b.ev('(rr.me.x = -55, rr.me.z = 25, __sw.rec = true, true)');   // behind the bays, out of the carts' way
  const trail = [];
  const t0 = Date.now();
  while ((Date.now() - t0) / 1000 < secs) {
    const row = await b.ev(`(() => { const c = rr.crew; return { t: Math.round(c.shiftT ?? 0), balls: [...(rr.balls?.values?.() ?? [])].length,
      carts: (c.carts ?? []).map(k => ({ x: +k.x.toFixed(1), z: +k.z.toFixed(1), auto: c.mods?.stadium?.auto?.[k.i ?? 0] ?? null, load: k.load ?? 0 })),
      sensors: rr.cartViews.map(v => !!v.sensor?.g.visible) }; })()`);
    trail.push(row); console.log(JSON.stringify(row));
    await sleep(every * 1000);
  }
  const frames = await b.ev('(() => { const f = __sw.frames.slice(-600).sort((a, c) => a - c); return f.length ? { p50: +f[Math.floor(f.length / 2)].toFixed(1), p95: +f[Math.floor(f.length * 0.95)].toFixed(1) } : null; })()');
  const errs = [...b.ev0, ...(await b.ev('__sw.errors'))];
  console.log(JSON.stringify({ frames, errors: errs.length, first: errs[0] ?? null }));
  if (shots) {
    // The game view, then a close look at the nearest moving cart's roof (the seat stands beside it).
    await shot(b, `${shots}-view.jpg`);
    await b.ev(`(() => { const c = rr.crew.carts[0]; rr.me.x = c.x + 4; rr.me.z = c.z + 4; rr.me.yaw = Math.atan2(4, 4); return true; })()`);
    await sleep(1500);
    // the roof, cropped round where cart 1's sensor projects on screen
    const at = await b.ev(`(() => { const v = rr.cartViews[0].g.position.clone(); v.y += 2.4; v.project(rr.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z]; })()`);
    const [px, py] = at, cw = 640, ch = 400;
    await shot(b, `${shots}-roof.jpg`, 70, { x: Math.max(0, Math.min(1920 - cw, px - cw / 2)), y: Math.max(0, Math.min(1080 - ch, py - ch / 3)), width: cw, height: ch });
    // Top-down: each cart's trail over the balls lying out now (x right, z up the range).
    const balls = await b.ev('[...rr.balls.values()].filter(o => o.rest !== false).map(o => [+o.x.toFixed(1), +o.z.toFixed(1)])').catch(() => []);
    const W = 640, H = 760, sx = x => W / 2 + x * 4, sz = z => 60 - z * 3.4;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" style="background:#2f5d34;font:14px sans-serif">
      <ellipse cx="${sx(0)}" cy="${sz(-24)}" rx="${32 * 4}" ry="${12 * 3.4}" fill="none" stroke="#c9a46a" stroke-width="18" opacity=".5"/>
      ${balls.map(([x, z]) => `<circle cx="${sx(x)}" cy="${sz(z)}" r="2" fill="#fff"/>`).join('')}
      ${[0, 1].map(i => { const pts = trail.map(r => r.carts[i]).filter(Boolean); const col = ['#ffd23f', '#ff5fa2'][i];
        return `<polyline fill="none" stroke="${col}" stroke-width="3" points="${pts.map(p => `${sx(p.x)},${sz(p.z)}`).join(' ')}"/>` + (pts.length ? `<circle cx="${sx(pts.at(-1).x)}" cy="${sz(pts.at(-1).z)}" r="7" fill="${col}"/>` : ''); }).join('')}
      <text x="10" y="${H - 12}" fill="#fff">${preset}: cart 1 yellow, cart 2 pink, ${secs} s, sampled every ${every} s; white = balls at the end; tan = Ping Track</text></svg>`;
    await b.page.send('Page.navigate', { url: 'data:text/html,' + encodeURIComponent(`<body style="margin:0;background:#222">${svg}</body>`) });
    await sleep(800);
    await shot(b, `${shots}-map.jpg`, 70, { x: 0, y: 0, width: W, height: H });
  }
  await b.close();
} finally { srv.kill(); await br.kill(); }
