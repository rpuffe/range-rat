// fb2-washables, client side, at every venue (server: server/venues/washables.mjs; rules: web/js/washrules.js).
//   - The weird things: this venue's two or three filthy things in the yard, each ONE merged vertex-coloured mesh on ONE
//     shader program (washcoat.js). The server sets overall dirt, the local jet paints the details. A clean one shows its secret on a sign (a sprite, only then).
//   - Muddy boots: a muddy Rat leaves brown prints (one pooled InstancedMesh, a handful of instances, placed when a Rat
//     has walked a step, never per frame), and your own boots stand ahead of you when you look down (two meshes, moved only
//     while you look down).
// Xbox: built lazily; Low builds coarser models and half the prints. No lights, no per-frame work except your boots.
import * as THREE from 'three';
import * as SET from '../settings.js';
import { WEIRD, venueKey, weirdAt, weirdPrompt, WEIRD_NEAR, weirdKnifePrompt, WEIRD_KNIFE_NEAR, BOOTS, bootHex, leavesPrint, BOOT_LINES } from '../washrules.js';
import { buildItem, bootGeo } from '../washmodel.js';
import { WASH_TARGETS } from '../washtargets.js';

export const SIGN_Y = 0.5;   // m above the thing's top

function signSprite(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#10161ccc'; g.fillRect(0, 0, 512, 96);
  g.strokeStyle = '#ffd23f'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 90);
  g.fillStyle = '#fff6d8'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let px = 40; g.font = `800 ${px}px system-ui, sans-serif`;
  while (g.measureText(text).width > 480 && px > 18) { px -= 2; g.font = `800 ${px}px system-ui, sans-serif`; }
  g.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.48, 0.465, 1);
  return sp;
}

function printTexture() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.beginPath(); g.ellipse(16, 22, 11, 17, 0, 0, Math.PI * 2); g.fill();    // the sole
  g.beginPath(); g.ellipse(16, 52, 8, 8, 0, 0, Math.PI * 2); g.fill();      // the heel
  const t = new THREE.CanvasTexture(c); return t;
}

