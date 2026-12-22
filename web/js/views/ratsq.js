// Range Rat² (the hidden one): a mouse hole in the Rat Cabin's slab, and behind it a driving range run by mice.
//
// What this costs when nobody is looking in: the entrance (one merged mesh and one glow quad, built once the cabin has
// walls) and one distance check a frame. The miniature itself (ratsq/stage.js and its modules) is not even downloaded
// until a Rat walks within HOLE.NEAR metres; it is built once, in an idle moment after that, its shaders are compiled
// behind the first fade, and from then on it is only ticked and drawn while you are looking in. While you are, main.js draws stage() INSTEAD of the range, so the range is not drawn.
//
// Nothing here talks to the server: looking in is local to your screen, your Rat just stands there. The shift clock,
// your crew and your cash carry on. Interact looks in; Interact again, or Back, stands up. Use steps closer.
// The mice also fetch balls from the range every so often (ratsq/errand.js): three draw calls while a run is on, none between.
// It is never named on the HUD, the map, the shop or a tip. The only prompt is the one at the hole itself.
import * as SET from '../settings.js';
import { VENUES } from '../sim.js';
import { HOLE, PROMPTS, holeOpen, eyesOnHole, nearHole, lookOf } from '../ratsq/layout.js';
import { buildEntrance } from '../ratsq/entrance.js';
import { errandAt } from '../ratsq/errand.js';
import { buildRunners } from '../ratsq/runners.js';

const EYE = 1.65, FADE = 0.28, ZOOM_WORD = [PROMPTS.closer, PROMPTS.closer, PROMPTS.wider];

