// Build what's missing #4 (design/models-pilot.md): "Gary's mats are never named" (scorecard, round 11 open list).
// Pure rules for the clipboard markers garymarks.js stands by the mats Gary will inspect: which mats, and whether each
// would pass right now. No THREE, no DOM: unit-tested.
import { GARY, LINE } from './sim.js';

// gary: the snapshot's gary ({ phase, to, mats?, nAct? }); fixtures: { mat0: mud, ... }; nMats: the bays that exist.
// → [{ i, id, x, pass }] while his mats are still ahead of him (the warn, or driving to the sign or the mats), else [].
// Solo he checks his two named mats (gary.mats); with a crew, every mat in play (gary.nAct, else nMats).
export function garyMarks(gary, fixtures = {}, nMats = 10) {
  if (!gary || (gary.phase !== 'warn' && gary.phase !== 'drive')) return [];
  if (gary.phase === 'drive' && gary.to && gary.to !== 'sign' && gary.to !== 'mats') return [];   // he's past the mats
  const ids = Array.isArray(gary.mats) && gary.mats.length ? gary.mats
    : Array.from({ length: Math.max(0, gary.nAct ?? nMats) }, (_, i) => 'mat' + i);
  return ids.map(id => {
    const i = +id.slice(3), at = LINE[i];
    return at ? { i, id, x: at.x, pass: (fixtures[id] ?? 0) <= GARY.CLEAN } : null;
  }).filter(Boolean);
}
