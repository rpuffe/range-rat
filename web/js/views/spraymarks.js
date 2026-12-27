// fb4-spray: everything that needs spraying, marked one way at every venue (rules: web/js/dirtrules.js).
//   In the world: a cyan drop floats over each dirty thing (a yellow arrow over a sprayed County hazard: bag it), with a
//     pulsing ring on the ground under it. The drops are ONE THREE.Points (one draw call, a two-icon atlas, a near-constant
//     screen size); the rings are ONE InstancedMesh (one draw call). Both stay on Low: two draws are the whole cost, and the
//     Xbox (which runs Low) is where the owner plays.
//   On screen: one HUD line, bottom left: "➤ 3 TO SPRAY", its arrow turned toward the nearest one. During the County's
//     Inspection Hour the line is "➤ INSPECTION 0:45 · 3 HAZARDS", its arrow toward his patch. Written only on change.
//   Newly dirty (after the first few seconds of a shift): one feed line, rate-limited (dirtrules.js noteDue).
//   Clean: the ring bursts outward and fades (one pooled mesh), where the marker was.
// Xbox: the list is rebuilt 5 times a second into reused slots (no allocation); the buffers upload only when the list
// changed; per frame only two uniforms (the pulse) and a parked cart's marker check.
import * as THREE from 'three';
import { FIXTURE_BY_ID } from '../sim.js';
import { fixtureBuilt } from '../bays.js';
import { WASH_TARGETS } from '../washtargets.js';
import { createHudSet } from '../hudset.js';
import { DIRT, KIND, iconOf, ICON_HEX, collectDirty, countLabel, inspectLabel, hazardsIn, noteText, noteDue } from '../dirtrules.js';

const CSS = `#spraycount { position: absolute; left: var(--hud-x); bottom: calc(var(--hud-y) + 2.2em); font-size: 0.95em; font-weight: 800;
  letter-spacing: 0.06em; color: #e6fbff; background: rgba(8, 60, 80, 0.72); border: 2px solid #3fd8ff; padding: 0.3em 0.8em 0.3em 0.55em;
  border-radius: 1.2em; text-shadow: 0 0.06em 0.2em #000a; display: flex; align-items: center; gap: 0.45em; pointer-events: none; }
#spraycount.hidden { display: none; }
#spraycount.insp { background: rgba(80, 56, 8, 0.78); border-color: #ffd23f; color: #fff6d8; }
#spraycount i { font-style: normal; display: inline-block; color: #3fd8ff; }
#spraycount.insp i { color: #ffd23f; }`;

// The two icons, side by side in one 128x64 canvas: a water drop in a ring (spray it), a down arrow in a ring (bag it).
function atlas() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  for (let i = 0; i < 2; i++) {
    const ox = i * 64;
    g.beginPath(); g.arc(ox + 32, 32, 27, 0, Math.PI * 2); g.fillStyle = 'rgba(10,20,28,0.78)'; g.fill();
    g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#fff'; g.beginPath();
    if (i === 0) { g.moveTo(ox + 32, 11); g.bezierCurveTo(ox + 40, 24, ox + 46, 31, ox + 46, 39); g.arc(ox + 32, 39, 14, 0, Math.PI); g.bezierCurveTo(ox + 18, 31, ox + 24, 24, ox + 32, 11); }
    else { g.rect(ox + 26, 12, 12, 20); g.moveTo(ox + 16, 30); g.lineTo(ox + 48, 30); g.lineTo(ox + 32, 50); g.closePath(); }
    g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return t;
}

const VERT = `attribute float aIcon; attribute vec3 aColor; uniform float uPx; uniform float uPulse;
varying float vIcon; varying vec3 vColor;
void main() {
  vIcon = aIcon; vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uPx * uPulse * clamp(12.0 / max(0.1, -mv.z), 0.75, 1.5);
}`;
const FRAG = `uniform sampler2D uMap; varying float vIcon; varying vec3 vColor;
void main() {
  vec4 t = texture2D(uMap, vec2((gl_PointCoord.x + vIcon) * 0.5, 1.0 - gl_PointCoord.y));
  if (t.a < 0.05) discard;
  gl_FragColor = vec4(mix(vec3(0.04, 0.08, 0.11), vColor, t.r), t.a);
}`;