export default {
  id: 'ratsq',
  venue: 0,
  create(ctx) {
    const me = ctx.me, input = { panX: 0, panZ: 0, yaw: 0, pitch: 0 };
    let door = null, open = false, shown = true;
    let runners = null, lastRun = -1, runClock = null; const errand = {};
    let stage = null, loading = null, failed = false, warm = false;
    // idle -> in (fade to black) -> inside -> out (fade to black) -> idle. `fade` is the black's opacity.
    let state = 'idle', drawing = false, fade = 0, veil = null, held = { yaw: 0, pitch: 0 }, baseYaw = 0, atX = 0, atZ = 0, phase0 = '', zoom = 0, nearT = 0, visits = 0, told = false;
    const calm = () => !!SET.get().reduceMotion;

    function load() {
      if (loading || failed) return loading;
      // Fetch now; build in an idle moment (a Rat is walking past the cabin: no hitch). The prompt waits for the build.
      const idle = fn => (globalThis.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 60));
      loading = import('../ratsq/stage.js').then(m => new Promise((res, rej) => idle(() => {
        try { stage = m.createStage({ low: !!ctx.perf?.low, sfx: ctx.SFX }); res(stage); } catch (e) { rej(e); }
      }))).catch(e => { failed = true; loading = null; console.warn('[ratsq]', e); return null; });
      return loading;
    }
    // The ball run, on the shift clock so the whole crew sees the same mouse (in the lobby, this screen's own clock).
    function runErrands(t) {
      const c = ctx.crew(), ph = c?.phase;
      const clock = runClock ?? (ph === 'shift' ? c.shiftT : ph === 'lobby' ? t : -1);
      const e = shown && clock >= 0 ? errandAt(clock, c?.day ?? 1, errand) : null;
      if (!e) { if (runners.group.visible) runners.hide(); return; }
      runners.place(e, calm());
      if (e.k !== lastRun) { lastRun = e.k; if (nearHole(me, 45)) ctx.SFX?.squeak?.(); }   // owner feedback: heard from the near bays and fairway, not only at the cabin
    }
    function setFade(v) {
      fade = v;
      if (!veil && v > 0) {
        veil = document.createElement('div'); veil.id = 'ratsq-veil';
        veil.style.cssText = 'position:fixed;inset:0;background:#0a0705;opacity:0;pointer-events:none';
        const cv = ctx.renderer?.domElement; if (cv?.parentNode) cv.insertAdjacentElement('afterend', veil); else document.body.prepend(veil);
      }
      if (veil) { veil.style.opacity = String(Math.max(0, Math.min(1, v))); veil.style.display = v > 0.001 ? '' : 'none'; }
    }
    const can = () => open && shown && state === 'idle' && !!stage && ctx.playing() && !ctx.driving() && !(me.down > 0) && !me.diving && eyesOnHole(me, EYE);
    function enter() { state = 'in'; held.yaw = me.yaw; held.pitch = me.pitch; phase0 = ctx.crew()?.phase ?? ''; load(); ctx.SFX?.squeak?.(); }
    function leave() { if (state === 'inside' || state === 'in') state = 'out'; }
    function arrive() {
      const c = ctx.crew(), cam = ctx.camera;
      stage.enter(lookOf(c, { venueName: VENUES[c?.endless ? VENUES.length - 1 : c?.venue ?? 0]?.name, low: !!ctx.perf?.low, calm: calm() }), cam.aspect);
      if (!warm) { warm = true; try { ctx.renderer?.compile?.(stage.scene, stage.camera); } catch { /* compiled on first draw instead */ } }   // behind the black
      // The look stick and the mouse turn me.yaw / me.pitch (main.js); inside, what they add is the orbit. Pitch is
      // clamped there and you came in looking at the floor, so it is parked level while you are in.
      baseYaw = me.yaw; me.pitch = 0; atX = me.x; atZ = me.z;
      state = 'inside'; drawing = true; zoom = 0; visits++;
    }
    function depart() {
      if (drawing) stage?.exit(); drawing = false; state = 'idle'; me.yaw = held.yaw; me.pitch = held.pitch;
      if (visits === 1 && !told) told = true, ctx.feed?.('The mice have a range. Of course they do.', '#e8c27a');
    }

    const api = {
      show(on) { shown = on; if (door) door.group.visible = on && open; if (!on) runners?.hide(); if (!on && state !== 'idle') { depart(); setFade(0); } },
      onSnapshot(s) {
        const want = holeOpen(s.up);
        if (want && !door) { door = buildEntrance(!!ctx.perf?.low); ctx.scene.add(door.group); runners = buildRunners(!!ctx.perf?.low); ctx.scene.add(runners.group); }
        if (want !== open) { open = want; if (door) door.group.visible = open && shown; if (!open) runners?.hide(); }
      },
      tick(dt, t) {
        if (state === 'idle') {
          if (fade > 0) setFade(Math.max(0, fade - dt / FADE));
          if (!open) return;
          runErrands(t);
          if ((nearT -= dt) <= 0) { nearT = 0.5; if (nearHole(me)) load(); }             // fetch and build it before they find the hole
          if (door && nearHole(me, 9)) door.glow.material.opacity = 0.7 + 0.2 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
          return;
        }
        const k = dt / (calm() ? FADE * 0.6 : FADE);
        if (state === 'in') {
          setFade(Math.min(1, fade + k));
          if (failed) { state = 'idle'; return; }
          if (fade >= 1 && stage) arrive();
          return;
        }
        if (state === 'out') { setFade(Math.min(1, fade + k)); if (fade >= 1) depart(); return; }
        // inside
        if (fade > 0) setFade(Math.max(0, fade - k));
        const pad = ctx.pad?.(), keys = ctx.keys, c = ctx.crew();
        input.panX = (pad?.lx ?? 0) + (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
        input.panZ = (pad?.ly ?? 0) + (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0);
        const ax = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), ay = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
        // In a headset my head does the looking: me.yaw is where it points every frame, not a nudge to add up.
        if (ctx.headset?.()) { input.yaw = ax * 1.2 * dt; input.pitch = -ay * 0.9 * dt; }
        else { input.yaw = -(me.yaw - baseYaw) * 0.7 + ax * 1.2 * dt; input.pitch = -me.pitch * 0.7 - ay * 0.9 * dt; me.yaw = baseYaw; me.pitch = 0; }
        stage.tick(dt, t, input, ctx.camera.aspect);
        // Out at once if a ball floored you, the day moved on, a menu opened, or the game took the camera somewhere
        // else (CCTV, the Deck Cam, a reveal): on foot the eye is always over my own feet.
        const cam = ctx.camera, away = Math.hypot(cam.position.x - me.x, cam.position.z - me.z) > 8 || Math.hypot(me.x - atX, me.z - atZ) > 1.5;   // or something carried me off
        if (me.down > 0 || ctx.driving() || me.diving || (c?.phase ?? '') !== phase0 || !ctx.playing() || away) leave();
      },
      // While the screen fades, lean the eye down toward the hole (not with Reduce Motion: the fade alone).
      camera(cam) {
        if (state !== 'in' && state !== 'out') return null;
        if (calm()) return null;
        const e = fade * fade * (3 - 2 * fade), tx = HOLE.x, ty = 0.42, tz = HOLE.z + 0.75;
        cam.position.set(cam.position.x + (tx - cam.position.x) * e, cam.position.y + (ty - cam.position.y) * e, cam.position.z + (tz - cam.position.z) * e);
        cam.lookAt(HOLE.x, HOLE.y, HOLE.z);
        return true;
      },
      stage() { return drawing ? stage : null; },   // from the black on the way in to the black on the way out
      capturing() { return state !== 'idle' ? true : null; },
      prompt(btn, ibtn) {
        if (state === 'inside') return `${btn}: ${ZOOM_WORD[zoom]}  ·  ${ibtn}: ${PROMPTS.leave}`;
        return can() ? `${ibtn}: ${PROMPTS.peek}` : null;
      },
      use() { if (state !== 'inside') return null; zoom = stage.zoom(); return true; },
      interact() { if (state === 'inside') { leave(); return true; } if (can()) { enter(); return true; } return null; },
      unlatch() { if (state === 'inside' || state === 'in') { leave(); return true; } return null; },
      // For scripts (?debug): rr.ratsq.
      debug: { get state() { return state; }, get stage() { return stage; }, get fade() { return fade; }, enter: () => { if (state === 'idle' && open) enter(); }, leave, load, hole: HOLE, get runners() { return runners; }, set runClock(v) { runClock = v; } },
    };
    if (globalThis.rr) globalThis.rr.ratsq = api.debug;
    return api;
  },
};
