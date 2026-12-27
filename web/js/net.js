// The browser's side of a crew: join, stream the range, send inputs.
//
// The seat {code, p, k} lives in sessionStorage: a reload rejoins as the same
// player (same pocket, same colour), while a second tab is a second player.
// The last crew code and name go in localStorage, to prefill the lobby.

const SEAT = 'range-rat.seat';
const LAST = 'range-rat.last';
const SEND_MS = 66;   // ~15 inputs a second
const POST_MAX = 8;   // the actions the server reads from one post (crew.mjs input)

const loadSeat = () => { try { return JSON.parse(sessionStorage.getItem(SEAT)) ?? null; } catch { return null; } };
export const saveSeat = s => { try { sessionStorage.setItem(SEAT, JSON.stringify(s)); } catch {} };
export const seatInTab = loadSeat;
export function lastUsed() { try { return JSON.parse(localStorage.getItem(LAST)) ?? {}; } catch { return {}; } }
export function rememberUsed(code, name) { try { localStorage.setItem(LAST, JSON.stringify({ code, name })); } catch {} }

export function forgetSeat() { try { sessionStorage.removeItem(SEAT); } catch {} }

// Getting back in after a drop. Only the game's own answer ends it: the crew is gone, or somebody has the last seat.
// Anything else (a deploy's 502 / 503, no network) means the server is not up yet: keep trying.
export const seatIsGone = e => (e?.status === 404 && /No crew/.test(e.message)) || e?.status === 409;
export const retryMs = i => Math.min(5000, 1500 * (i + 1));

// The ?c=KQPZ deep link: a 4-letter code from the page's query string, or ''.
export function codeFromUrl(search = globalThis.location?.search ?? '') {
  const c = new URLSearchParams(search).get('c') ?? '';
  return /^[A-Za-z0-9]{4}$/.test(c.trim()) ? c.trim().toUpperCase() : '';
}
// The shareable link for a crew: <origin>/?c=CODE.
export const joinLink = (code, origin = globalThis.location?.origin ?? '') => `${origin}/?c=${code}`;

async function post(path, body) {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(j.error || `HTTP ${res.status}`), { status: res.status });
  return j;
}

export async function createCrew(name) {
  const seat = await post('/api/crew', { name });
  saveSeat(seat);
  return seat;
}

// Round 11, skip ahead (test): a new test crew from a starting point (dev + localhost only; web/js/skip.js).
// The reply also carries `tips`: the first-time tips a crew there would already have seen.
export async function skipCrew(name, preset) {
  const { tips = [], ...seat } = await post('/api/skip', { name, preset });
  saveSeat({ code: seat.code, p: seat.p, k: seat.k });
  return { ...seat, tips };
}

export async function joinCrew(code, name) {
  code = code.trim().toUpperCase();
  const prev = loadSeat();
  const again = prev?.code === code ? { p: prev.p, k: prev.k } : {};
  const seat = await post(`/api/crew/${encodeURIComponent(code)}/join`, { name, ...again });
  saveSeat(seat);
  return seat;
}

// Opens the stream. onMsg gets every server message; returns a handle to
// queue actions and report the player's position.
export function connect(seat, onMsg, onStatus = () => {}) {
  const base = `/api/crew/${seat.code}`;
  let es, closed = false, pos = null, actions = [], inflight = false, lastSent = 0;
  const open = () => {
    es = new EventSource(`${base}/stream?p=${seat.p}&k=${seat.k}`);
    es.onmessage = e => { try { onMsg(JSON.parse(e.data)); } catch (err) { console.error(err); } };
    es.onopen = () => onStatus('online');
    es.onerror = () => onStatus(es.readyState === EventSource.CLOSED ? 'lost' : 'reconnecting');
  };
  open();

  // Nothing got through: keep the presses for the next try, in order. Only a purchase is kept once: four taps on Buy while the
  // game restarts are one Rat waiting, not four orders. Anything else may be a switch (on, off, on), so it all goes again.
  const isBuy = x => x.t === 'buy' || x.k === 'buy';
  const again = a => { const seen = new Set(); actions = a.concat(actions).filter(x => { if (!isBuy(x)) return true; const k = JSON.stringify(x); return !seen.has(k) && seen.add(k); }); };
  async function flush() {
    if (inflight || closed || (!actions.length && !pos)) return;
    inflight = true;
    const a = actions.splice(0, POST_MAX);
    const body = { p: seat.p, k: seat.k, a, ...(pos ?? {}) };
    pos = null; lastSent = performance.now();
    try {
      const res = await fetch(`${base}/input`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (res.ok) onMsg({ k: 'ack', ...(await res.json()) });
      else if (res.status === 403 || res.status === 404) onStatus('kicked');
      else if (res.status === 502 || res.status === 503) again(a);   // the game never got them (a deploy): try again
    } catch { again(a); }   // offline blip: try those again
    inflight = false;
  }
  const timer = setInterval(flush, SEND_MS);

  return {
    // cart: the cart's pose while this player drives it ({x, z, yaw}), else omit.
    move(x, z, yaw, cart, jy = 0) {
      pos = { x: +x.toFixed(2), z: +z.toFixed(2), yaw: +yaw.toFixed(3) };
      if (jy > 0.005) pos.jy = +jy.toFixed(2);   // fb2 input: my hop (jump.js); absent means on the ground
      if (cart) pos.cart = { x: +cart.x.toFixed(2), z: +cart.z.toFixed(2), yaw: +cart.yaw.toFixed(3) };
    },
    act(a) { actions.push(a); if (performance.now() - lastSent > 30) flush(); },
    close() { closed = true; clearInterval(timer); es.close(); },
  };
}
