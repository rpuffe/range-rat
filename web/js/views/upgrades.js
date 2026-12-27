// Owner wave 3 (the `vis` lane, design/fb3-vis.md): the upgrades that act on the range but had nothing to see, and the
// purchase reveal. The rules (what each tier shows, where the beacon goes, the line) are in upgradevis.js.
//
// Built the old way (spruce.js, garageview.js): each tier's props build ONCE, the first time the crew owns it, as ONE
// merged vertex-coloured mesh (boxmerge.js) plus, when it has words, ONE mesh of label quads on a shared canvas atlas.
// So at most two draw calls a tier, no lights, nothing per frame. A crew that never buys pays nothing.
//   gutters  cyan pipes linking the three greens, cyan collars on the cups and sleeves on the pins, a LINKED GUTTERS sign
//   pond     1 the red FHI tube box on the dock (the shop text always said there was one)   2 a green pump and its hose
//   ads      1 an A-board by the road sign   2 a radio mast behind the lot   3 a RANGE RAT blimp over the far field
//   electric two green chargers at the repair shed        service  a SERVICE PLAN plaque on the shed's post
//   shed     2 an electric peeler by the kitchen   3 a fry conveyor            tether  a winch by the Lift, cable up the tower
//   amen     the Club's bay roof (venues.js setCovered): bare frame until Covered bays is bought
// The beacon: a gold beam and a bobbing arrow over a just-bought thing, for REVEAL.SECS, early in the next shift. It is
// the only thing here that runs per frame, and only while it is up.
import * as THREE from 'three';
import { mergeParts } from '../boxmerge.js';
import { winchParts } from '../lift.js';
import { standParts, aBoardParts, aFace, ABOARD, paintGutters, paintAd, paintLines, FACE_Z } from '../signkit.js';
import { MAP } from '../map.js';
import { TUBE } from '../dive.js';
import { POND } from '../sim.js';
import { SPOTS, REVEAL, revealFor, createRevealQueue } from '../upgradevis.js';
import { trophyNews, trophyLine, TROPHY_AT } from '../trophyrules.js';   // wave 4 (trophy lane): a new trophy in the cabin window
import { cabinTier } from '../cabin.js';

const CYAN = 0x2ad4ff, RED = 0xd23a2a, GREEN = 0x2e9e57, YELLOW = 0xf2c230, STEEL = 0x8b939c, DARK = 0x2a2d33, WHITE = 0xf4f1e8;

// The label atlas: one row per label (text, background, ink). LINKED GUTTERS and the A-board are pictures (signkit.js), two and four rows high.
const LABELS = [
  ['LINKED GUTTERS', '#1590c0', '#ffffff', 2],
  ['FHI · BALL TUBE', '#c0392b', '#fff8ec'],
  ['POND PUMP', '#1d7a43', '#ffffff'],
  ['HIT MORE BALLS!', '#fbf1dc', '#16604f', 4],
  ['98.7 THE RAT · ON AIR', '#22262c', '#ffd34a'],
  ['RANGE RAT', '#1e5fa8', '#ffffff'],
  ['EV CHARGE', '#1d7a43', '#ffffff'],
  ['SERVICE PLAN ✓', '#1d7a43', '#ffffff'],
  ['AUTO-PEELER', '#3a3f46', '#f2c230'],
  ['FRY CONVEYOR', '#3a3f46', '#f2c230'],
  ['TETHER WINCH', '#1a1a1a', '#f2c230'],
];
const L = Object.fromEntries(['GUTTERS', 'TUBE', 'PUMP', 'AD', 'RADIO', 'BLIMP', 'CHARGE', 'SERVICE', 'PEELER', 'CONVEYOR', 'WINCH'].map((k, i) => [k, i]));

const ROWS = LABELS.reduce((n, l) => n + (l[3] ?? 1), 0), ROW0 = LABELS.map((_, i) => LABELS.slice(0, i).reduce((n, l) => n + (l[3] ?? 1), 0));

