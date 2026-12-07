'use strict';
// Bakes the open world's parts and props (tools/blender/ow_parts.py -> tools/blender/out/ow_parts.glb) into one binary
// pack the page fetches: assets/ow/parts.bin, and its index assets/ow/parts.json (one entry per mesh: its vertex count,
// bounds, and the byte ranges of its arrays). Quantised as tools/baked-format.cjs does for the other packs: positions
// int16 in the mesh's own bounds, normals int8, colours uint8 RGBA, indices uint16 (uint32 when `wide`). The open world
// keeps a pack of its own so nothing of the old game's (src/game/baked) leaks in.
//   node tools/ow-pack.cjs [glb]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const src = process.argv[2] || path.join(root, 'tools/blender/out/ow_parts.glb');
const outDir = path.join(root, 'assets/ow');

const glb = fs.readFileSync(src);
if (glb.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
let off = 12, json = null, bin = null;
while (off < glb.length) {
  const len = glb.readUInt32LE(off), type = glb.readUInt32LE(off + 4), body = glb.subarray(off + 8, off + 8 + len);
  if (type === 0x4e4f534a) json = JSON.parse(body.toString('utf8')); else if (type === 0x004e4942) bin = body;
  off += 8 + len;
}
const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function read(i) {
  const a = json.accessors[i], v = json.bufferViews[a.bufferView], T = COMP[a.componentType], n = SIZE[a.type];
  const start = (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || n * T.BYTES_PER_ELEMENT;
  const out = new Float64Array(a.count * n);
  const dv = new DataView(bin.buffer, bin.byteOffset);
  const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  const max = { 5121: 255, 5123: 65535, 5120: 127, 5122: 32767 }[a.componentType];
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) {
    let x = dv[get](start + k * stride + c * T.BYTES_PER_ELEMENT, true);
    if (a.normalized && max) x /= max;
    out[k * n + c] = x;
  }
  return out;
}

const parts = [], index = { format: 1, meshes: {} };
let at = 0;
const push = arr => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const e = [at, b.length]; parts.push(b); const pad = (4 - b.length % 4) % 4; if (pad) parts.push(Buffer.alloc(pad)); at += b.length + pad; return e; };
for (const node of json.nodes) {
  if (node.mesh === undefined) continue;
  const prim = json.meshes[node.mesh].primitives[0], A = prim.attributes;
  const P = read(A.POSITION), N = read(A.NORMAL), C = A.COLOR_0 !== undefined ? read(A.COLOR_0) : null, I = read(prim.indices);
  const cn = C ? json.accessors[A.COLOR_0].type === 'VEC4' ? 4 : 3 : 0;
  const n = P.length / 3, min = [Infinity, Infinity, Infinity], maxv = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < n; k++) for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], P[k * 3 + c]); maxv[c] = Math.max(maxv[c], P[k * 3 + c]); }
  const span = min.map((m, c) => Math.max(1e-6, maxv[c] - m));
  const p = new Int16Array(n * 3), q = new Int8Array(n * 4), col = new Uint8Array(n * 4);
  for (let k = 0; k < n; k++) for (let c = 0; c < 3; c++) {
    p[k * 3 + c] = Math.round((P[k * 3 + c] - min[c]) / span[c] * 65535 - 32768);
    q[k * 4 + c] = Math.round(N[k * 3 + c] * 127);
  }
  // glTF colours are linear; the page's material reads them as linear too
  for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) col[k * 4 + c] = c < 3 ? Math.round((C ? C[k * cn + c] : 1) * 255) : 255;
  const wide = n > 65535, idx = wide ? Uint32Array.from(I) : Uint16Array.from(I);
  index.meshes[node.name] = { n, min: min.map(x => +x.toFixed(5)), span: span.map(x => +x.toFixed(5)), ...(wide ? { wide: 1 } : {}), p: push(p), q: push(q), c: push(col), i: push(idx), tris: I.length / 3 };
}
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'parts.bin'), Buffer.concat(parts));
index.bytes = at;
fs.writeFileSync(path.join(outDir, 'parts.json'), JSON.stringify(index, null, 1) + '\n');
console.log(`ow-pack: ${Object.keys(index.meshes).length} meshes, ${(at / 1024).toFixed(0)} KB -> assets/ow/parts.bin`);