export default {
  id: 'spraymarks',
  venue: 0,
  create(ctx) {
    const N = DIRT.MAX, root = new THREE.Group(); root.name = 'spraymarks'; ctx.scene.add(root);
    // ---- the drops: one Points ----
    const pos = new Float32Array(N * 3), icon = new Float32Array(N), col = new Float32Array(N * 3);
    const pgeo = new THREE.BufferGeometry();
    pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pgeo.setAttribute('aIcon', new THREE.BufferAttribute(icon, 1));
    pgeo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    pgeo.setDrawRange(0, 0);
    const pmat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      uniforms: { uMap: { value: atlas() }, uPx: { value: 40 }, uPulse: { value: 1 } } });
    const drops = new THREE.Points(pgeo, pmat); drops.frustumCulled = false; drops.renderOrder = 6; root.add(drops);
    const buf = new THREE.Vector2();
    drops.onBeforeRender = r => { r.getDrawingBufferSize(buf); pmat.uniforms.uPx.value = Math.max(20, buf.y * 0.05); };   // 5 % of the picture's height (3.75 % far off)
    const iconCol = ICON_HEX.map(h => new THREE.Color(h));
    // ---- the rings: one InstancedMesh ----
    const rmat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), rmat, N);
    rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    rings.count = 0; rings.frustumCulled = false; rings.renderOrder = 2; root.add(rings);
    const m4 = new THREE.Matrix4();
    // ---- the clean burst: two pooled rings ----
    const bursts = [0, 1].map(() => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9bf7ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
      m.visible = false; m.renderOrder = 3; m.frustumCulled = false; root.add(m); return { m, t: 0, r: 1 };
    });
    let burstNext = 0;
    function burst(x, z, r) {
      const b = bursts[burstNext++ % bursts.length];
      b.m.position.set(x, 0.12, z); b.t = 0; b.r = r; b.m.visible = true;
    }
    // ---- the HUD line ----
    const H = createHudSet();
    let el = null, arrow = null, label = null;
    function dom() {
      if (el || typeof document === 'undefined') return el;
      const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
      el = document.createElement('div'); el.id = 'spraycount'; el.className = 'hidden'; el.setAttribute('aria-live', 'polite');
      arrow = document.createElement('i'); arrow.textContent = '➤'; label = document.createElement('span');
      el.append(arrow, label);
      (document.getElementById('hud') ?? document.body).append(el);
      return el;
    }

    // ---- the list ----
    const slots = [], marked = new Set(), keep = new Set(), where = new Map();   // key -> { x, z, r } (the clean burst's spot)
    const carts = [], src = { fixtures: null, built: id => fixtureBuilt(id, ctx.crew()?.nMats ?? 10), fixturePos: FIXTURE_BY_ID, carts, weird: WASH_TARGETS, balls: null, county: false };
    let n = 0, acc = DIRT.EVERY, quietUntil = 0, phaseKey = '', lastN = -1, matDay = null, t = 0, on = true;
    const gate = { last: -Infinity, lastHaz: -Infinity };
    const lastKey = new Array(N), lastKind = new Array(N), lastX = new Float32Array(N), lastZ = new Float32Array(N);
    const cartPos = i => ctx.cartViews?.[i]?.pose ?? null;

    function rebuild() {
      const s = ctx.crew();
      const live = !!s && s.phase === 'shift' && ctx.playing?.() !== false;
      // A new shift or venue: start over silently (the morning's mud is not news).
      const pk = s ? `${s.day}|${s.venue}|${s.endless ? 1 : 0}|${s.phase}` : '';
      if (pk !== phaseKey) { phaseKey = pk; marked.clear(); where.clear(); quietUntil = t + DIRT.QUIET; }
      if (!live && s?.phase === 'shift') { n = 0; upload(); hud(s, false); return; }   // a menu is up: what was dirty is still known
      if (!live) { n = 0; } else {
        src.fixtures = s.fixtures ?? null;
        const list = s.carts ?? (s.cart ? [s.cart] : []);
        carts.length = list.length;
        for (let i = 0; i < list.length; i++) {
          const c = carts[i] ?? (carts[i] = { mud: 0, x: NaN, z: NaN }), P = cartPos(i) ?? list[i];
          c.mud = list[i]?.mud ?? 0; c.x = P?.x ?? NaN; c.z = P?.z ?? NaN;
        }
        src.county = s.venue === 4 && !s.endless; src.balls = src.county ? ctx.balls?.()?.values() : null;
        n = collectDirty(src, marked, slots);
      }
      // What came and went.
      keep.clear();
      let fresh = 0, freshKind = null, freshKey = null, freshHaz = false;
      for (let i = 0; i < n; i++) {
        const k = slots[i].key; keep.add(k);
        if (!marked.has(k)) { const kd = slots[i].kind; if (kd !== KIND.WEIRD && kd !== KIND.WET) { fresh++; freshKind = kd; freshKey = k; if (kd === KIND.HAZ) freshHaz = true; } }
        const w = where.get(k); if (w) { w.x = slots[i].x; w.z = slots[i].z; w.r = slots[i].r; } else where.set(k, { x: slots[i].x, z: slots[i].z, r: slots[i].r });
      }
      for (const k of marked) if (!keep.has(k)) {
        const w = where.get(k);
        if (w && live) burst(w.x, w.z, w.r);   // cleaned (or bagged): the burst
        where.delete(k);
      }
      marked.clear(); for (const k of keep) marked.add(k);
      if (fresh && live && t >= quietUntil && noteDue(gate, t, freshHaz && fresh === 1)) {
        const mat = fresh === 1 && freshKind === KIND.FIX && /^mat/.test(freshKey), today = ctx.crew()?.day;
        const line = mat && matDay === today ? null : noteText(freshKind, freshKey, fresh);   // one muddy mat: said once a shift
        if (mat) matDay = today;
        if (line) ctx.feed?.(line, '#9bf0ff');
      }
      upload();
      hud(s, live);
    }

    // The buffers, only when the list changed (keys, kinds, positions to 5 cm; compared slot by slot, no allocation).
    function upload() {
      let same = n === lastN;
      for (let i = 0; i < n; i++) {
        const s = slots[i];
        if (same && lastKey[i] === s.key && lastKind[i] === s.kind && Math.abs(lastX[i] - s.x) < 0.05 && Math.abs(lastZ[i] - s.z) < 0.05) continue;
        same = false; lastKey[i] = s.key; lastKind[i] = s.kind; lastX[i] = s.x; lastZ[i] = s.z;
      }
      if (same) return;
      lastN = n;
      for (let i = 0; i < n; i++) {
        const s = slots[i], ic = iconOf(s.kind), c = iconCol[ic];
        pos[i * 3] = s.x; pos[i * 3 + 1] = s.y; pos[i * 3 + 2] = s.z; icon[i] = ic;
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
        m4.makeScale(s.r, 1, s.r).setPosition(s.x, 0.07, s.z); rings.setMatrixAt(i, m4); rings.setColorAt(i, c);
      }
      pgeo.setDrawRange(0, n);
      pgeo.attributes.position.needsUpdate = pgeo.attributes.aIcon.needsUpdate = pgeo.attributes.aColor.needsUpdate = true;
      rings.count = n; rings.instanceMatrix.needsUpdate = true; if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    }
    let target = null;   // the nearest marked thing (or the inspector's patch): the HUD arrow points at it
    function hud(s, live) {
      if (!dom()) return;
      const ins = live && s.venue === 4 ? s.mods?.county?.inspect ?? null : null;
      const boots = live && (ctx.me?.grime ?? 0) >= DIRT.BOOTS_ON;
      const text = ins ? inspectLabel(ins.t, hazardsIn(ins, ctx.balls?.()?.values())) : live ? countLabel(n, boots) : null;
      H.cls(el, 'hidden', !text || !on);
      H.cls(el, 'insp', !!ins);
      if (!text) { target = null; return; }
      H.text(label, text);
      if (ins) target = ins;
      else {
        let best = null, bd = Infinity; const mx = ctx.me?.x ?? 0, mz = ctx.me?.z ?? 0;
        for (let i = 0; i < n; i++) { const d = Math.hypot(slots[i].x - mx, slots[i].z - mz); if (d < bd) { bd = d; best = slots[i]; } }
        target = best;
      }
      H.style(arrow, 'visibility', target ? '' : 'hidden');
      turnArrow();
    }
    function turnArrow() {
      if (!target || !arrow) return;
      const me = ctx.me; if (!me) return;
      let rel = Math.atan2(-(target.x - me.x), -(target.z - me.z)) - (me.yaw ?? 0);
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      // '➤' points right; 0 rel = straight ahead = up on screen: -90°. Turned in 15° steps (writes only on a change).
      const deg = Math.round((-rel * 180 / Math.PI - 90) / 15) * 15;
      H.style(arrow, 'transform', `rotate(${deg}deg)`);
    }

    return {
      show(v) { on = v; root.visible = v; if (el) H.cls(el, 'hidden', true); },
      tick(dt) {
        t += dt;
        if ((acc += dt) >= DIRT.EVERY) { acc = 0; rebuild(); }
        else turnArrow();
        if (!n && !bursts[0].m.visible && !bursts[1].m.visible) return;
        // A cart that moves takes its marker along (the only marker that moves; everything else stands still).
        let moved = false;
        for (let i = 0; i < n; i++) {
          const s = slots[i]; if (s.cart < 0) continue;
          const P = cartPos(s.cart); if (!P || (Math.abs(P.x - s.x) < 0.05 && Math.abs(P.z - s.z) < 0.05)) continue;
          s.x = P.x; s.z = P.z; pos[i * 3] = P.x; pos[i * 3 + 2] = P.z; m4.makeScale(s.r, 1, s.r).setPosition(P.x, 0.07, P.z); rings.setMatrixAt(i, m4); moved = true;
        }
        if (moved) { pgeo.attributes.position.needsUpdate = true; rings.instanceMatrix.needsUpdate = true; }
        const k = 0.5 + 0.5 * Math.sin(t * 4);
        pmat.uniforms.uPulse.value = 0.92 + 0.16 * k;
        rmat.opacity = 0.35 + 0.45 * k;
        for (const b of bursts) {
          if (!b.m.visible) continue;
          b.t += dt; const u = b.t / 0.6;
          if (u >= 1) { b.m.visible = false; continue; }
          const sc = b.r * (1 + 1.6 * u); b.m.scale.set(sc, 1, sc); b.m.material.opacity = 0.9 * (1 - u);
        }
      },
    };
  },
};