function atlas(low) {
  const row = low ? 32 : 64, W = row * 8, H = row * ROWS;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  LABELS.forEach(([text, bg, ink], i) => {
    const y = ROW0[i] * row;
    if (i === L.GUTTERS) { paintGutters(g, y, W, 2 * row); return; }
    if (i === L.AD) { paintAd(g, y, W, 4 * row); return; }
    g.fillStyle = bg; g.fillRect(0, y, W, row);
    g.strokeStyle = ink; g.lineWidth = Math.max(2, row / 16); g.strokeRect(g.lineWidth, y + g.lineWidth, W - 2 * g.lineWidth, row - 2 * g.lineWidth);
    paintLines(g, W, [[text, y + row / 2 + 1, Math.round(row * 0.56), ink]]);
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 2;
  return tex;
}

// Label quads in one geometry: [row, x, y, z, w, h, yaw, tilt]. yaw 0 faces +z (toward the road); Math.PI faces -z (the field).
// tilt: how far its top leans back.
function labelGeo(list) {
  const pos = [], uv = [], idx = [];
  list.forEach(([row, x, y, z, w, h, yaw, tilt = 0], k) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), v0 = 1 - (ROW0[row] + (LABELS[row][3] ?? 1)) / ROWS, v1 = 1 - ROW0[row] / ROWS;
    for (const [lx, ly, u, v] of [[-w / 2, -h / 2, 0, v0], [w / 2, -h / 2, 1, v0], [w / 2, h / 2, 1, v1], [-w / 2, h / 2, 0, v1]]) {
      const back = ly * Math.sin(tilt);
      pos.push(x + lx * c - back * s, y + ly * Math.cos(tilt), z - lx * s - back * c); uv.push(u, v);
    }
    const o = k * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); return geo;
}

// A cylinder part from a to b (world points), radius r.
function rod(a, b, r, color, seg = 8) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz) || 1;
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
  g.applyQuaternion(q);
  return { g, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, color };
}
const B = (w, h, d, x, y, z, color, o = {}) => ({ w, h, d, x, y, z, color, ...o });
const G = (g, x, y, z, color, o = {}) => ({ g, x, y, z, color, ...o });

