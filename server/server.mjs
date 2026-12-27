// Range Rat server: serves the client, runs every crew's range, and streams
// it to the browsers.
//
//   POST /api/crew                    {name}           -> {code, p, k}   new crew
//   POST /api/crew/:code/join         {name, p?, k?}   -> {code, p, k}   join or rejoin
//   GET  /api/crew/:code/stream?p=&k=                  -> SSE: welcome, then ticks
//   POST /api/crew/:code/input        {p, k, x, z, yaw, a: [actions]} -> {denied}
//
// Crews live in memory and are saved (day, cash, totals) at the end of each
// shift, every minute while dirty, and when the last player has been gone
// for a while. Deploys are stop-then-start (the manifest has storage), so a
// deploy ends live crews; they reload from their save on the next join.

import http from 'node:http';
import { readFile, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Crew, newCode, validCode } from './crew.mjs';
import { ticksDue } from './clock.mjs';
import { newStore } from './store.mjs';
import { SIM } from '../web/js/sim.js';
import { migrateV4 } from '../web/js/goals.js';   // council round 10 #1: DEV_STAMPS 3+ hands a fresh crew a done card
import { PRESETS, skipHostOk } from '../web/js/skip.js';                // round 11: skip ahead (test), dev + localhost only
import { loadPreset, presetSave, testJoin, tipsFor } from './skip.mjs';
import { parseCredits, creditsLine } from '../web/js/credits.js';   // fb4-polish: the join screen's credits

const PORT = Number(process.env.PORT || 8080);
const gzipAsync = promisify(gzip);
const WEB = fileURLToPath(new URL('../web/', import.meta.url));
// fb4-polish: the join screen's credits line (authors and licences only), read once from CREDITS.md, its single source.
const CREDITS_LINE = await readFile(join(WEB, 'assets/models/CREDITS.md'), 'utf8').then(md => creditsLine(parseCredits(md)), () => '');
const TICK_MS = 50;              // 20 Hz simulation
const SEND_EVERY = 2;            // 10 Hz to the browsers
const SAVE_MS = 60_000;
const UNLOAD_MS = 10 * 60_000;   // a crew with nobody online for this long is saved and dropped
const MAX_CREWS = 200;
const BODY_MAX = 4096;
const STUCK_BYTES = 1 << 20;     // a stream this far behind has stopped reading (a snapshot is under 20 KB)
const SHIFT_SECS = Number(process.env.SHIFT_SECS) || null;  // shorter for local testing; unset = the day lengths
const DEV_START_CASH = Number(process.env.DEV_START_CASH) || 0;       // local shop testing only; never in the manifest
const DEV_START_DAY = Number(process.env.DEV_START_DAY) || 0;         // local testing only: new crews start on this day
const DEV_VENUE = Number(process.env.DEV_VENUE) || 0;                 // local testing only: start at this venue
const DEV_OUTSTANDING = Number(process.env.DEV_OUTSTANDING) || 0;     // local testing only: Balls Outstanding
const DEV_STAMPS = Number(process.env.DEV_STAMPS) || 0;               // local testing only: good days (3+: the goal card done but the fee)

const store = newStore(process.env.STORAGE_BUCKET);
const crews = new Map();         // code -> { crew, subs: Set<{p, res}>, savedAt, saving }
console.log(`storage: ${store.kind}`);

// ---------------------------------------------------------------- crews

async function saveCrew(c) {
  if (c.saving) return c.saving;
  c.crew.dirty = false;
  c.saving = (async () => {
    await null;   // c.saving is set before anything below can finish
    try { await store.save(c.crew.code, c.crew.toSave()); c.savedAt = Date.now(); }
    catch (e) { c.crew.dirty = true; console.log(`save ${c.crew.code} failed: ${e.message}`); }
    finally { c.saving = null; }
  })();
  return c.saving;
}

