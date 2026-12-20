// The Rat Shack: the inside of the Rat Cabin (shack/rules.js has the rules and the why). This view owns the door, the
// fade, the prompts and the talking to the server; the room itself (shack/stage.js and what it imports) is fetched with a
// dynamic import the first time a Rat comes near the cabin, and built once.
//
// What it costs when nobody is inside: one distance check every half second, and a loop over the (at most six) Rats to
// keep whoever IS inside out of the range's picture. No mesh, no texture, no listener.
// While you are inside, main.js draws stage() INSTEAD of the range, so only one scene is ever drawn. The shift, the
// clock, your cash and the feed carry on; Back steps you outside at once.
//
// You are really standing in the cabin: your x and z are the cabin's footprint, walked at 1/ROOM.S speed, and the room
// is that footprint drawn ROOM.S times bigger. So the server needs nothing new to know where you are, and a crewmate's
// avatar is simply re-parented into the room and shifted to the scaled spot. The server module decides who is inside.
import * as THREE from 'three';
import * as SET from '../settings.js';
import { SHOP_BY_ID, money } from '../sim.js';
import { DIVE_ROW } from '../dive.js';
import { cabinTier } from '../cabin.js';
import { bossLive } from '../mowe.js';
import { shelfOf } from '../trophyrules.js';
import { animatePerson } from '../people.js';
import { PAD, KEY } from '../bindings.js';
import { ROOM, DOOR, AT, SEATS, SEAT_DROP, CHOICE, CHOICE_NAME, ITEM_BY_ID, shackOpen, eyesOnDoor, nearDoor, toRoom, toWorld, solidsOf, clampRoom, spotsOf, focusOf,
  lookOf, isOn, nextIn, buyBlock, priceOf, optionsOf, optionId, pushOut, inDoorway, atInnerDoor, DOOR_HOLD, headingIn, atDoorstep, nearInnerDoor, latchStep } from '../shack/rules.js';
import { lockerNames, lockerCard, cabinetOf, photosOf, bookKey, CABINET_SLOTS } from '../shack/history.js';
import { PROMPT, LINES, ARCADE, lineAt } from '../shack/words.js';
import { DARTS, dartScore, sway, throwAt, puttPower, puttResult } from '../shack/games.js';

const FADE = 0.26, NEAR = 16, WARM = '#e8c27a', SIT = { mode: 'sit' }, SIT_SINK = 0.06;
const KIT = { gear: SHOP_BY_ID.gear.tiers.map(t => t.name), dive: DIVE_ROW.tiers.map(t => t.name) };