// What each (row, tier) builds: { parts: [...mergeParts parts], labels: [...labelGeo rows] }.
const BUILD = {
  'gutters:1'(low) {
    const parts = [], labels = [], bw = MAP.BOWLS;
    for (let i = 0; i + 1 < bw.length; i++) parts.push(rod({ x: bw[i].x, y: 0.3, z: bw[i].z }, { x: bw[i + 1].x, y: 0.3, z: bw[i + 1].z }, 0.32, CYAN));
    for (const b of bw) {
      parts.push(G(new THREE.TorusGeometry(b.cup * 1.45, 0.16, 6, 20), b.x, 0.14, b.z, CYAN, { rx: Math.PI / 2 }));
      parts.push(G(new THREE.CylinderGeometry(0.34, 0.34, 2.6, 10), b.x, 1.3, b.z, CYAN));   // a sleeve on the 10 m pin: reads from the bays
    }
    const s = SPOTS.GUTTER_SIGN;
    parts.push(...standParts({ w: 3.2, h: 0.8, y: 1.7, low }).map(p => ({ ...p, x: (p.x ?? 0) + s.x, z: s.z })));
    for (const k of [1, -1]) labels.push([L.GUTTERS, s.x, 1.7, s.z + k * FACE_Z, 3.2, 0.8, k > 0 ? 0 : Math.PI]);   // read from the bays and from downrange
    return { parts, labels };
  },
  'pond:1'() {
    const b = TUBE.BOX, y0 = 0.33;
    return { parts: [
      B(0.7, 0.9, 0.55, b.x, y0 + 0.45, b.z, RED), B(0.5, 0.2, 0.05, b.x, y0 + 0.3, b.z + 0.28, DARK),   // the box and its feed mouth
      B(0.74, 0.06, 0.59, b.x, y0 + 0.92, b.z, YELLOW),
      rod({ x: b.x, y: y0 + 0.2, z: b.z - 0.25 }, { x: b.x, y: -0.6, z: b.z - 0.9 }, 0.1, RED),         // the tube, down off the dock
    ], labels: [[L.TUBE, b.x, y0 + 0.68, b.z + 0.29, 0.66, 0.17, 0]] };
  },
  'pond:2'() {
    const p = SPOTS.PUMP, y0 = 0.33;
    return { parts: [
      B(0.62, 0.5, 0.5, p.x, y0 + 0.25, p.z, GREEN), G(new THREE.CylinderGeometry(0.18, 0.18, 0.5, 10), p.x, y0 + 0.62, p.z, STEEL, { rz: Math.PI / 2 }),
      rod({ x: p.x, y: y0 + 0.3, z: p.z - 0.25 }, { x: p.x - 0.2, y: -1.2, z: POND.DOCK.z - 3 }, 0.07, DARK),   // the hose, down into the pond
    ], labels: [[L.PUMP, p.x, y0 + 0.25, p.z + 0.26, 0.56, 0.14, 0]] };
  },
  'ads:1'(low) {
    const a = SPOTS.AD_BOARD;
    return { parts: aBoardParts(low).map(p => ({ ...p, x: (p.x ?? 0) + a.x, z: (p.z ?? 0) + a.z })),
      labels: [-1, 1].map(s => { const f = aFace(s); return [L.AD, a.x, f.y, a.z + f.z, ABOARD.W, ABOARD.H, s > 0 ? 0 : Math.PI, f.tilt]; }) };
  },
  'ads:2'() {
    const m = SPOTS.MAST, parts = [B(2.2, 2.0, 2.2, m.x, 1.0, m.z + 2, STEEL)];
    for (let i = 0; i < 6; i++) parts.push(B(0.42 - i * 0.04, 3, 0.42 - i * 0.04, m.x, 1.5 + i * 3, m.z, i % 2 ? WHITE : RED));
    parts.push(G(new THREE.SphereGeometry(0.35, 8, 6), m.x, 18.3, m.z, 0xff2a2a));
    for (const [dx, dz] of [[-4, -4], [4, -4], [0, 5]]) parts.push(rod({ x: m.x, y: 14, z: m.z }, { x: m.x + dx, y: 0, z: m.z + dz }, 0.025, DARK, 4));   // guy wires
    return { parts, labels: [[L.RADIO, m.x, 1.5, m.z + 0.88, 2.0, 0.4, Math.PI]] };
  },
  'ads:3'() {
    const b = SPOTS.BLIMP;
    return { parts: [
      G(new THREE.SphereGeometry(1, 18, 10).scale(15, 5.5, 5.5), b.x, b.y, b.z, 0xd8dde3),
      G(new THREE.CylinderGeometry(5.0, 5.0, 1.6, 18, 1, true), b.x + 6.5, b.y, b.z, RED, { rz: Math.PI / 2 }),
      B(4, 1.5, 1.9, b.x + 1, b.y - 5.9, b.z, DARK),                                       // the gondola
      B(4, 0.25, 7.2, b.x - 13, b.y, b.z, RED), B(4, 7.2, 0.25, b.x - 13, b.y, b.z, RED),   // the tail fins
    ], labels: [[L.BLIMP, b.x - 1, b.y + 0.5, b.z + 5.7, 15, 3.4, 0], [L.BLIMP, b.x - 1, b.y + 0.5, b.z - 5.7, 15, 3.4, Math.PI]] };
  },
  'electric:1'() {
    const parts = [], labels = [];
    for (const c of SPOTS.CHARGERS) {
      parts.push(B(0.55, 0.1, 0.45, c.x, 0.05, c.z, DARK), B(0.42, 1.6, 0.3, c.x, 0.85, c.z, WHITE), B(0.32, 0.5, 0.02, c.x, 1.0, c.z - 0.16, GREEN));
      parts.push(G(new THREE.TorusGeometry(0.16, 0.035, 5, 12), c.x + 0.24, 0.75, c.z, DARK, { ry: Math.PI / 2 }));
      labels.push([L.CHARGE, c.x, 1.45, c.z - 0.161, 0.4, 0.12, Math.PI]);
    }
    return { parts, labels };
  },
  'service:1'() {
    const p = SPOTS.PLAQUE;
    return { parts: [B(1.45, 0.42, 0.05, p.x, p.y, p.z + 0.04, WHITE)], labels: [[L.SERVICE, p.x, p.y, p.z, 1.35, 0.34, Math.PI]] };
  },
  'shed:2'() {
    const p = SPOTS.PEELER;
    return { parts: [
      B(0.8, 0.9, 0.7, p.x, 0.45, p.z, STEEL), G(new THREE.CylinderGeometry(0.42, 0.18, 0.5, 8), p.x, 1.15, p.z, 0x9aa2ab),
      G(new THREE.SphereGeometry(0.12, 6, 5), p.x - 0.12, 1.42, p.z, 0xb08a52), G(new THREE.SphereGeometry(0.12, 6, 5), p.x + 0.1, 1.44, p.z + 0.08, 0xb08a52),
      B(0.3, 0.08, 0.5, p.x, 0.7, p.z - 0.5, STEEL, { rx: -0.4 }),
    ], labels: [[L.PEELER, p.x, 0.32, p.z - 0.36, 0.72, 0.18, Math.PI]] };
  },
  'shed:3'() {
    const p = SPOTS.CONVEYOR, parts = [B(0.62, 0.08, 2.0, p.x, 0.95, p.z, DARK), B(0.7, 0.12, 2.0, p.x, 0.9, p.z, YELLOW)];
    for (const dz of [-0.85, 0.85]) for (const dx of [-0.28, 0.28]) parts.push(B(0.06, 0.9, 0.06, p.x + dx, 0.45, p.z + dz, STEEL));
    for (const dz of [-0.6, 0, 0.6]) parts.push(B(0.3, 0.22, 0.22, p.x, 1.1, p.z + dz, RED), B(0.24, 0.1, 0.16, p.x, 1.26, p.z + dz, YELLOW));
    parts.push(B(0.76, 0.22, 0.03, p.x, 0.62, p.z - 1.03, DARK));
    return { parts, labels: [[L.CONVEYOR, p.x, 0.62, p.z - 1.05, 0.72, 0.18, Math.PI]] };
  },
  'tether:1'() {
    const w = SPOTS.WINCH;
    return { parts: winchParts(w, MAP.LIFT), labels: [[L.WINCH, w.x, 0.32, w.z - 0.56, 1.2, 0.26, Math.PI]] };
  },
};

