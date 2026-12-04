'use strict';
// Hale and Harrow's baked figures (pass 299, the boss rework, tools/blender/castellans.py): the data's invariants. Every
// piece faces outward (the game culls back faces), each sister stays inside a boss's triangle budget with her hidden half
// counted (the model builder counts it), and every piece the model definitions name is baked.
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- castellans --export; node tools/pack-baked.cjs castellans
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const V = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'baked', 'castellans.js'), 'utf8'), V);
const BAKED = vm.runInContext('BAKED', V);
const bytes = t => { const b = Buffer.from(t, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const names = Object.keys(BAKED).filter(n => n.startsWith('castellans:'));
const total = { hale: 0, harrow: 0 };
for (const name of names) {
  const B = BAKED[name], raw = new Int16Array(bytes(B.p));
  const index = B.wide ? new Uint32Array(bytes(B.i)) : new Uint16Array(bytes(B.i));
  const p = i => [0, 1, 2].map(k => B.min[k] + (raw[i * 3 + k] + 32767) / 65534 * B.span[k]);
  const c = [0, 0, 0]; for (let i = 0; i < B.n; i++) p(i).forEach((x, k) => c[k] += x / B.n);
  let vol = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, d] = [index[t], index[t + 1], index[t + 2]].map(i => p(i).map((x, k) => x - c[k]));
    vol += (a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0])) / 6;
  }
  assert.ok(vol > 0, `${name}: faces outward`);
  total[name.split(':')[1].split('_')[0]] += index.length / 3;
}
for (const [sis, n] of Object.entries(total)) assert.ok(n > 4000 && n <= 14000, `${sis} inside a boss's 14000 triangles (${n})`);
// every piece the model definitions name is baked
const src = fs.readFileSync(path.join(root, 'js', 'data', 'bosses', 'castellans.js'), 'utf8');
let named = 0;
for (const [, sis, body] of src.matchAll(/parts: parts\('(\w+)', \{([\s\S]*?)\}\)/g))
  for (const [, bone, list] of body.matchAll(/(\w+): \[([^\]]*)\]/g))
    for (const slot of list.match(/'(\w+)'/g).map(q => q.slice(1, -1))) { named++; assert.ok(names.includes(`castellans:${sis}_${bone}__${slot}`), `castellans:${sis}_${bone}__${slot} is baked`); }
assert.equal(named, names.length, 'every baked piece is named by a model');
console.log(`castellans mesh: ${names.length} pieces, Hale ${total.hale} and Harrow ${total.harrow} triangles, every piece faces outward and named`);