async function loadCrew(code) {
  if (crews.has(code)) return crews.get(code);
  const save = await store.load(code);
  if (!save || crews.size >= MAX_CREWS) return crews.get(code) ?? null;
  if (!crews.has(code)) crews.set(code, { crew: new Crew(code, save, { shiftSecs: SHIFT_SECS, catchUp: true }), subs: new Set(), savedAt: Date.now() });   // fb4 answers: a stored real save catches up on a missed arrival briefing
  return crews.get(code);
}

let tickN = 0, owedMs = 0, lastAt = Date.now();
setInterval(() => {
  const now = Date.now(), sentN = Math.floor(tickN / SEND_EVERY);
  const due = ticksDue(owedMs, now - lastAt, TICK_MS); owedMs = due.owedMs; lastAt = now;   // game time tracks wall time (clock.mjs)
  for (let i = 0; i < due.n; i++) {
    tickN++;
    for (const [code, c] of crews) {
      const before = c.crew.phase;
      c.crew.tick(TICK_MS / 1000);
      if (before === 'shift' && c.crew.phase === 'report') {
        console.log(`shift complete: crew=${code} day=${c.crew.day} picked=${c.crew.report.picked} players=${c.crew.players.size}`);
        saveCrew(c);
      }
    }
  }
  for (const [code, c] of crews) {
    if (c.crew.dirty && now - c.savedAt > SAVE_MS) saveCrew(c);
    if (Math.floor(tickN / SEND_EVERY) !== sentN) {
      const line = `data: ${JSON.stringify(c.crew.flush())}\n\n`;
      // A browser that has stopped reading would have this pile up in memory without end: hang up, and it reconnects.
      for (const s of c.subs) if (s.res.writableLength > STUCK_BYTES) s.res.destroy(); else s.res.write(line);
    }
    if (c.subs.size === 0 && now - c.crew.lastActive > UNLOAD_MS && !c.saving) {
      crews.delete(code);
      if (c.crew.dirty) saveCrew(c);
    }
  }
}, TICK_MS).unref?.();

// Keep SSE connections alive through proxies when nothing else is moving.
setInterval(() => { for (const c of crews.values()) for (const s of c.subs) s.res.write(': ping\n\n'); }, 15_000).unref?.();

// ---------------------------------------------------------------- http

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.txt': 'text/plain' };
const SECURITY = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

