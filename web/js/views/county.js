// The County's look (council round 4, section 3.3): four back yards past the kerb, picket fences, mailboxes,
// the Gnome and the paddling pool, the right net moved out to 96.5, and the drones. The server module is
// server/venues/county.mjs; the numbers are web/js/county.js.
import * as THREE from 'three';
import { MAP } from '../map.js';
import { DRONES, VAN, vanToast, inspectAlertAt, hazbagLine } from '../county.js';
import { armAgain } from '../settings.js';
import { buildPerson, animatePerson } from '../people.js';
import { addYardNumbers } from '../yardnums.js';   // wave 3, the fun lane: YARD N on the boards and the lawns
import { houseParts } from './countyhouses.js';   // fb4-spray: a house behind each back yard
import { mergeStatic } from '../staticmerge.js';
import { mergeParts } from '../boxmerge.js';
import { DRONE, lawnGeometry, yardParts, droneGeometry, rotorGeometry, basketGeometry } from '../countykit.js';
import { RIVAL_LOOK } from '../today.js';   // council round 13 #4: Site 13's jacket colour   // council round 12 #7a: the FHI inspector

const Y = MAP.YARDS;
const UP = new THREE.Vector3(0, 1, 0);
const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });

function box(w, h, d, m, x, y, z) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; }

// Three draws a drone (body, rotors, basket) from geometry and materials every drone shares.
let droneKit = null;
const SPIN = new THREE.Matrix4();
function drone(low) {
  droneKit ??= { body: droneGeometry(low), rotor: rotorGeometry(low), basket: basketGeometry(low), toy: mat(0xffffff, { vertexColors: true }), wicker: mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }),
    blur: mat(0xffffff, { vertexColors: true, transparent: true, opacity: 0.6, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }) };
  const k = droneKit, g = new THREE.Group(), basket = new THREE.Mesh(k.basket, k.wicker), rotors = new THREE.InstancedMesh(k.rotor, k.blur, DRONE.ROTORS.length);
  g.name = 'drone'; basket.position.y = DRONE.BASKET_Y;
  g.add(new THREE.Mesh(k.body, k.toy), rotors, basket);
  spinRotors(rotors, 0);
  return { g, rotors, basket };
}
function spinRotors(rotors, a) {
  DRONE.ROTORS.forEach(([x, z], i) => rotors.setMatrixAt(i, SPIN.makeRotationY(a + i).setPosition(x, DRONE.ROTOR_Y, z)));
  rotors.instanceMatrix.needsUpdate = true;
}

// Round 11: Zoning's van, a white box van with an orange light bar that drives down the kerb while it tows.
function zoningVan() {
  const g = new THREE.Group();
  g.add(box(2.2, 2.2, 4.6, mat(0xf4f4f0), 0, 1.4, 0.4));
  g.add(box(2.1, 1.4, 1.5, mat(0xe9e9e4), 0, 1.0, -2.6));
  g.add(box(1.9, 0.6, 0.05, mat(0x1d2430), 0, 1.4, -3.36));
  g.add(box(1.6, 0.18, 0.4, new THREE.MeshBasicMaterial({ color: 0xff8a1a }), 0, 2.6, -0.2));
  g.add(box(2.25, 0.5, 2.6, mat(0x2d7a3a), 0, 1.7, 0.8));              // "COUNTY ZONING" green band
  for (const [x, z] of [[-1, -2.4], [1, -2.4], [-1, 1.8], [1, 1.8]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), mat(0x1a1a1a)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.42, z); g.add(w); }
  g.visible = false;
  return g;
}

