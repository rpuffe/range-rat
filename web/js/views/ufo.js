// The Visitors (web/js/uforules.js has the rules and the why): a saucer every few days, one Rat carried to the back
// fence, and the claims adjuster it leaves behind. The server module (server/venues/ufo.mjs) decides everything; this
// view draws it from the snapshot (s.mods.ufo), so a Rat who joins mid-visit sees the same thing.
//
// What it costs on a shift without a visit: nothing. s.mods.ufo is absent, tick() returns on its first line, no mesh
// exists and the models (ufokit.js) are not even downloaded. The first snapshot of a visit fetches and builds them
// (the saucer takes seven seconds to arrive, so there is time); the group is in the scene only until the visit ends.
//
// The Rat who is taken:
//   - on a screen, the camera rides the beam up, across and down, and they can look around the whole way;
//   - with Reduce Motion, or in a headset, the view is never moved: it goes to black in the beam and comes back on the
//     ground at the back fence. The black is a small sphere round the eye, so a headset shows it too.
// main.js is untouched: the lift is this view's camera() hook, the hold is capturing().
import * as THREE from 'three';
import * as SET from '../settings.js';
import { money } from '../sim.js';
import { UFO, LINES, saucerPose, riderY, beamOn, nearTable, canFile, canWitness, mileagePay } from '../uforules.js';

const TEAL = '#9be8c8', FADE = 0.35;

