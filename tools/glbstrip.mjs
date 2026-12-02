// Strip a .glb down to what the game uses (plain Node, no dependencies; never Python or Blender):
//   node tools/glbstrip.mjs in.glb out.glb
// The character models ship with baked animation clips; the game drives their bones from its own pose code
// (web/js/people.js + rigmodel.js), so the clips are dead weight. This drops `animations`, then every accessor and
// bufferView nothing else references, and repacks the BIN chunk. Meshes, skins, materials and textures are untouched.
import { readFileSync, writeFileSync } from 'node:fs';

export function stripGlb(buf) {
  const jl = buf.readUInt32LE(12);
  const j = JSON.parse(buf.subarray(20, 20 + jl).toString());
  const binStart = 20 + jl + 8, bin = buf.subarray(binStart, binStart + buf.readUInt32LE(20 + jl));
  delete j.animations;
  // accessors still referenced
  const keepAcc = new Set();
  for (const m of j.meshes ?? []) for (const p of m.primitives) {
    for (const a of Object.values(p.attributes)) keepAcc.add(a);
    if (p.indices != null) keepAcc.add(p.indices);
    for (const t of p.targets ?? []) for (const a of Object.values(t)) keepAcc.add(a);
  }
  for (const s of j.skins ?? []) if (s.inverseBindMatrices != null) keepAcc.add(s.inverseBindMatrices);
  const accMap = new Map(); const accessors = [];
  [...keepAcc].sort((a, b) => a - b).forEach(i => { accMap.set(i, accessors.length); accessors.push({ ...j.accessors[i] }); });
  // bufferViews still referenced (by kept accessors and images)
  const keepBv = new Set();
  accessors.forEach(a => { if (a.bufferView != null) keepBv.add(a.bufferView); });
  (j.images ?? []).forEach(im => { if (im.bufferView != null) keepBv.add(im.bufferView); });
  const bvMap = new Map(); const bufferViews = []; const chunks = []; let off = 0;
  [...keepBv].sort((a, b) => a - b).forEach(i => {
    const v = j.bufferViews[i], data = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
    const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; }
    bvMap.set(i, bufferViews.length); bufferViews.push({ ...v, byteOffset: off }); chunks.push(Buffer.from(data)); off += data.length;
  });
  accessors.forEach(a => { if (a.bufferView != null) a.bufferView = bvMap.get(a.bufferView); });
  for (const m of j.meshes ?? []) for (const p of m.primitives) {
    for (const k of Object.keys(p.attributes)) p.attributes[k] = accMap.get(p.attributes[k]);
    if (p.indices != null) p.indices = accMap.get(p.indices);
  }
  for (const s of j.skins ?? []) if (s.inverseBindMatrices != null) s.inverseBindMatrices = accMap.get(s.inverseBindMatrices);
  (j.images ?? []).forEach(im => { if (im.bufferView != null) im.bufferView = bvMap.get(im.bufferView); });
  j.accessors = accessors; j.bufferViews = bufferViews;
  const tail = (4 - (off % 4)) % 4; if (tail) { chunks.push(Buffer.alloc(tail)); off += tail; }
  j.buffers = [{ byteLength: off }];
  const body = Buffer.concat(chunks);
  let json = Buffer.from(JSON.stringify(j)); json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(json.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(body.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  const out = Buffer.concat([head, jh, json, bh, body]); out.writeUInt32LE(out.length, 8);
  return out;
}

if (process.argv[1] && process.argv[1].endsWith('glbstrip.mjs') && process.argv[2]) {
  const out = stripGlb(readFileSync(process.argv[2]));
  writeFileSync(process.argv[3], out);
  console.log(`${process.argv[2]} → ${process.argv[3]}: ${out.length} bytes`);
}