// Council round 12 #7a: the FHI inspector (a people.js figure in a grey suit, sunglasses, a clipboard) and his patch (a
// chalk-white ring on the grass). Built once, hidden when he's not on site.
// His sunglasses, in the head's own units: two lenses over the eyes, a bridge, and an arm back to each ear.
export const SHADES = [-1, 1].flatMap(k => [
  { w: 0.076, h: 0.05, d: 0.02, x: k * 0.045, y: 0.121, z: 0.107, ry: k * 0.22, color: 0x15181d },
  { w: 0.03, h: 0.007, d: 0.004, x: k * 0.036, y: 0.134, z: 0.12, ry: k * 0.22, rz: 0.3, color: 0x6f7f92 },   // a glint
  { w: 0.007, h: 0.012, d: 0.09, x: k * 0.096, y: 0.128, z: 0.058, ry: -k * 0.25, color: 0x15181d },
]).concat({ w: 0.03, h: 0.012, d: 0.016, x: 0, y: 0.13, z: 0.114, color: 0x15181d });
function inspector(shirt = 0x5b6470, seed = 'fhi-inspector') {
  const p = buildPerson({ seed, shirt, pants: 0x3a4048, hat: false });
  p.root.traverse(o => { if (o.isMesh) o.castShadow = false; });
  p.parts.head.add(new THREE.Mesh(mergeParts(SHADES), new THREE.MeshLambertMaterial({ vertexColors: true })));
  const board = box(0.24, 0.32, 0.03, mat(0xa77b45), -0.12, 0.02, 0.2);
  board.add(box(0.2, 0.24, 0.005, mat(0xf4f1ea), 0, -0.01, 0.02));
  (p.parts.torso?.isObject3D ? p.parts.torso : p.root).add(board);   // held at the chest (armR is a { up, fo } pair, not a node)
  p.root.add(clipBadge());   // fb4-spray
  p.root.visible = false;
  return p;
}
// Council round 13 #7a (builder 2): a white clipboard-beam over him for his visit (one mesh, additive, built once), so he
// can be found from the mats. Site 13's inspector on retainer (landmark tier 4) wears their jacket.
const BEAM_H = 22;
const beamMesh = () => {
  const g = new THREE.CylinderGeometry(0.5, 0.9, BEAM_H, 12, 1, true); g.translate(0, BEAM_H / 2, 0);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending }));
  m.renderOrder = 3; m.visible = false; m.frustumCulled = false;
  return m;
};
const NUDGE = { SECS: 2, YAW: 15 * Math.PI / 180 };   // 1P only: the camera eases 15° toward him for 2 s (control stays)
// fb4-spray (owner: "what does the inspector do in the county level"): his patch reads from the mats now, a broad amber
// ring with a faint amber floor inside it (one more mesh, a child of the ring, so it shows and hides with it).
const PATCH_HEX = 0xffd23f;
const ringMesh = () => {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: PATCH_HEX, transparent: true, opacity: 0.7, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.05; m.renderOrder = 2; m.visible = false;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.9, 48), new THREE.MeshBasicMaterial({ color: PATCH_HEX, transparent: true, opacity: 0.12, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  floor.renderOrder = 1; m.add(floor);
  return m;
};
// fb4-spray: a clipboard badge over his head (one sprite on each inspector, one shared material), so he reads as "the man
// with the clipboard" from across the range, not one more grey suit among the customers.
let clipMat = null;
function clipBadge() {
  if (!clipMat) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.beginPath(); g.arc(32, 32, 29, 0, Math.PI * 2); g.fillStyle = 'rgba(28,22,8,0.85)'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#ffd23f'; g.stroke();
    g.fillStyle = '#c8955a'; g.fillRect(19, 14, 26, 36);                       // the board
    g.fillStyle = '#fbf6e8'; g.fillRect(22, 19, 20, 28);                       // the paper
    g.fillStyle = '#9aa3ad'; g.fillRect(26, 10, 12, 7);                        // the clip
    g.fillStyle = '#2a2a2a'; for (const y of [24, 30, 36, 42]) g.fillRect(25, y, y === 42 ? 9 : 14, 2);   // the lines
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    clipMat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false });
  }
  const sp = new THREE.Sprite(clipMat); sp.scale.set(0.9, 0.9, 1); sp.position.y = 2.55; sp.renderOrder = 5;
  return sp;
}

