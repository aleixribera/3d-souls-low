'use strict';
// Oswin's baked figure (pass 448, tools/blender/oswin.py, the shared figure kit): the data's invariants. Every piece faces outward
// (its triangles wind the way its normals point: the game culls back faces, and a revolve about a reversed axis once came
// out inside-out, a hollow wire), the whole stays inside a boss's triangle budget, and every piece the model names exists.
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- oswin --export; node tools/pack-baked.cjs oswin
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const V = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'baked', 'oswin.js'), 'utf8'), V);
const BAKED = vm.runInContext('BAKED', V);
const bytes = t => { const b = Buffer.from(t, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const names = Object.keys(BAKED).filter(n => n.startsWith('oswin:'));
assert.ok(names.length > 20, `Oswin is baked in pieces (${names.length})`);
let total = 0;
for (const name of names) {
  const B = BAKED[name], raw = new Int16Array(bytes(B.p)), nor = new Int8Array(bytes(B.q));
  const index = B.wide ? new Uint32Array(bytes(B.i)) : new Uint16Array(bytes(B.i));
  const p = i => [0, 1, 2].map(k => B.min[k] + (raw[i * 3 + k] + 32767) / 65534 * B.span[k]);
  // The signed volume about the piece's centre: positive when its triangles wind outward (a hollow bell's inner wall counts against it, so a thin shell reads low but positive, and inside-out reads negative; Blender's normals follow the
  // winding, so they can't show an inside-out piece; the volume can, an open cut half included).
  const c = [0, 0, 0]; for (let i = 0; i < B.n; i++) p(i).forEach((x, k) => c[k] += x / B.n);
  let vol = 0, shell = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, d] = [index[t], index[t + 1], index[t + 2]].map(i => p(i).map((x, k) => x - c[k]));
    const det = a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0]);
    vol += det / 6; shell += Math.abs(det) / 6;
  }
  assert.ok(vol > 0, `${name}: faces outward (signed volume ${(vol / shell).toFixed(2)} of its unsigned)`);
  if (process.env.VERBOSE) console.log(name, (vol / shell).toFixed(2));
  total += index.length / 3;
}
assert.ok(total <= 14000, `Oswin stays inside a boss's 14000 triangles (${total})`);
// every piece the model definition names is baked
const want = (fs.readFileSync(path.join(root, 'js', 'data', 'bosses', 'oswin.js'), 'utf8').match(/parts: Object\.entries\(\{[\s\S]*?\}\)\.flatMap/) || [''])[0];
assert.ok(want, 'the model definition names its parts');
const named = [];
for (const [, bone, list] of want.matchAll(/(\w+): \[([^\]]*)\]/g))
  for (const slot of (list.match(/'(\w+)'/g) || []).map(q => q.slice(1, -1))) { named.push(`oswin:${bone}__${slot}`); assert.ok(names.includes(`oswin:${bone}__${slot}`), `oswin:${bone}__${slot} is baked`); }
// and every baked piece is named (a piece the model does not name never draws)
for (const n of names) assert.ok(named.includes(n), `${n} is named in the model's parts`);
console.log(`oswin mesh: ${names.length} pieces, ${total} triangles, every piece faces outward, every part the model names baked`);