export default {
  id: 'ufo',
  venue: 0,
  create(ctx) {
    const me = ctx.me, calm = () => !!SET.get().reduceMotion, still = () => calm() || !!ctx.headset?.();
    let kit = null, loading = null, failed = false, inScene = false, shown = true;
    let v = null, ph = '', claim = null, goneT = 0;           // v: the visit as last heard, its clock run on between snapshots
    let sx = 0, sz = 0, have = false, spin = 0, stampT = 0, deskK = 0;
    let fade = 0, veil = null, hum = null, chip = null, chipText = '', heardT = 0;   // heardT: seconds since the server last spoke of the visit
    const pose = { x: 0, y: 0, z: 0, on: false };

    function load() {
      if (loading || failed || kit) return;
      loading = import('../ufokit.js').then(m => { kit = m.buildUfo(!!ctx.perf?.low); loading = null; })
        .catch(e => { failed = true; loading = null; console.warn('[ufo]', e); });
    }
    function setFade(k) {
      fade = Math.max(0, Math.min(1, k));
      if (!veil && fade > 0) {
        veil = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0x06090a, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
        veil.name = 'ufo-veil'; veil.renderOrder = 9999; veil.frustumCulled = false;
      }
      if (!veil) return;
      if (fade > 0.001) { if (veil.parent !== ctx.camera) ctx.camera.add(veil); veil.material.opacity = fade; }
      else if (veil.parent) veil.parent.remove(veil);
    }
    function setChip(text) {
      if (text === chipText) return;
      chipText = text;
      if (!text) { chip?.remove(); chip = null; return; }
      if (!chip) {
        chip = document.createElement('div'); chip.id = 'ufo-claim';
        chip.style.cssText = 'position:fixed;left:50%;top:13%;transform:translateX(-50%);padding:.35em .9em;border-radius:1em;background:#fbf1dc;color:#2a1d1b;font-weight:700;letter-spacing:.04em;box-shadow:0 2px 0 #2a1d1b55;pointer-events:none;white-space:nowrap';
        (document.getElementById('hud') ?? document.body).append(chip);
      }
      chip.textContent = text;
    }
    // Everything off and out of the scene: the end of a visit, the bell, or the venue view being hidden.
    function clear() {
      if (kit && inScene) { ctx.scene.remove(kit.group); inScene = false; }
      if (kit) for (const m of [kit.saucer, kit.beam, kit.shadow, kit.desk]) m.visible = false;
      hum?.set(0); setFade(0); setChip('');
      v = null; ph = ''; claim = null; have = false; deskK = 0; heardT = 0;
    }
    const mine = () => !!v && v.id === me.id;
    const riding = () => mine() && (ph === 'beam' || ph === 'carry' || ph === 'lower');

    // A new phase, heard from the server. The one that matters to my own Rat is the lift: the server has me at the
    // drop from that moment, so my own copy goes there too (as views/shack.js does at its door).
    function enter(next) {
      const was = ph; ph = next;
      // (A stalled link can skip phases: whichever comes first after the beam does the move.)
      const moved = was === 'carry' || was === 'lower' || was === 'claim' || was === 'done';
      if (mine() && was !== '' && !moved && (next === 'carry' || next === 'lower' || next === 'claim')) { me.x = UFO.DROP.x; me.z = UFO.DROP.z; }
      if (next === 'beam') ctx.SFX?.boing?.();
      if (next === 'claim' && mine()) ctx.chevron?.(UFO.TABLE.x, UFO.TABLE.z, 10);
    }

    let dayRow = null, phase = null;   // the claim's line under the report
    const api = {
      show(on) { shown = on; if (!on) clear(); },
      onSnapshot(s, m) {
        if (s.phase === 'shift' && phase !== 'shift') dayRow = null;
        phase = s.phase;
        if (!m || !shown) { if (v && (goneT += 1) > 3) clear(); return; }   // a few quiet snapshots, not one dropped one
        goneT = 0; heardT = 0;
        load();
        const first = !v;
        v ??= { ph: '', t: 0, ox: 0, oz: 0, id: null };
        if (m.ph !== v.ph || Math.abs(m.t - v.t) > 0.35) v.t = m.t;   // run on smoothly; resync on a phase change or a drift
        v.ph = m.ph; v.ox = m.ox; v.oz = m.oz; v.id = m.id ?? null; v.no = m.no;
        claim = m.c ?? null;
        if (m.ph !== ph) enter(m.ph);
        if (first && riding() && ph !== 'beam') { me.x = UFO.DROP.x; me.z = UFO.DROP.z; }
        // The link stalled across the lift and the set-down: the server has me at the fence, so go there. Only in
        // the claim's first seconds, and only from too far away to have walked.
        else if (first && mine() && ph === 'claim' && m.t < 6 && Math.hypot(me.x - UFO.DROP.x, me.z - UFO.DROP.z) > 90) { me.x = UFO.DROP.x; me.z = UFO.DROP.z; }
      },
      onEvent(e) {
        if (e.t !== 'ufo') return;
        const iAm = e.id === me.id || e.by === me.id;
        if (e.k === 'row') { dayRow = e.text + (e.cash > 0 ? ` · +${money(e.cash)}` : ''); return; }
        if (e.k === 'warn') { ctx.say?.('ALERT', LINES.warn, { key: 'ufo' }); ctx.feed?.(LINES.warnFeed, TEAL); ctx.SFX?.dragonGrowl?.(0); }
        else if (e.k === 'pick') { if (iAm) ctx.say?.('ALERT', LINES.pickMe, { key: 'ufo' }); else ctx.feed?.(LINES.pick(e.name), TEAL); }
        else if (e.k === 'lift') { if (!iAm) ctx.feed?.(LINES.lift(e.name), TEAL); }
        else if (e.k === 'none') ctx.feed?.(LINES.none, TEAL);
        else if (e.k === 'land') { if (iAm) ctx.say?.('ALERT', LINES.landMe, { key: 'ufo' }); ctx.feed?.(LINES.land, TEAL); ctx.SFX?.clonk?.(); }
        else if (e.k === 'file') { if (iAm) ctx.say?.('ALERT', LINES.filed(e.no), { key: 'ufo' }); else ctx.feed?.(LINES.filedFeed(e.name, e.no), TEAL); stampT = 1; ctx.SFX?.bonk?.(); }
        else if (e.k === 'sign') { ctx.feed?.(LINES.witness(e.name), TEAL); stampT = 1; ctx.SFX?.cash?.(1); }
        else if (e.k === 'drove') { if (iAm) ctx.feed?.(LINES.drove, TEAL); }
        else if (e.k === 'cap') { if (iAm) ctx.feed?.(LINES.cap, TEAL); }
        else if (e.k === 'paid') {
          if (e.filed) { ctx.feed?.(e.why === 'bell' ? LINES.bell(e.m, money(e.cash)) : LINES.paid(e.name, e.m, money(e.cash)), TEAL); if (e.cash > 0) ctx.SFX?.cash?.(3); }
          else if (iAm) ctx.feed?.(LINES.unfiled, TEAL);
        } else if (e.k === 'end') clear();
      },

      tick(dt, t) {
        if (!v) { if (fade > 0) setFade(fade - dt / FADE); return; }
        v.t += dt;
        // The link dropped mid-visit: never leave my Rat held by a visit nobody is running. The next snapshot rebuilds it.
        if ((heardT += dt) > 4) { clear(); return; }
        const quiet = still();
        // The black, for a Rat whose view is never moved: down at the end of the beam, up again on the ground.
        if (riding() && quiet) setFade(ph === 'beam' ? (v.t - (UFO.BEAM - 0.7)) / 0.5 : ph === 'carry' ? 1 : 1 - (v.t - 0.2) / 0.6);
        else if (fade > 0) setFade(fade - dt / FADE);
        // The claimant's chip.
        if (claim && claim.by === me.id && claim.paid == null && ph === 'claim') {
          setChip(!claim.f ? `CLAIM ${String(v.no).padStart(5, '0')} · file at the table` : ctx.driving?.() ? LINES.hudPaused : LINES.hud(claim.m, money(claim.m * claim.rate)));
        } else setChip('');
        if (!kit) return;
        if (!inScene) { ctx.scene.add(kit.group); inScene = true; }

        // The saucer: over the pick while it looks, then along the path the rules give.
        const who = v.id ? (v.id === me.id ? me : ctx.mate?.(v.id)?.g?.position) : null;
        saucerPose(v, who?.x, who?.z, pose);
        if (!have || ph === 'carry' || ph === 'arrive' || ph === 'claim' || ph === 'gone') { sx = pose.x; sz = pose.z; have = true; }
        else { const k = 1 - Math.exp(-dt * 3.5); sx += (pose.x - sx) * k; sz += (pose.z - sz) * k; }
        const up = riderY(v), s = kit.saucer;
        s.visible = pose.on;
        if (pose.on) {
          spin += dt * (quiet ? 0.5 : 1.6);
          s.position.set(sx, pose.y + (quiet ? 0 : Math.sin(t * 2.1) * 0.18), sz);
          s.rotation.set(quiet ? 0 : Math.sin(t * 1.3) * 0.05, spin, quiet ? 0 : Math.cos(t * 1.7) * 0.05);
        }
        kit.shadow.visible = pose.on && pose.y < 70;
        if (kit.shadow.visible) { const k = 1 - Math.min(1, pose.y / 70); kit.shadow.position.x = sx; kit.shadow.position.z = sz; kit.shadow.scale.setScalar(0.7 + 0.6 * k); kit.shadow.material.opacity = 0.34 * k; }
        // The beam: a searchlight on the pick while it looks, the lift after.
        const lit = pose.on && (beamOn(v) || (ph === 'seek' && !!v.id));
        kit.beam.visible = lit;
        if (lit) {
          const top = pose.y - 1.25, foot = ph === 'carry' ? up - 0.4 : 0;
          kit.beam.position.set(sx, top, sz);
          kit.beam.scale.set(1, Math.max(0.5, top - foot), 1);
          // From inside it (my own ride) it is only a tint: the range below has to stay readable.
          kit.beam.material.opacity = ph === 'seek' ? 0.45 : mine() ? 0.22 : quiet ? 0.55 : 0.55 + 0.1 * Math.sin(t * 9);
        }
        hum ??= ctx.SFX?.vacLoop?.() ?? null;
        hum?.set(pose.on && Math.hypot(sx - me.x, sz - me.z) < 90 ? 1 : 0, lit ? 1 : 0.2);

        // A crewmate in the beam: main.js has them where the server says (the pick-up spot, then the drop); lift them.
        if (v.id && v.id !== me.id && beamOn(v)) {
          const g = ctx.mate?.(v.id)?.g;
          if (g) { if (ph === 'carry') { g.position.x = sx; g.position.z = sz; } g.position.y = up; }
        }

        // The claims desk: it lands with the Rat, and is collected the same way once the claim is paid.
        const want = ph === 'lower' || ph === 'claim' || ph === 'done';
        kit.desk.visible = want;
        if (want) {
          deskK = Math.min(1, deskK + dt / 0.5);
          const out = ph === 'done' ? Math.min(1, v.t / UFO.DONE) : 0, pop = quiet ? 1 : 1 + 0.25 * Math.sin(Math.PI * deskK) * (1 - deskK);
          kit.desk.position.set(UFO.TABLE.x, quiet ? 0 : out * out * 22, UFO.TABLE.z);
          kit.desk.scale.setScalar(Math.max(0.001, (deskK * pop) * (1 - out * out)));
          // He approves everything, very slowly: a long nod, and a stamp when something is filed.
          stampT = Math.max(0, stampT - dt / 0.9);
          kit.adjuster.rotation.x = (quiet ? 0 : 0.05 + 0.05 * Math.sin(t * 0.6)) + Math.sin(Math.PI * stampT) * 0.5;
          kit.adjuster.rotation.y = quiet ? 0 : Math.sin(t * 0.23) * 0.25;
          if (ph === 'done' && !quiet) {   // the same beam, from nowhere in particular
            kit.beam.visible = true; kit.beam.position.set(UFO.TABLE.x, 60, UFO.TABLE.z); kit.beam.scale.set(1, 60, 1); kit.beam.material.opacity = 0.7 * (1 - out);
          }
        } else deskK = 0;
      },

      // The ride, for my own Rat on a screen. main.js has put the camera at my eye; I only move where it is.
      camera(cam) {
        if (!riding() || still() || ctx.driving?.()) return null;
        if (ph === 'carry') { cam.position.x = sx; cam.position.z = sz; }
        cam.position.y += riderY(v);
        return true;
      },
      reportLines() { return dayRow ? [dayRow] : []; },
      capturing() { return riding() ? true : null; },
      clamp(m) { if (!riding()) return null; if (ph === 'beam') { m.x = v.ox; m.z = v.oz; } else { m.x = UFO.DROP.x; m.z = UFO.DROP.z; } return true; },
      prompt(btn, ibtn) {
        if (ph !== 'claim' || !claim || claim.paid != null || !ctx.playing() || ctx.driving() || me.down > 0 || !nearTable(me)) return null;
        const c = { by: claim.by, filed: !!claim.f, paid: null, wit: claim.w ?? [] }, p = { id: me.id, x: me.x, z: me.z };
        return canFile(c, p) ? LINES.promptFile(ibtn) : canWitness(c, p) ? LINES.promptSign(ibtn) : null;
      },
      interact() {
        if (ph !== 'claim' || !claim || claim.paid != null || !ctx.playing() || ctx.driving() || me.down > 0 || !nearTable(me)) return null;
        const c = { by: claim.by, filed: !!claim.f, paid: null, wit: claim.w ?? [] }, p = { id: me.id, x: me.x, z: me.z };
        const k = canFile(c, p) ? 'file' : canWitness(c, p) ? 'sign' : null;
        if (!k) return null;
        ctx.act({ t: 'ufo', k });
        return true;
      },
      // For scripts (?debug): rr.ufo. force() needs the dev server (RR_DEV); it does nothing anywhere else.
      debug: { get visit() { return v; }, get phase() { return ph; }, get claim() { return claim; }, get kit() { return kit; }, get inScene() { return inScene; }, get fade() { return fade; }, get loaded() { return !!kit; },
        force: (fast = false, pick = null) => ctx.act({ t: 'ufo', k: 'force', fast, pick }), act: a => ctx.act({ t: 'ufo', ...a }), pay: m => mileagePay(m, 1) },
    };
    if (globalThis.rr) globalThis.rr.ufo = api.debug;
    return api;
  },
};