export default {
  id: 'washables',
  venue: 0,
  create(ctx) {
    const low = !!ctx.perf?.low;
    const root = new THREE.Group(); root.name = 'washables'; ctx.scene.add(root);
    let salute = null;
    let key = -1, items = [], chevShift = null;

    function clear() {
      for (const it of items) { root.remove(it.mesh, it.sign); it.mesh.geometry.dispose(); it.mesh.material.dispose(); it.sign.material.map.dispose(); it.sign.material.dispose(); }
      salute = null; items = []; WASH_TARGETS.length = 0;
    }
    function build(k) {
      clear(); key = k;
      for (const w of weirdAt(k)) {
        const m = buildItem(w.id, { low });
        if (!m) continue;
        const mesh = new THREE.Mesh(m.geo, m.material);
        mesh.position.set(w.x, 0, w.z); mesh.rotation.y = Math.PI;   // the front looks down the range
        mesh.castShadow = false; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
        const sign = signSprite(w.msg); sign.position.set(w.x, m.height + SIGN_Y, w.z); sign.visible = false; sign.renderOrder = 5;
        root.add(mesh, sign);
        const tgt = { mesh, pads: m.pads, rinse: m.rinse, id: w.id, x: w.x, y: Math.min(1.2, m.height * 0.5), z: w.z, r: Math.max(0.8, w.r), dirt: 1 };
        WASH_TARGETS.push(tgt);
        items.push({ w, mesh, sign, model: m, tgt });
      }
    }

    // ---- the prints: a ring of flat decals in one InstancedMesh ----
    const N = low ? BOOTS.PRINTS_LOW : BOOTS.PRINTS;
    const pgeo = new THREE.PlaneGeometry(0.13, 0.28).rotateX(-Math.PI / 2);
    const prints = new THREE.InstancedMesh(pgeo, new THREE.MeshBasicMaterial({ color: 0x4a2f1a, map: printTexture(), transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), N);
    prints.count = 0; prints.frustumCulled = false; prints.renderOrder = 1; root.add(prints);
    let printNext = 0, printUsed = 0, side = 1;
    const last = new Map();   // Rat id -> the last print's spot
    const dummy = new THREE.Object3D();
    function stamp(x, z, yaw) {
      dummy.position.set(x, 0.035, z); dummy.rotation.set(0, yaw, 0); dummy.updateMatrix();
      prints.setMatrixAt(printNext, dummy.matrix);
      printNext = (printNext + 1) % N; printUsed = Math.min(N, printUsed + 1); prints.count = printUsed;
      prints.instanceMatrix.needsUpdate = true;
    }

    // ---- your own boots: two meshes standing just under the camera, drawn while you look down ----
    const bootMat = new THREE.MeshLambertMaterial({ vertexColors: true, color: bootHex(0) });
    const myBoots = [new THREE.Mesh(bootGeo(), bootMat), new THREE.Mesh(bootGeo(), bootMat)];
    for (const b of myBoots) { b.visible = false; b.scale.setScalar(1.15); root.add(b); }
    let bootLv = -1, bootSh = -1;
    const showBoots = (on, me) => {
      if (myBoots[0].visible !== on) for (const b of myBoots) b.visible = on;
      if (!on) return;
      const sh = ctx.crew?.()?.up?.shoes ?? 0;   // fb3-vis: the Crew shoes colour
      if (me.grime !== bootLv || sh !== bootSh) { bootLv = me.grime ?? 0; bootSh = sh; bootMat.color.setHex(bootHex(bootLv, sh)); }
      // fb4-tools (owner: "my feet are like 2 feet in front of me"): they stood 0.85 m ahead; now under you, the heel at
      // your centre and the toe ~0.25 m out, so they peek in at the bottom of the view only as you look well down.
      const f = 0.05, s = 0.13;   // ahead and either side, in metres, along my yaw (yaw 0 looks down -z)
      const sx = Math.sin(me.yaw), cz = Math.cos(me.yaw);
      for (let i = 0; i < 2; i++) {
        const o = i ? s : -s;
        myBoots[i].position.set(me.x - sx * f + cz * o, 0, me.z - cz * f - sx * o);
        myBoots[i].rotation.y = me.yaw + Math.PI;   // the toes lead
      }
    };

    return {
      show(on) { root.visible = on; },
      onSnapshot(s, mine) {
        const k = venueKey(s);
        if (k !== key) build(k);
        const d = mine?.d;
        for (let i = 0; i < items.length; i++) {
          const dirt = d ? (d[i] ?? 100) / 100 : 1, it = items[i];
          if (it.tgt.dirt !== dirt) {
            it.tgt.dirt = dirt; it.model.setDirt(dirt);
            it.sign.visible = dirt <= 0;
          }
        }
        // Once a shift, with the washer out and nothing filthy near: the edge chevron toward the nearest filthy thing.
        if (ctx.me.wand && s.phase === 'shift' && chevShift !== s.day + ':' + k) {
          let near = null, nd = Infinity;
          for (const it of items) { if (it.tgt.dirt <= 0) continue; const d = Math.hypot(it.w.x - ctx.me.x, it.w.z - ctx.me.z); if (d < nd) { nd = d; near = it; } }
          if (near && nd > WEIRD_NEAR) { chevShift = s.day + ':' + k; ctx.chevron?.(near.w.x, near.w.z, 4); }
          else if (near) chevShift = s.day + ':' + k;
        }
        // Prints: a muddy Rat that has walked a step. (The server's position: the print trails a tick behind, fine.)
        const driving = new Set((s.carts ?? [s.cart]).map(c => c?.driver).filter(Boolean));
        for (const p of s.players ?? []) {
          if (!leavesPrint(p) || driving.has(p.id) || p.x == null) { last.delete(p.id); continue; }
          const l = last.get(p.id);
          if (!l) { last.set(p.id, { x: p.x, z: p.z }); continue; }
          const dx = p.x - l.x, dz = p.z - l.z;
          if (dx * dx + dz * dz < BOOTS.PRINT_EVERY * BOOTS.PRINT_EVERY) continue;
          if (dx * dx + dz * dz > 400) { l.x = p.x; l.z = p.z; continue; }   // a respawn, not a walk
          side = -side;
          const yaw = Math.atan2(-dx, -dz), cz = Math.cos(yaw), sx = Math.sin(yaw);
          stamp(p.x + cz * 0.13 * side, p.z - sx * 0.13 * side, yaw);
          l.x = p.x; l.z = p.z;
        }
      },
      onEvent(e) {
        const me = ctx.me;
        if (e.t === 'washed') {
          const w = WEIRD.find(x => x.id === e.id);
          if (!w) return;
          if (w.id === 'gnomes' && !SET.get().reduceMotion) {
            const mesh = items.find(it => it.w === w)?.mesh;
            if (mesh) salute = { mesh, time: 0 };
          }
          ctx.SFX?.cleanJingle?.();
          ctx.toast(w.msg, 3);
          ctx.feed?.(`Crew tip: $${(e.tip ?? 0).toFixed(2)}`);
        } else if (e.t === 'grime' && e.id === me.id && e.v === 0 && !e.up) {
          ctx.SFX?.glint?.(0);
          ctx.toast(BOOT_LINES.clean, 1.6);
        }
      },
      // The prompt within reach of a filthy thing with the washer out. (A pad hint names the button by its binding: `btn`.)
      // Recs #7: with the backpack and no washer in hand, nearer, how to get the washer out (hbtn: the hand button; main.js
      // passes it only while collecting, where Y gives the washer: fb4 answers).
      prompt(btn, ibtn, hbtn) {
        const me = ctx.me, knife = !me.wand && !!me.pack && !!hbtn;
        if (!me.wand && !knife) return null;
        const r = knife ? WEIRD_KNIFE_NEAR : WEIRD_NEAR;
        let best = null, bd = r * r;
        for (const it of items) {
          if (it.tgt.dirt <= 0) continue;
          const dx = it.w.x - me.x, dz = it.w.z - me.z, d2 = dx * dx + dz * dz;
          if (d2 < bd) { bd = d2; best = it; }
        }
        return !best ? null : knife ? weirdKnifePrompt(best.w, hbtn) : weirdPrompt(best.w, btn);
      },
      tick(dt) {
        if (salute) {
          const { mesh } = salute;
          const u = Math.min(1, (salute.time += dt) / .82);
          const hop = u === 1 ? 0 : Math.sin(u * 2 * Math.PI);
          mesh.position.y = Math.abs(hop) * .16;
          mesh.rotation.x = hop * .19;
          mesh.updateMatrix();
          if (u === 1) salute = null;
        }
        const me = ctx.me, on = me.pitch < BOOTS.SHOW_DOWN && ctx.crew()?.phase === 'shift' && ctx.playing() && !ctx.driving() && me.down <= 0 && !me.diving;
        if (on || myBoots[0].visible) showBoots(on, me);
      },
    };
  },
};