export default {
  id: 'county',
  venue: 4,

  create(ctx) {
    const root = new THREE.Group(); root.name = 'county'; root.visible = false;
    ctx.scene.add(root);
    // The yards and the houses never move: the lawns, everything that stands on them, and the words on the signs are a draw
    // each. The lawns are pulled forward in depth, past the rough's own offset (scenery.js), or from the air the two flicker.
    const low = !!ctx.perf?.low, statics = new THREE.Group(); statics.name = 'county-statics'; root.add(statics);
    const standing = mergeParts([...yardParts(Y, low), ...houseParts(low)]); standing.computeBoundingSphere();
    statics.add(new THREE.Mesh(lawnGeometry(Y, low), mat(0xffffff, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 })),
      new THREE.Mesh(standing, mat(0xffffff, { vertexColors: true })));
    addYardNumbers(statics, Y);
    mergeStatic(statics);

    // Drones, one mesh per snapshot entry.
    const drones = new Map();
    let spin = 0;
    // Round 11: hazards (the wet ones repaint as 'hazwet' client-side), the van, the first-time lines.
    const van = zoningVan(); root.add(van);
    let vanAt = null, wet = new Set(), hz = false, vanSaid = false;
    const fhi = inspector(); root.add(fhi.root);              // council round 12 #7a
    const patch = ringMesh(); root.add(patch);
    const beam = beamMesh(); root.add(beam);                 // council round 13 #7a
    const site13 = inspector(RIVAL_LOOK.hex, 'site13-inspector'); root.add(site13.root);   // council round 13 #4: the retainer, in Site 13's jacket
    let ins = null, insTh = 0, solo = false, nudge = -1, nudgeYaw = 0;
    const setKind = (id, k) => { const b = ctx.balls?.()?.get(id); if (b && b.kind !== k) b.kind = k; };

    const stand = ctx.venues?.stands?.right ?? null;
    const net = ctx.rightNet ?? null;
    const net0 = net ? net.position.x : null;
    const poles = ctx.rightPoles ?? null;                      // scenery's right-side poles (one InstancedMesh)

    return {
      show(on) {
        root.visible = on;
        if (stand) stand.visible = !on;                          // "relocated to the County Fair"
        if (net) net.position.x = on ? Y.NET_X : net0;           // the right net comes down, and goes up at 96.5
        if (poles) poles.position.x = on ? Y.NET_X - MAP.NETS.side : 0;   // and its poles go with it
      },
      onSnapshot(s, mine) {
        const list = mine?.drones ?? [];
        const seen = new Set();
        for (const d of list) {
          let e = drones.get(d.id);
          if (!e) { e = drone(low); e.to = { x: d.x, y: d.y, z: d.z }; e.g.position.set(d.x, d.y, d.z); root.add(e.g); drones.set(d.id, e); }
          e.to = { x: d.x, y: d.y, z: d.z }; e.yaw = d.yaw; e.n = d.n || 0; seen.add(d.id);
        }
        for (const [id, e] of drones) if (!seen.has(id)) { root.remove(e.g); e.rotors.dispose(); drones.delete(id); }
        // Round 11: the wet list, the van's progress down the kerb.
        hz = !!mine?.hz; vanAt = mine?.van ?? null;
        ins = s?.phase === 'shift' ? mine?.inspect ?? null : null;   // council round 12 #7a: { x, z, r, t, n }
        solo = (s?.players?.filter?.(p => p.online !== false && !p.helper)?.length ?? 2) <= 1;
        if (ins) { patch.position.x = ins.x; patch.position.z = ins.z; patch.scale.set(ins.r, ins.r, 1); }
        if (s?.phase !== 'shift') vanSaid = false;
        const now = new Set(mine?.wet ?? []);
        for (const id of wet) if (!now.has(id)) setKind(id, 'hazard');
        for (const id of now) setKind(id, 'hazwet');
        wet = now;
      },
      onEvent(e) {
        if (e.t === 'buy' && e.id === 'drones') { ctx.SFX.jackpot?.(); ctx.toast?.('Drones deployed. The crowd goes mild.', 3); }
        else if (e.t === 'quota' && e.venue === 4 && !e.hit && e.cause === 'haz') armAgain('hazard');   // council round 11 #2: the tip comes back tomorrow
        else if (e.t === 'hazard') setKind(e.id, 'hazard');
        else if (e.t === 'hazwet') setKind(e.id, 'hazwet');
        else if (e.t === 'inspect') {                              // council round 12 #7a: the one centre ALERT, then the feed
          if (e.phase === 'start') {
            ctx.say?.('ALERT', inspectAlertAt(e.x, e.z), { key: 'inspect' }); ctx.SFX?.horn?.('gary');   // council round 13 #7a: the ALERT names his place
            ctx.chevron?.(e.x, e.z, 3);                              // builder 1's screen-edge chevron, toward him
            if (solo && ctx.me) { nudge = 0; const a = Math.atan2(-(e.x - ctx.me.x), -(e.z - ctx.me.z)); nudgeYaw = Math.sign(Math.atan2(Math.sin(a - (ctx.camera?.rotation?.y ?? 0)), Math.cos(a - (ctx.camera?.rotation?.y ?? 0)))); } ctx.feed?.(`FHI inspector on site: ${e.n ?? 0} hazards in his patch.`, '#ffd36b'); }
          else ctx.feed?.(e.clean ? 'The inspector left impressed. Zoning approves.' : `The inspector noted ${e.noted} hazard${e.noted === 1 ? '' : 's'}. They count double.`, e.clean ? '#9be88a' : undefined);
        }
        else if (e.t === 'hazgone') setKind(e.id, 'range');
        else if (e.t === 'hazbag') {
          const who = e.by === ctx.me?.id ? 'You' : ctx.nameOf?.(e.by) ?? 'A Rat';
          if (e.sweep) { ctx.feed?.(`CLEAN SWEEP! ${who}: three in six seconds. Double!`, '#9be88a'); ctx.SFX?.bell?.(1047); }   // council round 12 #7b
          else ctx.feed?.(hazbagLine(who, { team: !!e.team, insp: !!e.insp, pay: e.pay }));   // fb4-bugfix: the real multiplier
          if (e.by === ctx.me?.id) ctx.SFX?.glint?.();
        } else if (e.t === 'van') {
          if (!vanSaid) { vanSaid = true; ctx.toast?.(vanToast(e.n), 3); }   // council round 11 #2: the first tow says why
          else ctx.feed?.(`Zoning towed ${e.n} more balls. Bag the hazards!`);
        }
      },
      tick(dt, t) {
        spin += dt;
        ctx.SFX?.droneBuzz?.(root.visible ? drones.size : 0);   // capped at 3 voices in sfx.js
        for (const e of drones.values()) {
          const k = Math.min(1, dt * 8);
          e.g.position.x += (e.to.x - e.g.position.x) * k;
          e.g.position.y += (e.to.y - e.g.position.y) * k + Math.sin(t * 6 + e.to.x) * 0.002;
          e.g.position.z += (e.to.z - e.g.position.z) * k;
          e.g.rotation.y = e.yaw ?? 0;
          e.g.rotation.z = Math.sin(t * 3) * 0.04;
          e.basket.visible = true;
          e.basket.scale.y = 1 + Math.min(1, (e.n || 0) / DRONES.POCKET);   // the basket fills
          spinRotors(e.rotors, spin * (e.n ? 60 : 45));
        }
        const who = ins?.who ? site13 : fhi;                        // council round 13 #4: the retainer's visit is Site 13's man
        (who === fhi ? site13 : fhi).root.visible = false;
        who.root.visible = patch.visible = beam.visible = root.visible && !!ins;   // council round 12 #7a: he walks a slow loop round his patch
        const fhi_ = who;
        if (fhi_.root.visible) {
          insTh += dt * 1.1 / Math.max(2, ins.r * 0.6);
          const rr = ins.r * 0.6, x = ins.x + Math.cos(insTh) * rr, z = ins.z + Math.sin(insTh) * rr;
          fhi_.root.position.set(x, 0, z); fhi_.root.rotation.y = Math.atan2(-Math.sin(insTh), Math.cos(insTh));
          animatePerson(fhi_, dt, { mode: 'walk', speed: 1.1 });
          beam.position.set(x, 0, z);
          const k = Math.max(0.3, Math.min(1, (ins.t ?? 0) / Math.max(1, ins.secs ?? 60)));   // it narrows as his visit runs out
          beam.scale.set(k, 1, k); beam.material.opacity = 0.22 + 0.14 * (0.5 + 0.5 * Math.sin(t * 3));
          patch.material.opacity = 0.45 + 0.3 * (0.5 + 0.5 * Math.sin(t * 4));
        }
        van.visible = root.visible && vanAt != null;                 // down the kerb, top to bottom, over VAN.SECS
        if (van.visible) { const u = Math.min(1, vanAt / VAN.SECS); van.position.set(MAP.KERB_X - 3, 0, 5 + (Y.zMin - 5) * u); van.rotation.y = 0; }
      },
      // Council round 13 #7a: solo, the camera eases toward him for NUDGE.SECS (added after main.js placed it; never
      // consumes the camera, so the player keeps control and the yaw they steer is untouched).
      camera(cam, dt) {
        if (nudge < 0 || !root.visible) return false;
        nudge += dt;
        if (nudge >= NUDGE.SECS) { nudge = -1; return false; }
        cam.rotateOnWorldAxis?.(UP, nudgeYaw * NUDGE.YAW * Math.sin(Math.PI * nudge / NUDGE.SECS));
        return false;
      },
      // Round 11: next to a hazard ball, say what it needs.
      prompt(btn) {
        if (!hz || !root.visible || !ctx.me) return null;
        let near = null, nd = 3;
        for (const b of ctx.balls?.()?.values?.() ?? []) {
          if (b.kind !== 'hazard' && b.kind !== 'hazwet') continue;
          const d = Math.hypot(b.x - ctx.me.x, b.z - ctx.me.z);
          if (d < nd) { nd = d; near = b; }
        }
        if (!near) return null;
        if (near.kind === 'hazwet') return `${btn}  Bag the hazard (it's wet)`;
        return ctx.me.wand ? 'Hazard ball: spray it, then bag it' : 'Hazard ball: spray it first (the washer wand)';
      },
    };
  },
};