// Which built pieces show for this snapshot. -> Set of 'row:tier' keys.
function wanted(s) {
  const up = s?.up ?? {}, v = s?.venue ?? 0, e = !!s?.endless, out = new Set();
  const has = (id, t) => (up[id] ?? 0) >= t;
  if (has('gutters', 1) && (e || v >= MAP.BOWLS_FROM)) out.add('gutters:1');
  if (s?.pond?.unlocked) { if (has('pond', 1)) out.add('pond:1'); if (has('pond', 2)) out.add('pond:2'); }
  for (let t = 1; t <= 3; t++) if (has('ads', t)) out.add('ads:' + t);
  if (has('electric', 1) && (e || v >= 1)) out.add('electric:1');
  if (has('service', 1) && (e || v >= 1)) out.add('service:1');
  if (has('shed', 2)) out.add('shed:2');
  if (has('shed', 3)) out.add('shed:3');
  if (has('tether', 1) && (e || v >= MAP.LIFT.FROM)) out.add('tether:1');
  return out;
}

export default {
  id: 'upgrades',
  venue: 0,
  create(ctx) {
    const low = !!ctx.perf?.low;
    const root = new THREE.Group(); root.name = 'upgrades'; ctx.scene.add(root);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    let labelMat = null;
    const built = new Map();   // 'row:tier' -> Group
    const build = key => {
      const { parts, labels } = BUILD[key](low);
      const g = new THREE.Group(); g.name = 'upgrades.' + key;
      const m = new THREE.Mesh(mergeParts(parts), mat); m.castShadow = !low; g.add(m);
      if (labels?.length) {
        labelMat ??= new THREE.MeshBasicMaterial({ map: atlas(low), polygonOffset: true, polygonOffsetFactor: -2 });
        g.add(new THREE.Mesh(labelGeo(labels), labelMat));
      }
      root.add(g); built.set(key, g); return g;
    };
    let key = '', covered = null, on = true;
    const apply = s => {
      const want = wanted(s), k = [...want].sort().join(',');
      if (k === key) return;
      key = k;
      for (const w of want) if (!built.has(w)) build(w);
      for (const [w, g] of built) g.visible = want.has(w);
    };

    // ---- the beacon ----
    const beacon = new THREE.Group(); beacon.name = "upgrades.beacon"; beacon.visible = false; ctx.scene.add(beacon);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.3, 30, 12, 1, true).translate(0, 15, 0), beamMat); beacon.add(beam);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.4, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffd34a })); beacon.add(arrow);
    let beaconT = 0, beaconY = 0, beaconS = 1;
    const queue = createRevealQueue();
    const worldOf = s => ({ venue: s?.venue ?? 0, endless: !!s?.endless, nMats: s?.nMats ?? 10, pondOpen: !!s?.pond?.unlocked });
    // wave 4 (trophy lane): 'trophy' is not a shop row: its beacon goes over the cabin window, its line (level: how many
    // came) goes in the feed, never the centre.
    const reveal = (e, s) => {
      const r = e.id === 'trophy' ? { at: TROPHY_AT, line: null } : revealFor(e.id, e.level, worldOf(s));
      if (!r) return;
      beacon.position.set(r.at.x, 0, r.at.z);
      beaconY = r.at.y; beaconS = r.at.y > 4 ? 2.5 : 1;   // the blimp's beacon is a big one
      arrow.scale.setScalar(beaconS); beam.scale.set(beaconS, 1, beaconS);
      beaconT = REVEAL.SECS; beacon.visible = true;
      ctx.SFX?.ping?.();
      if (r.line) ctx.showMemo?.(r.line, null, 4);
      if (e.id === 'trophy') ctx.feed?.(trophyLine(e.level), '#e8c27a');
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('rr-reveal', { detail: r }));   // fb4-orbit: the star's look up (views/landmarks.js)
    };
    let newsDay = null;   // the day whose trophy news was checked (once a morning)

    // ?debug: shots and checks reveal a tier now (scripts/look-shot.mjs: the headless page runs a few frames a second).
    if (typeof location !== 'undefined' && /[?&]debug/.test(location.search)) window.__upgrades = { queue, reveal: (id, level) => reveal({ id, level }, ctx.crew?.()), get beaconT() { return beaconT; } };

    return {
      show(v) { on = v; root.visible = v; },
      onSnapshot(s) {
        apply(s);
        if (s?.phase === 'shift' && s.day !== newsDay) { newsDay = s.day; const n = trophyNews(s, cabinTier(s.up)); if (n) queue.push('trophy', n, 'shift'); }
        const c = (s?.up?.amen ?? 0) >= 1;
        if (c !== covered && ctx.venues) { covered = c; ctx.venues.covered = c; ctx.venues.setCovered?.(c); }
      },
      onEvent(e) {
        if (e.t === 'buy' && !e.personal && e.id && e.level > 0) queue.push(e.id, e.level, ctx.crew?.()?.phase);
      },
      tick(dt, t) {
        const s = ctx.crew?.();
        const held = !!ctx.screenHeld?.();   // fb4-qa: a story card or the flyover has the screen: the reveal waits for it
        const next = queue.step(dt, s?.phase, held);
        if (next && on) reveal(next, s);
        if (beaconT <= 0) return;
        if (!held) beaconT -= dt;
        if (beaconT <= 0 || s?.phase !== 'shift') { beacon.visible = false; beaconT = 0; return; }
        const fade = Math.min(1, beaconT / 1.2, (REVEAL.SECS - beaconT) / 0.4);
        beamMat.opacity = 0.35 * fade * (0.75 + 0.25 * Math.sin(t * 6));
        arrow.position.y = beaconY + 1.4 * beaconS + Math.sin(t * 4) * 0.35 * beaconS;
        arrow.rotation.y = t * 2;
      },
    };
  },
};
