// Wave 4 (report lane): the leader badges over a crewmate's head (the rules: badgerules.js). One shared atlas texture
// (every badge's icon on a soft gold glow, the owner's cosmetic "bonus"), drawn once; each badge a SpriteMaterial over
// it. A row of MAX_SHOWN sprites per mate, made once; set() only touches them when that Rat's badges change. Nothing
// per frame, no allocation after the first call.
import * as THREE from 'three';
import { BADGES, MAX_SHOWN, CROWN } from './badgerules.js';

// fb4 answers: the crown (badgerules crownOf) is one more cell on the same atlas, shown first in the row.
const CELLS = [...BADGES.map(b => ({ id: b.id, icon: b.icon })), { id: 'crown', icon: CROWN }];

const CELL = 64, SIZE = 0.34, GAP = 0.04;
let mats = null;
function materials() {
  if (mats) return mats;
  const n = CELLS.length, c = document.createElement('canvas');
  c.width = CELL * n; c.height = CELL;
  const x = c.getContext('2d');
  x.textAlign = 'center'; x.textBaseline = 'middle';
  CELLS.forEach((b, i) => {
    const cx = i * CELL + CELL / 2, cy = CELL / 2;
    const g = x.createRadialGradient(cx, cy, 4, cx, cy, CELL / 2);
    g.addColorStop(0, 'rgba(255, 214, 102, 0.95)'); g.addColorStop(0.55, 'rgba(255, 179, 71, 0.55)'); g.addColorStop(1, 'rgba(255, 179, 71, 0)');
    x.fillStyle = g; x.fillRect(i * CELL, 0, CELL, CELL);
    x.font = '38px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    x.fillText(b.icon, cx, cy + 2);
  });
  const tex = new THREE.CanvasTexture(c);
  mats = new Map(CELLS.map((b, i) => {
    const t = tex.clone();   // shares the canvas (one Source, one upload); only the window differs
    t.repeat.set(1 / n, 1); t.offset.set(i / n, 0);
    return [b.id, new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })];
  }));
  return mats;
}

// A mate's badge row: add `group` above their name tag; set(ids) with badgerules.js rowOf (the crown, then BADGES order).
export function createBadgeRow() {
  const group = new THREE.Group(), sprites = [];
  let key = '';
  for (let i = 0; i < MAX_SHOWN; i++) {
    const s = new THREE.Sprite();
    s.scale.set(SIZE, SIZE, 1); s.renderOrder = 10; s.visible = false;
    group.add(s); sprites.push(s);
  }
  return {
    group,
    set(ids) {
      const k = ids.join(',');
      if (k === key) return;
      key = k;
      const m = materials(), shown = Math.min(MAX_SHOWN, ids.length), w = shown * SIZE + (shown - 1) * GAP;
      sprites.forEach((s, i) => {
        s.visible = i < shown;
        if (i < shown) { s.material = m.get(ids[i]); s.position.x = -w / 2 + SIZE / 2 + i * (SIZE + GAP); }
      });
    },
  };
}