const send = (res, status, obj) => {
  res.writeHead(status, { ...SECURITY, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
};

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', d => { size += d.length; if (size > BODY_MAX) { reject(new Error('too big')); req.destroy(); } else chunks.push(d); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

// Dev fixtures (perf testing): only when RR_DEV is set in the environment, never in the manifest.
//   POST /api/dev/crew  {name?, fixture: 'stadium-day2'}  or  {name?, save: {...}}  or a bare save body
//   {carts: [{fuel, wear}]} sets the carts' tank and wear when its first shift starts (the shop minigame checks).
//   -> {code, p, k}: a new crew loaded from tools/fixtures/<fixture>.json (or the save), with you on it.
//   GET  /api/dev/fixtures -> {fixtures: [names]}
//   POST /api/dev/lastbucket {code} -> {phase}: the Last Bucket begins now, mid-shift, sky or not (fb4-finale: the video)
//   POST /api/dev/dragon {code, dir?, now?} -> {ok}: the daily dragon growls now and flies over DRAGON.WARN s later, for every
//        Rat on the crew, dropping its eggs (fb4 dragon, fb4 eggs); now: true skips the growl and flies at once
//   POST /api/dev/dizzy {code, name?, left?} -> {down, dizzy}: a golf ball hits that Rat (the first online if no name) through
//        the real knockDown (armour applies); with left, skip the fall and set the seconds of dizziness left (fb4-dizzy)
const FIXTURES = fileURLToPath(new URL('../tools/fixtures/', import.meta.url));
async function devApi(req, res, parts) {
  if (!process.env.RR_DEV) return send(res, 404, { error: 'not found' });
  if (parts[2] === 'fixtures' && req.method === 'GET') {
    const names = (await readdir(FIXTURES).catch(() => [])).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
    return send(res, 200, { fixtures: names });
  }
  if (parts[2] === 'lastbucket' && req.method === 'POST') {
    const c = crews.get(String((await readJson(req)).code ?? ''))?.crew;
    if (!c || c.phase !== 'shift' || c.lastBucket) return send(res, 409, { error: 'no crew on shift without a Last Bucket' });
    c.outstanding = 1;
    c.skyBlocked = () => false; c.beginLastBucket(); delete c.skyBlocked;   // now: not after the sky is cleared
    return send(res, 200, { phase: c.lastBucket?.phase ?? null });
  }
  if (parts[2] === 'dragon' && req.method === 'POST') {
    const body = await readJson(req), c = crews.get(String(body.code ?? ''))?.crew;
    const dir = body.dir === -1 ? -1 : 1;
    if (c?.dragon) c.dragon.done = true;   // fb4 eggs: a forced pass is today's (a flow never sees two)
    if (!c || c.phase !== 'shift' || !(body.now ? c.flyDragon(undefined, dir) : c.warnDragon(dir))) return send(res, 409, { error: 'no crew on shift with a Rat online' });
    return send(res, 200, { ok: true });
  }
  if (parts[2] === 'dizzy' && req.method === 'POST') {
    const body = await readJson(req), c = crews.get(String(body.code ?? ''))?.crew;
    const p = c && [...c.players.values()].find(o => (body.name ? o.name === body.name : o.online > 0));
    if (!p) return send(res, 409, { error: 'no such Rat on that crew' });
    if (Number.isFinite(body.left)) { p.down = 0; p.dizzy = Math.max(0, body.left); } else c.knockDown(p);
    return send(res, 200, { down: p.down, dizzy: p.dizzy ?? 0 });
  }
  if (parts[2] !== 'crew' || req.method !== 'POST') return send(res, 404, { error: 'not found' });
  const body = await readJson(req);
  let save = body.save;
  if (body.fixture !== undefined) {
    if (!/^[a-z0-9-]{1,40}$/.test(String(body.fixture))) return send(res, 400, { error: 'bad fixture name' });
    try { save = JSON.parse(await readFile(join(FIXTURES, `${body.fixture}.json`), 'utf8')); }
    catch { return send(res, 404, { error: 'no such fixture' }); }
  } else if (!save) { const { name: _n, ...rest } = body; save = rest; }
  if (crews.size >= MAX_CREWS) return send(res, 503, { error: 'The range is full right now. Try again soon.' });
  let code;
  for (let i = 0; i < 20 && !code; i++) { const c = newCode(); if (!crews.has(c) && !(await store.load(c))) code = c; }
  if (!code) return send(res, 503, { error: 'Could not find a free crew code.' });
  const c = { crew: new Crew(code, save, { shiftSecs: SHIFT_SECS }), subs: new Set(), savedAt: Date.now() };
  if (body.freeGas === true) c.crew.freeGas = true;
  if (Array.isArray(body.carts)) c.crew.devCarts = body.carts.slice(0, 4).map(k => ({ fuel: Number(k?.fuel), wear: Number(k?.wear) }));   // fb4 games: the shop minigame checks start with a tank and dents   // recs #2: the stress bot's long drives (a tank is a third of a shift now)
  crews.set(code, c);
  const p = c.crew.join(body.name);
  saveCrew(c);
  return send(res, 200, { code, p: p.id, k: p.token });
}

// Round 11, skip ahead (test): a NEW crew from a bot-made preset (server/skip.mjs), only when the request's Host is
// localhost or a dev deployment ("-dev."): prod answers 404 as if the route didn't exist.
//   GET  /api/skip                    -> {presets: [{id, label}]}
//   POST /api/skip  {name, preset}    -> {code, p, k, test: true, tips: [hint ids already seen]}
async function skipApi(req, res, parts) {
  if (!skipHostOk(req.headers.host) || parts.length !== 2) return send(res, 404, { error: 'not found' });
  if (req.method === 'GET') return send(res, 200, { presets: PRESETS.map(({ id, label }) => ({ id, label })) });
  if (req.method !== 'POST') return send(res, 405, { error: 'method not allowed' });
  const body = await readJson(req);
  const preset = await loadPreset(String(body.preset ?? ''));
  if (!preset) return send(res, 404, { error: 'No such starting point.' });
  if (crews.size >= MAX_CREWS) return send(res, 503, { error: 'The range is full right now. Try again soon.' });
  let code;
  for (let i = 0; i < 20 && !code; i++) { const c = newCode(); if (!crews.has(c) && !(await store.load(c))) code = c; }
  if (!code) return send(res, 503, { error: 'Could not find a free crew code.' });
  const save = presetSave(preset, code);
  await store.save(code, save);          // the normal save-load path: stored, then loaded like any rejoin
  const c = await loadCrew(code);
  if (!c) return send(res, 503, { error: 'The range is full right now. Try again soon.' });
  const p = c.crew.join(body.name);
  testJoin(c.crew, p);
  saveCrew(c);
  console.log(`skip: crew=${code} preset=${preset.id ?? body.preset} venue=${c.crew.venue} day=${c.crew.day}`);
  return send(res, 200, { code, p: p.id, k: p.token, test: true, tips: tipsFor(save) });
}

async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);   // ['api', 'crew', CODE?, verb?]
  if (parts[1] === 'dev') return devApi(req, res, parts);
  if (parts[1] === 'skip') return skipApi(req, res, parts);
  if (parts[1] === 'credits' && parts.length === 2 && req.method === 'GET') return send(res, 200, { line: CREDITS_LINE });   // fb4-polish
  if (parts[1] !== 'crew') return send(res, 404, { error: 'not found' });

  if (parts.length === 2 && req.method === 'POST') {          // new crew
    const body = await readJson(req);
    if (crews.size >= MAX_CREWS) return send(res, 503, { error: 'The range is full right now. Try again soon.' });
    let code;
    for (let i = 0; i < 20 && !code; i++) { const c = newCode(); if (!crews.has(c) && !(await store.load(c))) code = c; }
    if (!code) return send(res, 503, { error: 'Could not find a free crew code.' });
    const c = { crew: new Crew(code, DEV_START_DAY || DEV_VENUE || DEV_OUTSTANDING ? { day: DEV_START_DAY || 1, venue: DEV_VENUE, venueDay: DEV_VENUE ? 1 : 0, ...(DEV_OUTSTANDING ? { outstanding: DEV_OUTSTANDING } : {}) } : null, { shiftSecs: SHIFT_SECS }), subs: new Set(), savedAt: Date.now() };
    crews.set(code, c);
    c.crew.cash = DEV_START_CASH;
    if (DEV_STAMPS) { c.crew.reviews = DEV_STAMPS; c.crew.goals = migrateV4({ venue: c.crew.venue, stamps: DEV_STAMPS }); }
    const p = c.crew.join(body.name);
    saveCrew(c);   // so the code can be rejoined even before the first shift ends
    return send(res, 200, { code, p: p.id, k: p.token });
  }

  const code = String(parts[2] ?? '').toUpperCase();
  if (!validCode(code)) return send(res, 404, { error: 'No crew with that code.' });
  const verb = parts[3];

  if (verb === 'join' && req.method === 'POST') {
    const body = await readJson(req);
    const c = await loadCrew(code);
    if (!c) return send(res, 404, { error: 'No crew with that code.' });
    const again = c.crew.auth(body.p, body.k);
    if (again) return send(res, 200, { code, p: again.id, k: again.token });
    const p = c.crew.join(body.name);
    if (!p) return send(res, 409, { error: `That crew is full (${SIM.MAX_PLAYERS} max).` });
    testJoin(c.crew, p);   // round 11: a test crew's newcomer gets the crew's dive level (no-op on a real crew)
    return send(res, 200, { code, p: p.id, k: p.token });
  }

  const c = crews.get(code);
  if (!c) return send(res, 404, { error: 'No crew with that code.' });

  if (verb === 'stream' && req.method === 'GET') {
    const p = c.crew.auth(url.searchParams.get('p'), url.searchParams.get('k'));
    if (!p) return send(res, 403, { error: 'Not on this crew.' });
    res.writeHead(200, { ...SECURITY, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 2000\n\n');
    res.write(`data: ${JSON.stringify(c.crew.welcome(p.id))}\n\n`);
    const sub = { p, res };
    c.subs.add(sub); c.crew.connect(p);
    req.on('close', () => { c.subs.delete(sub); c.crew.disconnect(p); });
    return;
  }

  if (verb === 'input' && req.method === 'POST') {
    const body = await readJson(req);
    const p = c.crew.auth(body.p, body.k);
    if (!p) return send(res, 403, { error: 'Not on this crew.' });
    return send(res, 200, c.crew.input(p, body));
  }

  return send(res, 404, { error: 'not found' });
}

// Each file's tag and, for text, its gzipped bytes: worked out once, again only if the file changes on disk (local work).
const TEXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.md', '.txt', '.webmanifest']);
const packs = new Map();
async function packed(file) {
  const { mtimeMs, size } = await stat(file), key = `${mtimeMs}:${size}`, had = packs.get(file);
  if (had?.key === key) return had.pack;
  const pack = (async () => {
    const body = await readFile(file);
    return { etag: `W/"${createHash('sha1').update(body).digest('base64url')}"`, gz: TEXT.has(extname(file)) ? await gzipAsync(body) : null };
  })();
  packs.set(file, { key, pack });
  pack.catch(() => packs.delete(file));
  return pack;
}
async function staticFile(req, res, url) {
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { res.writeHead(400, SECURITY).end(); return; }
  if (path !== '/' && path.endsWith('/')) { res.writeHead(404, SECURITY).end('not found'); return; }  // no listings
  const file = normalize(join(WEB, path === '/' ? 'index.html' : path));
  if (!file.startsWith(normalize(WEB)) || file.slice(normalize(WEB).length).split(sep).some(s => s.startsWith('.'))) { res.writeHead(404, SECURITY).end('not found'); return; }
  try {
    const { etag, gz } = await packed(file);
    const head = { ...SECURITY, ETag: etag, Vary: 'Accept-Encoding',
      // The pinned library is immutable per release; everything else revalidates.
      'Cache-Control': path.startsWith('/lib/') ? 'public, max-age=86400' : 'no-cache' };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, head).end(); return; }
    const zip = gz && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    const body = zip ? gz : await readFile(file);
    res.writeHead(200, { ...head, 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Content-Length': body.length, ...(zip ? { 'Content-Encoding': 'gzip' } : {}) });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404, SECURITY).end('not found'); }
}

const server = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { send(res, 400, { error: 'bad request' }); return; }   // 'GET //' is not a URL
  // Healthcheck: static and dependency-free. It must never touch storage.
  if (url.pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok\n'); return; }
  try {
    if (url.pathname.startsWith('/api/')) await api(req, res, url);
    else if (req.method === 'GET' || req.method === 'HEAD') await staticFile(req, res, url);
    else send(res, 405, { error: 'method not allowed' });
  } catch (e) {
    if (!res.headersSent) send(res, 400, { error: 'bad request' });
    else res.end();
    if (!(e instanceof SyntaxError) && e.message !== 'too big') console.log(`error ${req.method} ${url.pathname}: ${e.message}`);
  }
});
server.requestTimeout = 0;          // SSE streams stay open
server.keepAliveTimeout = 65_000;    // longer than the load balancer's 60 s idle timeout
server.headersTimeout = 66_000;
server.listen(PORT, '0.0.0.0', () => console.log(`range-rat listening on 0.0.0.0:${PORT}`));

// Fargate stops tasks with SIGTERM: bank every dirty crew on the way out. An upload under way finishes first.
process.on('SIGTERM', async () => {
  await Promise.allSettled([...crews.values()].map(async c => { await c.saving; if (c.crew.dirty) await saveCrew(c); }));
  process.exit(0);
});