export default {
  id: 'shack',
  venue: 0,
  create(ctx) {
    const me = ctx.me, low = () => !!ctx.perf?.low, calm = () => !!SET.get().reduceMotion;
    const people = new THREE.Group(); people.name = 'shack-people';   // crewmates inside hang here: in the room's scene once it exists, nowhere before
    const held = new Map();                                           // playerId -> the holder their avatar sits in
    let stage = null, loading = null, failed = false, warm = false, shown = true;
    // idle -> in (fade to black, the server lets us in) -> inside -> out (fade to black) -> idle.
    let state = 'idle', fade = 0, veil = null, waitT = 0, nearT = 0, told = false, wasIn = false, healT = 0;
    let snap = null, mine = null, book = null, bookV = 0, sig = '', data = null;
    let solids = [], spots = [], focus = null, focusT = 0, seat = -1, insp = null, armed = null;
    const cursor = { floor: 0, wall: 0 }, n = {};                     // n: how many times each line list has been read
    const game = { balls: 0, total: 0, clearT: 0, streak: 0, arcadeT: 0, bells: 0 };
    const pose = { x: 0, y: 1.65, z: 0, quat: null }, tickSt = { on: 0, aim: null, power: null }, aim = { x: 0, y: 0 }, rp = { x: 0, z: 0, yaw: 0 };
    const act = a => ctx.act({ t: 'shack', ...a });
    const say = (key, k = (n[key] = (n[key] ?? -1) + 1)) => ctx.feed?.(lineAt(key, k), WARM);
    const inside = () => state === 'inside';
    const amIn = () => !!mine?.in && Object.hasOwn(mine.in, me.id);
    const facts = () => ({ tier: cabinTier(snap?.up), venue: snap?.venue ?? 0, endless: !!snap?.endless, cash: snap?.cash ?? 0, crewSize: Math.max(1, (snap?.players ?? []).filter(p => p.online && !p.helper).length) });

    function load() {
      if (loading || failed) return loading;
      const idle = fn => (globalThis.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 60));
      act({ k: 'book' });
      loading = import('../shack/stage.js').then(m => new Promise((res, rej) => idle(() => {
        try { stage = m.createStage({ low: low(), fov: ctx.camera.fov }); stage.scene.add(people); res(stage); } catch (e) { rej(e); }
      }))).catch(e => { failed = true; loading = null; console.warn('[shack]', e); return null; });
      return loading;
    }
    // What the room is built from. Rebuilt only when `sig` (the cheap fingerprint) moves.
    function refresh(force = false) {
      if (!stage || !snap) return;
      const players = (snap.players ?? []).filter(p => !p.helper), f = facts();
      const late = snap.shiftSecs > 0 && (snap.shiftT ?? 0) / snap.shiftSecs > 0.72;
      const k = `${mine?.o ?? 0}|${mine?.f ?? ''}|${mine?.w ?? ''}|${f.tier}|${bookV}|${players.map(p => `${p.id}${p.gear}${p.dive}${p.color}`).join()}|${+late}|${snap.up?.hardhat ?? 0}${snap.up?.mattress ?? 0}${snap.up?.suit ?? 0}|${f.crewSize}|${f.venue}${+f.endless}|${+low()}`;
      if (k === sig && !force) return;
      sig = k;
      const look = lookOf(snap, mine, low());
      const cards = lockerNames(players, book?.rats, AT.LOCKERS.n).map(name => {
        const p = players.find(q => q.name === name) ?? null, c = lockerCard(name, book?.rats?.[name], p, snap.up, KIT);
        c.hat = !!p && !!snap.up?.hardhat;
        return c;
      });
      while (cards.length < AT.LOCKERS.n) cards.push(null);
      data = { look, s: snap, up: snap.up, book, bookKey: bookKey(book), players, facts: f, cards, cabinet: cabinetOf(book).slice(0, CABINET_SLOTS), photos: photosOf(book), badges: shelfOf(snap.trophies, snap.day ?? 0) };
      stage.sync(data);
      solids = solidsOf(look.own); spots = spotsOf(look.own);
    }
    function setFade(v) {
      fade = v;
      if (!veil && v > 0) {
        veil = document.createElement('div'); veil.id = 'shack-veil';
        veil.style.cssText = 'position:fixed;inset:0;background:#120c08;opacity:0;pointer-events:none';
        const cv = ctx.renderer?.domElement; if (cv?.parentNode) cv.insertAdjacentElement('afterend', veil); else document.body.prepend(veil);
      }
      if (veil) { veil.style.opacity = String(Math.max(0, Math.min(1, v))); veil.style.display = v > 0.001 ? '' : 'none'; }
    }
    const open = () => shackOpen(snap?.up) && snap?.phase === 'shift' && !bossLive(snap?.mower);
    const mayEnter = () => shown && state === 'idle' && open() && ctx.playing() && !ctx.driving() && !(me.down > 0) && !me.diving && !me.one;
    const canEnter = () => mayEnter() && eyesOnDoor(me);
    let doorT = 0, doorPush = false;   // the inner door: how long I have walked into it
    // Each side of the door is latched shut to me after it lets me through or refuses me (rules.js latchStep). last*:
    // where I stood after the last step, to tell a step at the door from a slide along the wall; NaN: not known
    // (just out of a cart, just put somewhere), which never counts as walking in.
    const outL = { on: false, t: 0 }, inL = { on: false, t: 0 };
    let lastX = NaN, lastZ = NaN, towardOut = 0, lastRX = NaN, towardIn = 0;
    const latchOut = () => { outL.on = true; outL.t = 0; lastX = NaN; };
    function enter() { state = 'in'; waitT = 0; load(); act({ k: 'in' }); ctx.SFX?.clonk?.(); }
    function leave() { if (state === 'inside') { state = 'out'; wasIn = true; act({ k: 'out' }); ctx.SFX?.clonk?.(); } else if (state === 'in') { state = 'out'; wasIn = false; } }
    function arrive() {
      refresh(true);
      me.x = DOOR.IN.x; me.z = DOOR.IN.z; me.yaw = DOOR.IN.yaw; me.pitch = 0;
      stage.enter(ctx.camera.aspect, calm());
      if (!warm) { warm = true; try { ctx.renderer?.compile?.(stage.scene, stage.camera); } catch { /* compiled on first draw instead */ } }   // behind the black
      state = 'inside'; seat = -1; insp = null; armed = null; focus = null; focusT = 0; inL.on = true; inL.t = 0; lastRX = NaN; doorT = 0;
      act({ k: 'book' });
      if (!told) { told = true; say('first', 0); }
    }
    // Back in the range, on the porch (where the server puts a Rat it lets out or throws out).
    function depart() {
      if (stage) { stage.inspect(null); stage.exit(); }
      state = 'idle'; seat = -1; insp = null; armed = null; focus = null;
      me.x = DOOR.OUT.x; me.z = DOOR.OUT.z; me.yaw = DOOR.OUT.yaw; me.pitch = 0; doorT = 0; latchOut();
    }

    // Crewmates inside: out of the range's scene, into the room at the scaled spot (a holder carries the shift, so
    // main.js goes on moving the avatar in range coordinates and never knows).
    function release(id) {
      const h = held.get(id), o = ctx.mate(id);
      if (o && o.g.parent === h) ctx.scene.add(o.g);
      if (o?.gear) o.gear.visible = true;
      people.remove(h); held.delete(id);
    }
    function syncMates() {
      const ins = mine?.in;
      for (const id of held.keys()) if (!ins || !Object.hasOwn(ins, id) || !ctx.mate(id)) release(id);
      if (!ins) return;
      for (const id in ins) {
        if (id === me.id) continue;
        const o = ctx.mate(id); if (!o) continue;
        let h = held.get(id);
        if (!h) { h = new THREE.Group(); people.add(h); held.set(id, h); }
        if (o.g.parent !== h) h.add(o.g);
        const gx = o.g.position.x, gz = o.g.position.z, s = ins[id] >= 0 ? SEATS[ins[id]] : null, r = s ?? toRoom(gx, gz);
        h.position.set(r.x - gx, s ? -SIT_SINK : 0, r.z - gz);
        if (o.gear) o.gear.visible = !s;   // a push picker does not fit under the table
      }
    }

    // ---------------------------------------------------------------- what the buttons do inside
    // The next thing the Use button buys at this spot: { id, text, ok } or null.
    function offer(sp) {
      if (!sp?.slot || !data) return null;
      const own = data.look.own, f = facts();
      if (Object.hasOwn(CHOICE, sp.slot)) {
        const opts = optionsOf(sp.slot), key = opts[cursor[sp.slot] % opts.length], id = optionId(sp.slot, key), has = key === CHOICE[sp.slot] || own.has(id);
        const name = ITEM_BY_ID[id]?.name ?? CHOICE_NAME[key];
        if (has) return data.look.pick[sp.slot] === key ? { text: `${name}: in` } : { pick: [sp.slot, key], ok: true, text: `use ${name}` };
        return offerFor(ITEM_BY_ID[id], own, f);
      }
      const it = nextIn(own, sp.slot);
      return it ? offerFor(it, own, f) : null;
    }
    function offerFor(it, own, f) {
      const why = buyBlock(own, it.id, f), price = money(priceOf(it, f.crewSize));
      if (why === 'cabin') return { text: `${it.name}: Rat Cabin tier ${it.cabin} first` };
      if (why === 'venue') return { text: `${it.name}: a bigger range first` };
      if (why === 'cash') return { text: `${it.name} ${price} (short)` };
      return why ? null : { id: it.id, ok: true, text: `buy ${it.name} ${price}`, pay: price };
    }
    function inspect(kind, i, count, mark = false) {
      insp = { kind, i, n: count };
      stage.inspect(stage.poseFor(kind, i), mark ? i : -1);
    }
    function stopInspect() { insp = null; stage.inspect(null); }
    function sit(k) {
      if (mine?.in) for (const id in mine.in) if (mine.in[id] === k && id !== me.id) return;   // taken
      seat = k; healT = 0; act({ k: 'sit', n: k }); say('sit');
      const w = toWorld(SEATS[k].x, SEATS[k].z); me.x = w.x; me.z = w.z;
    }
    function stand() { seat = -1; healT = 0; act({ k: 'sit', n: -1 }); }
    function throwBall() {
      if (game.balls >= DARTS.BALLS || !tickSt.aim) return;
      const D = stage.at.darts, r = Math.hypot(aim.x - D.x, aim.y - D.y) / D.r, pts = dartScore(r);
      stage.dart(game.balls, pose, aim.x, aim.y, r <= 1);
      game.balls++; game.total += pts;
      ctx.SFX?.plunk?.();
      if (pts === 50) { say('dartsBull', 0); ctx.SFX?.bell?.(1047); }
      if (game.balls >= DARTS.BALLS) {
        ctx.feed?.(`Darts: ${game.total}.`, WARM);
        act({ k: 'score', g: 'darts', n: game.total }); act({ k: 'pulse', id: 'dart', n: game.total });
        game.clearT = 2.2;
      }
    }
    function puttBall() {
      if (stage.putting || tickSt.power == null) return;
      const G = stage.at.green, r = puttResult(tickSt.power, G.x0, G.cup, G.x1);
      stage.putt(r); ctx.SFX?.plunk?.();
      if (r.sunk) { game.streak++; say('puttIn', 0); ctx.SFX?.bell?.(880); act({ k: 'score', g: 'putt', n: game.streak }); act({ k: 'pulse', id: 'putt', n: game.streak }); }
      else { if (game.streak > 1) ctx.feed?.(`Missed. The streak ends at ${game.streak}.`, WARM); game.streak = 0; }
    }
    function pulse(id, local) {
      if (id === 'bell') { stage?.ringBell(); ctx.SFX?.bell?.(1568); }
      else if (id === 'vend') ctx.SFX?.thud?.();
      else if (id === 'flush') (data?.look.own.has('toilet1') ? ctx.SFX?.organ : ctx.SFX?.scoop)?.();
      else if (id === 'arcade') ctx.SFX?.tubeClick?.();
      if (local) act({ k: 'pulse', id });
    }
    function interactAt(sp) {
      const k = sp.kind, on = mine?.on ?? 0;
      if (k === 'door') leave();
      else if (k === 'fridge') { if (!isOn(on, 'fridge')) say(data.look.own.has('fridge1') ? 'fridgeFancy' : 'fridgeOpen'); act({ k: 'tog', id: 'fridge' }); ctx.SFX?.clonk?.(); }
      else if (k === 'tv') { if (isOn(on, 'tv')) say('tvOff', 0); act({ k: 'tog', id: 'tv' }); ctx.SFX?.tubeClick?.(); }
      else if (k === 'bell') { pulse('bell', true); if (++game.bells % 13 === 0) { say('bellMany', 0); ctx.SFX?.squeak?.(); } else if (game.bells % 3 === 1) say('bell'); }
      else if (k === 'vend') { pulse('vend', true); say('vend'); }
      else if (k === 'toilet') { pulse('flush', true); say(data.look.own.has('toilet1') ? 'flushGold' : 'flush'); }
      else if (k === 'seat') sit(sp.n);
      else if (k === 'board') inspect('board', 0, 7);
      else if (k === 'sign') inspect('sign', 0, 1);
      else if (k === 'locker') { if (data.cards[sp.n]) inspect('locker', sp.n, 1); }
      else if (k === 'cabinet') { if (data.cabinet.length) inspect('cabinet', 0, data.cabinet.length, true); else ctx.feed?.('An empty cabinet. Give it a shift or two.', WARM); }
      else if (k === 'photos') inspect('photos', 0, 6);
      else if (k === 'swatch') { cursor[sp.slot] = (cursor[sp.slot] + 1) % optionsOf(sp.slot).length; armed = null; ctx.SFX?.tubeClick?.(); }
      else if (k === 'darts') throwBall();
      else if (k === 'putt') puttBall();
      else if (k === 'arcade') { if (game.arcadeT <= 0) { game.arcadeT = 3.5; pulse('arcade', true); } }
      else if (k === 'plant') say(data.look.own.has('plants1') ? 'plant' : 'plantDead');
      else if (k === 'tank') say('tank');
      else if (k === 'gold') say('gold');
      else if (k === 'site') say('site', 0);
    }
    function promptAt(sp, btn, ibtn) {
      const k = sp.kind, on = mine?.on ?? 0, P = PROMPT;
      const verb = k === 'fridge' ? `${isOn(on, 'fridge') ? 'close' : 'open'} the fridge` : k === 'tv' ? `TV ${isOn(on, 'tv') ? 'off' : 'on'}`
        : k === 'darts' ? (game.balls >= DARTS.BALLS ? '' : `${P.darts} (${DARTS.BALLS - game.balls} left)`) : k === 'locker' && !data.cards[sp.n] ? '' : P[k] ?? '';
      const o = offer(sp), mineNow = armed && o?.id === armed.id;
      const buy = !o ? '' : o.pick ? `${btn}: ${o.text}` : o.ok ? (mineNow ? `${btn} again: pay ${o.pay}` : `${btn}: ${o.text}`) : o.text;
      return [verb && `${ibtn}: ${verb}`, buy].filter(Boolean).join('  ·  ');
    }

    const api = {
      show(on) { shown = on; if (!on && state !== 'idle') { depart(); setFade(0); } },
      onSnapshot(s, m) {
        snap = s; mine = m ?? null;
        if (state === 'inside') { if (!amIn()) { depart(); setFade(0); } else refresh(); }
      },
      onEvent(e) {
        if (e.t !== 'shack') return;
        if (e.k === 'book' && e.to === me.id) { book = e.book; bookV++; if (inside()) refresh(); }   // outside, the room is built behind the black on the way in: never a hitch in the range
        else if (e.k === 'buy') { const it = ITEM_BY_ID[e.id]; ctx.SFX?.till?.(); if (it) ctx.feed?.(`${e.by === me.id ? 'You' : ctx.nameOf(e.by)} bought ${it.name} for the Shack. ${it.line}`, WARM); if (inside()) act({ k: 'book' }); }
        else if (e.k === 'out' && e.id === me.id && (e.why === 'boss' || e.why === 'down')) say(e.why === 'boss' ? 'boss' : 'thrown', 0);
        else if (!inside()) return;
        else if (e.k === 'pulse' && e.by !== me.id) { pulse(e.id, false); if (e.id === 'dart') ctx.feed?.(`${ctx.nameOf(e.by)} threw ${e.n} at darts.`, WARM); if (e.id === 'putt') ctx.feed?.(`${ctx.nameOf(e.by)} holed ${e.n} in a row.`, WARM); }
        else if (e.k === 'best') { ctx.feed?.(`${e.by === me.id ? 'A new best for you' : `A new best for ${ctx.nameOf(e.by)}`}: ${e.g === 'darts' ? 'darts' : 'putting'} ${e.n}.`, WARM); act({ k: 'book' }); }
      },
      tick(dt, t) {
        syncMates();
        if (state === 'idle') {
          if (fade > 0) setFade(Math.max(0, fade - dt / FADE));
          if (amIn()) { if ((healT += dt) > 1) { healT = 0; act({ k: 'out' }); } } else healT = 0;   // the server thinks I am still in (a lost message): tell it again
          latchStep(outL, towardOut, !atDoorstep(me), dt); towardOut = 0;
          if ((nearT -= dt) <= 0) { nearT = 0.5; if (shackOpen(snap?.up) && nearDoor(me, NEAR)) load(); }   // fetch and build it before they reach the door
          return;
        }
        const k = dt / (calm() ? FADE * 0.6 : FADE);
        if (state === 'in') {
          setFade(Math.min(1, fade + k));
          // The server said no, or the room failed to load: the black lifts. A room still downloading (a first visit on
          // a slow line) gets longer, as long as the server has let us in.
          if (failed || (waitT += dt) > (amIn() && !stage ? 15 : 2.5)) { state = 'idle'; latchOut(); return; }   // and no walking straight back into a door that just said no
          if (fade >= 1 && stage && amIn()) arrive();
          return;
        }
        if (state === 'out') { setFade(Math.min(1, fade + k)); if (fade >= 1) depart(); return; }
        // inside
        if (fade > 0) setFade(Math.max(0, fade - k));
        const r = toRoom(me.x, me.z), cam = ctx.camera, sitting = seat >= 0;
        pose.x = sitting ? SEATS[seat].x : r.x; pose.z = sitting ? SEATS[seat].z : r.z; pose.y = Math.max(0.5, Math.min(ROOM.H - 0.3, cam.position.y - (sitting ? SEAT_DROP : 0))); pose.quat = cam.quaternion;
        if ((focusT -= dt) <= 0) {
          focusT = 0.1; rp.x = pose.x; rp.z = pose.z; rp.yaw = me.yaw;
          const f = insp || sitting ? null : focusOf(rp, spots);
          if (f?.id !== focus?.id) armed = null;
          focus = f;
        }
        if (armed && (armed.t -= dt) <= 0) armed = null;
        // Walking into the door steps you out (held a moment, so brushing past it does not).
        const shut = latchStep(inL, towardIn, !nearInnerDoor(r), dt); towardIn = 0;
        doorT = doorPush && !shut && !insp && !sitting ? doorT + dt : 0; doorPush = false;
        if (doorT > DOOR_HOLD) { doorT = 0; leave(); return; }
        // The server's idea of my chair has drifted from mine (a sit lost to the rate limit): say it again.
        if ((mine?.in?.[me.id] ?? -1) !== seat) { if ((healT += dt) > 0.4) { healT = 0; act({ k: 'sit', n: seat }); } } else healT = 0;
        // The darts ring follows your eye (plus your hand's sway); the putting needle swings.
        tickSt.on = mine?.on ?? 0; tickSt.aim = null; tickSt.power = null;
        if (focus?.kind === 'darts' && game.balls < DARTS.BALLS) {
          const hit = throwAt(pose, me.yaw, me.pitch, stage.at.darts.z);
          if (hit) { const sw = sway(t, calm()); aim.x = Math.max(-ROOM.W / 2 + 0.1, Math.min(ROOM.W / 2 - 0.1, hit.x + sw.x)); aim.y = Math.max(0.2, Math.min(ROOM.H - 0.2, hit.y + sw.y)); tickSt.aim = aim; }
        }
        if (focus?.kind === 'putt' && !stage.putting) tickSt.power = puttPower(t, calm());
        if (game.clearT > 0 && (game.clearT -= dt) <= 0) { stage.clearDarts(); game.balls = 0; game.total = 0; }
        if (game.arcadeT > 0 && (game.arcadeT -= dt) <= 0) { ctx.SFX?.bell?.(523); ctx.feed?.(ARCADE.lines[(n.arcade = (n.arcade ?? -1) + 1) % ARCADE.lines.length], WARM); }
        stage.setAspect(cam.aspect);
        stage.tick(dt, t, pose, tickSt);
      },
      // Inside you walk the cabin's real footprint at 1/S speed, held to the room and out of its furniture.
      speedMul() { return inside() ? 1 / ROOM.S : null; },
      clamp(m) {
        if (!inside()) {
          // Outside: the cabin's walls are solid, and walking into the open doorway steps you in. Returning null
          // leaves the field's own clamp to run after this.
          if (state !== 'idle' || !shackOpen(snap?.up) || ctx.driving() || m.down > 0) { lastX = NaN; return null; }
          const dx = m.x - lastX, dz = m.z - lastZ, into = headingIn(dx, dz);   // NaN (no last step): false
          if (dx > 0) towardOut = dx;
          const openNow = !outL.on && mayEnter() && (!!stage || !failed);
          if (openNow && into && inDoorway(m)) enter(); else pushOut(m, openNow, into);
          lastX = m.x; lastZ = m.z;
          return null;
        }
        if (seat >= 0) return true;
        const want = toRoom(m.x, m.z); doorPush = atInnerDoor(want);
        if (lastRX - want.x > 0) towardIn = lastRX - want.x;
        const r = clampRoom(want, solids), w = toWorld(r.x, r.z);
        lastRX = r.x;
        m.x = w.x; m.z = w.z;
        return true;
      },
      capturing() { return state === 'in' || state === 'out' || (inside() && (seat >= 0 || !!insp)) ? true : null; },
      lockLook() { return inside() && !!insp ? true : null; },
      // From the black on the way in to the black on the way out. Not while the game has the camera elsewhere (a reveal).
      stage() {
        if (state !== 'inside' && !(state === 'out' && wasIn)) return null;
        if (Math.hypot(ctx.camera.position.x - me.x, ctx.camera.position.z - me.z) > 8) return null;
        // A seated crewmate: main.js has just posed them standing (it does not know about chairs). Two long steps
        // of the sit pose finish its blend before this frame is drawn; their clock is put back so they breathe normally.
        if (mine?.in) for (const id in mine.in) if (mine.in[id] >= 0 && id !== me.id) {
          const o = ctx.mate(id); if (!o?.person?.anim) continue;
          const A = o.person.anim, t0 = A.time;
          animatePerson(o.person, 0.1, SIT); animatePerson(o.person, 0.1, SIT); A.time = t0;
          o.body.rotation.y = SEATS[mine.in[id]].yaw;
        }
        return stage;
      },
      prompt(btn, ibtn) {
        if (state === 'idle') return canEnter() && (stage || !failed) ? `${ibtn}: ${PROMPT.enter}` : null;
        if (!inside()) return null;
        const back = ibtn === PAD.X ? PAD.B : KEY.ESC;
        if (insp) return `${insp.n > 1 ? `${btn}: ${PROMPT.next}  ·  ` : ''}${ibtn}: ${PROMPT.back}`;
        if (seat >= 0) return `${ibtn}: ${PROMPT.stand}`;
        return (focus && promptAt(focus, btn, ibtn)) || `${back}: ${PROMPT.leave}`;
      },
      // Use (the hand button): the next close-up, or buy what this spot sells (press twice: the second press pays).
      use() {
        if (!inside()) return null;
        if (insp) { if (insp.n > 1) inspect(insp.kind, (insp.i + 1) % insp.n, insp.n, insp.kind === 'cabinet'); return true; }
        if (seat >= 0 || !focus) return true;
        if (focus.kind === 'darts') { throwBall(); return true; }
        if (focus.kind === 'putt') { puttBall(); return true; }
        const o = offer(focus);
        if (o?.pick) { act({ k: 'pick', slot: o.pick[0], key: o.pick[1] }); ctx.SFX?.clonk?.(); }
        else if (o?.ok) { if (armed?.id === o.id) { act({ k: 'buy', id: o.id }); armed = null; } else armed = { id: o.id, t: 4 }; }
        return true;   // nothing in the range happens through the wall
      },
      interact() {
        if (state === 'idle') { if (canEnter()) { enter(); return true; } return null; }
        if (!inside()) return true;
        if (insp) stopInspect(); else if (seat >= 0) stand(); else if (focus) interactAt(focus);
        return true;
      },
      // Back: out of a close-up, off a chair, or out of the door, in that order.
      unlatch() {
        if (state === 'in') { leave(); return true; }
        if (!inside()) return null;
        if (insp) stopInspect(); else if (seat >= 0) stand(); else leave();
        return true;
      },
      // For scripts (?debug): rr.shack.
      debug: { get state() { return state; }, get stage() { return stage; }, get focus() { return focus; }, get book() { return book; }, get data() { return data; }, get held() { return held.size; }, get people() { return people; },
        enter: () => { if (state === 'idle') enter(); }, leave, load, inspect: (kind, i = 0, c = 1) => inspect(kind, i, c, kind === 'cabinet'), stopInspect, sit, stand, act, spots: () => spots, toWorld, toRoom, lines: LINES },
    };
    if (globalThis.rr) globalThis.rr.shack = api.debug;
    return api;
  },
};
