// The perf lane: when may two meshes share one merged draw (staticmerge.js)? Pure, so test/staticmerge.test.mjs pins it.
// Meshes with equal keys can share one material and one draw.
export function matKey(m) {
  if (!m) return null;
  const c = m.color?.getHexString?.() ?? '', e = m.emissive?.getHexString?.() ?? '';
  return [m.type, c, e, m.map?.uuid ?? '', m.transparent ? 1 : 0, m.opacity, m.side, m.vertexColors ? 1 : 0, m.alphaTest ?? 0,
    m.polygonOffset ? `${m.polygonOffsetFactor},${m.polygonOffsetUnits}` : '', m.depthWrite ? 1 : 0, m.depthTest ? 1 : 0,
    m.wireframe ? 1 : 0, m.fog ? 1 : 0, Object.hasOwn(m, 'onBeforeCompile') || Object.hasOwn(m, 'customProgramCacheKey') ? m.uuid : ''].join('|');   // a patched shader never merges
}
export const attrKey = g => (g.index ? 'i:' : 'n:') + Object.keys(g.attributes).sort().join(',') + '|' + Object.keys(g.morphAttributes ?? {}).length;

